import { describe, it, expect } from 'vitest'
import {
  FILIERE_GIIA,
  PAR_PAGE_MODULES,
  construireModulesAvecRattachements,
  extraireAnnees,
  extraireFilieres,
  extraireSemestres,
  filiereExisteDeja,
  filtrerGroupes,
  filtrerModules,
  filtrerModulesRattachements,
  formaterErreurPB,
  groupesCompatiblesAvecModule,
  groupesPourEnseignantEtModule,
  optionsDisponiblesPour,
  paginer,
  rattachementExiste,
  sontModuleEtGroupeCompatibles,
  statsFilieres,
} from '../../src/logic/referentiel.js'
import { SANS_FILIERE } from '../../src/logic/utilisateurs.js'

const groupes = [
  { id: 'g1', nom: 'GIIA', filiere: FILIERE_GIIA, annee: 1, option: '' },
  { id: 'g2', nom: 'GI-2A', filiere: FILIERE_GIIA, annee: 2, option: 'GI' },
  { id: 'g3', nom: 'IDIA-2A', filiere: FILIERE_GIIA, annee: 2, option: 'IDIA' },
  { id: 'g4', nom: 'GTR-2A', filiere: 'Génie des Télécommunications et Réseaux', annee: 2, option: '' },
  { id: 'g5', nom: 'ANCIEN', filiere: '', annee: null, option: '' },
]

const modules = [
  { id: 'm1', code: 'GI1-S1-M1', intitule: 'Algorithmes et Structures', semestre: 'S1', filiere: FILIERE_GIIA, annee: 1, option: '' },
  { id: 'm2', code: 'GI2-S4-M8', intitule: 'Génie Logiciel', semestre: 'S4', filiere: FILIERE_GIIA, annee: 2, option: 'GI' },
  { id: 'm3', code: 'IDIA2-S4-M1', intitule: 'Systèmes Intelligents Flous', semestre: 'S4', filiere: FILIERE_GIIA, annee: 2, option: 'IDIA' },
  { id: 'm4', code: 'GI2-S3-M1', intitule: 'Développement Backend en JS', semestre: 'S3', filiere: FILIERE_GIIA, annee: 2, option: '' },
  { id: 'm5', code: 'GTR2-S3-M1', intitule: 'Électronique Numérique', semestre: 'S3', filiere: 'Génie des Télécommunications et Réseaux', annee: 2, option: '' },
  { id: 'm6', code: 'ORPH-01', intitule: 'Module Libre', semestre: '', filiere: '', annee: null, option: '' },
]

const enseignants = [
  { id: 'p1', nom: 'Kamal BARAKA', email: 'k.baraka@uca.ac.ma' },
  { id: 'p2', nom: 'Manal ZEJJAM', email: 'm.zejjam@uca.ac.ma' },
]

const rattachements = [
  { id: 'r1', enseignant: 'p1', module: 'm5', groupes: ['g4'] },
  { id: 'r2', enseignant: 'p2', module: 'm1', groupes: ['g1'] },
  { id: 'r3', enseignant: 'p2', module: 'm4', groupes: ['g2'] },
]

