import { createClient } from '@supabase/supabase-js';

// Chave publicável (pública por design). Os dados ficam protegidos por login + RLS.
const URL = 'https://soffzuhfxpwxdaqrvzhc.supabase.co';
const KEY = 'sb_publishable_ErkLvJRlI1gt2Kb0041mxQ_6XEV1wz-';

export const sb = createClient(URL, KEY, { auth: { persistSession: true, autoRefreshToken: true } });

export const TABLES = ['businesses', 'clients', 'contracts', 'assets', 'deals', 'tasks', 'transactions', 'goals', 'products', 'fixed_costs', 'personal_transactions'];

function fail(error) {
  if (error) throw new Error(error.message);
}

export async function list(table, filter = {}, order = 'created_at') {
  let q = sb.from(table).select('*');
  for (const [k, v] of Object.entries(filter)) q = q.eq(k, v);
  const { data, error } = await q.order(order, { ascending: true });
  fail(error);
  return data;
}

export async function save(table, row) {
  const clean = {};
  for (const [k, v] of Object.entries(row)) clean[k] = v === '' ? null : v;
  if (clean.id) {
    const { id, created_at, ...rest } = clean;
    const { data, error } = await sb.from(table).update(rest).eq('id', id).select().single();
    fail(error);
    return data;
  }
  delete clean.id;
  const { data, error } = await sb.from(table).insert(clean).select().single();
  fail(error);
  return data;
}

export async function remove(table, id) {
  const { error } = await sb.from(table).delete().eq('id', id);
  fail(error);
}

// Transações num intervalo (todas as empresas ou uma)
export async function transactionsBetween(from, to, businessId) {
  let q = sb.from('transactions').select('*').gte('due_date', from).lte('due_date', to);
  if (businessId) q = q.eq('business_id', businessId);
  const { data, error } = await q.order('due_date');
  fail(error);
  return data;
}

// Dados automáticos (UTMify): investimento e faturamento por dia
export async function utmifyBetween(from, to) {
  const { data, error } = await sb.from('daily_summary').select('date,spend,revenue,profit,orders_approved').gte('date', from).lte('date', to).order('date');
  if (error) return [];
  return data;
}

export async function utmifyCountries(from, to) {
  const { data, error } = await sb.from('sales_breakdown').select('key,orders').eq('dimension', 'country').gte('date', from).lte('date', to);
  if (error) return [];
  const map = {};
  for (const r of data) map[r.key] = (map[r.key] || 0) + r.orders;
  return Object.entries(map).map(([country, orders]) => ({ country, orders })).sort((a, b) => b.orders - a.orders);
}

export async function backupAll() {
  const out = { gerado_em: new Date().toISOString(), versao: 2 };
  for (const t of TABLES) out[t] = await list(t);
  return out;
}

export async function setGoal(business_id, month, metric, target) {
  const { error } = await sb.from('goals').upsert({ business_id, month, metric, target: Number(target) || 0 }, { onConflict: 'business_id,month,metric' });
  fail(error);
}

export async function utmifyBreakdown(dimension, from, to) {
  const { data, error } = await sb.from('sales_breakdown').select('key,orders,revenue').eq('dimension', dimension).gte('date', from).lte('date', to);
  if (error) return [];
  const map = {};
  for (const r of data) { const m = (map[r.key] ||= { key: r.key, orders: 0, revenue: 0 }); m.orders += r.orders || 0; m.revenue += Number(r.revenue || 0); }
  return Object.values(map).sort((a, b) => b.orders - a.orders);
}

export async function getSetting(key) {
  const { data, error } = await sb.from('app_settings').select('value').eq('key', key).maybeSingle();
  fail(error);
  return data?.value ?? null;
}
export async function setSetting(key, value) {
  const { error } = await sb.from('app_settings').upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: 'key' });
  fail(error);
}

// Vendas por item (produto principal e order bumps), dia a dia, vindas da UTMify
async function allPages(query) {
  const out = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await query().range(i, i + 999);
    fail(error);
    out.push(...data);
    if (data.length < 1000) return out;
  }
}
// Vendas da Hotmart por dia e item, com o bump ligado ao principal da mesma compra
export const hotmartItems = () => allPages(() => sb.from('hotmart_items').select('*').order('date', { ascending: false }).order('main_item').order('item').order('is_bump'));
export async function hotmartStatus() { const { data, error } = await sb.rpc('hotmart_status'); fail(error); return data; }
export async function hotmartSyncNow() { const { error } = await sb.rpc('hotmart_sync_now'); fail(error); }
// Investimento por campanha (código do produto + bandeira do país)
export const utmifySpend = () => allPages(() => sb.from('ads_campaign_daily').select('date,product_code,country_flag,spend,products').order('date', { ascending: false }).order('campaign_id'));
