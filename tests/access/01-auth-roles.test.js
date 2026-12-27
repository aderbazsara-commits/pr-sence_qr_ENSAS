import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { lancerInstanceJetable } from '../helpers/jetable.js'

const PASS = 'MotDePasseSecurise2026!'

describe('Contrôles d’accès — Authentification, rôles, audit et limiteur de débit', () => {
  let inst
  let g1
  let admin
  let prof
  let etu1

  before(async () => {
    inst = await lancerInstanceJetable()
    const su = inst.suClient

    g1 = await su.collection('groupes').create({ nom: 'GI-2A', niveau: '2e année', filiere: 'Génie Informatique et Intelligence Artificielle', annee: 2, option: 'GI' })

    admin = await su.collection('users').create({
      email: 'admin@test.local',
      nom: 'Admin Test',
      role: 'administrateur',
      actif: true,
      mustChangePassword: false,
      emailVisibility: true,
      password: PASS,
      passwordConfirm: PASS,
    })

    prof = await su.collection('users').create({
      email: 'prof@test.local',
      nom: 'Prof Test',
      role: 'enseignant',
      actif: true,
      mustChangePassword: false,
      emailVisibility: true,
      password: PASS,
      passwordConfirm: PASS,
    })

    etu1 = await su.collection('users').create({
      email: 'etu1@uca.ac.ma',
      nom: 'Etudiant Un',
      role: 'etudiant',
      groupeId: g1.id,
      actif: true,
      mustChangePassword: false,
      emailVisibility: true,
      password: PASS,
      passwordConfirm: PASS,
    })
  })

  after(async () => {
    await inst.stop()
  })

  it('1. Refus de toute inscription libre (anonyme et étudiant)', async () => {
    const anon = inst.createClient()
    await assert.rejects(
      () =>
        anon.collection('users').create({
          email: 'intrus@uca.ac.ma',
          nom: 'Intrus',
          role: 'etudiant',
          password: PASS,
          passwordConfirm: PASS,
        }),
      (err) => err.status === 403 || err.status === 400,
    )

    const cEtu = inst.createClient()
    await cEtu.collection('users').authWithPassword(etu1.email, PASS)
    await assert.rejects(
      () =>
        cEtu.collection('users').create({
          email: 'intrus2@uca.ac.ma',
          nom: 'Intrus 2',
          role: 'etudiant',
          password: PASS,
          passwordConfirm: PASS,
        }),
      (err) => err.status === 403,
    )
  })

  it('2. Connexion hors liste refusée et compte désactivé bloqué dès la requête suivante', async () => {
    const c = inst.createClient()
    await assert.rejects(
      () => c.collection('users').authWithPassword('inconnu@test.local', PASS),
      (err) => err.status === 400,
    )

    // Connexion réussie d'un étudiant dédié puis désactivation par l'admin
    const tempEtu = await inst.suClient.collection('users').create({
      email: 'desactive@uca.ac.ma',
      nom: 'Etudiant Retiré',
      role: 'etudiant',
      groupeId: g1.id,
      actif: true,
      mustChangePassword: false,
      password: PASS,
      passwordConfirm: PASS,
    })

    const cTemp = inst.createClient()
    await cTemp.collection('users').authWithPassword(tempEtu.email, PASS)

    const cAdmin = inst.createClient()
    await cAdmin.collection('users').authWithPassword(admin.email, PASS)

    const resDesact = await fetch(
      `${inst.baseUrl}/api/presenceqr/admin/users/${tempEtu.id}/statut`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: cAdmin.authStore.token,
        },
        body: JSON.stringify({ actif: false }),
      },
    )
    assert.equal(resDesact.status, 200)

    // Dès la requête suivante avec le JWT déjà émis, l'accès est coupé
    await assert.rejects(
      () => cTemp.collection('seances').getList(1, 10),
      (err) => err.status === 403 || err.status === 404 || err.status === 401,
    )
    const resRoute = await fetch(`${inst.baseUrl}/api/presenceqr/pointer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: cTemp.authStore.token,
      },
      body: JSON.stringify({ seanceId: 'inexistant' }),
    })
    assert.equal(resRoute.status, 401)
    const jsonRoute = await resRoute.json()
    assert.equal(jsonRoute.code, 'COMPTE_INACTIF')

    // Reconnexion également refusée
    await assert.rejects(
      () => cTemp.collection('users').authWithPassword(tempEtu.email, PASS),
      (err) => err.status === 400 || err.status === 403,
    )
  })

  it('12. Changement de role ou groupeId par un étudiant refusé ; autorisé pour admin', async () => {
    const cEtu = inst.createClient()
    await cEtu.collection('users').authWithPassword(etu1.email, PASS)

    await assert.rejects(
      () => cEtu.collection('users').update(etu1.id, { role: 'administrateur' }),
      (err) => err.status === 403,
    )
    await assert.rejects(
      () => cEtu.collection('users').update(etu1.id, { groupeId: '' }),
      (err) => err.status === 403,
    )
    await assert.rejects(
      () => cEtu.collection('users').update(etu1.id, { nom: 'Pirate' }),
      (err) => err.status === 403,
    )

    // Changement de mot de passe personnel autorisé (et sans toucher au rôle)
    const etuPwd = await inst.suClient.collection('users').create({
      email: 'pwdtest@uca.ac.ma',
      nom: 'Pwd Test',
      role: 'etudiant',
      groupeId: g1.id,
      actif: true,
      mustChangePassword: true,
      password: PASS,
      passwordConfirm: PASS,
    })
    const cPwd = inst.createClient()
    await cPwd.collection('users').authWithPassword(etuPwd.email, PASS)
    const nouveauPass = 'NouveauMotDePasse2026!'
    const updated = await cPwd.collection('users').update(etuPwd.id, {
      oldPassword: PASS,
      password: nouveauPass,
      passwordConfirm: nouveauPass,
    })
    assert.equal(updated.mustChangePassword, false)

    // Admin peut promouvoir un utilisateur et l'action est journalisée
    const cAdmin = inst.createClient()
    await cAdmin.collection('users').authWithPassword(admin.email, PASS)
    const promu = await cAdmin.collection('users').update(etuPwd.id, { role: 'enseignant' })
    assert.equal(promu.role, 'enseignant')
  })

  it('15. audit_logs : lecture admin seule ; création, modification et suppression refusées pour tous', async () => {
    const cEtu = inst.createClient()
    await cEtu.collection('users').authWithPassword(etu1.email, PASS)
    await assert.rejects(
      () => cEtu.collection('audit_logs').getList(1, 10),
      (err) => err.status === 403,
    )

    const cProf = inst.createClient()
    await cProf.collection('users').authWithPassword(prof.email, PASS)
    await assert.rejects(
      () => cProf.collection('audit_logs').getList(1, 10),
      (err) => err.status === 403,
    )

    const cAdmin = inst.createClient()
    await cAdmin.collection('users').authWithPassword(admin.email, PASS)
    const logs = await cAdmin.collection('audit_logs').getList(1, 20)
    assert.ok(logs.totalItems >= 1)

    const logId = logs.items[0].id
    await assert.rejects(
      () =>
        cAdmin.collection('audit_logs').create({
          action: 'FAKE',
          collection: 'users',
          enregistrementId: '123',
          ts: new Date().toISOString(),
        }),
      (err) => err.status === 403 || err.status === 400,
    )
    await assert.rejects(
      () => cAdmin.collection('audit_logs').update(logId, { action: 'MODIFIEE' }),
      (err) => err.status === 403,
    )
    await assert.rejects(
      () => cAdmin.collection('audit_logs').delete(logId),
      (err) => err.status === 403,
    )
  })

  it('19. E-mail étudiant obligatoire en @uca.ac.ma (création, modification, import CSV)', async () => {
    const cAdmin = inst.createClient()
    await cAdmin.collection('users').authWithPassword(admin.email, PASS)

    for (const mauvaisEmail of [
      'etudiant-bad@ensa.ma',
      'etudiant-bad@sub.uca.ac.ma',
      'etudiant-bad@uca.ac.ma.evil.com',
      'etudiant-bad@gmail.com',
    ]) {
      await assert.rejects(
        () =>
          cAdmin.collection('users').create({
            email: mauvaisEmail,
            nom: 'Etu Refuse',
            role: 'etudiant',
            groupeId: g1.id,
            actif: true,
            mustChangePassword: false,
            password: PASS,
            passwordConfirm: PASS,
          }),
        (err) => err.status === 400,
      )
    }

    const etuOk = await cAdmin.collection('users').create({
      email: 'etudiant-ok@uca.ac.ma',
      nom: 'Etu Valide',
      role: 'etudiant',
      groupeId: g1.id,
      actif: true,
      mustChangePassword: false,
      emailVisibility: true,
      password: PASS,
      passwordConfirm: PASS,
    })
    assert.equal(etuOk.email, 'etudiant-ok@uca.ac.ma')

    const profEnsa = await cAdmin.collection('users').create({
      email: 'prof-externe@ensa.ma',
      nom: 'Prof Externe',
      role: 'enseignant',
      actif: true,
      mustChangePassword: false,
      emailVisibility: true,
      password: PASS,
      passwordConfirm: PASS,
    })
    assert.equal(profEnsa.email, 'prof-externe@ensa.ma')

    // Modification d'un étudiant vers @ensa.ma refusée (même pour superuser via onRecordValidate)
    await assert.rejects(
      () => inst.suClient.collection('users').update(etuOk.id, { email: 'etudiant-ok@ensa.ma' }),
      (err) => err.status === 400,
    )

    // Changement de rôle d'un enseignant @ensa.ma vers etudiant refusé
    await assert.rejects(
      () => cAdmin.collection('users').update(profEnsa.id, { role: 'etudiant' }),
      (err) => err.status === 400,
    )

    // Modification d'un étudiant vers un autre @uca.ac.ma acceptée
    const etuMaj = await inst.suClient.collection('users').update(etuOk.id, {
      email: 'etudiant-ok2@uca.ac.ma',
    })
    assert.equal(etuMaj.email, 'etudiant-ok2@uca.ac.ma')

    // Import CSV : rejette l'étudiant en @ensa.ma sans interrompre le reste de l'import
    const resImport = await fetch(`${inst.baseUrl}/api/presenceqr/admin/import-csv`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: cAdmin.authStore.token,
      },
      body: JSON.stringify({
        autoCreerGroupes: false,
        lignes: [
          { ligne: 2, nom: 'Etu Refuse CSV', email: 'refuse-csv@ensa.ma', groupe: 'GI-2A', role: 'etudiant' },
          { ligne: 3, nom: 'Etu Accepte CSV', email: 'accepte-csv@uca.ac.ma', groupe: 'GI-2A', role: 'etudiant' },
          { ligne: 4, nom: 'Prof Accepte CSV', email: 'prof-csv@ensa.ma', groupe: '', role: 'enseignant' },
        ],
      }),
    })
    assert.equal(resImport.status, 200)
    const bodyImport = await resImport.json()
    assert.equal(bodyImport.crees, 2)
    assert.equal(bodyImport.rejetes, 1)
    assert.equal(bodyImport.rapport[0].statut, 'rejete')
    assert.ok(bodyImport.rapport[0].motif.includes('@uca.ac.ma'))
    assert.equal(bodyImport.rapport[1].statut, 'cree')
    assert.equal(bodyImport.rapport[2].statut, 'cree')
  })

  it('17a. Limiteur de débit sur la connexion : 429 après 5 échecs', async () => {
    const c = inst.createClient()
    for (let i = 0; i < 5; i++) {
      await assert.rejects(() => c.collection('users').authWithPassword(etu1.email, 'MauvaisPass123!'))
    }
    const res = await fetch(`${inst.baseUrl}/api/collections/users/auth-with-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identity: etu1.email, password: 'MauvaisPass123!' }),
    })
    assert.equal(res.status, 429)
    const body = await res.json()
    assert.equal(body.code, 'TROP_DE_TENTATIVES')
  })
})
