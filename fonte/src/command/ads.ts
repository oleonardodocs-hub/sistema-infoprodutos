/* Métricas de anúncios (funil). Hoje: dados de exemplo gerados a partir dos produtos.
   Na Fase 2 a mesma estrutura chega automática (UTMify via MCP gravando no banco na nuvem). */
import { addDays, localIso, rangeOf, selectProducts, type Filter } from './metrics'
import { countryCode, countryNamePt } from './countries'
import type { CampaignRow } from './cloud'

export type AdDay = {
  date: string; productId: string; country?: string | null; budget: number; spend: number; impressions: number; reach: number
  clicks: number; lpv: number; checkouts: number; orders: number; sales: number; bumps: number; revenue: number
}
export type AdTotals = Omit<AdDay, 'date' | 'productId'>

const zero = (): AdTotals => ({ budget: 0, spend: 0, impressions: 0, reach: 0, clicks: 0, lpv: 0, checkouts: 0, orders: 0, sales: 0, bumps: 0, revenue: 0 })

function rng(seed: string) {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000 }
}

/** Gera 90 dias de exemplo por produto, estáveis (mesma semente, mesmos números). */
export function demoAds(products: any[]): AdDay[] {
  const out: AdDay[] = []
  const today = localIso()
  for (const p of products) {
    const r = rng(p.id)
    const base = 60 + r() * 220, cpm = 22 + r() * 25, ctr = 0.009 + r() * 0.018
    const load = 0.68 + r() * 0.2, pageConv = 0.035 + r() * 0.06, coConv = 0.2 + r() * 0.22
    const ticket = Number(p.offer?.main?.price) > 0 ? Number(p.offer.main.price) * 5.4 * 0.9 : 70 + r() * 90
    const start = 20 + Math.floor(r() * 60)
    for (let i = start; i >= 0; i--) {
      const d = addDays(today, -i)
      const day = rng(p.id + d)
      const grow = 1 + (start - i) / start * 0.8
      const spend = base * grow * (0.75 + day() * 0.5)
      const impressions = Math.round((spend / cpm) * 1000)
      const reach = Math.round(impressions / (1.15 + day() * 0.6))
      const clicks = Math.round(impressions * ctr * (0.8 + day() * 0.4))
      const lpv = Math.round(clicks * load * (0.9 + day() * 0.2))
      const checkouts = Math.round(lpv * pageConv * (0.7 + day() * 0.6))
      const sales = Math.round(checkouts * coConv * (0.6 + day() * 0.8))
      const bumps = Math.round(sales * (0.15 + day() * 0.3))
      const orders = Math.round(sales / (0.45 + day() * 0.35))
      out.push({ date: d, productId: p.id, budget: Math.round(base * grow / 10) * 10, spend, impressions, reach, clicks, lpv, checkouts, orders, sales, bumps, revenue: sales * ticket + bumps * ticket * 0.25 })
    }
  }
  return out
}

export function filterAds(all: AdDay[], data: any, f: Filter) {
  const { from, to } = rangeOf(f)
  const ids = new Set(selectProducts(data.products, f).map((p: any) => p.id))
  const virt = (id: string) => id.startsWith('code:') && f.scope !== 'selecao'
  return all.filter((x) => (ids.has(x.productId) || virt(x.productId) || (f.scope === 'selecao' && f.ids.includes(x.productId))) && x.date >= from && x.date <= to)
}

export function totals(list: AdDay[]): AdTotals {
  const t = zero()
  const lastBudget = new Map<string, { d: string; b: number }>()
  for (const x of list) {
    t.spend += x.spend; t.impressions += x.impressions; t.reach += x.reach; t.clicks += x.clicks; t.lpv += x.lpv
    t.checkouts += x.checkouts; t.orders += x.orders; t.sales += x.sales; t.bumps += x.bumps; t.revenue += x.revenue
    const cur = lastBudget.get(x.productId)
    if (!cur || x.date > cur.d) lastBudget.set(x.productId, { d: x.date, b: x.budget })
  }
  t.budget = [...lastBudget.values()].reduce((a, v) => a + v.b, 0)
  return t
}

const div = (a: number, b: number) => (b ? a / b : null)
export function derive(t: AdTotals, days: number) {
  const ticket = div(t.revenue, t.sales)
  const cpa = div(t.spend, t.sales)
  const profit = t.revenue - t.spend
  return {
    frequency: div(t.impressions, t.reach), cpm: div(t.spend * 1000, t.impressions), ctr: div(t.clicks, t.impressions), cpc: div(t.spend, t.clicks),
    costLpv: div(t.spend, t.lpv), loadRate: div(t.lpv, t.clicks), costCheckout: div(t.spend, t.checkouts), pageConv: div(t.checkouts, t.lpv),
    cpa, checkoutConv: div(t.sales, t.checkouts), ticket, roas: div(t.revenue, t.spend), roi: t.spend ? (profit / t.spend) * 100 : null,
    profit, margin: t.revenue ? (profit / t.revenue) * 100 : null, bumpRate: div(t.bumps, t.sales), profitDay: days ? profit / days : null,
    breakEven: ticket, cpaStatus: cpa === null || ticket === null ? 'none' : cpa <= ticket * 0.7 ? 'good' : cpa <= ticket ? 'warn' : 'bad',
  }
}

