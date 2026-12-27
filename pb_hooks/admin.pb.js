/// <reference path="../pb_data/types.d.ts" />

// Routes d'administration : import CSV, réinitialisation mot de passe, désactivation, effacement RGPD

// Import CSV (nom, email, groupe, role) avec rapport ligne par ligne (P1-F34)
routerAdd('POST', '/api/presenceqr/admin/import-csv', (e) => {
  const shared = require(__hooks + '/shared.js')
  const guard = shared.requireAdmin(e)
  if (!guard.ok) return guard.res

  const body = new DynamicModel({
    lignes: [],
    autoCreerGroupes: false,
  })
  e.bindBody(body)

  if (!Array.isArray(body.lignes) || body.lignes.length === 0) {
    return e.json(400, { code: 'CSV_VIDE', message: 'Aucune ligne à importer.' })
  }

  const usersCol = $app.findCollectionByNameOrId('users')
  const groupesCol = $app.findCollectionByNameOrId('groupes')
  const groupesByNom = {}
  const allGroupes = $app.findRecordsByFilter('groupes', 'id != ""', '', 500, 0)
  for (const g of allGroupes) {
    groupesByNom[g.getString('nom').toUpperCase()] = g
  }

  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  const rolesValides = ['etudiant', 'enseignant', 'administrateur']
  const rapport = []
  let crees = 0
  let rejetes = 0

  for (let i = 0; i < body.lignes.length; i++) {
    const item = body.lignes[i] || {}
    const numLigne = item.ligne || i + 2
    const nom = String(item.nom || '').trim()
    const email = String(item.email || '')
      .trim()
      .toLowerCase()
    const groupeNom = String(item.groupe || '').trim()
    const role = String(item.role || 'etudiant')
      .trim()
      .toLowerCase()

    if (!nom || nom.length < 2) {
      rejetes += 1
      rapport.push({ ligne: numLigne, email: email, statut: 'rejete', motif: 'Nom invalide.' })
      continue
    }
    if (!emailRe.test(email)) {
      rejetes += 1
      rapport.push({ ligne: numLigne, email: email, statut: 'rejete', motif: 'E-mail invalide.' })
      continue
    }
    if (rolesValides.indexOf(role) === -1) {
      rejetes += 1
      rapport.push({ ligne: numLigne, email: email, statut: 'rejete', motif: 'Rôle invalide.' })
      continue
    }
    if (role === 'etudiant' && !shared.estEmailEtudiantValide(email)) {
      rejetes += 1
      rapport.push({
        ligne: numLigne,
        email: email,
        statut: 'rejete',
        motif: 'E-mail étudiant refusé : il doit se terminer par @uca.ac.ma.',
      })
      continue
    }

    let existant = null
    try {
      existant = $app.findAuthRecordByEmail('users', email)
    } catch {
      existant = null
    }
    if (existant) {
      rejetes += 1
      rapport.push({
        ligne: numLigne,
        email: email,
        statut: 'rejete',
        motif: 'Compte déjà existant.',
      })
      continue
    }

    let groupeId = ''
    if (role === 'etudiant') {
      if (!groupeNom) {
        rejetes += 1
        rapport.push({
          ligne: numLigne,
          email: email,
          statut: 'rejete',
          motif: 'Groupe obligatoire pour un étudiant.',
        })
        continue
      }
      let grp = groupesByNom[groupeNom.toUpperCase()]
      if (!grp && body.autoCreerGroupes) {
        const meta = shared.inferrerMetaGroupe(groupeNom)
        grp = new Record(groupesCol)
        grp.set('nom', groupeNom)
        grp.set('niveau', meta.niveau || '')
        if (meta.filiere) grp.set('filiere', meta.filiere)
        if (meta.annee) grp.set('annee', meta.annee)
        if (meta.option) grp.set('option', meta.option)
        $app.save(grp)
        groupesByNom[groupeNom.toUpperCase()] = grp
      }
      if (!grp) {
        rejetes += 1
        rapport.push({
          ligne: numLigne,
          email: email,
          statut: 'rejete',
          motif: 'Groupe introuvable (« ' + groupeNom + ' »).',
        })
        continue
      }
      groupeId = grp.id
    }

    const mdpTemp = shared.genererMotDePasseTemporaire()
    const u = new Record(usersCol)
    u.set('email', email)
    u.set('nom', nom)
    u.set('role', role)
    u.set('groupeId', groupeId)
    u.set('actif', true)
    u.set('mustChangePassword', true)
    u.set('emailVisibility', true)
    u.setPassword(mdpTemp)
    $app.save(u)

    shared.logAudit(
      'IMPORT_UTILISATEUR',
      'users',
      u.id,
      null,
      { email: email, nom: nom, role: role, groupeId: groupeId },
      guard.admin,
      e.realIP(),
    )

    crees += 1
    rapport.push({
      ligne: numLigne,
      id: u.id,
      nom: nom,
      email: email,
      role: role,
      groupe: groupeNom,
      statut: 'cree',
      motif: '',
      motDePasseTemporaire: mdpTemp,
    })
  }

  return e.json(200, {
    crees: crees,
    rejetes: rejetes,
    rapport: rapport,
  })
})

