/// <reference path="../pb_data/types.d.ts" />

// Routes sécurisées de pointage et de gestion manuelle des présences

// Le jeton QR expire en 20 s : on le vérifie dès le scan et on remet un ticket de 2 min
// (lié à cet étudiant et à cette séance) pour laisser le temps de prendre la photo.
routerAdd('POST', '/api/presenceqr/pointer/preparer', (e) => {
  const shared = require(__hooks + '/shared.js')
  const auth = shared.ensureActiveAuth(e)
  if (!auth.ok) return e.json(auth.status, { code: auth.code, message: auth.message })
  const user = auth.user
  if (user.getString('role') !== 'etudiant') {
    return e.json(403, { code: 'ACCES_REFUSE', message: 'Réservé aux étudiants.' })
  }
  if (!shared.checkRateLimit('preparer:' + user.id, 10, 60000)) {
    return e.json(429, { code: 'TROP_DE_TENTATIVES', message: 'Trop de requêtes. Veuillez patienter.' })
  }

  const body = new DynamicModel({ seanceId: '', jeton: '' })
  e.bindBody(body)
  let seance
  try {
    seance = $app.findRecordById('seances', body.seanceId)
  } catch {
    return e.json(404, { code: 'SEANCE_INTROUVABLE', message: 'Séance introuvable.' })
  }
  if (user.getString('groupeId') !== seance.getString('groupe')) {
    return e.json(403, { code: 'MAUVAIS_GROUPE', message: 'Vous n’appartenez pas au groupe de cette séance.' })
  }
  const check = shared.verifierJeton(body.jeton, seance.id, shared.getTokenSecret(), Date.now())
  if (!check.valide) {
    return e.json(400, {
      code: check.motif === 'JETON_EXPIRE' ? 'JETON_EXPIRE' : 'JETON_INVALIDE',
      message: 'Le QR code est expiré ou invalide.',
    })
  }
  return e.json(200, { ticket: shared.creerTicketPhoto(seance.id, user.id) })
})

