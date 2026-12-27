// Noyau du modèle d'alerte d'assiduité (CommonJS : utilisable par les hooks PocketBase Goja ET par les scripts Node).
// UNE seule implémentation du calcul des descripteurs et de l'inférence => aucune différence entre entraînement et serveur.

const FENETRE = 5
const FENETRE_TENDANCE = 3
const NOMS = [
  'tauxAbsenceRecent',
  'absencesConsecutives',
  'tendanceAbsence',
  'creneauTot',
  'creneauTard',
  'retardMoyenMin',
]

const LIBELLES = {
  tauxAbsenceRecent: 'absences récentes',
  absencesConsecutives: 'absences consécutives',
  tendanceAbsence: 'hausse récente des absences',
  creneauTot: 'créneau très matinal',
  creneauTard: 'créneau de fin de journée',
  retardMoyenMin: 'retard moyen élevé',
}

const LIBELLES_PROTECTEURS = {
  tauxAbsenceRecent: 'assiduité récente solide',
  absencesConsecutives: 'aucune série d’absences',
  tendanceAbsence: 'dynamique en amélioration',
  creneauTot: 'horaire habituel (hors 8h)',
  creneauTard: 'horaire habituel (hors 16h)',
  retardMoyenMin: 'ponctualité régulière',
}

const DESCRIPTIONS_DESCRIPTEURS = {
  tauxAbsenceRecent: 'Part de séances manquées sans justificatif accepté sur les 5 dernières séances.',
  absencesConsecutives: 'Nombre d’absences injustifiées d’affilée juste avant cette séance (plafonné à 5).',
  tendanceAbsence: 'Écart entre le taux d’absence des 3 dernières séances et celui des séances précédentes.',
  creneauTot: 'Indicateur de séance programmée tôt le matin (8h ou avant).',
  creneauTard: 'Indicateur de séance programmée en fin d’après-midi (16h ou après).',
  retardMoyenMin: 'Retard moyen (en minutes) sur les séances où l’étudiant était présent.',
}

function sigmoid(z) {
  if (z >= 0) {
    const e = Math.exp(-z)
    return 1 / (1 + e)
  }
  const e = Math.exp(z)
  return e / (1 + e)
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v
}

function estAbsentInjustifie(h) {
  return h && h.absent === 1 && !h.justifiee ? 1 : 0
}

// historique : tableau chronologique d'objets { absent: 0|1, retardMin: nombre, justifiee?: 0|1 }
// pour les séances PASSÉES uniquement. Une absence justifiée acceptée n'est pas pénalisée.
function descripteurs(historique, heure) {
  const hist = Array.isArray(historique) ? historique : []
  const rec = hist.slice(-FENETRE)
  let abs = 0
  for (let i = 0; i < rec.length; i++) abs += estAbsentInjustifie(rec[i])

  let consec = 0
  for (let i = hist.length - 1; i >= 0 && estAbsentInjustifie(hist[i]) === 1 && consec < 5; i--) {
    consec++
  }

  let tendance = 0
  if (hist.length >= FENETRE_TENDANCE + 1) {
    const recent = hist.slice(-FENETRE_TENDANCE)
    const precedent = hist.slice(0, hist.length - FENETRE_TENDANCE)
    let absRec = 0
    for (let i = 0; i < recent.length; i++) absRec += estAbsentInjustifie(recent[i])
    let absPrec = 0
    for (let i = 0; i < precedent.length; i++) absPrec += estAbsentInjustifie(precedent[i])
    const tauxRec = absRec / recent.length
    const tauxPrec = absPrec / precedent.length
    tendance = Math.round(clamp(tauxRec - tauxPrec, -1, 1) * 1000) / 1000
  }

  let nbPresents = 0
  let sommeRetard = 0
  for (let i = 0; i < hist.length; i++) {
    if (hist[i].absent === 0) {
      nbPresents++
      sommeRetard += hist[i].retardMin || 0
    }
  }
  const retard = nbPresents ? sommeRetard / nbPresents : 0

  return {
    tauxPresenceRecent: rec.length ? Math.round((1 - abs / rec.length) * 1000) / 1000 : 1,
    absencesConsecutives: consec,
    tendanceAbsence: tendance,
    creneauHoraire: heure,
    retardMoyenMin: Math.round(retard * 10) / 10,
  }
}

