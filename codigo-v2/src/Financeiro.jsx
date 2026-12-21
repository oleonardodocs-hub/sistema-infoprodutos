import { useEffect, useState } from 'react';
import { transactionsBetween, utmifyBetween, save, list } from './db.js';
import { summarize, monthlySeries } from './metrics.js';
import { Kpi, Tabs, Ledger, Bars, Legend, usePayDialog } from './parts.jsx';
import { brl, pct, dateBR, today, lastMonths, monthLabel, monthEnd, addMonths } from './config.js';

const TABS = [['visao', 'Visão geral'], ['receber', 'Contas a receber'], ['pagar', 'Contas a pagar'], ['extrato', 'Extrato'], ['projecao', 'Projeção'], ['dre', 'DRE']];

export default function Financeiro({ businesses, tab, go }) {
  const active = TABS.some(([k]) => k === tab) ? tab : 'visao';
  return (
    <div className="ws">
      <div className="ws-head">
        <div><p className="eyebrow">Todos os negócios</p><h1>Financeiro</h1></div>
      </div>
      <Tabs items={TABS} active={active} onPick={(k) => go(`financeiro/${k}`)} />
      {active === 'visao' && <Visao businesses={businesses} go={go} />}
      {active === 'receber' && <Ledger businesses={businesses} preset={{ type: 'receita' }} title="Contas a receber" />}
      {active === 'pagar' && <Ledger businesses={businesses} preset={{ type: 'despesa' }} title="Contas a pagar" />}
      {active === 'extrato' && <Ledger businesses={businesses} title="Extrato" />}
      {active === 'dre' && <Dre businesses={businesses} />}
      {active === 'projecao' && <Projecao businesses={businesses} />}
    </div>
  );
}

function useData(businesses, from, to) {
  const [d, setD] = useState(null);
  const [v, setV] = useState(0);
  useEffect(() => {
    const auto = businesses.some((b) => b.auto_source);
    Promise.all([transactionsBetween(from, to), auto ? utmifyBetween(from, to) : []]).then(([txs, utm]) => setD({ txs, utm }));
  }, [from, to, businesses, v]);
  return [d, () => setV((x) => x + 1)];
}

function Visao({ businesses, go }) {
  const [month, setMonth] = useState(today().slice(0, 7));
  const months = lastMonths(6);
  const from = months[0].from < `${month}-01` ? months[0].from : `${month}-01`;
  const to = monthEnd(month) > months[5].to ? monthEnd(month) : months[5].to;
  const [d, reload] = useData(businesses, from, to);
  const [dlg, ask] = usePayDialog();
  if (!d) return <p className="muted">Carregando…</p>;
  const mTx = d.txs.filter((t) => t.due_date.startsWith(month));
  const s = summarize(businesses, mTx, d.utm.filter((u) => u.date.startsWith(month)), today());
  const t = s.total;
  const series = monthlySeries(businesses, months, d.txs, d.utm);
  const open = (type) => d.txs.filter((x) => x.type === type && x.status === 'previsto').sort((a, b) => a.due_date.localeCompare(b.due_date)).slice(0, 6);
  const vencidos = d.txs.filter((x) => x.status === 'previsto' && x.due_date < today());
  const biz = (id) => businesses.find((b) => b.id === id);
  const pay = async (x) => { const r = await ask({ type: x.type, title: x.description, amount: x.amount, due: x.due_date, notes: x.notes }); if (!r) return; await save('transactions', { id: x.id, status: 'pago', paid_at: r.paid_at, notes: r.notes || null }); reload(); };
  const List = ({ rows, type }) => rows.length === 0 ? <p className="muted pad">Nada em aberto.</p> : (
    <ul className="due-list">{rows.map((x) => (
      <li key={x.id} className={x.due_date < today() ? 'late' : ''}>
        <i className="dot" style={{ background: biz(x.business_id)?.color }} />
        <div><b>{x.description}</b><span>{biz(x.business_id)?.name} · {dateBR(x.due_date)}</span></div>
        <strong className={type === 'receita' ? 'pos' : 'neg'}>{brl(x.amount)}</strong>
        <button className="link" onClick={() => pay(x)}>{type === 'receita' ? 'Recebido' : 'Pago'}</button>
      </li>))}</ul>
  );

  return (
    <>
      {dlg}
      <div className="toolbar-line">
        <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Mês" />
        <span className="muted">{monthLabel(month)}</span>
        {vencidos.length > 0 && <span className="pill neg">{vencidos.length} lançamento(s) vencido(s)</span>}
      </div>
      <div className="kpis">
        <Kpi label="Recebido" value={brl(t.receita)} sub={`${brl(t.aReceber)} a receber`} tone="rev" />
        <Kpi label="Custos pagos" value={brl(t.custo)} sub={`${brl(t.aPagar)} a pagar`} tone="cost" />
        <Kpi label="Lucro operacional" value={brl(t.lucro)} sub={`Margem ${pct(t.margem)}`} tone={t.lucro >= 0 ? 'pos' : 'neg'} />
        <Kpi label="Saldo de caixa" value={brl(t.caixa)} sub={`Após ${brl(t.investimento)} em investimentos`} tone={t.caixa >= 0 ? 'pos' : 'neg'} />
      </div>
      <div className="cc-grid">
        <section className="panel"><div className="panel-head"><h2>Fluxo dos últimos 6 meses</h2><Legend /></div><Bars data={series} /></section>
        <section className="panel">
          <div className="panel-head"><h2>Por centro de custo</h2><button className="link" onClick={() => go('financeiro/dre')}>Ver DRE</button></div>
          <ul className="ops">{businesses.map((b) => { const m = s.by[b.id]; return (
            <li key={b.id}><span className="biz-chip"><i className="dot" style={{ background: b.color }} />{b.name}</span><b className={m.lucro >= 0 ? 'pos' : 'neg'}>{brl(m.lucro)}</b></li>); })}</ul>
        </section>
      </div>
      <div className="cc-grid two eq">
        <section className="panel"><div className="panel-head"><h2>A receber</h2><button className="link" onClick={() => go('financeiro/receber')}>Ver todas</button></div><List rows={open('receita')} type="receita" /></section>
        <section className="panel"><div className="panel-head"><h2>A pagar</h2><button className="link" onClick={() => go('financeiro/pagar')}>Ver todas</button></div><List rows={open('despesa')} type="despesa" /></section>
      </div>
    </>
  );
}