routerAdd('POST', '/api/presenceqr/pointer', (e) => {
  const shared = require(__hooks + '/shared.js')
  const auth = shared.ensureActiveAuth(e)
  if (!auth.ok) return e.json(auth.status, { code: auth.code, message: auth.message })

  const user = auth.user
  if (user.getString('role') !== 'etudiant') {
    return e.json(403, {
      code: 'ACCES_REFUSE',
      message: 'Seuls les étudiants peuvent pointer leur présence.',
    })
  }

  // S16 : 10 tentatives / min / utilisateur
  if (!shared.checkRateLimit('pointer:' + user.id, 10, 60000)) {
    return e.json(429, {
      code: 'TROP_DE_TENTATIVES',
      message: 'Trop de requêtes de pointage. Veuillez patienter.',
    })
  }

  // Seuls seanceId, jeton et codeCourt sont lus : arrivee/statut/etudiant/ipClient envoyés par le client sont ignorés (S03)
  const body = new DynamicModel({
    seanceId: '',
    jeton: '',
    codeCourt: '',
    ticket: '',
  })
  e.bindBody(body)

  let seance = null
  if (body.seanceId) {
    try {
      seance = $app.findRecordById('seances', body.seanceId)
    } catch {
      return e.json(404, { code: 'SEANCE_INTROUVABLE', message: 'Séance introuvable.' })
    }
  } else if (body.codeCourt) {
    const codeNorm = shared.normaliserCodeCourt(body.codeCourt)
    if (!codeNorm) {
      return e.json(400, { code: 'JETON_INVALIDE', message: 'Code court invalide.' })
    }
    const found = $app.findRecordsByFilter('seances', 'codeCourt = {:c}', '', 1, 0, { c: codeNorm })
    if (found.length === 0) {
      return e.json(404, { code: 'JETON_INVALIDE', message: 'Code court introuvable.' })
    }
    seance = found[0]
  } else {
    return e.json(400, { code: 'JETON_INVALIDE', message: 'Identifiant de séance manquant.' })
  }

  const nowMs = Date.now()
  shared.cloturerSiExpiree(seance, nowMs)

  if (!seance.getBool('ouvert') || seance.getString('statut') !== 'ouverte') {
    return e.json(400, {
      code: 'SEANCE_CLOSE',
      message: 'Cette séance est close : le pointage n’est plus accepté.',
    })
  }

  // S02 : vérification stricte du groupe
  if (user.getString('groupeId') !== seance.getString('groupe')) {
    return e.json(403, {
      code: 'MAUVAIS_GROUPE',
      message: 'Vous n’appartenez pas au groupe de cette séance.',
    })
  }

  // Contrôle de plage horaire côté serveur
  const debutMs = shared.parsePbDateMs(seance.getString('debut'))
  const finMs = shared.parsePbDateMs(seance.getString('fin'))
  if (!Number.isFinite(debutMs) || !Number.isFinite(finMs) || nowMs < debutMs) {
    return e.json(400, {
      code: 'HORS_PLAGE',
      message: 'Le pointage est refusé en dehors de la plage horaire de la séance.',
    })
  }
  if (nowMs > finMs) {
    return e.json(400, {
      code: 'SEANCE_CLOSE',
      message: 'L’horaire de fin de la séance est dépassé : séance clôturée.',
    })
  }

  // S08 : vérification du jeton signé ou du code court au moment de l'écriture
  let saisie = ''
  if (body.ticket) {
    if (!shared.verifierTicketPhoto(body.ticket, seance.id, user.id)) {
      return e.json(400, {
        code: 'JETON_EXPIRE',
        message: 'Le délai de prise de photo est dépassé. Scannez à nouveau le QR code.',
      })
    }
    saisie = 'qr'
  } else if (body.jeton) {
    const check = shared.verifierJeton(body.jeton, seance.id, shared.getTokenSecret(), nowMs)
    if (!check.valide) {
      return e.json(400, {
        code: check.motif === 'JETON_EXPIRE' ? 'JETON_EXPIRE' : 'JETON_INVALIDE',
        message: 'Le QR code est expiré ou invalide.',
      })
    }
    saisie = 'qr'
  } else if (body.codeCourt) {
    const codeNorm = shared.normaliserCodeCourt(body.codeCourt)
    if (!codeNorm || codeNorm !== seance.getString('codeCourt')) {
      return e.json(400, {
        code: 'JETON_INVALIDE',
        message: 'Le code court saisi est incorrect.',
      })
    }
    saisie = 'code_court'
  } else {
    return e.json(400, {
      code: 'JETON_INVALIDE',
      message: 'Un jeton QR valide ou un code court est requis.',
    })
  }

  // Vérification d'unicité avant insertion
  const existantes = $app.findRecordsByFilter(
    'presences',
    'seance = {:sid} && etudiant = {:eid}',
    '',
    1,
    0,
    { sid: seance.id, eid: user.id },
  )
  if (existantes.length > 0) {
    return e.json(409, {
      code: 'DEJA_POINTE',
      message: 'Vous avez déjà pointé votre présence pour cette séance.',
    })
  }

  // Photo obligatoire au pointage (désactivable avec PRESENCEQR_PHOTO_OBLIGATOIRE=false)
  let photos = []
  try {
    photos = e.findUploadedFiles('photo')
  } catch {
    // aucun fichier envoyé
  }
  if (photos.length === 0 && $os.getenv('PRESENCEQR_PHOTO_OBLIGATOIRE') !== 'false') {
    return e.json(400, { code: 'PHOTO_REQUISE', message: 'Prenez une photo de votre visage pour pointer.' })
  }

  // Protection anti-partage de comptes :
  // - Double identification : en-tête client X-Device-Id + cookie serveur HttpOnly `pqr_dev`
  // - Appareil de confiance permanent (users.appareilId)
  // - Verrouillage temporaire de l'appareil sur la séance en cours (levé à la clôture)
  // - Exception ponctuelle accordée par l'enseignant propriétaire (autorisationsAppareil)
  const ipClient = e.realIP() || ''
  const userAgent = shared.lireHeader(e, 'User-Agent')
  const rawDeviceId = shared.lireHeader(e, 'X-Device-Id')
  const rawCookieId = shared.assurerCookieAppareil(e)
  const deviceHash = shared.hashDeviceId(rawDeviceId)
  const cookieHash = shared.hashDeviceCookie(rawCookieId)
  const trustedHash = user.getString('appareilId')

  const autorisations = shared.lireAutorisationsAppareil(seance)
  const aException = Boolean(autorisations[user.id])

  // 1) Vérifier si l'appareil (X-Device-Id ou cookie HttpOnly pqr_dev) est déjà associé à un autre étudiant.
  //    On ne révèle jamais l'identité ni l'e-mail de l'autre compte à l'étudiant.
  if (!aException && (deviceHash || cookieHash)) {
    const autreCompte = shared.trouverAutreEtudiantParAppareil(deviceHash, cookieHash, user.id)
    if (autreCompte) {
      shared.logAudit(
        'TENTATIVE_POINTAGE_APPAREIL_AUTRE_COMPTE',
        'presences',
        seance.id,
        null,
        {
          seance: seance.id,
          etudiant: user.id,
          etudiantNom: user.getString('nom'),
          vecteur: autreCompte.vecteur,
          motif: 'APPAREIL_ASSOCIE_AUTRE_COMPTE',
        },
        user,
        ipClient,
      )
      shared.creerNotification(
        user.id,
        'Pointage bloqué : appareil déjà associé',
        "Pointage impossible : cet appareil est déjà associé à un autre compte étudiant. Veuillez utiliser votre appareil habituel ou contacter l'administration.",
        'anomalie_pointage',
        '/profil',
      )
      shared.creerNotification(
        seance.getString('enseignant'),
        'Tentative de pointage refusée',
        user.getString('nom') +
          ' a tenté de pointer depuis un appareil déjà associé à un autre compte étudiant.',
        'anomalie_pointage',
        '/enseignant/seances/' + seance.id + '/direct',
      )
      return e.json(403, {
        code: 'APPAREIL_ASSOCIE_AUTRE_COMPTE',
        message:
          "Pointage impossible : cet appareil est déjà associé à un autre compte étudiant. Veuillez utiliser votre appareil habituel ou contacter l'administration.",
      })
    }
  }

  // 2) Vérifier que l'appareil correspond à l'appareil de confiance permanent de l'étudiant
  if (!aException && trustedHash && deviceHash !== trustedHash) {
    shared.logAudit(
      'TENTATIVE_POINTAGE_APPAREIL_DIFERENT',
      'presences',
      seance.id,
      null,
      {
        seance: seance.id,
        etudiant: user.id,
        etudiantNom: user.getString('nom'),
        appareilFourni: Boolean(deviceHash),
      },
      user,
      ipClient,
    )
    shared.creerNotification(
      user.id,
      'Pointage bloqué : appareil non reconnu',
      'Un pointage QR a été bloqué car il ne provient pas de votre appareil de confiance. En cas de changement de téléphone, contactez l’administration ou demandez une autorisation exceptionnelle à l’enseignant.',
      'anomalie_pointage',
      '/profil',
    )
    shared.creerNotification(
      seance.getString('enseignant'),
      'Tentative de pointage sur appareil non reconnu',
      user.getString('nom') + ' a tenté de pointer depuis un appareil différent de son appareil habituel.',
      'anomalie_pointage',
      '/enseignant/seances/' + seance.id + '/direct',
    )
    return e.json(403, {
      code: 'APPAREIL_NON_RECONNU',
      message:
        'Cet appareil n’est pas votre appareil de confiance. Utilisez votre téléphone habituel ou demandez une autorisation à votre enseignant / l’administration.',
    })
  }

  // 3) Vérifier le verrouillage temporaire de l'appareil sur la séance en cours
  if (!aException && (deviceHash || cookieHash)) {
    const dejaParHeader = deviceHash
      ? $app.findRecordsByFilter(
          'presences',
          'seance = {:sid} && deviceHash = {:dh} && etudiant != {:eid}',
          '',
          1,
          0,
          { sid: seance.id, dh: deviceHash, eid: user.id },
        )
      : []
    const dejaParCookie =
      dejaParHeader.length === 0 && cookieHash
        ? $app.findRecordsByFilter(
            'presences',
            'seance = {:sid} && deviceCookieHash = {:ch} && etudiant != {:eid}',
            '',
            1,
            0,
            { sid: seance.id, ch: cookieHash, eid: user.id },
          )
        : []

    if (dejaParHeader.length > 0 || dejaParCookie.length > 0) {
      shared.logAudit(
        'TENTATIVE_POINTAGE_MEME_APPAREIL',
        'presences',
        seance.id,
        null,
        {
          seance: seance.id,
          etudiant: user.id,
          etudiantNom: user.getString('nom'),
          vecteur: dejaParHeader.length > 0 ? 'device_id' : 'cookie_httponly',
        },
        user,
        ipClient,
      )
      shared.creerNotification(
        seance.getString('enseignant'),
        'Appareil verrouillé sur cette séance',
        'Tentative de pointage pour ' +
          user.getString('nom') +
          ' depuis un téléphone déjà utilisé par un autre étudiant sur cette séance.',
        'anomalie_pointage',
        '/enseignant/seances/' + seance.id + '/direct',
      )
      return e.json(403, {
        code: 'APPAREIL_DEJA_UTILISE',
        message:
          'Cet appareil est déjà verrouillé sur un autre compte étudiant pour cette séance. Demandez à l’enseignant une autorisation exceptionnelle si nécessaire.',
      })
    }
  }

  // Calcul serveur de l'heure et du statut (S03)
  const seuilRetardMin = Math.max(0, seance.getInt('seuilRetardMin') || 15)
  const statut = nowMs > debutMs + seuilRetardMin * 60000 ? 'retard' : 'present'
  const arriveeIso = new Date(nowMs).toISOString()

  const col = $app.findCollectionByNameOrId('presences')
  const rec = new Record(col)
  rec.set('seance', seance.id)
  rec.set('etudiant', user.id)
  rec.set('arrivee', arriveeIso)
  rec.set('statut', statut)
  rec.set('saisie', saisie)
  if (photos.length > 0) rec.set('photo', photos[0])
  rec.set('auteurCreation', user.id)
  rec.set('ipClient', ipClient)
  rec.set('userAgent', userAgent.slice(0, 290))
  if (deviceHash) rec.set('deviceHash', deviceHash)
  if (cookieHash) rec.set('deviceCookieHash', cookieHash)

  try {
    $app.save(rec)
  } catch (err) {
    const msg = String(err)
    if (msg.indexOf('UNIQUE') !== -1 || msg.indexOf('unique') !== -1) {
      return e.json(409, {
        code: 'DEJA_POINTE',
        message: 'Vous avez déjà pointé votre présence pour cette séance.',
      })
    }
    if (msg.indexOf('photo') !== -1) {
      return e.json(400, {
        code: 'PHOTO_INVALIDE',
        message: 'Photo refusée (JPEG ou PNG, 2 Mo maximum).',
      })
    }
    throw err
  }

  // Consommer immédiatement l'autorisation exceptionnelle d'appareil si utilisée
  if (aException) {
    try {
      const detail = autorisations[user.id] || {}
      delete autorisations[user.id]
      seance.set('autorisationsAppareil', JSON.stringify(autorisations))
      $app.save(seance)
      shared.logAudit(
        'POINTAGE_EXCEPTION_APPAREIL_UTILISEE',
        'presences',
        rec.id,
        { autorisation: detail },
        { seance: seance.id, etudiant: user.id, statut: statut },
        user,
        ipClient,
      )
    } catch (err) {
      console.error('Erreur consommation autorisation appareil:', err)
    }
  }

  // Bonus P1-F30 : détection non bloquante de pointages multiples depuis la même IP (< 30 s)
  if (ipClient) {
    try {
      const fenetreIso = new Date(nowMs - 30000).toISOString()
      const memesIp = $app.findRecordsByFilter(
        'presences',
        'seance = {:sid} && ipClient = {:ip} && arrivee >= {:depuis} && etudiant != {:eid}',
        '',
        5,
        0,
        { sid: seance.id, ip: ipClient, depuis: fenetreIso, eid: user.id },
      )
      if (memesIp.length > 0) {
        shared.creerNotification(
          seance.getString('enseignant'),
          'Pointages rapprochés depuis la même IP',
          'Plusieurs étudiants ont pointé en moins de 30 s depuis la même adresse IP (' +
            ipClient +
            ').',
          'anomalie_pointage',
          '/enseignant/seances/' + seance.id + '/direct',
        )
      }
    } catch (err) {
      console.error('Erreur détection anomalie IP:', err)
    }
  }

  return e.json(201, {
    id: rec.id,
    seance: seance.id,
    etudiant: user.id,
    arrivee: arriveeIso,
    statut: statut,
    saisie: saisie,
  })
})

