/// <reference path="../pb_data/types.d.ts" />

// Gestion des séances : création sécurisée, jeton tournant, ouverture, clôture, récurrence, feuille et bilan

onRecordCreateRequest((e) => {
  const shared = require(__hooks + '/shared.js')
  if (e.hasSuperuserAuth()) {
    if (!e.record.getString('codeCourt')) {
      e.record.set('codeCourt', shared.genererCodeCourtUnique())
    }
    e.next()
    return
  }
  if (!e.auth || !e.auth.getBool('actif')) {
    throw new UnauthorizedError('Compte inactif ou non authentifié.')
  }
  const role = e.auth.getString('role')
  if (role !== 'enseignant' && role !== 'administrateur') {
    throw new ForbiddenError('Seuls les enseignants ou administrateurs peuvent créer une séance.')
  }
  const moduleId = e.record.getString('module')
  const groupeId = e.record.getString('groupe')
  if (role === 'enseignant') {
    e.record.set('enseignant', e.auth.id)
  }
  const check = shared.verifierAffectationSeance(
    e.record.getString('enseignant'),
    moduleId,
    groupeId,
    role === 'enseignant',
  )
  if (!check.ok) {
    if (check.status === 403) throw new ForbiddenError(check.message)
    throw new BadRequestError(check.message)
  }
  const debutMs = shared.parsePbDateMs(e.record.getString('debut'))
  const finMs = shared.parsePbDateMs(e.record.getString('fin'))
  if (!Number.isFinite(debutMs) || !Number.isFinite(finMs) || finMs <= debutMs) {
    throw new BadRequestError('La date de fin doit être postérieure à la date de début.')
  }

  e.record.set('ouvert', false)
  e.record.set('statut', 'planifiee')
  e.record.set('jeton', '')
  e.record.set('jetonExpire', '')
  e.record.set('codeCourt', shared.genererCodeCourtUnique())
  e.next()
}, 'seances')

onRecordUpdateRequest((e) => {
  const shared = require(__hooks + '/shared.js')
  if (e.hasSuperuserAuth()) {
    e.next()
    return
  }
  if (!e.auth || !e.auth.getBool('actif')) {
    throw new UnauthorizedError('Compte inactif ou non authentifié.')
  }
  const role = e.auth.getString('role')
  const orig = e.record.original()
  if (role !== 'administrateur' && orig.getString('enseignant') !== e.auth.id) {
    throw new ForbiddenError('Seul l’enseignant propriétaire peut modifier cette séance.')
  }
  const moduleId = e.record.getString('module')
  const groupeId = e.record.getString('groupe')
  if (moduleId !== orig.getString('module') || groupeId !== orig.getString('groupe')) {
    const check = shared.verifierAffectationSeance(
      orig.getString('enseignant'),
      moduleId,
      groupeId,
      role === 'enseignant',
    )
    if (!check.ok) {
      if (check.status === 403) throw new ForbiddenError(check.message)
      throw new BadRequestError(check.message)
    }
  }
  const debutMs = shared.parsePbDateMs(e.record.getString('debut'))
  const finMs = shared.parsePbDateMs(e.record.getString('fin'))
  if (!Number.isFinite(debutMs) || !Number.isFinite(finMs) || finMs <= debutMs) {
    throw new BadRequestError('La date de fin doit être postérieure à la date de début.')
  }
  // Verrouiller les champs sensibles gérés par le serveur
  e.record.set('jeton', orig.getString('jeton'))
  e.record.set('jetonExpire', orig.getString('jetonExpire'))
  e.record.set('codeCourt', orig.getString('codeCourt'))
  e.record.set('enseignant', orig.getString('enseignant'))
  e.record.set('autorisationsAppareil', orig.getString('autorisationsAppareil'))
  e.record.set('tentativesMasquees', orig.getString('tentativesMasquees'))
  e.next()
}, 'seances')

// État et renouvellement du jeton QR (propriétaire ou admin uniquement)
routerAdd('GET', '/api/presenceqr/seance/{id}/etat', (e) => {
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

  const nowMs = Date.now()
  shared.cloturerSiExpiree(seance, nowMs)

  // Renouveler le jeton toutes les 10s (validité 20s) tant que la séance est ouverte
  if (seance.getBool('ouvert')) {
    const expMs = shared.parsePbDateMs(seance.getString('jetonExpire'))
    if (!seance.getString('jeton') || !Number.isFinite(expMs) || expMs - nowMs <= 10000) {
      const { jeton, expireLe } = shared.genererJeton(
        seance.id,
        shared.getTokenSecret(),
        nowMs,
        20000,
      )
      seance.set('jeton', jeton)
      seance.set('jetonExpire', new Date(expireLe).toISOString())
      if (!seance.getString('codeCourt')) {
        seance.set('codeCourt', shared.genererCodeCourtUnique())
      }
      $app.save(seance)
    }
  }

  return e.json(200, shared.construireEtatSeance(seance, nowMs, true))
})

