import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { geoEquirectangular, geoPath, geoCentroid } from 'd3-geo'
import { feature } from 'topojson-client'
import countriesTopo from 'world-atlas/countries-110m.json'
import landTopo from 'world-atlas/land-110m.json'
import { countryNumeric } from './countries'

export type Spot = { code: string; name: string; products: string[] }

const HOME = { lat: -23.55, lon: -46.63 } // São Paulo
const land: any = feature(landTopo as any, (landTopo as any).objects.land)
const countryFeatures: any[] = (feature(countriesTopo as any, (countriesTopo as any).objects.countries) as any).features

const W = 2048, H = 1024
function rasterize(draw: (ctx: CanvasRenderingContext2D, path: any) => void) {
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  const proj = geoEquirectangular().scale(W / (2 * Math.PI)).translate([W / 2, H / 2])
  draw(ctx, geoPath(proj, ctx))
  return ctx.getImageData(0, 0, W, H).data
}
const sampleAt = (img: Uint8ClampedArray, lat: number, lon: number) => {
  const x = Math.min(W - 1, Math.max(0, Math.floor(((lon + 180) / 360) * W)))
  const y = Math.min(H - 1, Math.max(0, Math.floor(((90 - lat) / 180) * H)))
  const i = (y * W + x) * 4
  return [img[i], img[i + 1], img[i + 2], img[i + 3]]
}
let landImg: Uint8ClampedArray | null = null

export const toVec = (lat: number, lon: number, r = 1) => {
  const phi = ((90 - lat) * Math.PI) / 180, th = ((lon + 180) * Math.PI) / 180
  return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th))
}

const dotVert = `
attribute float size; attribute vec3 color; attribute float hot;
uniform float uTime; varying vec3 vColor; varying float vHot; varying float vFace;
void main(){
  vec4 mv = modelViewMatrix * vec4(position,1.0);
  vec3 n = normalize(normalMatrix * normalize(position));
  vFace = n.z;
  float tw = hot > 0.5 ? 1.0 + 0.35*sin(uTime*3.0 + position.x*20.0) : 1.0;
  gl_PointSize = size * tw * (300.0 / -mv.z);
  vColor = color; vHot = hot;
  gl_Position = projectionMatrix * mv;
}`
const dotFrag = `
varying vec3 vColor; varying float vHot; varying float vFace;
void main(){
  vec2 c = gl_PointCoord - 0.5; float d = length(c);
  if (d > 0.5) discard;
  float a = smoothstep(0.5, 0.0, d);
  float face = smoothstep(-0.05, 0.35, vFace);
  gl_FragColor = vec4(vColor, a * face * (vHot > 0.5 ? 1.0 : 0.85));
}`
const atmoVert = `varying vec3 vN; void main(){ vN = normalize(normalMatrix*normal); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `
const atmoFrag = `uniform float uPower; uniform vec3 uColor; varying vec3 vN;
void main(){ float i = pow(clamp(0.62 - dot(vN, vec3(0.0,0.0,1.0)), 0.0, 1.0), 4.0) * uPower; gl_FragColor = vec4(uColor, 1.0) * i; }`
const coreFrag = `varying vec3 vN; void main(){ float f = pow(1.0 - max(dot(vN, vec3(0.0,0.0,1.0)),0.0), 2.5);
  vec3 base = mix(vec3(0.008,0.04,0.11), vec3(0.03,0.12,0.30), 1.0-f*0.2); gl_FragColor = vec4(base + vec3(0.0,0.45,0.9)*f*0.6, 1.0);} `
const arcVert = `attribute float t; varying float vT; void main(){ vT = t; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `
const arcFrag = `uniform float uTime; uniform float uOff; varying float vT;
void main(){ float head = fract(uTime*0.35 + uOff); float d = vT - head; float trail = d < 0.0 && d > -0.25 ? 1.0 + d*4.0 : 0.0;
  float base = 0.18; vec3 col = mix(vec3(1.0,0.69,0.13), vec3(0.6,0.95,1.0), trail);
  gl_FragColor = vec4(col, base + trail*0.95);} `