// Ajout / retrait manuel d'une présence par l'enseignant propriétaire (P1-F15)
routerAdd('POST', '/api/presenceqr/seance/{id}/manuelle', (e) => {
  const shared = require(__hooks + '/shared.js')
  const auth = shared.ensureActiveAuth(e)
  if (!auth.ok) return e.json(auth.status, { code: auth.code, message: auth.message })

  let seance
  try {
    seance = $app.findRecordById('seances', e.request.pathValue('id'))
  } catch {
    return e.json(404, { code: 'SEANCE_INTROUVABLE', message: 'Séance introuvable.' })
  }

  const isAdmin = auth.user.getString('role') === 'administrateur'
  if (!isAdmin && seance.getString('enseignant') !== auth.user.id) {
    return e.json(403, { code: 'ACCES_REFUSE', message: 'Accès réservé au propriétaire.' })
  }

  const body = new DynamicModel({
    etudiantId: '',
    action: '',
    motif: '',
  })
  e.bindBody(body)

  if (!body.etudiantId || (body.action !== 'ajouter' && body.action !== 'retirer')) {
    return e.json(400, { code: 'REQUETE_INVALIDE', message: 'Paramètres invalides.' })
  }

  let etu
  try {
    etu = $app.findRecordById('users', body.etudiantId)
  } catch {
    return e.json(404, { code: 'UTILISATEUR_INTROUVABLE', message: 'Étudiant introuvable.' })
  }

  if (etu.getString('role') !== 'etudiant') {
    return e.json(400, {
      code: 'ROLE_INVALIDE',
      message: 'Le compte ciblé n’est pas un compte étudiant.',
    })
  }

  if (etu.getString('groupeId') !== seance.getString('groupe')) {
    return e.json(400, {
      code: 'MAUVAIS_GROUPE',
      message: 'Cet étudiant n’appartient pas au groupe de la séance.',
    })
  }

  const existantes = $app.findRecordsByFilter(
    'presences',
    'seance = {:sid} && etudiant = {:eid}',
    '',
    1,
    0,
    { sid: seance.id, eid: etu.id },
  )

  if (body.action === 'ajouter') {
    if (existantes.length > 0) {
      return e.json(409, { code: 'DEJA_POINTE', message: 'Cet étudiant est déjà présent.' })
    }
    const nowMs = Date.now()
    const debutMs = shared.parsePbDateMs(seance.getString('debut'))
    const seuilRetardMin = Math.max(0, seance.getInt('seuilRetardMin') || 15)
    const statut =
      Number.isFinite(debutMs) && nowMs > debutMs + seuilRetardMin * 60000 ? 'retard' : 'present'
    // Photo obligatoire aussi pour le pointage manuel
    let photos = []
    try {
      photos = e.findUploadedFiles('photo')
    } catch {
      // aucun fichier envoyé
    }
    if (photos.length === 0 && $os.getenv('PRESENCEQR_PHOTO_OBLIGATOIRE') !== 'false') {
      return e.json(400, { code: 'PHOTO_REQUISE', message: 'Prenez la photo de l’étudiant.' })
    }
    const col = $app.findCollectionByNameOrId('presences')
    const rec = new Record(col)
    if (photos.length > 0) rec.set('photo', photos[0])
    rec.set('seance', seance.id)
    rec.set('etudiant', etu.id)
    rec.set('arrivee', new Date(nowMs).toISOString())
    rec.set('statut', statut)
    rec.set('saisie', 'manuel')
    rec.set('auteurCreation', auth.user.id)
    rec.set('ipClient', e.realIP() || '')
    $app.save(rec)

    shared.logAudit(
      'PRESENCE_MANUELLE_AJOUT',
      'presences',
      rec.id,
      null,
      {
        seance: seance.id,
        etudiant: etu.id,
        etudiantNom: etu.getString('nom'),
        statut: statut,
        motif: body.motif || '',
      },
      auth.user,
      e.realIP(),
    )

    return e.json(201, { id: rec.id, action: 'ajouter', statut: statut })
  }

  // action === 'retirer'
  if (existantes.length === 0) {
    return e.json(404, { code: 'ABSENT', message: 'Aucune présence enregistrée pour cet étudiant.' })
  }
  const cible = existantes[0]
  const avant = {
    seance: seance.id,
    etudiant: etu.id,
    etudiantNom: etu.getString('nom'),
    statut: cible.getString('statut'),
    saisie: cible.getString('saisie'),
    arrivee: cible.getString('arrivee'),
  }
  const cibleId = cible.id
  $app.delete(cible)

  shared.logAudit(
    'PRESENCE_MANUELLE_RETRAIT',
    'presences',
    cibleId,
    avant,
    { motif: body.motif || '' },
    auth.user,
    e.realIP(),
  )

  return e.json(200, { id: cibleId, action: 'retirer' })
})