export function daily(list: AdDay[]) {
  const m = new Map<string, AdTotals>()
  for (const x of list) {
    const t = m.get(x.date) ?? zero()
    t.spend += x.spend; t.revenue += x.revenue; t.sales += x.sales
    m.set(x.date, t)
  }
  return [...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([d, t]) => ({ d, spend: t.spend, revenue: t.revenue, sales: t.sales }))
}

export function byProduct(list: AdDay[], data: any) {
  const m = new Map<string, AdDay[]>()
  for (const x of list) { const cur = m.get(x.productId) ?? []; cur.push(x); m.set(x.productId, cur) }
  return [...m.entries()].map(([id, l]) => ({ p: data.products.find((p: any) => p.id === id), t: totals(l) })).filter((r) => r.p)
}

export function byCountryAds(list: AdDay[], data: any) {
  const m = new Map<string, { code: string; name: string; products: Set<string>; list: AdDay[] }>()
  for (const x of list) {
    const p = data.products.find((y: any) => y.id === x.productId)
    const code = x.country || (p && countryCode(p.country))
    if (!code) continue
    const cur = m.get(code) ?? { code, name: countryNamePt(code), products: new Set<string>(), list: [] as AdDay[] }
    cur.products.add(p ? p.name : x.productId.replace('code:', '')); cur.list.push(x); m.set(code, cur)
  }
  return [...m.values()].map((c) => ({ code: c.code, name: c.name, products: [...c.products], t: totals(c.list) })).sort((a, b) => b.t.revenue - a.t.revenue)
}

export function daysIn(f: Filter, list: AdDay[]) {
  const r = rangeOf(f)
  const first = r.from === '0000-01-01' ? list.map((x) => x.date).sort()[0] : r.from
  if (!first) return 0
  const a = new Date(first + 'T12:00:00'), b = new Date(r.to + 'T12:00:00')
  return Math.max(1, Math.round((b.getTime() - a.getTime()) / 864e5) + 1)
}

const WD = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
/** Vendas aprovadas por dia da semana (segunda primeiro, como na UTMify). */
export function byWeekday(list: AdDay[]) {
  const c = [0, 0, 0, 0, 0, 0, 0]
  for (const x of list) c[new Date(x.date + 'T12:00:00').getDay()] += x.sales
  return [1, 2, 3, 4, 5, 6, 0].map((i) => ({ k: WD[i], v: c[i] }))
}
/** Vendas por hora. Exemplo: distribui as vendas de cada dia em horários estáveis. */
export function byHour(list: AdDay[]) {
  const c = Array(24).fill(0)
  const w = Array.from({ length: 24 }, (_, h) => 0.3 + Math.exp(-((h - 11) ** 2) / 18) + Math.exp(-((h - 20) ** 2) / 10) * 1.3)
  const tw = w.reduce((a, b) => a + b, 0)
  for (const x of list) {
    const r = rng(x.productId + x.date)
    for (let s = 0; s < x.sales; s++) {
      let t = r() * tw, h = 0
      while (t > w[h] && h < 23) { t -= w[h]; h++ }
      c[h]++
    }
  }
  return c.map((v, h) => ({ k: `${String(h).padStart(2, '0')}h`, v }))
}

/** Faturamento, investimento e lucro acumulados por hora do dia, somando os dias do período (máx. 31). */
export function hourlyCumulative(list: AdDay[]) {
  const days = [...new Set(list.map((x) => x.date))].sort().slice(-31)
  const keep = new Set(days)
  const inv = Array(24).fill(0), rev = Array(24).fill(0)
  const spendW = Array.from({ length: 24 }, (_, h) => 0.35 + Math.exp(-((h - 14) ** 2) / 40))
  const sw = spendW.reduce((a, b) => a + b, 0)
  const saleW = Array.from({ length: 24 }, (_, h) => 0.3 + Math.exp(-((h - 11) ** 2) / 18) + Math.exp(-((h - 20) ** 2) / 10) * 1.3)
  const tw = saleW.reduce((a, b) => a + b, 0)
  for (const x of list) {
    if (!keep.has(x.date)) continue
    for (let h = 0; h < 24; h++) inv[h] += (x.spend * spendW[h]) / sw
    const r = rng(x.productId + x.date), per = x.sales ? x.revenue / x.sales : 0
    for (let s = 0; s < x.sales; s++) {
      let t = r() * tw, h = 0
      while (t > saleW[h] && h < 23) { t -= saleW[h]; h++ }
      rev[h] += per
    }
  }
  let ci = 0, cr = 0
  return inv.map((_, h) => { ci += inv[h]; cr += rev[h]; return { h, investment: ci, revenue: cr, profit: cr - ci } })
}

