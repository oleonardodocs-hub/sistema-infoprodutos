import { useEffect, useMemo, useState } from 'react';
import { list, transactionsBetween, utmifyBetween, utmifyCountries, save } from './db.js';
import { summarize, monthlySeries } from './metrics.js';
import { Kpi, Bars, Legend, CountMoney, useCountUp, usePayDialog } from './parts.jsx';
import { PERIODS, periodRange, lastMonths, brl, brlShort, pct, dateBR, today, countryLabel } from './config.js';
import WorldMap from './WorldMap.jsx';

export const bizRoute = (b) => (b.kind === 'agencia' ? 'agencia' : b.kind === 'infoproduto' ? 'infoproduto' : `negocios/${b.id}`);

export default function CommandCenter({ businesses, go, onNew, theme }) {
  const [tab, setTab] = useState('geral');
  const [period, setPeriod] = useState('mes');
  const [data, setData] = useState(null);
  const [clients, setClients] = useState([]);
  const [tick, setTick] = useState(0);
  const [feedIdx, setFeedIdx] = useState(0);
  const [dlg, ask] = usePayDialog();
  const t0 = today();
  const [from, to] = periodRange(period);
  const months = useMemo(() => lastMonths(6), []);

  useEffect(() => {
    let off = false;
    const lo = from < months[0].from ? from : months[0].from;
    const ahead = new Date(Date.now() + 15 * 864e5).toISOString().slice(0, 10);
    const hi = [to, months[5].to, ahead].sort().pop();
    const hasAuto = businesses.some((b) => b.auto_source === 'utmify');
    Promise.all([transactionsBetween(lo, hi), hasAuto ? utmifyBetween(lo, hi) : [], hasAuto ? utmifyCountries(from, to) : []])
      .then(([txs, utm, countries]) => !off && setData({ txs, utm, countries }))
      .catch((e) => !off && setData({ error: e.message }));
    return () => { off = true; };
  }, [from, to, businesses, tick]);
  useEffect(() => { const t = setInterval(() => setFeedIdx((i) => i + 1), 3500); return () => clearInterval(t); }, []);
  useEffect(() => { list('clients').then(setClients).catch(() => {}); }, [businesses]);

  const sel = tab === 'geral' ? null : businesses.find((b) => b.id === tab) || null;
  if (data?.error) return <p className="error">Erro ao carregar: {data.error}</p>;

  const ok = data && !data.error;
  const sum = ok ? summarize(businesses, data.txs.filter((x) => x.due_date >= from && x.due_date <= to), data.utm.filter((x) => x.date >= from && x.date <= to), t0) : null;
  const m = sum ? (sel ? sum.by[sel.id] : sum.total) : null;
  const series = ok ? monthlySeries(businesses, months, data.txs, data.utm, sel?.id) : [];
  const ahead = new Date(Date.now() + 15 * 864e5).toISOString().slice(0, 10);
  const open = ok ? data.txs.filter((x) => x.status === 'previsto' && (!sel || x.business_id === sel.id)) : [];
  const upcoming = open.filter((x) => x.due_date <= ahead).slice(0, 7);
  const overdue = open.filter((x) => x.due_date < t0).length;
  const biz = (id) => businesses.find((b) => b.id === id);

  // Pontos no globo: vendas (UTMify) e clientes ativos
  const points = [];
  if (ok && (!sel || sel.auto_source)) data.countries.forEach((c) => points.push({ country: c.country, n: c.orders, kind: 'venda' }));
  const cc = {};
  clients.filter((c) => c.status === 'ativo' && (!sel || c.business_id === sel.id)).forEach((c) => { cc[c.country] = (cc[c.country] || 0) + 1; });
  Object.entries(cc).forEach(([country, n]) => points.push({ country, n, kind: 'cliente' }));
  const places = {};
  points.forEach((p) => { places[p.country] = places[p.country] || { v: 0, c: 0 }; places[p.country][p.kind === 'venda' ? 'v' : 'c'] += p.n; });

  const mix = sum ? businesses.map((b) => ({ id: b.id, name: b.name, color: b.color, v: Math.max(0, sum.by[b.id].receita) })).filter((x) => x.v > 0) : [];
  const mixTot = mix.reduce((a, x) => a + x.v, 0);
  mix.forEach((x) => { x.p = mixTot ? x.v / mixTot : 0; });
  const feed = [];
  if (ok) {
    if (!sel || sel.auto_source) data.countries.forEach((c) => feed.push({ key: 'v' + c.country, color: 'var(--cyan)', text: `${countryLabel(c.country)} · ${c.orders} venda${c.orders > 1 ? 's' : ''} no período` }));
    data.txs.filter((x) => x.status === 'pago' && x.type === 'receita' && x.due_date >= from && x.due_date <= to && (!sel || x.business_id === sel.id)).slice(-6).reverse()
      .forEach((x) => feed.push({ key: 't' + x.id, color: biz(x.business_id)?.color, text: `${biz(x.business_id)?.name} · recebido ${brl(x.amount)}` }));
    clients.filter((c) => c.started_at && c.started_at >= from && (!sel || c.business_id === sel.id))
      .forEach((c) => feed.push({ key: 'c' + c.id, color: 'var(--green)', text: `Novo cliente · ${c.name} (${countryLabel(c.country)})` }));
  }
  const markPaid = async (x) => { const r = await ask({ type: x.type, title: x.description, amount: x.amount, due: x.due_date, notes: x.notes }); if (!r) return; await save('transactions', { id: x.id, status: 'pago', paid_at: r.paid_at, notes: r.notes || null }); setTick((n) => n + 1); };

  return (
    <div className="cc">
      {dlg}
      <div className="cc-top">
        <nav className="tabs" aria-label="Negócios">
          <button className={!sel ? 'on' : ''} onClick={() => setTab('geral')}>Geral</button>
          {businesses.map((b) => (
            <button key={b.id} className={sel?.id === b.id ? 'on' : ''} onClick={() => setTab(b.id)}><i className="dot" style={{ background: b.color }} />{b.name}</button>
          ))}
        </nav>
        <select className="period" value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Período">
          {PERIODS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </div>

      {!m ? <p className="muted">Carregando…</p> : (
        <>
          <section className="hero">
            <WorldMap points={points} theme={theme} />
            <div className="hero-left glass">
              <p className="eyebrow">{sel ? sel.name : 'Visão geral'}</p>
              <span className="hero-label">Faturamento · {dateBR(from).slice(0, 5)} a {dateBR(to).slice(0, 5)}</span>
              <strong className="hero-num"><CountMoney value={m.receita} /></strong>
              <span className="hero-sub">{brl(m.aReceber)} a receber</span>
              {!sel && mix.length > 0 && (
                <>
                  <span className="hero-label mt">Participação por negócio</span>
                  <div className="mix">{mix.map((x) => <i key={x.id} style={{ width: `${x.p * 100}%`, background: x.color }} title={x.name} />)}</div>
                  <ul className="mix-list">{mix.map((x) => <li key={x.id}><i className="dot" style={{ background: x.color }} /><span>{x.name}</span><b>{pct(x.p)}</b></li>)}</ul>
                </>
              )}
              {sel && <button className="btn mt" onClick={() => go(bizRoute(sel))}>Abrir gestão →</button>}
            </div>
            <div className="hero-feed glass">
              <span className="hero-label"><i className="live" />Atividade</span>
              <ul>{(feed.length > 4 ? [...feed, ...feed].slice(feedIdx % feed.length, (feedIdx % feed.length) + 4) : feed).map((f, i) => (
                <li key={f.key + (feed.length > 4 ? feedIdx : '')} style={{ animationDelay: `${i * 0.08}s` }}><i className="dot" style={{ background: f.color }} /><span>{f.text}</span></li>
              ))}{!feed.length && <li className="muted">Sem movimentações no período</li>}</ul>
            </div>
            <div className="hero-kpis">
              <GlassKpi label="A receber" value={m.aReceber} sub={overdue ? `${overdue} vencido(s)` : "Previsto no período"} tone="rev" icon="↗" />
              <GlassKpi label="Custos" value={m.custo} sub={`${brl(m.aPagar)} a pagar`} tone="cost" icon="↘" />
              <GlassKpi label="Lucro" value={m.lucro} sub={`Margem ${pct(m.margem)}`} tone={m.lucro >= 0 ? 'pos' : 'neg'} icon="◆" />
              <GlassKpi label="Investimentos" value={m.investimento} sub="Equipamentos e implantação" tone="warn" icon="▣" />
            </div>
          </section>

          <section className="panel">
            <div className="panel-head"><h2>Últimos 6 meses</h2><Legend /></div>
            <Bars data={series} />
          </section>

          {!sel && (
            <section className="biz-cards">
              {businesses.map((b) => {
                const bm = sum.by[b.id];
                return (
                  <button key={b.id} className="biz-card" style={{ '--c': b.color }} onClick={() => setTab(b.id)}>
                    <div className="biz-head"><i className="dot" style={{ background: b.color }} /><b>{b.name}</b><span className="tag ghost">{b.kind === 'agencia' ? 'Agência' : b.kind === 'infoproduto' ? 'Infoproduto' : 'Negócio'}</span></div>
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
              {!businesses.length && <button className="biz-card empty" onClick={onNew}><b>+ Cadastrar o primeiro negócio</b><span className="muted">Agência, infoproduto, totem, o que precisar</span></button>}
            </section>
          )}

          <section className="panel">
            <div className="panel-head"><h2>Próximos vencimentos</h2>{overdue > 0 && <span className="pill neg">{overdue} vencido(s)</span>}</div>
            {upcoming.length === 0 ? <p className="muted pad">Nada previsto para os próximos 15 dias.</p> : (
              <ul className="due-list">
                {upcoming.map((x) => (
                  <li key={x.id} className={x.due_date < t0 ? 'late' : ''}>
                    <i className="dot" style={{ background: biz(x.business_id)?.color }} />
                    <div><b>{x.description}</b><span>{biz(x.business_id)?.name} · {dateBR(x.due_date)}</span></div>
                    <strong className={x.type === 'receita' ? 'pos' : 'neg'}>{x.type === 'receita' ? '+' : '−'} {brl(x.amount)}</strong>
                    <button className="link" onClick={() => markPaid(x)}>{x.type === 'receita' ? 'Recebido' : 'Pago'}</button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function GlassKpi({ label, value, sub, tone, icon }) {
  return (
    <div className={'gkpi ' + tone}>
      <span className="gkpi-ic">{icon}</span>
      <div><span className="kpi-label">{label}</span><strong><CountMoney value={value} /></strong><small>{sub}</small></div>
    </div>
  );
}
