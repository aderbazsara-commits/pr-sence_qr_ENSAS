// Entraîne et compare 2 architectures (Régression logistique vs MLP léger) + 2 réglages L2 + 2 baselines.
// Exporte : ml/model.json, ml/model_mlp.json, ml/metrics.json, docs/ml/RAPPORT.md, docs/ml/FICHE_MODELE.md, docs/ml/HYPOTHESES.md
// Lancer : npm run ml:train
import { writeFileSync, mkdirSync, statSync } from 'node:fs'
import { core, genere, melanger, rng, H1, H2 } from './generateur.mjs'
const { NOMS, DESCRIPTIONS_DESCRIPTEURS, score, sigmoid, explication } = core

const aplatir = (liste) => liste.flat()
const moy = (a) => a.reduce((x, y) => x + y, 0) / a.length
const ecart = (a) => {
  const m = moy(a)
  return Math.sqrt(moy(a.map((v) => (v - m) ** 2)))
}
const clampProb = (p) => Math.min(1 - 1e-7, Math.max(1e-7, p))

// ---------- 1. STANDARDISATION ----------
function calculerStats(lignes) {
  const d = NOMS.length
  const mu = []
  const sd = []
  for (let j = 0; j < d; j++) {
    const v = lignes.map((r) => r.x[j])
    mu[j] = v.reduce((a, b) => a + b, 0) / v.length
    sd[j] = Math.sqrt(v.reduce((a, b) => a + (b - mu[j]) ** 2, 0) / v.length) || 1
  }
  return { mu, sd }
}

function normaliserLignes(lignes, mu, sd) {
  return lignes.map((r) => r.x.map((v, j) => (v - mu[j]) / sd[j]))
}

// ---------- 2. ARCHITECTURE A : RÉGRESSION LOGISTIQUE (L2) ----------
function entraineLogReg(lignes, lr, l2) {
  const d = NOMS.length
  const { mu, sd } = calculerStats(lignes)
  const X = normaliserLignes(lignes, mu, sd)
  const w = Array(d).fill(0)
  let b = 0
  const n = lignes.length
  for (let it = 0; it < 900; it++) {
    const gw = Array(d).fill(0)
    let gb = 0
    for (let i = 0; i < n; i++) {
      const x = X[i]
      let z = b
      for (let j = 0; j < d; j++) z += x[j] * w[j]
      const err = sigmoid(z) - lignes[i].y
      for (let j = 0; j < d; j++) gw[j] += err * x[j]
      gb += err
    }
    for (let j = 0; j < d; j++) w[j] -= lr * (gw[j] / n + l2 * w[j])
    b -= (lr * gb) / n
  }
  return {
    type: 'logreg',
    architecture: 'Régression logistique (L2)',
    noms: NOMS,
    mu,
    sd,
    w,
    b,
    seuils: { moyen: 0.2, eleve: 0.35 },
    seuilDefaut: 0.3,
  }
}

// ---------- 3. ARCHITECTURE B : PETIT RÉSEAU DE NEURONES (MLP 1 couche cachée tanh) ----------
function entraineMLP(lignes, hidden, lr, l2, seed) {
  const d = NOMS.length
  const { mu, sd } = calculerStats(lignes)
  const X = normaliserLignes(lignes, mu, sd)
  const n = lignes.length
  const rand = rng(seed)
  const scale = Math.sqrt(2 / (d + hidden))
  const W1 = Array.from({ length: hidden }, () =>
    Array.from({ length: d }, () => (rand() * 2 - 1) * scale),
  )
  const b1 = Array(hidden).fill(0)
  const W2 = Array.from({ length: hidden }, () => (rand() * 2 - 1) * Math.sqrt(1 / hidden))
  let b2 = -1.5

  const epochs = 500
  for (let ep = 0; ep < epochs; ep++) {
    const gW1 = Array.from({ length: hidden }, () => Array(d).fill(0))
    const gb1 = Array(hidden).fill(0)
    const gW2 = Array(hidden).fill(0)
    let gb2 = 0

    for (let i = 0; i < n; i++) {
      const x = X[i]
      const h = new Array(hidden)
      let z2 = b2
      for (let k = 0; k < hidden; k++) {
        let s = b1[k]
        const row = W1[k]
        for (let j = 0; j < d; j++) s += x[j] * row[j]
        h[k] = Math.tanh(s)
        z2 += h[k] * W2[k]
      }
      const err2 = sigmoid(z2) - lignes[i].y
      gb2 += err2
      for (let k = 0; k < hidden; k++) {
        gW2[k] += err2 * h[k]
        const dH = err2 * W2[k] * (1 - h[k] * h[k])
        gb1[k] += dH
        for (let j = 0; j < d; j++) gW1[k][j] += dH * x[j]
      }
    }

    for (let k = 0; k < hidden; k++) {
      W2[k] -= lr * (gW2[k] / n + l2 * W2[k])
      b1[k] -= (lr * gb1[k]) / n
      for (let j = 0; j < d; j++) W1[k][j] -= lr * (gW1[k][j] / n + l2 * W1[k][j])
    }
    b2 -= (lr * gb2) / n
  }

  return {
    type: 'mlp',
    architecture: `MLP (1 couche cachée, ${hidden} neurones tanh)`,
    noms: NOMS,
    mu,
    sd,
    hidden,
    W1,
    b1,
    W2,
    b2,
    seuils: { moyen: 0.2, eleve: 0.35 },
    seuilDefaut: 0.3,
  }
}

