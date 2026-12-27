import { AUCUNE, SANS_FILIERE } from './utilisateurs.js'

export const PAR_PAGE_MODULES = 25

export const FILIERE_GIIA = 'Génie Informatique et Intelligence Artificielle'
export const OPTIONS_GIIA = [
  { code: 'GI', nom: 'Génie Informatique' },
  { code: 'IDIA', nom: 'Ingénierie des Données et Intelligence Artificielle' },
]

export function libelleOption(code) {
  const c = String(code || '').trim()
  if (!c) return ''
  const found = OPTIONS_GIIA.find((o) => o.code === c)
  return found ? `${found.code}: ${found.nom}` : c
}

/**
 * Retourne les codes d'options disponibles pour une (filière, année).
 * En 1re année, aucune option n'existe (ex. GIIA).
 */
export function optionsDisponiblesPour(filiere, annee, groupes = [], modules = []) {
  const an = Number(annee) || 0
  if (an === 1) return []
  const set = new Set()
  if (String(filiere || '').trim() === FILIERE_GIIA && (an === 2 || an === 3 || an === 0)) {
    set.add('GI')
    set.add('IDIA')
  }
  for (const g of groupes) {
    if (filiere && String(g?.filiere || '').trim() !== filiere) continue
    if (an > 0 && Number(g?.annee) !== an) continue
    const o = String(g?.option || '').trim()
    if (o) set.add(o)
  }
  for (const m of modules) {
    if (filiere && String(m?.filiere || '').trim() !== filiere) continue
    if (an > 0 && Number(m?.annee) !== an) continue
    const o = String(m?.option || '').trim()
    if (o) set.add(o)
  }
  return [...set].sort((a, b) => a.localeCompare(b, 'fr'))
}

export function extraireOptions(groupes = [], modules = []) {
  const set = new Set()
  for (const g of groupes) {
    const o = String(g?.option || '').trim()
    if (o) set.add(o)
  }
  for (const m of modules) {
    const o = String(m?.option || '').trim()
    if (o) set.add(o)
  }
  return [...set].sort((a, b) => a.localeCompare(b, 'fr'))
}

/**
 * Vérifie si un module et un groupe sont compatibles selon filière, année et option.
 */
export function sontModuleEtGroupeCompatibles(mod, grp) {
  if (!mod || !grp) return false
  const modFil = String(mod.filiere || '').trim()
  const grpFil = String(grp.filiere || '').trim()
  if (modFil && grpFil !== modFil) return false
  if (grpFil && modFil && grpFil !== modFil) return false

  const modAn = Number(mod.annee) || 0
  const grpAn = Number(grp.annee) || 0
  if (modAn > 0 && grpAn !== modAn) return false

  const modOpt = String(mod.option || '').trim()
  const grpOpt = String(grp.option || '').trim()
  if (modOpt && grpOpt !== modOpt) return false
  if (modAn === 1 && grpOpt) return false

  return true
}

/**
 * Retourne les groupes compatibles avec un module donné.
 */
export function groupesCompatiblesAvecModule(mod, groupes = []) {
  if (!mod) return []
  return groupes
    .filter((g) => sontModuleEtGroupeCompatibles(mod, g))
    .sort((a, b) => String(a.nom || '').localeCompare(String(b.nom || ''), 'fr'))
}

/**
 * Retourne les groupes compatibles avec le module ET affectés à l'enseignant.
 */
export function groupesPourEnseignantEtModule(mod, groupes = [], rattachement = null, estAdmin = false) {
  if (!mod) return []
  const compatibles = groupesCompatiblesAvecModule(mod, groupes)
  if (estAdmin) return compatibles
  if (!rattachement) return []
  const affectes = new Set(Array.isArray(rattachement.groupes) ? rattachement.groupes : [])
  return compatibles.filter((g) => affectes.has(g.id))
}

/**
 * Normalise une chaîne pour les comparaisons et recherches insensibles
 * à la casse et aux accents.
 */
