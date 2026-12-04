import { useEffect, useRef, useState } from 'react'
import { useData, fmtDate } from '../legacy/app.jsx'
import { PRESETS, isOn, rangeOf, useFilter, type Filter } from './metrics'

export function periodLabel(f: Filter) {
  const r = rangeOf(f)
  if (f.preset === 'tudo') return 'todo o período'
  if (r.from === r.to) return fmtDate(r.to)
  return `${fmtDate(r.from)} a ${fmtDate(r.to)}`
}

export function FilterBar() {
  const { data } = useData()
  const { f, setF } = useFilter()
  const [open, setOpen] = useState(false)
  const pop = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const k = (e: MouseEvent) => { if (pop.current && !pop.current.contains(e.target as Node)) setOpen(false) }
    addEventListener('mousedown', k); return () => removeEventListener('mousedown', k)
  }, [open])
  const products: any[] = data.products
  const label = f.scope === 'ativos' ? 'Produtos ativos' : f.scope === 'todos' ? 'Todos os produtos' : `${f.ids.length} selecionado(s)`
  const toggle = (id: string) => {
    const ids = f.ids.includes(id) ? f.ids.filter((x) => x !== id) : [...f.ids, id]
    setF({ ...f, scope: ids.length ? 'selecao' : 'ativos', ids })
  }
  return (
    <div className="fb">
      <div className="fb-group" ref={pop}>
        <span className="fb-k">Produtos</span>
        <button className="fb-sel" onClick={() => setOpen(!open)} aria-expanded={open}>{label} ▾</button>
        {open && (
          <div className="fb-pop">
            <button className={f.scope === 'ativos' ? 'on' : ''} onClick={() => setF({ ...f, scope: 'ativos', ids: [] })}>Somente ativos</button>
            <button className={f.scope === 'todos' ? 'on' : ''} onClick={() => setF({ ...f, scope: 'todos', ids: [] })}>Todos os produtos</button>
            <hr />
            {products.length === 0 && <small>Nenhum produto cadastrado.</small>}
            {products.map((p) => (
              <label key={p.id}>
                <input type="checkbox" checked={f.scope === 'selecao' && f.ids.includes(p.id)} onChange={() => toggle(p.id)} />
                <span>{p.name}</span><i className={isOn(p) ? 'on' : ''}>{isOn(p) ? 'ativo' : 'inativo'}</i>
              </label>
            ))}
          </div>
        )}
      </div>
      <div className="fb-group">
        <span className="fb-k">Período</span>
        <div className="fb-presets">
          {PRESETS.map(([k, l]) => <button key={k} className={f.preset === k ? 'on' : ''} onClick={() => setF({ ...f, preset: k })}>{l}</button>)}
        </div>
        {f.preset === 'custom' && (
          <div className="fb-dates">
            <input type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} aria-label="Data inicial" />
            <span>até</span>
            <input type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} aria-label="Data final" />
          </div>
        )}
      </div>
    </div>
  )
}
