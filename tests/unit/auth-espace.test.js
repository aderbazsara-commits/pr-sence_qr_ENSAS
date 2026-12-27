import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const mockState = vi.hoisted(() => ({
  record: null,
  token: '',
  onChangeCb: null,
  authWithPassword: vi.fn(),
  clear: vi.fn(),
  getOneGroupe: vi.fn(),
}))

vi.mock('@/lib/pb.js', () => ({
  pb: {
    authStore: {
      get record() {
        return mockState.record
      },
      get token() {
        return mockState.token
      },
      get isValid() {
        return Boolean(mockState.token && mockState.record)
      },
      onChange(cb) {
        mockState.onChangeCb = cb
      },
      clear() {
        mockState.clear()
        mockState.token = ''
        mockState.record = null
        if (mockState.onChangeCb) mockState.onChangeCb('', null)
      },
    },
    collection(name) {
      if (name === 'users') {
        return {
          authWithPassword: mockState.authWithPassword,
        }
      }
      if (name === 'groupes') {
        return {
          getOne: mockState.getOneGroupe,
        }
      }
      return {}
    },
  },
}))

import { MauvaisEspaceError, useAuthStore } from '../../src/stores/auth.js'

describe('Connexion cloisonnée par espace (3 rôles × 3 onglets)', () => {
  const roles = ['etudiant', 'enseignant', 'administrateur']

  beforeEach(() => {
    setActivePinia(createPinia())
    mockState.record = null
    mockState.token = ''
    mockState.authWithPassword.mockReset()
    mockState.clear.mockReset()
    mockState.getOneGroupe.mockReset()
  })

  for (const roleCompte of roles) {
    for (const onglet of roles) {
      const attendu = roleCompte === onglet
      it(`${roleCompte} sur onglet ${onglet} -> ${attendu ? 'accepté' : 'refusé'}`, async () => {
        const fakeRecord = {
          id: `u_${roleCompte}`,
          email: `${roleCompte}@uca.ac.ma`,
          role: roleCompte,
          actif: true,
          groupeId: roleCompte === 'etudiant' ? 'g1' : '',
        }
        mockState.authWithPassword.mockImplementation(async () => {
          mockState.record = fakeRecord
          mockState.token = 'tok_123'
          if (mockState.onChangeCb) mockState.onChangeCb('tok_123', fakeRecord)
          return { record: fakeRecord, token: 'tok_123' }
        })
        mockState.getOneGroupe.mockResolvedValue({
          id: 'g1',
          nom: 'GIIA',
          filiere: 'Génie Informatique et Intelligence Artificielle',
          annee: 1,
          option: '',
        })

        const auth = useAuthStore()

        if (attendu) {
          const rec = await auth.connexion(fakeRecord.email, 'Password123!', onglet)
          expect(rec.role).toBe(roleCompte)
          expect(auth.estConnecte).toBe(true)
          if (roleCompte === 'etudiant') {
            expect(auth.groupeNom).toBe('GIIA')
            expect(auth.option).toBe('')
          }
          expect(mockState.clear).not.toHaveBeenCalled()
        } else {
          await expect(auth.connexion(fakeRecord.email, 'Password123!', onglet)).rejects.toThrow(
            MauvaisEspaceError,
          )
          expect(mockState.clear).toHaveBeenCalledTimes(1)
          expect(auth.estConnecte).toBe(false)
          expect(auth.user).toBeNull()
          expect(auth.token).toBe('')
          expect(mockState.getOneGroupe).not.toHaveBeenCalled()
        }
      })
    }
  }
})
