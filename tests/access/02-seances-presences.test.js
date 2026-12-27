import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { lancerInstanceJetable } from '../helpers/jetable.js'
import { installEventSourceShim } from '../helpers/eventsource.js'
import { genererJeton } from '../../src/logic/token.js'

installEventSourceShim()

const PASS = 'MotDePasseSecurise2026!'

describe('Contrôles d’accès — Séances, pointage, jeton, temps réel SSE, justifications, IA et exports', () => {
  let inst
  let g1
  let g2
  let mod1
  let mod2
  let admin
  let prof1
  let prof2
  let etu1
  let etu2
  let etuG2
  let seanceOuverte

  before(async () => {
    inst = await lancerInstanceJetable()
    const su = inst.suClient

    g1 = await su.collection('groupes').create({ nom: 'GI-2A', niveau: '2e année', filiere: 'Génie Informatique et Intelligence Artificielle', annee: 2, option: 'GI' })
    g2 = await su.collection('groupes').create({ nom: 'IDIA-2A', niveau: '2e année', filiere: 'Génie Informatique et Intelligence Artificielle', annee: 2, option: 'IDIA' })
    mod1 = await su.collection('modules').create({ code: 'GI2-S3-M1', intitule: 'Web', semestre: 'S3', filiere: 'Génie Informatique et Intelligence Artificielle', annee: 2, option: '' })
    mod2 = await su.collection('modules').create({ code: 'IDIA2-S4-M1', intitule: 'IA', semestre: 'S4', filiere: 'Génie Informatique et Intelligence Artificielle', annee: 2, option: 'IDIA' })

    admin = await su.collection('users').create({
      email: 'admin2@test.local',
      nom: 'Admin',
      role: 'administrateur',
      actif: true,
      mustChangePassword: false,
      password: PASS,
      passwordConfirm: PASS,
    })

    prof1 = await su.collection('users').create({
      email: 'prof1@test.local',
      nom: 'Prof Un',
      role: 'enseignant',
      actif: true,
      mustChangePassword: false,
      password: PASS,
      passwordConfirm: PASS,
    })

    prof2 = await su.collection('users').create({
      email: 'prof2@test.local',
      nom: 'Prof Deux',
      role: 'enseignant',
      actif: true,
      mustChangePassword: false,
      password: PASS,
      passwordConfirm: PASS,
    })

    etu1 = await su.collection('users').create({
      email: 'etu1b@uca.ac.ma',
      nom: 'Etu 1',
      role: 'etudiant',
      groupeId: g1.id,
      actif: true,
      mustChangePassword: false,
      password: PASS,
      passwordConfirm: PASS,
    })

    etu2 = await su.collection('users').create({
      email: 'etu2b@uca.ac.ma',
      nom: 'Etu 2',
      role: 'etudiant',
      groupeId: g1.id,
      actif: true,
      mustChangePassword: false,
      password: PASS,
      passwordConfirm: PASS,
    })

    etuG2 = await su.collection('users').create({
      email: 'etug2@uca.ac.ma',
      nom: 'Etu G2',
      role: 'etudiant',
      groupeId: g2.id,
      actif: true,
      mustChangePassword: false,
      password: PASS,
      passwordConfirm: PASS,
    })

    await su.collection('enseignants_modules').create({ enseignant: prof1.id, module: mod1.id, groupes: [g1.id] })
    await su.collection('enseignants_modules').create({ enseignant: prof2.id, module: mod2.id, groupes: [g2.id] })

    // Séance ouverte par prof1 pour mod1 / g1
    const cProf1 = inst.createClient()
    await cProf1.collection('users').authWithPassword(prof1.email, PASS)
    const now = Date.now()
    const created = await cProf1.collection('seances').create({
      module: mod1.id,
      groupe: g1.id,
      enseignant: prof1.id,
      debut: new Date(now - 5 * 60000).toISOString(),
      fin: new Date(now + 60 * 60000).toISOString(),
      seuilRetardMin: 15,
      statut: 'planifiee',
    })
    const openRes = await fetch(`${inst.baseUrl}/api/presenceqr/seance/${created.id}/ouvrir`, {
      method: 'POST',
      headers: { Authorization: cProf1.authStore.token },
    })
    assert.equal(openRes.status, 200)
    seanceOuverte = await openRes.json()
  })

  after(async () => {
    await inst.stop()
  })

  it('3 & 13. Enseignant non rattaché, non-propriétaire et étudiant refusés sur les routes enseignant', async () => {
    const cProf2 = inst.createClient()
    await cProf2.collection('users').authWithPassword(prof2.email, PASS)

    // Prof2 non rattaché à mod1 ne peut pas créer de séance sur mod1
    await assert.rejects(
      () =>
        cProf2.collection('seances').create({
          module: mod1.id,
          groupe: g1.id,
          enseignant: prof2.id,
          debut: new Date().toISOString(),
          fin: new Date(Date.now() + 3600000).toISOString(),
          seuilRetardMin: 15,
          statut: 'planifiee',
        }),
      (err) => err.status === 403,
    )

    // Prof2 non-propriétaire ne peut pas lire l'état (jeton), ouvrir, clôturer ou exporter la séance de prof1
    for (const [method, path] of [
      ['GET', `/api/presenceqr/seance/${seanceOuverte.id}/etat`],
      ['POST', `/api/presenceqr/seance/${seanceOuverte.id}/cloturer`],
      ['GET', `/api/presenceqr/seance/${seanceOuverte.id}/feuille`],
      ['GET', `/api/presenceqr/seance/${seanceOuverte.id}/pdf`],
    ]) {
      const r = await fetch(`${inst.baseUrl}${path}`, {
        method,
        headers: { Authorization: cProf2.authStore.token },
      })
      assert.equal(r.status, 403, `${method} ${path} devait retourner 403`)
    }

    const cEtu = inst.createClient()
    await cEtu.collection('users').authWithPassword(etu1.email, PASS)
    const rEtu = await fetch(`${inst.baseUrl}/api/presenceqr/seance/${seanceOuverte.id}/etat`, {
      headers: { Authorization: cEtu.authStore.token },
    })
    assert.equal(rEtu.status, 403)
  })

  it('10. Jeton illisible par l’étudiant (liste, élément, temps réel SSE) et rejet des jetons invalides/expirés', async () => {
    const cEtu = inst.createClient()
    await cEtu.collection('users').authWithPassword(etu1.email, PASS)

    // Liste et vue directe
    const list = await cEtu.collection('seances').getList(1, 10)
    const sItem = list.items.find((s) => s.id === seanceOuverte.id)
    assert.ok(sItem)
    assert.equal(sItem.jeton, undefined)
    assert.equal(sItem.codeCourt, undefined)

    const view = await cEtu.collection('seances').getOne(seanceOuverte.id)
    assert.equal(view.jeton, undefined)
    assert.equal(view.codeCourt, undefined)

    // Abonnement temps réel SSE sur seances : le jeton ne doit jamais apparaître lors d'une rotation
    const eventsEtu = []
    const unsub = await cEtu.collection('seances').subscribe('*', (evt) => {
      eventsEtu.push(evt.record)
    })

    const cProf1 = inst.createClient()
    await cProf1.collection('users').authWithPassword(prof1.email, PASS)
    // Forcer une rotation via update/etat après expiration simulée ou ouverture
    await fetch(`${inst.baseUrl}/api/presenceqr/seance/${seanceOuverte.id}/etat`, {
      headers: { Authorization: cProf1.authStore.token },
    })
    await new Promise((r) => setTimeout(r, 400))
    await unsub()
    for (const rec of eventsEtu) {
      assert.equal(rec.jeton, undefined)
      assert.equal(rec.codeCourt, undefined)
    }

    // Jeton expiré / trafiqué refusé au pointage
    const { jeton: expire } = genererJeton(
      seanceOuverte.id,
      'jetable-test-secret-hmac-2026-ok',
      Date.now() - 30000,
      20000,
    )
    const rExp = await fetch(`${inst.baseUrl}/api/presenceqr/pointer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: cEtu.authStore.token,
      },
      body: JSON.stringify({ seanceId: seanceOuverte.id, jeton: expire }),
    })
    assert.equal(rExp.status, 400)
    assert.equal((await rExp.json()).code, 'JETON_EXPIRE')

    const rTraf = await fetch(`${inst.baseUrl}/api/presenceqr/pointer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: cEtu.authStore.token,
      },
      body: JSON.stringify({ seanceId: seanceOuverte.id, jeton: 'abc.000000000000000000000000' }),
    })
    assert.equal(rTraf.status, 400)
    assert.equal((await rTraf.json()).code, 'JETON_INVALIDE')
  })

  it('4, 5, 6, 7, 9, 11. Pointage soi OK, heure/statut client ignorés, unicité 409, mauvais groupe 403, isolation SSE et modification/suppression refusées', async () => {
    const cProf1 = inst.createClient()
    await cProf1.collection('users').authWithPassword(prof1.email, PASS)
    const etat = await (
      await fetch(`${inst.baseUrl}/api/presenceqr/seance/${seanceOuverte.id}/etat`, {
        headers: { Authorization: cProf1.authStore.token },
      })
    ).json()

    const cEtu1 = inst.createClient()
    await cEtu1.collection('users').authWithPassword(etu1.email, PASS)
    const cEtu2 = inst.createClient()
    await cEtu2.collection('users').authWithPassword(etu2.email, PASS)
    const cEtuG2 = inst.createClient()
    await cEtuG2.collection('users').authWithPassword(etuG2.email, PASS)

    // 4. Création directe dans presences refusée
    await assert.rejects(
      () =>
        cEtu1.collection('presences').create({
          seance: seanceOuverte.id,
          etudiant: etu2.id,
          arrivee: new Date().toISOString(),
          statut: 'present',
          saisie: 'qr',
          auteurCreation: etu1.id,
        }),
      (err) => err.status === 403,
    )

    // 9. Étudiant d'un autre groupe refusé (403 MAUVAIS_GROUPE)
    const rAutreGrp = await fetch(`${inst.baseUrl}/api/presenceqr/pointer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: cEtuG2.authStore.token,
      },
      body: JSON.stringify({ seanceId: seanceOuverte.id, jeton: etat.jeton }),
    })
    assert.equal(rAutreGrp.status, 403)
    assert.equal((await rAutreGrp.json()).code, 'MAUVAIS_GROUPE')

    // 11. etu2 s'abonne en temps réel SSE sur presences : ne doit PAS recevoir le pointage d'etu1
    const sseRecusEtu2 = []
    const unsubEtu2 = await cEtu2.collection('presences').subscribe('*', (evt) => {
      sseRecusEtu2.push(evt.record)
    })

    // 5. Pointage d'etu1 avec champs falsifiés (arrivee en 2020, statut retard, etudiant=etu2) -> ignorés
    const rPoint = await fetch(`${inst.baseUrl}/api/presenceqr/pointer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: cEtu1.authStore.token,
      },
      body: JSON.stringify({
        seanceId: seanceOuverte.id,
        jeton: etat.jeton,
        etudiant: etu2.id,
        arrivee: '2020-01-01T00:00:00.000Z',
        statut: 'retard',
      }),
    })
    assert.equal(rPoint.status, 201)
    const p1 = await rPoint.json()
    assert.equal(p1.etudiant, etu1.id)
    assert.equal(p1.statut, 'present')
    assert.ok(Date.parse(p1.arrivee) > Date.parse('2025-01-01T00:00:00.000Z'))

    await new Promise((r) => setTimeout(r, 400))
    await unsubEtu2()
    assert.equal(
      sseRecusEtu2.filter((r) => r.etudiant === etu1.id).length,
      0,
      'etu2 ne doit jamais recevoir les présences d’etu1 en SSE',
    )

    // 11. etu2 ne lit pas la présence d'etu1 en liste ni en lecture directe
    const listEtu2 = await cEtu2.collection('presences').getList(1, 50)
    assert.equal(listEtu2.items.filter((r) => r.etudiant === etu1.id).length, 0)
    await assert.rejects(
      () => cEtu2.collection('presences').getOne(p1.id),
      (err) => err.status === 404 || err.status === 403,
    )

    // 7. Double pointage -> 409 DEJA_POINTE
    const rDup = await fetch(`${inst.baseUrl}/api/presenceqr/pointer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: cEtu1.authStore.token,
      },
      body: JSON.stringify({ seanceId: seanceOuverte.id, jeton: etat.jeton }),
    })
    assert.equal(rDup.status, 409)
    assert.equal((await rDup.json()).code, 'DEJA_POINTE')

    // 6. Étudiant ne peut ni modifier ni supprimer sa propre présence
    await assert.rejects(
      () => cEtu1.collection('presences').update(p1.id, { statut: 'retard' }),
      (err) => err.status === 403 || err.status === 404,
    )
    await assert.rejects(
      () => cEtu1.collection('presences').delete(p1.id),
      (err) => err.status === 403 || err.status === 404,
    )
  })

  it('8. Séance close, hors plage (avant début / après fin) refusés', async () => {
    const cProf1 = inst.createClient()
    await cProf1.collection('users').authWithPassword(prof1.email, PASS)
    const cEtu2 = inst.createClient()
    await cEtu2.collection('users').authWithPassword(etu2.email, PASS)

    // Séance expirée (fin dépassée) : création via suClient avec ouvert=true pour simuler une séance expirée
    const sExp = await inst.suClient.collection('seances').create({
      module: mod1.id,
      groupe: g1.id,
      enseignant: prof1.id,
      debut: new Date(Date.now() - 180 * 60000).toISOString(),
      fin: new Date(Date.now() - 5 * 60000).toISOString(),
      seuilRetardMin: 15,
      ouvert: true,
      statut: 'ouverte',
      codeCourt: 'EXP-999',
    })
    const { jeton: tokExp } = genererJeton(sExp.id, 'jetable-test-secret-hmac-2026-ok')
    const rFin = await fetch(`${inst.baseUrl}/api/presenceqr/pointer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: cEtu2.authStore.token,
      },
      body: JSON.stringify({ seanceId: sExp.id, jeton: tokExp }),
    })
    assert.equal(rFin.status, 400)
    assert.equal((await rFin.json()).code, 'SEANCE_CLOSE')

    // Séance future (avant le début)
    const sFut = await inst.suClient.collection('seances').create({
      module: mod1.id,
      groupe: g1.id,
      enseignant: prof1.id,
      debut: new Date(Date.now() + 60 * 60000).toISOString(),
      fin: new Date(Date.now() + 120 * 60000).toISOString(),
      seuilRetardMin: 15,
      ouvert: true,
      statut: 'ouverte',
      codeCourt: 'FUT-222',
    })
    const { jeton: tokFut } = genererJeton(sFut.id, 'jetable-test-secret-hmac-2026-ok')
    const rFut = await fetch(`${inst.baseUrl}/api/presenceqr/pointer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: cEtu2.authStore.token,
      },
      body: JSON.stringify({ seanceId: sFut.id, jeton: tokFut }),
    })
    assert.equal(rFut.status, 400)
    assert.equal((await rFut.json()).code, 'HORS_PLAGE')
  })

  it('14. Justifications : isolation étudiant et décision réservée à l’enseignant propriétaire', async () => {
    const cEtu1 = inst.createClient()
    await cEtu1.collection('users').authWithPassword(etu1.email, PASS)
    const cEtu2 = inst.createClient()
    await cEtu2.collection('users').authWithPassword(etu2.email, PASS)
    const cProf1 = inst.createClient()
    await cProf1.collection('users').authWithPassword(prof1.email, PASS)
    const cProf2 = inst.createClient()
    await cProf2.collection('users').authWithPassword(prof2.email, PASS)

    const pdf = () =>
      new File([Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF')], 'certificat.pdf', {
        type: 'application/pdf',
      })

    // Sans PDF : refusé
    await assert.rejects(
      () =>
        cEtu1.collection('justifications').create({
          seance: seanceOuverte.id,
          etudiant: etu1.id,
          texte: 'Certificat médical disponible au secrétariat.',
          statut: 'en_attente',
        }),
      (err) => err.status === 400,
    )
    // Fichier qui n'est pas un PDF : refusé
    await assert.rejects(
      () =>
        cEtu1.collection('justifications').create({
          seance: seanceOuverte.id,
          etudiant: etu1.id,
          texte: 'Certificat médical disponible au secrétariat.',
          statut: 'en_attente',
          piece: new File([Buffer.from('juste du texte')], 'faux.pdf', { type: 'application/pdf' }),
        }),
      (err) => err.status === 400,
    )

    const justif = await cEtu1.collection('justifications').create({
      seance: seanceOuverte.id,
      etudiant: etu1.id,
      texte: 'Certificat médical disponible au secrétariat.',
      statut: 'en_attente',
      piece: pdf(),
    })
    assert.ok(justif.piece)

    // Fichier protégé : sans jeton -> refusé ; auteur et enseignant propriétaire -> OK ; autres -> refusé
    const urlPiece = (c, token) =>
      c.files.getURL(justif, justif.piece, token ? { token } : {})
    assert.notEqual((await fetch(urlPiece(cEtu1))).status, 200)
    assert.equal((await fetch(urlPiece(cEtu1, await cEtu1.files.getToken()))).status, 200)
    assert.equal((await fetch(urlPiece(cProf1, await cProf1.files.getToken()))).status, 200)
    assert.notEqual((await fetch(urlPiece(cEtu2, await cEtu2.files.getToken()))).status, 200)
    assert.notEqual((await fetch(urlPiece(cProf2, await cProf2.files.getToken()))).status, 200)

    // etu2 ne peut pas voir ni modifier la justification d'etu1
    await assert.rejects(
      () => cEtu2.collection('justifications').getOne(justif.id),
      (err) => err.status === 404 || err.status === 403,
    )
    await assert.rejects(
      () => cEtu1.collection('justifications').update(justif.id, { statut: 'acceptee' }),
      (err) => err.status === 403 || err.status === 404,
    )
    // prof2 (non propriétaire) ne peut pas décider
    await assert.rejects(
      () => cProf2.collection('justifications').update(justif.id, { statut: 'refusee' }),
      (err) => err.status === 403 || err.status === 404,
    )

    // Un refus sans commentaire est rejeté
    await assert.rejects(
      () => cProf1.collection('justifications').update(justif.id, { statut: 'refusee' }),
      (err) => err.status === 400,
    )

    // prof1 (propriétaire) décide et l'audit est alimenté
    const decidee = await cProf1.collection('justifications').update(justif.id, {
      statut: 'refusee',
      commentaire: 'Présence déjà enregistrée sur la séance.',
    })
    assert.equal(decidee.statut, 'refusee')
    assert.equal(decidee.decideePar, prof1.id)
    assert.equal(decidee.piece, justif.piece) // la pièce est conservée
  })

  it('16 & Exports. Route IA réservée au propriétaire (501) et 403 pour tout autre ; PDF et CSV valides', async () => {
    const cProf1 = inst.createClient()
    await cProf1.collection('users').authWithPassword(prof1.email, PASS)
    const cProf2 = inst.createClient()
    await cProf2.collection('users').authWithPassword(prof2.email, PASS)
    const cEtu1 = inst.createClient()
    await cEtu1.collection('users').authWithPassword(etu1.email, PASS)
    const cAdmin = inst.createClient()
    await cAdmin.collection('users').authWithPassword(admin.email, PASS)

    for (const c of [cEtu1, cProf2, cAdmin]) {
      const r = await fetch(`${inst.baseUrl}/api/presenceqr/seance/${seanceOuverte.id}/risques`, {
        headers: { Authorization: c.authStore.token },
      })
      assert.equal(r.status, 403)
    }

    const rIa = await fetch(`${inst.baseUrl}/api/presenceqr/seance/${seanceOuverte.id}/risques`, {
      headers: { Authorization: cProf1.authStore.token },
    })
    assert.equal(rIa.status, 200)
    const bIa = await rIa.json()
    assert.equal(bIa.seanceId, seanceOuverte.id)
    assert.ok(Array.isArray(bIa.etudiants))
    assert.equal(bIa.modeleVersion, '2.0.0')
    assert.equal(typeof bIa.seuilApplique, 'number')
    assert.ok(Array.isArray(bIa.courbeSeuils) && bIa.courbeSeuils.length >= 10)
    assert.ok(bIa.resumeGroupe && typeof bIa.resumeGroupe.evalues === 'number')

    // Seuil personnalisé via query string (?seuil=0.45)
    const rIaSeuil = await fetch(
      `${inst.baseUrl}/api/presenceqr/seance/${seanceOuverte.id}/risques?seuil=0.45`,
      { headers: { Authorization: cProf1.authStore.token } },
    )
    assert.equal(rIaSeuil.status, 200)
    const bIaSeuil = await rIaSeuil.json()
    assert.equal(bIaSeuil.seuilApplique, 0.45)

    // Fiche du modèle IA : 403 pour étudiant, 200 pour enseignant et admin
    const rFicheEtu = await fetch(`${inst.baseUrl}/api/presenceqr/ia/fiche`, {
      headers: { Authorization: cEtu1.authStore.token },
    })
    assert.equal(rFicheEtu.status, 403)
    const rFicheProf = await fetch(`${inst.baseUrl}/api/presenceqr/ia/fiche`, {
      headers: { Authorization: cProf1.authStore.token },
    })
    assert.equal(rFicheProf.status, 200)
    const bFiche = await rFicheProf.json()
    assert.equal(bFiche.version, '2.0.0')
    assert.ok(bFiche.metrics && bFiche.metrics.comparaison)

    // Export PDF séance et bilan module + CSV
    const rPdf = await fetch(`${inst.baseUrl}/api/presenceqr/seance/${seanceOuverte.id}/pdf`, {
      headers: { Authorization: cProf1.authStore.token },
    })
    assert.equal(rPdf.status, 200)
    const pdfBuf = Buffer.from(await rPdf.arrayBuffer())
    assert.ok(pdfBuf.subarray(0, 5).toString('ascii') === '%PDF-')

    const rBilanPdf = await fetch(`${inst.baseUrl}/api/presenceqr/module/${mod1.id}/bilan/pdf`, {
      headers: { Authorization: cProf1.authStore.token },
    })
    assert.equal(rBilanPdf.status, 200)
    const bilanBuf = Buffer.from(await rBilanPdf.arrayBuffer())
    assert.ok(bilanBuf.subarray(0, 5).toString('ascii') === '%PDF-')

    const rCsv = await fetch(`${inst.baseUrl}/api/presenceqr/module/${mod1.id}/presences.csv`, {
      headers: { Authorization: cProf1.authStore.token },
    })
    assert.equal(rCsv.status, 200)
    const csvText = await rCsv.text()
    assert.ok(csvText.includes('seance_id;date_debut;groupe'))
  })

  it('17b. Limiteur de débit sur code court et pointage -> 429', async () => {
    const cEtu2 = inst.createClient()
    await cEtu2.collection('users').authWithPassword(etu2.email, PASS)

    let lastStatus = 200
    for (let i = 0; i < 11; i++) {
      const r = await fetch(`${inst.baseUrl}/api/presenceqr/code-court/ZZZ-999`, {
        headers: { Authorization: cEtu2.authStore.token },
      })
      lastStatus = r.status
    }
    assert.equal(lastStatus, 429)

    let lastPtrStatus = 200
    for (let i = 0; i < 11; i++) {
      const r = await fetch(`${inst.baseUrl}/api/presenceqr/pointer`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: cEtu2.authStore.token,
        },
        body: JSON.stringify({ seanceId: seanceOuverte.id, jeton: 'invalide' }),
      })
      lastPtrStatus = r.status
    }
    assert.equal(lastPtrStatus, 429)
  })

  it('18. Vue d’ensemble : réservée à l’administrateur, effectifs cohérents', async () => {
    const cAdmin = inst.createClient()
    await cAdmin.collection('users').authWithPassword(admin.email, PASS)
    const cEtu1 = inst.createClient()
    await cEtu1.collection('users').authWithPassword(etu1.email, PASS)
    const cProf1 = inst.createClient()
    await cProf1.collection('users').authWithPassword(prof1.email, PASS)

    for (const c of [cEtu1, cProf1]) {
      const r = await fetch(`${inst.baseUrl}/api/presenceqr/admin/apercu`, {
        headers: { Authorization: c.authStore.token },
      })
      assert.equal(r.status, 403)
    }
    assert.equal((await fetch(`${inst.baseUrl}/api/presenceqr/admin/apercu`)).status, 401)

    const r = await fetch(`${inst.baseUrl}/api/presenceqr/admin/apercu`, {
      headers: { Authorization: cAdmin.authStore.token },
    })
    assert.equal(r.status, 200)
    const d = await r.json()
    assert.ok(d.totaux.groupes >= 1)
    assert.ok(d.totaux.enseignants >= 1)
    assert.ok(d.totaux.administrateurs >= 1)
    // Chaque étudiant est compté une seule fois : dans un groupe, ou "sans groupe"
    const dansGroupes = d.groupes.reduce((a, g) => a + g.etudiantsActifs + g.etudiantsInactifs, 0)
    assert.equal(
      dansGroupes + d.totaux.etudiantsSansGroupe,
      d.totaux.etudiantsActifs + d.totaux.etudiantsInactifs,
    )
    assert.ok(d.enseignants.every((p) => Array.isArray(p.modules)))
  })
})