// Défense en profondeur sur les opérations REST directes sur `presences`
onRecordCreateRequest((e) => {
  if (e.hasSuperuserAuth()) {
    e.next()
    return
  }
  throw new ForbiddenError('Création directe d’une présence interdite. Utilisez le pointage sécurisé.')
}, 'presences')

onRecordUpdateRequest((e) => {
  const shared = require(__hooks + '/shared.js')
  if (e.hasSuperuserAuth()) {
    e.next()
    return
  }
  if (!e.auth || !e.auth.getBool('actif')) {
    throw new UnauthorizedError('Compte inactif ou non authentifié.')
  }
  const orig = e.record.original()
  const isAdmin = e.auth.getString('role') === 'administrateur'
  if (!isAdmin) {
    if (e.auth.getString('role') !== 'enseignant') {
      throw new ForbiddenError('Un étudiant ne peut pas modifier une présence.')
    }
    const seance = $app.findRecordById('seances', orig.getString('seance'))
    if (seance.getString('enseignant') !== e.auth.id) {
      throw new ForbiddenError('Seul l’enseignant propriétaire peut modifier cette présence.')
    }
  }
  // Verrouiller les champs d'identité et de provenance
  e.record.set('seance', orig.getString('seance'))
  e.record.set('etudiant', orig.getString('etudiant'))
  e.record.set('auteurCreation', orig.getString('auteurCreation'))
  e.record.set('saisie', orig.getString('saisie'))
  e.record.set('photo', orig.getString('photo'))
  e.record.set('ipClient', orig.getString('ipClient'))
  e.record.set('userAgent', orig.getString('userAgent'))
  e.record.set('deviceHash', orig.getString('deviceHash'))
  e.record.set('deviceCookieHash', orig.getString('deviceCookieHash'))
  const avant = {
    seance: orig.getString('seance'),
    etudiant: orig.getString('etudiant'),
    statut: orig.getString('statut'),
    arrivee: orig.getString('arrivee'),
  }
  e.next()
  shared.logAudit(
    'PRESENCE_MODIFIEE',
    'presences',
    e.record.id,
    avant,
    {
      seance: e.record.getString('seance'),
      etudiant: e.record.getString('etudiant'),
      statut: e.record.getString('statut'),
      arrivee: e.record.getString('arrivee'),
    },
    e.auth,
    e.realIP(),
  )
}, 'presences')