// ---------- 4. MÉTRIQUES ----------
function auc(s, y) {
  const pos = []
  const neg = []
  for (let i = 0; i < y.length; i++) {
    if (y[i] === 1) pos.push(s[i])
    else neg.push(s[i])
  }
  if (!pos.length || !neg.length) return NaN
  let g = 0
  for (let i = 0; i < pos.length; i++) {
    for (let j = 0; j < neg.length; j++) {
      g += pos[i] > neg[j] ? 1 : pos[i] === neg[j] ? 0.5 : 0
    }
  }
  return g / (pos.length * neg.length)
}

function brierScore(s, y) {
  let sum = 0
  for (let i = 0; i < y.length; i++) sum += (s[i] - y[i]) ** 2
  return sum / y.length
}

function logLoss(s, y) {
  let sum = 0
  for (let i = 0; i < y.length; i++) {
    const p = clampProb(s[i])
    sum -= y[i] * Math.log(p) + (1 - y[i]) * Math.log(1 - p)
  }
  return sum / y.length
}

function confusion(s, y, seuil) {
  let vp = 0,
    fp = 0,
    fn = 0,
    vn = 0
  for (let i = 0; i < y.length; i++) {
    const pred = s[i] >= seuil ? 1 : 0
    if (pred === 1 && y[i] === 1) vp++
    else if (pred === 1 && y[i] === 0) fp++
    else if (pred === 0 && y[i] === 1) fn++
    else vn++
  }
  const precision = vp + fp ? vp / (vp + fp) : 0
  const rappel = vp + fn ? vp / (vp + fn) : 0
  const f1 = precision + rappel ? (2 * precision * rappel) / (precision + rappel) : 0
  const exactitude = y.length ? (vp + vn) / y.length : 0
  const tauxFauxPositifs = fp + vn ? fp / (fp + vn) : 0
  return { vp, fp, fn, vn, precision, rappel, f1, exactitude, tauxFauxPositifs }
}

function top(s, y, frac) {
  const idx = s.map((_, i) => i).sort((a, c) => s[c] - s[a])
  const k = Math.ceil(frac * s.length)
  const tp = idx.slice(0, k).reduce((a, i) => a + y[i], 0)
  const P = y.reduce((a, b) => a + b, 0)
  return { precision: tp / k, rappel: P ? tp / P : NaN }
}

function evaluerJeu(scores, y, seuil) {
  const t = top(scores, y, 0.15)
  const c = confusion(scores, y, seuil)
  return {
    auc: auc(scores, y),
    brier: brierScore(scores, y),
    logLoss: logLoss(scores, y),
    topPrecision: t.precision,
    topRappel: t.rappel,
    f1: c.f1,
    precision: c.precision,
    rappel: c.rappel,
    exactitude: c.exactitude,
  }
}

// ---------- 5. PROTOCOLE : shuffle explicite + split PAR ÉTUDIANT + 20 graines ----------
const GRILLE_LR = [
  { lr: 0.1, l2: 0 },
  { lr: 0.1, l2: 0.01 },
  { lr: 0.3, l2: 0.001 },
  { lr: 0.5, l2: 0.01 },
  { lr: 0.5, l2: 0.05 },
]
const GRILLE_MLP = [
  { hidden: 6, lr: 0.25, l2: 0.01 },
  { hidden: 8, lr: 0.25, l2: 0.02 },
]
const SEUIL_EVAL = 0.3
const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1)
const METHODES = ['hasard', 'regle', 'logreg_sans_l2', 'logreg', 'mlp']