describe('Référentiel : filières, options, semestres, années', () => {
  it('extrait et déduplique les filières et calcule leurs statistiques', () => {
    expect(extraireFilieres(groupes, modules)).toEqual([
      'Génie des Télécommunications et Réseaux',
      FILIERE_GIIA,
    ])
    expect(statsFilieres(groupes, modules)).toEqual([
      { nom: 'Génie des Télécommunications et Réseaux', nbGroupes: 1, nbModules: 1 },
      { nom: FILIERE_GIIA, nbGroupes: 3, nbModules: 4 },
    ])
  })

  it('ne propose aucune option en 1re année et GI/IDIA en 2e/3e année de GIIA', () => {
    expect(optionsDisponiblesPour(FILIERE_GIIA, 1, groupes, modules)).toEqual([])
    expect(optionsDisponiblesPour(FILIERE_GIIA, 2, groupes, modules)).toEqual(['GI', 'IDIA'])
    expect(optionsDisponiblesPour(FILIERE_GIIA, 3, groupes, modules)).toEqual(['GI', 'IDIA'])
    expect(optionsDisponiblesPour('Génie des Télécommunications et Réseaux', 2, groupes, modules)).toEqual([])
  })

  it('vérifie la compatibilité module <-> groupe (GI incompatible avec IDIA, 1A -> GIIA seul)', () => {
    expect(sontModuleEtGroupeCompatibles(modules[0], groupes[0])).toBe(true) // GI1 -> GIIA
    expect(sontModuleEtGroupeCompatibles(modules[0], groupes[1])).toBe(false) // GI1 -> GI-2A
    expect(sontModuleEtGroupeCompatibles(modules[1], groupes[1])).toBe(true) // GI 2A -> GI-2A
    expect(sontModuleEtGroupeCompatibles(modules[1], groupes[2])).toBe(false) // GI 2A -> IDIA-2A
    expect(sontModuleEtGroupeCompatibles(modules[2], groupes[1])).toBe(false) // IDIA 2A -> GI-2A
    expect(sontModuleEtGroupeCompatibles(modules[2], groupes[2])).toBe(true) // IDIA 2A -> IDIA-2A
    expect(groupesCompatiblesAvecModule(modules[3], groupes).map((g) => g.nom)).toEqual(['GI-2A', 'IDIA-2A'])
  })

  it('filtre les groupes disponibles pour un enseignant et un module selon ses affectations réelles', () => {
    // p2 enseigne m4 (tronc commun 2A) uniquement à GI-2A (g2)
    expect(
      groupesPourEnseignantEtModule(modules[3], groupes, rattachements[2], false).map((g) => g.nom),
    ).toEqual(['GI-2A'])
    // Admin voit tous les groupes compatibles
    expect(
      groupesPourEnseignantEtModule(modules[3], groupes, null, true).map((g) => g.nom),
    ).toEqual(['GI-2A', 'IDIA-2A'])
  })

  it('détecte les doublons de filière sans tenir compte de la casse ni des accents', () => {
    const existantes = ['Génie Informatique', 'Réseaux']
    expect(filiereExisteDeja('genie informatique', existantes)).toBe('Génie Informatique')
    expect(filiereExisteDeja('  RESEAUX ', existantes)).toBe('Réseaux')
    expect(filiereExisteDeja('Génie Civil', existantes)).toBeNull()
    expect(filiereExisteDeja('Genie Informatique', existantes, 'Génie Informatique')).toBeNull()
  })

  it('extrait les semestres et années triés', () => {
    expect(extraireSemestres(modules)).toEqual(['S1', 'S3', 'S4'])
    expect(extraireAnnees(groupes, modules)).toEqual([1, 2])
  })
})

