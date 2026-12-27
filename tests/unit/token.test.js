import { describe, it, expect } from 'vitest'
import { genererJeton, verifierJeton } from '../../src/logic/token.js'

describe('Logique jeton QR', () => {
  const secret = 'secret-test-presenceqr-2026'
  const seanceId = 'seance123456789'

  it('génère et valide un jeton dans la fenêtre de 20 s', () => {
    const t0 = 1_700_000_000_000
    const { jeton, expireLe } = genererJeton(seanceId, secret, t0, 20_000)
    expect(expireLe).toBe(t0 + 20_000)

    const res = verifierJeton(jeton, seanceId, secret, t0 + 10_000)
    expect(res.valide).toBe(true)
    expect(res.expireLe).toBe(expireLe)
  })

  it('refuse un jeton expiré après 20 s', () => {
    const t0 = 1_700_000_000_000
    const { jeton } = genererJeton(seanceId, secret, t0, 20_000)

    const res = verifierJeton(jeton, seanceId, secret, t0 + 20_001)
    expect(res.valide).toBe(false)
    expect(res.motif).toBe('JETON_EXPIRE')
  })

  it('refuse un jeton trafiqué ou signé pour une autre séance', () => {
    const t0 = 1_700_000_000_000
    const { jeton } = genererJeton(seanceId, secret, t0, 20_000)

    const lastChar = jeton.slice(-1) === 'a' ? 'b' : 'a'
    const trafique = jeton.slice(0, -1) + lastChar

    expect(verifierJeton(trafique, seanceId, secret, t0 + 1000)).toEqual({
      valide: false,
      motif: 'JETON_INVALIDE',
    })
    expect(verifierJeton(jeton, 'autreSeance999', secret, t0 + 1000)).toEqual({
      valide: false,
      motif: 'JETON_INVALIDE',
    })
    expect(verifierJeton('invalide', seanceId, secret, t0)).toEqual({
      valide: false,
      motif: 'JETON_INVALIDE',
    })
  })
})