/* ---------- dados reais (UTMify no Supabase) ---------- */

/** "p1", "P01", "1" → "P01" */
export const normCode = (v: unknown) => {
  const m = String(v ?? '').match(/(\d{1,3})/)
  return m ? 'P' + m[1].padStart(2, '0') : null
}
/** 🇮🇹 → IT (🇪🇦, usado para Espanha, vira ES) */
export const flagToIso = (flag: string | null) => {
  if (!flag) return null
  const cps = [...flag].map((c) => c.codePointAt(0)! - 0x1f1e6 + 65)
  if (cps.length < 2 || cps.some((x) => x < 65 || x > 90)) return null
  const iso = String.fromCharCode(cps[0], cps[1])
  return iso === 'EA' ? 'ES' : iso
}

/** Junta as campanhas por dia e por produto do sistema (pelo código da campanha). */
export function fromCloud(rows: CampaignRow[], products: any[]): AdDay[] {
  const byCode = new Map<string, any>()
  for (const p of products) {
    // usa o campo "Código da campanha"; se estiver vazio, tenta achar [P-08] / P08 no nome do produto
    const fromName = String(p.name ?? '').match(/(?:^|[^A-Za-z])P-?\s?(\d{1,3})(?:\D|$)/)
    const c = normCode(p.campaignCode) ?? (fromName ? normCode(fromName[1]) : null)
    if (c && !byCode.has(c)) byCode.set(c, p)
  }
  const m = new Map<string, AdDay>()
  for (const r of rows) {
    const code = r.product_code || 'SEM'
    const p = byCode.get(code)
    const productId = p ? p.id : `code:${code}`
    const country = flagToIso(r.country_flag)
    const key = `${r.date}|${productId}|${country ?? ''}`
    const cur = m.get(key) ?? { date: r.date, productId, country, ...zero() }
    if (r.status === 'ACTIVE' && r.daily_budget) cur.budget += r.daily_budget
    cur.spend += r.spend; cur.impressions += r.impressions
    cur.reach += r.frequency ? Math.round(r.impressions / r.frequency) : r.impressions
    cur.clicks += r.clicks; cur.lpv += r.lpv; cur.checkouts += r.checkouts
    cur.orders += r.orders_total; cur.sales += r.orders_approved
    cur.bumps += Math.max(0, r.orders_individual - r.orders_approved); cur.revenue += r.revenue
    m.set(key, cur)
  }
  return [...m.values()]
}

/** Produtos "virtuais" para códigos de campanha ainda não ligados a um produto do sistema. */
export function virtualProducts(list: AdDay[], products: any[]) {
  const ids = new Set(products.map((p) => p.id))
  const extra = new Map<string, any>()
  for (const x of list) if (!ids.has(x.productId) && !extra.has(x.productId)) {
    const code = x.productId.slice(5)
    extra.set(x.productId, { id: x.productId, name: code === 'SEM' ? 'Campanhas sem código' : `${code} (ligue a um produto)`, virtual: true, tracking: { active: true } })
  }
  return [...extra.values()]
}

/** Linhas do Centro de Comando a partir dos dados reais: uma por produto e país, com investido e faturamento do período. */
export function commandRowsFromCloud(list: AdDay[], products: any[]) {
  const m = new Map<string, { p: any; links: any[]; t: { invested: number; sales: number }; code: string | null }>()
  for (const x of list) {
    const p = products.find((y) => y.id === x.productId)
    if (!p) continue
    const key = `${x.productId}|${x.country ?? ''}`
    const cur = m.get(key) ?? { p, links: [], t: { invested: 0, sales: 0 }, code: x.country ?? null }
    cur.t.invested += x.spend; cur.t.sales += x.revenue
    m.set(key, cur)
  }
  return [...m.values()]
}

/** Investido e faturamento acumulados dia a dia no período (para a linha do tempo). */
export function cumulativeFromCloud(list: AdDay[]) {
  const byDay = new Map<string, { s: number; r: number }>()
  for (const x of list) { const c = byDay.get(x.date) ?? { s: 0, r: 0 }; c.s += x.spend; c.r += x.revenue; byDay.set(x.date, c) }
  let s = 0, r = 0
  return [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([d, v]) => { s += v.s; r += v.r; return { d, invested: s, sales: r } })
}
