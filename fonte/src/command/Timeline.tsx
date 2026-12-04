import { brl } from '../legacy/app.jsx'

export type Point = { d: string; invested: number; sales: number }

const W = 1000, H = 220, PAD = { l: 64, r: 16, t: 16, b: 28 }

export function Timeline({ points }: { points: Point[] }) {
  const max = Math.max(1, ...points.flatMap((p) => [p.invested, p.sales]))
  if (max <= 1 && points.every((p) => !p.invested && !p.sales))
    return <p className="cc-empty">Sem valores lançados nos últimos 30 dias.</p>
  const x = (i: number) => PAD.l + (i / (points.length - 1)) * (W - PAD.l - PAD.r)
  const y = (v: number) => PAD.t + (1 - v / max) * (H - PAD.t - PAD.b)
  const line = (k: 'invested' | 'sales') => points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join(' ')
  const area = (k: 'invested' | 'sales') => `${line(k)} L${x(points.length - 1)},${H - PAD.b} L${x(0)},${H - PAD.b} Z`
  const ticks = [0, 0.25, 0.5, 0.75, 1]
  const last = points.at(-1)!
  return (
    <div className="cc-tl">
      <div className="cc-legend">
        <span className="s">Faturamento {brl(last.sales)}</span>
        <span className="i">Investido {brl(last.invested)}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Investido e faturamento acumulados">
        <defs>
          <linearGradient id="gS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#00e5ff" stopOpacity=".45" /><stop offset="1" stopColor="#00e5ff" stopOpacity="0" /></linearGradient>
          <linearGradient id="gI" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffb020" stopOpacity=".3" /><stop offset="1" stopColor="#ffb020" stopOpacity="0" /></linearGradient>
          <filter id="glow"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(max * t)} y2={y(max * t)} className="grid" />
            <text x={PAD.l - 8} y={y(max * t) + 4} textAnchor="end">{Math.round(max * t).toLocaleString('pt-BR')}</text>
          </g>
        ))}
        {points.map((p, i) => i % 5 === 0 || i === points.length - 1 ? (
          <text key={p.d} x={x(i)} y={H - 8} textAnchor="middle">{p.d.slice(8, 10)}/{p.d.slice(5, 7)}</text>
        ) : null)}
        <path d={area('invested')} fill="url(#gI)" />
        <path d={area('sales')} fill="url(#gS)" />
        <path d={line('invested')} className="li" filter="url(#glow)" />
        <path d={line('sales')} className="ls" filter="url(#glow)" />
      </svg>
    </div>
  )
}
