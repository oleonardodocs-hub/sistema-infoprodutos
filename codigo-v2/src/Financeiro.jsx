import { useEffect, useMemo, useState } from 'react';
import { AreaChart, Sparkline, Gauge, Donut, BarPairs, Delta } from './charts.jsx';
import { transactionsBetween, utmifyBetween, save, list, utmifyBreakdown } from './db.js';
import { summarize, monthlySeries } from './metrics.js';
import { Kpi, Tabs, Ledger, Bars, Legend, usePayDialog, MonthNav } from './parts.jsx';
import { brl, brlShort, pct, dateBR, today, lastMonths, monthLabel, monthEnd, addMonths, countryLabel, GERAL, bizOf } from './config.js';
import CustosFixos from './CustosFixos.jsx';
import { dueIn, billOf } from './custos.js';

const TABS = [['visao', 'Visão geral'], ['receber', 'Contas a receber'], ['pagar', 'Contas a pagar'], ['fixos', 'Custos fixos'], ['extrato', 'Extrato'], ['projecao', 'Projeção'], ['dre', 'DRE']];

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
      {active === 'fixos' && <CustosFixos scope="negocio" businesses={businesses} />}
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

const RANGES = [['1M', 1], ['3M', 3], ['6M', 6], ['12M', 12]];
const METRICS = [['lucro', 'Lucro'], ['receita', 'Faturamento'], ['custo', 'Custos']];

function Visao({ businesses, go }) {
  return <FinDash businesses={businesses} go={go} ranking={(ctx) => <BizRanking {...ctx} businesses={businesses} go={go} />} />;
}

