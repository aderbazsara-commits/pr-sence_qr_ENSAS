/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    // 1. Groupes
    const groupes = new Collection({
      id: 'pbc_groupes_0001',
      name: 'groupes',
      type: 'base',
      listRule: "@request.auth.id != '' && @request.auth.actif = true",
      viewRule: "@request.auth.id != '' && @request.auth.actif = true",
      createRule:
        "@request.auth.id != '' && @request.auth.actif = true && @request.auth.role = 'administrateur'",
      updateRule:
        "@request.auth.id != '' && @request.auth.actif = true && @request.auth.role = 'administrateur'",
      deleteRule:
        "@request.auth.id != '' && @request.auth.actif = true && @request.auth.role = 'administrateur'",
      fields: [
        { name: 'nom', type: 'text', required: true, min: 2, max: 60 },
        { name: 'niveau', type: 'text', required: false, max: 60 },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE UNIQUE INDEX idx_groupes_nom ON groupes (nom)'],
    })
    app.save(groupes)

    // 2. Modules
    const modules = new Collection({
      id: 'pbc_modules_0001',
      name: 'modules',
      type: 'base',
      listRule: "@request.auth.id != '' && @request.auth.actif = true",
      viewRule: "@request.auth.id != '' && @request.auth.actif = true",
      createRule:
        "@request.auth.id != '' && @request.auth.actif = true && @request.auth.role = 'administrateur'",
      updateRule:
        "@request.auth.id != '' && @request.auth.actif = true && @request.auth.role = 'administrateur'",
      deleteRule:
        "@request.auth.id != '' && @request.auth.actif = true && @request.auth.role = 'administrateur'",
      fields: [
        { name: 'code', type: 'text', required: true, min: 2, max: 30 },
        { name: 'intitule', type: 'text', required: true, min: 2, max: 160 },
        { name: 'semestre', type: 'text', required: false, max: 30 },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE UNIQUE INDEX idx_modules_code ON modules (code)'],
    })
    app.save(modules)

    // 3. Mise à jour de la collection auth `users`
    const users = app.findCollectionByNameOrId('_pb_users_auth_')
    users.authRule = 'actif = true'
    users.listRule =
      "@request.auth.id != '' && @request.auth.actif = true && (@request.auth.role = 'administrateur' || id = @request.auth.id)"
    users.viewRule =
      "@request.auth.id != '' && @request.auth.actif = true && (@request.auth.role = 'administrateur' || id = @request.auth.id)"
    users.createRule =
      "@request.auth.id != '' && @request.auth.actif = true && @request.auth.role = 'administrateur'"
    users.updateRule =
      "@request.auth.id != '' && @request.auth.actif = true && (@request.auth.role = 'administrateur' || id = @request.auth.id)"
    users.deleteRule =
      "@request.auth.id != '' && @request.auth.actif = true && @request.auth.role = 'administrateur'"

    const pwdField = users.fields.getByName('password')
    if (pwdField) {
      pwdField.min = 10
    }

    users.fields.add(new TextField({ name: 'nom', required: true, min: 2, max: 120 }))
    users.fields.add(
      new RelationField({
        name: 'groupeId',
        collectionId: groupes.id,
        maxSelect: 1,
        required: false,
      }),
    )
    users.fields.add(
      new SelectField({
        name: 'role',
        values: ['etudiant', 'enseignant', 'administrateur'],
        maxSelect: 1,
        required: true,
      }),
    )
    users.fields.add(new BoolField({ name: 'actif' }))
    users.fields.add(new BoolField({ name: 'mustChangePassword' }))
    app.save(users)

    // 4. Rattachements enseignants <-> modules
    const enseignantsModules = new Collection({
      id: 'pbc_ens_mod_0001',
      name: 'enseignants_modules',
      type: 'base',
      listRule: "@request.auth.id != '' && @request.auth.actif = true",
      viewRule: "@request.auth.id != '' && @request.auth.actif = true",
      createRule:
        "@request.auth.id != '' && @request.auth.actif = true && @request.auth.role = 'administrateur'",
      updateRule:
        "@request.auth.id != '' && @request.auth.actif = true && @request.auth.role = 'administrateur'",
      deleteRule:
        "@request.auth.id != '' && @request.auth.actif = true && @request.auth.role = 'administrateur'",
      fields: [
        {
          name: 'enseignant',
          type: 'relation',
          collectionId: users.id,
          maxSelect: 1,
          required: true,
          cascadeDelete: true,
        },
        {
          name: 'module',
          type: 'relation',
          collectionId: modules.id,
          maxSelect: 1,
          required: true,
          cascadeDelete: true,
        },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_ens_mod_unique ON enseignants_modules (enseignant, module)',
      ],
    })
    app.save(enseignantsModules)

    // 5. Séances
    const seances = new Collection({
      id: 'pbc_seances_0001',
      name: 'seances',
      type: 'base',
      listRule:
        "@request.auth.id != '' && @request.auth.actif = true && (@request.auth.role = 'administrateur' || (@request.auth.role = 'enseignant' && (enseignant = @request.auth.id || (@collection.enseignants_modules.enseignant ?= @request.auth.id && @collection.enseignants_modules.module ?= module))) || (@request.auth.role = 'etudiant' && groupe = @request.auth.groupeId))",
      viewRule:
        "@request.auth.id != '' && @request.auth.actif = true && (@request.auth.role = 'administrateur' || (@request.auth.role = 'enseignant' && (enseignant = @request.auth.id || (@collection.enseignants_modules.enseignant ?= @request.auth.id && @collection.enseignants_modules.module ?= module))) || (@request.auth.role = 'etudiant' && groupe = @request.auth.groupeId))",
      createRule:
        "@request.auth.id != '' && @request.auth.actif = true && (@request.auth.role = 'administrateur' || (@request.auth.role = 'enseignant' && enseignant = @request.auth.id && @collection.enseignants_modules.enseignant ?= @request.auth.id && @collection.enseignants_modules.module ?= module))",
      updateRule:
        "@request.auth.id != '' && @request.auth.actif = true && (@request.auth.role = 'administrateur' || (@request.auth.role = 'enseignant' && enseignant = @request.auth.id))",
      deleteRule:
        "@request.auth.id != '' && @request.auth.actif = true && @request.auth.role = 'administrateur'",
      fields: [
        {
          name: 'module',
          type: 'relation',
          collectionId: modules.id,
          maxSelect: 1,
          required: true,
        },
        {
          name: 'groupe',
          type: 'relation',
          collectionId: groupes.id,
          maxSelect: 1,
          required: true,
        },
        {
          name: 'enseignant',
          type: 'relation',
          collectionId: users.id,
          maxSelect: 1,
          required: true,
        },
        { name: 'debut', type: 'date', required: true },
        { name: 'fin', type: 'date', required: true },
        { name: 'seuilRetardMin', type: 'number', min: 0, max: 180, onlyInt: true },
        { name: 'graceMin', type: 'number', min: 0, max: 120, onlyInt: true },
        { name: 'ouvert', type: 'bool' },
        {
          name: 'statut',
          type: 'select',
          values: ['planifiee', 'ouverte', 'close'],
          maxSelect: 1,
          required: true,
        },
        { name: 'jeton', type: 'text', hidden: true, max: 120 },
        { name: 'jetonExpire', type: 'date', hidden: true },
        { name: 'codeCourt', type: 'text', hidden: true, max: 20 },
        { name: 'origineSeanceId', type: 'text', max: 30 },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        "CREATE UNIQUE INDEX idx_seances_code_court ON seances (codeCourt) WHERE codeCourt != ''",
      ],
    })
    app.save(seances)

    // 6. Présences (createRule = null : uniquement via route serveur sécurisée)
    const presences = new Collection({
      id: 'pbc_presences_0001',
      name: 'presences',
      type: 'base',
      listRule:
        "@request.auth.id != '' && @request.auth.actif = true && (@request.auth.role = 'administrateur' || etudiant = @request.auth.id || (@request.auth.role = 'enseignant' && seance.enseignant = @request.auth.id))",
      viewRule:
        "@request.auth.id != '' && @request.auth.actif = true && (@request.auth.role = 'administrateur' || etudiant = @request.auth.id || (@request.auth.role = 'enseignant' && seance.enseignant = @request.auth.id))",
      createRule: null,
      updateRule:
        "@request.auth.id != '' && @request.auth.actif = true && (@request.auth.role = 'administrateur' || (@request.auth.role = 'enseignant' && seance.enseignant = @request.auth.id))",
      deleteRule:
        "@request.auth.id != '' && @request.auth.actif = true && (@request.auth.role = 'administrateur' || (@request.auth.role = 'enseignant' && seance.enseignant = @request.auth.id))",
      fields: [
        {
          name: 'seance',
          type: 'relation',
          collectionId: seances.id,
          maxSelect: 1,
          required: true,
          cascadeDelete: true,
        },
        {
          name: 'etudiant',
          type: 'relation',
          collectionId: users.id,
          maxSelect: 1,
          required: true,
          cascadeDelete: true,
        },
        { name: 'arrivee', type: 'date', required: true },
        {
          name: 'statut',
          type: 'select',
          values: ['present', 'retard'],
          maxSelect: 1,
          required: true,
        },
        {
          name: 'saisie',
          type: 'select',
          values: ['qr', 'code_court', 'manuel'],
          maxSelect: 1,
          required: true,
        },
        {
          name: 'auteurCreation',
          type: 'relation',
          collectionId: users.id,
          maxSelect: 1,
          required: true,
        },
        { name: 'ipClient', type: 'text', hidden: true, max: 100 },
        { name: 'userAgent', type: 'text', hidden: true, max: 300 },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE UNIQUE INDEX idx_presences_seance_etudiant ON presences (seance, etudiant)'],
    })
    app.save(presences)

    // 7. Justifications d'absence
    const justifications = new Collection({
      id: 'pbc_justif_0001',
      name: 'justifications',
      type: 'base',
      listRule:
        "@request.auth.id != '' && @request.auth.actif = true && (@request.auth.role = 'administrateur' || etudiant = @request.auth.id || (@request.auth.role = 'enseignant' && seance.enseignant = @request.auth.id))",
      viewRule:
        "@request.auth.id != '' && @request.auth.actif = true && (@request.auth.role = 'administrateur' || etudiant = @request.auth.id || (@request.auth.role = 'enseignant' && seance.enseignant = @request.auth.id))",
      createRule:
        "@request.auth.id != '' && @request.auth.actif = true && @request.auth.role = 'etudiant' && etudiant = @request.auth.id && seance.groupe = @request.auth.groupeId",
      updateRule:
        "@request.auth.id != '' && @request.auth.actif = true && (@request.auth.role = 'administrateur' || (@request.auth.role = 'enseignant' && seance.enseignant = @request.auth.id))",
      deleteRule:
        "@request.auth.id != '' && @request.auth.actif = true && @request.auth.role = 'administrateur'",
      fields: [
        {
          name: 'seance',
          type: 'relation',
          collectionId: seances.id,
          maxSelect: 1,
          required: true,
          cascadeDelete: true,
        },
        {
          name: 'etudiant',
          type: 'relation',
          collectionId: users.id,
          maxSelect: 1,
          required: true,
          cascadeDelete: true,
        },
        { name: 'texte', type: 'text', required: true, min: 5, max: 2000 },
        {
          name: 'statut',
          type: 'select',
          values: ['en_attente', 'acceptee', 'refusee'],
          maxSelect: 1,
          required: true,
        },
        { name: 'commentaire', type: 'text', max: 1000 },
        {
          name: 'decideePar',
          type: 'relation',
          collectionId: users.id,
          maxSelect: 1,
          required: false,
        },
        { name: 'decideeLe', type: 'date', required: false },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_justifications_seance_etudiant ON justifications (seance, etudiant)',
      ],
    })
    app.save(justifications)

    // 8. Journal d'audit append-only
    const auditLogs = new Collection({
      id: 'pbc_audit_0001',
      name: 'audit_logs',
      type: 'base',
      listRule:
        "@request.auth.id != '' && @request.auth.actif = true && @request.auth.role = 'administrateur'",
      viewRule:
        "@request.auth.id != '' && @request.auth.actif = true && @request.auth.role = 'administrateur'",
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: 'action', type: 'text', required: true, max: 80 },
        { name: 'collection', type: 'text', required: true, max: 60 },
        { name: 'enregistrementId', type: 'text', required: true, max: 60 },
        { name: 'avant', type: 'json', maxSize: 200000 },
        { name: 'apres', type: 'json', maxSize: 200000 },
        {
          name: 'auteur',
          type: 'relation',
          collectionId: users.id,
          maxSelect: 1,
          required: false,
        },
        { name: 'auteurLabel', type: 'text', max: 160 },
        { name: 'ip', type: 'text', max: 100 },
        { name: 'ts', type: 'date', required: true },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
      ],
      indexes: ['CREATE INDEX idx_audit_ts ON audit_logs (ts)'],
    })
    app.save(auditLogs)

    // 9. Notifications applicatives temps réel (SSE)
    const notifications = new Collection({
      id: 'pbc_notif_0001',
      name: 'notifications',
      type: 'base',
      listRule: "@request.auth.id != '' && @request.auth.actif = true && destinataire = @request.auth.id",
      viewRule: "@request.auth.id != '' && @request.auth.actif = true && destinataire = @request.auth.id",
      createRule: null,
      updateRule: "@request.auth.id != '' && @request.auth.actif = true && destinataire = @request.auth.id",
      deleteRule: "@request.auth.id != '' && @request.auth.actif = true && destinataire = @request.auth.id",
      fields: [
        {
          name: 'destinataire',
          type: 'relation',
          collectionId: users.id,
          maxSelect: 1,
          required: true,
          cascadeDelete: true,
        },
        { name: 'titre', type: 'text', required: true, max: 160 },
        { name: 'message', type: 'text', required: true, max: 500 },
        {
          name: 'type',
          type: 'select',
          values: [
            'seance_ouverte',
            'justification_nouvelle',
            'justification_decision',
            'anomalie_pointage',
          ],
          maxSelect: 1,
          required: true,
        },
        { name: 'lien', type: 'text', max: 200 },
        { name: 'lu', type: 'bool' },
        { name: 'creeLe', type: 'date', required: true },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
      ],
      indexes: ['CREATE INDEX idx_notif_dest ON notifications (destinataire, lu)'],
    })
    app.save(notifications)
  },
  (app) => {
    for (const name of [
      'notifications',
      'audit_logs',
      'justifications',
      'presences',
      'seances',
      'enseignants_modules',
      'modules',
      'groupes',
    ]) {
      try {
        const col = app.findCollectionByNameOrId(name)
        app.delete(col)
      } catch {
        // Ignorer si déjà supprimée
      }
    }
  },
)
