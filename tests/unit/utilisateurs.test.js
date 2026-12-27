import { describe, it, expect } from 'vitest'
import {
  AUCUNE,
  SANS_FILIERE,
  construireEnseignants,
  construireEtudiants,
  filtrerEnseignants,
  filtrerEtudiants,
  modulesParFiliere,
} from '../../src/logic/utilisateurs.js'

const modules = [
  { id: 'm1', code: 'GI1-ALGO', filiere: 'Génie Informatique et Intelligence Artificielle', annee: 1, option: '' },
  { id: 'm2', code: 'GTR1-RES', filiere: 'Réseaux', annee: 1, option: '' },
  { id: 'm3', code: 'GI2-JS', filiere: 'Génie Informatique et Intelligence Artificielle', annee: 2, option: '' },
]
const liens = [
  { enseignant: 'p1', module: 'm1', groupes: ['g1'] },
  { enseignant: 'p1', module: 'm2', groupes: [] },
  { enseignant: 'p1', module: 'm3', groupes: ['g2'] },
  { enseignant: 'p2', module: 'm3', groupes: ['g3'] },
]
const groupes = [
  { id: 'g1', nom: 'GIIA', filiere: 'Génie Informatique et Intelligence Artificielle', annee: 1, option: '' },
  { id: 'g2', nom: 'GI-2A', filiere: 'Génie Informatique et Intelligence Artificielle', annee: 2, option: 'GI' },
  { id: 'g3', nom: 'IDIA-2A', filiere: 'Génie Informatique et Intelligence Artificielle', annee: 2, option: 'IDIA' },
  { id: 'g4', nom: 'ANCIEN', filiere: '', annee: null, option: '' },
]
const users = [
  { id: 'p1', nom: 'Ahmed BENTAJER', email: 'a.bentajer@uca.ac.ma', role: 'enseignant' },
  { id: 'p2', nom: 'Hind SOUNNI', email: 'h.sounni@uca.ac.ma', role: 'enseignant' },
  { id: 'p3', nom: 'Sans Module', email: 'x@uca.ac.ma', role: 'enseignant' },
  { id: 'e1', nom: 'Salma ALAOUI', email: 's.alaoui@uca.ac.ma', role: 'etudiant', groupeId: 'g1' },
  { id: 'e2', nom: 'Omar TAZI', email: 'o.tazi@uca.ac.ma', role: 'etudiant', groupeId: 'g2' },
  { id: 'e3', nom: 'Nour BENNANI', email: 'n.bennani@uca.ac.ma', role: 'etudiant', groupeId: 'g3' },
  { id: 'e4', nom: 'Reda BERRADA', email: 'r.berrada@uca.ac.ma', role: 'etudiant', groupeId: 'g4' },
  { id: 'a1', nom: 'Chef', email: 'c@uca.ac.ma', role: 'administrateur' },
]

describe('page Utilisateurs : enseignants', () => {
  const ens = construireEnseignants(users, liens, modules)

  it('sépare les enseignants des étudiants et des administrateurs', () => {
    expect(ens.map((e) => e.id)).toEqual(['p1', 'p2', 'p3'])
  })

  it('un enseignant peut avoir plusieurs filières', () => {
    expect(ens[0].filieres).toEqual(['Génie Informatique et Intelligence Artificielle', 'Réseaux'])
    expect(ens[0].modules).toEqual(['GI1-ALGO', 'GI2-JS', 'GTR1-RES'])
  })

  it('filtre par filière : l’enseignant multi-filières apparaît dans chacune', () => {
    expect(
      filtrerEnseignants(ens, { filiere: 'Génie Informatique et Intelligence Artificielle' }).map((e) => e.id),
    ).toEqual(['p1', 'p2'])
    expect(filtrerEnseignants(ens, { filiere: 'Réseaux' }).map((e) => e.id)).toEqual(['p1'])
  })

  it('détail d’un enseignant : modules regroupés par filière, avec les groupes réellement affectés', () => {
    const avecGroupes = construireEnseignants(users, liens, modules, groupes)
    const p1 = avecGroupes.find((e) => e.id === 'p1')
    const p2 = avecGroupes.find((e) => e.id === 'p2')
    const parFiliere = modulesParFiliere(p1.detailModules)
    expect(parFiliere.map((f) => f.filiere)).toEqual(['Génie Informatique et Intelligence Artificielle', 'Réseaux'])
    expect(parFiliere[0].modules.map((m) => m.code)).toEqual(['GI1-ALGO', 'GI2-JS'])
    expect(parFiliere[0].modules[0].groupes).toEqual(['GIIA'])
    expect(parFiliere[0].modules[1].groupes).toEqual(['GI-2A'])
    expect(p2.detailModules[0].groupes).toEqual(['IDIA-2A'])
    expect(avecGroupes.find((e) => e.id === 'p3').detailModules).toEqual([])
  })

  it('un module sans filière est classé « Non classé » en dernier', () => {
    const mods = [...modules, { id: 'm9', code: 'INF301', filiere: '', annee: null }]
    const e = construireEnseignants(users, [...liens, { enseignant: 'p2', module: 'm9' }], mods, groupes)
    const p2 = e.find((x) => x.id === 'p2')
    expect(modulesParFiliere(p2.detailModules).map((f) => f.filiere)).toEqual([
      'Génie Informatique et Intelligence Artificielle',
      SANS_FILIERE,
    ])
  })

  it('filtre « sans filière » et recherche', () => {
    expect(filtrerEnseignants(ens, { filiere: AUCUNE }).map((e) => e.id)).toEqual(['p3'])
    expect(filtrerEnseignants(ens, { recherche: 'sounni' }).map((e) => e.id)).toEqual(['p2'])
  })
})

describe('page Utilisateurs : étudiants', () => {
  const etu = construireEtudiants(users, groupes)

  it('déduit filière, année et option du groupe', () => {
    expect(etu.map((e) => [e.groupeNom, e.filiere, e.annee, e.option])).toEqual([
      ['GIIA', 'Génie Informatique et Intelligence Artificielle', 1, ''],
      ['GI-2A', 'Génie Informatique et Intelligence Artificielle', 2, 'GI'],
      ['IDIA-2A', 'Génie Informatique et Intelligence Artificielle', 2, 'IDIA'],
      ['ANCIEN', SANS_FILIERE, null, ''],
    ])
  })

  it('filtre par filière, année, option et groupe', () => {
    expect(filtrerEtudiants(etu, { option: 'IDIA' }).map((e) => e.id)).toEqual(['e3'])
    expect(filtrerEtudiants(etu, { option: AUCUNE }).map((e) => e.id)).toEqual(['e1', 'e4'])
    expect(filtrerEtudiants(etu, { annee: '1' }).map((e) => e.id)).toEqual(['e1'])
    expect(filtrerEtudiants(etu, { groupeId: 'g4' }).map((e) => e.id)).toEqual(['e4'])
    expect(filtrerEtudiants(etu, { filiere: SANS_FILIERE }).map((e) => e.id)).toEqual(['e4'])
  })
})
