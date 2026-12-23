// Liga cada produto e seus order bumps as vendas da Hotmart (investimento vem da UTMify)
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
    const m = (idx[norm(r.main_item)] ||= { key: r.main_item, orders: 0, withBump: 0, refunds: 0, revenue: 0, bumps: {} });
    const t = r.is_bump ? (m.bumps[norm(r.item)] ||= { key: r.item, orders: 0, refunds: 0, revenue: 0 }) : m;
    if (!r.is_bump) { m.country = r.country || m.country; m.currency = r.currency || m.currency; }
    if (r.date < from) continue;
    t.orders += r.orders; t.refunds += r.refunds; t.revenue += Number(r.revenue || 0);
    if (!r.is_bump) m.withBump += r.with_bump;
  }
  return idx;
}
export const itemNames = (rows, bump) => {
  const c = {};
  for (const r of rows || []) if (r.is_bump === bump) c[r.item] = (c[r.item] || 0) + r.orders;
  return Object.entries(c).map(([key, orders]) => ({ key, orders })).sort((a, b) => a.key.localeCompare(b.key));
};

export function productSales(p, idx) {
  const hit = idx[linkOf(p)];
  const main = { linked: !!hit, orders: 0, withBump: 0, refunds: 0, revenue: 0, ...hit };
  const sold = { ...(hit?.bumps || {}) };
  const rate = (o) => (main.orders ? o / main.orders : null);
  const bumps = p.bumps.filter((b) => b.name || b.utmify_name).map((b) => {
    const s = sold[linkOf(b)]; delete sold[linkOf(b)];
    const v = { linked: !!s, orders: 0, refunds: 0, revenue: 0, ...s };
    return { ...v, name: b.name || b.utmify_name, ref: b.ref || b.name || b.utmify_name, rate: rate(v.orders) };
  });
  // Bumps vendidos junto com este produto e ainda fora do cadastro
  for (const s of Object.values(sold)) if (s.orders > 0) bumps.push({ ...s, linked: true, extra: true, name: s.key, ref: s.key, rate: rate(s.orders) });
  const bumpOrders = bumps.reduce((s, b) => s + b.orders, 0), bumpRevenue = bumps.reduce((s, b) => s + b.revenue, 0);
  return { main, bumps, bumpOrders, bumpRevenue, revenue: main.revenue + bumpRevenue, take: rate(main.withBump), refunds: main.refunds + bumps.reduce((s, b) => s + b.refunds, 0), linked: main.linked };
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
    return { key, code: list[0].campaign_code, name: cols[0].p.name, cols, bumps: bumps.sort((a, b) => b.orders - a.orders), main: sum((c) => c.main.orders), withBump: sum((c) => c.main.withBump), bumpOrders: sum((c) => c.bumpOrders), revenue: sum((c) => c.revenue), spend: sum((c) => c.spend), missing };
  }).sort((a, b) => b.revenue - a.revenue || b.main - a.main);
}

const LANG = { Italy: 'Italiano', Spain: 'Espanhol', Portugal: 'Português (Portugal)', Brazil: 'Português (Brasil)', Romania: 'Romeno', France: 'Francês', Germany: 'Alemão', Poland: 'Polonês', 'United States': 'Inglês' };
// Cadastro preenchido a partir do que ja vendeu. O preco fica em branco: o da Hotmart inclui imposto do pais
export function draftFrom(item, spendRows) {
  let code = '', fl = '';
  for (const r of spendRows) if (r.product_code && Object.values(r.products || {}).some((x) => norm(x.name) === norm(item.key))) { code = r.product_code; fl = flagKey(r.country_flag); break; }
  const country = Object.keys(ISO2).find((c) => flag(c) === fl) || (ISO2[item.country] ? item.country : '');
  return { name: item.key, campaign_code: code, country, language: LANG[country] || '', currency: ['EUR', 'USD', 'BRL'].includes(item.currency) ? item.currency : 'EUR', bumps: Object.values(item.bumps).sort((a, b) => b.orders - a.orders).slice(0, 3).map((b) => ({ name: b.key })) };
}
