/// <reference path="../pb_data/types.d.ts" />
// Verrouillage temporaire d'appareil par séance (cookie HttpOnly + identifiant client)
// et autorisations exceptionnelles ponctuelles par l'enseignant propriétaire.
// Adapte uniquement les collections existantes `presences` et `seances`.
migrate(
  (app) => {
    const presences = app.findCollectionByNameOrId('presences')
    let presMod = false
    if (!presences.fields.getByName('deviceCookieHash')) {
      presences.fields.add(new TextField({ name: 'deviceCookieHash', max: 128, hidden: true }))
      presMod = true
    }
    const idxCookie = 'idx_presences_seance_cookie'
    if (!(presences.indexes || []).some((idx) => String(idx).includes(idxCookie))) {
      presences.indexes.push(
        "CREATE INDEX idx_presences_seance_cookie ON presences (seance, deviceCookieHash) WHERE deviceCookieHash != ''",
      )
      presMod = true
    }
    if (presMod) app.save(presences)

    const seances = app.findCollectionByNameOrId('seances')
    if (!seances.fields.getByName('autorisationsAppareil')) {
      seances.fields.add(
        new JSONField({ name: 'autorisationsAppareil', maxSize: 100000, hidden: true }),
      )
      app.save(seances)
    }
  },
  (app) => {
    const seances = app.findCollectionByNameOrId('seances')
    seances.fields.removeByName('autorisationsAppareil')
    app.save(seances)

    const presences = app.findCollectionByNameOrId('presences')
    presences.indexes = (presences.indexes || []).filter(
      (idx) => !String(idx).includes('idx_presences_seance_cookie'),
    )
    presences.fields.removeByName('deviceCookieHash')
    app.save(presences)
  },
)