// Ouverture d'une séance
routerAdd('POST', '/api/presenceqr/seance/{id}/ouvrir', (e) => {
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

  const nowMs = Date.now()
  const finMs = shared.parsePbDateMs(seance.getString('fin'))
  if (Number.isFinite(finMs) && nowMs > finMs) {
    seance.set('ouvert', false)
    seance.set('statut', 'close')
    $app.save(seance)
    return e.json(400, {
      code: 'HORS_PLAGE',
      message: 'Impossible d’ouvrir : l’horaire de fin de la séance est dépassé.',
    })
  }

  const { jeton, expireLe } = shared.genererJeton(seance.id, shared.getTokenSecret(), nowMs, 20000)
  seance.set('ouvert', true)
  seance.set('statut', 'ouverte')
  seance.set('jeton', jeton)
  seance.set('jetonExpire', new Date(expireLe).toISOString())
  if (!seance.getString('codeCourt')) {
    seance.set('codeCourt', shared.genererCodeCourtUnique())
  }
  $app.save(seance)

  // Bonus P1-F31 : notifier les étudiants du groupe via SSE
  try {
    const mod = $app.findRecordById('modules', seance.getString('module'))
    const etudiants = $app.findRecordsByFilter(
      'users',
      "role = 'etudiant' && actif = true && groupeId = {:gid}",
      '',
      500,
      0,
      { gid: seance.getString('groupe') },
    )
    for (const etu of etudiants) {
      shared.creerNotification(
        etu.id,
        'Séance ouverte : ' + mod.getString('code'),
        'L’appel pour ' + mod.getString('intitule') + ' est ouvert.',
        'seance_ouverte',
        '/etudiant/code',
      )
    }
  } catch (err) {
    console.error('Erreur notification ouverture:', err)
  }

  return e.json(200, shared.construireEtatSeance(seance, nowMs, true))
})

// Clôture d'une séance
routerAdd('POST', '/api/presenceqr/seance/{id}/cloturer', (e) => {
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

  seance.set('ouvert', false)
  seance.set('statut', 'close')
  seance.set('jeton', '')
  seance.set('autorisationsAppareil', '{}')
  $app.save(seance)

  return e.json(200, shared.construireEtatSeance(seance, Date.now(), false))
})

// Création récurrente sur plusieurs semaines (P1-F21)
routerAdd('POST', '/api/presenceqr/seances/recurrence', (e) => {
  const shared = require(__hooks + '/shared.js')
  const auth = shared.ensureActiveAuth(e)
  if (!auth.ok) return e.json(auth.status, { code: auth.code, message: auth.message })

  const role = auth.user.getString('role')
  if (role !== 'enseignant' && role !== 'administrateur') {
    return e.json(403, { code: 'ACCES_REFUSE', message: 'Réservé aux enseignants.' })
  }

  const body = new DynamicModel({
    module: '',
    groupe: '',
    enseignant: '',
    debut: '',
    fin: '',
    seuilRetardMin: 15,
    semaines: 1,
  })
  e.bindBody(body)

  const enseignantId = role === 'enseignant' ? auth.user.id : body.enseignant || auth.user.id
  const check = shared.verifierAffectationSeance(
    enseignantId,
    body.module,
    body.groupe,
    role === 'enseignant',
  )
  if (!check.ok) {
    return e.json(check.status, { code: check.code, message: check.message })
  }

  const nbSemaines = Math.min(20, Math.max(1, parseInt(body.semaines, 10) || 1))
  const debutBase = shared.parsePbDateMs(body.debut)
  const finBase = shared.parsePbDateMs(body.fin)
  if (!Number.isFinite(debutBase) || !Number.isFinite(finBase) || finBase <= debutBase) {
    return e.json(400, { code: 'PLAGE_INVALIDE', message: 'Dates de séance invalides.' })
  }

  const col = $app.findCollectionByNameOrId('seances')
  const creees = []
  let origineId = ''
  const semaineMs = 7 * 24 * 60 * 60 * 1000

  for (let i = 0; i < nbSemaines; i++) {
    const rec = new Record(col)
    rec.set('module', body.module)
    rec.set('groupe', body.groupe)
    rec.set('enseignant', enseignantId)
    rec.set('debut', new Date(debutBase + i * semaineMs).toISOString())
    rec.set('fin', new Date(finBase + i * semaineMs).toISOString())
    rec.set('seuilRetardMin', Math.max(0, body.seuilRetardMin || 15))
    rec.set('ouvert', false)
    rec.set('statut', 'planifiee')
    rec.set('codeCourt', shared.genererCodeCourtUnique())
    if (origineId) rec.set('origineSeanceId', origineId)
    $app.save(rec)
    if (i === 0) {
      origineId = rec.id
      rec.set('origineSeanceId', origineId)
      $app.save(rec)
    }
    creees.push(rec.id)
  }

  return e.json(201, { creees: creees, count: creees.length, origineSeanceId: origineId })
})

