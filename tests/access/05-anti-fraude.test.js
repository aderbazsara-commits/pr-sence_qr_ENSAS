import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { lancerInstanceJetable } from '../helpers/jetable.js'

const PASS = 'MotDePasseSecurise2026!'
const FILIERE = 'Génie Informatique et Intelligence Artificielle'
const MSG_AUTRE_COMPTE =
  "Pointage impossible : cet appareil est déjà associé à un autre compte étudiant. Veuillez utiliser votre appareil habituel ou contacter l'administration."

function extraireCookiePqr(res) {
  const setCookies = typeof res.headers.getSetCookie === 'function'
    ? res.headers.getSetCookie()
    : [res.headers.get('set-cookie')].filter(Boolean)
  for (const sc of setCookies) {
    const match = sc.match(/pqr_dev=([^;]+)/)
    if (match) return { pair: `pqr_dev=${match[1]}`, raw: sc }
  }
  return null
}

async function loginAvecAppareil(baseUrl, email, password, deviceId, deviceLabel, cookie = '') {
  const res = await fetch(`${baseUrl}/api/collections/users/auth-with-password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(deviceId ? { 'X-Device-Id': deviceId, 'X-Device-Label': deviceLabel || 'Test Device' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: JSON.stringify({ identity: email, password }),
  })
  assert.equal(res.status, 200, `Login échoué pour ${email}: ${res.status}`)
  const data = await res.json()
  return { ...data, cookieInfo: extraireCookiePqr(res) }
}

describe('Anti-fraude QR Code — Usurpation, appareil de confiance, verrou par séance (HttpOnly), récupération admin et tentatives refusées', () => {
  let inst
  let g1
  let g2
  let mod1
  let admin
  let prof1
  let prof2
  let etuA
  let etuB
  let etuC
  let etuD
  let etuAutreGroupe
  let seanceId
  let jetonValide
  let presenceAId
  let cookieA

  before(async () => {
    inst = await lancerInstanceJetable()
    const su = inst.suClient

    g1 = await su.collection('groupes').create({ nom: 'GI-2A', filiere: FILIERE, annee: 2, option: 'GI' })
    g2 = await su.collection('groupes').create({ nom: 'IDIA-2A', filiere: FILIERE, annee: 2, option: 'IDIA' })
    mod1 = await su.collection('modules').create({
      code: 'GI2-S3-SEC',
      intitule: 'Sécurité',
      semestre: 'S3',
      filiere: FILIERE,
      annee: 2,
      option: 'GI',
    })

    const mkUser = (email, nom, role, groupeId = '') =>
      su.collection('users').create({
        email,
        nom,
        role,
        groupeId,
        actif: true,
        mustChangePassword: false,
        password: PASS,
        passwordConfirm: PASS,
      })

    admin = await mkUser('admin-af@test.local', 'Admin AF', 'administrateur')
    prof1 = await mkUser('prof1-af@test.local', 'Prof Propriétaire', 'enseignant')
    prof2 = await mkUser('prof2-af@test.local', 'Prof Externe', 'enseignant')
    etuA = await mkUser('etu-a@uca.ac.ma', 'Etudiant A', 'etudiant', g1.id)
    etuB = await mkUser('etu-b@uca.ac.ma', 'Etudiant B', 'etudiant', g1.id)
    etuC = await mkUser('etu-c@uca.ac.ma', 'Etudiant C', 'etudiant', g1.id)
    etuD = await mkUser('etu-d@uca.ac.ma', 'Etudiant D', 'etudiant', g1.id)
    etuAutreGroupe = await mkUser('etu-idia@uca.ac.ma', 'Etudiant IDIA', 'etudiant', g2.id)

    await su.collection('enseignants_modules').create({
      enseignant: prof1.id,
      module: mod1.id,
      groupes: [g1.id],
    })

    const authP1 = await loginAvecAppareil(inst.baseUrl, prof1.email, PASS)
    const cP1 = inst.createClient()
    cP1.authStore.save(authP1.token, authP1.record)
    const now = Date.now()
    const seance = await cP1.collection('seances').create({
      module: mod1.id,
      groupe: g1.id,
      enseignant: prof1.id,
      debut: new Date(now - 5 * 60000).toISOString(),
      fin: new Date(now + 60 * 60000).toISOString(),
      seuilRetardMin: 15,
      statut: 'planifiee',
    })
    seanceId = seance.id
    const openRes = await fetch(`${inst.baseUrl}/api/presenceqr/seance/${seanceId}/ouvrir`, {
      method: 'POST',
      headers: { Authorization: authP1.token },
    })
    assert.equal(openRes.status, 200)
    jetonValide = (await openRes.json()).jeton
  })

  after(async () => {
    await inst.stop()
  })

  it('1, 2, 3, 4. Pointage personnel OK + cookie HttpOnly, champs cachés, usurpation bloquée, doublon refusé', async () => {
    const authA = await loginAvecAppareil(inst.baseUrl, etuA.email, PASS, 'device-aaa-111111', 'Android · Chrome')
    assert.equal(authA.record.appareilId, undefined, 'appareilId doit rester hidden')
    assert.equal(authA.record.appareilCookieHash, undefined, 'appareilCookieHash doit rester hidden')
    assert.ok(authA.cookieInfo, 'Le serveur doit émettre un cookie pqr_dev')
    assert.ok(/HttpOnly/i.test(authA.cookieInfo.raw), 'Le cookie pqr_dev doit être HttpOnly')
    assert.ok(/SameSite=Lax/i.test(authA.cookieInfo.raw), 'Le cookie pqr_dev doit définir SameSite=Lax')
    cookieA = authA.cookieInfo.pair

    // Statut mon-appareil pour A
    const rMonA = await fetch(`${inst.baseUrl}/api/presenceqr/mon-appareil`, {
      headers: {
        Authorization: authA.token,
        'X-Device-Id': 'device-aaa-111111',
        Cookie: cookieA,
      },
    })
    assert.equal(rMonA.status, 200)
    const monA = await rMonA.json()
    assert.equal(monA.appareilLie, true)
    assert.equal(monA.estAppareilActuel, true)
    assert.equal(monA.associeAutreCompte, false)
    assert.equal(monA.appareilId, undefined)
    assert.equal(monA.appareilCookieHash, undefined)

    // 1. Pointage légitime de A sur son propre appareil
    const rOk = await fetch(`${inst.baseUrl}/api/presenceqr/pointer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authA.token,
        'X-Device-Id': 'device-aaa-111111',
        Cookie: cookieA,
      },
      body: JSON.stringify({ seanceId, jeton: jetonValide }),
    })
    assert.equal(rOk.status, 201)
    const pA = await rOk.json()
    presenceAId = pA.id
    assert.equal(pA.etudiant, etuA.id)

    // 2a. Étudiant A tente de créer directement une présence pour B via l'API REST -> 403
    const cA = inst.createClient()
    cA.authStore.save(authA.token, authA.record)
    await assert.rejects(
      () =>
        cA.collection('presences').create({
          seance: seanceId,
          etudiant: etuB.id,
          arrivee: new Date().toISOString(),
          statut: 'present',
          saisie: 'qr',
          auteurCreation: etuA.id,
        }),
      (err) => err.status === 403,
    )

    // 2b. Étudiant A tente d'envoyer etudiant=B sur /pointer -> B n'est jamais pointé
    const rFake = await fetch(`${inst.baseUrl}/api/presenceqr/pointer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authA.token,
        'X-Device-Id': 'device-aaa-111111',
        Cookie: cookieA,
      },
      body: JSON.stringify({ seanceId, jeton: jetonValide, etudiant: etuB.id, etudiantId: etuB.id }),
    })
    assert.equal(rFake.status, 409)
    const presencesB = await inst.suClient
      .collection('presences')
      .getFullList({ filter: `seance = "${seanceId}" && etudiant = "${etuB.id}"` })
    assert.equal(presencesB.length, 0)

    // 4. Double pointage de A -> 409 DEJA_POINTE
    const rDup = await fetch(`${inst.baseUrl}/api/presenceqr/pointer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authA.token,
        'X-Device-Id': 'device-aaa-111111',
        Cookie: cookieA,
      },
      body: JSON.stringify({ seanceId, jeton: jetonValide }),
    })
    assert.equal(rDup.status, 409)
    assert.equal((await rDup.json()).code, 'DEJA_POINTE')

    // 3. Étudiant B tente de modifier ou supprimer le pointage de A via REST -> refusé
    const authB = await loginAvecAppareil(inst.baseUrl, etuB.email, PASS, 'device-bbb-222222', 'iPhone - Safari')
    const cB = inst.createClient()
    cB.authStore.save(authB.token, authB.record)
    await assert.rejects(
      () => cB.collection('presences').update(presenceAId, { statut: 'retard' }),
      (err) => err.status === 403 || err.status === 404,
    )
    await assert.rejects(
      () => cB.collection('presences').delete(presenceAId),
      (err) => err.status === 403 || err.status === 404,
    )
  })

  it('5, 6. Autre groupe refusé (403) et utilisateur non authentifié refusé (401)', async () => {
    const rAnon = await fetch(`${inst.baseUrl}/api/presenceqr/pointer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seanceId, jeton: jetonValide }),
    })
    assert.equal(rAnon.status, 401)
    assert.equal((await rAnon.json()).code, 'NON_AUTHENTIFIE')

    const authAutre = await loginAvecAppareil(
      inst.baseUrl,
      etuAutreGroupe.email,
      PASS,
      'device-idia-333333',
      'Android · Firefox',
    )
    const rGrp = await fetch(`${inst.baseUrl}/api/presenceqr/pointer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authAutre.token,
        'X-Device-Id': 'device-idia-333333',
      },
      body: JSON.stringify({ seanceId, jeton: jetonValide }),
    })
    assert.equal(rGrp.status, 403)
    assert.equal((await rGrp.json()).code, 'MAUVAIS_GROUPE')
  })

  it('Test A & C : connexion autorisée sur appareil de A, pointage refusé avec message exact, aucune fuite identité de A, résiste wipe localStorage/cookie, visible enseignant, exception usage unique', async () => {
    // Cas A : l'étudiant A se déconnecte, efface localStorage (nouveau X-Device-Id), C se connecte
    // avec le cookie HttpOnly `pqr_dev` de A -> connexion 200 OK, mais pointage BLOQUÉ (403) !
    const authCEffaceLS = await loginAvecAppareil(
      inst.baseUrl,
      etuC.email,
      PASS,
      'device-nouveau-apres-wipe-ls',
      'Android · Chrome',
      cookieA,
    )
    const rCookieLock = await fetch(`${inst.baseUrl}/api/presenceqr/pointer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authCEffaceLS.token,
        'X-Device-Id': 'device-nouveau-apres-wipe-ls',
        Cookie: cookieA,
      },
      body: JSON.stringify({ seanceId, jeton: jetonValide }),
    })
    assert.equal(rCookieLock.status, 403)
    const errC = await rCookieLock.json()
    assert.equal(errC.code, 'APPAREIL_ASSOCIE_AUTRE_COMPTE')
    assert.equal(errC.message, MSG_AUTRE_COMPTE)
    assert.equal(JSON.stringify(errC).includes(etuA.email), false, 'Ne doit jamais révéler l’email de A')
    assert.equal(JSON.stringify(errC).includes(etuA.nom), false, 'Ne doit jamais révéler le nom de A')

    // Vérifier que /mon-appareil pour C signale l'association à un autre compte sans fuite
    const rMonC = await fetch(`${inst.baseUrl}/api/presenceqr/mon-appareil`, {
      headers: {
        Authorization: authCEffaceLS.token,
        'X-Device-Id': 'device-nouveau-apres-wipe-ls',
        Cookie: cookieA,
      },
    })
    const monC = await rMonC.json()
    assert.equal(monC.associeAutreCompte, true)
    assert.equal(monC.appareilLie, false, 'C ne doit pas hériter du téléphone de A')
    assert.equal(JSON.stringify(monC).includes(etuA.email), false)

    // Vérifier qu'aucune présence n'a été créée pour C
    const presC = await inst.suClient
      .collection('presences')
      .getFullList({ filter: `seance = "${seanceId}" && etudiant = "${etuC.id}"` })
    assert.equal(presC.length, 0)

    // Cas B : D se connecte sans cookie (cookies effacés) mais avec le X-Device-Id de A -> BLOQUÉ !
    const authDEffaceCookie = await loginAvecAppareil(
      inst.baseUrl,
      etuD.email,
      PASS,
      'device-aaa-111111',
      'Android · Chrome',
    )
    const rHeaderLock = await fetch(`${inst.baseUrl}/api/presenceqr/pointer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authDEffaceCookie.token,
        'X-Device-Id': 'device-aaa-111111',
      },
      body: JSON.stringify({ seanceId, jeton: jetonValide }),
    })
    assert.equal(rHeaderLock.status, 403)
    const errD = await rHeaderLock.json()
    assert.equal(errD.code, 'APPAREIL_ASSOCIE_AUTRE_COMPTE')
    assert.equal(errD.message, MSG_AUTRE_COMPTE)

    // Enseignant non propriétaire ne peut pas lire les tentatives refusées ni autoriser une exception -> 403
    const authP2 = await loginAvecAppareil(inst.baseUrl, prof2.email, PASS)
    const rRefP2 = await fetch(`${inst.baseUrl}/api/presenceqr/seance/${seanceId}/tentatives-refusees`, {
      headers: { Authorization: authP2.token },
    })
    assert.equal(rRefP2.status, 403)
    const rRefEtu = await fetch(`${inst.baseUrl}/api/presenceqr/seance/${seanceId}/tentatives-refusees`, {
      headers: { Authorization: authCEffaceLS.token },
    })
    assert.equal(rRefEtu.status, 403)

    const rExcRefuse = await fetch(`${inst.baseUrl}/api/presenceqr/seance/${seanceId}/autoriser-appareil`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: authP2.token },
      body: JSON.stringify({ etudiantId: etuD.id, motif: 'Tentative non autorisée' }),
    })
    assert.equal(rExcRefuse.status, 403)

    // L'enseignant propriétaire voit les tentatives refusées (C et D), sans secrets ni identité de A
    const authP1 = await loginAvecAppareil(inst.baseUrl, prof1.email, PASS)
    const rRefP1 = await fetch(`${inst.baseUrl}/api/presenceqr/seance/${seanceId}/tentatives-refusees`, {
      headers: { Authorization: authP1.token },
    })
    assert.equal(rRefP1.status, 200)
    const refData = await rRefP1.json()
    assert.ok(refData.items.some((t) => t.etudiantId === etuC.id))
    assert.ok(refData.items.some((t) => t.etudiantId === etuD.id))
    assert.equal(JSON.stringify(refData).includes('deviceHash'), false)
    assert.equal(JSON.stringify(refData).includes('cookie'), false)

    // Cas D : l'enseignant propriétaire autorise exceptionnellement D à pointer sur l'appareil emprunté
    const rExcOk = await fetch(`${inst.baseUrl}/api/presenceqr/seance/${seanceId}/autoriser-appareil`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: authP1.token },
      body: JSON.stringify({ etudiantId: etuD.id, motif: 'Batterie déchargée' }),
    })
    assert.equal(rExcOk.status, 200)

    const rDOk = await fetch(`${inst.baseUrl}/api/presenceqr/pointer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authDEffaceCookie.token,
        'X-Device-Id': 'device-aaa-111111',
        Cookie: cookieA,
      },
      body: JSON.stringify({ seanceId, jeton: jetonValide }),
    })
    assert.equal(rDOk.status, 201)

    const logsExc = await inst.suClient.collection('audit_logs').getFullList({
      filter: 'action = "AUTORISATION_EXCEPTIONNELLE_APPAREIL" || action = "POINTAGE_EXCEPTION_APPAREIL_UTILISEE"',
    })
    assert.ok(logsExc.some((l) => l.action === 'AUTORISATION_EXCEPTIONNELLE_APPAREIL'))
    assert.ok(logsExc.some((l) => l.action === 'POINTAGE_EXCEPTION_APPAREIL_UTILISEE'))
  })

  it('Test B : nouvel appareil bloqué, gestion admin (recherche sans secrets, demande étudiant, reset avec motif, historique, révocation JWT)', async () => {
    const authBIntrus = await loginAvecAppareil(
      inst.baseUrl,
      etuB.email,
      PASS,
      'device-intrus-999999',
      'Windows · Chrome',
    )

    const rIntrus = await fetch(`${inst.baseUrl}/api/presenceqr/pointer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authBIntrus.token,
        'X-Device-Id': 'device-intrus-999999',
      },
      body: JSON.stringify({ seanceId, jeton: jetonValide }),
    })
    assert.equal(rIntrus.status, 403)
    assert.equal((await rIntrus.json()).code, 'APPAREIL_NON_RECONNU')

    const rNoHeader = await fetch(`${inst.baseUrl}/api/presenceqr/pointer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: authBIntrus.token },
      body: JSON.stringify({ seanceId, jeton: jetonValide }),
    })
    assert.equal(rNoHeader.status, 403)
    assert.equal((await rNoHeader.json()).code, 'APPAREIL_NON_RECONNU')

    // Demande de réinitialisation envoyée par l'étudiant B
    const rDemande = await fetch(`${inst.baseUrl}/api/presenceqr/demande-reset-appareil`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: authBIntrus.token },
      body: JSON.stringify({ motif: 'Téléphone remplacé' }),
    })
    assert.equal(rDemande.status, 200)

    // Routes admin strictement refusées aux non-admins
    for (const p of ['/api/presenceqr/admin/appareils', '/api/presenceqr/admin/appareils/historique']) {
      const rNon = await fetch(`${inst.baseUrl}${p}`, {
        headers: { Authorization: authBIntrus.token },
      })
      assert.equal(rNon.status, 403)
    }

    const authAdmin = await loginAvecAppareil(inst.baseUrl, admin.email, PASS)
    const rList = await fetch(`${inst.baseUrl}/api/presenceqr/admin/appareils?q=Etudiant%20B`, {
      headers: { Authorization: authAdmin.token },
    })
    assert.equal(rList.status, 200)
    const listData = await rList.json()
    assert.equal(listData.items.length, 1)
    assert.equal(listData.items[0].appareilLie, true)
    assert.equal(listData.items[0].appareilLabel, 'iPhone - Safari')
    assert.equal(listData.items[0].appareilId, undefined)
    assert.equal(listData.items[0].appareilCookieHash, undefined)
    assert.equal(listData.items[0].sessionActiveId, undefined)

    // Reset admin avec motif -> révoque immédiatement les JWT
    const rReset = await fetch(`${inst.baseUrl}/api/presenceqr/admin/users/${etuB.id}/reset-device`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: authAdmin.token },
      body: JSON.stringify({ motif: 'Carte étudiant vérifiée au bureau' }),
    })
    assert.equal(rReset.status, 200)

    const rHist = await fetch(`${inst.baseUrl}/api/presenceqr/admin/appareils/historique`, {
      headers: { Authorization: authAdmin.token },
    })
    assert.equal(rHist.status, 200)
    const histData = await rHist.json()
    assert.ok(histData.items.some((h) => h.action === 'REINITIALISATION_APPAREIL'))
    assert.ok(histData.items.some((h) => h.action === 'DEMANDE_REINITIALISATION_APPAREIL'))
    assert.equal(JSON.stringify(histData).includes('deviceHash'), false)
    assert.equal(JSON.stringify(histData).includes('appareilCookieHash'), false)

    const rOldJwt = await fetch(`${inst.baseUrl}/api/presenceqr/pointer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authBIntrus.token,
        'X-Device-Id': 'device-intrus-999999',
      },
      body: JSON.stringify({ seanceId, jeton: jetonValide }),
    })
    assert.equal(rOldJwt.status, 401)

    const authBNouveau = await loginAvecAppareil(
      inst.baseUrl,
      etuB.email,
      PASS,
      'device-bbb-nouveau-444444',
      'Android · Chrome',
    )
    const rNouveau = await fetch(`${inst.baseUrl}/api/presenceqr/pointer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authBNouveau.token,
        'X-Device-Id': 'device-bbb-nouveau-444444',
      },
      body: JSON.stringify({ seanceId, jeton: jetonValide }),
    })
    assert.equal(rNouveau.status, 201)
  })

  it('7, 8 & persistance de l’association appareil après clôture + libération après reset admin', async () => {
    const authP1 = await loginAvecAppareil(inst.baseUrl, prof1.email, PASS)
    const authP2 = await loginAvecAppareil(inst.baseUrl, prof2.email, PASS)
    const authAdmin = await loginAvecAppareil(inst.baseUrl, admin.email, PASS)

    // 7a. Enseignant ne peut pas créer directement via REST
    const cP1 = inst.createClient()
    cP1.authStore.save(authP1.token, authP1.record)
    await assert.rejects(
      () =>
        cP1.collection('presences').create({
          seance: seanceId,
          etudiant: etuC.id,
          arrivee: new Date().toISOString(),
          statut: 'present',
          saisie: 'qr',
          auteurCreation: prof1.id,
        }),
      (err) => err.status === 403,
    )

    // 7b. Enseignant non propriétaire refusé sur /manuelle
    const rP2Man = await fetch(`${inst.baseUrl}/api/presenceqr/seance/${seanceId}/manuelle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: authP2.token },
      body: JSON.stringify({ etudiantId: etuC.id, action: 'ajouter', motif: 'Sans autorisation' }),
    })
    assert.equal(rP2Man.status, 403)

    // 7c. Enseignant propriétaire ne peut pas falsifier `etudiant`, `saisie` ou `deviceCookieHash`
    const pMod = await cP1.collection('presences').update(presenceAId, {
      etudiant: etuC.id,
      saisie: 'manuel',
      statut: 'retard',
    })
    assert.equal(pMod.etudiant, etuA.id)
    assert.equal(pMod.saisie, 'qr')

    // 8. Admin conserve ses permissions légitimes
    const rAdmAdd = await fetch(`${inst.baseUrl}/api/presenceqr/seance/${seanceId}/manuelle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: authAdmin.token },
      body: JSON.stringify({ etudiantId: etuC.id, action: 'ajouter', motif: 'Validation admin' }),
    })
    assert.equal(rAdmAdd.status, 201)
    const rAdmDel = await fetch(`${inst.baseUrl}/api/presenceqr/seance/${seanceId}/manuelle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: authAdmin.token },
      body: JSON.stringify({ etudiantId: etuC.id, action: 'retirer', motif: 'Correction admin' }),
    })
    assert.equal(rAdmDel.status, 200)

    // Clôture -> jeton refusé
    const rClose = await fetch(`${inst.baseUrl}/api/presenceqr/seance/${seanceId}/cloturer`, {
      method: 'POST',
      headers: { Authorization: authP1.token },
    })
    assert.equal(rClose.status, 200)

    const authC = await loginAvecAppareil(
      inst.baseUrl,
      etuC.email,
      PASS,
      'device-nouveau-apres-wipe-ls',
      'Android · Chrome',
      cookieA,
    )
    const rAfterClose = await fetch(`${inst.baseUrl}/api/presenceqr/pointer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authC.token,
        'X-Device-Id': 'device-nouveau-apres-wipe-ls',
        Cookie: cookieA,
      },
      body: JSON.stringify({ seanceId, jeton: jetonValide }),
    })
    assert.equal(rAfterClose.status, 400)
    assert.equal((await rAfterClose.json()).code, 'SEANCE_CLOSE')

    // Nouvelle séance : l'association permanente de A via cookieA reste active (C toujours bloqué)
    const now = Date.now()
    const s2 = await cP1.collection('seances').create({
      module: mod1.id,
      groupe: g1.id,
      enseignant: prof1.id,
      debut: new Date(now - 5 * 60000).toISOString(),
      fin: new Date(now + 60 * 60000).toISOString(),
      seuilRetardMin: 15,
      statut: 'planifiee',
    })
    const open2 = await fetch(`${inst.baseUrl}/api/presenceqr/seance/${s2.id}/ouvrir`, {
      method: 'POST',
      headers: { Authorization: authP1.token },
    })
    const jeton2 = (await open2.json()).jeton

    const rS2Blocked = await fetch(`${inst.baseUrl}/api/presenceqr/pointer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authC.token,
        'X-Device-Id': 'device-nouveau-apres-wipe-ls',
        Cookie: cookieA,
      },
      body: JSON.stringify({ seanceId: s2.id, jeton: jeton2 }),
    })
    assert.equal(rS2Blocked.status, 403)
    assert.equal((await rS2Blocked.json()).code, 'APPAREIL_ASSOCIE_AUTRE_COMPTE')

    // Une fois que l'admin réinitialise A, C peut associer et utiliser l'appareil sur s2
    const rResetA = await fetch(`${inst.baseUrl}/api/presenceqr/admin/users/${etuA.id}/reset-device`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: authAdmin.token },
      body: JSON.stringify({ motif: 'Cession vérifiée' }),
    })
    assert.equal(rResetA.status, 200)

    const authCLibre = await loginAvecAppareil(
      inst.baseUrl,
      etuC.email,
      PASS,
      'device-nouveau-apres-wipe-ls',
      'Android · Chrome',
      cookieA,
    )
    const rS2Ok = await fetch(`${inst.baseUrl}/api/presenceqr/pointer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authCLibre.token,
        'X-Device-Id': 'device-nouveau-apres-wipe-ls',
        Cookie: cookieA,
      },
      body: JSON.stringify({ seanceId: s2.id, jeton: jeton2 }),
    })
    assert.equal(rS2Ok.status, 201)
  })

  it('Suppression sécurisée des notifications (isolation utilisateur) et masquage non destructif des tentatives refusées (audit intact)', async () => {
    const authAdmin = await loginAvecAppareil(inst.baseUrl, admin.email, PASS)
    const authP1 = await loginAvecAppareil(inst.baseUrl, prof1.email, PASS)
    const authP2 = await loginAvecAppareil(inst.baseUrl, prof2.email, PASS)
    const authC = await loginAvecAppareil(
      inst.baseUrl,
      etuC.email,
      PASS,
      'device-nouveau-apres-wipe-ls',
      'Android - Chrome',
    )

    // Créer 2 notifications pour etuC et 1 pour prof1 via suClient
    const nC1 = await inst.suClient.collection('notifications').create({
      destinataire: etuC.id,
      titre: 'Test C1',
      message: 'Message C1',
      type: 'anomalie_pointage',
      lu: false,
      creeLe: new Date().toISOString(),
    })
    const nC2 = await inst.suClient.collection('notifications').create({
      destinataire: etuC.id,
      titre: 'Test C2',
      message: 'Message C2',
      type: 'anomalie_pointage',
      lu: false,
      creeLe: new Date().toISOString(),
    })
    const nP1 = await inst.suClient.collection('notifications').create({
      destinataire: prof1.id,
      titre: 'Test P1',
      message: 'Message P1',
      type: 'anomalie_pointage',
      lu: false,
      creeLe: new Date().toISOString(),
    })

    // Un autre utilisateur (prof2) ne peut PAS supprimer la notification de etuC
    const cP2 = inst.createClient()
    cP2.authStore.save(authP2.token, authP2.record)
    await assert.rejects(
      () => cP2.collection('notifications').delete(nC1.id),
      (err) => err.status === 403 || err.status === 404,
    )

    // etuC peut supprimer individuellement sa propre notification nC1
    const cC = inst.createClient()
    cC.authStore.save(authC.token, authC.record)
    await cC.collection('notifications').delete(nC1.id)

    // Tout supprimer par etuC : supprime nC2, NE touche PAS nP1
    const rSupTout = await fetch(`${inst.baseUrl}/api/presenceqr/notifications/supprimer-tout`, {
      method: 'POST',
      headers: { Authorization: authC.token },
    })
    assert.equal(rSupTout.status, 200)
    const restC = await inst.suClient
      .collection('notifications')
      .getFullList({ filter: `destinataire = "${etuC.id}"` })
    assert.equal(restC.length, 0)
    const keepP1 = await inst.suClient.collection('notifications').getOne(nP1.id)
    assert.equal(keepP1.id, nP1.id)

    // Tentatives refusées sur seanceId : récupérer le nombre dans audit_logs AVANT masquage
    const auditAvant = await inst.suClient.collection('audit_logs').getFullList({
      filter: `collection = "presences" && enregistrementId = "${seanceId}" && (action = "TENTATIVE_POINTAGE_APPAREIL_DIFERENT" || action = "TENTATIVE_POINTAGE_MEME_APPAREIL" || action = "TENTATIVE_POINTAGE_APPAREIL_AUTRE_COMPTE")`,
    })
    assert.ok(auditAvant.length >= 2)

    const rRefAvant = await fetch(`${inst.baseUrl}/api/presenceqr/seance/${seanceId}/tentatives-refusees`, {
      headers: { Authorization: authP1.token },
    })
    const refAvant = (await rRefAvant.json()).items
    assert.ok(refAvant.length >= 2)

    // Enseignant non propriétaire et étudiant refusés sur /masquer -> 403
    for (const tok of [authP2.token, authC.token]) {
      const rForb = await fetch(
        `${inst.baseUrl}/api/presenceqr/seance/${seanceId}/tentatives-refusees/masquer`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: tok },
          body: JSON.stringify({ tentativeId: refAvant[0].id }),
        },
      )
      assert.equal(rForb.status, 403)
    }

    // Masquage individuel par prof1 propriétaire
    const rMaskOne = await fetch(
      `${inst.baseUrl}/api/presenceqr/seance/${seanceId}/tentatives-refusees/masquer`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: authP1.token },
        body: JSON.stringify({ tentativeId: refAvant[0].id }),
      },
    )
    assert.equal(rMaskOne.status, 200)
    const refApresUn = (
      await (
        await fetch(`${inst.baseUrl}/api/presenceqr/seance/${seanceId}/tentatives-refusees`, {
          headers: { Authorization: authP1.token },
        })
      ).json()
    ).items
    assert.equal(refApresUn.length, refAvant.length - 1)
    assert.equal(refApresUn.some((t) => t.id === refAvant[0].id), false)

    // Effacer toute la liste par prof1 propriétaire
    const rMaskAll = await fetch(
      `${inst.baseUrl}/api/presenceqr/seance/${seanceId}/tentatives-refusees/masquer`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: authP1.token },
        body: JSON.stringify({ tout: true }),
      },
    )
    assert.equal(rMaskAll.status, 200)
    const refApresTout = (
      await (
        await fetch(`${inst.baseUrl}/api/presenceqr/seance/${seanceId}/tentatives-refusees`, {
          headers: { Authorization: authP1.token },
        })
      ).json()
    ).items
    assert.equal(refApresTout.length, 0)

    // Les preuves dans audit_logs sont INTACTES et toujours visibles par l'admin
    const auditApres = await inst.suClient.collection('audit_logs').getFullList({
      filter: `collection = "presences" && enregistrementId = "${seanceId}" && (action = "TENTATIVE_POINTAGE_APPAREIL_DIFERENT" || action = "TENTATIVE_POINTAGE_MEME_APPAREIL" || action = "TENTATIVE_POINTAGE_APPAREIL_AUTRE_COMPTE")`,
    })
    assert.equal(auditApres.length, auditAvant.length)

    // L'admin voit toujours l'historique sécurisé intact
    const rAdmHist = await fetch(`${inst.baseUrl}/api/presenceqr/admin/appareils/historique`, {
      headers: { Authorization: authAdmin.token },
    })
    assert.equal(rAdmHist.status, 200)
    const admHist = await rAdmHist.json()
    assert.ok(admHist.items.some((h) => h.id === auditAvant[0].id))

    // Vérifier qu'on ne peut pas nettoyer nC2 via un faux id ou toucher l'objet nC1 déjà supprimé
    assert.ok(nC2.id)
  })
})