export function Globe3D({ spots, thinking, onActivate }: { spots: Spot[]; thinking: boolean; onActivate: () => void }) {
  const host = useRef<HTMLDivElement>(null)
  const labels = useRef<HTMLDivElement>(null)
  const think = useRef(thinking)
  const activate = useRef(onActivate)
  const [tip, setTip] = useState<{ x: number; y: number; s: Spot } | null>(null)
  const [noGL, setNoGL] = useState(false)
  think.current = thinking
  activate.current = onActivate
  const key = spots.map((s) => s.code + s.products.length).join(',')

  useEffect(() => {
    const el = host.current!
    let w = el.clientWidth, h = el.clientHeight
    let renderer: THREE.WebGLRenderer
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }) }
    catch { setNoGL(true); return }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(w, h)
    el.appendChild(renderer.domElement)
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(32, w / h, 0.1, 100)
    camera.position.set(0, 0, 4.6)
    const globe = new THREE.Group()
    scene.add(globe)

    // núcleo
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.985, 96, 96), new THREE.ShaderMaterial({ vertexShader: atmoVert, fragmentShader: coreFrag }))
    globe.add(core)
    // atmosfera
    const atmoMat = new THREE.ShaderMaterial({ vertexShader: atmoVert, fragmentShader: atmoFrag, side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, uniforms: { uPower: { value: 1.0 }, uColor: { value: new THREE.Color('#1fb8ff') } } })
    const atmo = new THREE.Mesh(new THREE.SphereGeometry(1.16, 64, 64), atmoMat)
    scene.add(atmo)

    // pontos de terra e países ativos
    if (!landImg) landImg = rasterize((ctx, path) => { ctx.fillStyle = '#fff'; ctx.beginPath(); path(land); ctx.fill() })
    const actives = spots.map((s, i) => {
      const num = countryNumeric(s.code)
      const f = countryFeatures.find((x) => String(x.id).padStart(3, '0') === num)
      return f ? { s, f, i, c: geoCentroid(f) as [number, number] } : null
    }).filter(Boolean) as { s: Spot; f: any; i: number; c: [number, number] }[]
    const actImg = rasterize((ctx, path) => actives.forEach((a) => { ctx.fillStyle = `rgb(${a.i + 1},0,255)`; ctx.beginPath(); path(a.f); ctx.fill() }))

    const N = 36000, pos: number[] = [], col: number[] = [], size: number[] = [], hot: number[] = []
    const golden = Math.PI * (3 - Math.sqrt(5))
    const cBase = new THREE.Color('#3c8dff'), cHot = new THREE.Color('#66f6ff')
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2, rad = Math.sqrt(1 - y * y), th = golden * i
      const x = Math.cos(th) * rad, z = Math.sin(th) * rad
      const lat = (Math.asin(y) * 180) / Math.PI
      const lon = (((Math.atan2(z, -x) * 180) / Math.PI) - 180 + 540) % 360 - 180
      if (sampleAt(landImg, lat, lon)[3] < 128) continue
      const isHot = actImg[((Math.floor(((90 - lat) / 180) * H) * W + Math.floor(((lon + 180) / 360) * W)) * 4) + 3] > 128
      const v = toVec(lat, lon, 1.0)
      pos.push(v.x, v.y, v.z)
      const c = isHot ? cHot : cBase.clone().multiplyScalar(0.7 + Math.random() * 0.5)
      col.push(c.r, c.g, c.b)
      size.push(isHot ? 0.085 : 0.05)
      hot.push(isHot ? 1 : 0)
    }
    const dg = new THREE.BufferGeometry()
    dg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    dg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    dg.setAttribute('size', new THREE.Float32BufferAttribute(size, 1))
    dg.setAttribute('hot', new THREE.Float32BufferAttribute(hot, 1))
    const dotMat = new THREE.ShaderMaterial({ vertexShader: dotVert, fragmentShader: dotFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 } } })
    globe.add(new THREE.Points(dg, dotMat))

    // arcos a partir de São Paulo
    const arcMats: THREE.ShaderMaterial[] = []
    const home = toVec(HOME.lat, HOME.lon, 1.0)
    actives.forEach((a, idx) => {
      const end = toVec(a.c[1], a.c[0], 1.0)
      const dist = home.distanceTo(end)
      const mid = home.clone().add(end).multiplyScalar(0.5).normalize().multiplyScalar(1 + dist * 0.38)
      const curve = new THREE.QuadraticBezierCurve3(home, mid, end)
      const pts = curve.getPoints(90)
      const g = new THREE.BufferGeometry().setFromPoints(pts)
      g.setAttribute('t', new THREE.Float32BufferAttribute(pts.map((_, i) => i / 90), 1))
      const m = new THREE.ShaderMaterial({ vertexShader: arcVert, fragmentShader: arcFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uOff: { value: idx * 0.27 } } })
      arcMats.push(m)
      globe.add(new THREE.Line(g, m))
    })
    // marcadores pulsando
    const rings: { m: THREE.Mesh; v: THREE.Vector3; ph: number }[] = []
    const mkRing = (lat: number, lon: number, color: string, ph: number) => {
      const v = toVec(lat, lon, 1.004)
      const m = new THREE.Mesh(new THREE.RingGeometry(0.018, 0.026, 40), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }))
      m.position.copy(v); m.lookAt(v.clone().multiplyScalar(2))
      globe.add(m); rings.push({ m, v, ph })
      const dot = new THREE.Mesh(new THREE.CircleGeometry(0.011, 20), new THREE.MeshBasicMaterial({ color: '#ffffff' }))
      dot.position.copy(v); dot.lookAt(v.clone().multiplyScalar(2)); globe.add(dot)
    }
    actives.forEach((a, i) => mkRing(a.c[1], a.c[0], '#00e5ff', i * 0.3))
    mkRing(HOME.lat, HOME.lon, '#ffb020', 0.5)

    // aura de IA: partículas orbitando
    const AP = 900, ap: number[] = [], aseed: number[] = []
    for (let i = 0; i < AP; i++) {
      const r = 1.28 + Math.random() * 0.55, a = Math.random() * Math.PI * 2, yy = (Math.random() - 0.5) * 0.25 * r
      ap.push(Math.cos(a) * r, yy, Math.sin(a) * r); aseed.push(Math.random())
    }
    const ag = new THREE.BufferGeometry()
    ag.setAttribute('position', new THREE.Float32BufferAttribute(ap, 3))
    const auraMat = new THREE.PointsMaterial({ color: '#7fe8ff', size: 0.012, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })
    const aura = new THREE.Points(ag, auraMat)
    aura.rotation.x = 0.42
    scene.add(aura)
    const aura2 = aura.clone(); aura2.rotation.x = -0.55; aura2.rotation.z = 0.5; scene.add(aura2)
    // anéis orbitais
    const orbit = (r: number, tilt: number, color: string, op: number) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0016, 8, 200), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending }))
      m.rotation.x = Math.PI / 2 + tilt; scene.add(m); return m
    }
    const o1 = orbit(1.42, 0.35, '#00e5ff', 0.5), o2 = orbit(1.6, -0.5, '#3c8dff', 0.35), o3 = orbit(1.33, 1.1, '#ffb020', 0.3)

    // rotação inicial: mostra o primeiro país ativo
    const start = actives[0] ? actives[0].c : [HOME.lon, HOME.lat]
    globe.rotation.y = -((start[0] + 90) * Math.PI) / 180 + 0.5
    globe.rotation.x = (start[1] * Math.PI) / 180 * 0.5

    // interação
    let drag: null | { x: number; y: number; rx: number; ry: number; moved: boolean } = null
    let hover = false
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2()
    const onDown = (e: PointerEvent) => { drag = { x: e.clientX, y: e.clientY, rx: globe.rotation.x, ry: globe.rotation.y, moved: false }; renderer.domElement.setPointerCapture(e.pointerId) }
    const onMove = (e: PointerEvent) => {
      const b = renderer.domElement.getBoundingClientRect()
      if (drag) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y
        if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true
        globe.rotation.y = drag.ry + dx * 0.006
        globe.rotation.x = Math.max(-1.1, Math.min(1.1, drag.rx + dy * 0.006))
        return
      }
      ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1)
      ray.setFromCamera(ndc, camera)
      const hit = ray.intersectObject(core)[0]
      el.style.cursor = hit ? 'pointer' : 'default'
      if (!hit) { setTip(null); return }
      const p = globe.worldToLocal(hit.point.clone()).normalize()
      const lat = (Math.asin(p.y) * 180) / Math.PI
      const lon = (((Math.atan2(p.z, -p.x) * 180) / Math.PI) - 180 + 540) % 360 - 180
      const px = sampleAt(actImg, lat, lon)
      const a = px[3] > 128 ? actives.find((x) => x.i === px[0] - 1) : null
      setTip(a ? { x: e.clientX - b.left, y: e.clientY - b.top, s: a.s } : null)
    }
    const onUp = () => { if (drag && !drag.moved) activate.current(); drag = null }
    const onEnter = () => { hover = true }
    const onLeave = () => { hover = false; drag = null; setTip(null) }
    const cv = renderer.domElement
    cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove)
    cv.addEventListener('pointerup', onUp); cv.addEventListener('pointerenter', onEnter); cv.addEventListener('pointerleave', onLeave)

    const ro = new ResizeObserver(() => {
      w = el.clientWidth; h = el.clientHeight
      renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix()
    })
    ro.observe(el)

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const clock = new THREE.Timer()
    let raf = 0, energy = 0
    const tmp = new THREE.Vector3()
    const labelEls = () => labels.current ? Array.from(labels.current.children) as HTMLElement[] : []
    const loop = () => {
      raf = requestAnimationFrame(loop)
      if (document.hidden) return
      clock.update(); const dt = Math.min(clock.getDelta(), 0.05), t = clock.getElapsed()
      energy += ((think.current ? 1 : 0) - energy) * Math.min(1, dt * 3)
      if (!drag && !reduce) globe.rotation.y += dt * (hover ? 0.02 : 0.07 + energy * 0.5)
      dotMat.uniforms.uTime.value = t
      arcMats.forEach((m) => (m.uniforms.uTime.value = t * (1 + energy * 2)))
      atmoMat.uniforms.uPower.value = 0.85 + Math.sin(t * 1.6) * 0.12 + energy * 0.9
      aura.rotation.y += dt * (0.12 + energy * 1.6); aura2.rotation.y -= dt * (0.08 + energy * 1.2)
      auraMat.opacity = 0.45 + energy * 0.45 + Math.sin(t * 2) * 0.08
      auraMat.size = 0.012 + energy * 0.01
      o1.rotation.z += dt * (0.2 + energy * 2); o2.rotation.z -= dt * (0.12 + energy * 1.5); o3.rotation.z += dt * (0.3 + energy)
      for (const r of rings) {
        const k = ((t * 0.8 + r.ph) % 1)
        r.m.scale.setScalar(1 + k * 2.4); (r.m.material as THREE.MeshBasicMaterial).opacity = 1 - k
      }
      // rótulos HTML seguindo o globo
      labelEls().forEach((lab, i) => {
        const a = actives[i]
        if (!a) return
        tmp.copy(toVec(a.c[1], a.c[0], 1.02)).applyMatrix4(globe.matrixWorld)
        const facing = tmp.clone().normalize().dot(camera.position.clone().normalize())
        tmp.project(camera)
        lab.style.transform = `translate(${((tmp.x + 1) / 2) * w}px, ${((1 - tmp.y) / 2) * h}px)`
        lab.style.opacity = facing > 0.25 ? '1' : '0'
      })
      renderer.render(scene, camera)
    }
    loop()

    return () => {
      cancelAnimationFrame(raf); ro.disconnect()
      cv.removeEventListener('pointerdown', onDown); cv.removeEventListener('pointermove', onMove)
      cv.removeEventListener('pointerup', onUp); cv.removeEventListener('pointerenter', onEnter); cv.removeEventListener('pointerleave', onLeave)
      scene.traverse((o: any) => { o.geometry?.dispose?.(); o.material?.dispose?.() })
      renderer.dispose(); cv.remove()
    }
  }, [key]) // eslint-disable-line

  const known = spots.filter((s) => countryFeatures.some((f) => String(f.id).padStart(3, '0') === countryNumeric(s.code)))
  return (
    <div className="g3" ref={host}>
      <div className="g3-aura" aria-hidden />
      {noGL && (
        <button className="g3-fallback" onClick={() => activate.current()}>
          <b>Núcleo de IA</b>
          <span>{spots.length ? spots.map((s) => s.name).join(' · ') : 'Nenhum país ativo'}</span>
          <small>Este navegador não exibe 3D. Clique para acionar o agente.</small>
        </button>
      )}
      <div className="g3-labels" ref={labels} aria-hidden>
        {known.map((s) => <span key={s.code}><b>{s.name}</b> {s.products.length}</span>)}
      </div>
      {tip && (
        <div className="cc-tip" style={{ left: tip.x, top: tip.y }}>
          <b>{tip.s.name}</b>
          {tip.s.products.map((n) => <span key={n}>{n}</span>)}
        </div>
      )}
    </div>
  )
}