// Réinitialisation de mot de passe par l'administrateur (P1-F37)
routerAdd('POST', '/api/presenceqr/admin/users/{id}/reset-password', (e) => {
  const shared = require(__hooks + '/shared.js')
  const guard = shared.requireAdmin(e)
  if (!guard.ok) return guard.res

  let target
  try {
    target = $app.findRecordById('users', e.request.pathValue('id'))
  } catch {
    return e.json(404, { code: 'UTILISATEUR_INTROUVABLE', message: 'Utilisateur introuvable.' })
  }

  const mdpTemp = shared.genererMotDePasseTemporaire()
  target.setPassword(mdpTemp)
  target.set('mustChangePassword', true)
  target.refreshTokenKey()
  $app.save(target)

  shared.logAudit(
    'REINITIALISATION_MOT_DE_PASSE',
    'users',
    target.id,
    null,
    { email: target.email(), mustChangePassword: true },
    guard.admin,
    e.realIP(),
  )

  return e.json(200, {
    id: target.id,
    email: target.email(),
    motDePasseTemporaire: mdpTemp,
  })
})

// Activation / désactivation d'un compte (P1-F34)
routerAdd('POST', '/api/presenceqr/admin/users/{id}/statut', (e) => {
  const shared = require(__hooks + '/shared.js')
  const guard = shared.requireAdmin(e)
  if (!guard.ok) return guard.res

  const targetId = e.request.pathValue('id')
  if (targetId === guard.admin.id) {
    return e.json(400, {
      code: 'ACTION_INTERDITE',
      message: 'Vous ne pouvez pas désactiver votre propre compte administrateur.',
    })
  }

  let target
  try {
    target = $app.findRecordById('users', targetId)
  } catch {
    return e.json(404, { code: 'UTILISATEUR_INTROUVABLE', message: 'Utilisateur introuvable.' })
  }

  const body = new DynamicModel({ actif: false })
  e.bindBody(body)

  const avant = { actif: target.getBool('actif') }
  target.set('actif', Boolean(body.actif))
  $app.save(target)

  shared.logAudit(
    body.actif ? 'COMPTE_ACTIVE' : 'COMPTE_DESACTIVE',
    'users',
    target.id,
    avant,
    { actif: target.getBool('actif') },
    guard.admin,
    e.realIP(),
  )

  return e.json(200, { id: target.id, actif: target.getBool('actif') })
})