export function normaliserTexte(val) {
  return String(val ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

/**
 * Extrait la liste triée et dédupliquée des filières présentes sur les groupes et modules.
 */
export function extraireFilieres(groupes = [], modules = []) {
  const set = new Set()
  for (const g of groupes) {
    const f = String(g?.filiere || '').trim()
    if (f) set.add(f)
  }
  for (const m of modules) {
    const f = String(m?.filiere || '').trim()
    if (f) set.add(f)
  }
  return [...set].sort((a, b) => a.localeCompare(b, 'fr'))
}

/**
 * Calcule le nombre de groupes et de modules associés à chaque filière.
 */
export function statsFilieres(groupes = [], modules = []) {
  const map = new Map()
  const ensure = (nom) => {
    if (!map.has(nom)) map.set(nom, { nom, nbGroupes: 0, nbModules: 0 })
    return map.get(nom)
  }
  for (const g of groupes) {
    const f = String(g?.filiere || '').trim()
    if (f) ensure(f).nbGroupes += 1
  }
  for (const m of modules) {
    const f = String(m?.filiere || '').trim()
    if (f) ensure(f).nbModules += 1
  }
  return [...map.values()].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
}

/**
 * Vérifie si un nom de filière existe déjà (insensible à la casse et aux accents).
 * Retourne le nom existant en conflit, ou null.
 */
export function filiereExisteDeja(nom, filieresExistantes = [], ignorerNom = '') {
  const cible = normaliserTexte(nom)
  if (!cible) return null
  const ignore = normaliserTexte(ignorerNom)
  for (const existante of filieresExistantes) {
    const norm = normaliserTexte(existante)
    if (norm === cible && norm !== ignore) {
      return existante
    }
  }
  return null
}

/**
 * Extrait la liste triée des semestres distincts des modules.
 */
export function extraireSemestres(modules = []) {
  const set = new Set()
  for (const m of modules) {
    const s = String(m?.semestre || '').trim()
    if (s) set.add(s)
  }
  return [...set].sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }))
}

/**
 * Extrait la liste triée des années d'étude distinctes.
 */
export function extraireAnnees(groupes = [], modules = []) {
  const set = new Set()
  for (const g of groupes) if (g?.annee) set.add(Number(g.annee))
  for (const m of modules) if (m?.annee) set.add(Number(m.annee))
  return [...set].filter((n) => Number.isFinite(n) && n > 0).sort((a, b) => a - b)
}

function correspondFiliere(valeur, filtreFiliere) {
  if (!filtreFiliere) return true
  return (String(valeur || '').trim() || SANS_FILIERE) === filtreFiliere
}

function correspondAnnee(valeur, filtreAnnee) {
  if (!filtreAnnee) return true
  return String(valeur ?? '') === String(filtreAnnee)
}

function correspondOption(valeur, filtreOption) {
  if (!filtreOption) return true
  const opt = String(valeur || '').trim()
  if (filtreOption === AUCUNE) return opt === ''
  return opt === filtreOption
}

/**
 * Filtre les groupes par nom/filière/option, filière, année et option.
 */
export function filtrerGroupes(
  groupes = [],
  { recherche = '', filiere = '', annee = '', option = '' } = {},
) {
  const q = normaliserTexte(recherche)
  return groupes.filter((g) => {
    if (q) {
      const texte = normaliserTexte(`${g.nom || ''} ${g.filiere || ''} ${g.option || ''}`)
      if (!texte.includes(q)) return false
    }
    if (!correspondFiliere(g.filiere, filiere)) return false
    if (!correspondAnnee(g.annee, annee)) return false
    if (!correspondOption(g.option, option)) return false
    return true
  })
}

/**
 * Filtre les modules par recherche (code ou intitulé), filière, année, option et semestre.
 */
export function filtrerModules(
  modules = [],
  { recherche = '', filiere = '', annee = '', option = '', semestre = '' } = {},
) {
  const q = normaliserTexte(recherche)
  return modules.filter((m) => {
    if (q) {
      const texte = normaliserTexte(`${m.code || ''} ${m.intitule || ''} ${m.option || ''}`)
      if (!texte.includes(q)) return false
    }
    if (!correspondFiliere(m.filiere, filiere)) return false
    if (!correspondAnnee(m.annee, annee)) return false
    if (!correspondOption(m.option, option)) return false
    if (semestre && String(m.semestre || '').trim() !== semestre) return false
    return true
  })
}

/**
 * Pagine un tableau en bornant la page courante et en fournissant les bornes d'affichage.
 */
export function paginer(items = [], page = 1, parPage = PAR_PAGE_MODULES) {
  const taille = Math.max(1, Number(parPage) || PAR_PAGE_MODULES)
  const total = items.length
  const totalPages = Math.max(1, Math.ceil(total / taille))
  const pageValide = Math.min(Math.max(1, Number(page) || 1), totalPages)
  const start = (pageValide - 1) * taille
  const slice = items.slice(start, start + taille)
  return {
    items: slice,
    total,
    page: pageValide,
    totalPages,
    debut: total === 0 ? 0 : start + 1,
    fin: start + slice.length,
  }
}

