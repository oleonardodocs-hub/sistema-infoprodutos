import { useEffect, useRef, useState } from 'react'
import { brl } from '../legacy/app.jsx'

/** Mede o tamanho real do elemento, para desenhar em pixels sem distorcer textos. */
function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [s, set] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => set({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, s] as const
}

/** Curva suave (monótona) passando pelos pontos. */
function smooth(pts: [number, number][]) {
  if (pts.length < 2) return ''
  let d = `M${pts[0][0]},${pts[0][1]}`
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], mx = (x0 + x1) / 2
    d += ` C${mx},${y0} ${mx},${y1} ${x1},${y1}`
  }
  return d
}
const short = (v: number) => (v >= 1000 ? `${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : Math.round(v).toLocaleString('pt-BR'))
const pct1 = (v: number) => (v * 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%'

/* ---------------- Funil em fluxo ---------------- */
export type FlowStage = { label: string; value: number; cost?: string; costLabel?: string }
export function FlowFunnel({ stages }: { stages: FlowStage[] }) {
  const [ref, { w }] = useSize<HTMLDivElement>()
  const H = 300, mid = H / 2, maxH = H - 40, minH = 28
  const base = stages[0]?.value || 1
  const n = stages.length
  const col = w / n
  const heights = stages.map((s) => Math.max(minH, (s.value / base) * maxH))
  // contorno: patamar em cada coluna e curva suave na passagem de uma etapa para outra
  type P = [number, number]
  type Seg = { c: 'L'; p: P } | { c: 'C'; p1: P; p2: P; p: P }
  const ty = (i: number) => mid - heights[i] / 2
  const start: P = [0, ty(0)]
  const segs: Seg[] = []
  for (let i = 0; i < n; i++) {
    const flatEnd = (i + 1) * col - (i < n - 1 ? col * 0.25 : 0)
    segs.push({ c: 'L', p: [flatEnd, ty(i)] })
    if (i < n - 1) {
      const nx = (i + 1) * col + col * 0.25, cx = (flatEnd + nx) / 2
      segs.push({ c: 'C', p1: [cx, ty(i)], p2: [cx, ty(i + 1)], p: [nx, ty(i + 1)] })
    }
  }
  const f = (q: P) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`
  const m = (q: P): P => [q[0], 2 * mid - q[1]]
  let d = `M${f(start)}`
  for (const sg of segs) d += sg.c === 'L' ? ` L${f(sg.p)}` : ` C${f(sg.p1)} ${f(sg.p2)} ${f(sg.p)}`
  const ends: P[] = [start, ...segs.map((sg) => sg.p)]
  d += ` L${f(m(ends[ends.length - 1]))}`
  for (let j = segs.length - 1; j >= 0; j--) {
    const sg = segs[j], prev = ends[j]
    d += sg.c === 'L' ? ` L${f(m(prev))}` : ` C${f(m(sg.p2))} ${f(m(sg.p1))} ${f(m(prev))}`
  }
  d += ' Z'
  return (
    <div className="flow" ref={ref}>
      <div className="flow-head" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
        {stages.map((s) => <b key={s.label}>{s.label}</b>)}
      </div>
      <div className="flow-body" style={{ height: H }}>
        {w > 0 && (
          <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} role="img" aria-label="Funil de conversão">
            <defs>
              <linearGradient id="flowg" x1="0" x2="1" y1="0" y2="0">
                <stop offset="0" stopColor="#0a6fe0" /><stop offset="0.45" stopColor="#4f46e5" /><stop offset="0.75" stopColor="#8b3fd9" /><stop offset="1" stopColor="#e0337f" />
              </linearGradient>
              <linearGradient id="flowsh" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="#fff" stopOpacity=".22" /><stop offset=".5" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".25" />
              </linearGradient>
              <filter id="flowglow" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="10" /></filter>
            </defs>
            <path d={d} fill="url(#flowg)" opacity=".55" filter="url(#flowglow)" />
            <path d={d} fill="url(#flowg)" />
            <path d={d} fill="url(#flowsh)" />
            {stages.slice(1).map((_, i) => <line key={i} x1={(i + 1) * col} x2={(i + 1) * col} y1={0} y2={H} className="flow-div" />)}
            {stages.map((s, i) => (
              <text key={s.label} x={i * col + col / 2} y={mid + 7} textAnchor="middle" className="flow-pct">{pct1(s.value / base)}</text>
            ))}
          </svg>
        )}
      </div>
      <div className="flow-foot" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
        {stages.map((s, i) => (
          <div key={s.label}>
            <b>{s.value.toLocaleString('pt-BR')}</b>
            {i > 0 && <small>{pct1(stages[i - 1].value ? s.value / stages[i - 1].value : 0)} da etapa anterior</small>}
            {s.cost && <em>{s.costLabel} {s.cost}</em>}
          </div>
        ))}
      </div>
    </div>
  )
}