// Statut sécurisé de l'appareil de confiance de l'utilisateur connecté (étudiant)
// Ne retourne JAMAIS l'identifiant secret, le hash, le cookie ni l'identité d'un autre compte.
routerAdd('GET', '/api/presenceqr/mon-appareil', (e) => {
  const shared = require(__hooks + '/shared.js')
  const auth = shared.ensureActiveAuth(e)
  if (!auth.ok) return e.json(auth.status, { code: auth.code, message: auth.message })

  const user = $app.findRecordById('users', auth.user.id)
  const trustedHash = user.getString('appareilId')
  const trustedCookieHash = user.getString('appareilCookieHash')
  const rawDeviceId = shared.lireHeader(e, 'X-Device-Id')
  const rawCookieId = shared.lireCookie(e, 'pqr_dev')
  const deviceHash = shared.hashDeviceId(rawDeviceId)
  const cookieHash = shared.hashDeviceCookie(rawCookieId)

  const appareilLie = Boolean(trustedHash || trustedCookieHash)
  const estAppareilActuel = Boolean(trustedHash && deviceHash && trustedHash === deviceHash)
  const autreCompte =
    user.getString('role') === 'etudiant' && (deviceHash || cookieHash)
      ? shared.trouverAutreEtudiantParAppareil(deviceHash, cookieHash, user.id)
      : null

  return e.json(200, {
    appareilLie: appareilLie,
    appareilLabel: shared.normaliserLibelleAppareil(user.getString('appareilLabel')),
    appareilLieLe: user.getString('appareilLieLe') || '',
    estAppareilActuel: estAppareilActuel,
    associeAutreCompte: Boolean(autreCompte),
    navigateurFournitId: Boolean(deviceHash),
  })
})

// Demande de réinitialisation d'appareil envoyée par l'étudiant à l'administration
routerAdd('POST', '/api/presenceqr/demande-reset-appareil', (e) => {
  const shared = require(__hooks + '/shared.js')
  const auth = shared.ensureActiveAuth(e)
  if (!auth.ok) return e.json(auth.status, { code: auth.code, message: auth.message })

  if (auth.user.getString('role') !== 'etudiant') {
    return e.json(403, {
      code: 'ACCES_REFUSE',
      message: 'Cette demande est réservée aux comptes étudiants.',
    })
  }

  if (!shared.checkRateLimit('demande-reset:' + auth.user.id, 3, 10 * 60 * 1000)) {
    return e.json(429, {
      code: 'TROP_DE_TENTATIVES',
      message: 'Une demande a déjà été transmise récemment. Patientez quelques minutes.',
    })
  }

  const body = new DynamicModel({ motif: '' })
  try {
    e.bindBody(body)
  } catch {
    // corps optionnel
  }
  const motif = String(body.motif || '').trim().slice(0, 300)

  shared.logAudit(
    'DEMANDE_REINITIALISATION_APPAREIL',
    'users',
    auth.user.id,
    null,
    {
      etudiantNom: auth.user.getString('nom'),
      email: auth.user.email(),
      motif: motif || 'Demande envoyée depuis le profil étudiant',
    },
    auth.user,
    e.realIP(),
  )

  shared.notifierAdmins(
    'Demande de réinitialisation d’appareil',
    auth.user.getString('nom') +
      ' (' +
      auth.user.email() +
      ') demande la réinitialisation de son appareil de confiance' +
      (motif ? ' — motif : ' + motif : '.'),
    'anomalie_pointage',
    '/admin/utilisateurs?onglet=appareils',
  )

  return e.json(200, { envoyee: true })
})

// Liste administrative sécurisée des appareils associés aux étudiants
// Recherche optionnelle par nom ou adresse e-mail (?q=...)
// Ne retourne JAMAIS appareilId, appareilCookieHash, sessionActiveId, hashes ou cookies.
routerAdd('GET', '/api/presenceqr/admin/appareils', (e) => {
  const shared = require(__hooks + '/shared.js')
  const guard = shared.requireAdmin(e)
  if (!guard.ok) return guard.res

  const q = String(e.request.url.query().get('q') || '')
    .trim()
    .toLowerCase()

  const groupes = $app.findRecordsByFilter('groupes', 'id != ""', '', 500, 0)
  const grpMap = {}
  for (const g of groupes) {
    grpMap[g.id] = {
      nom: g.getString('nom'),
      filiere: g.getString('filiere'),
      option: g.getString('option'),
    }
  }

  const etudiants = $app.findRecordsByFilter('users', "role = 'etudiant'", 'nom', 5000, 0)
  const items = []
  for (const u of etudiants) {
    const nom = u.getString('nom')
    const email = u.email()
    if (q && nom.toLowerCase().indexOf(q) === -1 && email.toLowerCase().indexOf(q) === -1) {
      continue
    }
    const g = grpMap[u.getString('groupeId')] || null
    const lie = Boolean(u.getString('appareilId') || u.getString('appareilCookieHash'))
    items.push({
      id: u.id,
      nom: nom,
      email: email,
      actif: u.getBool('actif'),
      groupeId: u.getString('groupeId'),
      groupeNom: g ? g.nom : '—',
      filiere: g ? g.filiere : '',
      option: g ? g.option : '',
      appareilLie: lie,
      appareilLabel: lie
        ? shared.normaliserLibelleAppareil(u.getString('appareilLabel')) || 'Appareil enregistré'
        : '',
      appareilLieLe: lie ? u.getString('appareilLieLe') || '' : '',
      sessionActiveLe: u.getString('sessionActiveLe') || '',
    })
  }

  return e.json(200, { items: items, total: items.length })
})

