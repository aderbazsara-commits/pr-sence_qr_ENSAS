import { describe, it, expect } from 'vitest'
import {
  estDansPlagePointage,
  doitCloturerAutomatiquement,
  calculerStatutPresence,
  verifierUnicitePresence,
  calculerTotauxFeuille,
} from '../../src/logic/attendance.js'

describe('Logique présence et feuille', () => {
  const debut = '2026-05-10T08:30:00.000Z'
  const fin = '2026-05-10T10:30:00.000Z'

  it('distingue présent et retard selon le seuil de retard', () => {
    const aLHeure = Date.parse('2026-05-10T08:45:00.000Z')
    const enRetard = Date.parse('2026-05-10T08:45:01.000Z')
    expect(calculerStatutPresence(debut, 15, aLHeure)).toBe('present')
    expect(calculerStatutPresence(debut, 15, enRetard)).toBe('retard')
  })

  it('contrôle la plage horaire [debut, fin] sans délai de grâce', () => {
    const avant = Date.parse('2026-05-10T08:20:00.000Z')
    const pendant = Date.parse('2026-05-10T09:00:00.000Z')
    const justeALaFin = Date.parse('2026-05-10T10:30:00.000Z')
    const apresFin = Date.parse('2026-05-10T10:30:01.000Z')

    expect(estDansPlagePointage(debut, fin, avant)).toEqual({
      autorise: false,
      motif: 'AVANT_DEBUT',
    })
    expect(estDansPlagePointage(debut, fin, pendant)).toEqual({ autorise: true })
    expect(estDansPlagePointage(debut, fin, justeALaFin)).toEqual({ autorise: true })
    expect(estDansPlagePointage(debut, fin, apresFin)).toEqual({
      autorise: false,
      motif: 'FIN_DEPASSEE',
    })
    expect(doitCloturerAutomatiquement(fin, justeALaFin)).toBe(false)
    expect(doitCloturerAutomatiquement(fin, apresFin)).toBe(true)
  })

  it('vérifie l’unicité d’une présence par étudiant et séance', () => {
    const presences = [{ seance: 's1', etudiant: 'e1' }]
    expect(verifierUnicitePresence(presences, 's1', 'e1')).toBe(false)
    expect(verifierUnicitePresence(presences, 's1', 'e2')).toBe(true)
    expect(verifierUnicitePresence(presences, 's2', 'e1')).toBe(true)
  })

  it('calcule correctement les totaux d’une feuille (présents, retards, absents)', () => {
    const etudiants = [
      { id: 'e1', nom: 'Amina', email: 'amina@uca.ac.ma' },
      { id: 'e2', nom: 'Youssef', email: 'youssef@uca.ac.ma' },
      { id: 'e3', nom: 'Salma', email: 'salma@uca.ac.ma' },
      { id: 'e4', nom: 'Karim', email: 'karim@uca.ac.ma' },
    ]
    const presences = [
      { seance: 's1', etudiant: 'e1', statut: 'present', arrivee: debut, saisie: 'qr' },
      { seance: 's1', etudiant: 'e2', statut: 'retard', arrivee: fin, saisie: 'code_court' },
      { seance: 's1', etudiant: 'e3', statut: 'present', arrivee: debut, saisie: 'manuel' },
    ]
    const feuille = calculerTotauxFeuille(etudiants, presences)
    expect(feuille.effectif).toBe(4)
    expect(feuille.presents).toBe(2)
    expect(feuille.retards).toBe(1)
    expect(feuille.absents).toBe(1)
    expect(feuille.totalAssistes).toBe(3)
    expect(feuille.tauxPresence).toBe(75)
    expect(feuille.lignes.find((l) => l.etudiantId === 'e4').statut).toBe('absent')
  })
})
