import { describe, expect, it } from 'vitest'
import { flagToIso, fromCloud, normCode, virtualProducts } from './ads'
const row = (o: any) => ({ date: '2026-12-04', campaign_id: 'c', account_id: null, account_name: null, campaign_name: null, product_code: 'P01', country_flag: '🇮🇹', status: 'ACTIVE', daily_budget: 100, spend: 10, impressions: 1000, frequency: 2, clicks: 20, lpv: 15, checkouts: 3, orders_total: 2, orders_approved: 1, orders_individual: 2, revenue: 50, profit: 40, ...o })
describe('dados reais da UTMify', () => {
  it('normaliza o código do produto', () => {
    expect(normCode('p1')).toBe('P01'); expect(normCode('P04')).toBe('P04'); expect(normCode('')).toBeNull()
  })
  it('converte bandeira em país', () => {
    expect(flagToIso('🇮🇹')).toBe('IT'); expect(flagToIso('🇪🇦')).toBe('ES'); expect(flagToIso(null)).toBeNull()
  })
  it('junta campanhas por dia e produto ligado pelo código', () => {
    const products = [{ id: 'abc', campaignCode: 'p1' }]
    const list = fromCloud([row({ campaign_id: 'a' }), row({ campaign_id: 'b', spend: 5, status: 'PAUSED' }), row({ campaign_id: 'z', product_code: 'P07' })], products)
    const p1 = list.find((x) => x.productId === 'abc')!
    expect(p1.spend).toBe(15); expect(p1.budget).toBe(100); expect(p1.reach).toBe(1000); expect(p1.bumps).toBe(2); expect(p1.country).toBe('IT')
    const v = virtualProducts(list, products)
    expect(v.map((x) => x.id)).toEqual(['code:P07'])
  })
})

import { commandRowsFromCloud, cumulativeFromCloud } from './ads'
describe('Centro de Comando com dados reais', () => {
  it('soma investido e faturamento por produto e país, e acumula por dia', () => {
    const products = [{ id: 'abc', campaignCode: 'P01', name: 'Radiestesia' }]
    const list = fromCloud([row({ campaign_id: 'a' }), row({ campaign_id: 'b', date: '2026-12-05', spend: 20, revenue: 0 }), row({ campaign_id: 'c', country_flag: '🇪🇦' })], products)
    const rows = commandRowsFromCloud(list, products)
    const it = rows.find((r) => r.code === 'IT')!, es = rows.find((r) => r.code === 'ES')!
    expect(it.t).toEqual({ invested: 30, sales: 50 }); expect(es.t).toEqual({ invested: 10, sales: 50 })
    const cum = cumulativeFromCloud(list)
    expect(cum).toEqual([{ d: '2026-12-04', invested: 20, sales: 100 }, { d: '2026-12-05', invested: 40, sales: 100 }])
  })
})
describe('código pelo nome do produto', () => {
  it('liga [P-08] do nome quando o campo está vazio', () => {
    const list = fromCloud([row({ product_code: 'P08' })], [{ id: 'x', name: "🇮🇹 [P-08] Cute Fragile nell'Anziano" }])
    expect(list[0].productId).toBe('x')
  })
})