// Historique administratif sécurisé des réinitialisations et opérations appareils (audit)
routerAdd('GET', '/api/presenceqr/admin/appareils/historique', (e) => {
  const shared = require(__hooks + '/shared.js')
  const guard = shared.requireAdmin(e)
  if (!guard.ok) return guard.res

  const actions = [
    'REINITIALISATION_APPAREIL',
    'DEMANDE_REINITIALISATION_APPAREIL',
    'APPAREIL_CONFIANCE_LIE',
    'TENTATIVE_POINTAGE_APPAREIL_AUTRE_COMPTE',
    'TENTATIVE_POINTAGE_APPAREIL_DIFERENT',
    'TENTATIVE_POINTAGE_MEME_APPAREIL',
    'CONNEXION_APPAREIL_AUTRE_COMPTE',
    'CONNEXION_NOUVEL_APPAREIL',
    'CONNEXION_NOUVEL_APPAREIL_SIMULTANEE',
    'AUTORISATION_EXCEPTIONNELLE_APPAREIL',
    'POINTAGE_EXCEPTION_APPAREIL_UTILISEE',
  ]
  const filtre = actions.map((a) => "action = '" + a + "'").join(' || ')
  const logs = $app.findRecordsByFilter('audit_logs', filtre, '-ts', 150, 0)

  const parseJson = (rec, champ) => {
    try {
      const raw = rec.getString(champ)
      if (!raw || raw === 'null') return null
      const parsed = JSON.parse(raw)
      return parsed && typeof parsed === 'object' ? parsed : null
    } catch {
      return null
    }
  }

  const nettoyerObj = (obj) => {
    if (!obj || typeof obj !== 'object') return null
    const out = {}
    const interdits = ['appareilId', 'appareilCookieHash', 'deviceHash', 'deviceCookieHash', 'cookie', 'hash', 'token']
    for (const k of Object.keys(obj)) {
      if (interdits.indexOf(k) !== -1) continue
      out[k] = obj[k]
    }
    return out
  }

  const items = logs.map((l) => ({
    id: l.id,
    ts: l.getString('ts'),
    action: l.getString('action'),
    auteurLabel: l.getString('auteurLabel') || 'système',
    collection: l.getString('collection'),
    enregistrementId: l.getString('enregistrementId'),
    avant: nettoyerObj(parseJson(l, 'avant')),
    apres: nettoyerObj(parseJson(l, 'apres')),
  }))

  return e.json(200, { items: items })
})

// Réinitialisation de l'appareil de confiance et révocation immédiate des sessions d'un étudiant
routerAdd('POST', '/api/presenceqr/admin/users/{id}/reset-device', (e) => {
  const shared = require(__hooks + '/shared.js')
  const guard = shared.requireAdmin(e)
  if (!guard.ok) return guard.res

  let target
  try {
    target = $app.findRecordById('users', e.request.pathValue('id'))
  } catch {
    return e.json(404, { code: 'UTILISATEUR_INTROUVABLE', message: 'Utilisateur introuvable.' })
  }

  const body = new DynamicModel({ motif: '' })
  try {
    e.bindBody(body)
  } catch {
    // corps optionnel pour compatibilité descendante
  }
  const motif = String(body.motif || '').trim().slice(0, 300)

  const avant = {
    appareilLie: Boolean(target.getString('appareilId') || target.getString('appareilCookieHash')),
    appareilLabel: target.getString('appareilLabel'),
    appareilLieLe: target.getString('appareilLieLe'),
  }

  target.set('appareilId', '')
  target.set('appareilCookieHash', '')
  target.set('appareilLabel', '')
  target.set('appareilLieLe', '')
  target.set('sessionActiveId', '')
  target.set('sessionActiveLe', '')
  target.refreshTokenKey()
  $app.save(target)

  shared.logAudit(
    'REINITIALISATION_APPAREIL',
    'users',
    target.id,
    avant,
    {
      etudiantNom: target.getString('nom'),
      email: target.email(),
      appareilLie: false,
      sessionsRevoquees: true,
      motif: motif || 'Réinitialisation par l’administration après vérification',
    },
    guard.admin,
    e.realIP(),
  )

  shared.creerNotification(
    target.id,
    'Appareil de confiance réinitialisé',
    'Votre appareil de confiance a été réinitialisé par l’administration. Veuillez vous reconnecter depuis votre téléphone personnel.',
    'anomalie_pointage',
    '/profil',
  )

  return e.json(200, {
    id: target.id,
    email: target.email(),
    appareilReinitialise: true,
    sessionsRevoquees: true,
  })
})

