import { useEffect, useMemo, useState } from 'react'
import {
  useData, brl, pct, lastSnapDate, daysBetween, todayIso, fmtDate,
  Lx_Card, Lx_Product, Lx_stageOf, Lx_STAGES, newProduct, Field, sumLinks,
  BackupPanel, DomainsPanel, AssetsPanel,
} from '../legacy/app.jsx'
import { Globe3D } from './Globe3D'
import { Timeline } from './Timeline'
import { AgentConsole } from './AgentConsole'
import { FilterBar, periodLabel } from './FilterBar'
import { CountUp, sound } from './fx'
import { COUNTRY_OPTIONS } from './countries'
import { buildRows, byCountry, isOn, result, roas, roi, series, sum, useFilter } from './metrics'
import { commandRowsFromCloud, cumulativeFromCloud, filterAds, fromCloud, virtualProducts } from './ads'
import { ago, useCloud } from './cloudctx'

const n2 = (v: number | null) => (v === null ? '—' : v.toFixed(2).replace('.', ','))

export function CountryList() {
  return <datalist id="lx-paises">{COUNTRY_OPTIONS.map((n) => <option key={n} value={n} />)}</datalist>
}

function useRows() {
  const { data } = useData()
  const { f } = useFilter()
  return useMemo(() => buildRows(data, f), [data, f])
}

function Head({ title, sub, children }: { title: string; sub?: string; children?: any }) {
  return (
    <header className="pg-head">
      <div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
      <div className="pg-act">{children}</div>
    </header>
  )
}

