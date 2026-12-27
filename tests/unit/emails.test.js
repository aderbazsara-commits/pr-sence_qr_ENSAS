import { describe, it, expect } from 'vitest'
import {
  emailAcademique,
  ENSEIGNANTS,
  FILIERES,
  groupesDeFiliere,
  modulesDeFiliere,
} from '../../scripts/data/departement-informatique.mjs'

describe('adresses académiques des enseignants', () => {
  it('applique la règle : initiale du prénom + "." + nom @uca.ac.ma', () => {
    expect(emailAcademique('Ahmed', 'BENTAJER')).toBe('a.bentajer@uca.ac.ma')
    expect(emailAcademique('Said', 'ECH-CHADI')).toBe('s.echchadi@uca.ac.ma')
    expect(emailAcademique('Abdelhakim', 'EL BOUSTANI')).toBe('a.elboustani@uca.ac.ma')
  })

  it('toutes les adresses sont uniques', () => {
    const emails = Object.values(ENSEIGNANTS).map((p) => emailAcademique(p.prenom, p.nom))
    expect(new Set(emails).size).toBe(emails.length)
  })

  it('chaque module est confié à un enseignant existant (ou à personne : PFE)', () => {
    for (const f of FILIERES) {
      for (const m of modulesDeFiliere(f)) {
        if (m.cleProf !== null) expect(ENSEIGNANTS[m.cleProf], `${m.code} -> ${m.cleProf}`).toBeDefined()
      }
    }
  })

  it('les trois filières, 3 années, semestres S1 à S6, codes uniques', () => {
    expect(FILIERES.map((f) => f.nom)).toEqual([
      'Génie Informatique et Intelligence Artificielle',
      'Génie des Télécommunications et Réseaux',
      'Génie Aéronautique et Technologies de l’Espace',
    ])
    const codes = []
    for (const f of FILIERES) {
      const mods = modulesDeFiliere(f)
      expect([...new Set(mods.map((m) => m.semestre))]).toEqual(['S1', 'S2', 'S3', 'S4', 'S5', 'S6'])
      expect([...new Set(mods.map((m) => m.annee))]).toEqual([1, 2, 3])
      expect(mods.filter((m) => m.semestre === 'S6').map((m) => m.intitule.toLowerCase())).toEqual([
        expect.stringContaining('projet de fin'),
      ])
      codes.push(...mods.map((m) => m.code))
    }
    expect(new Set(codes).size).toBe(codes.length)
  })

  it('effectifs par semestre conformes aux brochures (GATE et GTR : 7 modules, GI : 7 / 7 / 9 / 9 / 10)', () => {
    const nb = (code, sem) => modulesDeFiliere(FILIERES.find((f) => f.code === code)).filter((m) => m.semestre === sem).length
    for (const sem of ['S1', 'S2', 'S3', 'S4', 'S5']) {
      expect(nb('GATE', sem)).toBe(7)
      expect(nb('GTR', sem)).toBe(7)
    }
    expect(['S1', 'S2', 'S3', 'S4', 'S5'].map((s) => nb('GI', s))).toEqual([7, 7, 9, 9, 10])
  })

  it('organisation GIIA : GIIA en 1A (sans option), GI-2A / IDIA-2A en 2A, GI-3A / IDIA-3A en 3A', () => {
    const giia = FILIERES.find((f) => f.code === 'GI')
    expect(groupesDeFiliere(giia).map((g) => [g.nom, g.annee, g.option])).toEqual([
      ['GIIA', 1, ''],
      ['GI-2A', 2, 'GI'],
      ['IDIA-2A', 2, 'IDIA'],
      ['GI-3A', 3, 'GI'],
      ['IDIA-3A', 3, 'IDIA'],
    ])
    const mods = modulesDeFiliere(giia)
    expect(mods.filter((m) => m.annee === 1).every((m) => m.option === '' && m.groupesNoms.join(',') === 'GIIA')).toBe(true)
    const idia2 = mods.find((m) => m.code === 'IDIA2-S4-M1')
    expect(idia2.option).toBe('IDIA')
    expect(idia2.groupesNoms).toEqual(['IDIA-2A'])
    const gi2Opt = mods.find((m) => m.code === 'GI2-S4-M8')
    expect(gi2Opt.option).toBe('GI')
    expect(gi2Opt.groupesNoms).toEqual(['GI-2A'])
  })
})

import { emailEtudiant, nettoyerNom, separerNom } from '../../scripts/data/departement-informatique.mjs'

describe('adresses des étudiants (même format que les enseignants)', () => {
  it('initiale.nom@uca.ac.ma, avec numéro en cas d’homonymie', () => {
    const pris = new Set()
    expect(emailEtudiant('Salma', 'Alaoui', pris)).toBe('s.alaoui@uca.ac.ma')
    expect(emailEtudiant('Sara', 'Alaoui', pris)).toBe('s.alaoui2@uca.ac.ma')
    expect(emailEtudiant('Soukaina', 'Alaoui', pris)).toBe('s.alaoui3@uca.ac.ma')
    expect(emailEtudiant('Fatima Zahra', 'El Fassi', pris)).toBe('f.elfassi@uca.ac.ma')
  })

  it('ne reprend jamais l’adresse d’un enseignant', () => {
    const pris = new Set(['a.bentajer@uca.ac.ma'])
    expect(emailEtudiant('Amine', 'Bentajer', pris)).toBe('a.bentajer2@uca.ac.ma')
  })

  it('retire « (démo N) » et sépare prénom et nom', () => {
    expect(nettoyerNom('Salma Alaoui (démo 21)')).toBe('Salma Alaoui')
    expect(separerNom('Salma Alaoui (démo 21)')).toEqual({ prenom: 'Salma', nom: 'Alaoui' })
    expect(separerNom('Fatima Zahra EL FASSI')).toEqual({ prenom: 'Fatima Zahra', nom: 'EL FASSI' })
    expect(separerNom('Omar TAZI')).toEqual({ prenom: 'Omar', nom: 'TAZI' })
  })
})
