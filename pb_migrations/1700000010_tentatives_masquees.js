/// <reference path="../pb_data/types.d.ts" />
// Masquage non destructif des tentatives de pointage refusées dans l'interface enseignant.
// Les journaux de sécurité dans `audit_logs` restent strictement intacts et en ajout seul.
migrate(
  (app) => {
    const seances = app.findCollectionByNameOrId('seances')
    if (!seances.fields.getByName('tentativesMasquees')) {
      seances.fields.add(
        new JSONField({ name: 'tentativesMasquees', maxSize: 200000, hidden: true }),
      )
      app.save(seances)
    }
  },
  (app) => {
    const seances = app.findCollectionByNameOrId('seances')
    seances.fields.removeByName('tentativesMasquees')
    app.save(seances)
  },
)