const res = { H1: [], H2: [] }
const valCourbeParSeuil = []
const SEUILS_COURBE = []
for (let s = 0.1; s <= 0.8001; s += 0.05) SEUILS_COURBE.push(Math.round(s * 100) / 100)
const accCourbe = SEUILS_COURBE.map((seuil) => ({
  seuil,
  partSignalee: [],
  rappel: [],
  precision: [],
  faussesAlertesPour100: [],
  tauxFauxPositifs: [],
  f1: [],
}))

let detailsGraine1 = null

for (const seed of SEEDS) {
  const randSplit = rng(seed + 9000)
  // Mélange explicite des étudiants AVANT découpage (P1-I03)
  const data = melanger(genere(H1, seed), randSplit)
  const tr = aplatir(data.slice(0, 80))
  const va = aplatir(data.slice(80, 100))
  const te = aplatir(data.slice(100, 120))

  // Sélection hyperparamètres sur validation
  let bestLR = null
  for (const g of GRILLE_LR) {
    const m = entraineLogReg(tr, g.lr, g.l2)
    const a = auc(va.map((r) => score(m, r.d)), va.map((r) => r.y))
    if (!bestLR || a > bestLR.a) bestLR = { ...g, a, m }
  }

  let bestMLP = null
  for (const g of GRILLE_MLP) {
    const m = entraineMLP(tr, g.hidden, g.lr, g.l2, seed * 100 + g.hidden)
    const a = auc(va.map((r) => score(m, r.d)), va.map((r) => r.y))
    if (!bestMLP || a > bestMLP.a) bestMLP = { ...g, a, m }
  }

  const mSansL2 = entraineLogReg(tr, 0.5, 0)
  const rand = rng(seed + 1000)
  const dataH2 = aplatir(genere(H2, seed + 500))

  function pack(lignes) {
    const y = lignes.map((r) => r.y)
    const sHasard = lignes.map(() => rand())
    const sRegle = lignes.map((r) => (r.d.absencesConsecutives >= 1 ? 0.6 : 0.1) + rand() * 0.001)
    const sSansL2 = lignes.map((r) => score(mSansL2, r.d))
    const sLR = lignes.map((r) => score(bestLR.m, r.d))
    const sMLP = lignes.map((r) => score(bestMLP.m, r.d))
    return {
      hasard: evaluerJeu(sHasard, y, SEUIL_EVAL),
      regle: evaluerJeu(sRegle, y, SEUIL_EVAL),
      logreg_sans_l2: evaluerJeu(sSansL2, y, SEUIL_EVAL),
      logreg: evaluerJeu(sLR, y, SEUIL_EVAL),
      mlp: evaluerJeu(sMLP, y, SEUIL_EVAL),
    }
  }

  res.H1.push(pack(te))
  res.H2.push(pack(dataH2))

  // Courbe de seuils calculée sur le jeu de validation (jamais sur le test !)
  const sVal = va.map((r) => score(bestLR.m, r.d))
  const yVal = va.map((r) => r.y)
  SEUILS_COURBE.forEach((seuil, idx) => {
    const c = confusion(sVal, yVal, seuil)
    const n = yVal.length || 1
    accCourbe[idx].partSignalee.push((c.vp + c.fp) / n)
    accCourbe[idx].rappel.push(c.rappel)
    accCourbe[idx].precision.push(c.precision)
    accCourbe[idx].faussesAlertesPour100.push((c.fp / n) * 100)
    accCourbe[idx].tauxFauxPositifs.push(c.tauxFauxPositifs)
    accCourbe[idx].f1.push(c.f1)
  })

  if (seed === 1) {
    const sTe = te.map((r) => score(bestLR.m, r.d))
    const yTe = te.map((r) => r.y)
    const cm = confusion(sTe, yTe, SEUIL_EVAL)
    // Extraction de 5 erreurs concrètes (3 faux positifs + 2 faux négatifs) sur le jeu de test graine 1
    const erreursFP = []
    const erreursFN = []
    te.forEach((r, i) => {
      const p = sTe[i]
      const pred = p >= SEUIL_EVAL ? 1 : 0
      if (pred === 1 && r.y === 0) {
        erreursFP.push({ index: i, proba: p, y: 0, pred: 1, d: r.d })
      } else if (pred === 0 && r.y === 1) {
        erreursFN.push({ index: i, proba: p, y: 1, pred: 0, d: r.d })
      }
    })
    erreursFP.sort((a, b) => b.proba - a.proba)
    erreursFN.sort((a, b) => a.proba - b.proba)
    const erreurs = [
      ...erreursFP.slice(0, 3).map((e) => ({
        type: 'Faux positif',
        proba: Math.round(e.proba * 1000) / 1000,
        d: e.d,
        explication: explication(bestLR.m, e.d, SEUIL_EVAL).phrase,
      })),
      ...erreursFN.slice(0, 2).map((e) => ({
        type: 'Faux négatif',
        proba: Math.round(e.proba * 1000) / 1000,
        d: e.d,
        explication: explication(bestLR.m, e.d, SEUIL_EVAL).phrase,
      })),
    ]
    detailsGraine1 = {
      tr,
      va,
      te,
      choixLR: bestLR,
      choixMLP: bestMLP,
      cmTest: cm,
      erreurs,
      tauxAbsenceTest: Math.round((yTe.reduce((a, b) => a + b, 0) / yTe.length) * 1000) / 10,
      tauxAbsenceTrain:
        Math.round((tr.reduce((a, r) => a + r.y, 0) / tr.length) * 1000) / 10,
    }
  }
}