// Painel financeiro reutilizável. scope = negócio (ou null para todos).
export function FinDash({ businesses, scope, go, ranking, extraKpis }) {
  const realCur = today().slice(0, 7);
  const [cur, setCur] = useState(realCur);
  const future = cur > realCur;
  const [range, setRange] = useState('6M');
  const [metric, setMetric] = useState('lucro');
  const months24 = useMemo(() => Array.from({ length: 24 }, (_, i) => addMonths(cur, i - 23)), [cur]);
  const from = `${months24[0]}-01`;
  const ahead = new Date(Date.now() + 20 * 864e5).toISOString().slice(0, 10);
  const to = [ahead, monthEnd(cur), monthEnd(realCur)].sort().pop();
  const [d, reload] = useData(businesses, from, to);
  const [dlg, ask] = usePayDialog();
  if (!d) return <p className="muted">Carregando…</p>;

  // meses futuros entram como previsto (tratados como realizados só para o cálculo)
  const paid = d.txs.map((t) => (t.due_date.slice(0, 7) > realCur ? { ...t, status: 'pago' } : t)).filter((t) => t.status === 'pago');
  const pick = (s) => (scope ? s.by[scope.id] : s.total);
  const monthSum = (m, bid) => {
    const s = summarize(businesses, paid.filter((t) => t.due_date.startsWith(m)), d.utm.filter((u) => u.date.startsWith(m)));
    return bid ? s.by[bid] : pick(s);
  };
  const per = Object.fromEntries(months24.map((m) => [m, monthSum(m)]));
  const n = RANGES.find(([k]) => k === range)[1];
  const curM = months24.slice(-n), prevM = months24.slice(-2 * n, -n);
  // No 1M, compara com o mês anterior até o mesmo dia (comparação justa)
  const dayN = today().slice(8);
  const prevPartial = (() => { const pm = months24[22]; const lim = `${pm}-${dayN}`; return pick(summarize(businesses, paid.filter((t) => t.due_date.startsWith(pm) && t.due_date <= lim), d.utm.filter((u) => u.date.startsWith(pm) && u.date <= lim))); })();
  const agg = (ms, k) => (n === 1 && cur === realCur && ms.length === 1 && ms[0] === months24[22] ? prevPartial[k] : ms.reduce((s, m) => s + per[m][k], 0));
  const val = (k, ms) => k === 'margem' ? (agg(ms, 'receita') ? agg(ms, 'lucro') / agg(ms, 'receita') : 0) : agg(ms, k);

  // dados do gráfico principal
  let chart;
  if (n === 1) {
    const days = cur === realCur ? Number(today().slice(8)) : Number(monthEnd(cur).slice(8));
    let acc = 0;
    chart = Array.from({ length: days }, (_, i) => {
      const day = `${cur}-${String(i + 1).padStart(2, '0')}`;
      const s = pick(summarize(businesses, paid.filter((t) => t.due_date === day), d.utm.filter((u) => u.date === day)));
      acc += s[metric];
      return { label: String(i + 1).padStart(2, '0'), full: dateBR(day), value: acc };
    });
  } else {
    chart = curM.map((m) => ({ label: monthLabel(m).slice(0, 3), full: monthLabel(m), value: per[m][metric] }));
  }
  const heroCur = val(metric, curM), heroPrev = val(metric, prevM);
  const color = metric === 'custo' ? 'var(--amber)' : metric === 'receita' ? 'var(--blue)' : 'var(--cyan)';
  const last12 = months24.slice(-12);

  // saúde: recebido do previsto no mês
  const inScope = (t) => !scope || t.business_id === scope.id;
  const mTx = d.txs.filter((t) => inScope(t) && t.due_date.startsWith(cur));
  const recPrev = mTx.filter((t) => t.type === 'receita').reduce((s, t) => s + Number(t.amount), 0);
  const recOk = mTx.filter((t) => t.type === 'receita' && t.status === 'pago').reduce((s, t) => s + Number(t.amount), 0);
  const vencidos = d.txs.filter((t) => inScope(t) && t.status === 'previsto' && t.due_date < today() && t.due_date.startsWith(cur));

  // composição de custos no período
  const comp = (k) => curM.reduce((s, m) => s + per[m][k], 0);
  const ads = comp('ads');
  const parts = [
    { label: 'Fixos', value: comp('fixo'), color: 'var(--blue)' },
    { label: 'Operacionais', value: comp('variavel') - ads, color: 'var(--cyan)' },
    { label: 'Anúncios', value: ads, color: '#a78bfa' },
    { label: 'Investimentos', value: comp('investimento'), color: 'var(--amber)' },
  ];
  const custoTotal = parts.reduce((s, p) => s + p.value, 0);

  const biz = (id) => bizOf(businesses, id);
  const open = (type) => d.txs.filter((x) => inScope(x) && x.type === type && x.status === 'previsto' && (cur === realCur ? x.due_date <= ahead : x.due_date.startsWith(cur))).sort((a, b) => a.due_date.localeCompare(b.due_date)).slice(0, 6);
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
  const kpis = [
    ['Faturamento', 'receita', 'var(--blue)', false],
    ['Custos', 'custo', 'var(--amber)', true],
    ['Lucro', 'lucro', 'var(--green)', false],
  ];

  return (
    <div className="fin">
      {dlg}
      <div className="toolbar-line"><MonthNav value={cur} onChange={setCur} /></div>
      <section className="panel fin-hero">
        <div className="fin-hero-top">
          <div>
            <div className="seg small">{METRICS.map(([k, l]) => <button key={k} className={metric === k ? 'on' : ''} onClick={() => setMetric(k)}>{l}</button>)}</div>
            <span className="fin-hero-label">{METRICS.find(([k]) => k === metric)[1]}{future ? ' previsto' : ''} · {n === 1 ? monthLabel(cur) : `${n} meses até ${monthLabel(cur).toLowerCase()}`}</span>
            <strong className={'fin-hero-num ' + (metric === 'lucro' && heroCur < 0 ? 'neg' : '')}>{brl(heroCur)}</strong>
            <span className="fin-hero-sub"><Delta cur={heroCur} prev={heroPrev} invert={metric === 'custo'} /> <span className="muted">vs {n === 1 ? (cur === realCur ? `mesmo período de ${monthLabel(months24[22]).split(' ')[0].toLowerCase()}` : monthLabel(months24[22]).toLowerCase()) : `${n} meses anteriores`}</span></span>
          </div>
          <div className="range">{RANGES.map(([k]) => <button key={k} className={range === k ? 'on' : ''} onClick={() => setRange(k)}>{k}</button>)}</div>
        </div>
        <AreaChart data={chart} color={color} />
      </section>

      <div className="fin-kpis">
        {kpis.map(([l, k, c, inv]) => (
          <div key={k} className="fkpi">
            <div className="fkpi-top"><span>{l}</span><Delta cur={val(k, curM)} prev={val(k, prevM)} invert={inv} /></div>
            <strong className={k === 'lucro' && val(k, curM) < 0 ? 'neg' : ''}>{brl(val(k, curM))}</strong>
            <Sparkline values={last12.map((m) => per[m][k])} color={c} />
          </div>
        ))}
        <div className="fkpi">
          <div className="fkpi-top"><span>Margem</span><Delta cur={val('margem', curM)} prev={val('margem', prevM)} /></div>
          <strong>{pct(val('margem', curM))}</strong>
          <Sparkline values={last12.map((m) => (per[m].receita ? per[m].lucro / per[m].receita : 0))} color="#a78bfa" />
        </div>
      </div>

      <div className="fin-row3">
        <section className="panel">
          <div className="panel-head"><h2>Entradas x saídas</h2><div className="legend"><span><i className="sw" style={{ background: 'var(--cyan)' }} />Entradas</span><span><i className="sw cost" />Saídas</span></div></div>
          <div className="mx pb"><BarPairs data={months24.slice(-6).map((m) => ({ label: monthLabel(m).slice(0, 3), a: per[m].receita, b: per[m].custo + per[m].investimento }))} /></div>
        </section>
        <section className="panel">
          <div className="panel-head"><h2>Para onde vai o dinheiro</h2><span className="muted small">{n === 1 ? 'no mês' : `${n} meses`}</span></div>
          <div className="mx pb">{custoTotal > 0 ? <Donut parts={parts} center={brlShort(custoTotal)} sub="em saídas" /> : <p className="muted">Sem saídas no período.</p>}</div>
        </section>
        <section className="panel">
          <div className="panel-head"><h2>Saúde de {monthLabel(cur).split(' ')[0].toLowerCase()}</h2>{vencidos.length > 0 && <span className="pill neg">{vencidos.length} vencido(s)</span>}</div>
          <div className="mx pb"><Gauge value={recPrev ? recOk / recPrev : 0} label="do previsto já recebido" sub={`${brl(recOk)} de ${brl(recPrev)}`} /></div>
        </section>
      </div>

      {extraKpis}
      {ranking && ranking({ curM, prevM, months24, paid, d, cur, monthSum, scope })}

      {!scope && <div className="cc-grid two eq">
        <section className="panel"><div className="panel-head"><h2>A receber{cur !== realCur ? ` · ${monthLabel(cur).split(' ')[0].toLowerCase()}` : ''}</h2><button className="link" onClick={() => go('financeiro/receber')}>Ver todas</button></div><List rows={open('receita')} type="receita" /></section>
        <section className="panel"><div className="panel-head"><h2>A pagar{cur !== realCur ? ` · ${monthLabel(cur).split(' ')[0].toLowerCase()}` : ''}</h2><button className="link" onClick={() => go('financeiro/pagar')}>Ver todas</button></div><List rows={open('despesa')} type="despesa" /></section>
      </div>}
    </div>
  );
}

