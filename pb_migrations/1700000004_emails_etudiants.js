/// <reference path="../pb_data/types.d.ts" />
// Conversion des comptes étudiants existants hors @uca.ac.ma vers @uca.ac.ma.
migrate(
  (app) => {
    const DOMAINE = '@uca.ac.ma'
    const users = app.findAllRecords('users')
    const pris = {}

    for (const u of users) {
      if (!u) continue
      const email = String(u.email() || '')
        .trim()
        .toLowerCase()
      if (email) pris[email] = true
    }

    for (const u of users) {
      if (!u) continue
      if (u.getString('role') !== 'etudiant') continue

      const email = String(u.email() || '')
        .trim()
        .toLowerCase()
      const at = email.indexOf('@')
      if (at > 0 && email.endsWith(DOMAINE) && at === email.length - DOMAINE.length) {
        continue
      }

      const local = at > 0 ? email.slice(0, at) : email
      let candidat = local + DOMAINE
      let n = 2
      while (pris[candidat]) {
        candidat = local + n + DOMAINE
        n += 1
      }
      pris[candidat] = true

      u.setEmail(candidat)
      app.save(u)
    }
  },
  () => {},
)