function Dre({ businesses }) {
  const [mode, setMode] = useState('mes');
  const [month, setMonth] = useState(today().slice(0, 7));
  const year = month.slice(0, 4);
  const from = mode === 'mes' ? `${month}-01` : `${year}-01-01`;
  const to = mode === 'mes' ? monthEnd(month) : `${year}-12-31`;
  const [d] = useData(businesses, from, to);
  if (!d) return <p className="muted">Carregando…</p>;
  const s = summarize(businesses, d.txs.filter((t) => t.status === 'pago'), d.utm);
  const cols = [...businesses.map((b) => [b.name, s.by[b.id], b.color]), ['Total', s.total]];
  const rows = [
    ['Receita', 'receita', 'strong'],
    ['(−) Custos operacionais', 'variavel', 'neg'],
    ['(−) Custos fixos', 'fixo', 'neg'],
    ['= Lucro operacional', 'lucro', 'total'],
    ['Margem', 'margem', 'muted'],
    ['(−) Investimentos', 'investimento', 'neg'],
    ['= Resultado de caixa', 'caixa', 'total'],
  ];
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Demonstrativo de resultado</h2>
        <div className="row-gap">
          <div className="seg"><button className={mode === 'mes' ? 'on' : ''} onClick={() => setMode('mes')}>Mês</button><button className={mode === 'ano' ? 'on' : ''} onClick={() => setMode('ano')}>Ano</button></div>
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Período" />
        </div>
      </div>
      <p className="muted small mx">Só valores pagos/recebidos de {dateBR(from)} a {dateBR(to)}.</p>
      <div className="table-wrap"><table className="dre">
        <thead><tr><th />{cols.map(([n, , c]) => <th key={n} className="num">{c && <i className="dot" style={{ background: c }} />}{n}</th>)}</tr></thead>
        <tbody>{rows.map(([label, key, cls]) => (
          <tr key={key} className={cls}>
            <td>{label}</td>
            {cols.map(([n, m]) => <td key={n} className={'num ' + (key === 'lucro' || key === 'caixa' ? (m[key] >= 0 ? 'pos' : 'neg') : '')}>{key === 'margem' ? pct(m[key]) : brl(m[key])}</td>)}
          </tr>
        ))}</tbody>
      </table></div>
    </section>
  );
}

