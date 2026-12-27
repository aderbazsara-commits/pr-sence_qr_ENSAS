// Règles pures d'assiduité : plage horaire, retard, unicité, totaux de feuille.

function toMs(val) {
  if (typeof val === 'number') return val
  const ms = Date.parse(val)
  return Number.isFinite(ms) ? ms : NaN
}


export function estDansPlagePointage(
  debutIso,
  finIso,
  maintenantMs = Date.now(),
  margeAvantMin = 0,
) {
  const debutMs = toMs(debutIso)
  const finMs = toMs(finIso)
  if (!Number.isFinite(debutMs) || !Number.isFinite(finMs) || finMs < debutMs) {
    return { autorise: false, motif: 'PLAGE_INVALIDE' }
  }
  const margeAvant = Math.max(0, Number(margeAvantMin) || 0)
  if (maintenantMs < debutMs - margeAvant * 60000) {
    return { autorise: false, motif: 'AVANT_DEBUT' }
  }
  if (maintenantMs > finMs) {
    return { autorise: false, motif: 'FIN_DEPASSEE' }
  }
  return { autorise: true }
}



export function doitCloturerAutomatiquement(finIso, maintenantMs = Date.now()) {
  const finMs = toMs(finIso)
  if (!Number.isFinite(finMs)) return false
  return maintenantMs > finMs
}


export function calculerStatutPresence(debutIso, seuilRetardMin = 15, arriveeMs = Date.now()) {
  const debutMs = toMs(debutIso)
  const arrMs = toMs(arriveeMs)
  if (!Number.isFinite(debutMs) || !Number.isFinite(arrMs)) {
    return 'present'
  }
  const seuil = Math.max(0, Number(seuilRetardMin) || 0)
  return arrMs > debutMs + seuil * 60000 ? 'retard' : 'present'
}


export function verifierUnicitePresence(presences, seanceId, etudiantId) {
  if (!Array.isArray(presences)) return true
  return !presences.some((p) => p.seance === seanceId && p.etudiant === etudiantId)
}

export function calculerTotauxFeuille(etudiantsGroupe = [], presences = []) {
  const parEtudiant = new Map()
  for (const p of presences) {
    if (p && p.etudiant) {
      parEtudiant.set(p.etudiant, p)
    }
  }

  let presents = 0
  let retards = 0
  let absents = 0

  const lignes = etudiantsGroupe.map((etu) => {
    const p = parEtudiant.get(etu.id)
    if (!p) {
      absents += 1
      return {
        etudiantId: etu.id,
        nom: etu.nom,
        email: etu.email,
        statut: 'absent',
        arrivee: null,
        saisie: null,
      }
    }
    if (p.statut === 'retard') {
      retards += 1
    } else {
      presents += 1
    }
    return {
      etudiantId: etu.id,
      nom: etu.nom,
      email: etu.email,
      statut: p.statut === 'retard' ? 'retard' : 'present',
      arrivee: p.arrivee || null,
      saisie: p.saisie || null,
    }
  })

  const effectif = etudiantsGroupe.length
  const totalAssistes = presents + retards
  const tauxPresence = effectif > 0 ? Math.round((totalAssistes / effectif) * 1000) / 10 : 0

  return {
    effectif,
    presents,
    retards,
    absents,
    totalAssistes,
    tauxPresence,
    lignes,
  }
}
