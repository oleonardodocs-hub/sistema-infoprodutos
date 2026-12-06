import { createContext, useContext } from 'react'
import { countryCode, countryNamePt } from './countries'

export type Snap = { date: string; invested: number; sales: number }
export type Totals = { invested: number; sales: number }
export type Scope = 'ativos' | 'todos' | 'selecao'
export type Filter = { scope: Scope; ids: string[]; preset: string; from: string; to: string }

export const isOn = (p: any) => !!p.tracking?.active

const pad = (n: number) => String(n).padStart(2, '0')
/** Data local de hoje (não UTC). */
export const localIso = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const addDays = (iso: string, n: number) => {
  const [y, m, d] = iso.split('-').map(Number)
  return localIso(new Date(y, m - 1, d + n))
}

export const PRESETS: [string, string][] = [
  ['hoje', 'Hoje'], ['7d', '7 dias'], ['30d', '30 dias'], ['mes', 'Este mês'], ['tudo', 'Tudo'], ['custom', 'Personalizado'],
]

/** O sistema grava as datas em UTC: à noite o lançamento pode cair no dia seguinte. */
const endOfToday = () => { const l = localIso(), u = new Date().toISOString().slice(0, 10); return u > l ? u : l }

export function rangeOf(f: Filter): { from: string; to: string } {
  const t = localIso()
  const r = rangeCore(f, t)
  return r.to === t ? { ...r, to: endOfToday() } : r
}
function rangeCore(f: Filter, t: string): { from: string; to: string } {
  switch (f.preset) {
    case 'hoje': return { from: t, to: t }
    case '7d': return { from: addDays(t, -6), to: t }
    case '30d': return { from: addDays(t, -29), to: t }
    case 'mes': return { from: t.slice(0, 8) + '01', to: t }
    case 'custom': return { from: f.from || '0000-01-01', to: f.to || t }
    default: return { from: '0000-01-01', to: t }
  }
}

const lastUpTo = (snaps: Snap[], d: string, strict = false) => {
  let best: Snap | undefined
  for (const s of snaps) if ((strict ? s.date < d : s.date <= d) && (!best || s.date > best.date)) best = s
  return best
}

/** Valores são acumulados: o período é o último lançamento até o fim menos o último antes do início. */
export function linkPeriod(link: any, from: string, to: string): Totals {
  const snaps: Snap[] = link.snapshots || []
  const end = lastUpTo(snaps, to)
  if (!end) return { invested: 0, sales: 0 }
  const base = lastUpTo(snaps, from, true)
  return {
    invested: (end.invested || 0) - (base?.invested || 0),
    sales: (end.sales || 0) - (base?.sales || 0),
  }
}

export const sum = (list: Totals[]) => list.reduce((a, t) => ({ invested: a.invested + t.invested, sales: a.sales + t.sales }), { invested: 0, sales: 0 })
export const result = (t: Totals) => t.sales - t.invested
export const roi = (t: Totals) => (t.invested ? ((t.sales - t.invested) / t.invested) * 100 : null)
export const roas = (t: Totals) => (t.invested ? t.sales / t.invested : null)

export function selectProducts(products: any[], f: Filter) {
  if (f.scope === 'todos') return products
  if (f.scope === 'selecao') return products.filter((p) => f.ids.includes(p.id))
  return products.filter(isOn)
}

export type Row = { p: any; links: any[]; t: Totals; code: string | null }

export function buildRows(data: any, f: Filter): Row[] {
  const { from, to } = rangeOf(f)
  return selectProducts(data.products, f).map((p) => {
    const links = data.links.filter((l: any) => l.productId === p.id)
    return { p, links, t: sum(links.map((l: any) => linkPeriod(l, from, to))), code: countryCode(p.country) }
  })
}

export function byCountry(rows: Row[]) {
  const m = new Map<string, { code: string; name: string; products: string[]; t: Totals }>()
  for (const r of rows) {
    if (!r.code) continue
    const cur = m.get(r.code) ?? { code: r.code, name: countryNamePt(r.code), products: [], t: { invested: 0, sales: 0 } }
    cur.products.push(r.p.name)
    cur.t = sum([cur.t, r.t])
    m.set(r.code, cur)
  }
  return [...m.values()].sort((a, b) => b.t.sales - a.t.sales)
}

/** Série diária do período (máximo 120 pontos), em valores do próprio período. */
export function series(rows: Row[], f: Filter) {
  const r = rangeOf(f)
  const allDates = rows.flatMap((x) => x.links.flatMap((l: any) => (l.snapshots || []).map((s: Snap) => s.date))).sort()
  const from = r.from === '0000-01-01' ? allDates[0] || addDays(r.to, -29) : r.from
  const to = r.to
  const days: string[] = []
  for (let d = from; d <= to && days.length < 400; d = addDays(d, 1)) days.push(d)
  const step = Math.max(1, Math.ceil(days.length / 120))
  const picked = days.filter((_, i) => i % step === 0 || i === days.length - 1)
  if (picked.length === 1) picked.unshift(addDays(picked[0], -1))
  const base = from
  return picked.map((d) => {
    const t = d < base ? { invested: 0, sales: 0 } : sum(rows.flatMap((x) => x.links.map((l: any) => linkPeriod(l, base, d))))
    return { d, invested: t.invested, sales: t.sales }
  })
}

export const FilterCtx = createContext<{ f: Filter; setF: (f: Filter) => void }>(null as any)
export const useFilter = () => useContext(FilterCtx)
