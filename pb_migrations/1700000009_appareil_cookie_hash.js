/// <reference path="../pb_data/types.d.ts" />
// Association permanente du cookie HttpOnly `pqr_dev` à l'appareil de confiance étudiant
// (empêche le contournement par suppression du localStorage entre deux séances).
// Champ strictement `hidden: true` pour ne jamais être exposé en API/SSE.
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users')
    let modifie = false

    if (!users.fields.getByName('appareilCookieHash')) {
      users.fields.add(new TextField({ name: 'appareilCookieHash', max: 128, hidden: true }))
      modifie = true
    }

    const idxDev = 'idx_users_appareil_id'
    if (!(users.indexes || []).some((idx) => String(idx).includes(idxDev))) {
      users.indexes.push(
        "CREATE INDEX idx_users_appareil_id ON users (appareilId) WHERE appareilId != ''",
      )
      modifie = true
    }

    const idxCookie = 'idx_users_appareil_cookie'
    if (!(users.indexes || []).some((idx) => String(idx).includes(idxCookie))) {
      users.indexes.push(
        "CREATE INDEX idx_users_appareil_cookie ON users (appareilCookieHash) WHERE appareilCookieHash != ''",
      )
      modifie = true
    }

    if (modifie) {
      app.save(users)
    }
  },
  (app) => {
    const users = app.findCollectionByNameOrId('users')
    users.indexes = (users.indexes || []).filter(
      (idx) =>
        !String(idx).includes('idx_users_appareil_id') &&
        !String(idx).includes('idx_users_appareil_cookie'),
    )
    users.fields.removeByName('appareilCookieHash')
    app.save(users)
  },
)
