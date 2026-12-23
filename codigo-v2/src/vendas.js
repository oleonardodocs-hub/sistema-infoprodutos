// Liga cada produto e seus order bumps aos itens vendidos na UTMify
import { today, ISO2 } from './config.js';

export const WINDOWS = [['7', '7 dias'], ['30', '30 dias'], ['90', '90 dias'], ['tudo', 'Tudo']];
export const norm = (s) => (s || '').normalize('NFC').toLowerCase().replace(/[\u2010-\u2015]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim();
// Vínculo escolhido na lista ou, na falta dele, nome idêntico ao da Hotmart
export const linkOf = (x) => norm(x.utmify_name || x.name);

const since = (win) => (win === 'tudo' ? '' : new Date(Date.parse(today()) - (Number(win) - 1) * 864e5).toISOString().slice(0, 10));
export function salesIndex(rows, win) {
  const from = since(win);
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
  const bumps = p.bumps.filter((b) => b.name || b.utmify_name).map((b) => { const s = get(b); return { ...s, name: b.name || b.utmify_name, ref: b.ref || b.name || b.utmify_name, rate: main.orders ? s.orders / main.orders : null }; });
  const bumpOrders = bumps.reduce((s, b) => s + b.orders, 0), bumpRevenue = bumps.reduce((s, b) => s + b.revenue, 0);
  return { main, bumps, bumpOrders, bumpRevenue, revenue: main.revenue + bumpRevenue, linked: main.linked || bumps.some((b) => b.linked) };
}

export const flag = (c) => (ISO2[c] ? String.fromCodePoint(...[...ISO2[c]].map((x) => 127397 + x.charCodeAt(0))) : '🌐');
const flagKey = (f) => (f || '').replace('🇪🇦', '🇪🇸'); // mesma bandeira da Espanha, outro código

export function spendIndex(rows, win) {
  const from = since(win), idx = {};
  for (const r of rows || []) if (r.date >= from && r.product_code) { const c = (idx[norm(r.product_code)] ||= {}); const k = flagKey(r.country_flag); c[k] = (c[k] || 0) + Number(r.spend || 0); }
  return idx;
}

export const MIN_SALES = 20; // abaixo disso a adesão ainda oscila demais para decidir

// Produto = todas as versões com o mesmo código. Colunas = idiomas, linhas = bumps equivalentes
export function families(products, idx, spend) {
  const groups = {};
  for (const p of products) (groups[norm(p.campaign_code) || p.id] ||= []).push(p);
  return Object.entries(groups).map(([key, list]) => {
    const code = norm(list[0].campaign_code);
    const seen = {};
    const cols = list.map((p) => {
      const f = flag(p.country); const first = !seen[f]; seen[f] = true;
      return { p, ...productSales(p, idx), spend: code && first ? spend[code]?.[f] || 0 : 0 };
    }).sort((a, b) => b.main.orders - a.main.orders);
    const bumps = [];
    cols.forEach((c, i) => c.bumps.forEach((b) => {
      let row = bumps.find((r) => norm(r.ref) === norm(b.ref));
      if (!row) bumps.push((row = { ref: b.ref, cells: cols.map(() => null) }));
      row.cells[i] = b;
    }));
    bumps.forEach((r) => {
      r.orders = r.cells.reduce((s, b) => s + (b?.orders || 0), 0);
      const base = r.cells.reduce((s, b, i) => s + (b ? cols[i].main.orders : 0), 0);
      r.rate = base ? r.orders / base : null;
    });
    const sum = (g) => cols.reduce((s, c) => s + g(c), 0);
    const missing = Object.keys((code && spend[code]) || {}).filter((f) => f && spend[code][f] > 0 && !seen[f]);
    return { key, code: list[0].campaign_code, name: cols[0].p.name, cols, bumps: bumps.sort((a, b) => b.orders - a.orders), main: sum((c) => c.main.orders), bumpOrders: sum((c) => c.bumpOrders), revenue: sum((c) => c.revenue), spend: sum((c) => c.spend), missing };
  }).sort((a, b) => b.revenue - a.revenue || b.main - a.main);
}