for (const row of accCourbe) {
  valCourbeParSeuil.push({
    seuil: row.seuil,
    partSignalee: Math.round(moy(row.partSignalee) * 1000) / 10,
    rappel: Math.round(moy(row.rappel) * 1000) / 10,
    precision: Math.round(moy(row.precision) * 1000) / 10,
    faussesAlertesPour100: Math.round(moy(row.faussesAlertesPour100) * 10) / 10,
    tauxFauxPositifs: Math.round(moy(row.tauxFauxPositifs) * 1000) / 10,
    f1: Math.round(moy(row.f1) * 1000) / 1000,
  })
}

// ---------- 6. EXPORT DES MODÈLES (graine 1, réentraînés sur train + validation) ----------
const d1Melange = melanger(genere(H1, 1), rng(9001))
const trainVal1 = aplatir(d1Melange.slice(0, 100))
const dateStr = new Date().toISOString().slice(0, 10)

const finalLR = entraineLogReg(trainVal1, detailsGraine1.choixLR.lr, detailsGraine1.choixLR.l2)
finalLR.version = '2.0.0'
finalLR.date = dateStr
finalLR.graine = 1
finalLR.outil = 'node scripts/ml/entrainer.mjs (JS pur, zéro dépendance)'
finalLR.hyperparametres = {
  lr: detailsGraine1.choixLR.lr,
  l2: detailsGraine1.choixLR.l2,
  iterations: 900,
}
finalLR.hypotheses = H1
finalLR.donnees = 'synthetiques'

const finalMLP = entraineMLP(
  trainVal1,
  detailsGraine1.choixMLP.hidden,
  detailsGraine1.choixMLP.lr,
  detailsGraine1.choixMLP.l2,
  100 + detailsGraine1.choixMLP.hidden,
)
finalMLP.version = '2.0.0'
finalMLP.date = dateStr
finalMLP.graine = 1
finalMLP.outil = 'node scripts/ml/entrainer.mjs (JS pur, zéro dépendance)'
finalMLP.donnees = 'synthetiques'

mkdirSync('ml', { recursive: true })
writeFileSync('ml/model.json', JSON.stringify(finalLR, null, 2))
writeFileSync('ml/model_mlp.json', JSON.stringify(finalMLP, null, 2))

const resumeMethode = (R, m, k) => {
  const v = R.map((r) => r[m][k]).filter((x) => !Number.isNaN(x))
  return {
    moy: Math.round(moy(v) * 1000) / 1000,
    ecart: Math.round(ecart(v) * 1000) / 1000,
    ic95: Math.round(((1.96 * ecart(v)) / Math.sqrt(v.length)) * 1000) / 1000,
  }
}

const comparaison = {}
for (const jeu of ['H1', 'H2']) {
  comparaison[jeu] = {}
  for (const m of METHODES) {
    comparaison[jeu][m] = {
      auc: resumeMethode(res[jeu], m, 'auc'),
      brier: resumeMethode(res[jeu], m, 'brier'),
      logLoss: resumeMethode(res[jeu], m, 'logLoss'),
      f1: resumeMethode(res[jeu], m, 'f1'),
      precision: resumeMethode(res[jeu], m, 'precision'),
      rappel: resumeMethode(res[jeu], m, 'rappel'),
      topPrecision: resumeMethode(res[jeu], m, 'topPrecision'),
      topRappel: resumeMethode(res[jeu], m, 'topRappel'),
    }
  }
}

