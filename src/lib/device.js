// Identifiant persistant d'appareil (compatible HTTP local non sécurisé).
const CLE_STOCKAGE = 'presenceqr_device_id'

function genererIdentifiantAleatoire() {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint8Array(16)
    crypto.getRandomValues(buf)
    return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('')
  }
  return (
    Date.now().toString(36) +
    '-' +
    Math.random().toString(36).slice(2) +
    '-' +
    Math.random().toString(36).slice(2)
  )
}

export function obtenirIdAppareil() {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return ''
  }
  try {
    let id = window.localStorage.getItem(CLE_STOCKAGE)
    if (!id || id.length < 12) {
      id = genererIdentifiantAleatoire()
      window.localStorage.setItem(CLE_STOCKAGE, id)
    }
    return id
  } catch {
    return ''
  }
}

export function obtenirLibelleAppareil() {
  if (typeof navigator === 'undefined') return 'Navigateur'
  const ua = String(navigator.userAgent || '')
  let os = 'Appareil'
  if (/iPhone/i.test(ua)) os = 'iPhone'
  else if (/iPad/i.test(ua)) os = 'iPad'
  else if (/Android/i.test(ua)) os = 'Android'
  else if (/Windows/i.test(ua)) os = 'Windows'
  else if (/Mac OS X/i.test(ua)) os = 'macOS'
  else if (/Linux/i.test(ua)) os = 'Linux'

  let nav = 'Navigateur'
  if (/Edg\//i.test(ua)) nav = 'Edge'
  else if (/Chrome\//i.test(ua)) nav = 'Chrome'
  else if (/Firefox\//i.test(ua)) nav = 'Firefox'
  else if (/Safari\//i.test(ua)) nav = 'Safari'

  return `${os} - ${nav}`
}

export function entetesAppareil() {
  const id = obtenirIdAppareil()
  if (!id) return {}
  return {
    'X-Device-Id': id,
    'X-Device-Label': obtenirLibelleAppareil(),
  }
}