onRecordDeleteRequest((e) => {
  const shared = require(__hooks + '/shared.js')
  if (e.hasSuperuserAuth()) {
    e.next()
    return
  }
  if (!e.auth || !e.auth.getBool('actif')) {
    throw new UnauthorizedError('Compte inactif ou non authentifié.')
  }
  const isAdmin = e.auth.getString('role') === 'administrateur'
  if (!isAdmin) {
    if (e.auth.getString('role') !== 'enseignant') {
      throw new ForbiddenError('Un étudiant ne peut pas supprimer une présence.')
    }
    const seance = $app.findRecordById('seances', e.record.getString('seance'))
    if (seance.getString('enseignant') !== e.auth.id) {
      throw new ForbiddenError('Seul l’enseignant propriétaire peut supprimer cette présence.')
    }
  }
  const avant = {
    seance: e.record.getString('seance'),
    etudiant: e.record.getString('etudiant'),
    statut: e.record.getString('statut'),
    saisie: e.record.getString('saisie'),
  }
  const recId = e.record.id
  e.next()
  shared.logAudit('PRESENCE_SUPPRIMEE', 'presences', recId, avant, null, e.auth, e.realIP())
}, 'presences')

// Autorisation exceptionnelle ponctuelle d'appareil par l'enseignant propriétaire (usage unique sur cette séance)
routerAdd('POST', '/api/presenceqr/seance/{id}/autoriser-appareil', (e) => {
  const shared = require(__hooks + '/shared.js')
  const auth = shared.ensureActiveAuth(e)
  if (!auth.ok) return e.json(auth.status, { code: auth.code, message: auth.message })

  let seance
  try {
    seance = $app.findRecordById('seances', e.request.pathValue('id'))
  } catch {
    return e.json(404, { code: 'SEANCE_INTROUVABLE', message: 'Séance introuvable.' })
  }

  const isAdmin = auth.user.getString('role') === 'administrateur'
  if (!isAdmin && seance.getString('enseignant') !== auth.user.id) {
    return e.json(403, { code: 'ACCES_REFUSE', message: 'Accès réservé au propriétaire.' })
  }

  if (seance.getString('statut') === 'close') {
    return e.json(400, {
      code: 'SEANCE_CLOSE',
      message: 'Cette séance est close : aucune autorisation d’appareil n’est nécessaire.',
    })
  }

  const body = new DynamicModel({
    etudiantId: '',
    motif: '',
  })
  e.bindBody(body)

  const motif = String(body.motif || '').trim()
  if (!body.etudiantId || motif.length < 3) {
    return e.json(400, {
      code: 'REQUETE_INVALIDE',
      message: 'L’identifiant étudiant et un motif d’au moins 3 caractères sont obligatoires.',
    })
  }

  let etu
  try {
    etu = $app.findRecordById('users', body.etudiantId)
  } catch {
    return e.json(404, { code: 'UTILISATEUR_INTROUVABLE', message: 'Étudiant introuvable.' })
  }

  if (etu.getString('role') !== 'etudiant') {
    return e.json(400, {
      code: 'ROLE_INVALIDE',
      message: 'Le compte ciblé n’est pas un compte étudiant.',
    })
  }
  if (etu.getString('groupeId') !== seance.getString('groupe')) {
    return e.json(400, {
      code: 'MAUVAIS_GROUPE',
      message: 'Cet étudiant n’appartient pas au groupe de la séance.',
    })
  }

  const autorisations = shared.lireAutorisationsAppareil(seance)
  autorisations[etu.id] = {
    autorisePar: auth.user.id,
    autoriseLe: new Date().toISOString(),
    motif: motif.slice(0, 300),
  }
  seance.set('autorisationsAppareil', JSON.stringify(autorisations))
  $app.save(seance)

  shared.logAudit(
    'AUTORISATION_EXCEPTIONNELLE_APPAREIL',
    'seances',
    seance.id,
    null,
    {
      etudiant: etu.id,
      etudiantNom: etu.getString('nom'),
      motif: motif.slice(0, 300),
    },
    auth.user,
    e.realIP(),
  )

  shared.creerNotification(
    etu.id,
    'Autorisation exceptionnelle d’appareil',
    'Votre enseignant vous autorise à pointer exceptionnellement depuis un autre appareil pour cette séance uniquement.',
    'anomalie_pointage',
    '/etudiant/code',
  )

  return e.json(200, {
    seanceId: seance.id,
    etudiantId: etu.id,
    autorise: true,
    usageUnique: true,
  })
})