function vecteur(d) {
  return [
    Math.round((1 - d.tauxPresenceRecent) * 10000) / 10000,
    d.absencesConsecutives,
    d.tendanceAbsence || 0,
    d.creneauHoraire <= 8 ? 1 : 0,
    d.creneauHoraire >= 16 ? 1 : 0,
    d.retardMoyenMin || 0,
  ]
}

function normaliser(model, x) {
  const out = []
  for (let j = 0; j < x.length; j++) {
    const mu = model.mu && typeof model.mu[j] === 'number' ? model.mu[j] : 0
    const sd = model.sd && typeof model.sd[j] === 'number' && model.sd[j] !== 0 ? model.sd[j] : 1
    out.push((x[j] - mu) / sd)
  }
  return out
}

function logitDepuisZ(model, z) {
  if (model.type === 'mlp' && Array.isArray(model.W1) && Array.isArray(model.W2)) {
    let out = model.b2 || 0
    for (let k = 0; k < model.W1.length; k++) {
      let s = (model.b1 && model.b1[k]) || 0
      const row = model.W1[k]
      for (let j = 0; j < z.length; j++) s += z[j] * row[j]
      out += Math.tanh(s) * model.W2[k]
    }
    return out
  }
  let s = model.b || 0
  for (let j = 0; j < z.length; j++) s += z[j] * model.w[j]
  return s
}

function score(model, d) {
  const x = vecteur(d)
  // Support des anciens modèles 5 variables si nécessaire
  const noms = Array.isArray(model.noms) ? model.noms : NOMS
  const vec = noms.length === 5 ? [x[0], x[1], x[3], x[4], x[5]] : x
  const z = normaliser(model, vec)
  return sigmoid(logitDepuisZ(model, z))
}

function formaterValeur(nom, d) {
  if (nom === 'tauxAbsenceRecent') {
    return Math.round((1 - d.tauxPresenceRecent) * 100) + ' %'
  }
  if (nom === 'absencesConsecutives') {
    const n = d.absencesConsecutives || 0
    return n === 0 ? 'aucune série' : n + ' de suite'
  }
  if (nom === 'tendanceAbsence') {
    const pts = Math.round((d.tendanceAbsence || 0) * 100)
    if (pts > 0) return '+' + pts + ' pts'
    if (pts < 0) return pts + ' pts'
    return 'stable'
  }
  if (nom === 'creneauTot') {
    return d.creneauHoraire + 'h'
  }
  if (nom === 'creneauTard') {
    return d.creneauHoraire + 'h'
  }
  if (nom === 'retardMoyenMin') {
    const r = Math.round((d.retardMoyenMin || 0) * 10) / 10
    return r === 0 ? '0 min' : r + ' min'
  }
  return ''
}

function contributionsLocales(model, d) {
  const x = vecteur(d)
  const noms = Array.isArray(model.noms) ? model.noms : NOMS
  const vec = noms.length === 5 ? [x[0], x[1], x[3], x[4], x[5]] : x
  const z = normaliser(model, vec)
  const baseLogit = logitDepuisZ(model, z)
  const contribs = []
  let totalAbs = 0

  for (let j = 0; j < noms.length; j++) {
    const nom = noms[j]
    let c = 0
    if (model.type === 'mlp') {
      const zSans = z.slice()
      zSans[j] = 0
      c = baseLogit - logitDepuisZ(model, zSans)
    } else {
      c = z[j] * model.w[j]
    }
    totalAbs += Math.abs(c)
    contribs.push({ nom: nom, contribution: c })
  }

  return contribs.map((item) => {
    const estPos = item.contribution >= 0
    const pct = totalAbs > 0 ? Math.round((Math.abs(item.contribution) / totalAbs) * 100) : 0
    return {
      nom: item.nom,
      libelle: estPos ? LIBELLES[item.nom] || item.nom : LIBELLES_PROTECTEURS[item.nom] || item.nom,
      valeur: formaterValeur(item.nom, d),
      contribution: Math.round(item.contribution * 1000) / 1000,
      impactPct: pct,
    }
  })
}

