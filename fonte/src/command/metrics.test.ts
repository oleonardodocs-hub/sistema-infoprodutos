import { describe, expect, it } from 'vitest'
import { linkPeriod } from './metrics'
const link = { snapshots: [{ date: '2026-11-01', invested: 100, sales: 50 }, { date: '2026-11-10', invested: 300, sales: 400 }, { date: '2026-11-20', invested: 500, sales: 900 }] }
describe('linkPeriod (valores acumulados)', () => {
  it('soma tudo quando o período cobre todos os lançamentos', () => {
    expect(linkPeriod(link, '0000-01-01', '2026-12-31')).toEqual({ invested: 500, sales: 900 })
  })
  it('desconta o acumulado antes do início', () => {
    expect(linkPeriod(link, '2026-11-05', '2026-11-15')).toEqual({ invested: 200, sales: 350 })
  })
  it('zera quando não há lançamento até o fim', () => {
    expect(linkPeriod(link, '2026-10-01', '2026-10-20')).toEqual({ invested: 0, sales: 0 })
  })
})
