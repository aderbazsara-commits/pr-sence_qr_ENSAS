// Logique pure de la page « Utilisateurs » (testée dans tests/unit/utilisateurs.test.js).

export const SANS_FILIERE = 'Non classé'
export const AUCUNE = '__aucune__' // valeur du filtre « sans filière / sans option »

export function libelleAnnee(n) {
  if (!n) return '—'
  return n === 1 ? '1re année' : `${n}e année`
}

// Enseignants : leurs filières, modules et groupes se déduisent de leurs rattachements (enseignants_modules)
export function construireEnseignants(users, liens, modules, groupes = []) {
  const modParId = new Map(modules.map((m) => [m.id, m]))
  const grpParId = new Map(groupes.map((g) => [g.id, g]))
  return users
    .filter((u) => u.role === 'enseignant')
    .map((u) => {
      const liensEns = liens.filter((l) => l.enseignant === u.id)
      const mods = liensEns
        .map((l) => ({ lien: l, mod: modParId.get(l.module) }))
        .filter((x) => Boolean(x.mod))
      const filieres = [...new Set(mods.map((x) => x.mod.filiere).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b, 'fr'),
      )
      const detail = mods
        .map(({ lien, mod: m }) => {
          const gIds = Array.isArray(lien.groupes) ? lien.groupes : []
          const groupesAffectes = gIds
            .map((gid) => grpParId.get(gid))
            .filter(Boolean)
            .map((g) => g.nom)
            .sort((a, b) => a.localeCompare(b, 'fr'))
          return {
            id: m.id,
            code: m.code,
            intitule: m.intitule,
            semestre: m.semestre || '',
            filiere: m.filiere || SANS_FILIERE,
            annee: m.annee || null,
            option: m.option || '',
            groupes: groupesAffectes,
          }
        })
        .sort(
          (x, y) =>
            x.filiere.localeCompare(y.filiere, 'fr') ||
            (x.annee || 0) - (y.annee || 0) ||
            x.code.localeCompare(y.code),
        )
      return { ...u, filieres, modules: mods.map((x) => x.mod.code).sort(), detailModules: detail }
    })
}

// Regroupe le détail des modules d'un enseignant par filière (« Non classé » en dernier)
export function modulesParFiliere(detailModules) {
  const map = new Map()
  for (const m of detailModules) {
    if (!map.has(m.filiere)) map.set(m.filiere, [])
    map.get(m.filiere).push(m)
  }
  return [...map.entries()]
    .map(([filiere, modules]) => ({ filiere, modules }))
    .sort((a, b) => {
      if (a.filiere === SANS_FILIERE) return 1
      if (b.filiere === SANS_FILIERE) return -1
      return a.filiere.localeCompare(b.filiere, 'fr')
    })
}

// Étudiants : filière, année et option se déduisent de leur groupe
export function construireEtudiants(users, groupes) {
  const grpParId = new Map(groupes.map((g) => [g.id, g]))
  return users
    .filter((u) => u.role === 'etudiant')
    .map((u) => {
      const g = grpParId.get(u.groupeId)
      return {
        ...u,
        groupeNom: g ? g.nom : '—',
        filiere: g && g.filiere ? g.filiere : SANS_FILIERE,
        annee: g && g.annee ? g.annee : null,
        option: g && g.option ? g.option : '',
      }
    })
}

function correspondRecherche(u, recherche) {
  const r = (recherche || '').trim().toLowerCase()
  if (!r) return true
  return `${u.nom} ${u.email}`.toLowerCase().includes(r)
}

export function filtrerEnseignants(liste, { recherche = '', filiere = '' } = {}) {
  return liste.filter((u) => {
    if (!correspondRecherche(u, recherche)) return false
    if (!filiere) return true
    if (filiere === AUCUNE) return u.filieres.length === 0
    return u.filieres.includes(filiere)
  })
}

export function filtrerEtudiants(
  liste,
  { recherche = '', filiere = '', annee = '', option = '', groupeId = '' } = {},
) {
  return liste.filter((u) => {
    if (!correspondRecherche(u, recherche)) return false
    if (filiere && u.filiere !== filiere) return false
    if (annee && String(u.annee) !== String(annee)) return false
    if (option === AUCUNE && u.option) return false
    if (option && option !== AUCUNE && u.option !== option) return false
    if (groupeId && u.groupeId !== groupeId) return false
    return true
  })
}
