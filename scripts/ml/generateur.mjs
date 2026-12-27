// Générateur de données SYNTHÉTIQUES (aucune donnée réelle). Hypothèses documentées dans docs/ml/HYPOTHESES.md
import { readFileSync } from 'node:fs'
// ml_core.js est en CommonJS (exigé par PocketBase) alors que package.json est en "type": "module" :
// on évalue son code pour utiliser EXACTEMENT le même calcul que le serveur.
const mod = { exports: {} }
new Function(
  'module',
  'exports',
  readFileSync(new URL('../../pb_hooks/ml_core.js', import.meta.url), 'utf8'),
)(mod, mod.exports)
export const core = mod.exports
const { FENETRE, descripteurs, vecteur, sigmoid } = core

// ---------- 1. HYPOTHÈSES (justifiées dans docs/ml/HYPOTHESES.md) ----------
// H1 : monde de référence (entraînement / validation / test intra-distribution)
export const H1 = {
  b0: -3.0,
  recent: 2.8,
  consec: 0.45,
  tendance: 0.7,
  tot: 0.55,
  tard: 0.35,
  retard: 0.04,
  sigmaEtu: 0.6,
  fatigueSemestre: 0.03,
}

// H2 : monde décalé (test de robustesse hors-distribution : créneau du soir plus lourd, plus de variabilité individuelle)
export const H2 = {
  b0: -2.4,
  recent: 1.5,
  consec: 0.25,
  tendance: 0.35,
  tot: 0.2,
  tard: 0.85,
  retard: 0.01,
  sigmaEtu: 1.0,
  fatigueSemestre: 0.05,
}

const CRENEAUX = [8, 10, 14, 16]

export function rng(seed) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function melanger(liste, rand) {
  const copie = liste.slice()
  for (let i = copie.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const tmp = copie[i]
    copie[i] = copie[j]
    copie[j] = tmp
  }
  return copie
}

// ---------- 2. GÉNÉRATEUR : une liste d'étudiants, chacun avec ses lignes (x, y) ----------
export function genere(H, seed, N = 120, T = 20) {
  const rand = rng(seed)
  const gauss = () => {
    const u1 = Math.max(1e-12, 1 - rand())
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * rand())
  }
  const etudiants = []
  for (let e = 0; e < N; e++) {
    const u = H.sigmaEtu * gauss() // effet propre à l'étudiant, non observé
    const tendanceRetard = rand() < 0.3 ? 12 : 3 // certains étudiants arrivent souvent en retard
    const hist = []
    const heures = []
    const lignes = []
    for (let t = 0; t < T; t++) {
      const heure = CRENEAUX[Math.floor(rand() * 4)]
      heures.push(heure)
      let absent
      if (t < FENETRE) {
        absent = rand() < 0.1 ? 1 : 0 // historique initial : pas de ligne d'entraînement
      } else {
        const d = descripteurs(hist, heure) // UNIQUEMENT le passé
        const effetFatigue = (H.fatigueSemestre || 0) * Math.max(0, t - FENETRE)
        const p = sigmoid(
          H.b0 +
            H.recent * (1 - d.tauxPresenceRecent) +
            H.consec * d.absencesConsecutives +
            (H.tendance || 0) * (d.tendanceAbsence || 0) +
            (heure <= 8 ? H.tot : 0) +
            (heure >= 16 ? H.tard : 0) +
            H.retard * d.retardMoyenMin +
            effetFatigue +
            u,
        )
        absent = rand() < p ? 1 : 0
        lignes.push({ d, x: vecteur(d), y: absent, seanceIndex: t })
      }
      hist.push({
        absent,
        retardMin: absent ? 0 : rand() < 0.4 ? Math.round(rand() * tendanceRetard) : 0,
      })
    }
    lignes.hist = hist // historique complet (absences, retards) : utilisé par seed-departement/seed-historique
    lignes.heures = heures
    etudiants.push(lignes)
  }
  return etudiants
}