// Projeção: lançamentos já gerados + contratos ativos + fixos, para os próximos 6 meses
function Projecao({ businesses }) {
  const cur = today().slice(0, 7);
  const months = [0, 1, 2, 3, 4, 5].map((i) => addMonths(cur, i));
  const [d, setD] = useState(null);
  const [open, setOpen] = useState(cur);
  useEffect(() => {
    Promise.all([transactionsBetween(`${addMonths(cur, -1)}-01`, monthEnd(months[5])), list('contracts'), list('clients')]).then(([txs, contracts, clients]) => setD({ txs, contracts, clients }));
  }, []);
  if (!d) return <p className="muted">Carregando…</p>;
  const biz = (id) => businesses.find((b) => b.id === id);
  const cname = (id) => d.clients.find((c) => c.id === id)?.name;
  const items = (m) => {
    const out = d.txs.filter((t) => t.due_date.startsWith(m)).map((t) => ({ ...t, real: true }));
    for (const c of d.contracts.filter((c) => c.status === 'ativo')) {
      const sM = (c.start_date || cur).slice(0, 7), eM = c.end_date ? c.end_date.slice(0, 7) : '9999-12';
      if (m < sM || m > eM) continue;
      if (c.recurrence === 'unico' && m !== sM) continue;
      if (c.recurrence === 'anual' && m.slice(5) !== sM.slice(5)) continue;
      if (out.some((t) => t.contract_id === c.id)) continue;
      out.push({ id: 'k' + c.id + m, business_id: c.business_id, type: 'receita', description: `${cname(c.client_id) || ''} · ${c.title.trim()}`, amount: c.value, due_date: `${m}-${String(c.due_day || 10).padStart(2, '0')}`, status: 'previsto' });
    }
    const series = {};
    for (const t of d.txs.filter((t) => t.recurrence === 'mensal' && !t.contract_id && t.due_date.slice(0, 7) < m)) {
      const k = t.business_id + t.type + t.description;
      if (!series[k] || series[k].due_date < t.due_date) series[k] = t;
    }
    for (const t of Object.values(series)) {
      if (out.some((x) => x.business_id === t.business_id && x.type === t.type && x.description === t.description)) continue;
      out.push({ ...t, id: 'f' + t.id + m, due_date: `${m}-${t.due_date.slice(8)}`, status: 'previsto', real: false });
    }
    return out.sort((a, b) => a.due_date.localeCompare(b.due_date));
  };
  const sum = (arr, type) => arr.filter((t) => t.type === type).reduce((s, t) => s + Number(t.amount), 0);
  let acc = 0;
  const rows = months.map((m) => { const its = items(m); const r = sum(its, 'receita'), p = sum(its, 'despesa'); acc += r - p; return { m, its, r, p, saldo: r - p, acc }; });
  const max = Math.max(1, ...rows.flatMap((x) => [x.r, x.p]));
  return (
    <>
      <section className="panel">
        <div className="panel-head"><h2>Próximos 6 meses</h2><span className="muted small">Contratos ativos, lançamentos e custos fixos</span></div>
        <div className="table-wrap"><table>
          <thead><tr><th>Mês</th><th className="num">Entradas</th><th className="num">Saídas</th><th className="num">Saldo do mês</th><th className="num">Acumulado</th><th style={{ width: '30%' }} /></tr></thead>
          <tbody>{rows.map((x) => (
            <tr key={x.m} className={'clickable' + (open === x.m ? ' sel' : '')} onClick={() => setOpen(x.m)}>
              <td><b>{monthLabel(x.m)}</b></td>
              <td className="num pos">{brl(x.r)}</td>
              <td className="num neg">{brl(x.p)}</td>
              <td className={'num ' + (x.saldo >= 0 ? 'pos' : 'neg')}>{brl(x.saldo)}</td>
              <td className={'num ' + (x.acc >= 0 ? '' : 'neg')}>{brl(x.acc)}</td>
              <td><div className="proj-bar"><i className="r" style={{ width: `${(x.r / max) * 100}%` }} /><i className="p" style={{ width: `${(x.p / max) * 100}%` }} /></div></td>
            </tr>
          ))}</tbody>
        </table></div>
      </section>
      {(() => { const x = rows.find((r) => r.m === open); return (
        <section className="panel">
          <div className="panel-head"><h2>{monthLabel(open)}</h2><span className="muted small">{x.its.length} lançamento(s)</span></div>
          {x.its.length === 0 ? <p className="muted pad">Nada previsto.</p> : (
            <ul className="due-list">{x.its.map((t) => (
              <li key={t.id}>
                <i className="dot" style={{ background: biz(t.business_id)?.color }} />
                <div><b>{t.description}</b><span>{biz(t.business_id)?.name} · {dateBR(t.due_date)}{t.status === 'pago' ? ' · já pago' : !t.real ? ' · previsão' : ''}</span></div>
                <strong className={t.type === 'receita' ? 'pos' : 'neg'}>{t.type === 'receita' ? '+' : '−'} {brl(t.amount)}</strong>
                <span />
              </li>
            ))}</ul>
          )}
        </section>
      ); })()}
    </>
  );
}