// Les 3 contributions les plus fortes (positives) au score, en français lisible (rétro-compatible)
function facteurs(model, d) {
  const items = contributionsLocales(model, d)
  return items
    .filter((f) => f.contribution > 0.05)
    .sort((a, b) => b.contribution - a.contribution)
    .slice(0, 3)
    .map((f) => f.libelle)
}

function niveau(model, s, seuilPersonnalise) {
  const seuilEleve =
    typeof seuilPersonnalise === 'number' && !isNaN(seuilPersonnalise)
      ? seuilPersonnalise
      : model.seuils && typeof model.seuils.eleve === 'number'
        ? model.seuils.eleve
        : 0.4
  const seuilMoyen =
    typeof seuilPersonnalise === 'number' && !isNaN(seuilPersonnalise)
      ? Math.max(0.05, Math.round(seuilEleve * 0.6 * 100) / 100)
      : model.seuils && typeof model.seuils.moyen === 'number'
        ? model.seuils.moyen
        : 0.2
  if (s >= seuilEleve) return 'eleve'
  if (s >= seuilMoyen) return 'moyen'
  return 'faible'
}

function confiance(s) {
  const marge = Math.abs(s - 0.5)
  if (marge >= 0.3) {
    return {
      code: 'elevee',
      label: 'Forte',
      detail: 'Signal net du modèle (score éloigné de la zone d’incertitude 50 %).',
    }
  }
  if (marge >= 0.15) {
    return {
      code: 'moderee',
      label: 'Modérée',
      detail: 'Tendance présente mais à confirmer par votre observation en salle.',
    }
  }
  return {
    code: 'faible',
    label: 'Faible',
    detail: 'Score proche de la zone d’incertitude : interpréter avec prudence.',
  }
}

function recommanderAction(s, niv, d) {
  if (niv === 'eleve') {
    if ((d.absencesConsecutives || 0) >= 2) {
      return 'Prendre des nouvelles discrètement (message bienveillant ou court échange après la séance) pour vérifier s’il y a une difficulté.'
    }
    return 'Surveiller sa présence à cette séance et envisager un point individuel rapide si l’absence se confirme.'
  }
  if (niv === 'moyen') {
    if ((d.tendanceAbsence || 0) >= 0.25) {
      return 'Tendance en hausse : garder un œil sur les 2 prochaines séances, sans intervention immédiate.'
    }
    return 'Vigilance simple : aucune démarche nécessaire sauf nouvelle absence.'
  }
  return 'Aucune action requise : profil d’assiduité rassurant.'
}

function explication(model, d, seuilPersonnalise) {
  const s = score(model, d)
  const niv = niveau(model, s, seuilPersonnalise)
  const pct = Math.round(s * 100)
  const all = contributionsLocales(model, d)

  const aggravants = all
    .filter((f) => f.contribution > 0.05)
    .sort((a, b) => b.contribution - a.contribution)
    .slice(0, 3)

  const protecteurs = all
    .filter((f) => f.contribution < -0.05)
    .sort((a, b) => a.contribution - b.contribution)
    .slice(0, 2)

  const libNiv = niv === 'eleve' ? 'Risque élevé' : niv === 'moyen' ? 'Risque modéré' : 'Risque faible'
  let phrase = libNiv + ' (' + pct + ' %) : '
  if (aggravants.length === 0) {
    phrase += 'aucun facteur de risque notable détecté'
    if (protecteurs.length > 0) {
      phrase += ', porté par ' + protecteurs.map((p) => p.libelle).join(' et ')
    }
    phrase += '.'
  } else {
    phrase += 'lié principalement à ' + aggravants.map((a) => a.libelle + ' (' + a.valeur + ')').join(', ')
    if (protecteurs.length > 0) {
      phrase += ' ; nuancé par ' + protecteurs[0].libelle
    }
    phrase += '.'
  }

  return {
    phrase: phrase,
    aggravants: aggravants,
    protecteurs: protecteurs,
    tousFacteurs: all.slice().sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution)),
    actionSuggeree: recommanderAction(s, niv, d),
  }
}

module.exports = {
  FENETRE,
  FENETRE_TENDANCE,
  NOMS,
  LIBELLES,
  LIBELLES_PROTECTEURS,
  DESCRIPTIONS_DESCRIPTEURS,
  descripteurs,
  vecteur,
  score,
  facteurs,
  explication,
  niveau,
  confiance,
  recommanderAction,
  sigmoid,
}