// Résolution d'un code court saisi par l'étudiant (10 essais / min / IP)
routerAdd('GET', '/api/presenceqr/code-court/{code}', (e) => {
  const shared = require(__hooks + '/shared.js')
  const auth = shared.ensureActiveAuth(e)
  if (!auth.ok) return e.json(auth.status, { code: auth.code, message: auth.message })

  const ip = e.realIP() || 'unknown'
  if (!shared.checkRateLimit('code:' + ip, 10, 60000)) {
    return e.json(429, {
      code: 'TROP_DE_TENTATIVES',
      message: 'Trop de saisies de code court. Veuillez patienter 1 minute.',
    })
  }

  const codeNorm = shared.normaliserCodeCourt(e.request.pathValue('code'))
  if (!codeNorm) {
    return e.json(400, { code: 'JETON_INVALIDE', message: 'Format de code court invalide.' })
  }

  const seances = $app.findRecordsByFilter('seances', 'codeCourt = {:c}', '', 1, 0, { c: codeNorm })
  if (seances.length === 0) {
    return e.json(404, { code: 'JETON_INVALIDE', message: 'Code séance introuvable.' })
  }

  const seance = seances[0]
  const nowMs = Date.now()
  shared.cloturerSiExpiree(seance, nowMs)

  if (!seance.getBool('ouvert') || seance.getString('statut') !== 'ouverte') {
    return e.json(400, { code: 'SEANCE_CLOSE', message: 'Cette séance n’est pas ouverte.' })
  }

  if (
    auth.user.getString('role') === 'etudiant' &&
    auth.user.getString('groupeId') !== seance.getString('groupe')
  ) {
    return e.json(403, {
      code: 'MAUVAIS_GROUPE',
      message: 'Cette séance ne correspond pas à votre groupe.',
    })
  }

  const mod = $app.findRecordById('modules', seance.getString('module'))
  const grp = $app.findRecordById('groupes', seance.getString('groupe'))

  return e.json(200, {
    id: seance.id,
    moduleCode: mod.getString('code'),
    moduleIntitule: mod.getString('intitule'),
    groupeNom: grp.getString('nom'),
    debut: seance.getString('debut'),
    fin: seance.getString('fin'),
    statut: seance.getString('statut'),
    ouvert: seance.getBool('ouvert'),
  })
})

// Feuille de présence complète d'une séance (propriétaire ou admin)
routerAdd('GET', '/api/presenceqr/seance/{id}/feuille', (e) => {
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

  shared.cloturerSiExpiree(seance, Date.now())

  const mod = $app.findRecordById('modules', seance.getString('module'))
  const grp = $app.findRecordById('groupes', seance.getString('groupe'))
  const ens = $app.findRecordById('users', seance.getString('enseignant'))

  const etudiants = $app.findRecordsByFilter(
    'users',
    "role = 'etudiant' && actif = true && groupeId = {:gid}",
    'nom',
    500,
    0,
    { gid: seance.getString('groupe') },
  )

  const presences = $app.findRecordsByFilter('presences', 'seance = {:sid}', 'arrivee', 500, 0, {
    sid: seance.id,
  })

  const parEtudiant = {}
  for (const p of presences) {
    parEtudiant[p.getString('etudiant')] = {
      id: p.id,
      etudiant: p.getString('etudiant'),
      arrivee: p.getString('arrivee'),
      statut: p.getString('statut'),
      saisie: p.getString('saisie'),
      photo: p.getString('photo'),
    }
  }

  let presents = 0
  let retards = 0
  let absents = 0
  const groupeNom = grp.getString('nom')
  const groupeOption = grp.getString('option')
  const lignes = etudiants.map((etu) => {
    const p = parEtudiant[etu.id]
    if (!p) {
      absents += 1
      return {
        etudiantId: etu.id,
        nom: etu.getString('nom'),
        email: etu.email(),
        groupeNom: groupeNom,
        option: groupeOption,
        statut: 'absent',
        arrivee: null,
        saisie: null,
        presenceId: null,
        photo: '',
      }
    }
    if (p.statut === 'retard') retards += 1
    else presents += 1
    return {
      etudiantId: etu.id,
      nom: etu.getString('nom'),
      email: etu.email(),
      groupeNom: groupeNom,
      option: groupeOption,
      statut: p.statut,
      arrivee: p.arrivee,
      saisie: p.saisie,
      presenceId: p.id,
      photo: p.photo,
    }
  })

  const effectif = etudiants.length
  const totalAssistes = presents + retards

  return e.json(200, {
    seance: {
      id: seance.id,
      debut: seance.getString('debut'),
      fin: seance.getString('fin'),
      seuilRetardMin: seance.getInt('seuilRetardMin'),
      ouvert: seance.getBool('ouvert'),
      statut: seance.getString('statut'),
      module: {
        id: mod.id,
        code: mod.getString('code'),
        intitule: mod.getString('intitule'),
        filiere: mod.getString('filiere'),
        annee: mod.getInt('annee'),
        option: mod.getString('option'),
      },
      groupe: {
        id: grp.id,
        nom: grp.getString('nom'),
        filiere: grp.getString('filiere'),
        annee: grp.getInt('annee'),
        option: grp.getString('option'),
      },
      enseignant: { id: ens.id, nom: ens.getString('nom') },
    },
    totaux: {
      effectif: effectif,
      presents: presents,
      retards: retards,
      absents: absents,
      totalAssistes: totalAssistes,
      tauxPresence: effectif > 0 ? Math.round((totalAssistes / effectif) * 1000) / 10 : 0,
    },
    lignes: lignes,
  })
})

