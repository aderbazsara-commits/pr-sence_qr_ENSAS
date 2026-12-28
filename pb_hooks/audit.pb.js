/// <reference path="../pb_data/types.d.ts" />

// Journal d'audit append-only + protection des champs sensibles sur users, justifications, notifications

onRecordValidate((e) => {
  const shared = require(__hooks + '/shared.js')
  if (
    e.record.getString('role') === 'etudiant' &&
    !shared.estEmailEtudiantValide(e.record.email())
  ) {
    throw new BadRequestError('L’adresse e-mail d’un étudiant doit se terminer par @uca.ac.ma.')
  }
  e.next()
}, 'users')

onRecordCreateRequest((e) => {
  const shared = require(__hooks + '/shared.js')
  const isSu = e.hasSuperuserAuth()
  if (!isSu && (!e.auth || !e.auth.getBool('actif') || e.auth.getString('role') !== 'administrateur')) {
    throw new ForbiddenError('Création de compte réservée à l’administration.')
  }
  const role = e.record.getString('role') || 'etudiant'
  e.record.set('role', role)
  // Par défaut actif = true et mustChangePassword = true sauf valeur explicite
  if (e.record.get('actif') === undefined || e.record.get('actif') === null) {
    e.record.set('actif', true)
  }
  e.next()
  if (!isSu) {
    shared.logAudit(
      'UTILISATEUR_CREE',
      'users',
      e.record.id,
      null,
      {
        email: e.record.email(),
        nom: e.record.getString('nom'),
        role: e.record.getString('role'),
        groupeId: e.record.getString('groupeId'),
        actif: e.record.getBool('actif'),
      },
      e.auth,
      e.realIP(),
    )
  }
}, 'users')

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
    if (e.auth.id !== e.record.id) {
      throw new ForbiddenError('Vous ne pouvez modifier que votre propre compte.')
    }
    if (
      e.record.getString('role') !== orig.getString('role') ||
      e.record.getString('groupeId') !== orig.getString('groupeId') ||
      e.record.getBool('actif') !== orig.getBool('actif') ||
      e.record.getString('nom') !== orig.getString('nom') ||
      e.record.email() !== orig.email()
    ) {
      throw new ForbiddenError('Modification de rôle, groupe, statut ou identité refusée.')
    }
    // Verrouiller les champs de sécurité liés à l'appareil de confiance et à la session active
    e.record.set('appareilId', orig.getString('appareilId'))
    e.record.set('appareilCookieHash', orig.getString('appareilCookieHash'))
    e.record.set('appareilLabel', orig.getString('appareilLabel'))
    e.record.set('appareilLieLe', orig.getString('appareilLieLe'))
    e.record.set('sessionActiveId', orig.getString('sessionActiveId'))
    e.record.set('sessionActiveLe', orig.getString('sessionActiveLe'))
    // Empêcher de désactiver mustChangePassword sans changer le mot de passe
    const reqBody = (e.requestInfo && e.requestInfo().body) || {}
    const changingPassword = Boolean(reqBody.password && String(reqBody.password).length >= 10)
    if (
      orig.getBool('mustChangePassword') &&
      !e.record.getBool('mustChangePassword') &&
      !changingPassword
    ) {
      throw new ForbiddenError('Vous devez définir un nouveau mot de passe.')
    }
    if (changingPassword) {
      e.record.set('mustChangePassword', false)
    }
  }

  const avant = {
    nom: orig.getString('nom'),
    role: orig.getString('role'),
    groupeId: orig.getString('groupeId'),
    actif: orig.getBool('actif'),
  }

  e.next()

  if (
    isAdmin &&
    (avant.role !== e.record.getString('role') ||
      avant.actif !== e.record.getBool('actif') ||
      avant.groupeId !== e.record.getString('groupeId'))
  ) {
    shared.logAudit(
      'UTILISATEUR_MODIFIE',
      'users',
      e.record.id,
      avant,
      {
        nom: e.record.getString('nom'),
        role: e.record.getString('role'),
        groupeId: e.record.getString('groupeId'),
        actif: e.record.getBool('actif'),
      },
      e.auth,
      e.realIP(),
    )
  }
}, 'users')

// Verrouillage strict du journal d'audit en ajout seul (S12)
onRecordsListRequest((e) => {
  if (e.hasSuperuserAuth()) {
    e.next()
    return
  }
  if (!e.auth || !e.auth.getBool('actif') || e.auth.getString('role') !== 'administrateur') {
    throw new ForbiddenError('Lecture du journal d’audit réservée à l’administration.')
  }
  e.next()
}, 'audit_logs')

