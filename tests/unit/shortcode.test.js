import { describe, it, expect } from 'vitest'
import {
  ALPHABET_CODE_COURT,
  normaliserCodeCourt,
  estCodeCourtValide,
  genererCodeCourt,
} from '../../src/logic/shortcode.js'

describe('Logique code court', () => {
  it('exclut les caractères ambigus 0, O, 1, I de l’alphabet', () => {
    expect(ALPHABET_CODE_COURT).not.toContain('0')
    expect(ALPHABET_CODE_COURT).not.toContain('O')
    expect(ALPHABET_CODE_COURT).not.toContain('1')
    expect(ALPHABET_CODE_COURT).not.toContain('I')
  })

  it('normalise les saisies minuscules, avec ou sans tiret', () => {
    expect(normaliserCodeCourt('abc234')).toBe('ABC-234')
    expect(normaliserCodeCourt(' abc - 234 ')).toBe('ABC-234')
    expect(estCodeCourtValide('KMP-789')).toBe(true)
  })

  it('refuse les caractères ambigus ou longueurs incorrectes', () => {
    expect(normaliserCodeCourt('AB0-234')).toBeNull()
    expect(normaliserCodeCourt('ABO-234')).toBeNull()
    expect(normaliserCodeCourt('AB1-234')).toBeNull()
    expect(normaliserCodeCourt('ABI-234')).toBeNull()
    expect(normaliserCodeCourt('ABC-23')).toBeNull()
    expect(estCodeCourtValide('')).toBe(false)
  })

  it('génère des codes conformes au format XXX-XXX', () => {
    const code = genererCodeCourt()
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{3}-[A-HJ-NP-Z2-9]{3}$/)
    expect(estCodeCourtValide(code)).toBe(true)
  })
})