/* ======================= Centro de Comando ======================= */
export function CommandPage({ go }: { go: (id: string) => void }) {
  const { data, lastBackupAt } = useData()
  const { f } = useFilter()
  const legacyRows = useRows()
  const cloud = useCloud()
  const real = useMemo(() => {
    if (!cloud.data) return null
    const all = fromCloud(cloud.data.campaigns, data.products)
    const products = [...data.products, ...virtualProducts(all, data.products)]
    const list = filterAds(all, { ...data, products }, f)
    return { rows: commandRowsFromCloud(list, products), series: cumulativeFromCloud(list) }
  }, [cloud.data, data, f])
  const rows = real ? real.rows : legacyRows
  const [agent, setAgent] = useState(false)
  const tot = sum(rows.map((r) => r.t))
  const countries = byCountry(rows)
  const active = data.products.filter(isOn)
  const today = todayIso()
  const late = active.filter((p: any) => {
    const links = data.links.filter((l: any) => l.productId === p.id)
    const ref = lastSnapDate(links) || links.map((l: any) => l.startDate).filter(Boolean).sort()[0]
    return ref && daysBetween(ref, today) >= 3
  })
  const negative = rows.filter((r) => r.t.invested > 0 && result(r.t) < 0)
  const backupDays = lastBackupAt ? daysBetween(String(lastBackupAt).slice(0, 10), today) : null
  const accounts = data.assets.filter((a: any) => a.kind === 'account' && !a.disabled)
  const ids = new Set(active.map((p: any) => p.id))
  const inUse = new Set(data.links.filter((l: any) => ids.has(l.productId)).map((l: any) => l.accountId))
  const stages = Lx_STAGES.map(([k, l]: [string, string]) => ({ k, l, n: active.filter((p: any) => Lx_stageOf(p) === k).length }))
  const res = result(tot)
  const period = periodLabel(f)

  const agents = [
    { id: 'produtos', icon: '▣', name: 'Produtos', line: stages.map((s: any) => `${s.n} ${s.l.toLowerCase()}`).join(' · '), metric: `${active.length} ${active.length === 1 ? 'ativo' : 'ativos'}`, warn: false },
    { id: 'trafego', icon: '◉', name: 'Tráfego', line: 'Contas em uso nos ativos', metric: `${accounts.filter((a: any) => inUse.has(a.id)).length}/${accounts.length}`, warn: false },
    { id: 'sales', icon: '↗', name: 'Resultados', line: negative.length ? `${negative.length} no negativo` : 'Todos no positivo', metric: pct(roi(tot)), warn: negative.length > 0 },
    real
      ? { id: 'sales', icon: '⟳', name: 'Atualização', line: `UTMify automática · ${ago(cloud.data?.lastSync ?? null)}`, metric: cloud.data?.lastStatus === 'erro' ? 'Erro' : 'OK', warn: cloud.data?.lastStatus === 'erro' }
      : { id: 'produtos', icon: '⟳', name: 'Atualização', line: late.length ? `${late.length} sem atualizar 3+ dias` : 'Valores em dia', metric: late.length ? 'Atenção' : 'OK', warn: late.length > 0 },
    { id: 'paises', icon: '◎', name: 'Global', line: countries.length ? countries.map((c) => c.name).join(', ') : 'Nenhum país', metric: `${countries.length}`, warn: false },
    { id: 'backups', icon: '⛁', name: 'Backup', line: lastBackupAt ? `Último em ${fmtDate(String(lastBackupAt))}` : 'Nenhum backup ainda', metric: backupDays === null ? 'Pendente' : `${backupDays}d`, warn: backupDays === null || backupDays > 7 },
  ]
  const alerts = agents.filter((a) => a.warn).length

  return (
    <div className="cmd">
      {real
        ? <div className="live-bar"><span className="led on" /><b>Vendas reais da UTMify</b><span>atualização automática · última {ago(cloud.data?.lastSync ?? null)}</span></div>
        : cloud.session.ready && <div className="demo-banner"><span className="led" /> <b>Mostrando os valores lançados à mão.</b> Para ver as vendas reais aqui, entre uma vez no <button className="link" onClick={() => go('sales')}>Dashboard Sales</button>.</div>}
      <FilterBar />
      <div className="cmd-grid">
        <aside className="cmd-side">
          <h3 className="hud">Agentes conectados</h3>
          {agents.map((a, i) => (
            <button key={i} className={`agent ${a.warn ? 'warn' : ''}`} onClick={() => { sound.play('click'); go(a.id) }} style={{ animationDelay: `${i * 70}ms` }}>
              <i>{a.icon}</i><div><b>Agente de {a.name}</b><span>{a.line}</span></div><em>{a.metric}</em>
              <svg className="wire" viewBox="0 0 60 10" preserveAspectRatio="none" aria-hidden><path d="M0 5 H60" /></svg>
            </button>
          ))}
        </aside>

        <section className="cmd-core">
          <div className="core-title">
            <span>Núcleo de IA</span>
            <small>Clique no globo para acionar o agente</small>
          </div>
          <Globe3D spots={countries.map((c) => ({ code: c.code, name: c.name, products: c.products }))} thinking={agent} onActivate={() => { sound.play('open'); setAgent(true) }} />
          <button className="core-cta" onClick={() => { sound.play('open'); setAgent(true) }}>
            <span className="dot" /> Acionar agente central {alerts > 0 && <em>{alerts} alerta{alerts > 1 ? 's' : ''}</em>}
          </button>
        </section>

        <aside className="cmd-side right">
          <h3 className="hud">Métricas · {period}</h3>
          <div className="kpi big"><span>Resultado</span><b className={res >= 0 ? 'pos' : 'neg'}><CountUp value={res} format={brl} /></b><small>ROI {pct(roi(tot))} · ROAS {n2(roas(tot))}</small></div>
          <div className="kpi-row">
            <div className="kpi"><span>Investido</span><b><CountUp value={tot.invested} format={brl} /></b></div>
            <div className="kpi"><span>Faturamento</span><b><CountUp value={tot.sales} format={brl} /></b></div>
          </div>
          <div className="kpi-row three">
            <div className="kpi"><span>Países</span><b><CountUp value={countries.length} format={(n) => String(Math.round(n ?? 0))} /></b></div>
            <div className="kpi"><span>Produtos</span><b><CountUp value={rows.length} format={(n) => String(Math.round(n ?? 0))} /></b></div>
            <div className="kpi"><span>Ativos</span><b><CountUp value={active.length} format={(n) => String(Math.round(n ?? 0))} /></b></div>
          </div>
          <h3 className="hud">Fases</h3>
          <div className="stages">
            {stages.map((s: any) => (
              <div key={s.k} className={`st-${s.k}`}><span>{s.l}</span><i><u style={{ width: `${(s.n / Math.max(1, active.length)) * 100}%` }} /></i><b>{s.n}</b></div>
            ))}
          </div>
        </aside>
      </div>

      <section className="panel">
        <h3 className="hud">Evolução no período · {period}</h3>
        <Timeline points={real ? real.series : series(legacyRows, f)} />
      </section>

      {agent && <AgentConsole rows={rows} period={period} lastBackupAt={lastBackupAt} onClose={() => setAgent(false)} />}
    </div>
  )
}