/* ---------------- Barras simples (dia da semana / hora) ---------------- */
export function Bars({ items, label, unit = 'vendas' }: { items: { k: string; v: number }[]; accent?: boolean; label: string; unit?: string }) {
  const [ref, { w }] = useSize<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const H = 230, T = 26, B = 28
  const total = items.reduce((a, x) => a + x.v, 0) || 1
  const max = Math.max(...items.map((x) => x.v), 1)
  const bw = w / items.length
  const best = items.reduce((bi, x, i) => (x.v > items[bi].v ? i : bi), 0)
  const peak = items[best]
  return (
    <div className="bars2" ref={ref}>
      <p className="bars2-sum">{peak && peak.v > 0 ? <>Pico: <b>{peak.k}</b> com {pct1(peak.v / total)} das {unit} ({peak.v.toLocaleString('pt-BR')})</> : 'Sem vendas no período.'}</p>
      {w > 0 && (
        <svg width={w} height={H} role="img" aria-label={label}>
          <defs>
            <linearGradient id={`bg${label.length}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2b8cff" /><stop offset="1" stopColor="#123c7a" /></linearGradient>
          </defs>
          {[0.25, 0.5, 0.75, 1].map((k) => <line key={k} x1={0} x2={w} y1={T + (1 - k) * (H - T - B)} y2={T + (1 - k) * (H - T - B)} className="g2" />)}
          {items.map((x, i) => {
            const h = (x.v / max) * (H - T - B), bx = i * bw + bw * 0.2, by = H - B - h
            const on = hover === i, top = i === best && x.v > 0
            return (
              <g key={x.k} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                <rect x={i * bw} y={0} width={bw} height={H} fill="transparent" />
                {x.v > 0 && <rect x={bx} y={by} width={bw * 0.6} height={h} rx={3} fill={`url(#bg${label.length})`} className={`b2 ${top ? 'top' : ''} ${on ? 'on' : ''}`} />}
                {x.v > 0 && (items.length <= 12 || on || top) && <text x={i * bw + bw / 2} y={by - 8} textAnchor="middle" className={`v2 ${top ? 'top' : ''}`}>{pct1(x.v / total)}</text>}
                {(items.length <= 12 || i % 3 === 0) && <text x={i * bw + bw / 2} y={H - 8} textAnchor="middle" className="k2">{x.k}</text>}
              </g>
            )
          })}
        </svg>
      )}
      {hover !== null && <div className="tip2" style={{ left: hover * bw + bw / 2 }}><b>{items[hover].k}</b>{items[hover].v.toLocaleString('pt-BR')} {unit} · {pct1(items[hover].v / total)}</div>}
    </div>
  )
}

/* ---------------- Investimento x faturamento por dia ---------------- */
/* Leitura em 2 faixas alinhadas: em cima faturamento x investimento lado a lado,
   embaixo o lucro de cada dia (verde acima de zero, vermelho abaixo). */
