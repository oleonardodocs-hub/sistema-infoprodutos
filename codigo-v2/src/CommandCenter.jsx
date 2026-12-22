import { useEffect, useMemo, useState } from 'react';
import { list, transactionsBetween, utmifyBetween, utmifyCountries, utmifyBreakdown, save } from './db.js';
import { summarize, monthlySeries } from './metrics.js';
import { Kpi, Bars, Legend, CountMoney, useCountUp, usePayDialog } from './parts.jsx';
import { PERIODS, periodRange, lastMonths, brl, brlShort, pct, dateBR, today, countryLabel } from './config.js';
import WorldMap from './WorldMap.jsx';

export const bizRoute = (b) => (b.kind === 'agencia' ? 'agencia' : b.kind === 'infoproduto' ? 'infoproduto' : `negocios/${b.id}`);

// Saudação conforme o horário de São Paulo
export function useGreeting(name = 'Leonardo Almeida') {
  const calc = () => { const h = new Date(Date.now() - 3 * 3600e3).getUTCHours(); return h >= 5 && h < 12 ? 'Bom dia' : h >= 12 && h < 18 ? 'Boa tarde' : 'Boa noite'; };
  const [g, setG] = useState(calc);
  useEffect(() => { const t = setInterval(() => setG(calc()), 60e3); return () => clearInterval(t); }, []);
  return `${g}, ${name}`;
}

export default function CommandCenter({ businesses: all, go, onNew, theme }) {
  // O Centro de Comando trabalha com todos os negócios, exceto infoprodutos (que têm o painel próprio)
  const businesses = useMemo(() => all.filter((b) => b.kind !== 'infoproduto'), [all]);
  const greeting = useGreeting();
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
    const ids = new Set(businesses.map((b) => b.id));
    transactionsBetween(lo, hi)
      .then((txs) => !off && setData({ txs: txs.filter((x) => ids.has(x.business_id)), utm: [], countries: [] }))
      .catch((e) => !off && setData({ error: e.message }));
    return () => { off = true; };
  }, [from, to, businesses, tick]);
  useEffect(() => { const t = setInterval(() => setFeedIdx((i) => i + 1), 3500); return () => clearInterval(t); }, []);
  useEffect(() => { const ids = new Set(businesses.map((b) => b.id)); list('clients').then((r) => setClients(r.filter((c) => ids.has(c.business_id)))).catch(() => {}); }, [businesses]);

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
            <div className="hero-greet"><h1>{greeting}</h1><p className="muted">Seus negócios em tempo real</p></div>
            <div className="hero-left glass">
              <select className="hero-pick" value={sel ? sel.id : 'geral'} onChange={(e) => setTab(e.target.value)} aria-label="Negócio">
                <option value="geral">Todos os negócios</option>
                {businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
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

function GlassKpi({ label, value, text, sub, tone, icon }) {
  return (
    <div className={'gkpi ' + tone}>
      <span className="gkpi-ic">{icon}</span>
      <div><span className="kpi-label">{label}</span><strong>{text ?? <CountMoney value={value} />}</strong><small>{sub}</small></div>
    </div>
  );
}

// ---------- Painel do infoproduto: mapa + janelas de data ----------
const addDays = (iso, n) => new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10) + n)).toISOString().slice(0, 10);
export const WINDOWS = [['hoje', 'Hoje'], ['ontem', 'Ontem'], ['7', '7 dias'], ['14', '14 dias'], ['28', '28 dias'], ['custom', 'Personalizado']];

export function useDateWindow(initial = '7') {
  const t = today();
  const [w, setW] = useState(initial);
  const [days, setDays] = useState(20);
  const [cf, setCf] = useState(addDays(t, -19));
  const [ct, setCt] = useState(t);
  let range;
  if (w === 'hoje') range = [t, t];
  else if (w === 'ontem') range = [addDays(t, -1), addDays(t, -1)];
  else if (w === 'custom') range = cf <= ct ? [cf, ct] : [ct, cf];
  else range = [addDays(t, -(Number(w) - 1)), t];
  const pickDays = (n) => { const v = Math.max(1, Math.min(730, Number(n) || 1)); setDays(v); setCf(addDays(t, -(v - 1))); setCt(t); };
  const bar = (
    <div className="win-bar">
      <nav className="tabs" aria-label="Janela de datas">
        {WINDOWS.map(([k, l]) => <button key={k} className={w === k ? 'on' : ''} onClick={() => setW(k)}>{l}</button>)}
      </nav>
      {w === 'custom' && (
        <div className="win-custom">
          <label>Últimos <input type="number" min="1" max="730" value={days} onChange={(e) => pickDays(e.target.value)} /> dias</label>
          <span className="muted">ou</span>
          <label>De <input type="date" value={cf} max={t} onChange={(e) => setCf(e.target.value)} /></label>
          <label>até <input type="date" value={ct} max={t} onChange={(e) => setCt(e.target.value)} /></label>
        </div>
      )}
    </div>
  );
  const label = range[0] === range[1] ? dateBR(range[0]) : `${dateBR(range[0])} a ${dateBR(range[1])}`;
  return { from: range[0], to: range[1], bar, label };
}

