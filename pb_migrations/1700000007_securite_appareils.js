/// <reference path="../pb_data/types.d.ts" />
// Sécurité anti-fraude et protection contre le partage de comptes :
// Adaptation des collections existantes `users` et `presences` (aucune nouvelle collection).
// Tous les champs sensibles sont `hidden: true` pour ne jamais être exposés en API/SSE.
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users')
    const champsUsers = [
      new TextField({ name: 'appareilId', max: 128, hidden: true }),
      new TextField({ name: 'appareilLabel', max: 200, hidden: true }),
      new DateField({ name: 'appareilLieLe', hidden: true }),
      new TextField({ name: 'sessionActiveId', max: 128, hidden: true }),
      new DateField({ name: 'sessionActiveLe', hidden: true }),
    ]
    let usersModifie = false
    for (const f of champsUsers) {
      if (!users.fields.getByName(f.name)) {
        users.fields.add(f)
        usersModifie = true
      }
    }
    if (usersModifie) {
      app.save(users)
    }

    const presences = app.findCollectionByNameOrId('presences')
    let presModifie = false
    if (!presences.fields.getByName('deviceHash')) {
      presences.fields.add(new TextField({ name: 'deviceHash', max: 128, hidden: true }))
      presModifie = true
    }
    const idxName = 'idx_presences_seance_device'
    const aIndex = (presences.indexes || []).some((idx) => String(idx).includes(idxName))
    if (!aIndex) {
      presences.indexes.push(
        "CREATE INDEX idx_presences_seance_device ON presences (seance, deviceHash) WHERE deviceHash != ''",
      )
      presModifie = true
    }
    if (presModifie) {
      app.save(presences)
    }
  },
  (app) => {
    const presences = app.findCollectionByNameOrId('presences')
    presences.indexes = (presences.indexes || []).filter(
      (idx) => !String(idx).includes('idx_presences_seance_device'),
    )
    presences.fields.removeByName('deviceHash')
    app.save(presences)

    const users = app.findCollectionByNameOrId('users')
    for (const nom of [
      'appareilId',
      'appareilLabel',
      'appareilLieLe',
      'sessionActiveId',
      'sessionActiveLe',
    ]) {
      users.fields.removeByName(nom)
    }
    app.save(users)
  },
)
