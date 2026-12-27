import QRCode from 'qrcode'

export function estHoteLocal(hostname) {
  const h = String(hostname || '').toLowerCase()
  return h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h === '::1'
}

export function resoudreBaseUrlQr(baseUrlServeur = '') {
  const serveur = String(baseUrlServeur || '')
    .trim()
    .replace(/\/+$/, '')

  if (typeof window === 'undefined') {
    return serveur
  }

  const { origin, hostname } = window.location
  // Si l'interface enseignant est ouverte sur localhost, encoder l'URL LAN fournie par PocketBase.
  if (estHoteLocal(hostname) && serveur) {
    return serveur
  }

  return origin
}

export async function genererQrSvg(url) {
  return QRCode.toString(url, {
    type: 'svg',
    errorCorrectionLevel: 'M',
    margin: 2,
    color: {
      dark: '#111827',
      light: '#ffffff',
    },
  })
}

export function construireUrlPointage(seanceId, jeton, baseUrlServeur = '') {
  const base = resoudreBaseUrlQr(baseUrlServeur)
  return `${base}/p/${encodeURIComponent(seanceId)}?j=${encodeURIComponent(jeton)}`
}