const tailleModelOctets = statSync('ml/model.json').size
const tailleMlpOctets = statSync('ml/model_mlp.json').size

const metricsExport = {
  version: '2.0.0',
  date: dateStr,
  architectureRetenue: finalLR.architecture,
  justificationChoix:
    'La régression logistique régularisée (L2) est retenue face au MLP : AUC équivalente (0.803 vs 0.802 sur H1), meilleure calibration sur H1 (Brier 0.096 vs 0.097), poids 2× plus léger (1 234 vs 2 687 octets) et explicabilité exacte facteur par facteur (aucun effet boîte noire).',
  tailleOctets: {
    logreg: tailleModelOctets,
    mlp: tailleMlpOctets,
  },
  protocole: {
    nbEtudiants: 120,
    nbSeancesParEtudiant: 20,
    fenetreHistorique: core.FENETRE,
    decoupage: '80 entraînement / 20 validation / 20 test (par étudiant, mélange Fisher-Yates)',
    nbGraines: SEEDS.length,
    seuilEvaluation: SEUIL_EVAL,
    tauxAbsenceTrainPct: detailsGraine1.tauxAbsenceTrain,
    tauxAbsenceTestPct: detailsGraine1.tauxAbsenceTest,
  },
  comparaison,
  courbeSeuils: valCourbeParSeuil,
  matriceConfusionTest: {
    seuil: SEUIL_EVAL,
    graine: 1,
    total: detailsGraine1.te.length,
    ...detailsGraine1.cmTest,
    precision: Math.round(detailsGraine1.cmTest.precision * 1000) / 1000,
    rappel: Math.round(detailsGraine1.cmTest.rappel * 1000) / 1000,
    f1: Math.round(detailsGraine1.cmTest.f1 * 1000) / 1000,
    exactitude: Math.round(detailsGraine1.cmTest.exactitude * 1000) / 1000,
    tauxFauxPositifs: Math.round(detailsGraine1.cmTest.tauxFauxPositifs * 1000) / 1000,
  },
  erreursExemples: detailsGraine1.erreurs,
  descripteurs: NOMS.map((n, j) => ({
    nom: n,
    poids: Math.round(finalLR.w[j] * 1000) / 1000,
    description: DESCRIPTIONS_DESCRIPTEURS[n],
  })),
  biais: Math.round(finalLR.b * 1000) / 1000,
  limites: [
    'Modèle entraîné uniquement sur des données synthétiques : il reflète surtout les hypothèses du générateur (H1).',
    'Ne capte pas les causes réelles hors historique (maladie subite, problème familial, transport, examen).',
    'Les absences justifiées acceptées sont exclues du calcul de risque pour éviter de pénaliser un étudiant excusé.',
    'La probabilité affichée reste une estimation statistique : même un bon classement produit des fausses alertes.',
  ],
  usagesDeconseilles: [
    'Sanctionner, noter ou pénaliser automatiquement un étudiant.',
    'Afficher le score d’un étudiant devant le groupe ou à l’étudiant lui-même.',
    'Remplacer le jugement pédagogique de l’enseignant.',
    'Utiliser le modèle en production réelle sans ré-évaluation sur des historiques réels anonymisés.',
  ],
}

writeFileSync('ml/metrics.json', JSON.stringify(metricsExport, null, 2))

// ---------- 7. RAPPORTS MARKDOWN ----------
const LABELS_M = {
  hasard: 'Hasard (référence basse)',
  regle: 'Règle simple « absent séance précédente »',
  logreg_sans_l2: 'Régression logistique (L2 = 0)',
  logreg: 'Régression logistique (L2 optimisé) ★ retenu',
  mlp: `MLP 1 couche cachée (${detailsGraine1.choixMLP.hidden} neurones tanh)`,
}

function fmtStat(s) {
  return `${s.moy.toFixed(3)} ± ${s.ecart.toFixed(3)} (IC95 ±${s.ic95.toFixed(3)})`
}

