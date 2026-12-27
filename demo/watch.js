// A watch movement, beating slowly. Every wheel turns by its tooth count, and the teeth mesh.
import * as THREE from 'three'
import { look, rod, worn } from '../src/surfaces.js'
const TAU = Math.PI * 2, V2 = (r, a) => new THREE.Vector2(r * Math.cos(a), r * Math.sin(a)), clamp = (v) => Math.min(1, Math.max(0, v)), ease = (v) => { v = clamp(v); return v * v * (3 - 2 * v) }
export const studio = { center: [0, 0, 0.5], radius: 7.5, sun: { from: [-5, 6, 7], power: 2.6, size: 0.16, color: '#ffe6c6' }, sky: { power: 2.5, top: '#dfe9f5', side: '#efe4d3', ground: '#6b5f50', low: -0.2 }, exposure: 1.12, vignette: 0.45, bloom: 0.07,
  boxes: [[-7, 6, 5, 7, 6, 7], [8, 1, 5, 2, 9, 6], [0, 9, 7, 10, 3, 5], [2, -9, 6, 10, 2, 1.5], [0, 0, 14, 6, 6, 1.1], [-9, -3, 3, 5, 6, 1.6], [9, -6, 3, 5, 5, 1.2]], room: { wall: '#524f4a' } }

