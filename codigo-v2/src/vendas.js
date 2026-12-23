// Liga cada produto e seus order bumps aos itens vendidos na UTMify
import { today } from './config.js';

export const WINDOWS = [['7', '7 dias'], ['30', '30 dias'], ['90', '90 dias'], ['tudo', 'Tudo']];
export const norm = (s) => (s || '').normalize('NFC').toLowerCase().replace(/[\u2010-\u2015]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim();
// Vínculo escolhido na lista ou, na falta dele, nome idêntico ao da Hotmart
export const linkOf = (x) => norm(x.utmify_name || x.name);

export function salesIndex(rows, win) {
  const from = win === 'tudo' ? '' : new Date(Date.parse(today()) - (Number(win) - 1) * 864e5).toISOString().slice(0, 10);
  const idx = {};
  for (const r of rows || []) {
    const it = (idx[norm(r.key)] ||= { key: r.key, orders: 0, revenue: 0 });
    if (r.date >= from) { it.orders += r.orders || 0; it.revenue += Number(r.revenue || 0); }
  }
  return idx;
}

export function productSales(p, idx) {
  const get = (x) => ({ linked: !!idx[linkOf(x)], orders: 0, revenue: 0, ...idx[linkOf(x)] });
  const main = get(p);
  const bumps = p.bumps.filter((b) => b.name || b.utmify_name).map((b) => { const s = get(b); return { ...s, name: b.name || b.utmify_name, rate: main.orders ? s.orders / main.orders : null }; });
  const bumpOrders = bumps.reduce((s, b) => s + b.orders, 0), bumpRevenue = bumps.reduce((s, b) => s + b.revenue, 0);
  return { main, bumps, bumpOrders, bumpRevenue, revenue: main.revenue + bumpRevenue, linked: main.linked || bumps.some((b) => b.linked) };
}