// Effacement des données d'un étudiant parti (démonstration A8)
routerAdd('DELETE', '/api/presenceqr/admin/users/{id}/effacer', (e) => {
  const shared = require(__hooks + '/shared.js')
  const guard = shared.requireAdmin(e)
  if (!guard.ok) return guard.res

  const targetId = e.request.pathValue('id')
  if (targetId === guard.admin.id) {
    return e.json(400, {
      code: 'ACTION_INTERDITE',
      message: 'Impossible d’effacer votre propre compte.',
    })
  }

  let target
  try {
    target = $app.findRecordById('users', targetId)
  } catch {
    return e.json(404, { code: 'UTILISATEUR_INTROUVABLE', message: 'Utilisateur introuvable.' })
  }

  const avant = {
    nom: target.getString('nom'),
    email: target.email(),
    role: target.getString('role'),
  }

  // Supprimer les présences, justifications et notifications de la personne
  for (const col of ['presences', 'justifications']) {
    const recs = $app.findRecordsByFilter(col, 'etudiant = {:uid}', '', 1000, 0, { uid: targetId })
    for (const r of recs) $app.delete(r)
  }
  const notifs = $app.findRecordsByFilter('notifications', 'destinataire = {:uid}', '', 1000, 0, {
    uid: targetId,
  })
  for (const n of notifs) $app.delete(n)

  $app.delete(target)

  // Le journal d'audit conserve la trace anonymisée de l'opération d'effacement
  shared.logAudit(
    'EFFACEMENT_DONNEES_PERSONNE',
    'users',
    targetId,
    { role: avant.role },
    { efface: true },
    guard.admin,
    e.realIP(),
  )

  return e.json(200, { efface: true, id: targetId })
})