export default function build({ scene: s, cam }) {
  cam.fov = 26; cam.updateProjectionMatrix(); s.background = new THREE.Color('#0d0f10')
  const add = (g, m, x = 0, y = 0, z = 0, p = s) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o }
  const solid = (sh, d, b = 0.02, seg = 48) => new THREE.ExtrudeGeometry(sh, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelOffset: -b, bevelThickness: b, bevelSegments: 3, curveSegments: seg }).translate(0, 0, b)
  const pin = (r, h, b = 0.02) => rod(r, h, b, 40).rotateX(Math.PI / 2).translate(0, 0, h / 2)
  const circle = (r) => { const h = new THREE.Path(); h.absarc(0, 0, r, 0, TAU, true); return h }
  const plainMetal = (color, roughness) => new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness }), brass = plainMetal('#e3bd74', 0.27), steel = plainMetal('#cfd2d5', 0.24), blue = plainMetal('#16318c', 0.22), dark = look.matte('#0b0b0c')
  const post = plainMetal('#c9c8c4', 0.42), nickel = worn(plainMetal('#c4c3bf', 0.34), { scale: 1.2, colour: 0.05, shine: 0.12, bump: 0.0012, fine: 24, grain: [0.05, 1, 1] }), ruby = new THREE.MeshPhysicalMaterial({ color: '#b3102f', roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, emissive: '#4a0010', emissiveIntensity: 0.6 })

  // table, case ring, main plate with a turned (perlage) finish
  add(new THREE.PlaneGeometry(60, 60), worn(new THREE.MeshPhysicalMaterial({ color: '#33251c', roughness: 0.62 }), { scale: 0.8, colour: 0.4, shine: 0.3, bump: 0.02, fine: 16 }), 0, 0, -1.4)
  const ring = new THREE.Shape(); ring.absarc(0, 0, 4.95, 0, TAU); ring.holes.push(circle(4.42)); add(solid(ring, 1.7, 0.09, 128), plainMetal('#d5d7d8', 0.13), 0, 0, -1.1)
  { const N = 2048, c = Object.assign(document.createElement('canvas'), { width: N, height: N }), g = c.getContext('2d'), k = N / 9; g.fillStyle = '#8d9092'; g.fillRect(0, 0, N, N); let q = 0 // spots ground one over the next: each one shines along its own turning marks
    for (let j = -15; j <= 15; j++) for (let i = -14; i <= 14; i++) { const x = N / 2 + (i + (j & 1) / 2) * 0.34 * k, y = N / 2 + j * 0.3 * k, R = 0.235 * k, a = 0.5 + 0.5 * Math.sin(++q * 12.9), h = g.createConicGradient(0.6 + a * 0.3, x, y); for (let m = 0; m <= 16; m++) { const v = 128 + 62 * Math.cos(m / 16 * TAU * 2); h.addColorStop(m / 16, `rgb(${v},${v + 1},${v + 2})`) } g.fillStyle = h; g.beginPath(); g.arc(x, y, R, 0, TAU); g.fill()
        g.lineWidth = 0.7; for (let m = 1; m < 9; m++) { g.strokeStyle = m % 2 ? 'rgba(20,24,28,.16)' : 'rgba(255,255,255,.14)'; g.beginPath(); g.arc(x, y, R * m / 9, 0, TAU); g.stroke() } g.strokeStyle = 'rgba(15,18,20,.35)'; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, R, 0, TAU); g.stroke() }
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(1 / 9, 1 / 9); map.offset.set(0.5, 0.5); map.anisotropy = 8
    const plate = new THREE.Shape(); plate.absarc(0, 0, 4.4, 0, TAU); add(solid(plate, 0.6, 0.05, 128), [new THREE.MeshPhysicalMaterial({ map, metalness: 0.85, roughness: 0.42 }), steel], 0, 0, -0.6) }

  // wheels
  const M = 0.05
  const toothed = (n, spokes, hub, rim) => { const r = n * M / 2, p = []; for (let i = 0; i < n; i++) for (const [k, q] of [[-0.27, -0.055], [-0.2, 0.012], [-0.07, 0.05], [0.07, 0.05], [0.2, 0.012], [0.27, -0.055]]) p.push(V2(r + q, (i + k) / n * TAU))
    const sh = new THREE.Shape(p); if (spokes) for (let i = 0; i < spokes; i++) { const a = i / spokes * TAU, w0 = 0.075 / hub, w1 = 0.055 / rim, h = new THREE.Path(), P = []; for (let j = 0; j <= 14; j++) P.push(V2(rim, a + w1 + (TAU / spokes - 2 * w1) * j / 14)); for (let j = 14; j >= 0; j--) P.push(V2(hub, a + w0 + (TAU / spokes - 2 * w0) * j / 14)); h.setFromPoints(P); sh.holes.push(h) } return sh }
  const wheel = (x, y, n, z, spokes, pinion, zp, lp, m = brass) => { const g = new THREE.Group(); g.position.set(x, y, 0); s.add(g); const r = n * M / 2; add(solid(toothed(n, spokes, r * 0.24, r - 0.2), 0.13, 0.014), m, 0, 0, z, g); add(pin(r * 0.17, 0.2), m, 0, 0, z, g); if (pinion) add(solid(toothed(pinion), lp, 0.01), steel, 0, 0, zp, g); add(pin(0.055, 1.52, 0.02), steel, 0, 0, 0, g); return g }
  const at = (p, d, a) => [p[0] + d * Math.cos(a), p[1] + d * Math.sin(a)], rad = Math.PI / 180, dist = (a, b) => (a + b) * M / 2
  const pC = [-0.35, -0.25], aB = 212 * rad, aT = 112 * rad, aF = 8 * rad, aE = -46 * rad, pB = at(pC, dist(76, 12), aB), pT = at(pC, dist(60, 10), aT), pF = at(pT, dist(48, 10), aF), pE = at(pF, dist(44, 8), aE), aP = -84 * rad, pP = at(pE, 1.02, aP), pW = at(pP, 1.2, aP)
  const barrel = wheel(...pB, 76, 0.3, 0), centre = wheel(...pC, 60, 0.72, 5, 12, 0.24, 0.42), third = wheel(...pT, 48, 1.02, 5, 10, 0.68, 0.3), fourth = wheel(...pF, 44, 0.44, 5, 10, 0.98, 0.26), escape = new THREE.Group()
  { const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 1024 }), g = c.getContext('2d'), h = g.createConicGradient(0.4, 512, 512); for (let i = 0; i <= 48; i++) { const v = 188 + 40 * Math.cos(i / 48 * TAU * 3); h.addColorStop(i / 48, `rgb(${v + 8},${v * 0.83},${v * 0.52})`) } g.fillStyle = h; g.fillRect(0, 0, 1024, 1024); for (let i = 2; i < 512; i += 1.6) { const q = Math.sin(i * 91.7); g.strokeStyle = q > 0 ? `rgba(255,240,200,${q * 0.16})` : `rgba(60,36,8,${-q * 0.2})`; g.lineWidth = 1.2; g.beginPath(); g.arc(512, 512, i, 0, TAU); g.stroke() }
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.repeat.set(1 / 3, 1 / 3); map.offset.set(0.5, 0.5); map.anisotropy = 8; const lid = new THREE.Shape(); lid.absarc(0, 0, 1.5, 0, TAU); add(solid(lid, 0.3, 0.04, 96), [new THREE.MeshPhysicalMaterial({ map, metalness: 0.92, roughness: 0.34 }), brass], 0, 0, 0.42, barrel) } // the lid, turned on a lathe
  { const g = solid(toothed(40), 0.12, 0.02); add(g, steel, 0, 0, 0.76, barrel); add(pin(0.34, 0.12), blue, 0, 0, 0.88, barrel) }
  // escape wheel: 15 hooked teeth
  { const p = []; for (let i = 0; i < 15; i++) { const a = i / 15 * TAU; p.push(V2(0.56, a - 0.16), V2(0.6, a - 0.05), V2(0.78, a + 0.02), V2(0.79, a + 0.055), V2(0.6, a + 0.085)) } const sh = new THREE.Shape(p); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU, P = []; for (let j = 0; j <= 10; j++) P.push(V2(0.47, a + 0.12 + (TAU / 4 - 0.24) * j / 10)); for (let j = 10; j >= 0; j--) P.push(V2(0.17, a + 0.3 + (TAU / 4 - 0.6) * j / 10)); sh.holes.push(new THREE.Path().setFromPoints(P)) }
    escape.position.set(...pE, 0); s.add(escape); add(solid(sh, 0.1, 0.012, 24), steel, 0, 0, 0.82, escape); add(solid(toothed(8), 0.42, 0.01), steel, 0, 0, 0.4, escape); add(pin(0.045, 1.52, 0.02), steel, 0, 0, 0, escape) }
  // pallet fork with two ruby stones
  const fork = new THREE.Group(); fork.position.set(...pP, 0); fork.rotation.z = aP; s.add(fork)
  { const sh = new THREE.Shape([[0.76, -0.17], [0.74, -0.07], [0.55, -0.055], [0.12, -0.07], [-0.2, -0.5], [-0.36, -0.56], [-0.33, -0.36], [-0.12, 0], [-0.33, 0.36], [-0.36, 0.56], [-0.2, 0.5], [0.12, 0.07], [0.55, 0.055], [0.74, 0.07], [0.76, 0.17], [0.6, 0.15], [0.5, 0.1], [0.5, -0.1], [0.6, -0.15]].slice(0, 15).map(([x, y]) => new THREE.Vector2(x, y))); add(solid(sh, 0.1, 0.015), steel, 0, 0, 0.84, fork)
    for (const k of [-1, 1]) { const o = add(new THREE.BoxGeometry(0.26, 0.09, 0.13), ruby, -0.4, k * 0.5, 0.89, fork); o.rotation.z = k * 0.5 } add(pin(0.05, 1.02, 0.02), steel, 0, 0, 0, fork) }
  // balance wheel, screws on its rim, hairspring
  const bal = new THREE.Group(); bal.position.set(...pW, 0); s.add(bal)
  { const sh = new THREE.Shape(); sh.absarc(0, 0, 1.3, 0, TAU); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, P = []; for (let j = 0; j <= 20; j++) P.push(V2(1.14, a + 0.06 + (TAU / 3 - 0.12) * j / 20)); for (let j = 20; j >= 0; j--) P.push(V2(0.2, a + 0.34 + (TAU / 3 - 0.68) * j / 20)); sh.holes.push(new THREE.Path().setFromPoints(P)) }
    add(solid(sh, 0.18, 0.025, 72), plainMetal('#e8c988', 0.18), 0, 0, 1.32, bal); for (let i = 0; i < 14; i++) { const a = (i + 0.5) / 14 * TAU, o = add(rod(0.065, 0.14, 0.015, 20), i % 7 === 3 ? blue : brass, 1.35 * Math.cos(a), 1.35 * Math.sin(a), 1.41, bal); o.rotation.z = a - Math.PI / 2 }
    add(pin(0.13, 0.2), steel, 0, 0, 1.5, bal); add(pin(0.045, 2.3, 0.02), steel, 0, 0, 0, bal); add(pin(0.2, 0.08), steel, 0, 0, 1.05, bal); add(pin(0.045, 0.3), ruby, -0.14 * Math.cos(aP), -0.14 * Math.sin(aP), 0.85, bal) }
  class Spiral extends THREE.Curve { getPoint(u, v = new THREE.Vector3()) { const a = u * TAU * 9, r = 0.13 + 0.72 * u; return v.set(r * Math.cos(a), r * Math.sin(a), 0) } }
  const hair = add(new THREE.TubeGeometry(new Spiral(), 900, 0.011, 6), blue, ...pW, 1.72), H0 = hair.geometry.attributes.position.array.slice(), hs = hair.geometry.attributes.position

  // finger bridges, jewels, blued screws
  const slot = (x, y, z, r, a) => { add(pin(r, 0.14, 0.03), blue, x, y, z); const o = add(new THREE.BoxGeometry(r * 1.7, r * 0.24, 0.02), dark, x, y, z + 0.135); o.rotation.z = a; o.castShadow = false }
  const jewel = (x, y, z, r = 0.15) => { const sh = new THREE.Shape(); sh.absarc(0, 0, r, 0, TAU); sh.holes.push(circle(r * 0.36)); const c = new THREE.Shape(); c.absarc(0, 0, r * 1.5, 0, TAU); c.holes.push(circle(r)); add(solid(c, 0.07, 0.02), plainMetal('#ecc874', 0.16), x, y, z - 0.01); add(solid(sh, 0.06, 0.02), ruby, x, y, z - 0.01) }
  const finger = (a, b, z, wa, wb, d = 0.24, bend = 0.25) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), waist = Math.min(wa, wb) * 0.58, N = 40, up = [], down = []
    for (let i = 0; i <= N; i++) { const u = i / N, x = L * u, y = -bend * Math.sin(Math.PI * u), n = Math.atan2(-bend * Math.PI / L * Math.cos(Math.PI * u), 1), end = u < 0.5 ? wa : wb, w = waist + (end - waist) * Math.pow(Math.abs(2 * u - 1), 2.2); up.push([x - Math.sin(n) * w, y + Math.cos(n) * w, n]); down.push([x + Math.sin(n) * w, y - Math.cos(n) * w]) }
    const cap = (x, w, from) => Array.from({ length: 23 }, (_, i) => [x + w * Math.cos(from - Math.PI * (i + 1) / 24), w * Math.sin(from - Math.PI * (i + 1) / 24)]), n0 = up[0][2], n1 = up[N][2], sh = new THREE.Shape([...up, ...cap(L, wb, n1 + Math.PI / 2), ...down.reverse(), ...cap(0, wa, n0 - Math.PI / 2)].map(([x, y]) => new THREE.Vector2(x, y)))
    const o = add(solid(sh, d, 0.05, 40), nickel, a[0], a[1], z); o.rotation.z = Math.atan2(dy, dx); add(pin(wb * 0.8, z, 0.02), post, b[0], b[1], 0); add(pin(wb * 0.98, 0.12, 0.03), post, b[0], b[1], 0); slot(b[0], b[1], z + d - 0.02, wb * 0.52, a[0] * 5 + b[1]); jewel(a[0], a[1], z + d) }
  finger(pC, [-3.75, 1.1], 1.24, 0.36, 0.34, 0.24, 0.3); finger(pT, [-1.75, 3.62], 1.24, 0.33, 0.33, 0.24, -0.15); finger(pF, [1.5, 3.72], 1.24, 0.32, 0.32, 0.24, 0.12); finger(pE, [3.55, 1.95], 1.24, 0.29, 0.31, 0.24, -0.12); finger(pW, [3.45, -2.35], 2.02, 0.36, 0.4, 0.24, 0.3)
  finger(pB, [-3.3, -2.45], 1.24, 0.42, 0.3, 0.24, 0.1); for (const a of [262, 292, 20, 172]) slot(4.0 * Math.cos(a * rad), 4.0 * Math.sin(a * rad), 0, 0.2, a)

  // one tooth passes per full swing. Angles follow from the tooth counts, and phases put a tooth into a gap
  const mesh = (th, n1, n2, a) => -(n1 / n2) * (th - a) + a + Math.PI + Math.PI / n2
  return (t) => {
    const T = 1.6, ph = t / T * TAU, swing = 2.3 * Math.sin(ph), beat = t / T * 2, k = Math.floor(beat + 0.5), f = beat + 0.5 - k, step = (k - 1 + ease((f - 0.44) / 0.12)) * 0.5
    bal.rotation.z = swing; fork.rotation.z = aP + 0.13 * (k % 2 ? 1 : -1) * (1 - 2 * ease((f - 0.44) / 0.12)) * -1; escape.rotation.z = -step / 15 * TAU
    fourth.rotation.z = mesh(escape.rotation.z, 8, 44, aE + Math.PI); third.rotation.z = mesh(fourth.rotation.z, 10, 48, aF + Math.PI); centre.rotation.z = mesh(third.rotation.z, 10, 60, aT + Math.PI); barrel.rotation.z = mesh(centre.rotation.z, 12, 76, aB + Math.PI * 2)
    for (let i = 0; i < hs.count; i++) { const x = H0[i * 3], y = H0[i * 3 + 1], r = Math.hypot(x, y), w = swing * (1 - clamp((r - 0.13) / 0.72)), g = 1 - 0.06 * Math.sin(ph) * Math.sin(clamp((r - 0.13) / 0.72) * Math.PI), c = Math.cos(w) * g, q = Math.sin(w) * g; hs.setXY(i, x * c - y * q, x * q + y * c) } hs.needsUpdate = true
    const a = -0.42 + 0.16 * Math.sin(t * 0.13), el = 0.62, tall = cam.aspect < 0.8, d = tall ? 17 : 17.4, tx = tall ? 0.1 : -1.5, ty = tall ? 0.5 : 0; cam.up.set(0, 1, 0); cam.position.set(tx - 0.2 + d * Math.sin(a) * Math.cos(el), ty - d * Math.sin(el), 1 + d * Math.cos(a) * Math.cos(el)); cam.lookAt(tx, ty, 0.6)
    return { focus: d - 0.6, aperture: 0.2 }
  }
}
