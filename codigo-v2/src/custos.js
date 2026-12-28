// Custos fixos (negócios e pessoal): gera as contas do mês atual e do próximo a partir do cadastro.
import { sb } from './db.js';
import { today, addMonths, monthEnd } from './config.js';

export const TABLE_OF = { negocio: 'transactions', pessoal: 'personal_transactions' };
export const perMonth = (c) => (c.frequency === 'anual' ? Number(c.amount) / 12 : Number(c.amount));

// Vencimento do custo no mês m (AAAA-MM), ou null se não vence nesse mês
export function dueIn(c, m) {
  if (c.status !== 'ativo') return null;
  if (c.frequency === 'anual' && Number(m.slice(5)) !== Number(c.due_month)) return null;
  const last = Number(monthEnd(m).slice(8));
  const due = `${m}-${String(Math.min(c.due_day || 10, last)).padStart(2, '0')}`;
  if (due < c.start_date || (c.end_date && due > c.end_date)) return null;
  return due;
}

export const billOf = (c, due) => ({
  description: c.name.trim(), category: c.category || null, amount: c.amount, due_date: due, status: 'previsto', fixed_cost_id: c.id,
  ...(c.scope === 'negocio' ? { business_id: c.business_id, type: 'despesa', nature: 'fixo', recurrence: 'unica' } : {}),
});

const check = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
const horizon = () => { const cur = today().slice(0, 7); return [cur, addMonths(cur, 1)]; };

async function bills(table, months, ids) {
  let q = sb.from(table).select('id,fixed_cost_id,due_date,status').gte('due_date', `${months[0]}-01`).lte('due_date', monthEnd(months[1]));
  q = ids ? q.in('fixed_cost_id', ids) : q.not('fixed_cost_id', 'is', null);
  return check(await q);
}

async function createMissing(costs, existing, months) {
  let n = 0;
  for (const c of costs) for (const m of months) {
    const due = dueIn(c, m);
    if (!due || existing.some((t) => t.fixed_cost_id === c.id && t.due_date.startsWith(m))) continue;
    const { error } = await sb.from(TABLE_OF[c.scope]).insert(billOf(c, due));
    if (error && error.code !== '23505') throw new Error(error.message); // 23505: já criado em outra aba
    if (!error) n++;
  }
  return n;
}

// Ao abrir o sistema: só cria o que falta (não mexe em valor ajustado à mão no mês)
export async function syncCosts() {
  const months = horizon();
  const costs = check(await sb.from('fixed_costs').select('*').eq('status', 'ativo'));
  let n = 0;
  for (const scope of Object.keys(TABLE_OF)) {
    const mine = costs.filter((c) => c.scope === scope);
    if (mine.length) n += await createMissing(mine, await bills(TABLE_OF[scope], months), months);
  }
  return n;
}

// Ao salvar um custo: leva a mudança para as contas em aberto que ainda não venceram. Pagas e vencidas não mudam.
export async function applyCost(c) {
  const table = TABLE_OF[c.scope], months = horizon();
  const existing = await bills(table, months, [c.id]);
  for (const t of existing.filter((x) => x.status === 'previsto' && x.due_date >= today())) {
    const due = dueIn(c, t.due_date.slice(0, 7));
    if (due) { const { fixed_cost_id, status, ...rest } = billOf(c, due); check(await sb.from(table).update(rest).eq('id', t.id)); }
    else check(await sb.from(table).delete().eq('id', t.id));
  }
  await createMissing([c], existing, months);
}

// Antes de excluir: remove só as contas em aberto que ainda não venceram; o histórico fica
export async function dropCost(c) {
  check(await sb.from(TABLE_OF[c.scope]).delete().eq('fixed_cost_id', c.id).eq('status', 'previsto').gte('due_date', today()));
}