export function DailyChart2({ points }: { points: { d: string; spend: number; revenue: number }[] }) {
  const [ref, { w }] = useSize<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  if (!points.length) return <div ref={ref}><p className="empty">Sem dados no período.</p></div>
  const L = 62, R = 12, H1 = 220, H2 = 120, GAP = 34, B = 26, T = 28
  const iw = Math.max(1, w - L - R), step = iw / points.length
  const x = (i: number) => L + step * i
  const max = Math.max(1, ...points.flatMap((p) => [p.spend, p.revenue]))
  const y1 = (v: number) => T + (1 - v / max) * (H1 - T)
  const profits = points.map((p) => p.revenue - p.spend)
  const pos = Math.max(0, ...profits), neg = Math.max(0, ...profits.map((v) => -v))
  const span = Math.max(1, pos + neg)
  const top2 = H1 + GAP + 6, bot2 = H1 + GAP + H2
  const zero = top2 + (pos / span) * (bot2 - top2)
  const y2 = (v: number) => zero - (v / span) * (bot2 - top2)
  const H = H1 + GAP + H2 + B
  const bw = Math.max(2, Math.min(16, step * 0.34))
  const every = Math.max(1, Math.ceil(points.length / Math.max(4, Math.floor(iw / 64))))
  const tot = points.reduce((a, p) => ({ s: a.s + p.spend, r: a.r + p.revenue }), { s: 0, r: 0 })
  const good = profits.filter((v) => v > 0).length
  const best = profits.indexOf(Math.max(...profits)), worst = profits.indexOf(Math.min(...profits))
  const lab = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`
  const hp = hover !== null ? points[hover] : null
  return (
    <div className="dc2" ref={ref}>
      <div className="dc2-sum">
        <div><span>Faturamento</span><b className="r">{brl(tot.r)}</b></div>
        <div><span>Investimento</span><b className="s">{brl(tot.s)}</b></div>
        <div><span>Lucro</span><b className={tot.r - tot.s >= 0 ? 'pos' : 'neg'}>{brl(tot.r - tot.s)}</b></div>
        <div><span>Dias no lucro</span><b>{good} de {points.length}</b></div>
        <div><span>Melhor dia</span><b className="pos">{lab(points[best].d)} · {brl(profits[best])}</b></div>
        <div><span>Pior dia</span><b className={profits[worst] < 0 ? 'neg' : ''}>{lab(points[worst].d)} · {brl(profits[worst])}</b></div>
      </div>
      {w > 0 && (
        <svg width={w} height={H} role="img" aria-label="Faturamento, investimento e lucro por dia" onMouseLeave={() => setHover(null)}
          onMouseMove={(e) => { const bx = e.currentTarget.getBoundingClientRect().left; const i = Math.floor((e.clientX - bx - L) / step); setHover(i >= 0 && i < points.length ? i : null) }}>
          <text x={L} y={12} className="lab2">Faturamento x investimento</text>
          {[0, 0.5, 1].map((k) => (
            <g key={'a' + k}>
              <line x1={L} x2={w - R} y1={y1(max * k)} y2={y1(max * k)} className="g2" />
              <text x={L - 10} y={y1(max * k) + 4} textAnchor="end" className="k2">{short(max * k)}</text>
            </g>
          ))}
          <text x={L} y={H1 + GAP - 10} className="lab2">Lucro do dia</text>
          <line x1={L} x2={w - R} y1={zero} y2={zero} className="zero2" />
          <text x={L - 10} y={zero + 4} textAnchor="end" className="k2">0</text>
          {pos > 0 && <text x={L - 10} y={y2(pos) + 4} textAnchor="end" className="k2">{short(pos)}</text>}
          {neg > 0 && <text x={L - 10} y={y2(-neg) + 4} textAnchor="end" className="k2">-{short(neg)}</text>}
          {hover !== null && <rect x={x(hover)} y={T} width={step} height={H - B - T + 4} className="hov2" />}
          {points.map((p, i) => {
            const cx = x(i) + step / 2, pr = profits[i]
            return (
              <g key={p.d}>
                <rect x={cx - bw - 1} y={y1(p.revenue)} width={bw} height={Math.max(1, H1 - y1(p.revenue))} rx={2} className="bar-r" />
                <rect x={cx + 1} y={y1(p.spend)} width={bw} height={Math.max(1, H1 - y1(p.spend))} rx={2} className="bar-s" />
                <rect x={cx - bw} y={pr >= 0 ? y2(pr) : zero} width={bw * 2} height={Math.max(1, Math.abs(y2(pr) - zero))} rx={2} className={pr >= 0 ? 'bar-p' : 'bar-n'} />
                {(i % every === 0 || i === points.length - 1) && <text x={cx} y={H - 8} textAnchor="middle" className="k2">{lab(p.d)}</text>}
              </g>
            )
          })}
        </svg>
      )}
      {hp && hover !== null && (
        <div className="tip2" style={{ left: Math.min(Math.max(x(hover) + step / 2, 100), w - 100) }}>
          <b>{lab(hp.d)}</b>
          <span className="r">Faturamento {brl(hp.revenue)}</span>
          <span className="s">Investimento {brl(hp.spend)}</span>
          <span className={hp.revenue - hp.spend >= 0 ? 'pos' : 'neg'}>Lucro {brl(hp.revenue - hp.spend)}</span>
          <span>ROAS {hp.spend ? (hp.revenue / hp.spend).toFixed(2).replace('.', ',') : '—'}</span>
        </div>
      )}
    </div>
  )
}

/* ---------------- Faturamento x investimento x lucro por hora (acumulado) ---------------- */
export function HourlyCumulative({ points }: { points: { h: number; investment: number; revenue: number; profit: number }[] }) {
  const [ref, { w }] = useSize<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const H = 330, L = 92, R = 18, T = 16, B = 30
  const vals = points.flatMap((p) => [p.investment, p.revenue, p.profit])
  const hi = Math.max(1, ...vals), lo = Math.min(0, ...vals)
  const pad = (hi - lo) * 0.06, top = hi + pad, bot = lo < 0 ? lo - pad : 0
  const iw = Math.max(1, w - L - R)
  const x = (i: number) => L + (iw * i) / 23
  const y = (v: number) => T + ((top - v) / (top - bot)) * (H - T - B)
  const line = (k: 'investment' | 'revenue' | 'profit') => points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join(' ')
  const area = (k: 'investment' | 'revenue') => `${line(k)} L${x(23)},${y(0)} L${x(0)},${y(0)} Z`
  const ticks = Array.from({ length: 6 }, (_, i) => (top / 5) * i)
  const money = (v: number) => brl(v)
  const hp = hover !== null ? points[hover] : null
  const last = points[23]
  return (
    <div className="hc" ref={ref}>
      <div className="hc-legend">
        <span><i className="o" />Investimento</span><span><i className="b" />Faturamento</span><span><i className="g" />Lucro</span>
      </div>
      {w > 0 && (
        <svg width={w} height={H} role="img" aria-label="Faturamento, investimento e lucro acumulados por hora" onMouseLeave={() => setHover(null)}
          onMouseMove={(e) => { const bx = e.currentTarget.getBoundingClientRect().left; const i = Math.round(((e.clientX - bx - L) / iw) * 23); setHover(i >= 0 && i <= 23 ? i : null) }}>
          {ticks.map((t) => (
            <g key={t}><line x1={L} x2={w - R} y1={y(t)} y2={y(t)} className="hc-grid" /><text x={L - 10} y={y(t) + 4} textAnchor="end" className="hc-k">{money(t)}</text></g>
          ))}
          {bot < 0 && <text x={L - 10} y={y(bot) + 4} textAnchor="end" className="hc-k">{money(bot)}</text>}
          <line x1={L} x2={w - R} y1={y(0)} y2={y(0)} className="hc-zero" />
          <path d={area('revenue')} className="hc-ar-b" />
          <path d={area('investment')} className="hc-ar-o" />
          <path d={line('revenue')} className="hc-l-b" />
          <path d={line('investment')} className="hc-l-o" />
          <path d={line('profit')} className="hc-l-g" />
          {points.map((p, i) => (
            <g key={i}>
              <circle cx={x(i)} cy={y(p.revenue)} r={hover === i ? 5 : 3.2} className="hc-d-b" />
              <circle cx={x(i)} cy={y(p.investment)} r={hover === i ? 5 : 3.2} className="hc-d-o" />
              <circle cx={x(i)} cy={y(p.profit)} r={hover === i ? 5 : 3.2} className={p.profit < 0 ? 'hc-d-r' : 'hc-d-g'} />
              {(w > 900 || i % 2 === 0) && <text x={x(i)} y={H - 8} textAnchor="middle" className="hc-k">{String(i).padStart(2, '0')}:00</text>}
            </g>
          ))}
          {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} className="hc-cross" />}
        </svg>
      )}
      {hp && hover !== null && (
        <div className="hc-tip" style={{ left: Math.min(Math.max(x(hover), 110), w - 110) }}>
          <b>Até {String(hp.h).padStart(2, '0')}:59</b>
          <span className="o">Investimento {money(hp.investment)}</span>
          <span className="b">Faturamento {money(hp.revenue)}</span>
          <span className={hp.profit < 0 ? 'r' : 'g'}>Lucro {money(hp.profit)}</span>
        </div>
      )}
      {last && <p className="hc-foot">Total do período às 23:59: faturamento {money(last.revenue)}, investimento {money(last.investment)}, lucro <b className={last.profit < 0 ? 'neg' : 'pos'}>{money(last.profit)}</b>. Considera no máximo 31 dias.</p>}
    </div>
  )
}
