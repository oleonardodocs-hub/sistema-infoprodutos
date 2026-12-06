import countries from 'i18n-iso-countries'
import pt from 'i18n-iso-countries/langs/pt.json'
import en from 'i18n-iso-countries/langs/en.json'

countries.registerLocale(pt)
countries.registerLocale(en)

export const norm = (s: string) =>
  (s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** Apelidos comuns que não estão na base oficial. */
const ALIASES: Record<string, string> = {
  eua: 'US', usa: 'US', us: 'US', 'estados unidos': 'US', america: 'US',
  uk: 'GB', inglaterra: 'GB', 'reino unido': 'GB', escocia: 'GB', 'gra bretanha': 'GB',
  holanda: 'NL', 'paises baixos': 'NL', 'coreia do sul': 'KR', coreia: 'KR',
  russia: 'RU', 'republica dominicana': 'DO', 'emirados arabes': 'AE', emirados: 'AE',
  'republica tcheca': 'CZ', tchequia: 'CZ', suica: 'CH', 'costa do marfim': 'CI',
}

const index = new Map<string, string>()
for (const lang of ['pt', 'en']) {
  const names = countries.getNames(lang, { select: 'all' }) as Record<string, string[]>
  for (const [code, list] of Object.entries(names)) for (const n of list) index.set(norm(n), code)
}
for (const [k, v] of Object.entries(ALIASES)) index.set(k, v)
for (const code of Object.keys(countries.getAlpha2Codes())) index.set(norm(code), code)

/** Converte o texto digitado no produto (ex.: "Itália", "EUA") no código do país. */
export function countryCode(text: string): string | null {
  const k = norm(text)
  if (!k) return null
  if (index.has(k)) return index.get(k)!
  // "Portugal (Lisboa)" ou "Espanha / ES": tenta a primeira parte
  const first = norm(text.split(/[(/,-]/)[0])
  return index.get(first) ?? null
}

export const countryNumeric = (code: string) => countries.alpha2ToNumeric(code) ?? null
export const countryNamePt = (code: string) => countries.getName(code, 'pt') ?? code

/** Lista em português para o campo de país (sugestões). */
export const COUNTRY_OPTIONS = Object.values(countries.getNames('pt', { select: 'official' }) as Record<string, string>)
  .sort((a, b) => a.localeCompare(b, 'pt-BR'))
