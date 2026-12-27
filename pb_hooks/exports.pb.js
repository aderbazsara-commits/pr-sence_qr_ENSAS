/// <reference path="../pb_data/types.d.ts" />

// Exports PDF (via pdfkit dans scripts/render_pdf.mjs) et CSV (P1-F19, P1-F35, P1-F32)

// Export PDF de la feuille d'une séance (P1-F19)
routerAdd('GET', '/api/presenceqr/seance/{id}/pdf', (e) => {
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

  const mod = $app.findRecordById('modules', seance.getString('module'))
  const grp = $app.findRecordById('groupes', seance.getString('groupe'))
  const ens = $app.findRecordById('users', seance.getString('enseignant'))
  const etudiants = $app.findRecordsByFilter(
    'users',
    "role = 'etudiant' && actif = true && groupeId = {:gid}",
    'nom',
    500,
    0,
    { gid: grp.id },
  )
  const presences = $app.findRecordsByFilter('presences', 'seance = {:sid}', 'arrivee', 500, 0, {
    sid: seance.id,
  })

  const parEtudiant = {}
  for (const p of presences) {
    parEtudiant[p.getString('etudiant')] = p
  }

  let presents = 0
  let retards = 0
  let absents = 0
  const lignes = etudiants.map((etu) => {
    const p = parEtudiant[etu.id]
    if (!p) {
      absents += 1
      return {
        nom: etu.getString('nom'),
        email: etu.email(),
        statut: 'Absent',
        arrivee: '—',
        saisie: '—',
      }
    }
    const st = p.getString('statut')
    if (st === 'retard') retards += 1
    else presents += 1
    return {
      nom: etu.getString('nom'),
      email: etu.email(),
      statut: st === 'retard' ? 'En retard' : 'Présent',
      arrivee: shared.formatDateFr(p.getString('arrivee')),
      saisie: p.getString('saisie'),
    }
  })

  const grpOpt = grp.getString('option')
  const payload = {
    type: 'feuille_seance',
    titre: 'Feuille de présence — ' + mod.getString('code'),
    module: mod.getString('code') + ' — ' + mod.getString('intitule'),
    groupe: grpOpt ? grp.getString('nom') + ' (Option ' + grpOpt + ')' : grp.getString('nom'),
    enseignant: ens.getString('nom'),
    horaires:
      shared.formatDateFr(seance.getString('debut')) +
      ' → ' +
      shared.formatDateFr(seance.getString('fin')),
    statutSeance: seance.getString('statut'),
    totaux: {
      effectif: etudiants.length,
      presents: presents,
      retards: retards,
      absents: absents,
    },
    lignes: lignes,
    genereLe: shared.formatDateFr(new Date().toISOString()),
  }

  const bytes = shared.executerPdf(payload)
  e.response
    .header()
    .set('Content-Disposition', 'attachment; filename="feuille-' + seance.id + '.pdf"')
  return e.blob(200, 'application/pdf', bytes)
})

