import { useEffect, useRef } from 'react';
import createGlobe from 'cobe';
import { COUNTRIES } from './config.js';

const COLOR = { venda: [0.13, 0.83, 0.93], cliente: [0.2, 0.83, 0.6] };

// points: [{ country, n, kind: 'venda' | 'cliente' }]
export default function Globe({ points = [], size = 300 }) {
  const ref = useRef(null);
  useEffect(() => {
    const valid = points.filter((p) => COUNTRIES[p.country]);
    const max = Math.max(1, ...valid.map((p) => p.n));
    const markers = valid.map((p) => ({ location: [COUNTRIES[p.country][1], COUNTRIES[p.country][2]], size: 0.04 + 0.07 * (p.n / max), color: COLOR[p.kind] }));
    const first = valid[0];
    let phi = first ? -COUNTRIES[first.country][2] * Math.PI / 180 - Math.PI / 2 : 0;
    const host = ref.current;
    const canvas = document.createElement('canvas');
    canvas.style.cssText = `width:${size}px;height:${size}px;max-width:100%;aspect-ratio:1`;
    const box = document.createElement('div');
    box.appendChild(canvas);
    host.appendChild(box);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const globe = createGlobe(canvas, {
      devicePixelRatio: dpr, width: size * dpr, height: size * dpr, phi, theta: 0.28,
      dark: 1, diffuse: 1.3, mapSamples: 14000, mapBrightness: 5,
      baseColor: [0.12, 0.24, 0.42], markerColor: COLOR.venda, glowColor: [0.05, 0.35, 0.7], markers,
    });
    let raf;
    const loop = () => { phi += 0.0025; globe.update({ phi }); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); globe.destroy(); host.replaceChildren(); };
  }, [JSON.stringify(points), size]);
  return <div ref={ref} className="globe-host" />;
}