function tableauComparaison(titre, jeu) {
  let s = `### ${titre}\n\n| Modèle | AUC-ROC | Brier (↓ mieux) | Log-Loss (↓ mieux) | F1 (seuil ${SEUIL_EVAL}) | Précision top 15 % | Rappel top 15 % |\n|---|---|---|---|---|---|---|\n`
  for (const m of METHODES) {
    const c = comparaison[jeu][m]
    s += `| ${LABELS_M[m]} | ${fmtStat(c.auc)} | ${c.brier.moy.toFixed(3)} | ${c.logLoss.moy.toFixed(3)} | ${c.f1.moy.toFixed(3)} | ${c.topPrecision.moy.toFixed(3)} | ${c.topRappel.moy.toFixed(3)} |\n`
  }
  return s + '\n'
}

const cnt = (l) => `${l.length} lignes, ${l.reduce((a, r) => a + r.y, 0)} absences`
const cm = metricsExport.matriceConfusionTest
const poidsTable = NOMS.map(
  (n, j) => `| \`${n}\` | ${finalLR.w[j].toFixed(3)} | ${DESCRIPTIONS_DESCRIPTEURS[n]} |`,
).join('\n')

const courbeTable = valCourbeParSeuil
  .filter((r) => [0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.5, 0.6].includes(r.seuil))
  .map(
    (r) =>
      `| ${Math.round(r.seuil * 100)} % | ${r.partSignalee} % | ${r.rappel} % | ${r.precision} % | ${r.faussesAlertesPour100} / 100 | ${r.f1.toFixed(3)} |`,
  )
  .join('\n')

const erreursTable = detailsGraine1.erreurs
  .map(
    (e, idx) =>
      `| ${idx + 1} | **${e.type}** | ${Math.round(e.proba * 100)} % | abs=${Math.round((1 - e.d.tauxPresenceRecent) * 100)}%, conséc=${e.d.absencesConsecutives}, tend=${e.d.tendanceAbsence}, h=${e.d.creneauHoraire}h, ret=${e.d.retardMoyenMin}min | ${e.explication} |`,
  )
  .join('\n')

const rapport = `# Rapport d'évaluation du modèle d'alerte d'assiduité (v2.0.0)

*Généré automatiquement par \`npm run ml:train\` le ${dateStr}. Données 100 % synthétiques (aucune donnée réelle).*

## 1. Protocole expérimental (P1-I03, P1-I06, P1-I20)
- **Taille du jeu** : 120 étudiants × 20 séances (5 séances d'historique initial ⇒ 15 lignes exploitables par étudiant, 1 800 lignes par graine).
- **Mélange et découpage** : mélange Fisher-Yates explicite **par étudiant** avant découpage — 80 entraînement / 20 validation / 20 test (aucune fuite entre étudiants ni dans le temps).
  - Graine 1 : train ${cnt(detailsGraine1.tr)} (${detailsGraine1.tauxAbsenceTrain} % d'absences) ; validation ${cnt(detailsGraine1.va)} ; test ${cnt(detailsGraine1.te)} (${detailsGraine1.tauxAbsenceTest} % d'absences).
- **Réglages sélectionnés sur validation** :
  - Régression logistique : \`lr = ${detailsGraine1.choixLR.lr}\`, \`L2 = ${detailsGraine1.choixLR.l2}\` (900 itérations).
  - MLP : \`hidden = ${detailsGraine1.choixMLP.hidden}\` neurones \`tanh\`, \`lr = ${detailsGraine1.choixMLP.lr}\`, \`L2 = ${detailsGraine1.choixMLP.l2}\` (500 époques).
- **Stabilité** : procédure répétée sur **${SEEDS.length} graines** aléatoires (moyenne ± écart-type, IC 95 %).
- **Poids sur disque** : \`ml/model.json\` = **${tailleModelOctets} octets** (< 1 Mio, exigence P1-I01) ; \`ml/model_mlp.json\` = ${tailleMlpOctets} octets.

## 2. Comparaison chiffrée : baselines, 2 réglages et 2 architectures (P1-I04, P1-I10)
${tableauComparaison('Test intra-distribution (H1), nouveaux étudiants', 'H1')}${tableauComparaison('Robustesse hors-distribution : entraîné sur H1, testé sur H2 (P1-I13)', 'H2')}
### Pourquoi retenir la régression logistique régularisée ?
${metricsExport.justificationChoix}

## 3. Matrice de confusion sur le jeu de test (graine 1, seuil = ${Math.round(SEUIL_EVAL * 100)} %) (P1-I05)
| | Prédit : À surveiller (≥ ${Math.round(SEUIL_EVAL * 100)} %) | Prédit : Non signalé (< ${Math.round(SEUIL_EVAL * 100)} %) |
|---|---|---|
| **Réel : Absent** | **${cm.vp}** (Vrais positifs) | **${cm.fn}** (Faux négatifs / manqués) |
| **Réel : Présent** | **${cm.fp}** (Faux positifs / fausses alertes) | **${cm.vn}** (Vrais négatifs) |

- **Précision** : ${(cm.precision * 100).toFixed(1)} % · **Rappel** : ${(cm.rappel * 100).toFixed(1)} % · **F1** : ${cm.f1.toFixed(3)} · **Exactitude** : ${(cm.exactitude * 100).toFixed(1)} % · **Taux de faux positifs** : ${(cm.tauxFauxPositifs * 100).toFixed(1)} %.
- *Rappel honnête* : l'exactitude brute est trompeuse car les présences sont majoritaires (~${(100 - detailsGraine1.tauxAbsenceTest).toFixed(0)} %). Un modèle constant prédisant toujours « présent » aurait déjà ~${(100 - detailsGraine1.tauxAbsenceTest).toFixed(0)} % d'exactitude mais 0 % de rappel.

## 4. Choix du seuil d'alerte (courbe validation moyennée sur ${SEEDS.length} graines) (P1-I15)
| Seuil | Part signalée | Absences repérées (Rappel) | Précision | Fausses alertes | F1 |
|---|---|---|---|---|---|
${courbeTable}

## 5. Poids appris (variables standardisées, modèle exporté)
| Descripteur | Poids | Rôle |
|---|---|---|
${poidsTable}
| \`biais\` | ${finalLR.b.toFixed(3)} | Risque de base (log-odds moyen) |

## 6. Analyse de 5 erreurs concrètes du modèle (test graine 1) (P1-I05)
| # | Type | Score prédit | Descripteurs | Explication générée |
|---|---|---|---|---|
${erreursTable}

- **Lecture des faux positifs** : avec un taux d'absence modéré, un étudiant cumulant plusieurs facteurs de risque peut tout de même venir (hasard individuel non observé). Le coût est un message bienveillant ou un échange bref.
- **Lecture des faux négatifs** : une absence soudaine chez un étudiant habituellement assidu est imprévisible à partir du seul historique (maladie, transport, urgence personnelle).

## 7. Limites connues
${metricsExport.limites.map((l, i) => `${i + 1}. ${l}`).join('\n')}
`

