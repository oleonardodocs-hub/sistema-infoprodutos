import { useEffect, useMemo, useState } from 'react';
import { list, transactionsBetween, utmifyBetween, utmifyCountries, save } from './db.js';
import { summarize, monthlySeries } from './metrics.js';
import { Kpi, Bars, Legend } from './parts.jsx';
import { PERIODS, periodRange, lastMonths, brl, brlShort, pct, dateBR, today, countryLabel } from './config.js';
import Globe from './Globe.jsx';

export const bizRoute = (b) => (b.kind === 'agencia' ? 'agencia' : b.kind === 'infoproduto' ? 'infoproduto' : `negocios/${b.id}`);

export default function CommandCenter({ businesses, go, onNew }) {
  const [tab, setTab] = useState('geral');
  const [period, setPeriod] = useState('mes');
  const [data, setData] = useState(null);
  const [clients, setClients] = useState([]);
  const [tick, setTick] = useState(0);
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

  const markPaid = async (x) => { await save('transactions', { id: x.id, status: 'pago', paid_at: t0 }); setTick((n) => n + 1); };

  return (
    <div className="cc">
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

      <div className="cc-title">
        <div>
          <p className="eyebrow">{sel ? 'Negócio' : 'Visão geral'} · {dateBR(from)} a {dateBR(to)}</p>
          <h1>{sel ? sel.name : 'Centro de Comando'}</h1>
        </div>
        {sel && <button className="btn" onClick={() => go(bizRoute(sel))}>Abrir gestão →</button>}
      </div>

      {!m ? <p className="muted">Carregando…</p> : (
        <>
          <div className="kpis">
            <Kpi label="Faturamento" value={brl(m.receita)} sub={`${brl(m.aReceber)} a receber`} tone="rev" />
            <Kpi label="Custos" value={brl(m.custo)} sub={`${brl(m.aPagar)} a pagar`} tone="cost" />
            <Kpi label="Lucro" value={brl(m.lucro)} sub={`Margem ${pct(m.margem)}`} tone={m.lucro >= 0 ? 'pos' : 'neg'} />
            <Kpi label="Investimentos" value={brl(m.investimento)} sub="Equipamentos e implantação" tone="warn" />
          </div>

          <div className="cc-grid">
            <section className="panel">
              <div className="panel-head"><h2>Últimos 6 meses</h2><Legend /></div>
              <Bars data={series} />
            </section>
            <section className="panel globe-panel">
              <div className="panel-head"><h2>Onde estamos</h2><div className="legend"><span><i className="sw" style={{ background: 'var(--cyan)' }} />Vendas</span><span><i className="sw" style={{ background: 'var(--green)' }} />Clientes</span></div></div>
              <Globe points={points} size={260} />
              <ul className="country-list">
                {Object.entries(places).sort((a, b) => b[1].v + b[1].c - a[1].v - a[1].c).slice(0, 5).map(([k, v]) => (
                  <li key={k}><span>{countryLabel(k)}</span><b>{[v.v && `${v.v} venda${v.v > 1 ? 's' : ''}`, v.c && `${v.c} cliente${v.c > 1 ? 's' : ''}`].filter(Boolean).join(' · ')}</b></li>
                ))}
                {!points.length && <li className="muted">Cadastre o país dos clientes para marcar no globo</li>}
              </ul>
            </section>
          </div>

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