// Export PDF du bilan d'un module (P1-F35)
routerAdd('GET', '/api/presenceqr/module/{id}/bilan/pdf', (e) => {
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
  const rattaches = $app.findRecordsByFilter(
    'enseignants_modules',
    'enseignant = {:eid} && module = {:mid}',
    '',
    1,
    0,
    { eid: auth.user.id, mid: moduleId },
  )
  if (!isAdmin && rattaches.length === 0) {
    return e.json(403, { code: 'ACCES_REFUSE', message: 'Vous n’êtes pas rattaché à ce module.' })
  }

  const seances = $app.findRecordsByFilter(
    'seances',
    isAdmin ? 'module = {:mid}' : 'module = {:mid} && enseignant = {:eid}',
    'debut',
    500,
    0,
    { mid: moduleId, eid: auth.user.id },
  )

  const groupeIdsMap = {}
  for (const s of seances) groupeIdsMap[s.getString('groupe')] = true
  const etudiants = []
  for (const gid of Object.keys(groupeIdsMap)) {
    const grp = $app.findRecordById('groupes', gid)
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
  }

  const presencesParSeance = {}
  for (const s of seances) {
    const ps = $app.findRecordsByFilter('presences', 'seance = {:sid}', '', 500, 0, { sid: s.id })
    presencesParSeance[s.id] = {}
    for (const p of ps) {
      presencesParSeance[s.id][p.getString('etudiant')] = p.getString('statut')
    }
  }

  const bilans = etudiants.map((etu) => {
    const seancesGroupe = seances.filter((s) => s.getString('groupe') === etu.groupeId)
    let nbPres = 0
    let nbRet = 0
    for (const s of seancesGroupe) {
      const st = presencesParSeance[s.id][etu.id]
      if (st === 'present') nbPres += 1
      else if (st === 'retard') nbRet += 1
    }
    const total = seancesGroupe.length
    const taux = total > 0 ? Math.round(((nbPres + nbRet) / total) * 1000) / 10 : 0
    return {
      nom: etu.nom,
      groupe: etu.groupeNom,
      nbSeances: total,
      nbPresences: nbPres + nbRet,
      nbRetards: nbRet,
      taux: taux + ' %',
    }
  })

  const payload = {
    type: 'bilan_module',
    titre: 'Bilan d’assiduité — ' + mod.getString('code'),
    module: mod.getString('code') + ' — ' + mod.getString('intitule'),
    semestre: mod.getString('semestre') || '—',
    nbSeancesTotal: seances.length,
    bilans: bilans,
    genereLe: shared.formatDateFr(new Date().toISOString()),
  }

  const bytes = shared.executerPdf(payload)
  e.response
    .header()
    .set('Content-Disposition', 'attachment; filename="bilan-' + mod.getString('code') + '.pdf"')
  return e.blob(200, 'application/pdf', bytes)
})

// Export CSV des présences d'un module avec description des colonnes (P1-F32)
routerAdd('GET', '/api/presenceqr/module/{id}/presences.csv', (e) => {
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
  const rattaches = $app.findRecordsByFilter(
    'enseignants_modules',
    'enseignant = {:eid} && module = {:mid}',
    '',
    1,
    0,
    { eid: auth.user.id, mid: moduleId },
  )
  if (!isAdmin && rattaches.length === 0) {
    return e.json(403, { code: 'ACCES_REFUSE', message: 'Vous n’êtes pas rattaché à ce module.' })
  }

  const seances = $app.findRecordsByFilter(
    'seances',
    isAdmin ? 'module = {:mid}' : 'module = {:mid} && enseignant = {:eid}',
    'debut',
    500,
    0,
    { mid: moduleId, eid: auth.user.id },
  )

  const lignes = [
    '# Export PrésenceQR — Module ' + mod.getString('code') + ' (' + mod.getString('intitule') + ')',
    '# Colonnes : seance_id;date_debut;groupe;etudiant_nom;etudiant_email;statut;heure_arrivee;mode_saisie',
    'seance_id;date_debut;groupe;etudiant_nom;etudiant_email;statut;heure_arrivee;mode_saisie',
  ]

  for (const s of seances) {
    const grp = $app.findRecordById('groupes', s.getString('groupe'))
    const etus = $app.findRecordsByFilter(
      'users',
      "role = 'etudiant' && actif = true && groupeId = {:gid}",
      'nom',
      500,
      0,
      { gid: grp.id },
    )
    const ps = $app.findRecordsByFilter('presences', 'seance = {:sid}', '', 500, 0, { sid: s.id })
    const parEtu = {}
    for (const p of ps) parEtu[p.getString('etudiant')] = p

    for (const etu of etus) {
      const p = parEtu[etu.id]
      lignes.push(
        [
          shared.csvCell(s.id),
          shared.csvCell(s.getString('debut')),
          shared.csvCell(grp.getString('nom')),
          shared.csvCell(etu.getString('nom')),
          shared.csvCell(etu.email()),
          shared.csvCell(p ? p.getString('statut') : 'absent'),
          shared.csvCell(p ? p.getString('arrivee') : ''),
          shared.csvCell(p ? p.getString('saisie') : ''),
        ].join(';'),
      )
    }
  }

  const csvBody = '\uFEFF' + lignes.join('\r\n')
  e.response
    .header()
    .set(
      'Content-Disposition',
      'attachment; filename="presences-' + mod.getString('code') + '.csv"',
    )
  return e.string(200, csvBody)
})
