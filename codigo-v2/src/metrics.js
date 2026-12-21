import { transactionsBetween, utmifyBetween } from './db.js';

const empty = () => ({ receita: 0, custo: 0, aReceber: 0, aPagar: 0, vencidos: 0 });

// Consolida receitas e custos por negócio num período.
// Receita/custo = pago. aReceber/aPagar = previsto.
export function summarize(businesses, txs, utm, todayISO) {
  const by = {};
  for (const b of businesses) by[b.id] = empty();
  for (const t of txs) {
    const m = by[t.business_id];
    if (!m) continue;
    const v = Number(t.amount) || 0;
    if (t.status === 'pago') t.type === 'receita' ? (m.receita += v) : (m.custo += v);
    else {
      t.type === 'receita' ? (m.aReceber += v) : (m.aPagar += v);
      if (t.due_date < todayISO) m.vencidos += 1;
    }
  }
  const autoIds = businesses.filter((b) => b.auto_source === 'utmify').map((b) => b.id);
  if (autoIds.length && utm.length) {
    const rev = utm.reduce((s, r) => s + Number(r.revenue || 0), 0);
    const spend = utm.reduce((s, r) => s + Number(r.spend || 0), 0);
    // Se houver mais de um negócio automático, os dados vão para o primeiro.
    by[autoIds[0]].receita += rev;
    by[autoIds[0]].custo += spend;
  }
  const total = empty();
  for (const id of Object.keys(by)) {
    const m = by[id];
    m.lucro = m.receita - m.custo;
    m.margem = m.receita ? m.lucro / m.receita : 0;
    for (const k of Object.keys(total)) total[k] += m[k];
  }
  total.lucro = total.receita - total.custo;
  total.margem = total.receita ? total.lucro / total.receita : 0;
  return { by, total };
}

export async function loadPeriod(businesses, from, to) {
  const needUtm = businesses.some((b) => b.auto_source === 'utmify');
  const [txs, utm] = await Promise.all([transactionsBetween(from, to), needUtm ? utmifyBetween(from, to) : []]);
  return { txs, utm };
}

export function monthlySeries(businesses, months, txs, utm, businessId, todayISO) {
  return months.map((mo) => {
    const t = txs.filter((x) => x.due_date >= mo.from && x.due_date <= mo.to);
    const u = utm.filter((x) => x.date >= mo.from && x.date <= mo.to);
    const s = summarize(businesses, t, u, todayISO);
    const m = businessId ? s.by[businessId] || empty() : s.total;
    return { ...mo, receita: m.receita, custo: m.custo, lucro: m.receita - m.custo };
  });
}