// Vue d'ensemble de la plateforme (administrateur) : effectifs par groupe, enseignants, administration
routerAdd('GET', '/api/presenceqr/admin/apercu', (e) => {
  const shared = require(__hooks + '/shared.js')
  const guard = shared.requireAdmin(e)
  if (!guard.ok) return guard.res

  const LIMITE = 5000
  const tous = (col, filtre, tri) => $app.findRecordsByFilter(col, filtre, tri, LIMITE, 0, {})

  const groupes = tous('groupes', 'id != ""', 'nom')
  const modules = tous('modules', 'id != ""', 'code')
  const users = tous('users', 'id != ""', 'nom')
  const seances = tous('seances', 'id != ""', '')
  const liens = tous('enseignants_modules', 'id != ""', '')

  const nomModule = {}
  for (const m of modules) nomModule[m.id] = m.getString('code')

  // Séances par groupe et par enseignant
  const seancesParGroupe = {}
  const seancesParEns = {}
  for (const s of seances) {
    seancesParGroupe[s.getString('groupe')] = (seancesParGroupe[s.getString('groupe')] || 0) + 1
    seancesParEns[s.getString('enseignant')] = (seancesParEns[s.getString('enseignant')] || 0) + 1
  }

  // Modules par enseignant
  const modulesParEns = {}
  for (const l of liens) {
    const ens = l.getString('enseignant')
    if (!modulesParEns[ens]) modulesParEns[ens] = []
    modulesParEns[ens].push(nomModule[l.getString('module')] || '?')
  }

  const parGroupe = {}
  for (const g of groupes) {
    parGroupe[g.id] = {
      id: g.id,
      nom: g.getString('nom'),
      niveau: g.getString('niveau'),
      filiere: g.getString('filiere'),
      annee: g.getInt('annee') || null,
      option: g.getString('option'),
      etudiantsActifs: 0,
      etudiantsInactifs: 0,
      seances: seancesParGroupe[g.id] || 0,
    }
  }

  let etudiantsSansGroupe = 0
  let etudiantsActifs = 0
  let etudiantsInactifs = 0
  const enseignants = []
  const administrateurs = []
  for (const u of users) {
    const role = u.getString('role')
    const actif = u.getBool('actif')
    if (role === 'etudiant') {
      if (actif) etudiantsActifs++
      else etudiantsInactifs++
      const g = parGroupe[u.getString('groupeId')]
      if (g) {
        if (actif) g.etudiantsActifs++
        else g.etudiantsInactifs++
      } else {
        etudiantsSansGroupe++
      }
    } else if (role === 'enseignant') {
      enseignants.push({
        id: u.id,
        nom: u.getString('nom'),
        email: u.email(),
        actif: actif,
        modules: modulesParEns[u.id] || [],
        seances: seancesParEns[u.id] || 0,
      })
    } else if (role === 'administrateur') {
      administrateurs.push({ id: u.id, nom: u.getString('nom'), email: u.email(), actif: actif })
    }
  }

  return e.json(200, {
    totaux: {
      etudiantsActifs: etudiantsActifs,
      etudiantsInactifs: etudiantsInactifs,
      enseignants: enseignants.length,
      administrateurs: administrateurs.length,
      groupes: groupes.length,
      modules: modules.length,
      seances: seances.length,
      etudiantsSansGroupe: etudiantsSansGroupe,
    },
    groupes: groupes.map((g) => parGroupe[g.id]),
    enseignants: enseignants,
    administrateurs: administrateurs,
  })
})

// Renommage atomique d'une filière sur tous les groupes et modules associés
routerAdd('POST', '/api/presenceqr/admin/filieres/renommer', (e) => {
  const shared = require(__hooks + '/shared.js')
  const guard = shared.requireAdmin(e)
  if (!guard.ok) return guard.res

  const body = new DynamicModel({
    ancienNom: '',
    nouveauNom: '',
  })
  e.bindBody(body)

  const ancienNom = String(body.ancienNom || '').trim()
  const nouveauNom = String(body.nouveauNom || '').trim()

  if (!ancienNom || !nouveauNom) {
    return e.json(400, {
      code: 'CHAMPS_REQUIS',
      message: 'L’ancien nom et le nouveau nom de la filière sont obligatoires.',
    })
  }
  if (nouveauNom.length > 120) {
    return e.json(400, {
      code: 'NOM_TROP_LONG',
      message: 'Le nom de la filière ne doit pas dépasser 120 caractères.',
    })
  }
  if (ancienNom === nouveauNom) {
    return e.json(400, {
      code: 'AUCUN_CHANGEMENT',
      message: 'Le nouveau nom est identique à l’ancien.',
    })
  }

  const norm = function (val) {
    const s = String(val || '').trim()
    const base = typeof s.normalize === 'function' ? s.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : s
    return base.toLowerCase()
  }

  const normAncien = norm(ancienNom)
  const normNouveau = norm(nouveauNom)

  const groupesExistants = $app.findRecordsByFilter('groupes', 'filiere != ""', '', 5000, 0, {})
  const modulesExistants = $app.findRecordsByFilter('modules', 'filiere != ""', '', 5000, 0, {})
  const filieresSet = {}
  for (const g of groupesExistants) filieresSet[g.getString('filiere')] = true
  for (const m of modulesExistants) filieresSet[m.getString('filiere')] = true

  for (const f of Object.keys(filieresSet)) {
    if (norm(f) === normNouveau && norm(f) !== normAncien) {
      return e.json(409, {
        code: 'FILIERE_EXISTANTE',
        message: 'Une filière portant déjà ce nom existe (« ' + f + ' »).',
      })
    }
  }

  const groupesCibles = $app.findRecordsByFilter('groupes', 'filiere = {:ancien}', '', 5000, 0, {
    ancien: ancienNom,
  })
  const modulesCibles = $app.findRecordsByFilter('modules', 'filiere = {:ancien}', '', 5000, 0, {
    ancien: ancienNom,
  })

  if (groupesCibles.length === 0 && modulesCibles.length === 0) {
    return e.json(404, {
      code: 'FILIERE_INTROUVABLE',
      message: 'Aucun groupe ni module associé à la filière « ' + ancienNom + ' ».',
    })
  }

  let groupesMaj = 0
  let modulesMaj = 0
  $app.runInTransaction((txApp) => {
    const grps = txApp.findRecordsByFilter('groupes', 'filiere = {:ancien}', '', 5000, 0, {
      ancien: ancienNom,
    })
    for (const g of grps) {
      g.set('filiere', nouveauNom)
      txApp.save(g)
      groupesMaj += 1
    }
    const mods = txApp.findRecordsByFilter('modules', 'filiere = {:ancien}', '', 5000, 0, {
      ancien: ancienNom,
    })
    for (const m of mods) {
      m.set('filiere', nouveauNom)
      txApp.save(m)
      modulesMaj += 1
    }
  })

  shared.logAudit(
    'RENOMMAGE_FILIERE',
    'referentiel',
    ancienNom,
    { filiere: ancienNom },
    { filiere: nouveauNom, groupesMaj: groupesMaj, modulesMaj: modulesMaj },
    guard.admin,
    e.realIP(),
  )

  return e.json(200, {
    ancienNom: ancienNom,
    nouveauNom: nouveauNom,
    groupesMaj: groupesMaj,
    modulesMaj: modulesMaj,
  })
})