describe('Référentiel : recherche, filtres et pagination des modules', () => {
  it('recherche insensible à la casse et aux accents sur code et intitulé', () => {
    expect(filtrerModules(modules, { recherche: 'electronique' }).map((m) => m.id)).toEqual(['m5'])
    expect(filtrerModules(modules, { recherche: 'idia2-s4' }).map((m) => m.id)).toEqual(['m3'])
  })

  it('combine les filtres filière, année, option et semestre', () => {
    expect(
      filtrerModules(modules, {
        filiere: FILIERE_GIIA,
        annee: '2',
        option: 'IDIA',
        semestre: 'S4',
      }).map((m) => m.id),
    ).toEqual(['m3'])
    expect(filtrerModules(modules, { filiere: SANS_FILIERE }).map((m) => m.id)).toEqual(['m6'])
  })

  it('filtre les groupes par recherche, filière, année et option', () => {
    expect(filtrerGroupes(groupes, { recherche: 'idia' }).map((g) => g.id)).toEqual(['g3'])
    expect(filtrerGroupes(groupes, { filiere: SANS_FILIERE }).map((g) => g.id)).toEqual(['g5'])
    expect(filtrerGroupes(groupes, { annee: 1 }).map((g) => g.id)).toEqual(['g1'])
    expect(filtrerGroupes(groupes, { option: 'GI' }).map((g) => g.id)).toEqual(['g2'])
  })

  it('pagine par tranches de 25 et borne les pages hors limites', () => {
    const beaucoup = Array.from({ length: 115 }, (_, i) => ({ id: `m${i + 1}`, code: `C${i + 1}` }))
    const p1 = paginer(beaucoup, 1, PAR_PAGE_MODULES)
    expect(p1.total).toBe(115)
    expect(p1.totalPages).toBe(5)
    expect(p1.items).toHaveLength(25)
    expect(p1.debut).toBe(1)
    expect(p1.fin).toBe(25)

    const p5 = paginer(beaucoup, 99, PAR_PAGE_MODULES)
    expect(p5.page).toBe(5)
    expect(p5.items).toHaveLength(15)
    expect(p5.debut).toBe(101)
    expect(p5.fin).toBe(115)

    const vide = paginer([], 3, PAR_PAGE_MODULES)
    expect(vide.page).toBe(1)
    expect(vide.totalPages).toBe(1)
    expect(vide.debut).toBe(0)
    expect(vide.fin).toBe(0)
  })
})

describe('Référentiel : vue centrée module des rattachements', () => {
  const vue = construireModulesAvecRattachements(modules, rattachements, enseignants, groupes)

  it('associe chaque module à son enseignant, ses groupes affectés et son statut', () => {
    const m5 = vue.find((m) => m.id === 'm5')
    expect(m5.statut).toBe('affecte')
    expect(m5.enseignantPrincipalId).toBe('p1')
    expect(m5.rattachements[0].enseignantNom).toBe('Kamal BARAKA')
    expect(m5.rattachements[0].groupesNoms).toEqual(['GTR-2A'])

    const m3 = vue.find((m) => m.id === 'm3')
    expect(m3.statut).toBe('sans_enseignant')
    expect(m3.enseignantPrincipalId).toBe('')
  })

  it('répond aux questions métier : par module, par enseignant, et modules sans enseignant', () => {
    expect(filtrerModulesRattachements(vue, { recherche: 'electronique' })[0].rattachements[0].enseignantNom).toBe('Kamal BARAKA')
    expect(filtrerModulesRattachements(vue, { enseignant: 'p2' }).map((m) => m.code)).toEqual(['GI1-S1-M1', 'GI2-S3-M1'])
    expect(
      filtrerModulesRattachements(vue, {
        filiere: FILIERE_GIIA,
        annee: 2,
        option: 'IDIA',
        statut: 'sans_enseignant',
      }).map((m) => m.code),
    ).toEqual(['IDIA2-S4-M1'])
  })

  it('détecte les doublons de rattachement', () => {
    expect(rattachementExiste(rattachements, 'p1', 'm5')).toBe(true)
    expect(rattachementExiste(rattachements, 'p2', 'm5')).toBe(false)
  })
})

describe('Référentiel : formatage des erreurs PocketBase', () => {
  it('traduit les erreurs de relation lors de la suppression sans masquer les erreurs réelles', () => {
    const errRel = {
      message: 'Failed to delete record. Make sure that the record is not part of a required relation reference.',
    }
    expect(formaterErreurPB(errRel, 'delete_module')).toContain('associé à des séances existantes')
    expect(formaterErreurPB(errRel, 'delete_groupe')).toContain('des étudiants ou des séances')

    const errUnique = {
      message: 'Failed to create record.',
      response: { data: { code: { message: 'Value must be unique.' } } },
    }
    expect(formaterErreurPB(errUnique)).toBe('Failed to create record. (code : Value must be unique.)')
  })
})
