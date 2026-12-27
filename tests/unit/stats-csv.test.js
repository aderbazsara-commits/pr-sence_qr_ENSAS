import { describe, it, expect } from 'vitest'
import {
  calculerTauxAssiduite,
  calculerBilanEtudiantModule,
  calculerCourbeSeances,
  etudiantsSousSeuil,
} from '../../src/logic/stats.js'
import { validerLigneCsv, analyserCsvUtilisateurs } from '../../src/logic/csv.js'

describe('Logique statistiques et bilans', () => {
  it('calcule les taux d’assiduité et bilans par étudiant', () => {
    expect(calculerTauxAssiduite(3, 4)).toBe(75)
    expect(calculerTauxAssiduite(0, 0)).toBe(0)

    const seances = [
      { id: 's1', debut: '2026-05-01T08:00:00Z', groupe: 'g1' },
      { id: 's2', debut: '2026-05-08T08:00:00Z', groupe: 'g1' },
      { id: 's3', debut: '2026-05-15T08:00:00Z', groupe: 'g1' },
    ]
    const presences = [
      { seance: 's1', etudiant: 'e1', statut: 'present' },
      { seance: 's2', etudiant: 'e1', statut: 'retard' },
      { seance: 's2', etudiant: 'e1', statut: 'retard' }, // doublon ignoré
    ]
    const bilan = calculerBilanEtudiantModule(seances, presences)
    expect(bilan).toEqual({
      nbSeances: 3,
      nbPresents: 1,
      nbRetards: 1,
      nbPresences: 2,
      nbAbsents: 1,
      taux: 66.7,
    })
  })

  it('calcule la courbe séance par séance et les étudiants sous seuil', () => {
    const seances = [
      { id: 's2', debut: '2026-05-08T08:00:00Z', groupe: 'g1' },
      { id: 's1', debut: '2026-05-01T08:00:00Z', groupe: 'g1' },
    ]
    const presences = [
      { seance: 's1', etudiant: 'e1' },
      { seance: 's1', etudiant: 'e2' },
      { seance: 's2', etudiant: 'e1' },
    ]
    const courbe = calculerCourbeSeances(seances, presences, { g1: 4 })
    expect(courbe.map((c) => c.seanceId)).toEqual(['s1', 's2'])
    expect(courbe[0].taux).toBe(50)
    expect(courbe[1].taux).toBe(25)

    const sousSeuil = etudiantsSousSeuil(
      [
        { etudiantId: 'e1', taux: 85 },
        { etudiantId: 'e2', taux: 50 },
        { etudiantId: 'e3', taux: 74.9 },
      ],
      75,
    )
    expect(sousSeuil.map((e) => e.etudiantId)).toEqual(['e2', 'e3'])
  })
})

describe('Logique import CSV', () => {
  it('valide une ligne CSV conforme et rejette les lignes invalides', () => {
    expect(
      validerLigneCsv({ nom: 'Salma Bennani', email: 'Salma@UCA.AC.MA', groupe: 'GI-2A', role: '' }),
    ).toEqual({
      valide: true,
      donnees: {
        nom: 'Salma Bennani',
        email: 'salma@uca.ac.ma',
        groupe: 'GI-2A',
        role: 'etudiant',
      },
    })

    expect(validerLigneCsv({ nom: 'A', email: 'bad', groupe: '', role: 'etudiant' }).valide).toBe(
      false,
    )
    expect(
      validerLigneCsv({ nom: 'Karim', email: 'karim@uca.ac.ma', groupe: '', role: 'etudiant' }).valide,
    ).toBe(false)
    expect(
      validerLigneCsv({ nom: 'Prof', email: 'prof@ensa.ma', groupe: '', role: 'superadmin' }).valide,
    ).toBe(false)

    // E-mails étudiants hors @uca.ac.ma refusés, enseignants en @ensa.ma acceptés
    expect(
      validerLigneCsv({ nom: 'Etu Ensa', email: 'etu@ensa.ma', groupe: 'GI-2A', role: 'etudiant' })
        .valide,
    ).toBe(false)
    expect(
      validerLigneCsv({
        nom: 'Etu Sous Domaine',
        email: 'etu@sub.uca.ac.ma',
        groupe: 'GI-2A',
        role: 'etudiant',
      }).valide,
    ).toBe(false)
    expect(
      validerLigneCsv({
        nom: 'Prof Ensa',
        email: 'prof@ensa.ma',
        groupe: '',
        role: 'enseignant',
      }).valide,
    ).toBe(true)
  })

  it('analyse un CSV complet avec détection des doublons et motifs de rejet', () => {
    const csv = [
      'nom;email;groupe;role',
      'Amina Idrissi;amina@uca.ac.ma;GI-2A;etudiant',
      'Amina Bis;amina@uca.ac.ma;GI-2A;etudiant',
      'Professeur Test;prof@ensa.ma;;enseignant',
      'Sans Groupe;sans@uca.ac.ma;;etudiant',
      'Domaine Refuse;refuse@ensa.ma;GI-2A;etudiant',
    ].join('\n')

    const res = analyserCsvUtilisateurs(csv)
    expect(res.resume).toEqual({ total: 5, acceptes: 2, rejetes: 3 })
    expect(res.valides[0].email).toBe('amina@uca.ac.ma')
    expect(res.valides[1].role).toBe('enseignant')
    expect(res.rejets[0].ligne).toBe(3)
    expect(res.rejets[1].ligne).toBe(5)
    expect(res.rejets[2].ligne).toBe(6)
    expect(res.rejets[2].motif).toContain('@uca.ac.ma')
  })
})
