import { pb } from './pb.js'
import { entetesAppareil } from './device.js'

const MESSAGES_ERREUR = {
  PHOTO_REQUISE: 'Prenez une photo de votre visage pour pointer.',
  PHOTO_INVALIDE: 'Photo refusée (JPEG ou PNG, 2 Mo maximum).',
  DEJA_POINTE: 'Vous avez déjà enregistré votre présence pour cette séance.',
  SEANCE_CLOSE: 'Cette séance est close : le pointage n’est plus accepté.',
  HORS_PLAGE: 'Pointage refusé : vous êtes en dehors de la plage horaire autorisée.',
  JETON_INVALIDE: 'Le QR code a expiré ou est invalide. Scannez le code affiché à l’écran.',
  JETON_EXPIRE: 'Le QR code a expiré. Scannez le nouveau code affiché à l’écran.',
  MAUVAIS_GROUPE: 'Vous n’appartenez pas au groupe de cette séance.',
  COMPTE_INACTIF: 'Votre compte a été désactivé par l’administration.',
  TROP_DE_TENTATIVES: 'Trop de tentatives. Veuillez patienter avant de réessayer.',
  MODULE_IA_ABSENT: 'Alerte d’assiduité indisponible (module IA non installé).',
  APPAREIL_NON_RECONNU:
    'Cet appareil n’est pas votre appareil de confiance. Utilisez votre téléphone habituel ou demandez à l’administration de réinitialiser votre appareil.',
  APPAREIL_DEJA_UTILISE:
    'Cet appareil a déjà été utilisé pour pointer un autre étudiant durant cette séance.',
  APPAREIL_ASSOCIE_AUTRE_COMPTE:
    "Pointage impossible : cet appareil est déjà associé à un autre compte étudiant. Veuillez utiliser votre appareil habituel ou contacter l'administration.",
}

export class ErreurApi extends Error {
  constructor(message, { status = 500, code = 'ERREUR_SERVEUR', details = null } = {}) {
    super(message)
    this.name = 'ErreurApi'
    this.status = status
    this.code = code
    this.details = details
  }
}

export function messagePourCode(code, fallback) {
  return MESSAGES_ERREUR[code] || fallback || 'Une erreur est survenue.'
}

export async function apiRequest(path, options = {}) {
  const { method = 'GET', body = null, headers = {}, skipAuth = false } = options
  const reqHeaders = { ...entetesAppareil(), ...headers }

  if (!skipAuth && pb.authStore.token) {
    reqHeaders.Authorization = pb.authStore.token
  }

  let fetchBody = body
  if (body !== null && typeof body === 'object' && !(body instanceof FormData)) {
    reqHeaders['Content-Type'] = 'application/json'
    fetchBody = JSON.stringify(body)
  }

  const baseUrl = typeof window !== 'undefined' ? window.location.origin : ''
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: reqHeaders,
    body: fetchBody,
    credentials: 'same-origin',
  })

  const contentType = response.headers.get('content-type') || ''
  let data = null
  if (contentType.includes('application/json')) {
    data = await response.json().catch(() => null)
  } else if (!response.ok) {
    const txt = await response.text().catch(() => '')
    data = { message: txt }
  }

  if (!response.ok) {
    const code = data?.code || data?.data?.code || `HTTP_${response.status}`
    const msg = messagePourCode(code, data?.message)
    if (response.status === 401 && code === 'COMPTE_INACTIF') {
      pb.authStore.clear()
    }
    throw new ErreurApi(msg, { status: response.status, code, details: data })
  }

  return data
}