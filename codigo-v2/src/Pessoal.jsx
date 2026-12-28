import { useEffect, useState } from 'react';
import { Crud } from './ui.jsx';
import { Kpi, Tabs, MonthNav, Progress, usePayDialog } from './parts.jsx';
import CustosFixos from './CustosFixos.jsx';
import { list, save, transactionsBetween, utmifyBetween } from './db.js';
import { summarize } from './metrics.js';
import { brl, pct, dateBR, today, monthEnd, monthLabel, PERSONAL_CATEGORIES } from './config.js';

const TABS = [['visao', 'Visão do mês'], ['fixos', 'Gastos fixos'], ['gastos', 'Gastos do mês']];
const total = (rows) => rows.reduce((s, t) => s + Number(t.amount), 0);

export default function Pessoal({ businesses, tab, go }) {
  const active = TABS.some(([k]) => k === tab) ? tab : 'visao';
  const [month, setMonth] = useState(today().slice(0, 7));
  return (
    <div className="ws">
      <div className="ws-head"><div><p className="eyebrow">Fora do resultado dos negócios</p><h1>Pessoal</h1></div></div>
      <Tabs items={TABS} active={active} onPick={(k) => go(`pessoal/${k}`)} />
      {active === 'visao' && <Visao businesses={businesses} month={month} setMonth={setMonth} go={go} />}
      {active === 'fixos' && <CustosFixos scope="pessoal" />}
      {active === 'gastos' && <Gastos month={month} setMonth={setMonth} />}
    </div>
  );
}

function Visao({ businesses, month, setMonth, go }) {
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [v, setV] = useState(0);
  const [dlg, ask] = usePayDialog();
  useEffect(() => {
    let on = true;
    const from = `${month}-01`, to = monthEnd(month);
    const auto = businesses.some((b) => b.auto_source);
    Promise.all([list('personal_transactions', {}, 'due_date'), transactionsBetween(from, to), auto ? utmifyBetween(from, to) : []])
      .then(([p, txs, utm]) => on && setD({ month, p: p.filter((t) => t.due_date.startsWith(month)), txs, utm })).catch((e) => on && setErr(e.message));
    return () => { on = false; };
  }, [month, v, businesses]);
  if (err) return <p className="error">{err}</p>;
  if (!d) return <p className="muted">Carregando…</p>;

  const real = summarize(businesses, d.txs, d.utm).total;
  const prev = summarize(businesses, d.txs.map((t) => ({ ...t, status: 'pago' })), d.utm).total;
  const gasto = total(d.p), pago = total(d.p.filter((t) => t.status === 'pago'));
  const abertos = d.p.filter((t) => t.status === 'previsto');
  const rows = [
    ['Lucro dos negócios', real.lucro, prev.lucro],
    ['(−) Investimentos', real.investimento, prev.investimento],
    ['(−) Gastos pessoais', pago, gasto],
  ];
  const sobra = [real.lucro - real.investimento - pago, prev.lucro - prev.investimento - gasto];
  // O que os negócios precisam gerar, depois de anúncios e custos variáveis, para pagar fixos e vida pessoal
  const precisa = prev.fixo + gasto;
  const gerou = real.receita - real.variavel;
  const falta = Math.max(0, precisa - gerou);
  const cats = Object.entries(d.p.reduce((g, t) => { const k = t.category || 'Outros'; g[k] = (g[k] || 0) + Number(t.amount); return g; }, {})).sort((a, b) => b[1] - a[1]);
  const pay = async (x) => { const r = await ask({ type: 'despesa', title: x.description, amount: x.amount, due: x.due_date, notes: x.notes }); if (!r) return; try { await save('personal_transactions', { id: x.id, status: 'pago', paid_at: r.paid_at, notes: r.notes || null }); setV((n) => n + 1); } catch (e) { setErr(e.message); } };
  const tone = (n) => (n >= 0 ? 'pos' : 'neg');

  return (
    <>
      {dlg}
      <div className="toolbar-line"><MonthNav value={month} onChange={setMonth} /></div>
      <div className="kpis">
        <Kpi label="Gastos do mês" value={brl(gasto)} sub={`${d.p.length} conta(s)`} tone="cost" />
        <Kpi label="Já pago" value={brl(pago)} sub={gasto ? `${pct(pago / gasto)} do mês` : 'Nada lançado'} />
        <Kpi label="Falta pagar" value={brl(gasto - pago)} sub={`${abertos.length} em aberto`} />
        <Kpi label="Sobra prevista" value={brl(sobra[1])} sub="Negócios menos pessoal" tone={tone(sobra[1])} />
      </div>
      <div className="cc-grid eq">
        <section className="panel">
          <div className="panel-head"><h2>Os negócios pagam a sua vida?</h2><span className="muted small">{monthLabel(month)}</span></div>
          <div className="table-wrap"><table className="dre">
            <thead><tr><th /><th className="num">Até agora</th><th className="num">Previsto</th></tr></thead>
            <tbody>
              {rows.map(([l, a, b]) => <tr key={l}><td>{l}</td><td className="num">{brl(a)}</td><td className="num">{brl(b)}</td></tr>)}
              <tr className="total"><td>= Sobra no mês</td>{sobra.map((s, i) => <td key={i} className={'num ' + tone(s)}>{brl(s)}</td>)}</tr>
            </tbody>
          </table></div>
          <p className="muted small mx pb">Até agora: só o que foi recebido e pago. Previsto: soma as contas em aberto do mês. Vendas de infoprodutos e anúncios entram só até o último dia atualizado.</p>
        </section>
        <section className="panel">
          <div className="panel-head"><h2>Quanto preciso faturar</h2><span className="muted small">{monthLabel(month)}</span></div>
          <div className="mx pb need">
            <strong>{brl(precisa)}</strong>
            <p className="muted small">livres, já descontados anúncios e custos variáveis, para pagar {brl(prev.fixo)} de custos fixos dos negócios e {brl(gasto)} pessoais.</p>
            <Progress value={Math.max(0, gerou)} target={precisa} color={falta ? 'var(--amber)' : 'var(--green)'} />
            <p>{precisa === 0 ? 'Cadastre seus custos fixos para ver a meta.' : <>Gerado até agora: <b>{brl(gerou)}</b>. {falta ? <>Faltam <b className="neg">{brl(falta)}</b>.</> : <b className="pos">Mês coberto.</b>}</>}</p>
          </div>
        </section>
      </div>
      <div className="cc-grid eq">
        <section className="panel">
          <div className="panel-head"><h2>A pagar</h2><button className="link" onClick={() => go('pessoal/gastos')}>Ver todos</button></div>
          {abertos.length === 0 ? <p className="muted pad">Nada em aberto.</p> : <ul className="due-list">{abertos.slice(0, 8).map((x) => (
            <li key={x.id} className={x.due_date < today() ? 'late' : ''}><i className="dot" style={{ background: 'var(--amber)' }} /><div><b>{x.description}</b><span>{x.category || 'Outros'} · {dateBR(x.due_date)}</span></div><strong className="neg">{brl(x.amount)}</strong><button className="link" onClick={() => pay(x)}>Pago</button></li>
          ))}</ul>}
        </section>
        <section className="panel">
          <div className="panel-head"><h2>Por categoria</h2><span className="muted small">{brl(gasto)}</span></div>
          {cats.length === 0 ? <p className="muted pad">Nada lançado no mês.</p> : <ul className="ops rank">{cats.map(([k, n]) => (
            <li key={k}><span>{k}</span><div className="share wide"><i style={{ width: `${(n / (cats[0][1] || 1)) * 100}%`, background: 'var(--amber)' }} /></div><b>{brl(n)}</b><small className="muted">{pct(gasto ? n / gasto : 0)}</small></li>
          ))}</ul>}
        </section>
      </div>
    </>
  );
}

