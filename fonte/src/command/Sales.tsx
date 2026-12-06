import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { useData, brl } from '../legacy/app.jsx'
import { FilterBar, periodLabel } from './FilterBar'
import { useFilter } from './metrics'
import { CountUp } from './fx'
import { Globe3D } from './Globe3D'
import { byCountryAds, byProduct, byWeekday, daysIn, derive, filterAds, fromCloud, totals, virtualProducts, type AdDay } from './ads'
import { loadCloud, useCloudSession, type CloudData } from './cloud'
import { localIso, rangeOf } from './metrics'
import { Bars, FlowFunnel, HourlyCumulative } from './charts'
import { DomainsPage, TrafficPage } from './Pages'

const int = (n: number | null) => (n === null ? '—' : Math.round(n).toLocaleString('pt-BR'))
const dec = (n: number | null, d = 2) => (n === null ? '—' : n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }))
const pc = (n: number | null, d = 1) => (n === null ? '—' : (n * 100).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }) + '%')
const pcv = (n: number | null) => (n === null ? '—' : n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%')
const money = (n: number | null) => (n === null ? '—' : brl(n))

export const SALES_TABS: [string, string][] = [['sales', 'Métricas e funil'], ['paises', 'Países'], ['trafego', 'Tráfego e BMs'], ['dominios', 'Domínios e páginas']]

type Cloud = { data: CloudData | null; error: string | null; reload: () => void; session: ReturnType<typeof useCloudSession> }
const CloudCtx = createContext<Cloud>(null as any)

function useAds() {
  const { data } = useData()
  const { f } = useFilter()
  const cloud = useContext(CloudCtx)
  const all = useMemo<AdDay[]>(() => (cloud.data ? fromCloud(cloud.data.campaigns, data.products) : []), [cloud.data, data.products])
  const virt = useMemo(() => virtualProducts(all, data.products), [all, data.products])
  const view = useMemo(() => ({ ...data, products: [...data.products, ...virt] }), [data, virt])
  const list = useMemo(() => filterAds(all, view, f), [all, view, f])
  const r = rangeOf(f)
  const inRange = (d: string) => d >= r.from && d <= r.to
  const hourly = useMemo(() => {
    const rows = (cloud.data?.hourly ?? []).filter((h) => inRange(h.date))
    const days = [...new Set(rows.map((h) => h.date))].sort().slice(-31)
    const now = new Date(), today = localIso(now), nowHour = now.getHours()
    const out = Array.from({ length: 24 }, (_, h) => ({ h, investment: 0, revenue: 0, profit: 0 }))
    for (const d of days) {
      const byH = new Map(rows.filter((x) => x.date === d).map((x) => [x.hour, x]))
      for (let h = 0; h < 24; h++) {
        // hoje: as horas que ainda não chegaram repetem o último acumulado (a UTMify devolve zero)
        const src = byH.get(d === today && h > nowHour ? nowHour : h)
        if (src) { out[h].investment += src.investment; out[h].revenue += src.revenue; out[h].profit += src.profit }
      }
    }
    return out
  }, [cloud.data, f]) // eslint-disable-line
  const hours = useMemo(() => {
    const c = Array(24).fill(0)
    for (const b of cloud.data?.breakdown ?? []) if (b.dimension === 'hour' && inRange(b.date)) c[Number(b.key)] += b.orders
    return c.map((v, h) => ({ k: `${String(h).padStart(2, '0')}h`, v }))
  }, [cloud.data, f]) // eslint-disable-line
  return { list, f, data: view, hourly, hours }
}

function ago(iso: string | null) {
  if (!iso) return 'ainda não sincronizado'
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  return m < 1 ? 'agora há pouco' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.floor(m / 60)} h` : `há ${Math.floor(m / 1440)} dia(s)`
}

function LiveBar() {
  const c = useContext(CloudCtx)
  return (
    <div className="live-bar">
      <span className={`led ${c.data?.lastStatus === 'erro' ? 'off' : 'on'}`} />
      <b>Dados reais da UTMify</b>
      <span>Atualização automática a cada hora · última {ago(c.data?.lastSync ?? null)}{c.data?.lastStatus === 'erro' ? ' (com erro)' : ''}</span>
      <button onClick={c.reload}>Recarregar</button>
      {c.session.email !== 'prévia' && <button onClick={c.session.signOut}>Sair</button>}
    </div>
  )
}

function Login() {
  const { session } = useContext(CloudCtx)
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  return (
    <form className="login panel" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(null); try { await session.signIn(email.trim(), pw) } catch (x: any) { setErr(x.message) } finally { setBusy(false) } }}>
      <h3 className="hud">Acesso aos dados de vendas</h3>
      <p>Entre com o e-mail e a senha que você criou no Supabase. Só o seu e-mail autorizado consegue ver os números.</p>
      <label className="field"><span>E-mail</span><input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
      <label className="field"><span>Senha</span><input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} required /></label>
      {err && <p className="neg">{err}</p>}
      <button className="btn" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
    </form>
  )
}

export function SalesPage({ tab, go, openProduct }: { tab: string; go: (id: string) => void; openProduct: (id: string) => void }) {
  const session = useCloudSession()
  const [data, setData] = useState<CloudData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [n, setN] = useState(0)
  const needsData = tab === 'sales' || tab === 'paises'
  useEffect(() => {
    if (!session.signedIn || !needsData) return
    let live = true
    setError(null)
    loadCloud().then((d) => live && setData(d)).catch((e) => live && setError(e.message || String(e)))
    return () => { live = false }
  }, [session.signedIn, n, needsData])
  const ctx = { data, error, reload: () => setN((x) => x + 1), session }
  return (
    <CloudCtx.Provider value={ctx}>
      <div className="sales">
        <header className="pg-head">
          <div><h1>Dashboard Sales</h1><p>Gestão dos anúncios, do primeiro clique até a venda.</p></div>
        </header>
        <div className="subtabs" role="tablist" aria-label="Seções do Dashboard Sales">
          {SALES_TABS.map(([id, l]) => <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => go(id)}>{l}</button>)}
        </div>
        {needsData && !session.ready && <p className="empty">Verificando acesso…</p>}
        {needsData && session.ready && !session.signedIn && <Login />}
        {needsData && session.signedIn && error && <p className="warnline">Não consegui carregar os dados: {error}. <button className="link" onClick={ctx.reload}>Tentar de novo</button></p>}
        {needsData && session.signedIn && !error && !data && <p className="empty">Carregando dados da UTMify…</p>}
        {tab === 'sales' && session.signedIn && data && <Metrics openProduct={openProduct} />}
        {tab === 'paises' && session.signedIn && data && <Countries />}
        {tab === 'trafego' && <TrafficPage openProduct={openProduct} />}
        {tab === 'dominios' && <DomainsPage />}
      </div>
    </CloudCtx.Provider>
  )
}

/* ---------------- Métricas e funil ---------------- */
function Metrics({ openProduct }: { openProduct: (id: string) => void }) {
  const { list, f, data, hourly, hours } = useAds()
  const t = totals(list)
  const days = daysIn(f, list)
  const m = derive(t, days)
  const rows = byProduct(list, data).sort((a, b) => (b.t.revenue - b.t.spend) - (a.t.revenue - a.t.spend))
  const flow = [
    { label: 'Cliques', value: t.clicks, costLabel: 'CPC', cost: money(m.cpc) },
    { label: 'Vis. Página', value: t.lpv, costLabel: 'Custo/visualiz.', cost: money(m.costLpv) },
    { label: 'ICs', value: t.checkouts, costLabel: 'Custo/IC', cost: money(m.costCheckout) },
    { label: 'Vendas Inic.', value: t.orders, costLabel: 'Custo/venda inic.', cost: money(t.orders ? t.spend / t.orders : null) },
    { label: 'Vendas Apr.', value: t.sales, costLabel: 'CPA', cost: money(m.cpa) },
  ]
  return (
    <>
      <LiveBar />
      <FilterBar />
      <div className="kpi-strip six">
        <div className="kpi"><span>Investido</span><b><CountUp value={t.spend} format={money} /></b><small>Orçamento atual {money(t.budget)}/dia</small></div>
        <div className="kpi"><span>Faturamento líquido</span><b><CountUp value={t.revenue} format={money} /></b><small>{int(t.sales)} vendas</small></div>
        <div className="kpi"><span>Lucro</span><b className={m.profit >= 0 ? 'pos' : 'neg'}><CountUp value={m.profit} format={money} /></b><small>{money(m.profitDay)} por dia</small></div>
        <div className="kpi"><span>ROAS</span><b>{dec(m.roas)}</b><small>ROI {pcv(m.roi)}</small></div>
        <div className="kpi"><span>Margem</span><b>{pcv(m.margin)}</b><small>Ticket médio {money(m.ticket)}</small></div>
        <div className={`kpi cpa ${m.cpaStatus}`}>
          <span>CPA x CPA de empate</span><b>{money(m.cpa)}</b>
          <small>Empate em {money(m.breakEven)}</small>
          <i className="meter"><u style={{ width: `${Math.min(100, ((m.cpa ?? 0) / (m.breakEven || 1)) * 100)}%` }} /></i>
        </div>
      </div>

      <section className="panel">
        <h3 className="hud">Funil de conversão (Meta Ads) · {periodLabel(f)}</h3>
        <FlowFunnel stages={flow} />
      </section>

      <div className="mgrid">
        {[
          ['Impressões', int(t.impressions)], ['Alcance', int(t.reach)], ['Frequência', dec(m.frequency)], ['CPM', money(m.cpm)], ['CTR', pc(m.ctr, 2)],
          ['CPC', money(m.cpc)], ['Taxa de carregamento', pc(m.loadRate)], ['Conversão da página', pc(m.pageConv)], ['Conversão do checkout', pc(m.checkoutConv)],
          ['Taxa de order bump', pc(m.bumpRate)], ['Ticket médio', money(m.ticket)], ['Lucro por dia', money(m.profitDay)],
        ].map(([k, v]) => <div key={k} className="mcell"><span>{k}</span><b>{v}</b></div>)}
      </div>

      <section className="panel">
        <h3 className="hud">Faturamento x investimento x lucro por hora (acumulado)</h3>
        <HourlyCumulative points={hourly} />
        <p className="hc-note">Este gráfico e o de vendas por hora somam todos os produtos do dashboard da UTMify.</p>
      </section>

      <div className="two">
        <section className="panel"><h3 className="hud">Vendas por dia da semana</h3><Bars items={byWeekday(list)} label="Vendas por dia da semana" /></section>
        <section className="panel"><h3 className="hud">Vendas por hora do dia</h3><Bars items={hours} label="Vendas por hora do dia" /></section>
      </div>

      <section className="panel">
        <h3 className="hud">Por produto</h3>
        <div className="scroll">
          <table className="rtable">
            <thead><tr><th>Produto</th><th>Investido</th><th>CPM</th><th>CTR</th><th>Custo/visualiz.</th><th>Checkouts</th><th>Vendas</th><th>CPA</th><th>Faturamento</th><th>Lucro</th><th>ROAS</th></tr></thead>
            <tbody>
              {rows.map(({ p, t: x }) => {
                const d = derive(x, days)
                return (
                  <tr key={p.id} onClick={() => openProduct(p.id)}>
                    <td><b>{p.name}</b></td><td>{money(x.spend)}</td><td>{money(d.cpm)}</td><td>{pc(d.ctr, 2)}</td><td>{money(d.costLpv)}</td>
                    <td>{int(x.checkouts)}</td><td>{int(x.sales)}</td><td className={d.cpaStatus === 'bad' ? 'neg' : d.cpaStatus === 'good' ? 'pos' : ''}>{money(d.cpa)}</td>
                    <td>{money(x.revenue)}</td><td className={d.profit >= 0 ? 'pos' : 'neg'}>{money(d.profit)}</td><td>{dec(d.roas)}</td>
                  </tr>
                )
              })}
              {rows.length === 0 && <tr><td colSpan={11} className="empty">Nenhum dado no filtro.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}

/* ---------------- Países ---------------- */
function Countries() {
  const { list, f, data } = useAds()
  const cs = byCountryAds(list, data)
  const days = daysIn(f, list)
  const max = Math.max(1, ...cs.map((c) => c.t.revenue))
  return (
    <>
      <LiveBar />
      <FilterBar />
      <div className="paises">
        <div className="paises-globe panel">
          <h3 className="hud">Mapa de operação</h3>
          <Globe3D spots={cs.map((c) => ({ code: c.code, name: c.name, products: c.products }))} thinking={false} onActivate={() => {}} />
        </div>
        <section className="panel">
          <h3 className="hud">Desempenho por país · {periodLabel(f)}</h3>
          {cs.length === 0 && <p className="empty">Nenhum país no filtro atual.</p>}
          <div className="ctable">
            {cs.map((c, i) => {
              const d = derive(c.t, days)
              return (
                <div key={c.code} className="crow">
                  <b className="rk">{String(i + 1).padStart(2, '0')}</b>
                  <div className="cn"><strong>{c.name}</strong><small>{c.products.join(', ')}</small></div>
                  <div className="cbar"><u style={{ width: `${(c.t.revenue / max) * 100}%` }} /></div>
                  <dl><dt>Investido</dt><dd>{money(c.t.spend)}</dd></dl>
                  <dl><dt>Faturamento</dt><dd>{money(c.t.revenue)}</dd></dl>
                  <dl><dt>Lucro</dt><dd className={d.profit >= 0 ? 'pos' : 'neg'}>{money(d.profit)}</dd></dl>
                  <dl><dt>CPA</dt><dd>{money(d.cpa)}</dd></dl>
                  <dl><dt>ROAS</dt><dd>{dec(d.roas)}</dd></dl>
                </div>
              )
            })}
          </div>
        </section>
      </div>
    </>
  )
}
