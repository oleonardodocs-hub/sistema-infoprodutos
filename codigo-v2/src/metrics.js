const empty = () => ({ receita: 0, fixo: 0, variavel: 0, investimento: 0, aReceber: 0, aPagar: 0, vencidos: 0, ads: 0 });

// Por negócio, no conjunto de lançamentos informado (já filtrado por período).
// Realizado = pago. Custos = fixo + variável. Investimento fica separado do lucro.
export function summarize(businesses, txs, utm, todayISO) {
  const by = { geral: empty() }; // geral: custos sem negócio definido, só entram no total
  for (const b of businesses) by[b.id] = empty();
  for (const t of txs) {
    const m = by[t.business_id || 'geral'];
    if (!m) continue;
    const v = Number(t.amount) || 0;
    if (t.status === 'pago') {
      if (t.type === 'receita') m.receita += v;
      else m[t.nature || 'variavel'] += v;
    } else {
      t.type === 'receita' ? (m.aReceber += v) : (m.aPagar += v);
      if (todayISO && t.due_date < todayISO) m.vencidos += 1;
    }
  }
  const auto = businesses.find((b) => b.auto_source === 'utmify');
  if (auto && utm?.length) {
    const m = by[auto.id];
    m.receita += utm.reduce((s, r) => s + Number(r.revenue || 0), 0);
    m.ads = utm.reduce((s, r) => s + Number(r.spend || 0), 0);
    m.variavel += m.ads;
  }
  const total = empty();
  for (const id of Object.keys(by)) {
    const m = by[id];
    finish(m);
    for (const k of Object.keys(total)) total[k] += m[k];
  }
  finish(total);
  return { by, total };
}

function finish(m) {
  m.custo = m.fixo + m.variavel;
  m.lucro = m.receita - m.custo;
  m.margem = m.receita ? m.lucro / m.receita : 0;
  m.caixa = m.lucro - m.investimento;
}

export function monthlySeries(businesses, months, txs, utm, businessId) {
  return months.map((mo) => {
    const t = txs.filter((x) => x.due_date >= mo.from && x.due_date <= mo.to);
    const u = utm.filter((x) => x.date >= mo.from && x.date <= mo.to);
    const s = summarize(businesses, t, u);
    const m = businessId ? s.by[businessId] || { receita: 0, custo: 0, lucro: 0 } : s.total;
    return { ...mo, receita: m.receita, custo: m.custo, lucro: m.lucro };
  });
}
