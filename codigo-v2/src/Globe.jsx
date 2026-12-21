import { useEffect, useRef } from 'react';
import createGlobe from 'cobe';

const COORDS = {
  Brazil: [-14.2, -51.9], Portugal: [39.4, -8.2], Spain: [40.4, -3.7], Italy: [41.9, 12.6], France: [46.2, 2.2],
  Germany: [51.2, 10.4], 'United Kingdom': [55.4, -3.4], 'United States': [37.1, -95.7], Mexico: [23.6, -102.6],
  Colombia: [4.6, -74.3], Argentina: [-38.4, -63.6], Chile: [-35.7, -71.5], Peru: [-9.2, -75.0], Ecuador: [-1.8, -78.2],
  Uruguay: [-32.5, -55.8], Paraguay: [-23.4, -58.4], Bolivia: [-16.3, -63.6], Venezuela: [6.4, -66.6], Canada: [56.1, -106.3],
  Switzerland: [46.8, 8.2], Belgium: [50.5, 4.5], Netherlands: [52.1, 5.3], Austria: [47.5, 14.6], Ireland: [53.4, -8.2],
  Japan: [36.2, 138.3], Australia: [-25.3, 133.8], Angola: [-11.2, 17.9], Mozambique: [-18.7, 35.5], 'Dominican Republic': [18.7, -70.2],
  'Costa Rica': [9.7, -83.8], Guatemala: [15.8, -90.2], Panama: [8.5, -80.8], Poland: [51.9, 19.1], Romania: [45.9, 24.9],
};

export default function Globe({ countries = [], size = 340 }) {
  const ref = useRef(null);
  useEffect(() => {
    const max = Math.max(1, ...countries.map((c) => c.orders));
    const markers = countries.filter((c) => COORDS[c.country]).map((c) => ({ location: COORDS[c.country], size: 0.04 + 0.08 * (c.orders / max) }));
    const first = countries.find((c) => COORDS[c.country]);
    let phi = first ? -COORDS[first.country][1] * Math.PI / 180 - Math.PI / 2 : 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const host = ref.current;
    const canvas = document.createElement('canvas');
    canvas.style.cssText = `width:${size}px;height:${size}px;max-width:100%;aspect-ratio:1`;
    const box = document.createElement('div');
    box.appendChild(canvas);
    host.appendChild(box);
    const globe = createGlobe(canvas, {
      devicePixelRatio: dpr, width: size * dpr, height: size * dpr, phi, theta: 0.28,
      dark: 1, diffuse: 1.3, mapSamples: 14000, mapBrightness: 5,
      baseColor: [0.12, 0.24, 0.42], markerColor: [0.1, 0.9, 1], glowColor: [0.05, 0.35, 0.7], markers,
    });
    let raf;
    const loop = () => { phi += 0.0025; globe.update({ phi }); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); globe.destroy(); host.replaceChildren(); };
  }, [JSON.stringify(countries), size]);
  return <div ref={ref} className="globe-host" />;
}