onRecordViewRequest((e) => {
  if (e.hasSuperuserAuth()) {
    e.next()
    return
  }
  if (!e.auth || !e.auth.getBool('actif') || e.auth.getString('role') !== 'administrateur') {
    throw new ForbiddenError('Lecture du journal d’audit réservée à l’administration.')
  }
  e.next()
}, 'audit_logs')

onRecordCreateRequest((_e) => {
  throw new ForbiddenError('Création directe dans audit_logs interdite.')
}, 'audit_logs')

onRecordUpdateRequest((_e) => {
  throw new ForbiddenError('Modification du journal d’audit interdite.')
}, 'audit_logs')

onRecordDeleteRequest((_e) => {
  throw new ForbiddenError('Suppression du journal d’audit interdite.')
}, 'audit_logs')

// Justifications : création étudiant + décision enseignant tracée en audit
onRecordCreateRequest((e) => {
  const shared = require(__hooks + '/shared.js')
  if (!e.auth || !e.auth.getBool('actif')) {
    throw new UnauthorizedError('Compte inactif ou non authentifié.')
  }
  const seanceId = e.record.getString('seance')
  let seance
  try {
    seance = $app.findRecordById('seances', seanceId)
  } catch {
    throw new BadRequestError('Séance introuvable.')
  }
  if (e.auth.getString('role') === 'etudiant') {
    if (seance.getString('groupe') !== e.auth.getString('groupeId')) {
      throw new ForbiddenError('Vous ne pouvez justifier qu’une séance de votre groupe.')
    }
    e.record.set('etudiant', e.auth.id)
    // Une pièce justificative (PDF) est obligatoire pour un étudiant
    if (e.record.getUnsavedFiles('piece').length === 0) {
      throw new BadRequestError('Joignez un document PDF (2 Mo maximum) à votre justification.')
    }
  }
  e.record.set('statut', 'en_attente')
  e.record.set('commentaire', '')
  e.record.set('decideePar', '')
  e.record.set('decideeLe', '')

  e.next()

  shared.creerNotification(
    seance.getString('enseignant'),
    'Nouvelle justification d’absence',
    e.auth.getString('nom') + ' a déposé une justification.',
    'justification_nouvelle',
    '/enseignant/justifications',
  )
}, 'justifications')

onRecordUpdateRequest((e) => {
  const shared = require(__hooks + '/shared.js')
  if (!e.auth || !e.auth.getBool('actif')) {
    throw new UnauthorizedError('Compte inactif ou non authentifié.')
  }
  const seance = $app.findRecordById('seances', e.record.getString('seance'))
  const isAdmin = e.auth.getString('role') === 'administrateur'
  const isOwner =
    e.auth.getString('role') === 'enseignant' && seance.getString('enseignant') === e.auth.id
  if (!isAdmin && !isOwner) {
    throw new ForbiddenError('Seul l’enseignant responsable de la séance peut décider.')
  }
  const orig = e.record.original()
  const nouveauStatut = e.record.getString('statut')
  if (nouveauStatut !== 'acceptee' && nouveauStatut !== 'refusee') {
    throw new BadRequestError('Statut de décision invalide (acceptee ou refusee).')
  }
  if (nouveauStatut === 'refusee' && !e.record.getString('commentaire').trim()) {
    throw new BadRequestError('Un commentaire est obligatoire pour refuser une justification.')
  }
  e.record.set('piece', orig.getString('piece')) // la pièce ne peut pas être remplacée par l'enseignant
  e.record.set('texte', orig.getString('texte'))
  e.record.set('etudiant', orig.getString('etudiant'))
  e.record.set('seance', orig.getString('seance'))
  e.record.set('decideePar', e.auth.id)
  e.record.set('decideeLe', new Date().toISOString())

  e.next()

  shared.logAudit(
    'DECISION_JUSTIFICATION',
    'justifications',
    e.record.id,
    { statut: orig.getString('statut'), commentaire: orig.getString('commentaire') },
    { statut: e.record.getString('statut'), commentaire: e.record.getString('commentaire') },
    e.auth,
    e.realIP(),
  )

  shared.creerNotification(
    e.record.getString('etudiant'),
    'Décision sur votre justification',
    'Votre justification a été ' +
      (nouveauStatut === 'acceptee' ? 'acceptée' : 'refusée') +
      '.',
    'justification_decision',
    '/etudiant/historique',
  )
}, 'justifications')