function BizRanking({ businesses: all, go, curM, prevM, months24, monthSum }) {
  // Custos gerais só aparecem quando existem
  const businesses = months24.some((m) => monthSum(m, 'geral').custo || monthSum(m, 'geral').receita) ? [...all, GERAL] : all;
  return (
      <section className="panel">
        <div className="panel-head"><h2>Por negócio</h2><button className="link" onClick={() => go('financeiro/dre')}>Ver DRE</button></div>
        <div className="table-wrap"><table className="biz-table">
          <thead><tr><th>Negócio</th><th className="num">Faturamento</th><th className="num">Custos</th><th className="num">Lucro</th><th className="num">Margem</th><th>Últimos 6 meses</th><th className="num">Variação</th></tr></thead>
          <tbody>{businesses.map((b) => {
            const bm = (ms, k) => ms.reduce((s, m) => s + monthSum(m, b.id)[k], 0);
            const r = bm(curM, 'receita'), c = bm(curM, 'custo'), l = r - c;
            return (
              <tr key={b.id}>
                <td><span className="biz-chip"><i className="dot" style={{ background: b.color }} /><b>{b.name}</b></span></td>
                <td className="num">{brl(r)}</td>
                <td className="num">{brl(c)}</td>
                <td className={'num ' + (l >= 0 ? 'pos' : 'neg')}>{brl(l)}</td>
                <td className="num">{pct(r ? l / r : 0)}</td>
                <td style={{ width: 150 }}><Sparkline values={months24.slice(-6).map((m) => monthSum(m, b.id).lucro)} color={b.color} height={30} /></td>
                <td className="num"><Delta cur={l} prev={bm(prevM, 'receita') - bm(prevM, 'custo')} /></td>
              </tr>
            );
          })}</tbody>
        </table></div>
      </section>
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
  const g = s.by.geral;
  const cols = [...businesses.map((b) => [b.name, s.by[b.id], b.color]), ...(g.receita || g.custo || g.investimento ? [['Geral', g, GERAL.color]] : []), ['Total', s.total]];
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
    Promise.all([transactionsBetween(`${addMonths(cur, -1)}-01`, monthEnd(months[5])), list('contracts'), list('clients'), list('fixed_costs', { scope: 'negocio' })]).then(([txs, contracts, clients, costs]) => setD({ txs, contracts, clients, costs }));
  }, []);
  if (!d) return <p className="muted">Carregando…</p>;
  const biz = (id) => bizOf(businesses, id);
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
    for (const c of d.costs) {
      const due = dueIn(c, m);
      if (!due || due < today() || out.some((t) => t.fixed_cost_id === c.id)) continue;
      out.push({ ...billOf(c, due), id: 'c' + c.id + m });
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

/* ---------- Rankings específicos de cada área ---------- */
export function ClientRanking({ scope, clients = [], curM, prevM, months24, paid, d }) {
  const inM = (ms) => (t) => ms.some((m) => t.due_date.startsWith(m));
  const rec = (cid, ms) => paid.filter((t) => t.business_id === scope.id && t.type === 'receita' && t.client_id === cid && inM(ms)(t)).reduce((s, t) => s + Number(t.amount), 0);
  const total = paid.filter((t) => t.business_id === scope.id && t.type === 'receita' && inM(curM)(t)).reduce((s, t) => s + Number(t.amount), 0);
  const late = (cid) => d.txs.filter((t) => t.client_id === cid && t.status === 'previsto' && t.type === 'receita' && t.due_date < today()).length;
  const rows = clients.map((c) => ({ c, r: rec(c.id, curM), p: rec(c.id, prevM), l: late(c.id) })).filter((x) => x.r || x.l || x.c.status === 'ativo').sort((a, b) => b.r - a.r);
  return (
    <section className="panel">
      <div className="panel-head"><h2>Por cliente</h2><span className="muted small">faturamento recebido no período</span></div>
      {rows.length === 0 ? <p className="muted pad">Nenhum cliente ainda.</p> : (
        <div className="table-wrap"><table className="biz-table">
          <thead><tr><th>Cliente</th><th className="num">Faturamento</th><th className="num">Participação</th><th>Últimos 6 meses</th><th>Pagamentos</th><th className="num">Variação</th></tr></thead>
          <tbody>{rows.map(({ c, r, p, l }) => (
            <tr key={c.id}>
              <td><b>{c.name}</b></td>
              <td className="num">{brl(r)}</td>
              <td className="num"><div className="share"><i style={{ width: `${total ? (r / total) * 100 : 0}%` }} /><span>{pct(total ? r / total : 0)}</span></div></td>
              <td style={{ width: 150 }}><Sparkline values={months24.slice(-6).map((m) => rec(c.id, [m]))} color="var(--blue)" height={30} /></td>
              <td>{l ? <span className="pill neg">{l} vencido(s)</span> : <span className="pill ok">Em dia</span>}</td>
              <td className="num"><Delta cur={r} prev={p} /></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </section>
  );
}

export function InfoRanking({ curM, from: f, to: t }) {
  const from = f || `${curM[0]}-01`, to = t || monthEnd(curM[curM.length - 1]);
  const [data, setData] = useState(null);
  useEffect(() => { Promise.all([utmifyBreakdown('country', from, to), utmifyBreakdown('product', from, to)]).then(([c, p]) => setData({ c, p })); }, [from, to]);
  const Table = ({ title, rows, label }) => {
    const max = Math.max(1, ...rows.map((r) => r.orders));
    return (
      <section className="panel">
        <div className="panel-head"><h2>{title}</h2><span className="muted small">pedidos no período</span></div>
        {rows.length === 0 ? <p className="muted pad">Sem vendas no período.</p> : (
          <ul className="ops rank">{rows.slice(0, 8).map((r) => (
            <li key={r.key}><span>{label(r.key)}</span><div className="share wide"><i style={{ width: `${(r.orders / max) * 100}%` }} /></div><b>{r.orders}</b>{r.revenue > 0 && <small className="muted">{brlShort(r.revenue)}</small>}</li>
          ))}</ul>
        )}
      </section>
    );
  };
  if (!data) return <p className="muted">Carregando…</p>;
  return <div className="cc-grid eq"><Table title="Por país" rows={data.c} label={countryLabel} /><Table title="Por produto" rows={data.p} label={(k) => k} /></div>;
}

export function CostRanking({ scope, curM, paid }) {
  const inM = (t) => curM.some((m) => t.due_date.startsWith(m));
  const group = (type) => {
    const g = {};
    paid.filter((t) => t.business_id === scope.id && t.type === type && inM(t)).forEach((t) => { const k = (t.category || t.description || 'Outros').trim(); g[k] = (g[k] || 0) + Number(t.amount); });
    return Object.entries(g).sort((a, b) => b[1] - a[1]);
  };
  const Block = ({ title, rows, color }) => {
    const tot = rows.reduce((s, [, v]) => s + v, 0);
    return (
      <section className="panel">
        <div className="panel-head"><h2>{title}</h2><span className="muted small">{brl(tot)}</span></div>
        {rows.length === 0 ? <p className="muted pad">Nada no período.</p> : (
          <ul className="ops rank">{rows.slice(0, 8).map(([k, v]) => (
            <li key={k}><span>{k}</span><div className="share wide"><i style={{ width: `${(v / (rows[0][1] || 1)) * 100}%`, background: color }} /></div><b>{brl(v)}</b><small className="muted">{pct(tot ? v / tot : 0)}</small></li>
          ))}</ul>
        )}
      </section>
    );
  };
  return <div className="cc-grid eq"><Block title="Receitas por categoria" rows={group('receita')} color="var(--green)" /><Block title="Custos por categoria" rows={group('despesa')} color="var(--amber)" /></div>;
}