// Bilan d'un module pour l'enseignant rattaché ou admin
routerAdd('GET', '/api/presenceqr/module/{id}/bilan', (e) => {
  const shared = require(__hooks + '/shared.js')
  const auth = shared.ensureActiveAuth(e)
  if (!auth.ok) return e.json(auth.status, { code: auth.code, message: auth.message })

  const moduleId = e.request.pathValue('id')
  let mod
  try {
    mod = $app.findRecordById('modules', moduleId)
  } catch {
    return e.json(404, { code: 'MODULE_INTROUVABLE', message: 'Module introuvable.' })
  }

  const isAdmin = auth.user.getString('role') === 'administrateur'
  if (!isAdmin && !shared.verifierRattachementModule(auth.user.id, moduleId)) {
    return e.json(403, { code: 'ACCES_REFUSE', message: 'Vous n’êtes pas rattaché à ce module.' })
  }

  const filtreSeances = isAdmin
    ? 'module = {:mid}'
    : 'module = {:mid} && enseignant = {:eid}'
  const seances = $app.findRecordsByFilter('seances', filtreSeances, 'debut', 500, 0, {
    mid: moduleId,
    eid: auth.user.id,
  })

  const groupeIdsMap = {}
  for (const s of seances) groupeIdsMap[s.getString('groupe')] = true
  const groupeIds = Object.keys(groupeIdsMap)

  const groupesMap = {}
  const etudiants = []
  for (const gid of groupeIds) {
    try {
      const grp = $app.findRecordById('groupes', gid)
      groupesMap[gid] = { id: grp.id, nom: grp.getString('nom') }
      const etus = $app.findRecordsByFilter(
        'users',
        "role = 'etudiant' && actif = true && groupeId = {:gid}",
        'nom',
        500,
        0,
        { gid: gid },
      )
      for (const etu of etus) {
        etudiants.push({
          id: etu.id,
          nom: etu.getString('nom'),
          email: etu.email(),
          groupeId: gid,
          groupeNom: grp.getString('nom'),
        })
      }
    } catch {
      // ignorer groupe manquant
    }
  }

  const presences = []
  for (const s of seances) {
    const ps = $app.findRecordsByFilter('presences', 'seance = {:sid}', 'arrivee', 500, 0, {
      sid: s.id,
    })
    for (const p of ps) {
      presences.push({
        id: p.id,
        seance: p.getString('seance'),
        etudiant: p.getString('etudiant'),
        arrivee: p.getString('arrivee'),
        statut: p.getString('statut'),
        saisie: p.getString('saisie'),
      })
    }
  }

  return e.json(200, {
    module: {
      id: mod.id,
      code: mod.getString('code'),
      intitule: mod.getString('intitule'),
      semestre: mod.getString('semestre'),
    },
    seances: seances.map((s) => ({
      id: s.id,
      debut: s.getString('debut'),
      fin: s.getString('fin'),
      groupe: s.getString('groupe'),
      groupeNom: groupesMap[s.getString('groupe')] ? groupesMap[s.getString('groupe')].nom : '',
      statut: s.getString('statut'),
      ouvert: s.getBool('ouvert'),
    })),
    etudiants: etudiants,
    presences: presences,
  })
})

// Clôture automatique des séances expirées toutes les minutes (P1-F27)
cronAdd('presenceqr_auto_close', '* * * * *', () => {
  const shared = require(__hooks + '/shared.js')
  try {
    const ouvertes = $app.findRecordsByFilter('seances', 'ouvert = true', '', 500, 0)
    const nowMs = Date.now()
    for (const s of ouvertes) {
      shared.cloturerSiExpiree(s, nowMs)
    }
  } catch (err) {
    console.error('Erreur cron clôture auto:', err)
  }
})