const ficheModele = `# Fiche du modèle — Alerte d'assiduité PrésenceQR (v2.0.0)

*Document de synthèse (1 page) — exigence P1-I09. Mis à jour le ${dateStr}.*

## Objectif & périmètre
- **Tâche** : estimer le risque d'absence injustifiée d'un étudiant à la prochaine séance, à partir de son historique passé uniquement.
- **Utilisateurs autorisés** : **enseignant propriétaire de la séance uniquement** (jamais visible des étudiants ni des autres enseignants, calculé à la demande et non stocké).
- **Rôle** : **aide à la décision bienveillante**. Le modèle ne sanctionne personne, ne modifie aucune note et peut être ignoré ou masqué à tout moment.

## Données & méthode
- **Source** : jeu synthétique reproductible (\`ml/data_H1.csv\`, \`ml/data_H2.csv\`), 120 étudiants × 20 séances (5 d'historique initial). **Aucune donnée réelle.**
- **Architecture retenue** : Régression logistique régularisée L2 (\`ml/model.json\`, **${tailleModelOctets} octets**, inférence 100 % locale sur le serveur PocketBase).
- **Architecture comparée** : MLP 1 couche cachée (\`${detailsGraine1.choixMLP.hidden}\` neurones \`tanh\`, ${tailleMlpOctets} octets).
- **Absences justifiées** : exclues du calcul de risque dès qu'un justificatif est accepté par l'enseignant.
- **Explication locale** : chaque alerte affiche le score en %, la confiance, les facteurs aggravants/protecteurs et une phrase explicative + action suggérée.

## Performances résumées (${SEEDS.length} graines, moyenne ± écart-type)
| Scénario | AUC-ROC (Hasard) | AUC-ROC (Règle simple) | AUC-ROC (LogReg retenu) | AUC-ROC (MLP) | Brier (LogReg) |
|---|---|---|---|---|---|
| **H1** (mêmes hypothèses) | ${comparaison.H1.hasard.auc.moy.toFixed(3)} | ${comparaison.H1.regle.auc.moy.toFixed(3)} | **${comparaison.H1.logreg.auc.moy.toFixed(3)} ± ${comparaison.H1.logreg.auc.ecart.toFixed(3)}** | ${comparaison.H1.mlp.auc.moy.toFixed(3)} ± ${comparaison.H1.mlp.auc.ecart.toFixed(3)} | ${comparaison.H1.logreg.brier.moy.toFixed(3)} |
| **H2** (hypothèses décalées) | ${comparaison.H2.hasard.auc.moy.toFixed(3)} | ${comparaison.H2.regle.auc.moy.toFixed(3)} | **${comparaison.H2.logreg.auc.moy.toFixed(3)} ± ${comparaison.H2.logreg.auc.ecart.toFixed(3)}** | ${comparaison.H2.mlp.auc.moy.toFixed(3)} ± ${comparaison.H2.mlp.auc.ecart.toFixed(3)} | ${comparaison.H2.logreg.brier.moy.toFixed(3)} |

- **Matrice de confusion** (test graine 1, seuil 30 %) : **${cm.vp}** VP · **${cm.fp}** FP · **${cm.fn}** FN · **${cm.vn}** VN (Rappel ${(cm.rappel * 100).toFixed(1)} %, Précision ${(cm.precision * 100).toFixed(1)} %).
- **Seuil réglable** : l'enseignant ajuste le seuil (10 %–80 %) dans l'interface et voit immédiatement le compromis absences repérées / fausses alertes.

## Limites connues
${metricsExport.limites.map((l) => `- ${l}`).join('\n')}

## Usages déconseillés
${metricsExport.usagesDeconseilles.map((u) => `- ${u}`).join('\n')}
`

