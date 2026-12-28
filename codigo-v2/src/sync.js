// Gera automaticamente as contas a receber dos contratos e copia os lançamentos fixos para o mês atual.
import { sb } from './db.js';
import { today, addMonths, monthEnd } from './config.js';
import { syncCosts } from './custos.js';

const dueOf = (month, day) => { const [y, m] = month.split('-').map(Number); const last = new Date(Date.UTC(y, m, 0)).getUTCDate(); return `${month}-${String(Math.min(day || 10, last)).padStart(2, '0')}`; };
let running = null;

export function syncRecurring() {
  if (!running) running = run().finally(() => { running = null; });
  return running;
}

async function run() {
  const cur = today().slice(0, 7);
  const months = [cur, addMonths(cur, 1)];
  const from = `${addMonths(cur, -1)}-01`, to = monthEnd(months[1]);
  const [{ data: contracts }, { data: clients }, { data: txs }] = await Promise.all([
    sb.from('contracts').select('*').eq('status', 'ativo'),
    sb.from('clients').select('id,name'),
    sb.from('transactions').select('*').gte('due_date', from).lte('due_date', to),
  ]);
  if (!contracts || !txs) return 0;
  const cname = (id) => (clients || []).find((c) => c.id === id)?.name;
  const inserts = [];
  const updates = [];

  for (const c of contracts) {
    const startM = (c.start_date || cur + '-01').slice(0, 7);
    const endM = c.end_date ? c.end_date.slice(0, 7) : '9999-12';
    for (const m of months) {
      if (m < startM || m > endM) continue;
      if (c.recurrence === 'unico' && m !== startM) continue;
      if (c.recurrence === 'anual' && m.slice(5) !== startM.slice(5)) continue;
      const due = dueOf(m, c.due_day);
      const ex = txs.find((t) => t.contract_id === c.id && t.type === 'receita' && t.due_date.startsWith(m));
      if (!ex) {
        inserts.push({ business_id: c.business_id, type: 'receita', category: c.recurrence === 'mensal' ? 'Mensalidade' : 'Contrato', description: `${c.recurrence === 'mensal' ? 'Mensalidade' : 'Contrato'} · ${cname(c.client_id) || c.title.trim()} · ${c.title.trim()}`, amount: c.value, due_date: due, status: 'previsto', recurrence: 'unica', client_id: c.client_id, contract_id: c.id });
      } else if (ex.status === 'previsto' && (Number(ex.amount) !== Number(c.value) || ex.due_date !== due)) {
        updates.push({ id: ex.id, amount: c.value, due_date: due });
      }
    }
  }

  // Lançamentos fixos (repete todo mês) sem contrato: mantém o mês atual e o próximo
  const series = {};
  for (const t of txs.filter((t) => t.recurrence === 'mensal' && !t.contract_id)) {
    const k = t.business_id + '|' + t.type + '|' + t.description;
    if (!series[k] || series[k].due_date < t.due_date) series[k] = t;
  }
  for (const t of Object.values(series)) {
    for (const m of months) {
      if (m <= t.due_date.slice(0, 7)) continue;
      const has = txs.some((x) => x.business_id === t.business_id && x.description === t.description && x.type === t.type && x.due_date.startsWith(m))
        || inserts.some((x) => x.business_id === t.business_id && x.description === t.description && x.type === t.type && x.due_date.startsWith(m));
      if (has) continue;
      inserts.push({ business_id: t.business_id, type: t.type, nature: t.nature, category: t.category, description: t.description, amount: t.amount, due_date: dueOf(m, Number(t.due_date.slice(8))), status: 'previsto', recurrence: 'mensal', client_id: t.client_id });
    }
  }

  for (const row of inserts) await sb.from('transactions').insert(row); // índice único evita duplicar cobrança de contrato
  for (const { id, ...rest } of updates) await sb.from('transactions').update(rest).eq('id', id);
  return inserts.length + updates.length + await syncCosts();
}
