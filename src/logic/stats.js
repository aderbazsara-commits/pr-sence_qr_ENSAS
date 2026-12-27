// Calculs purs de statistiques, bilans par module et courbe d'assiduité.

export function calculerTauxAssiduite(nbPresences, nbSeances) {
  if (!nbSeances || nbSeances <= 0) return 0
  const brut = (Math.max(0, nbPresences) / nbSeances) * 100
  return Math.min(100, Math.round(brut * 10) / 10)
}

/**
 * Bilan d'un étudiant sur un ensemble de séances d'un module.
 */
export function calculerBilanEtudiantModule(seancesModule = [], presencesEtudiant = []) {
  const seanceIds = new Set(seancesModule.map((s) => s.id))
  const presencesFiltrees = presencesEtudiant.filter((p) => seanceIds.has(p.seance))

  let nbPresents = 0
  let nbRetards = 0
  const dejaComptees = new Set()

  for (const p of presencesFiltrees) {
    if (dejaComptees.has(p.seance)) continue
    dejaComptees.add(p.seance)
    if (p.statut === 'retard') {
      nbRetards += 1
    } else {
      nbPresents += 1
    }
  }

  const nbSeances = seancesModule.length
  const nbPresences = nbPresents + nbRetards
  const nbAbsents = Math.max(0, nbSeances - nbPresences)
  const taux = calculerTauxAssiduite(nbPresences, nbSeances)

  return {
    nbSeances,
    nbPresents,
    nbRetards,
    nbPresences,
    nbAbsents,
    taux,
  }
}

/**
 * Construit la série chronologique des taux de présence séance par séance.
 */
export function calculerCourbeSeances(seances = [], presences = [], effectifParGroupe = {}) {
  const tries = [...seances].sort((a, b) => Date.parse(a.debut) - Date.parse(b.debut))
  const compteParSeance = new Map()
  for (const p of presences) {
    const key = p.seance
    if (!compteParSeance.has(key)) compteParSeance.set(key, new Set())
    compteParSeance.get(key).add(p.etudiant)
  }

  return tries.map((s) => {
    const effectif = Number(effectifParGroupe[s.groupe] ?? s.effectif ?? 0)
    const presents = compteParSeance.get(s.id)?.size ?? 0
    return {
      seanceId: s.id,
      debut: s.debut,
      groupe: s.groupe,
      effectif,
      presents,
      taux: calculerTauxAssiduite(presents, effectif),
    }
  })
}

/**
 * Retourne les étudiants dont le taux est strictement inférieur au seuil donné.
 */
export function etudiantsSousSeuil(bilansEtudiants = [], seuilPourcent = 75) {
  return bilansEtudiants
    .filter((b) => Number(b.taux) < seuilPourcent)
    .sort((a, b) => a.taux - b.taux)
}