/* ======================= Produtos ======================= */
export function ProductModal({ id, onClose }: { id: string; onClose: () => void }) {
  const { data } = useData()
  const exists = data.products.some((p: any) => p.id === id)
  useEffect(() => { if (!exists) onClose() }, [exists]) // eslint-disable-line
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [onClose])
  if (!exists) return null
  return (
    <div className="modal-wrap" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-label="Cadastro do produto">
        <button className="modal-x" onClick={onClose} aria-label="Fechar">×</button>
        <Lx_Product id={id} onBack={onClose} />
      </div>
    </div>
  )
}

export function NewProductModal({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const { repo, refresh } = useData()
  const [form, setForm] = useState({ name: '', country: '', language: '' })
  async function create() {
    const np = newProduct({ name: form.name.trim(), country: form.country.trim(), language: form.language.trim() })
    np.offer = { ...np.offer, main: { ...np.offer.main, name: np.name } }
    await repo.put('products', np)
    await refresh()
    onCreated(np.id)
  }
  return (
    <div className="modal-wrap" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal small" role="dialog" aria-label="Novo produto">
        <button className="modal-x" onClick={onClose} aria-label="Fechar">×</button>
        <h2>Novo produto</h2>
        <p className="muted">Depois de criar, o cadastro completo abre aqui mesmo.</p>
        <div className="grid">
          <Field label="Nome do produto" value={form.name} onChange={(e: string) => setForm({ ...form, name: e })} />
          <Field label="País de destino" value={form.country} list="lx-paises" onChange={(e: string) => setForm({ ...form, country: e })} />
          <Field label="Idioma" value={form.language} onChange={(e: string) => setForm({ ...form, language: e })} />
        </div>
        <div className="row">
          <button className="btn" disabled={!form.name.trim()} onClick={create}>Criar e abrir cadastro</button>
          <button className="btn ghost" onClick={onClose}>Cancelar</button>
        </div>
      </div>
    </div>
  )
}

export function ProductsPage({ openProduct, newProductOpen }: { openProduct: (id: string) => void; newProductOpen: () => void }) {
  const { data } = useData()
  const [tab, setTab] = useState<'ativos' | 'todos' | 'inativos'>('ativos')
  const [q, setQ] = useState('')
  const [openVals, setOpenVals] = useState<string | null>(null)
  const products: any[] = data.products
  const cloud = useCloud()
  // Totais reais (todo o período) de cada produto ligado a campanhas pelo código
  const real = useMemo(() => {
    const m = new Map<string, { invested: number; sales: number }>()
    if (!cloud.data) return m
    for (const x of fromCloud(cloud.data.campaigns, products)) {
      if (x.productId.startsWith('code:')) continue
      const t = m.get(x.productId) ?? { invested: 0, sales: 0 }
      t.invested += x.spend; t.sales += x.revenue
      m.set(x.productId, t)
    }
    return m
  }, [cloud.data, products])
  const counts = { ativos: products.filter(isOn).length, todos: products.length, inativos: products.filter((p) => !isOn(p)).length }
  const list = products
    .filter((p) => tab === 'todos' || (tab === 'ativos') === isOn(p))
    .filter((p) => !q || `${p.name} ${p.country} ${p.language}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <>
      <Head title="Produtos" sub="Clique em Abrir produto para ver e editar o cadastro completo.">
        <button className="btn" onClick={newProductOpen}>+ Novo produto</button>
      </Head>
      {cloud.data
        ? <div className="live-bar"><span className="led on" /><b>{real.size} produto(s) com números automáticos da UTMify</b><span>Ligação pelo código no nome (ex.: [P-08]) ou pelo campo Código da campanha. Os demais mostram os valores lançados à mão.</span></div>
        : cloud.session.ready && <div className="demo-banner"><span className="led" /> <b>Valores lançados à mão.</b> Entre uma vez no Dashboard Sales para os cards usarem as vendas reais.</div>}
      <div className="toolbar">
        <div className="seg">
          {(['ativos', 'todos', 'inativos'] as const).map((k) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); setOpenVals(null) }}>
              {k === 'ativos' ? 'Ativos' : k === 'todos' ? 'Todos' : 'Inativos'} <em>{counts[k]}</em>
            </button>
          ))}
        </div>
        <input className="search" placeholder="Buscar por nome, país ou idioma" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {products.length === 0 && <p className="empty">Nenhum produto ainda. Clique em Novo produto.</p>}
      {products.length > 0 && list.length === 0 && <p className="empty">Nenhum produto nesta lista.</p>}
      <div className="dcards lxg-cards">
        {list.map((p) => {
          const links = data.links.filter((l: any) => l.productId === p.id)
          return <Lx_Card key={p.id} p={p} links={links} t={real.get(p.id) ?? sumLinks(links)} open={openVals === p.id} toggle={() => setOpenVals(openVals === p.id ? null : p.id)} onOpen={() => openProduct(p.id)} />
        })}
      </div>
    </>
  )
}

/* ======================= Tráfego ======================= */
export function TrafficPage({ openProduct }: { openProduct: (id: string) => void }) {
  const { data } = useData()
  const bms = data.assets.filter((a: any) => a.kind === 'bm')
  const accs = data.assets.filter((a: any) => a.kind === 'account')
  const prodOf = (accId: string) => {
    const ids = [...new Set(data.links.filter((l: any) => l.accountId === accId).map((l: any) => l.productId))]
    return ids.map((id) => data.products.find((p: any) => p.id === id)).filter(Boolean)
  }
  const orphan = accs.filter((a: any) => !bms.some((b: any) => b.id === a.bmId))
  const groups = [...bms.map((b: any) => ({ b, list: accs.filter((a: any) => a.bmId === b.id) })), ...(orphan.length ? [{ b: { id: 'x', name: 'Sem BM' }, list: orphan }] : [])]
  return (
    <>
      <Head title="Tráfego" sub="Cada BM com suas contas e os produtos que rodam em cada uma." />
      {groups.length === 0 && <p className="empty">Nenhuma BM cadastrada. Use o cadastro abaixo.</p>}
      <div className="bmwall">
        {groups.map(({ b, list }) => {
          const used = list.length
          const lim = b.accountLimit ?? 3
          return (
            <section key={b.id} className={`bmx ${b.closedAt ? 'closed' : ''}`}>
              <header>
                <i>◉</i>
                <div><b>{b.name}</b><small>{b.externalId || 'sem ID'}{b.closedAt ? ' · desativada' : ''}</small></div>
                <em className={used >= lim ? 'full' : ''}>{used}/{lim} contas</em>
              </header>
              {list.length === 0 && <p className="empty">Nenhuma conta nesta BM.</p>}
              {list.map((a: any) => {
                const ps = prodOf(a.id)
                return (
                  <div key={a.id} className={`accx ${a.disabled ? 'off' : ''}`}>
                    <div className="acc-h"><span className={`led ${a.disabled ? 'off' : ps.some(isOn) ? 'on' : ''}`} /><b>{a.name}</b><small>{a.externalId}</small></div>
                    {a.note && <p className="note">{a.note}</p>}
                    <div className="acc-p">
                      {ps.length === 0 && <small className="muted">Nenhum produto nesta conta</small>}
                      {ps.map((p: any) => (
                        <button key={p.id} className={isOn(p) ? 'on' : ''} onClick={() => openProduct(p.id)}>{p.name}<i>{isOn(p) ? 'ativo' : 'inativo'}</i></button>
                      ))}
                    </div>
                  </div>
                )
              })}
            </section>
          )
        })}
      </div>
      <AssetsPanel />
    </>
  )
}

/* ======================= Domínios, Backups, Em breve ======================= */
export function DomainsPage() {
  return (<><Head title="Domínios e páginas" sub="Cada domínio aceita até 5 produtos. Para vincular, use o campo Domínio dentro do produto." /><section className="card"><DomainsPanel /></section></>)
}
export function BackupsPage() {
  return <BackupPanel />
}
const SOON: Record<string, [string, string]> = {
  financeiro: ['Financeiro', 'Entradas, saídas, contas a pagar e a receber e lucro por área do negócio.'],
  clientes: ['Clientes e contratos', 'Cadastro de clientes, valor mensal, vencimentos e status de cada contrato.'],
  agenda: ['Agenda', 'Integração com o Google Agenda, com seus compromissos dentro do centro de comando.'],
  tarefas: ['Tarefas', 'Suas pendências com prazo e prioridade, ligadas a clientes e produtos.'],
}
export function SoonPage({ id }: { id: string }) {
  const [t, d] = SOON[id]
  return (
    <div className="soon">
      <div className="soon-orb"><i /><i /><i /></div>
      <h1>{t}</h1><p>{d}</p><small>Agente em construção · chega nas próximas fases</small>
    </div>
  )
}
