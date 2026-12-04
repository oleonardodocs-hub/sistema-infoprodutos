import { describe, expect, it } from 'vitest'
import { countryCode } from './countries'
describe('countryCode', () => {
  it('reconhece nomes em português, inglês e apelidos', () => {
    expect(countryCode('Itália')).toBe('IT')
    expect(countryCode('italia')).toBe('IT')
    expect(countryCode('EUA')).toBe('US')
    expect(countryCode('Estados Unidos')).toBe('US')
    expect(countryCode('Spain')).toBe('ES')
    expect(countryCode('Portugal (Lisboa)')).toBe('PT')
    expect(countryCode('México')).toBe('MX')
    expect(countryCode('')).toBeNull()
    expect(countryCode('xyz')).toBeNull()
  })
})
