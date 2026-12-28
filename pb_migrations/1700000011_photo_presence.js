/// <reference path="../pb_data/types.d.ts" />
// Photo prise au pointage. "protected: true" : lisible seulement avec un jeton de fichier,
// par ceux qui peuvent voir la présence (l'étudiant, l'enseignant de la séance, l'administrateur).
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('presences')
    col.fields.add(
      new FileField({
        name: 'photo',
        maxSelect: 1,
        maxSize: 2 * 1024 * 1024,
        mimeTypes: ['image/jpeg', 'image/png'],
        protected: true,
      }),
    )
    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('presences')
    col.fields.removeByName('photo')
    app.save(col)
  },
)