/**
 * Construit la vue centrée module des rattachements enseignant <-> module <-> groupes.
 */
export function construireModulesAvecRattachements(
  modules = [],
  rattachements = [],
  enseignants = [],
  groupes = [],
) {
  const ensParId = new Map(enseignants.map((e) => [e.id, e]))
  const grpParId = new Map(groupes.map((g) => [g.id, g]))
  const rattsParModule = new Map()
  for (const r of rattachements) {
    if (!rattsParModule.has(r.module)) rattsParModule.set(r.module, [])
    const ens = ensParId.get(r.enseignant)
    const gIds = Array.isArray(r.groupes) ? r.groupes : []
    const gNoms = gIds
      .map((gid) => grpParId.get(gid)?.nom)
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, 'fr'))
    rattsParModule.get(r.module).push({
      id: r.id,
      enseignantId: r.enseignant,
      enseignantNom: ens?.nom || r.enseignant,
      enseignantEmail: ens?.email || '',
      groupesIds: gIds,
      groupesNoms: gNoms,
    })
  }

  return modules.map((m) => {
    const affectations = (rattsParModule.get(m.id) || []).sort((a, b) =>
      a.enseignantNom.localeCompare(b.enseignantNom, 'fr'),
    )
    return {
      ...m,
      filiereAffichee: String(m.filiere || '').trim() || SANS_FILIERE,
      groupesCompatibles: groupesCompatiblesAvecModule(m, groupes),
      rattachements: affectations,
      enseignantIds: affectations.map((a) => a.enseignantId),
      enseignantPrincipalId: affectations[0]?.enseignantId || '',
      statut: affectations.length > 0 ? 'affecte' : 'sans_enseignant',
    }
  })
}

/**
 * Filtre la vue centrée module des rattachements.
 */
export function filtrerModulesRattachements(
  liste = [],
  { recherche = '', filiere = '', annee = '', option = '', enseignant = '', statut = '' } = {},
) {
  const q = normaliserTexte(recherche)
  return liste.filter((m) => {
    if (q) {
      const texte = normaliserTexte(`${m.code || ''} ${m.intitule || ''}`)
      if (!texte.includes(q)) return false
    }
    if (!correspondFiliere(m.filiere, filiere)) return false
    if (!correspondAnnee(m.annee, annee)) return false
    if (!correspondOption(m.option, option)) return false
    if (enseignant && !m.enseignantIds.includes(enseignant)) return false
    if (statut && m.statut !== statut) return false
    return true
  })
}

/**
 * Vérifie si un couple (enseignant, module) existe déjà dans les rattachements.
 */
export function rattachementExiste(rattachements = [], enseignantId, moduleId) {
  if (!enseignantId || !moduleId) return false
  return rattachements.some((r) => r.enseignant === enseignantId && r.module === moduleId)
}

/**
 * Formate une erreur PocketBase sans masquer les erreurs réelles, tout en rendant
 * explicites les refus liés aux dépendances lors de la suppression.
 */
export function formaterErreurPB(err, contexte = '') {
  if (!err) return 'Une erreur inconnue est survenue.'
  const msgBrut = String(err.message || err.response?.message || '').trim()
  const data = err.response?.data || err.data?.data || {}

  const detailsChamps = []
  if (data && typeof data === 'object') {
    for (const [champ, info] of Object.entries(data)) {
      const detail = info?.message || (typeof info === 'string' ? info : '')
      if (detail) detailsChamps.push(`${champ} : ${detail}`)
    }
  }

  const estRelationRequise =
    /required relation reference|foreign key constraint|seances|séances|étudiants/i.test(msgBrut)

  if (contexte === 'delete_module' && estRelationRequise) {
    if (msgBrut.includes('séances existantes')) return msgBrut
    return `Ce module ne peut pas être supprimé car il est associé à des séances existantes. Veuillez d’abord traiter les séances associées. (${msgBrut})`
  }

  if (contexte === 'delete_groupe' && estRelationRequise) {
    if (msgBrut.includes('étudiants ou des séances')) return msgBrut
    return `Ce groupe ne peut pas être supprimé car des étudiants ou des séances y sont encore associés. (${msgBrut})`
  }

  if (detailsChamps.length > 0 && msgBrut) {
    return `${msgBrut} (${detailsChamps.join(' ; ')})`
  }
  if (detailsChamps.length > 0) {
    return detailsChamps.join(' ; ')
  }
  return msgBrut || 'Erreur lors de la communication avec PocketBase.'
}
