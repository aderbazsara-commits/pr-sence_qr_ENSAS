import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { lancerInstanceJetable } from '../helpers/jetable.js'

const PASS = 'MotDePasseSecurise2026!'
const FILIERE_GIIA = 'Génie Informatique et Intelligence Artificielle'

describe('Référentiel pédagogique — Permissions, options GI/IDIA, groupes affectés et suppressions', () => {
  let inst
  let admin
  let prof1
  let prof2
  let etuGtr
  let etuGi2
  let etuIdia2
  let g1
  let g2
  let gGi2
  let gIdia2
  let gVide
  let m1
  let m2
  let mLibre
  let mGi2Opt
  let mIdia2Opt
  let mTronc2A

  before(async () => {
    inst = await lancerInstanceJetable()
    const su = inst.suClient

    g1 = await su.collection('groupes').create({ nom: 'GTR-2A', filiere: 'GTR', annee: 2, option: '' })
    g2 = await su.collection('groupes').create({ nom: 'GIIA', filiere: FILIERE_GIIA, annee: 1, option: '' })
    gGi2 = await su.collection('groupes').create({ nom: 'GI-2A', filiere: FILIERE_GIIA, annee: 2, option: 'GI' })
    gIdia2 = await su.collection('groupes').create({ nom: 'IDIA-2A', filiere: FILIERE_GIIA, annee: 2, option: 'IDIA' })
    gVide = await su.collection('groupes').create({ nom: 'GTR-VIDE', filiere: 'GTR', annee: 3, option: '' })

    m1 = await su.collection('modules').create({
      code: 'GTR2-S3-M1',
      intitule: 'Électronique numérique',
      semestre: 'S3',
      filiere: 'GTR',
      annee: 2,
      option: '',
    })
    m2 = await su.collection('modules').create({
      code: 'GTR2-S4-M1',
      intitule: 'Réseaux cellulaires',
      semestre: 'S4',
      filiere: 'GTR',
      annee: 2,
      option: '',
    })
    mLibre = await su.collection('modules').create({
      code: 'GI1-S1-M1',
      intitule: 'Algorithmique',
      semestre: 'S1',
      filiere: FILIERE_GIIA,
      annee: 1,
      option: '',
    })
    mGi2Opt = await su.collection('modules').create({
      code: 'GI2-S4-M8',
      intitule: 'Génie Logiciel',
      semestre: 'S4',
      filiere: FILIERE_GIIA,
      annee: 2,
      option: 'GI',
    })
    mIdia2Opt = await su.collection('modules').create({
      code: 'IDIA2-S4-M1',
      intitule: 'Systèmes Intelligents Flous',
      semestre: 'S4',
      filiere: FILIERE_GIIA,
      annee: 2,
      option: 'IDIA',
    })
    mTronc2A = await su.collection('modules').create({
      code: 'GI2-S3-M1',
      intitule: 'Développement Backend en JS',
      semestre: 'S3',
      filiere: FILIERE_GIIA,
      annee: 2,
      option: '',
    })

    admin = await su.collection('users').create({
      email: 'admin-ref@test.local',
      nom: 'Admin Ref',
      role: 'administrateur',
      actif: true,
      mustChangePassword: false,
      password: PASS,
      passwordConfirm: PASS,
    })
    prof1 = await su.collection('users').create({
      email: 'prof1-ref@test.local',
      nom: 'Prof Un',
      role: 'enseignant',
      actif: true,
      mustChangePassword: false,
      password: PASS,
      passwordConfirm: PASS,
    })
    prof2 = await su.collection('users').create({
      email: 'prof2-ref@test.local',
      nom: 'Prof Deux',
      role: 'enseignant',
      actif: true,
      mustChangePassword: false,
      password: PASS,
      passwordConfirm: PASS,
    })
    etuGtr = await su.collection('users').create({
      email: 'etu-ref@uca.ac.ma',
      nom: 'Etu Ref',
      role: 'etudiant',
      groupeId: g1.id,
      actif: true,
      mustChangePassword: false,
      password: PASS,
      passwordConfirm: PASS,
    })
    etuGi2 = await su.collection('users').create({
      email: 'etu-gi2@uca.ac.ma',
      nom: 'Etu GI 2A',
      role: 'etudiant',
      groupeId: gGi2.id,
      actif: true,
      mustChangePassword: false,
      password: PASS,
      passwordConfirm: PASS,
    })
    etuIdia2 = await su.collection('users').create({
      email: 'etu-idia2@uca.ac.ma',
      nom: 'Etu IDIA 2A',
      role: 'etudiant',
      groupeId: gIdia2.id,
      actif: true,
      mustChangePassword: false,
      password: PASS,
      passwordConfirm: PASS,
    })

    await su.collection('enseignants_modules').create({ enseignant: prof1.id, module: m1.id, groupes: [g1.id] })
    await su.collection('enseignants_modules').create({ enseignant: prof1.id, module: mTronc2A.id, groupes: [gGi2.id] })
    await su.collection('enseignants_modules').create({ enseignant: prof1.id, module: mGi2Opt.id, groupes: [gGi2.id] })

    await su.collection('seances').create({
      module: m1.id,
      groupe: g1.id,
      enseignant: prof1.id,
      debut: new Date(Date.now() - 3600000).toISOString(),
      fin: new Date(Date.now() + 3600000).toISOString(),
      seuilRetardMin: 15,
      statut: 'planifiee',
    })
  })

  after(async () => {
    await inst.stop()
  })

  it('Permissions : non-admin refusé sur le renommage de filière et les écritures référentiel', async () => {
    const anonRes = await fetch(`${inst.baseUrl}/api/presenceqr/admin/filieres/renommer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ancienNom: 'GTR', nouveauNom: 'GTR Telecom' }),
    })
    assert.equal(anonRes.status, 401)

    for (const u of [prof1, etuGtr]) {
      const c = inst.createClient()
      await c.collection('users').authWithPassword(u.email, PASS)

      const res = await fetch(`${inst.baseUrl}/api/presenceqr/admin/filieres/renommer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: c.authStore.token },
        body: JSON.stringify({ ancienNom: 'GTR', nouveauNom: 'GTR Telecom' }),
      })
      assert.equal(res.status, 403)

      await assert.rejects(
        () => c.collection('modules').create({ code: 'X-1', intitule: 'Test' }),
        (err) => err.status === 403 || err.status === 400,
      )
      await assert.rejects(
        () => c.collection('enseignants_modules').create({ enseignant: prof1.id, module: m2.id }),
        (err) => err.status === 403 || err.status === 400,
      )
    }
  })

  it('Isolation GI vs IDIA et affectation réelle des groupes (enseignants, étudiants, séances)', async () => {
    const cAdmin = inst.createClient()
    await cAdmin.collection('users').authWithPassword(admin.email, PASS)
    const cProf1 = inst.createClient()
    await cProf1.collection('users').authWithPassword(prof1.email, PASS)
    const cProf2 = inst.createClient()
    await cProf2.collection('users').authWithPassword(prof2.email, PASS)
    const cEtuGi2 = inst.createClient()
    await cEtuGi2.collection('users').authWithPassword(etuGi2.email, PASS)
    const cEtuIdia2 = inst.createClient()
    await cEtuIdia2.collection('users').authWithPassword(etuIdia2.email, PASS)

    // 1. Un module GI ne peut jamais être associé à un groupe IDIA (ni en rattachement, ni en séance)
    await assert.rejects(
      () => cAdmin.collection('enseignants_modules').create({
        enseignant: prof2.id,
        module: mGi2Opt.id,
        groupes: [gIdia2.id],
      }),
      (err) => err.status === 400,
    )
    await assert.rejects(
      () => cProf1.collection('seances').create({
        module: mGi2Opt.id,
        groupe: gIdia2.id,
        enseignant: prof1.id,
        debut: new Date().toISOString(),
        fin: new Date(Date.now() + 3600000).toISOString(),
        seuilRetardMin: 15,
        statut: 'planifiee',
      }),
      (err) => err.status === 400,
    )

    // 2. Un enseignant affecté à GI-2A uniquement pour un module tronc commun ne peut pas créer une séance pour IDIA-2A
    await assert.rejects(
      () => cProf1.collection('seances').create({
        module: mTronc2A.id,
        groupe: gIdia2.id,
        enseignant: prof1.id,
        debut: new Date().toISOString(),
        fin: new Date(Date.now() + 3600000).toISOString(),
        seuilRetardMin: 15,
        statut: 'planifiee',
      }),
      (err) => err.status === 403,
    )
    // Mais il peut créer sur GI-2A qui lui est affecté
    const sOk = await cProf1.collection('seances').create({
      module: mTronc2A.id,
      groupe: gGi2.id,
      enseignant: prof1.id,
      debut: new Date().toISOString(),
      fin: new Date(Date.now() + 3600000).toISOString(),
      seuilRetardMin: 15,
      statut: 'planifiee',
    })
    assert.equal(sOk.groupe, gGi2.id)

    // 3. Un enseignant ne lit que ses propres rattachements dans enseignants_modules
    const rattsProf1 = await cProf1.collection('enseignants_modules').getFullList()
    assert.ok(rattsProf1.every((r) => r.enseignant === prof1.id))
    const rattsProf2 = await cProf2.collection('enseignants_modules').getFullList()
    assert.equal(rattsProf2.length, 0)

    // 4. Isolation étudiant GI vs IDIA (groupes, modules, séances)
    const modsGi2 = await cEtuGi2.collection('modules').getFullList()
    assert.ok(modsGi2.some((m) => m.id === mGi2Opt.id))
    assert.ok(modsGi2.some((m) => m.id === mTronc2A.id))
    assert.equal(modsGi2.some((m) => m.id === mIdia2Opt.id), false)
    assert.equal(modsGi2.some((m) => m.id === mLibre.id), false) // 1A invisible en 2A

    const modsIdia2 = await cEtuIdia2.collection('modules').getFullList()
    assert.ok(modsIdia2.some((m) => m.id === mIdia2Opt.id))
    assert.equal(modsIdia2.some((m) => m.id === mGi2Opt.id), false)

    const grpsGi2 = await cEtuGi2.collection('groupes').getFullList()
    assert.deepEqual(grpsGi2.map((g) => g.id), [gGi2.id])

    const seancesIdia2 = await cEtuIdia2.collection('seances').getFullList()
    assert.equal(seancesIdia2.some((s) => s.id === sOk.id), false)

    // Nettoyer la séance créée pour ne pas gêner les tests de suppression ultérieurs
    await inst.suClient.collection('seances').delete(sOk.id)
  })

  it('Renommage de filière : met à jour groupes et modules atomiquement, refuse les doublons', async () => {
    const cAdmin = inst.createClient()
    await cAdmin.collection('users').authWithPassword(admin.email, PASS)

    const resDup = await fetch(`${inst.baseUrl}/api/presenceqr/admin/filieres/renommer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: cAdmin.authStore.token },
      body: JSON.stringify({ ancienNom: 'GTR', nouveauNom: FILIERE_GIIA.toLowerCase() }),
    })
    assert.equal(resDup.status, 409)
    assert.equal((await resDup.json()).code, 'FILIERE_EXISTANTE')

    const nouveauNom = 'Génie Télécoms et Réseaux'
    const resOk = await fetch(`${inst.baseUrl}/api/presenceqr/admin/filieres/renommer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: cAdmin.authStore.token },
      body: JSON.stringify({ ancienNom: 'GTR', nouveauNom }),
    })
    assert.equal(resOk.status, 200)
    const body = await resOk.json()
    assert.equal(body.groupesMaj, 2)
    assert.equal(body.modulesMaj, 2)

    const g1Maj = await cAdmin.collection('groupes').getOne(g1.id)
    const g2NonTouche = await cAdmin.collection('groupes').getOne(g2.id)
    const m1Maj = await cAdmin.collection('modules').getOne(m1.id)
    const m2Maj = await cAdmin.collection('modules').getOne(m2.id)
    assert.equal(g1Maj.filiere, nouveauNom)
    assert.equal(g2NonTouche.filiere, FILIERE_GIIA)
    assert.equal(m1Maj.filiere, nouveauNom)
    assert.equal(m2Maj.filiere, nouveauNom)

    const liens = await cAdmin.collection('enseignants_modules').getFullList({ filter: `module = "${m1.id}"` })
    assert.equal(liens.length, 1)
    assert.equal(liens[0].enseignant, prof1.id)
  })

  it('Rattachements : changement rapide et retrait d’enseignant sur un module', async () => {
    const cAdmin = inst.createClient()
    await cAdmin.collection('users').authWithPassword(admin.email, PASS)

    const lien = await cAdmin.collection('enseignants_modules').getFirstListItem(`module = "${m1.id}"`)
    const maj = await cAdmin.collection('enseignants_modules').update(lien.id, { enseignant: prof2.id })
    assert.equal(maj.enseignant, prof2.id)

    const cree = await cAdmin.collection('enseignants_modules').create({
      enseignant: prof1.id,
      module: m2.id,
      groupes: [g1.id],
    })
    assert.equal(cree.module, m2.id)
    await cAdmin.collection('enseignants_modules').delete(cree.id)
    const restants = await cAdmin.collection('enseignants_modules').getFullList({ filter: `module = "${m2.id}"` })
    assert.equal(restants.length, 0)
  })

  it('Suppressions : messages clairs avec dépendances, succès sans dépendances', async () => {
    const cAdmin = inst.createClient()
    await cAdmin.collection('users').authWithPassword(admin.email, PASS)

    await assert.rejects(
      () => cAdmin.collection('modules').delete(m1.id),
      (err) => err.status === 400 && err.message.includes('séances existantes'),
    )

    await assert.rejects(
      () => cAdmin.collection('groupes').delete(g1.id),
      (err) => err.status === 400 && err.message.includes('étudiants ou des séances'),
    )

    await cAdmin.collection('modules').delete(mLibre.id)
    await cAdmin.collection('groupes').delete(gVide.id)
  })
})
