/// <reference path="../pb_data/types.d.ts" />
// Filière et année d'étude sur les groupes et les modules.
// Un enseignant peut intervenir dans plusieurs filières : elles se déduisent de ses modules (enseignants_modules).
migrate(
  (app) => {
    for (const nom of ['groupes', 'modules']) {
      const col = app.findCollectionByNameOrId(nom)
      col.fields.add(new TextField({ name: 'filiere', max: 120 }))
      col.fields.add(new NumberField({ name: 'annee', min: 1, max: 6, onlyInt: true }))
      app.save(col)
    }
  },
  (app) => {
    for (const nom of ['groupes', 'modules']) {
      const col = app.findCollectionByNameOrId(nom)
      col.fields.removeByName('filiere')
      col.fields.removeByName('annee')
      app.save(col)
    }
  },
)