function Gastos({ month, setMonth }) {
  const [dlg, ask] = usePayDialog();
  const fields = [
    { key: 'description', label: 'Descrição', required: true, full: true, placeholder: 'Ex.: Mercado, farmácia, fatura do cartão' },
    { key: 'category', label: 'Categoria', type: 'select', required: true, options: PERSONAL_CATEGORIES.map((c) => [c, c]) },
    { key: 'amount', label: 'Valor (R$)', type: 'money', required: true },
    { key: 'due_date', label: 'Data ou vencimento', type: 'date', required: true },
    { key: 'status', label: 'Status', type: 'select', required: true, options: [['pago', 'Pago'], ['previsto', 'A pagar']], onSet: (v, s) => ({ paid_at: v === 'pago' ? s.paid_at || today() : null }) },
    { key: 'paid_at', label: 'Pago em', type: 'date', show: (r) => r.status === 'pago' },
    { key: 'notes', label: 'Observação', type: 'textarea', full: true },
  ];
  const columns = [
    { key: 'due_date', label: 'Data', type: 'date' },
    { key: 'description', label: 'Gasto', render: (r) => <><b>{r.description}</b>{r.fixed_cost_id && <span className="tag">fixo</span>}<br /><span className="muted small">{r.category}</span>{r.notes && <small className="obs">{r.notes}</small>}</> },
    { key: 'status', label: 'Status', render: (r) => r.status === 'pago' ? <span className="pill ok">Pago {dateBR(r.paid_at)}</span> : <span className={'pill ' + (r.due_date < today() ? 'neg' : 'warn')}>{r.due_date < today() ? 'Vencido' : 'A pagar'}</span> },
    { key: 'amount', label: 'Valor', type: 'money' },
  ];
  return (
    <>
      {dlg}
      <div className="toolbar-line"><MonthNav value={month} onChange={setMonth} /></div>
      <Crud table="personal_transactions" item="gasto" title={`Gastos de ${monthLabel(month).toLowerCase()}`} newLabel="+ Novo gasto" fields={fields} columns={columns} emptyText="Nenhum gasto neste mês."
        defaults={{ category: '', status: 'pago', paid_at: today(), due_date: month === today().slice(0, 7) ? today() : `${month}-01` }}
        onSaved={(r) => { if (!r.due_date.startsWith(month)) setMonth(r.due_date.slice(0, 7)); }}
        filterRows={(rows) => rows.filter((r) => r.due_date.startsWith(month)).sort((a, b) => a.due_date.localeCompare(b.due_date))}
        rowActions={(r, refresh) => r.status === 'previsto' && <button className="link green" onClick={async () => { const x = await ask({ type: 'despesa', title: r.description, amount: r.amount, due: r.due_date, notes: r.notes }); if (!x) return; await save('personal_transactions', { id: r.id, status: 'pago', paid_at: x.paid_at, notes: x.notes || null }); refresh(); }}>Pago</button>} />
    </>
  );
}
