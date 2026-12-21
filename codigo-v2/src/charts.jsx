import { useId, useMemo, useRef, useState } from 'react';
import { brl, brlShort } from './config.js';

// Curva suave (monotone cubic) a partir de pontos [x, y]
function smooth(pts) {
  if (pts.length < 2) return pts.length ? `M${pts[0][0]},${pts[0][1]}` : '';
  const n = pts.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0] || 1));
  m.push(d[0]);
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
  m.push(d[n - 2]);
  // Fritsch-Carlson: evita a curva passar dos pontos (sem "barrigas" falsas)
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], h = a * a + b * b;
    if (h > 9) { const t = 3 / Math.sqrt(h); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  let p = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], h = (x1 - x0) / 3;
    p += ` C${x0 + h},${y0 + m[i] * h} ${x1 - h},${y1 - m[i + 1] * h} ${x1},${y1}`;
  }
  return p;
}

// Gráfico de área com tooltip. data: [{ label, value, sub? }]
export function AreaChart({ data, height = 280, color = 'var(--cyan)', format = brl }) {
  const id = useId().replace(/:/g, '');
  const ref = useRef(null);
  const [hover, setHover] = useState(null);
  const W = 900, H = height, padL = 58, padR = 16, padT = 16, padB = 30;
  const vals = data.map((d) => d.value);
  let lo = Math.min(0, ...vals), hi = Math.max(1, ...vals);
  const span = hi - lo || 1; hi += span * 0.08; if (lo < 0) lo -= span * 0.08;
  const x = (i) => padL + (data.length === 1 ? (W - padL - padR) / 2 : (i / (data.length - 1)) * (W - padL - padR));
  const y = (v) => padT + (1 - (v - lo) / (hi - lo)) * (H - padT - padB);
  const pts = data.map((d, i) => [x(i), y(d.value)]);
  const line = smooth(pts);
  const area = pts.length ? `${line} L${pts[pts.length - 1][0]},${y(Math.max(lo, 0))} L${pts[0][0]},${y(Math.max(lo, 0))} Z` : '';
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((k) => lo + (hi - lo) * k);
  const every = Math.ceil(data.length / 8);
  const onMove = (e) => {
    const r = ref.current.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    let best = 0;
    pts.forEach((p, i) => { if (Math.abs(p[0] - px) < Math.abs(pts[best][0] - px)) best = i; });
    setHover(best);
  };
  return (
    <div className="area-wrap">
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="area" onMouseMove={onMove} onMouseLeave={() => setHover(null)} role="img" aria-label="Evolução no período">
        <defs>
          <linearGradient id={'g' + id} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.45" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
          <filter id={'f' + id}><feGaussianBlur stdDeviation="4" /></filter>
        </defs>
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} className="grid" />
            <text x={padL - 8} y={y(t) + 4} className="axis" textAnchor="end">{brlShort(t).replace('R$ ', '')}</text>
          </g>
        ))}
        {lo < 0 && <line x1={padL} x2={W - padR} y1={y(0)} y2={y(0)} className="zero" />}
        <path d={area} fill={`url(#g${id})`} />
        <path d={line} fill="none" stroke={color} strokeWidth="5" opacity="0.35" filter={`url(#f${id})`} />
        <path d={line} fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
        {data.map((d, i) => (i % every === 0 || i === data.length - 1) && <text key={i} x={x(i)} y={H - 8} className="axis" textAnchor="middle">{d.label}</text>)}
        {hover !== null && pts[hover] && (
          <g>
            <line x1={pts[hover][0]} x2={pts[hover][0]} y1={padT} y2={H - padB} className="cross" />
            <circle cx={pts[hover][0]} cy={pts[hover][1]} r="9" fill={color} opacity="0.25" />
            <circle cx={pts[hover][0]} cy={pts[hover][1]} r="4.5" fill="#fff" stroke={color} strokeWidth="2.5" />
          </g>
        )}
        {pts.length > 0 && hover === null && <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="4.5" fill="#fff" stroke={color} strokeWidth="2.5" />}
      </svg>
      {hover !== null && data[hover] && (
        <div className="area-tip" style={{ left: `${(pts[hover][0] / W) * 100}%`, top: `${(pts[hover][1] / H) * 100}%` }}>
          <span>{data[hover].full || data[hover].label}</span><b>{format(data[hover].value)}</b>{data[hover].sub && <small>{data[hover].sub}</small>}
        </div>
      )}
    </div>
  );
}

