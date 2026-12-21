import { useEffect, useMemo, useState } from 'react';
import { list, transactionsBetween, utmifyBetween, utmifyCountries, save } from './db.js';
import { summarize, monthlySeries } from './metrics.js';
import { PERIODS, periodRange, lastMonths, brl, brlShort, pct, dateBR, today, STAGES } from './config.js';
import Globe from './Globe.jsx';

function Kpi({ label, value, sub, tone }) {
  return (
    <div className={'kpi ' + (tone || '')}>
      <span className="kpi-label">{label}</span>
      <strong className="kpi-value">{value}</strong>
      {sub && <span className="kpi-sub">{sub}</span>}
    </div>
  );
}

function Bars({ data }) {
  const max = Math.max(1, ...data.flatMap((d) => [d.receita, d.custo]));
  const W = 560, H = 250, pad = 26, bw = (W - pad * 2) / data.length;
  const y = (v) => H - 24 - (v / max) * (H - 44);
  const line = data.map((d, i) => `${pad + bw * i + bw / 2},${y(Math.max(0, d.lucro))}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="bars" role="img" aria-label="Receita e custo por mês">
      {[0.25, 0.5, 0.75, 1].map((g) => <line key={g} x1={pad} x2={W - pad} y1={y(max * g)} y2={y(max * g)} className="grid" />)}
      {data.map((d, i) => {
        const x = pad + bw * i + bw * 0.18, w = bw * 0.3;
        return (
          <g key={d.key}>
            <rect x={x} y={y(d.receita)} width={w} height={H - 24 - y(d.receita)} rx="3" className="b-rev"><title>Receita {brl(d.receita)}</title></rect>
            <rect x={x + w + 3} y={y(d.custo)} width={w} height={H - 24 - y(d.custo)} rx="3" className="b-cost"><title>Custos {brl(d.custo)}</title></rect>
            <text x={pad + bw * i + bw / 2} y={H - 6} className="b-lbl">{d.label}</text>
          </g>
        );
      })}
      <polyline points={line} className="b-line" />
    </svg>
  );
}

export default function CommandCenter({ businesses, go, onNew }) {
  const [tab, setTab] = useState('geral');
  const [period, setPeriod] = useState('mes');
  const [data, setData] = useState(null);
  const [extra, setExtra] = useState(null);
  const [tick, setTick] = useState(0);
  const t0 = today();
  const [from, to] = periodRange(period);
  const months = useMemo(() => lastMonths(6), []);

  useEffect(() => {
    let off = false;
    const lo = from < months[0].from ? from : months[0].from;
    const hi = to > months[5].to ? to : months[5].to;
    const ahead = new Date(Date.now() + 15 * 864e5).toISOString().slice(0, 10);
    const hasAuto = businesses.some((b) => b.auto_source === 'utmify');
    Promise.all([
      transactionsBetween(lo, hi > ahead ? hi : ahead),
      hasAuto ? utmifyBetween(lo, hi) : [],
      hasAuto ? utmifyCountries(from, to) : [],
    ]).then(([txs, utm, countries]) => !off && setData({ txs, utm, countries })).catch((e) => !off && setData({ error: e.message }));
    return () => { off = true; };
  }, [from, to, businesses, tick]);

  useEffect(() => {
    Promise.all(['clients', 'contracts', 'assets', 'deals', 'tasks'].map((t) => list(t))).then(([clients, contracts, assets, deals, tasks]) =>
      setExtra({ clients, contracts, assets, deals, tasks }));
  }, [businesses]);

  const sel = tab === 'geral' ? null : businesses.find((b) => b.id === tab) || null;

  const inPeriod = data && !data.error ? data.txs.filter((x) => x.due_date >= from && x.due_date <= to) : [];
  const utmPeriod = data && !data.error ? data.utm.filter((x) => x.date >= from && x.date <= to) : [];
  const sum = data && !data.error ? summarize(businesses, inPeriod, utmPeriod, t0) : null;
  const m = sum ? (sel ? sum.by[sel.id] : sum.total) : null;
  const series = data && !data.error ? monthlySeries(businesses, months, data.txs, data.utm, sel?.id, t0) : [];

  const ahead = new Date(Date.now() + 15 * 864e5).toISOString().slice(0, 10);
  const upcoming = data && !data.error ? data.txs.filter((x) => x.status === 'previsto' && x.due_date <= ahead && (!sel || x.business_id === sel.id)).slice(0, 8) : [];
  const overdueAll = data && !data.error ? data.txs.filter((x) => x.status === 'previsto' && x.due_date < t0 && (!sel || x.business_id === sel.id)) : [];
  const bName = (id) => businesses.find((b) => b.id === id)?.name || '';
  const bColor = (id) => businesses.find((b) => b.id === id)?.color || '#1fa8ff';

  const ops = useMemo(() => {
    if (!extra) return null;
    const f = (arr) => (sel ? arr.filter((r) => r.business_id === sel.id) : arr);
    const contracts = f(extra.contracts).filter((c) => c.status === 'ativo');
    const mrr = contracts.filter((c) => c.recurrence === 'mensal').reduce((s, c) => s + Number(c.value), 0);
    const deals = f(extra.deals).filter((d) => !['ganho', 'perdido'].includes(d.stage));
    return {
      clientes: f(extra.clients).filter((c) => c.status === 'ativo').length,
      contratos: contracts.length,
      mrr,
      ativos: f(extra.assets).filter((a) => a.status === 'ativo').length,
      funil: deals.length,
      funilValor: deals.reduce((s, d) => s + Number(d.value), 0),
      tarefas: f(extra.tasks).filter((t) => t.status !== 'feito').length,
      atrasadas: f(extra.tasks).filter((t) => t.status !== 'feito' && t.due_date && t.due_date < t0).length,
      stages: STAGES.slice(0, 4).map(([k, l]) => ({ l, n: deals.filter((d) => d.stage === k).length })),
    };
  }, [extra, sel]);

  const markPaid = async (x) => {
    await save('transactions', { id: x.id, status: 'pago', paid_at: t0 });
    setTick((n) => n + 1);
  };

  const showGlobe = (!sel && businesses.some((b) => b.auto_source)) || sel?.auto_source;

  return (
    <div className="cc">
      <div className="cc-top">
        <nav className="tabs" aria-label="Negócios">
          <button className={!sel ? 'on' : ''} onClick={() => setTab('geral')}>Geral</button>
          {businesses.map((b) => (
            <button key={b.id} className={tab === b.id ? 'on' : ''} onClick={() => setTab(b.id)}>
              <i className="dot" style={{ background: b.color }} />{b.name}
            </button>
          ))}
          <button className="add" onClick={onNew}>+ Negócio</button>
        </nav>
        <select className="period" value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Período">
          {PERIODS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </div>

      <div className="cc-title">
        <div>
          <p className="eyebrow">{sel ? 'Negócio' : 'Visão geral'} · {dateBR(from)} a {dateBR(to)}</p>
          <h1>{sel ? sel.name : 'Centro de Comando'}</h1>
        </div>
        {sel && <button className="btn" onClick={() => go(`n/${sel.id}`)}>Abrir gestão →</button>}
      </div>

      {data?.error ? <p className="error">Erro ao carregar: {data.error}</p> : !m ? <p className="muted">Carregando…</p> : (
        <>
          <div className="kpis">
            <Kpi label="Faturamento" value={brl(m.receita)} sub={`${brl(m.aReceber)} a receber`} tone="rev" />
            <Kpi label="Custos" value={brl(m.custo)} sub={`${brl(m.aPagar)} a pagar`} tone="cost" />
            <Kpi label="Lucro" value={brl(m.lucro)} sub={`Margem ${pct(m.margem)}`} tone={m.lucro >= 0 ? 'pos' : 'neg'} />
            <Kpi label="Projeção do período" value={brl(m.receita + m.aReceber - m.custo - m.aPagar)} sub="Incluindo previstos" />
          </div>

          <div className="cc-grid">
            <section className="panel">
              <div className="panel-head"><h2>Últimos 6 meses</h2>
                <div className="legend"><span><i className="sw rev" />Receita</span><span><i className="sw cost" />Custos</span><span><i className="sw line" />Lucro</span></div>
              </div>
              <Bars data={series} />
            </section>

            {showGlobe ? (
              <section className="panel globe-panel">
                <div className="panel-head"><h2>Vendas por país</h2></div>
                <Globe countries={data.countries} size={260} />
                <ul className="country-list">
                  {data.countries.slice(0, 4).map((c) => <li key={c.country}><span>{c.country}</span><b>{c.orders}</b></li>)}
                  {!data.countries.length && <li className="muted">Sem vendas no período</li>}
                </ul>
              </section>
            ) : (
              <section className="panel">
                <div className="panel-head"><h2>Operação</h2></div>
                <OpsList ops={ops} sel={sel} />
              </section>
            )}
          </div>

          {!sel && (
            <section className="biz-cards">
              {businesses.map((b) => {
                const bm = sum.by[b.id];
                return (
                  <button key={b.id} className="biz-card" style={{ '--c': b.color }} onClick={() => setTab(b.id)}>
                    <div className="biz-head"><i className="dot" style={{ background: b.color }} /><b>{b.name}</b>{b.auto_source && <span className="tag">auto</span>}</div>
                    <div className="biz-nums">
                      <div><span>Faturamento</span><strong>{brlShort(bm.receita)}</strong></div>
                      <div><span>Custos</span><strong>{brlShort(bm.custo)}</strong></div>
                      <div><span>Lucro</span><strong className={bm.lucro >= 0 ? 'pos' : 'neg'}>{brlShort(bm.lucro)}</strong></div>
                    </div>
                    <div className="meter"><i style={{ width: `${Math.min(100, Math.max(0, bm.margem * 100))}%` }} /></div>
                    <span className="biz-foot">Margem {pct(bm.margem)}{bm.vencidos ? ` · ${bm.vencidos} vencido(s)` : ''}</span>
                  </button>
                );
              })}
              {!businesses.length && (
                <button className="biz-card empty" onClick={onNew}><b>+ Cadastrar o primeiro negócio</b><span className="muted">Agência, infoproduto, locação, o que precisar</span></button>
              )}
            </section>
          )}

          <div className="cc-grid two">
            <section className="panel">
              <div className="panel-head"><h2>Próximos vencimentos</h2>{overdueAll.length > 0 && <span className="pill neg">{overdueAll.length} vencido(s)</span>}</div>
              {upcoming.length === 0 ? <p className="muted pad">Nada previsto para os próximos 15 dias.</p> : (
                <ul className="due-list">
                  {upcoming.map((x) => (
                    <li key={x.id} className={x.due_date < t0 ? 'late' : ''}>
                      <i className="dot" style={{ background: bColor(x.business_id) }} />
                      <div><b>{x.description}</b><span>{bName(x.business_id)} · {dateBR(x.due_date)}</span></div>
                      <strong className={x.type === 'receita' ? 'pos' : 'neg'}>{x.type === 'receita' ? '+' : '−'} {brl(x.amount)}</strong>
                      <button className="link" onClick={() => markPaid(x)}>{x.type === 'receita' ? 'Recebido' : 'Pago'}</button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            {showGlobe ? (
              <section className="panel"><div className="panel-head"><h2>Operação</h2></div><OpsList ops={ops} sel={sel} /></section>
            ) : (
              <section className="panel">
                <div className="panel-head"><h2>Funil comercial</h2></div>
                {ops && (
                  <div className="funnel">
                    {ops.stages.map((s, i) => (
                      <div key={s.l} className="f-row"><span>{s.l}</span><div className="f-bar"><i style={{ width: `${Math.max(6, 100 - i * 18)}%`, opacity: s.n ? 1 : 0.35 }}>{s.n}</i></div></div>
                    ))}
                    <p className="muted small">Em aberto: {brl(ops.funilValor)}</p>
                  </div>
                )}
              </section>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function OpsList({ ops }) {
  if (!ops) return <p className="muted pad">Carregando…</p>;
  const items = [
    ['Clientes ativos', ops.clientes], ['Contratos ativos', ops.contratos], ['Recorrência mensal', brl(ops.mrr)],
    ['Ativos instalados', ops.ativos], ['Negócios no funil', `${ops.funil} · ${brlShort(ops.funilValor)}`],
    ['Entregas pendentes', ops.atrasadas ? `${ops.tarefas} (${ops.atrasadas} atrasada${ops.atrasadas > 1 ? 's' : ''})` : ops.tarefas],
  ];
  return <ul className="ops">{items.map(([l, v]) => <li key={l}><span>{l}</span><b>{v}</b></li>)}</ul>;
}
