/// <reference path="../pb_data/types.d.ts" />
// Nouvelle organisation académique ENSA Safi (filière, année, option GI/IDIA, groupes par affectation)
// et suppression du champ graceMin sur les séances.
migrate(
  (app) => {
    const FILIERE_GIIA = 'Génie Informatique et Intelligence Artificielle'

    // 1. Champ `option` sur `groupes` et `modules` + règles de lecture sécurisées
    const groupesCol = app.findCollectionByNameOrId('groupes')
    const niveauField = groupesCol.fields.getByName('niveau')
    if (niveauField && niveauField.max < 160) {
      niveauField.max = 160
    }
    if (!groupesCol.fields.getByName('option')) {
      groupesCol.fields.add(new TextField({ name: 'option', max: 40 }))
    }
    groupesCol.listRule =
      "@request.auth.id != '' && @request.auth.actif = true && (@request.auth.role = 'administrateur' || @request.auth.role = 'enseignant' || id = @request.auth.groupeId)"
    groupesCol.viewRule =
      "@request.auth.id != '' && @request.auth.actif = true && (@request.auth.role = 'administrateur' || @request.auth.role = 'enseignant' || id = @request.auth.groupeId)"
    app.save(groupesCol)

    const modulesCol = app.findCollectionByNameOrId('modules')
    if (!modulesCol.fields.getByName('option')) {
      modulesCol.fields.add(new TextField({ name: 'option', max: 40 }))
    }
    modulesCol.listRule =
      "@request.auth.id != '' && @request.auth.actif = true && (@request.auth.role = 'administrateur' || @request.auth.role = 'enseignant' || (@request.auth.role = 'etudiant' && filiere = @request.auth.groupeId.filiere && annee = @request.auth.groupeId.annee && (option = '' || option = @request.auth.groupeId.option)))"
    modulesCol.viewRule =
      "@request.auth.id != '' && @request.auth.actif = true && (@request.auth.role = 'administrateur' || @request.auth.role = 'enseignant' || (@request.auth.role = 'etudiant' && filiere = @request.auth.groupeId.filiere && annee = @request.auth.groupeId.annee && (option = '' || option = @request.auth.groupeId.option)))"
    app.save(modulesCol)

    // 2. Relation `groupes` sur `enseignants_modules` + visibilité restreinte à l'enseignant concerné / admin
    const ensModCol = app.findCollectionByNameOrId('enseignants_modules')
    if (!ensModCol.fields.getByName('groupes')) {
      ensModCol.fields.add(
        new RelationField({
          name: 'groupes',
          collectionId: groupesCol.id,
          maxSelect: 50,
          required: false,
        }),
      )
    }
    ensModCol.listRule =
      "@request.auth.id != '' && @request.auth.actif = true && (@request.auth.role = 'administrateur' || (@request.auth.role = 'enseignant' && enseignant = @request.auth.id))"
    ensModCol.viewRule =
      "@request.auth.id != '' && @request.auth.actif = true && (@request.auth.role = 'administrateur' || (@request.auth.role = 'enseignant' && enseignant = @request.auth.id))"
    app.save(ensModCol)

    // 3. Suppression de `graceMin` sur `seances` + isolation stricte par enseignant propriétaire
    const seancesCol = app.findCollectionByNameOrId('seances')
    if (seancesCol.fields.getByName('graceMin')) {
      seancesCol.fields.removeByName('graceMin')
    }
    seancesCol.listRule =
      "@request.auth.id != '' && @request.auth.actif = true && (@request.auth.role = 'administrateur' || (@request.auth.role = 'enseignant' && enseignant = @request.auth.id) || (@request.auth.role = 'etudiant' && groupe = @request.auth.groupeId))"
    seancesCol.viewRule =
      "@request.auth.id != '' && @request.auth.actif = true && (@request.auth.role = 'administrateur' || (@request.auth.role = 'enseignant' && enseignant = @request.auth.id) || (@request.auth.role = 'etudiant' && groupe = @request.auth.groupeId))"
    app.save(seancesCol)

    // 4. Migration contrôlée des groupes existants (sans supprimer de données historiques)
    const findByNom = (nom) => {
      try {
        return app.findFirstRecordByData('groupes', 'nom', nom)
      } catch {
        return null
      }
    }

    const g1a = findByNom('GI-1A')
    const giia = findByNom('GIIA')
    if (g1a && !giia) {
      g1a.set('nom', 'GIIA')
      g1a.set('filiere', FILIERE_GIIA)
      g1a.set('annee', 1)
      g1a.set('option', '')
      g1a.set('niveau', FILIERE_GIIA + ' — 1re année')
      app.save(g1a)
    } else if (giia) {
      giia.set('filiere', FILIERE_GIIA)
      giia.set('annee', 1)
      giia.set('option', '')
      giia.set('niveau', FILIERE_GIIA + ' — 1re année')
      app.save(giia)
    }

    for (const [nom, annee, opt] of [
      ['GI-2A', 2, 'GI'],
      ['IDIA-2A', 2, 'IDIA'],
      ['GI-3A', 3, 'GI'],
      ['IDIA-3A', 3, 'IDIA'],
    ]) {
      const g = findByNom(nom)
      if (g) {
        g.set('filiere', FILIERE_GIIA)
        g.set('annee', annee)
        g.set('option', opt)
        g.set('niveau', FILIERE_GIIA + ' — ' + annee + 'e année (Option ' + opt + ')')
        app.save(g)
      }
    }

    // 5. Migration des anciens intitulés / codes d'option GINF -> GI et GIDIA -> IDIA sur les modules existants
    const renameCodeMap = {
      'GI2-S4-M9': 'IDIA2-S4-M1',
      'GI3-S5-M8': 'IDIA3-S5-M1',
      'GI3-S5-M9': 'IDIA3-S5-M2',
      'GI3-S5-M10': 'IDIA3-S5-M3',
    }
    const allModules = app.findAllRecords('modules')
    const existingCodes = {}
    for (const m of allModules) {
      if (m) existingCodes[m.getString('code')] = m.id
    }

    for (const m of allModules) {
      if (!m) continue
      let changed = false
      const code = m.getString('code')
      const intitule = m.getString('intitule')
      const option = m.getString('option')

      if (/option\s+GINF/i.test(intitule)) {
        m.set('intitule', intitule.replace(/\s*\(option\s+GINF\)/gi, '').trim())
        if (!option) m.set('option', 'GI')
        changed = true
      } else if (/option\s+GIDIA/i.test(intitule)) {
        m.set('intitule', intitule.replace(/\s*\(option\s+GIDIA\)/gi, '').trim())
        if (!option) m.set('option', 'IDIA')
        changed = true
      }

      if (renameCodeMap[code] && !existingCodes[renameCodeMap[code]]) {
        const newCode = renameCodeMap[code]
        m.set('code', newCode)
        if (!m.getString('option')) m.set('option', 'IDIA')
        existingCodes[newCode] = m.id
        changed = true
      }

      if (changed) {
        app.save(m)
      }
    }

    // 6. Rétro-remplissage des groupes affectés sur les rattachements existants dont `groupes` est vide
    const allGroupes = app.findAllRecords('groupes')
    const modMap = {}
    for (const m of app.findAllRecords('modules')) {
      if (m) modMap[m.id] = m
    }
    const allRatt = app.findAllRecords('enseignants_modules')
    for (const r of allRatt) {
      if (!r) continue
      const currentGroupes = r.getStringSlice('groupes')
      if (currentGroupes && currentGroupes.length > 0) continue

      const mod = modMap[r.getString('module')]
      if (!mod) continue

      const modFil = mod.getString('filiere')
      const modAn = mod.getInt('annee')
      const modOpt = mod.getString('option')

      const compatibles = []
      for (const g of allGroupes) {
        if (!g) continue
        const gFil = g.getString('filiere')
        const gAn = g.getInt('annee')
        const gOpt = g.getString('option')
        if (modFil && gFil !== modFil) continue
        if (modAn > 0 && gAn !== modAn) continue
        if (modOpt && gOpt !== modOpt) continue
        if (modAn === 1 && gOpt) continue
        compatibles.push(g.id)
      }

      // Inclure aussi les éventuels groupes des séances historiques de ce prof + module si compatibles
      const histSeances = app.findRecordsByFilter(
        'seances',
        'enseignant = {:eid} && module = {:mid}',
        '',
        200,
        0,
        { eid: r.getString('enseignant'), mid: mod.id },
      )
      for (const s of histSeances) {
        const gid = s.getString('groupe')
        if (gid && compatibles.indexOf(gid) === -1) {
          // Ne l'ajouter que s'il n'y a pas de conflit d'option explicite
          let gRec = null
          try {
            gRec = app.findRecordById('groupes', gid)
          } catch {
            gRec = null
          }
          if (
            gRec &&
            (!modFil || gRec.getString('filiere') === modFil) &&
            (modAn <= 0 || gRec.getInt('annee') === modAn) &&
            (!modOpt || gRec.getString('option') === modOpt) &&
            !(modAn === 1 && gRec.getString('option'))
          ) {
            compatibles.push(gid)
          }
        }
      }

      if (compatibles.length > 0) {
        r.set('groupes', compatibles)
        app.save(r)
      }
    }
  },
  (app) => {
    const seancesCol = app.findCollectionByNameOrId('seances')
    if (!seancesCol.fields.getByName('graceMin')) {
      seancesCol.fields.add(
        new NumberField({ name: 'graceMin', min: 0, max: 120, onlyInt: true }),
      )
    }
    seancesCol.listRule =
      "@request.auth.id != '' && @request.auth.actif = true && (@request.auth.role = 'administrateur' || (@request.auth.role = 'enseignant' && (enseignant = @request.auth.id || (@collection.enseignants_modules.enseignant ?= @request.auth.id && @collection.enseignants_modules.module ?= module))) || (@request.auth.role = 'etudiant' && groupe = @request.auth.groupeId))"
    seancesCol.viewRule = seancesCol.listRule
    app.save(seancesCol)

    const ensModCol = app.findCollectionByNameOrId('enseignants_modules')
    ensModCol.fields.removeByName('groupes')
    ensModCol.listRule = "@request.auth.id != '' && @request.auth.actif = true"
    ensModCol.viewRule = "@request.auth.id != '' && @request.auth.actif = true"
    app.save(ensModCol)

    const groupesCol = app.findCollectionByNameOrId('groupes')
    groupesCol.fields.removeByName('option')
    groupesCol.listRule = "@request.auth.id != '' && @request.auth.actif = true"
    groupesCol.viewRule = "@request.auth.id != '' && @request.auth.actif = true"
    app.save(groupesCol)

    const modulesCol = app.findCollectionByNameOrId('modules')
    modulesCol.fields.removeByName('option')
    modulesCol.listRule = "@request.auth.id != '' && @request.auth.actif = true"
    modulesCol.viewRule = "@request.auth.id != '' && @request.auth.actif = true"
    app.save(modulesCol)
  },
)
