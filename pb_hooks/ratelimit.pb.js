/// <reference path="../pb_data/types.d.ts" />

// Limitation de débit sur l'authentification (5 échecs / 5 min / IP)
// + association d'appareil de confiance et détection de connexions suspectes / sessions simultanées (étudiants)
onRecordAuthWithPasswordRequest((e) => {
  const shared = require(__hooks + '/shared.js')
  const ip = e.realIP() || 'unknown'
  const key = 'login:' + ip
  const fenetreMs = 5 * 60 * 1000

  if (shared.isRateLimited(key, 5, fenetreMs)) {
    return e.json(429, {
      code: 'TROP_DE_TENTATIVES',
      message: 'Trop de tentatives de connexion. Veuillez patienter 5 minutes.',
    })
  }

  // Émettre le cookie HttpOnly d'appareil AVANT e.next() (e.next() envoie les en-têtes HTTP)
  let rawCookieId = ''
  if (e.record && e.record.getString('role') === 'etudiant') {
    rawCookieId = shared.assurerCookieAppareil(e)
  }

  try {
    e.next()
    shared.clearRateLimit(key)
  } catch (err) {
    shared.recordRateLimitHit(key, fenetreMs)
    throw err
  }

  // Protection anti-partage de comptes pour les étudiants (non bloquante à la connexion :
  // la connexion et le droit de pointer sont deux autorisations indépendantes).
  try {
    if (!e.record || e.record.getString('role') !== 'etudiant') return
    const rawDeviceId = shared.lireHeader(e, 'X-Device-Id')
    const deviceHash = shared.hashDeviceId(rawDeviceId)
    const cookieHash = shared.hashDeviceCookie(rawCookieId)
    if (!deviceHash) return

    const deviceLabel = shared.normaliserLibelleAppareil(
      shared.lireHeader(e, 'X-Device-Label') || 'Appareil inconnu',
    )
    const nowMs = Date.now()
    const nowIso = new Date(nowMs).toISOString()
    const user = $app.findRecordById('users', e.record.id)
    const trustedHash = user.getString('appareilId')
    const trustedCookieHash = user.getString('appareilCookieHash')
    const trustedLabel = user.getString('appareilLabel')
    const lastSessionMs = shared.parsePbDateMs(user.getString('sessionActiveLe'))
    const prevSessionId = user.getString('sessionActiveId')
    const currentSessionId = shared.sha256Hex(deviceHash + ':' + nowIso).slice(0, 32)

    // Vérifier si l'appareil (X-Device-Id ou cookie HttpOnly) est déjà associé à un autre étudiant
    const autreCompte = shared.trouverAutreEtudiantParAppareil(deviceHash, cookieHash, user.id)
    if (autreCompte) {
      // Ne jamais lier ni écraser l'association d'un appareil déjà attribué à un autre compte.
      // La connexion reste autorisée, mais le pointage sera refusé côté serveur.
      shared.logAudit(
        'CONNEXION_APPAREIL_AUTRE_COMPTE',
        'users',
        user.id,
        null,
        {
          nouvelAppareil: deviceLabel,
          vecteur: autreCompte.vecteur,
          proprietaireAppareilId: autreCompte.user.id,
        },
        user,
        ip,
      )
      shared.creerNotification(
        user.id,
        'Appareil déjà associé à un autre compte',
        'Votre connexion est autorisée, mais cet appareil est déjà associé à un autre compte étudiant. Le pointage de présence est bloqué depuis cet appareil.',
        'anomalie_pointage',
        '/profil',
      )
      shared.notifierAdmins(
        'Connexion étudiant sur appareil déjà associé',
        user.getString('nom') +
          ' (' +
          user.email() +
          ') s’est connecté depuis un appareil (« ' +
          deviceLabel +
          ' ») déjà associé à un autre compte étudiant (' +
          autreCompte.user.getString('nom') +
          ').',
        'anomalie_pointage',
        '/admin/utilisateurs?onglet=appareils',
      )
      return
    }

    if (!trustedHash) {
      // Première connexion depuis un appareil libre : liaison automatique comme appareil de confiance
      user.set('appareilId', deviceHash)
      if (cookieHash) user.set('appareilCookieHash', cookieHash)
      user.set('appareilLabel', deviceLabel)
      user.set('appareilLieLe', nowIso)
      user.set('sessionActiveId', currentSessionId)
      user.set('sessionActiveLe', nowIso)
      $app.save(user)
      shared.logAudit(
        'APPAREIL_CONFIANCE_LIE',
        'users',
        user.id,
        null,
        { label: deviceLabel },
        user,
        ip,
      )
    } else if (trustedHash === deviceHash) {
      // Connexion légitime depuis l'appareil de confiance
      user.set('sessionActiveId', currentSessionId)
      user.set('sessionActiveLe', nowIso)
      if (!trustedCookieHash && cookieHash) {
        user.set('appareilCookieHash', cookieHash)
      }
      if (deviceLabel && deviceLabel !== trustedLabel) {
        user.set('appareilLabel', deviceLabel)
      }
      $app.save(user)
    } else {
      // Connexion suspecte depuis un nouvel appareil : journalisation + alertes
      const sessionRecente =
        prevSessionId && Number.isFinite(lastSessionMs) && nowMs - lastSessionMs < 30 * 60 * 1000
      shared.logAudit(
        sessionRecente ? 'CONNEXION_NOUVEL_APPAREIL_SIMULTANEE' : 'CONNEXION_NOUVEL_APPAREIL',
        'users',
        user.id,
        { appareilConfiance: trustedLabel || 'Appareil enregistré' },
        { nouvelAppareil: deviceLabel, sessionRecente: Boolean(sessionRecente) },
        user,
        ip,
      )
      shared.creerNotification(
        user.id,
        'Connexion depuis un nouvel appareil',
        'Votre compte s’est connecté depuis « ' +
          deviceLabel +
          ' ». Si ce n’est pas vous, contactez l’administration. Le pointage QR reste réservé à votre appareil habituel.',
        'anomalie_pointage',
        '/profil',
      )
      shared.notifierAdmins(
        'Connexion étudiant sur nouvel appareil',
        user.getString('nom') +
          ' (' +
          user.email() +
          ') s’est connecté depuis « ' +
          deviceLabel +
          ' » (appareil habituel : « ' +
          (trustedLabel || 'inconnu') +
          ' »)' +
          (sessionRecente ? ' — session récente active (< 30 min).' : '.'),
        'anomalie_pointage',
        '/admin/utilisateurs?onglet=appareils',
      )
    }
  } catch (devErr) {
    console.error('Erreur vérification appareil au login:', devErr)
  }
}, 'users')