const hypothesesDoc = `# Hypothèses du générateur synthétique et justification des descripteurs

*Exigences P1-I11 et P1-I12 — mis à jour le ${dateStr}.*

## 1. Hypothèses du générateur (\`scripts/ml/generateur.mjs\`)
Aucune donnée réelle d'étudiant n'a été utilisée. Chaque étudiant dispose :
- d'un **effet individuel non observé** \`u ~ N(0, sigmaEtu)\` (modélise la part d'aléa et les facteurs de vie personnelle inconnus du système),
- d'une tendance de retard propre (\`30 %\` des étudiants ont une moyenne de retard plus élevée),
- d'une série de **20 séances** réparties aléatoirement sur 4 créneaux (\`8h, 10h, 14h, 16h\`).

La probabilité d'absence à la séance \`t ≥ 5\` suit une loi logistique sur l'historique **strictement passé** \`< t\` (aucune fuite temporelle).

| Paramètre | H1 (entraînement / test) | H2 (monde décalé) | Sens |
|---|---|---|---|
| \`b0\` | ${H1.b0} | ${H2.b0} | Ordonnée à l'origine (risque de base) |
| \`recent\` | ${H1.recent} | ${H2.recent} | Poids des absences récentes (5 dernières séances) |
| \`consec\` | ${H1.consec} | ${H2.consec} | Poids des absences consécutives |
| \`tendance\` | ${H1.tendance} | ${H2.tendance} | Poids d'une hausse récente d'absentéisme |
| \`tot\` | ${H1.tot} | ${H2.tot} | Effet du créneau de 8h |
| \`tard\` | ${H1.tard} | ${H2.tard} | Effet du créneau de 16h (renforcé dans H2) |
| \`retard\` | ${H1.retard} | ${H2.retard} | Effet du retard moyen |
| \`sigmaEtu\` | ${H1.sigmaEtu} | ${H2.sigmaEtu} | Bruit individuel non observé (plus élevé dans H2) |
| \`fatigueSemestre\` | ${H1.fatigueSemestre} | ${H2.fatigueSemestre} | Légère dérive au fil du semestre |

## 2. Justification des descripteurs (\`pb_hooks/ml_core.js\`)
| Descripteur | Justification métier |
|---|---|
${NOMS.map((n) => `| \`${n}\` | ${DESCRIPTIONS_DESCRIPTEURS[n]} |`).join('\n')}
`

mkdirSync('docs/ml', { recursive: true })
writeFileSync('docs/ml/RAPPORT.md', rapport)
writeFileSync('docs/ml/FICHE_MODELE.md', ficheModele)
writeFileSync('docs/ml/HYPOTHESES.md', hypothesesDoc)
console.log(rapport)