export function Sparkline({ values, color = 'var(--cyan)', height = 40 }) {
  const id = useId().replace(/:/g, '');
  const W = 120, H = height;
  const lo = Math.min(...values, 0), hi = Math.max(...values, 1);
  const pts = values.map((v, i) => [(i / Math.max(1, values.length - 1)) * W, H - 3 - ((v - lo) / (hi - lo || 1)) * (H - 6)]);
  const line = smooth(pts);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="spark" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id={'s' + id} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity="0.35" /><stop offset="100%" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      {pts.length > 1 && <path d={`${line} L${W},${H} L0,${H} Z`} fill={`url(#s${id})`} />}
      <path d={line} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

// Medidor semicircular 0..1
export function Gauge({ value, label, sub }) {
  const v = Math.max(0, Math.min(1, value || 0));
  const R = 80, cx = 100, cy = 96;
  const pt = (a) => [cx + R * Math.cos(Math.PI * (1 - a)), cy - R * Math.sin(Math.PI * (1 - a))];
  const arc = (a0, a1) => { const [x0, y0] = pt(a0), [x1, y1] = pt(a1); return `M${x0},${y0} A${R},${R} 0 0 1 ${x1},${y1}`; };
  const [nx, ny] = pt(v);
  return (
    <div className="gauge">
      <svg viewBox="0 0 200 112" aria-label={`${Math.round(v * 100)}%`}>
        <defs><linearGradient id="gg" x1="0" x2="1"><stop offset="0%" stopColor="var(--red)" /><stop offset="50%" stopColor="var(--amber)" /><stop offset="100%" stopColor="var(--green)" /></linearGradient></defs>
        <path d={arc(0, 1)} stroke="var(--soft)" strokeWidth="14" fill="none" strokeLinecap="round" />
        <path d={arc(0, Math.max(0.001, v))} stroke="url(#gg)" strokeWidth="14" fill="none" strokeLinecap="round" />
        <circle cx={nx} cy={ny} r="9" fill="var(--modal)" stroke="var(--ink)" strokeWidth="3" />
      </svg>
      <strong>{Math.round(v * 100)}%</strong>
      <span>{label}</span>
      {sub && <small>{sub}</small>}
    </div>
  );
}

export function Donut({ parts, center, sub }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  const R = 62, C = 2 * Math.PI * R;
  let off = 0;
  return (
    <div className="donut">
      <svg viewBox="0 0 160 160" aria-hidden="true">
        <circle cx="80" cy="80" r={R} fill="none" stroke="var(--soft)" strokeWidth="20" />
        {parts.filter((p) => p.value > 0).map((p) => {
          const len = (p.value / total) * C;
          const el = <circle key={p.label} cx="80" cy="80" r={R} fill="none" stroke={p.color} strokeWidth="20" strokeDasharray={`${Math.max(0, len - 2)} ${C}`} strokeDashoffset={-off} transform="rotate(-90 80 80)" />;
          off += len; return el;
        })}
        <text x="80" y="78" textAnchor="middle" className="donut-c">{center}</text>
        <text x="80" y="96" textAnchor="middle" className="donut-s">{sub}</text>
      </svg>
      <ul>{parts.map((p) => <li key={p.label}><i style={{ background: p.color }} /><span>{p.label}</span><b>{Math.round((p.value / total) * 100)}%</b></li>)}</ul>
    </div>
  );
}

export function BarPairs({ data }) {
  const max = Math.max(1, ...data.flatMap((d) => [d.a, d.b]));
  const W = 560, H = 200, pad = 10, bw = (W - pad * 2) / data.length;
  const h = (v) => (v / max) * (H - 30);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="bars2" role="img" aria-label="Entradas e saídas por mês">
      <defs>
        <linearGradient id="ba" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="var(--cyan)" /><stop offset="100%" stopColor="var(--blue)" stopOpacity="0.5" /></linearGradient>
        <linearGradient id="bb" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="var(--amber)" /><stop offset="100%" stopColor="var(--amber)" stopOpacity="0.35" /></linearGradient>
      </defs>
      {data.map((d, i) => {
        const x = pad + bw * i + bw * 0.2, w = bw * 0.28;
        return (
          <g key={d.label}>
            <rect x={x} y={H - 20 - h(d.a)} width={w} height={h(d.a)} rx="4" fill="url(#ba)"><title>Entradas {brl(d.a)}</title></rect>
            <rect x={x + w + 4} y={H - 20 - h(d.b)} width={w} height={h(d.b)} rx="4" fill="url(#bb)"><title>Saídas {brl(d.b)}</title></rect>
            <text x={pad + bw * i + bw / 2} y={H - 4} className="axis" textAnchor="middle">{d.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

export function Delta({ cur, prev, invert }) {
  if (!prev) return <span className="delta muted">sem base anterior</span>;
  const d = (cur - prev) / Math.abs(prev);
  const good = invert ? d <= 0 : d >= 0;
  return <span className={'delta ' + (good ? 'up' : 'down')}>{d >= 0 ? '▲' : '▼'} {Math.abs(d * 100).toFixed(1).replace('.', ',')}%</span>;
}