// Messages clairs lors de la suppression d'un module ou d'un groupe ayant des dépendances
onRecordDeleteRequest((e) => {
  const seances = $app.findRecordsByFilter('seances', 'module = {:mid}', '', 1, 0, {
    mid: e.record.id,
  })
  if (seances.length > 0) {
    throw new BadRequestError(
      'Ce module ne peut pas être supprimé car il est associé à des séances existantes. Veuillez d’abord traiter les séances associées.',
    )
  }
  e.next()
}, 'modules')

onRecordDeleteRequest((e) => {
  const etudiants = $app.findRecordsByFilter('users', 'groupeId = {:gid}', '', 1, 0, {
    gid: e.record.id,
  })
  if (etudiants.length > 0) {
    throw new BadRequestError(
      'Ce groupe ne peut pas être supprimé car des étudiants ou des séances y sont encore associés.',
    )
  }
  const seances = $app.findRecordsByFilter('seances', 'groupe = {:gid}', '', 1, 0, {
    gid: e.record.id,
  })
  if (seances.length > 0) {
    throw new BadRequestError(
      'Ce groupe ne peut pas être supprimé car des étudiants ou des séances y sont encore associés.',
    )
  }
  e.next()
}, 'groupes')

// Validation stricte de compatibilité module <-> groupes sur les rattachements enseignants_modules
function validerRattachementGroupes(e) {
  const shared = require(__hooks + '/shared.js')
  const moduleId = e.record.getString('module')
  const groupeIds = e.record.getStringSlice('groupes') || []
  if (!moduleId || groupeIds.length === 0) {
    e.next()
    return
  }
  let mod
  try {
    mod = $app.findRecordById('modules', moduleId)
  } catch {
    throw new BadRequestError('Module introuvable.')
  }
  for (const gid of groupeIds) {
    let grp
    try {
      grp = $app.findRecordById('groupes', gid)
    } catch {
      throw new BadRequestError('Groupe introuvable.')
    }
    if (!shared.sontModuleEtGroupeCompatibles(mod, grp)) {
      throw new BadRequestError(
        'Le groupe « ' +
          grp.getString('nom') +
          ' » est incompatible avec le module « ' +
          mod.getString('code') +
          ' » (filière, année ou option).',
      )
    }
  }
  e.next()
}

onRecordCreateRequest(validerRattachementGroupes, 'enseignants_modules')
onRecordUpdateRequest(validerRattachementGroupes, 'enseignants_modules')
