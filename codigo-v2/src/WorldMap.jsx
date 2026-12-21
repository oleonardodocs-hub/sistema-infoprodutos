import { useEffect, useMemo, useRef, useState } from 'react';
import LAND from './landdots.json';
import { COUNTRIES, countryLabel } from './config.js';

export const HUB = { name: 'São Paulo', lat: -23.55, lon: -46.63 };
const COLORS = { venda: [34, 211, 238], cliente: [52, 211, 153], hub: [96, 165, 250] };
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

// points: [{ country, n, kind: 'venda' | 'cliente', label }]
export default function WorldMap({ points = [], theme = 'dark' }) {
  const light = theme === 'light';
  const wrap = useRef(null);
  const canvas = useRef(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  // Agrupa por país (venda tem prioridade de cor)
  const places = useMemo(() => {
    const m = {};
    for (const p of points) {
      if (!COUNTRIES[p.country]) continue;
      const k = p.country;
      m[k] = m[k] || { country: k, lat: COUNTRIES[k][1], lon: COUNTRIES[k][2], vendas: 0, clientes: 0 };
      p.kind === 'venda' ? (m[k].vendas += p.n) : (m[k].clientes += p.n);
    }
    return Object.values(m).map((p) => ({ ...p, kind: p.vendas ? 'venda' : 'cliente' }));
  }, [JSON.stringify(points)]);

  const proj = (lon, lat, w, h) => [((lon + 180) / 360) * w, ((LAND.top - lat) / (LAND.top - LAND.bot)) * h];

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(wrap.current);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const { w, h } = size;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cv = canvas.current;
    cv.width = w * dpr; cv.height = h * dpr;
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Camada estática: hexágonos de terra, realçados perto dos pontos ativos
    const base = document.createElement('canvas');
    base.width = w * dpr; base.height = h * dpr;
    const b = base.getContext('2d');
    b.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cell = (LAND.step / 360) * w;
    const r = cell * 0.46;
    const hex = (x, y, rr) => { b.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + (i * Math.PI) / 3; b.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)); } b.closePath(); };
    for (const [lon, lat] of LAND.dots) {
      const [x, y] = proj(lon, lat, w, h);
      let col = light ? [148, 163, 196] : [38, 78, 150], alpha = (light ? 0.55 : 0.42) + 0.18 * Math.sin(lon * 0.37 + lat * 0.21);
      for (const p of places) {
        const d = Math.hypot(lon - p.lon, (lat - p.lat) * 1.2);
        if (d < 9) { const k = 1 - d / 9; col = col.map((c, i) => Math.round(c + (COLORS[p.kind][i] - c) * k * 0.85)); alpha = Math.max(alpha, 0.5 + 0.45 * k); }
      }
      const dh = Math.hypot(lon - HUB.lon, lat - HUB.lat);
      if (dh < 6) { const k = 1 - dh / 6; col = col.map((c, i) => Math.round(c + (COLORS.hub[i] - c) * k)); alpha = Math.max(alpha, 0.6 + 0.4 * k); }
      b.fillStyle = rgba(col, alpha);
      hex(x, y, r);
      b.fill();
    }

    const hub = proj(HUB.lon, HUB.lat, w, h);
    const arcs = places.map((p, i) => {
      const t = proj(p.lon, p.lat, w, h);
      const dist = Math.hypot(t[0] - hub[0], t[1] - hub[1]);
      const c = [(hub[0] + t[0]) / 2, (hub[1] + t[1]) / 2 - Math.max(40, dist * 0.38)];
      return { t, c, col: COLORS[p.kind], phase: i * 0.27, speed: 2600 + (i % 3) * 500 };
    });
    const bez = (a, c, z, t) => [(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * z[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * z[1]];

    let raf;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const draw = (now) => {
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(base, 0, 0, w, h);

      // varredura tipo radar
      const sx = ((now / 9000) % 1) * (w + 600) - 300;
      const g = ctx.createLinearGradient(sx - 260, 0, sx, 0);
      g.addColorStop(0, 'rgba(34,211,238,0)'); g.addColorStop(1, light ? 'rgba(8,145,178,0.05)' : 'rgba(34,211,238,0.045)');
      ctx.fillStyle = g; ctx.fillRect(sx - 260, 0, 260, h);
      const gl = ctx.createLinearGradient(0, 0, 0, h);
      gl.addColorStop(0, 'rgba(34,211,238,0)'); gl.addColorStop(0.5, light ? 'rgba(8,145,178,0.18)' : 'rgba(34,211,238,0.14)'); gl.addColorStop(1, 'rgba(34,211,238,0)');
      ctx.fillStyle = gl; ctx.fillRect(sx, 0, 1, h);

      for (const a of arcs) {
        // trilho
        ctx.beginPath(); ctx.moveTo(hub[0], hub[1]); ctx.quadraticCurveTo(a.c[0], a.c[1], a.t[0], a.t[1]);
        ctx.strokeStyle = rgba(a.col, 0.22); ctx.lineWidth = 1.2; ctx.stroke();
        // cometa
        const t = ((now / a.speed + a.phase) % 1.25);
        if (t <= 1) {
          const n = 18;
          for (let i = 0; i < n; i++) {
            const tt = t - (i / n) * 0.22;
            if (tt < 0) break;
            const [x, y] = bez(hub, a.c, a.t, tt);
            ctx.fillStyle = rgba(a.col, (1 - i / n) * 0.9);
            ctx.beginPath(); ctx.arc(x, y, 2.4 * (1 - i / n) + 0.6, 0, Math.PI * 2); ctx.fill();
          }
        }
        // pulso no destino
        const pt = ((now / 1800 + a.phase) % 1);
        ctx.strokeStyle = rgba(a.col, 0.7 * (1 - pt)); ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(a.t[0], a.t[1], 4 + pt * 16, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = rgba(a.col, 1); ctx.shadowColor = rgba(a.col, 0.9); ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(a.t[0], a.t[1], 3.5, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
      }
      // base São Paulo
      for (let k = 0; k < 2; k++) {
        const pt = ((now / 2200 + k * 0.5) % 1);
        ctx.strokeStyle = rgba(COLORS.hub, 0.8 * (1 - pt)); ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(hub[0], hub[1], 5 + pt * 22, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = light ? '#1683e0' : '#fff'; ctx.shadowColor = rgba(COLORS.hub, 1); ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.arc(hub[0], hub[1], 4, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;

      if (!reduce) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [size, places, light]);

  // Cards presos aos países (evita sobreposição simples)
  const cards = useMemo(() => {
    const { w, h } = size;
    if (!w) return [];
    const out = places.map((p) => { const [x, y] = proj(p.lon, p.lat, w, h); return { ...p, x, y, below: false }; }).sort((a, b) => a.y - b.y);
    for (let i = 0; i < out.length; i++) for (let j = 0; j < i; j++) {
      if (Math.abs(out[i].x - out[j].x) < 140 && Math.abs(out[i].y - out[j].y) < 52 && !out[j].below) out[i].below = true;
    }
    return out;
  }, [places, size]);
  const [hx, hy] = size.w ? proj(HUB.lon, HUB.lat, size.w, size.h) : [0, 0];

  return (
    <div className="wmap" ref={wrap}>
      <canvas ref={canvas} style={{ width: '100%', height: '100%' }} aria-hidden="true" />
      {size.w > 0 && (
        <>
          <div className="pin hub" style={{ left: hx, top: hy }}><span className="pin-ic">●</span><div><b>{HUB.name}</b><small>Base</small></div></div>
          {cards.map((c, i) => (
            <div key={c.country} className={'pin ' + c.kind + (c.below ? ' below' : '')} style={{ left: c.x, top: c.y, animationDelay: `${0.15 + i * 0.12}s` }}>
              <span className="pin-ic">{c.kind === 'venda' ? '↗' : '◆'}</span>
              <div>
                <b>{countryLabel(c.country)}</b>
                <small>{[c.vendas && `${c.vendas} venda${c.vendas > 1 ? 's' : ''}`, c.clientes && `${c.clientes} cliente${c.clientes > 1 ? 's' : ''}`].filter(Boolean).join(' · ')}</small>
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
