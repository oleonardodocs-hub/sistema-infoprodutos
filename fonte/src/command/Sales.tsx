import { useMemo } from 'react'
import { useData, brl } from '../legacy/app.jsx'
import { FilterBar, periodLabel } from './FilterBar'
import { useFilter } from './metrics'
import { CountUp } from './fx'
import { Globe3D } from './Globe3D'
import { byCountryAds, byHour, byProduct, byWeekday, daysIn, demoAds, derive, filterAds, hourlyCumulative, totals, type AdDay } from './ads'
import { Bars, FlowFunnel, HourlyCumulative } from './charts'
import { DomainsPage, TrafficPage } from './Pages'

const int = (n: number | null) => (n === null ? '—' : Math.round(n).toLocaleString('pt-BR'))
const dec = (n: number | null, d = 2) => (n === null ? '—' : n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }))
const pc = (n: number | null, d = 1) => (n === null ? '—' : (n * 100).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }) + '%')
const pcv = (n: number | null) => (n === null ? '—' : n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%')
const money = (n: number | null) => (n === null ? '—' : brl(n))

export const SALES_TABS: [string, string][] = [['sales', 'Métricas e funil'], ['paises', 'Países'], ['trafego', 'Tráfego e BMs'], ['dominios', 'Domínios e páginas']]

function useAds() {
  const { data } = useData()
  const { f } = useFilter()
  const all = useMemo<AdDay[]>(() => demoAds(data.products), [data.products])
  const list = useMemo(() => filterAds(all, data, f), [all, data, f])
  return { list, demo: true, f, data }
}

function DemoBanner() {
  return (
    <div className="demo-banner">
      <span className="led" /> <b>Dados de exemplo.</b> Os números reais entram sozinhos quando o MCP da UTMify estiver conectado.
    </div>
  )
}

export function SalesPage({ tab, go, openProduct }: { tab: string; go: (id: string) => void; openProduct: (id: string) => void }) {
  return (
    <div className="sales">
      <header className="pg-head">
        <div><h1>Dashboard Sales</h1><p>Gestão dos anúncios, do primeiro clique até a venda.</p></div>
      </header>
      <div className="subtabs" role="tablist" aria-label="Seções do Dashboard Sales">
        {SALES_TABS.map(([id, l]) => <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => go(id)}>{l}</button>)}
      </div>
      {tab === 'sales' && <Metrics openProduct={openProduct} />}
      {tab === 'paises' && <Countries />}
      {tab === 'trafego' && <TrafficPage openProduct={openProduct} />}
      {tab === 'dominios' && <DomainsPage />}
    </div>
  )
}

/* ---------------- Métricas e funil ---------------- */
function Metrics({ openProduct }: { openProduct: (id: string) => void }) {
  const { list, demo, f, data } = useAds()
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
      {demo && <DemoBanner />}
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
        <HourlyCumulative points={hourlyCumulative(list)} />
      </section>

      <div className="two">
        <section className="panel"><h3 className="hud">Vendas por dia da semana</h3><Bars items={byWeekday(list)} label="Vendas por dia da semana" /></section>
        <section className="panel"><h3 className="hud">Vendas por hora do dia</h3><Bars items={byHour(list)} label="Vendas por hora do dia" /></section>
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
  const { list, demo, f, data } = useAds()
  const cs = byCountryAds(list, data)
  const days = daysIn(f, list)
  const max = Math.max(1, ...cs.map((c) => c.t.revenue))
  return (
    <>
      {demo && <DemoBanner />}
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
