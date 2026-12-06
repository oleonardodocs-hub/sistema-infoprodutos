import { useEffect, useRef, useState } from 'react'

const store = {
  get: (k: string) => { try { return localStorage.getItem(k) } catch { return null } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* sem armazenamento */ } },
}

/* ---------- sons de interface (desligados por padrão) ---------- */
let ctx: AudioContext | null = null
export const sound = {
  on: () => store.get('cc:sound') === '1',
  toggle() { store.set('cc:sound', sound.on() ? '0' : '1'); if (sound.on()) sound.play('open') },
  play(kind: 'click' | 'open' | 'think' | 'boot') {
    if (!sound.on()) return
    try {
      ctx = ctx || new AudioContext()
      const seq: Record<string, [number, number, number][]> = {
        click: [[1400, 0, 0.05]],
        open: [[520, 0, 0.12], [880, 0.08, 0.16]],
        think: [[300, 0, 0.25], [450, 0.12, 0.25], [700, 0.24, 0.3]],
        boot: [[200, 0, 0.4], [400, 0.25, 0.4], [800, 0.5, 0.5]],
      }
      for (const [f, at, dur] of seq[kind]) {
        const o = ctx.createOscillator(), g = ctx.createGain()
        o.type = 'sine'; o.frequency.value = f
        const t = ctx.currentTime + at
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
        o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur)
      }
    } catch { /* áudio indisponível */ }
  },
}

/* ---------- número que sobe animado ---------- */
export function CountUp({ value, format }: { value: number | null; format: (n: number | null) => string }) {
  const [shown, setShown] = useState(value ?? 0)
  const from = useRef(0)
  useEffect(() => {
    if (value === null || !Number.isFinite(value)) return
    const start = performance.now(), a = from.current, b = value
    let raf = 0
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / 900), e = 1 - Math.pow(1 - k, 3)
      setShown(a + (b - a) * e)
      if (k < 1) raf = requestAnimationFrame(step); else from.current = b
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value])
  return <>{value === null || !Number.isFinite(value) ? format(null) : format(shown)}</>
}

/* ---------- fundo: rede neural em movimento ---------- */
export function NeuralBackground() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current!, c = cv.getContext('2d')!
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let w = 0, h = 0, raf = 0
    const nodes: { x: number; y: number; vx: number; vy: number }[] = []
    const size = () => {
      const dpr = Math.min(devicePixelRatio || 1, 1.5)
      w = innerWidth; h = innerHeight; cv.width = w * dpr; cv.height = h * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0)
      const n = Math.min(140, Math.round((w * h) / 26000))
      while (nodes.length < n) nodes.push({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * 0.25, vy: (Math.random() - 0.5) * 0.25 })
      nodes.length = n
    }
    size(); addEventListener('resize', size)
    const draw = () => {
      raf = requestAnimationFrame(draw)
      if (document.hidden) return
      c.clearRect(0, 0, w, h)
      for (const p of nodes) {
        if (!reduce) { p.x += p.vx; p.y += p.vy }
        if (p.x < 0 || p.x > w) p.vx *= -1
        if (p.y < 0 || p.y > h) p.vy *= -1
      }
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i]
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j], dx = a.x - b.x, dy = a.y - b.y, d = dx * dx + dy * dy
          if (d < 140 * 140) {
            c.strokeStyle = `rgba(40,150,255,${0.12 * (1 - Math.sqrt(d) / 140)})`
            c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke()
          }
        }
        c.fillStyle = 'rgba(90,190,255,0.5)'
        c.fillRect(a.x - 1, a.y - 1, 2, 2)
      }
    }
    draw()
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', size) }
  }, [])
  return <canvas className="neural" ref={ref} aria-hidden />
}

/* ---------- abertura (uma vez por dia) ---------- */
const BOOT = ['Conectando agentes', 'Carregando produtos', 'Mapeando países', 'Sincronizando métricas', 'Sistema online']
export function Boot({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    sound.play('boot')
    const t = setInterval(() => setI((x) => x + 1), 380)
    const end = setTimeout(onDone, 2300)
    return () => { clearInterval(t); clearTimeout(end) }
  }, []) // eslint-disable-line
  return (
    <div className="boot" onClick={onDone}>
      <div className="boot-core"><i /><i /><i /><b /></div>
      <h1>NEXXT · CENTRO DE COMANDO</h1>
      <ul>{BOOT.slice(0, i + 1).map((s, k) => <li key={s} className={k === i ? 'now' : ''}>{s}{k < i ? ' ✓' : '…'}</li>)}</ul>
      <div className="boot-bar"><u style={{ width: `${Math.min(100, ((i + 1) / BOOT.length) * 100)}%` }} /></div>
    </div>
  )
}
export const bootDue = () => {
  const today = new Date().toDateString()
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  if (store.get('cc:boot') === today) return false
  store.set('cc:boot', today)
  return true
}
