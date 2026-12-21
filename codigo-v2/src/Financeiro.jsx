import { useEffect, useState } from 'react';
import { transactionsBetween, utmifyBetween, save } from './db.js';
import { summarize, monthlySeries } from './metrics.js';
import { Kpi, Tabs, Ledger, Bars, Legend } from './parts.jsx';
import { brl, pct, dateBR, today, lastMonths, monthLabel, monthEnd } from './config.js';

const TABS = [['visao', 'Visão geral'], ['receber', 'Contas a receber'], ['pagar', 'Contas a pagar'], ['extrato', 'Extrato'], ['dre', 'DRE']];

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
  if (!d) return <p className="muted">Carregando…</p>;
  const mTx = d.txs.filter((t) => t.due_date.startsWith(month));
  const s = summarize(businesses, mTx, d.utm.filter((u) => u.date.startsWith(month)), today());
  const t = s.total;
  const series = monthlySeries(businesses, months, d.txs, d.utm);
  const open = (type) => d.txs.filter((x) => x.type === type && x.status === 'previsto').sort((a, b) => a.due_date.localeCompare(b.due_date)).slice(0, 6);
  const vencidos = d.txs.filter((x) => x.status === 'previsto' && x.due_date < today());
  const biz = (id) => businesses.find((b) => b.id === id);
  const pay = async (x) => { await save('transactions', { id: x.id, status: 'pago', paid_at: today() }); reload(); };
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
