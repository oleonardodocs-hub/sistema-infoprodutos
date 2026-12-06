import { useEffect, useState } from 'react'
import { DataProvider, useData } from '../legacy/app.jsx'
import { FilterCtx, type Filter } from './metrics'
import { Boot, NeuralBackground, bootDue, sound } from './fx'
import { BackupsPage, CommandPage, CountryList, NewProductModal, ProductModal, ProductsPage, SoonPage } from './Pages'
import { SalesPage } from './Sales'
import { CloudProvider } from './cloudctx'

const NAV: { id: string; label: string; icon: string; group: string; soon?: boolean }[] = [
  { id: 'comando', label: 'Centro de Comando', icon: '◈', group: 'Operação' },
  { id: 'produtos', label: 'Produtos', icon: '▣', group: 'Operação' },
  { id: 'sales', label: 'Dashboard Sales', icon: '↗', group: 'Operação' },
  { id: 'backups', label: 'Backups e configurações', icon: '⚙', group: 'Sistema' },
  { id: 'financeiro', label: 'Financeiro', icon: '$', group: 'Em breve', soon: true },
  { id: 'clientes', label: 'Clientes', icon: '◇', group: 'Em breve', soon: true },
  { id: 'agenda', label: 'Agenda', icon: '◷', group: 'Em breve', soon: true },
  { id: 'tarefas', label: 'Tarefas', icon: '✓', group: 'Em breve', soon: true },
]
const SUB = ['paises', 'trafego', 'dominios']
const ids = [...NAV.map((n) => n.id), ...SUB]
const fromHash = () => { const h = location.hash.slice(1); return ids.includes(h) ? h : 'comando' }

function Clock() {
  const [now, setNow] = useState(new Date())
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t) }, [])
  return (
    <div className="clock">
      <b>{now.toLocaleTimeString('pt-BR')}</b>
      <span>{now.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })}</span>
    </div>
  )
}

function Inner() {
  const { ready } = useData()
  const [page, setPage] = useState(fromHash)
  const [menu, setMenu] = useState(false)
  const [product, setProduct] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [snd, setSnd] = useState(sound.on())
  const [boot, setBoot] = useState(bootDue)
  const [f, setF] = useState<Filter>({ scope: 'ativos', ids: [], preset: 'tudo', from: '', to: '' })
  useEffect(() => { const k = () => setPage(fromHash()); addEventListener('hashchange', k); return () => removeEventListener('hashchange', k) }, [])
  const go = (id: string) => { sound.play('click'); setMenu(false); if (location.hash.slice(1) !== id) location.hash = id; setPage(id) }
  const groups = [...new Set(NAV.map((n) => n.group))]
  const navId = SUB.includes(page) ? 'sales' : page
  const cur = NAV.find((n) => n.id === navId)!

  return (
    <FilterCtx.Provider value={{ f, setF }}>
      <NeuralBackground />
      <CountryList />
      <div className="app">
        <button className="burger2" onClick={() => setMenu(!menu)} aria-label="Menu">☰</button>
        <aside className={`nav2 ${menu ? 'open' : ''}`}>
          <div className="brand2"><img src="./logo.png" alt="Nexxt" /><div><b>NEXXT</b><small>Centro de Comando</small></div></div>
          {groups.map((g) => (
            <div key={g} className="navg">
              <small>{g}</small>
              {NAV.filter((n) => n.group === g).map((n) => (
                <button key={n.id} className={`${navId === n.id ? 'on' : ''} ${n.soon ? 'soon' : ''}`} onClick={() => go(n.id)}>
                  <i>{n.icon}</i><span>{n.label}</span>{n.soon && <svg className="lock" viewBox="0 0 16 16" aria-hidden><rect x="3" y="7" width="10" height="7" rx="1.5" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" /></svg>}
                </button>
              ))}
            </div>
          ))}
          <div className="nav-foot">
            <button className="snd" onClick={() => { sound.toggle(); setSnd(sound.on()) }}>{snd ? 'Sons ligados' : 'Sons desligados'}</button>
            <small>Versão 04/12 · núcleo de IA</small>
          </div>
        </aside>
        <main className="stage">
          <div className="topbar">
            <div className="crumb"><span>{cur.group}</span><b>{cur.label}</b></div>
            <Clock />
            <div className="status"><span className="led on" /> {ready ? 'Sistema online' : 'Carregando'}</div>
          </div>
          <div className="page" key={navId}>
            {page === 'comando' && <CommandPage go={go} />}
            {page === 'produtos' && <ProductsPage openProduct={setProduct} newProductOpen={() => setCreating(true)} />}
            {navId === 'sales' && <SalesPage tab={page} go={go} openProduct={setProduct} />}
            {page === 'backups' && <BackupsPage />}
            {cur.soon && <SoonPage id={page} />}
          </div>
        </main>
      </div>
      {creating && <NewProductModal onClose={() => setCreating(false)} onCreated={(id) => { setCreating(false); setProduct(id) }} />}
      {product && <ProductModal id={product} onClose={() => setProduct(null)} />}
      {boot && <Boot onDone={() => setBoot(false)} />}
    </FilterCtx.Provider>
  )
}

export function Shell() {
  return <DataProvider><CloudProvider><Inner /></CloudProvider></DataProvider>
}
