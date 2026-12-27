// Code court alphanumérique sans caractères ambigus (0, O, 1, I)

export const ALPHABET_CODE_COURT = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

/**
 * Normalise un code court (majuscules, suppression des espaces/tirets) au format ABC-234.
 * Retourne null si le format ou l'alphabet est invalide.
 */
export function normaliserCodeCourt(saisie) {
  if (typeof saisie !== 'string') return null
  const nettoye = saisie.toUpperCase().replace(/[\s-]+/g, '')
  if (nettoye.length !== 6) return null
  for (let i = 0; i < nettoye.length; i++) {
    if (!ALPHABET_CODE_COURT.includes(nettoye[i])) {
      return null
    }
  }
  return `${nettoye.slice(0, 3)}-${nettoye.slice(3, 6)}`
}

export function estCodeCourtValide(saisie) {
  return normaliserCodeCourt(saisie) !== null
}

export function genererCodeCourt(randomFn = Math.random) {
  let brut = ''
  for (let i = 0; i < 6; i++) {
    const idx = Math.floor(randomFn() * ALPHABET_CODE_COURT.length) % ALPHABET_CODE_COURT.length
    brut += ALPHABET_CODE_COURT[idx]
  }
  return `${brut.slice(0, 3)}-${brut.slice(3, 6)}`
}
