import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { genere, melanger, rng, H1, H2, core } from '../../scripts/ml/generateur.mjs'

const model = JSON.parse(readFileSync(new URL('../../ml/model.json', import.meta.url), 'utf8'))
const modelMlp = JSON.parse(readFileSync(new URL('../../ml/model_mlp.json', import.meta.url), 'utf8'))
const metrics = JSON.parse(readFileSync(new URL('../../ml/metrics.json', import.meta.url), 'utf8'))

function auc(s, y) {
  let g = 0,
    n = 0
  for (let i = 0; i < s.length; i++) {
    for (let j = 0; j < s.length; j++) {
      if (y[i] === 1 && y[j] === 0) {
        n++
        g += s[i] > s[j] ? 1 : s[i] === s[j] ? 0.5 : 0
      }
    }
  }
  return g / n
}

describe('modèle d’alerte d’assiduité', () => {
  it('générateur reproductible (même graine = mêmes données) et mélange déterministe', () => {
    const a = JSON.stringify(genere(H1, 7, 10, 12).map((l) => l.map((r) => r.y)))
    const b = JSON.stringify(genere(H1, 7, 10, 12).map((l) => l.map((r) => r.y)))
    expect(a).toBe(b)

    const m1 = melanger([1, 2, 3, 4, 5, 6], rng(99))
    const m2 = melanger([1, 2, 3, 4, 5, 6], rng(99))
    expect(m1).toEqual(m2)
  })

  it('pas de fuite temporelle : les descripteurs de la séance t ne dépendent que de < t', () => {
    const [etu] = genere(H1, 3, 1, 20)
    etu.forEach((ligne, k) => {
      const t = k + core.FENETRE
      const d = core.descripteurs(etu.hist.slice(0, t), etu.heures[t])
      expect(d).toEqual(ligne.d)
    })
  })

  it('les absences justifiées acceptées ne pénalisent pas les descripteurs', () => {
    const histInjustifie = [
      { absent: 0, retardMin: 0 },
      { absent: 1, retardMin: 0 },
      { absent: 1, retardMin: 0 },
      { absent: 1, retardMin: 0 },
      { absent: 1, retardMin: 0 },
    ]
    const histJustifie = histInjustifie.map((h) => ({ ...h, justifiee: h.absent ? 1 : 0 }))

    const dInjust = core.descripteurs(histInjustifie, 8)
    const dJust = core.descripteurs(histJustifie, 8)

    expect(dInjust.tauxPresenceRecent).toBeLessThan(dJust.tauxPresenceRecent)
    expect(dInjust.absencesConsecutives).toBe(4)
    expect(dJust.absencesConsecutives).toBe(0)
    expect(core.score(model, dJust)).toBeLessThan(core.score(model, dInjust))
  })

  it('les deux architectures (LogReg et MLP) font mieux que le hasard sur H1 et H2', () => {
    for (const seed of [11, 12, 13]) {
      const lignesH1 = genere(H1, seed, 60, 20).flat()
      expect(auc(lignesH1.map((r) => core.score(model, r.d)), lignesH1.map((r) => r.y))).toBeGreaterThan(0.6)
      expect(auc(lignesH1.map((r) => core.score(modelMlp, r.d)), lignesH1.map((r) => r.y))).toBeGreaterThan(0.6)
    }
    const lignesH2 = genere(H2, 501, 60, 20).flat()
    expect(auc(lignesH2.map((r) => core.score(model, r.d)), lignesH2.map((r) => r.y))).toBeGreaterThan(0.6)
  })

  it('poids des modèles < 1 Mio (exigence P1-I01) et normalisation valide', () => {
    expect(model.mu.length).toBe(core.NOMS.length)
    expect(model.sd.length).toBe(core.NOMS.length)
    expect(model.sd.every((v) => v > 0)).toBe(true)
    expect(metrics.tailleOctets.logreg).toBeLessThan(1024 * 1024)
    expect(metrics.tailleOctets.mlp).toBeLessThan(1024 * 1024)
  })

  it('niveaux, facteurs, confiance et explication locale cohérents (P1-I08, P1-I16)', () => {
    const dRisque = {
      tauxPresenceRecent: 0.2,
      absencesConsecutives: 4,
      tendanceAbsence: 0.6,
      creneauHoraire: 8,
      retardMoyenMin: 10,
    }
    const s = core.score(model, dRisque)
    expect(s).toBeGreaterThan(0.4)
    expect(core.niveau(model, s)).toBe('eleve')
    expect(core.niveau(model, s, 0.99)).toBe('moyen')
    expect(core.niveau(model, 0.1, 0.3)).toBe('faible')
    expect(core.facteurs(model, dRisque).length).toBeGreaterThan(0)
    expect(core.facteurs(model, dRisque).length).toBeLessThanOrEqual(3)

    const exp = core.explication(model, dRisque, 0.3)
    expect(exp.phrase).toContain('%')
    expect(exp.aggravants.length).toBeGreaterThan(0)
    expect(exp.actionSuggeree.length).toBeGreaterThan(10)

    const conf = core.confiance(s)
    expect(['elevee', 'moderee', 'faible']).toContain(conf.code)
  })

  it('metrics.json contient la courbe de seuils, la matrice de confusion et 5 erreurs', () => {
    expect(metrics.courbeSeuils.length).toBeGreaterThanOrEqual(10)
    expect(metrics.erreursExemples.length).toBe(5)
    expect(metrics.matriceConfusionTest.total).toBe(
      metrics.matriceConfusionTest.vp +
        metrics.matriceConfusionTest.fp +
        metrics.matriceConfusionTest.fn +
        metrics.matriceConfusionTest.vn,
    )
    expect(metrics.limites.length).toBeGreaterThan(0)
    expect(metrics.usagesDeconseilles.length).toBeGreaterThan(0)
  })
})