export function InfoHero({ business, theme, win }) {
  const { from, to, label } = win;
  const [data, setData] = useState(null);
  const [feedIdx, setFeedIdx] = useState(0);
  const [prod, setProd] = useState('todos');
  useEffect(() => {
    let off = false;
    setData(null);
    Promise.all([transactionsBetween(from, to, business.id), business.auto_source ? utmifyBetween(from, to) : [], utmifyCountries(from, to), utmifyBreakdown('product', from, to)])
      .then(([txs, utm, countries, products]) => !off && setData({ txs, utm, countries, products }))
      .catch((e) => !off && setData({ error: e.message }));
    return () => { off = true; };
  }, [from, to, business.id, business.auto_source]);
  useEffect(() => { const t = setInterval(() => setFeedIdx((i) => i + 1), 3500); return () => clearInterval(t); }, []);
  if (!data) return <section className="hero"><WorldMap points={[]} theme={theme} /><div className="hero-left glass"><span className="muted">Carregando…</span></div></section>;
  if (data.error) return <p className="error">Erro ao carregar: {data.error}</p>;

  const m = summarize([business], data.txs, data.utm, today()).by[business.id];
  const orders = data.utm.reduce((s, r) => s + (Number(r.orders_approved) || 0), 0);
  const roas = m.ads ? m.receita / m.ads : 0;
  const points = data.countries.map((c) => ({ country: c.country, n: c.orders, kind: 'venda' }));
  const prods = data.products.filter((p) => p.revenue > 0 || p.orders > 0);
  const p = prods.find((x) => x.key === prod);
  const totRev = prods.reduce((s, x) => s + x.revenue, 0);
  const top = prods.slice().sort((a, b) => b.revenue - a.revenue).slice(0, 4);
  const feed = [
    ...data.countries.map((c) => ({ key: 'c' + c.country, color: 'var(--cyan)', text: `${countryLabel(c.country)} · ${c.orders} venda${c.orders > 1 ? 's' : ''}` })),
    ...prods.slice(0, 6).map((x) => ({ key: 'p' + x.key, color: business.color, text: `${x.key} · ${x.orders} venda${x.orders > 1 ? 's' : ''}` })),
  ];
  return (
    <section className="hero">
      <WorldMap points={points} theme={theme} />
      <div className="hero-left glass">
        <select className="hero-pick" value={p ? prod : 'todos'} onChange={(e) => setProd(e.target.value)} aria-label="Produto">
          <option value="todos">Todos os produtos</option>
          {prods.map((x) => <option key={x.key} value={x.key}>{x.key}</option>)}
        </select>
        <span className="hero-label">Faturamento · {label}</span>
        <strong className="hero-num"><CountMoney value={p ? p.revenue : m.receita} /></strong>
        <span className="hero-sub">{p ? `${p.orders} venda${p.orders === 1 ? '' : 's'} · ${pct(totRev ? p.revenue / totRev : 0)} do total` : `${orders} venda${orders === 1 ? '' : 's'} aprovada${orders === 1 ? '' : 's'}`}</span>
        {!p && top.length > 0 && (
          <>
            <span className="hero-label mt">Participação por produto</span>
            <div className="mix">{top.map((x, i) => <i key={x.key} style={{ width: `${(x.revenue / totRev) * 100}%`, background: MIXC[i] }} title={x.key} />)}</div>
            <ul className="mix-list">{top.map((x, i) => <li key={x.key}><i className="dot" style={{ background: MIXC[i] }} /><span className="clip">{x.key}</span><b>{pct(x.revenue / totRev)}</b></li>)}</ul>
          </>
        )}
      </div>
      <div className="hero-feed glass">
        <span className="hero-label"><i className="live" />Vendas no período</span>
        <ul>{(feed.length > 4 ? [...feed, ...feed].slice(feedIdx % feed.length, (feedIdx % feed.length) + 4) : feed).map((f, i) => (
          <li key={f.key + (feed.length > 4 ? feedIdx : '')} style={{ animationDelay: `${i * 0.08}s` }}><i className="dot" style={{ background: f.color }} /><span>{f.text}</span></li>
        ))}{!feed.length && <li className="muted">Sem vendas no período</li>}</ul>
      </div>
      <div className="hero-kpis">
        <GlassKpi label="Investimento em anúncios" value={m.ads} sub="UTMify" tone="cost" icon="↘" />
        <GlassKpi label="ROAS" text={m.ads ? roas.toFixed(2).replace('.', ',') : '—'} sub="faturamento ÷ anúncios" tone="rev" icon="↗" />
        <GlassKpi label="Lucro" value={m.lucro} sub={`Margem ${pct(m.margem)}`} tone={m.lucro >= 0 ? 'pos' : 'neg'} icon="◆" />
        <GlassKpi label="Custo por venda" value={orders ? m.ads / orders : 0} sub={`${orders} venda${orders === 1 ? '' : 's'}`} tone="warn" icon="▣" />
      </div>
    </section>
  );
}
const MIXC = ['var(--cyan)', 'var(--blue)', '#a78bfa', 'var(--amber)'];