// Liste sécurisée des tentatives de pointage refusées pour une séance (enseignant propriétaire ou admin)
// Expose uniquement les informations nécessaires : étudiant concerné, motif, heure et action possible.
// Aucun identifiant secret, hash, cookie, IP ou identité d'un autre étudiant n'est retourné.
routerAdd('GET', '/api/presenceqr/seance/{id}/tentatives-refusees', (e) => {
  const shared = require(__hooks + '/shared.js')
  const auth = shared.ensureActiveAuth(e)
  if (!auth.ok) return e.json(auth.status, { code: auth.code, message: auth.message })

  let seance
  try {
    seance = $app.findRecordById('seances', e.request.pathValue('id'))
  } catch {
    return e.json(404, { code: 'SEANCE_INTROUVABLE', message: 'Séance introuvable.' })
  }

  const isAdmin = auth.user.getString('role') === 'administrateur'
  if (!isAdmin && seance.getString('enseignant') !== auth.user.id) {
    return e.json(403, { code: 'ACCES_REFUSE', message: 'Accès réservé au propriétaire.' })
  }

  const seanceClose = seance.getString('statut') === 'close'
  const autorisations = shared.lireAutorisationsAppareil(seance)
  const masquees = shared.lireTentativesMasquees(seance)

  // Récupérer les étudiants déjà présents (pour savoir si l'autorisation est encore pertinente)
  const presences = $app.findRecordsByFilter('presences', 'seance = {:sid}', '', 500, 0, {
    sid: seance.id,
  })
  const dejaPresents = {}
  for (const p of presences) {
    dejaPresents[p.getString('etudiant')] = true
  }

  const logs = $app.findRecordsByFilter(
    'audit_logs',
    "collection = 'presences' && enregistrementId = {:sid} && (action = 'TENTATIVE_POINTAGE_APPAREIL_DIFERENT' || action = 'TENTATIVE_POINTAGE_MEME_APPAREIL' || action = 'TENTATIVE_POINTAGE_APPAREIL_AUTRE_COMPTE')",
    '-ts',
    100,
    0,
    { sid: seance.id },
  )

  const visibles = logs.filter((log) => !masquees[log.id])

  const items = visibles.map((log) => {
    let apres = {}
    try {
      const raw = log.getString('apres')
      if (raw && raw !== 'null') {
        const parsed = JSON.parse(raw)
        if (parsed && typeof parsed === 'object') apres = parsed
      }
    } catch {
      apres = {}
    }

    const etudiantId = apres.etudiant || log.getString('auteur') || ''
    let etudiantNom = apres.etudiantNom || ''
    let dansGroupe = false
    if (etudiantId) {
      try {
        const etu = $app.findRecordById('users', etudiantId)
        if (!etudiantNom) etudiantNom = etu.getString('nom')
        dansGroupe = etu.getString('groupeId') === seance.getString('groupe')
      } catch {
        // ignorer si supprimé
      }
    }
    if (!etudiantNom) {
      etudiantNom = log.getString('auteurLabel') || 'Étudiant'
    }

    const action = log.getString('action')
    return {
      id: log.id,
      etudiantId: etudiantId,
      etudiantNom: etudiantNom,
      motifCode: shared.codeMotifRefusPointage(action),
      motif: shared.libelleMotifRefusPointage(action),
      heure: log.getString('ts'),
      dejaPresent: Boolean(dejaPresents[etudiantId]),
      dejaAutorise: Boolean(autorisations[etudiantId]),
      peutAutoriser:
        !seanceClose &&
        dansGroupe &&
        Boolean(etudiantId) &&
        !dejaPresents[etudiantId] &&
        !autorisations[etudiantId],
    }
  })

  return e.json(200, { seanceId: seance.id, items: items })
})

