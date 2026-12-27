/// <reference path="../pb_data/types.d.ts" />
// Pièce justificative : un PDF (2 Mo max) joint à la justification.
// "protected: true" => le fichier n'est lisible qu'avec un jeton de fichier, et seulement par ceux qui ont le droit
// de VOIR la justification (viewRule : l'étudiant auteur, l'enseignant propriétaire de la séance, l'administrateur).
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('justifications')
    col.fields.add(
      new FileField({
        name: 'piece',
        maxSelect: 1,
        maxSize: 2 * 1024 * 1024,
        mimeTypes: ['application/pdf'],
        protected: true,
      }),
    )
    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('justifications')
    col.fields.removeByName('piece')
    app.save(col)
  },
)