// Notifications : l'utilisateur ne peut modifier que le champ lu
onRecordUpdateRequest((e) => {
  if (!e.auth || e.auth.id !== e.record.getString('destinataire')) {
    throw new ForbiddenError('Accès refusé.')
  }
  const orig = e.record.original()
  e.record.set('destinataire', orig.getString('destinataire'))
  e.record.set('titre', orig.getString('titre'))
  e.record.set('message', orig.getString('message'))
  e.record.set('type', orig.getString('type'))
  e.record.set('lien', orig.getString('lien'))
  e.record.set('creeLe', orig.getString('creeLe'))
  e.next()
}, 'notifications')

onRecordDeleteRequest((e) => {
  if (e.hasSuperuserAuth()) {
    e.next()
    return
  }
  if (!e.auth || !e.auth.getBool('actif')) {
    throw new UnauthorizedError('Compte inactif ou non authentifié.')
  }
  if (e.auth.id !== e.record.getString('destinataire')) {
    throw new ForbiddenError('Vous ne pouvez supprimer que vos propres notifications.')
  }
  e.next()
}, 'notifications')

// Suppression groupée des notifications de l'utilisateur connecté uniquement
// Ne supprime jamais les journaux d'audit ni aucune donnée d'un autre utilisateur.
routerAdd('POST', '/api/presenceqr/notifications/supprimer-tout', (e) => {
  const shared = require(__hooks + '/shared.js')
  const auth = shared.ensureActiveAuth(e)
  if (!auth.ok) return e.json(auth.status, { code: auth.code, message: auth.message })

  const recs = $app.findRecordsByFilter(
    'notifications',
    'destinataire = {:uid}',
    '',
    500,
    0,
    { uid: auth.user.id },
  )
  let supprimees = 0
  for (const r of recs) {
    $app.delete(r)
    supprimees += 1
  }
  return e.json(200, { supprimees: supprimees })
})

// Liste des justifications pour l'enseignant propriétaire (sans ouvrir la lecture globale de users)
routerAdd('GET', '/api/presenceqr/justifications', (e) => {
  const shared = require(__hooks + '/shared.js')
  const auth = shared.ensureActiveAuth(e)
  if (!auth.ok) return e.json(auth.status, { code: auth.code, message: auth.message })

  const role = auth.user.getString('role')
  if (role !== 'enseignant' && role !== 'administrateur') {
    return e.json(403, { code: 'ACCES_REFUSE', message: 'Réservé aux enseignants.' })
  }

  const filtre =
    role === 'administrateur' ? 'id != ""' : 'seance.enseignant = {:eid}'
  const recs = $app.findRecordsByFilter('justifications', filtre, '-created', 200, 0, {
    eid: auth.user.id,
  })

  const items = recs.map((j) => {
    let etuNom = j.getString('etudiant')
    let seanceDebut = ''
    let moduleCode = ''
    try {
      const etu = $app.findRecordById('users', j.getString('etudiant'))
      etuNom = etu.getString('nom')
    } catch {
      // ignorer
    }
    try {
      const s = $app.findRecordById('seances', j.getString('seance'))
      seanceDebut = s.getString('debut')
      const m = $app.findRecordById('modules', s.getString('module'))
      moduleCode = m.getString('code')
    } catch {
      // ignorer
    }
    return {
      id: j.id,
      seance: j.getString('seance'),
      etudiant: j.getString('etudiant'),
      etudiantNom: etuNom,
      seanceDebut: seanceDebut,
      moduleCode: moduleCode,
      texte: j.getString('texte'),
      piece: j.getString('piece'),
      statut: j.getString('statut'),
      commentaire: j.getString('commentaire'),
      decideeLe: j.getString('decideeLe'),
    }
  })

  return e.json(200, { items: items })
})
// Délai de dépôt d'un justificatif : 3 jours à partir du début de la séance
onRecordCreateRequest((e) => {
  if (e.hasSuperuserAuth()) {
    e.next()
    return
  }
  const shared = require(__hooks + '/shared.js')
  const seance = $app.findRecordById('seances', e.record.getString('seance'))
  const debutMs = shared.parsePbDateMs(seance.getString('debut'))
  const maintenant = Date.now()
  if (maintenant < debutMs) {
    throw new BadRequestError('La séance n’a pas encore commencé.')
  }
  if (maintenant > debutMs + 3 * 24 * 60 * 60 * 1000) {
    throw new BadRequestError('Délai dépassé : le justificatif doit être déposé dans les 3 jours.')
  }
  e.next()
}, 'justifications')