// Masquage non destructif d'une ou de toutes les tentatives refusées affichées sur une séance.
// IMPORTANT : ne supprime et ne modifie JAMAIS les entrées dans `audit_logs`.
routerAdd('POST', '/api/presenceqr/seance/{id}/tentatives-refusees/masquer', (e) => {
  const shared = require(__hooks + '/shared.js')
  const auth = shared.ensureActiveAuth(e)
  if (!auth.ok) return e.json(auth.status, { code: auth.code, message: auth.message })

  let seance
  try {
    seance = $app.findRecordById('seances', e.request.pathValue('id'))
  } catch {
    return e.json(404, { code: 'SEANCE_INTROUVABLE', message: 'Séance introuvable.' })
  }

  const isAdmin = auth.user.getString('role') === 'administrateur'
  if (!isAdmin && seance.getString('enseignant') !== auth.user.id) {
    return e.json(403, { code: 'ACCES_REFUSE', message: 'Accès réservé au propriétaire.' })
  }

  const body = new DynamicModel({
    tentativeId: '',
    tout: false,
  })
  e.bindBody(body)

  const masquees = shared.lireTentativesMasquees(seance)
  const nowIso = new Date().toISOString()
  let ajoutees = 0

  if (body.tout) {
    const logs = $app.findRecordsByFilter(
      'audit_logs',
      "collection = 'presences' && enregistrementId = {:sid} && (action = 'TENTATIVE_POINTAGE_APPAREIL_DIFERENT' || action = 'TENTATIVE_POINTAGE_MEME_APPAREIL' || action = 'TENTATIVE_POINTAGE_APPAREIL_AUTRE_COMPTE')",
      '-ts',
      200,
      0,
      { sid: seance.id },
    )
    for (const log of logs) {
      if (!masquees[log.id]) {
        masquees[log.id] = nowIso
        ajoutees += 1
      }
    }
  } else {
    const tid = String(body.tentativeId || '').trim()
    if (!tid) {
      return e.json(400, { code: 'REQUETE_INVALIDE', message: 'Identifiant de tentative manquant.' })
    }
    let log = null
    try {
      log = $app.findRecordById('audit_logs', tid)
    } catch {
      return e.json(404, { code: 'TENTATIVE_INTROUVABLE', message: 'Tentative introuvable.' })
    }
    const actionsAutorisees = [
      'TENTATIVE_POINTAGE_APPAREIL_DIFERENT',
      'TENTATIVE_POINTAGE_MEME_APPAREIL',
      'TENTATIVE_POINTAGE_APPAREIL_AUTRE_COMPTE',
    ]
    if (
      log.getString('collection') !== 'presences' ||
      log.getString('enregistrementId') !== seance.id ||
      actionsAutorisees.indexOf(log.getString('action')) === -1
    ) {
      return e.json(403, {
        code: 'ACCES_REFUSE',
        message: 'Cette entrée ne correspond pas à une tentative refusée de cette séance.',
      })
    }
    if (!masquees[tid]) {
      masquees[tid] = nowIso
      ajoutees = 1
    }
  }

  seance.set('tentativesMasquees', JSON.stringify(masquees))
  $app.save(seance)

  return e.json(200, {
    seanceId: seance.id,
    masquees: ajoutees,
    auditConserve: true,
  })
})