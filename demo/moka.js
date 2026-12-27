import * as THREE from 'three'
import { look, roundBox, rod, worn } from '../src/surfaces.js'
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (v) => { v = clamp(v); return v * v * (3 - 2 * v) }, mix = (a, b, k) => a + (b - a) * k
const rnd = (i) => { const x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x) }
const PI = Math.PI, frac = (x) => x - Math.floor(x)

/* ---- The pot in numbers. Axis = y, y = 0 is the underside of the boiler, z = 0 is the cut. ---- */
const FLOOR = 0.16, MOUTH = 0.4, FILL = 1.5          // boiler floor, lower end of the funnel, water level at the start (below the valve)
const STEM = 0.2, STEM_TOP = 2.02, BED0 = 2.29, BED1 = 2.86, BED_R = 1.08
const TUBE = 0.17, TUBE0 = 3.22, TUBE1 = 4.62, CUPF = 3.3
const boilerR = (y) => mix(1.66, 1.42, clamp((y - 0.3) / 1.9)) * (y < 0.4 ? 0.88 + 0.12 * Math.sqrt(1 - (1 - clamp((y - FLOOR) / 0.24)) ** 2) : 1)
const cupR = (y) => mix(1.42, 1.78, clamp((y - 3.35) / 1.85)) - 0.3 * (1 - Math.sqrt(1 - (1 - clamp((y - CUPF) / 0.3)) ** 2)) // rounded where wall and floor meet
const cone = (h, a, b) => PI / 3 * h * (a * a + a * b + b * b)
// Volumes on the way up, in the order the water fills them
const V_STEM = PI * STEM ** 2 * (STEM_TOP - FILL), V_CONE = cone(0.23, STEM, 1.09), V_BED = 0.42 * PI * BED_R ** 2 * (BED1 - BED0), V_CAV = cone(0.22, 1.1, TUBE), V_TUBE = PI * TUBE ** 2 * (TUBE1 - TUBE0)
const Q = [V_STEM, V_CONE, V_BED, V_CAV, V_TUBE].reduce((a, v) => [...a, a.at(-1) + v], [0])
const table = (rOf, hole, from, to, dir) => { const T = [[0, from]], n = 400, h = (to - from) / n; let v = 0; for (let i = 0; i < n; i++) { const y = from + h * (i + 0.5); v += PI * (rOf(y) ** 2 - hole ** 2) * Math.abs(h); T.push([v, from + h * (i + 1)]) } return (q) => { let i = 1; while (i < n && T[i][0] < q) i++; return mix(T[i - 1][1], T[i][1], clamp((q - T[i - 1][0]) / (T[i][0] - T[i - 1][0]))) } }
const levelLow = table(boilerR, 0.26, FILL, MOUTH), levelTop = table(cupR, 0.3, CUPF, 5)

/* ---- Shapes: a half (or whole) solid of revolution from a closed outline [r, y, facets 0..1, spout 0..1] ---- */
const N = 10, poly = (a) => { let s = 0; for (let i = 0; i < N; i++) s += Math.max(0, Math.cos(a - PI / 2 - i * 2 * PI / N)) ** 150; return s ** (-1 / 150) }
const beak = (a) => { let d = Math.abs(a + PI / 2); d = Math.min(d, 2 * PI - d); const k = clamp(1 - d / 0.5); return k * k * (1.6 - 0.6 * k) * 0.62 }
const R = ([r, , f = 0, s = 0], a) => r * (f ? mix(1, poly(a), f) : 1) + (s ? s * beak(a) : 0)
function bevel(P, b) { const out = [], n = P.length; P.forEach((p, i) => { const a = P[(i + n - 1) % n], c = P[(i + 1) % n], u = Math.hypot(a[0] - p[0], a[1] - p[1]), v = Math.hypot(c[0] - p[0], c[1] - p[1]); const cos = ((p[0] - a[0]) * (c[0] - p[0]) + (p[1] - a[1]) * (c[1] - p[1])) / (u * v)
  if (cos > 0.8 || p[0] < 0.001) return out.push(p); const at = (q, l) => [0, 1, 2, 3].map((k) => mix(p[k] ?? 0, q[k] ?? 0, Math.min(0.4, b / l))); const A = at(a, u), C = at(c, v), M = [0, 1, 2, 3].map((k) => mix((A[k] + C[k]) / 2, p[k] ?? 0, 0.42)); out.push(A, M, C) }); return out }
function turned(P0, a0, a1, seg = 160, b = 0.02) {
  const P = b ? bevel(P0, b) : P0, n = P.length; let area = 0; P.forEach((p, i) => { const c = P[(i + 1) % n]; area += p[0] * c[1] - c[0] * p[1] }); const sg = area > 0 ? 1 : -1
  const nor = P.map((p, i) => { const c = P[(i + 1) % n], l = Math.hypot(c[0] - p[0], c[1] - p[1]) || 1; return [(c[1] - p[1]) / l * sg, -(c[0] - p[0]) / l * sg] })
  const pos = [], no = [], idx = [], e = 1e-3
  P.forEach((p, i) => { const j = (i + 1) % n, c = P[j]; if (p[0] < 0.001 && c[0] < 0.001) return
    const join = (k) => { const m = nor[k], o = nor[i]; return m[0] * o[0] + m[1] * o[1] > 0.72 ? [m[0] + o[0], m[1] + o[1]] : o }, ends = [join((i + n - 1) % n), join(j)], base = pos.length / 3
    for (let s = 0; s <= seg; s++) { const a = a0 + (a1 - a0) * s / seg; [p, c].forEach((v, k) => { const r = R(v, a), dr = (R(v, a + e) - R(v, a - e)) / (2 * e), S = Math.sin(a), K = Math.cos(a); pos.push(r * S, v[1], r * K)
      const [nr, ny] = ends[k], t = r > 0.01 ? -dr / r * nr : 0, w = new THREE.Vector3(nr * S + t * K, ny, nr * K - t * S).normalize(); no.push(w.x, w.y, w.z) }) }
    for (let s = 0; s < seg; s++) { const q = base + s * 2; sg > 0 ? idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3) : idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2) } })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(no, 3)); g.setIndex(idx); g.userData.P = P; return g
}
const face = (P, side) => new THREE.ShapeGeometry(new THREE.Shape(P.map((p) => new THREE.Vector2(side * Math.max(0, R(p, side * PI / 2)), p[1]))))

export const studio = { center: [0, 2.2, -0.5], radius: 9.5, sun: { from: [-6, 9, 10], power: 3.1, size: 0.12 }, sky: { power: 2.5 }, exposure: 1.1,
  boxes: [[-6, 5, 5, 4, 9, 9], [7, 3, 4, 2.2, 9, 7], [0, 10, 1, 9, 6, 4], [1.5, 1, 14, 5, 7, 1.3], [0, -5, 9, 16, 5, 1.1], [-9, 0, 2, 4, 9, 3]], room: { wall: '#3f403e' } }

export default function build({ scene: world, cam, at }) {
  cam.fov = 28; cam.updateProjectionMatrix()
  const add = (g, m, x = 0, y = 0, z = 0, p = world) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o }
  const plain = (o) => { o.castShadow = o.receiveShadow = false; return o }
  const pot = new THREE.Group(), front = new THREE.Group(); world.add(pot); pot.add(front)

  const metal = (color, roughness, w, o = {}) => worn(new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness, ...o }), w)
  const alu = metal('#dfe1e2', 0.26, { colour: 0.02, shine: 0.05, bump: 0, fine: 55, scale: 1.2, grain: [1, 0.2, 1] }), cut = metal('#eaf4ff', 0.5, { colour: 0.055, shine: 0.12, bump: 0.002, fine: 44, scale: 1.6, grain: [0.06, 1.4, 1] }, { metalness: 0.12 })
  const tin = look.steel('#c2b59c', { roughness: 0.35 }), tinCut = look.milled('#d9b777', { metalness: 0.5 }), black = worn(new THREE.MeshPhysicalMaterial({ color: '#1b1c1e', roughness: 0.3, clearcoat: 0.4, clearcoatRoughness: 0.25 }), { colour: 0.04, shine: 0.08, bump: 0.0008, fine: 40 }), brass = look.brass(), rubber = look.matte('#d8452c'), iron = look.castIron('#2a2c2f')
  // One solid: the back half with its two cut faces, and the front half that slides away
  const solid = (P, m, mc, { withFront = true, b = 0.02 } = {}) => { const g = turned(P, PI / 2, PI * 1.5, 180, b); add(g, m, 0, 0, 0, pot); for (const s of [1, -1]) add(face(g.userData.P, s), mc, 0, 0, 0, pot); if (withFront) add(turned(P, -PI / 2, PI / 2, 180, b), m, 0, 0, 0, front) }

  // Boiler, with the thread at its neck
  const thread = (r, y0, y1, n, d) => Array.from({ length: n * 2 + 1 }, (_, i) => [r + (i % 2 ? d : 0), mix(y0, y1, i / (n * 2))])
  solid([[0, 0], [1.55, 0, 0.8], [1.66, 0.025, 0.9], [1.735, 0.09, 1], [1.76, 0.19, 1], [1.56, 2.2, 1], [1.5, 2.38], ...thread(1.46, 2.42, 2.8, 5, 0.05), [1.46, 2.85], [1.4, 2.85], [1.4, 2.25], [boilerR(2.1), 2.1], ...[0.42, 0.34, 0.28, 0.23, 0.19, FLOOR].map((y) => [boilerR(y), y]), [0, FLOOR]], alu, cut)
  // Top part: skirt with the thread, bowl, middle tube
  solid([[1.52, 2.44], [1.7, 2.44], [1.7, 2.98], [1.52, 3.14, 1], [1.6, 3.6, 1], [1.76, 4.4, 1], [1.845, 4.8, 1, 0.4], [1.93, 5.2, 1, 1], [1.8, 5.2, 0.6, 1], [1.73, 4.8, 0.5, 0.4], [cupR(4.4), 4.4], ...[3.62, 3.52, 3.44, 3.38, 3.34, 3.31, CUPF].map((y) => [cupR(y), y]), [0.52, 3.31], [0.42, 3.35], [0.36, 3.42], [0.33, 3.54], [0.27, 4.5], [0.25, TUBE1], [TUBE, TUBE1], [TUBE, TUBE0], [1.1, 3.02], [1.12, 3], [1.52, 3], ...thread(1.52, 2.98, 2.5, 6, -0.03).slice(1)], alu, cut, { b: 0.015 })
  // Lid and knob
  const dome = (y0, h, r0, f, up) => Array.from({ length: 15 }, (_, i) => { const k = up ? i / 14 : 1 - i / 14; return [r0 * (1 - k), y0 + h * Math.sin(k * PI / 2) ** 1.15, f * clamp((1 - k) * 4), (1 - k) ** 3] })
  solid([[1.985, 5.215, 1, 1], ...dome(5.3, 0.52, 1.985, 1, true), ...dome(5.245, 0.49, 1.88, 0.7, false), [1.86, 5.215, 0.8, 1]], alu, cut)
  const smooth = (p, n = 60) => new THREE.SplineCurve(p.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(n).map((v) => (v.x = Math.max(v.x, 0.0001), v))
  add(new THREE.LatheGeometry(smooth([[0.21, 5.79], [0.2, 5.84], [0.165, 5.93], [0.2, 6.03], [0.31, 6.14], [0.345, 6.25], [0.29, 6.35], [0.15, 6.4], [0, 6.41]]), 72), black, 0, 0, 0, pot)
  // Funnel and its sieve, upper sieve, gasket
  solid([[1.45, 2.86], [1.17, 2.86], [1.14, 2.22], [0.26, 1.98], [0.26, MOUTH], [STEM, MOUTH], [STEM, STEM_TOP], [1.09, 2.25], [1.1, 2.9], [1.45, 2.9]], tin, tinCut, { withFront: false, b: 0.006 })
  solid([[0, 2.25], [1.08, 2.25], [1.08, 2.285], [0, 2.285]], tin, tinCut, { withFront: false, b: 0 })
  solid([[0, 2.905], [1.3, 2.905], [1.3, 2.94], [0, 2.94]], tin, tinCut, { withFront: false, b: 0 })
  solid([[1.14, 2.945], [1.49, 2.945], [1.49, 2.995], [1.14, 2.995]], rubber, rubber, { withFront: false, b: 0.008 })
  const holeM = look.matte('#1d120b'); for (const y of [2.267, 2.922]) for (let i = -8; i <= 8; i++) plain(add(new THREE.PlaneGeometry(0.05, 0.045), holeM, i * 0.122, y, 0.004, pot))
  // Safety valve
  const lay = (g) => g.rotateZ(PI / 2)
  add(lay(rod(0.2, 0.16, 0.02, 6)), brass, -1.68, 1.86, 0, pot); add(lay(rod(0.12, 0.3, 0.02)), brass, -1.78, 1.86, 0, pot); add(lay(rod(0.05, 0.4, 0.02)), look.steel(), -1.8, 1.86, 0, pot)
  // Handle
  const hs = new THREE.Shape(); hs.moveTo(2.02, 5.02); hs.bezierCurveTo(2.5, 5.2, 3.05, 5.2, 3.3, 4.95); hs.bezierCurveTo(3.55, 4.6, 3.42, 3.6, 3.3, 2.75); hs.bezierCurveTo(3.26, 2.5, 2.96, 2.52, 2.95, 2.78); hs.bezierCurveTo(3.0, 3.5, 3.08, 4.1, 2.9, 4.4); hs.bezierCurveTo(2.75, 4.6, 2.4, 4.6, 2.02, 4.5); hs.closePath()
  add(new THREE.ExtrudeGeometry(hs, { depth: 0.2, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelOffset: -0.12, bevelSegments: 6, curveSegments: 24 }), black, 0, 0, -0.1, pot)
  add(roundBox(0.36, 0.42, 0.34, 0.05), alu, 1.98, 4.77, 0, pot); add(rod(0.07, 0.5, 0.02).rotateX(PI / 2), look.steel(), 2.1, 5.24, 0, pot); add(roundBox(0.3, 0.1, 0.3, 0.03), alu, 2.02, 5.29, 0, pot)

  // Ground coffee: a dark block with grains on the cut and on top. A line of wetness climbs through it
  const wet = { value: 0 }, soak = (m) => { const f = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = (s) => { f(s); s.uniforms.wetY = wet
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHigh;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 hp = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nhp = instanceMatrix * hp;\n#endif\nvHigh = (modelMatrix * hp).y + .03 * sin(hp.x * 9.) + .02 * sin(hp.x * 23. + 1.); }')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHigh; uniform float wetY;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nfloat wt = smoothstep(.05, -.03, vHigh - wetY); roughnessFactor = mix(roughnessFactor, .28, wt);').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(1.), vec3(.3, .24, .2), smoothstep(.05, -.03, vHigh - wetY));') }; m.customProgramCacheKey = () => key + 'wet'; return m }
  const bedP = [[0, BED0], [BED_R, BED0], [BED_R, BED1], [0, BED1]], bedM = soak(look.matte('#6b3f20'))
  add(turned(bedP, PI / 2, PI * 1.5, 80, 0), bedM, 0, 0, -0.03, pot); for (const s of [1, -1]) add(face(bedP, s), bedM, 0, 0, -0.03, pot)
  const grains = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), soak(look.matte('#ffffff')), 3600), M4 = new THREE.Matrix4(), QT = new THREE.Quaternion(), V = new THREE.Vector3(), SC = new THREE.Vector3(), col = new THREE.Color()
  for (let i = 0; i < 3600; i++) { const s = 0.014 + rnd(i + 5) * 0.018; V.set((rnd(i) * 2 - 1) * (BED_R - 0.02), mix(BED0 + 0.02, BED1, rnd(i + 0.37)), -0.03 + rnd(i * 1.7) * 0.02); QT.setFromEuler(new THREE.Euler(rnd(i + 1) * 6, rnd(i + 2) * 6, rnd(i + 3) * 6)); SC.set(s, s * (0.6 + rnd(i + 9) * 0.6), s); grains.setMatrixAt(i, M4.compose(V, QT, SC)); grains.setColorAt(i, col.setHSL(0.065 + rnd(i + 4) * 0.02, 0.5, 0.13 + rnd(i + 6) * 0.13)) }
  grains.castShadow = grains.receiveShadow = true; pot.add(grains)

  // Liquids: a face on the cut and a surface. Each one is redrawn for its level
  const fluid = (color, opacity, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.06, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, ...o })
  const waterM = fluid('#ffffff', 0.66, { vertexColors: true }), waterS = fluid('#8fd4ff', 0.6), brewM = fluid('#ffffff', 0.95, { vertexColors: true }), brewS = fluid('#9c6a34', 0.97, { roughness: 0.25 })
  const BLUE = ['#0d5fae', '#3fb2f2'], BROWN = ['#2a1307', '#5b3114'], body = (rOf, hole, m, ms, z, [lo, hi], y00, y11) => { const n = 24, g = new THREE.BufferGeometry(), p = new Float32Array((n + 1) * 6); for (let i = 0; i <= n; i++) p.set([0, 0, z, 0, 0, z], i * 6)
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((n + 1) * 6).map((_, i) => i % 3 === 2 ? 1 : 0), 3)); const ix = []; for (let i = 0; i < n; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); g.setIndex(ix); const C = new Float32Array((n + 1) * 6), c0 = new THREE.Color(lo), c1 = new THREE.Color(hi); g.setAttribute('color', new THREE.BufferAttribute(C, 3))
    const f = plain(add(g, m, 0, 0, 0, pot)); f.frustumCulled = false; f.renderOrder = 2
    const top = plain(add(new THREE.RingGeometry(hole, 1, 96, 6, 0, PI).rotateX(-PI / 2), ms, 0, 0, 0, pot)); top.renderOrder = 1; top.receiveShadow = true
    const rim = plain(add(roundBox(1, 0.022, 0.012, 0.005), ms, 0, 0, z + 0.004, pot)); rim.renderOrder = 3
    return (y0, y) => { const on = y > y0 + 0.002; f.visible = top.visible = rim.visible = on; if (!on) return; for (let i = 0; i <= n; i++) { const h = mix(y0, y, i / n), r = rOf(h); p[i * 6] = -r; p[i * 6 + 3] = r; p[i * 6 + 1] = p[i * 6 + 4] = h; col.lerpColors(c0, c1, clamp((h - y00) / (y11 - y00))); col.toArray(C, i * 6); col.toArray(C, i * 6 + 3) } g.attributes.color.needsUpdate = true; g.attributes.position.needsUpdate = true; const r = rOf(y); top.position.y = y; top.scale.set(r, 1, r); rim.position.y = y; rim.scale.x = r * 2 } }
  const water = body(boilerR, 0.17, waterM, waterS, -0.012, BLUE, 0, 2.3), coffee = body(cupR, 0.16, brewM, brewS, -0.012, BROWN, 3.2, 4.4)
  const inStem = body((y) => y < STEM_TOP ? STEM : mix(STEM, 1.09, clamp((y - STEM_TOP) / 0.23)), 0.01, waterM, waterS, -0.012, BLUE, 0, 2.3)
  const inTube = body((y) => y > TUBE0 ? TUBE : mix(1.1, TUBE, clamp((y - 3) / 0.22)), 0.01, brewM, brewS, -0.012, BROWN, 2.8, 4.8)

  // Bubbles in the flow, air and steam above the water, arrows for the pressure
  const ball = new THREE.SphereGeometry(1, 16, 12), dots = (n, m) => { const o = new THREE.InstancedMesh(ball, m, n); o.frustumCulled = false; pot.add(o); return o }
  const put = (o, i, x, y, z, s) => o.setMatrixAt(i, M4.makeScale(s, s, s).setPosition(x, y, z))
  const foam = new THREE.MeshPhysicalMaterial({ color: '#dff3ff', roughness: 0.1 }), steamM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 0.62, 0.16) })
  const bub = dots(60, foam), up = dots(26, foam), gas = dots(170, steamM), brown = dots(18, new THREE.MeshPhysicalMaterial({ color: '#c98a4a', roughness: 0.2 }))
  const as = new THREE.Shape([[0, 0], [0.13, 0.17], [0.05, 0.17], [0.05, 0.42], [-0.05, 0.42], [-0.05, 0.17], [-0.13, 0.17]].map(([x, y]) => new THREE.Vector2(x, y)))
  const arrowM = new THREE.MeshPhysicalMaterial({ color: '#ff5a12', emissive: '#ff4a08', emissiveIntensity: 0.45, roughness: 0.4, transparent: true }), arrows = [-1.12, -0.62, 0.62, 1.12].map((x) => plain(add(new THREE.ExtrudeGeometry(as, { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.025, bevelSegments: 4 }), arrowM, x, 0, 0.03, pot)))

  const brewSolid = new THREE.MeshPhysicalMaterial({ color: '#4a2610', roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.2 })
  // Coffee that runs over the lip of the tube: bent, tapering streams
  const RN = 40, RK = 20, stream = ([dir, fat]) => { const g = new THREE.CylinderGeometry(1, 1, 1, RK, RN, true), o = plain(add(g, brewSolid, 0, 0, 0, pot)); o.castShadow = true; o.frustumCulled = false; const src = g.attributes.position.array.slice(), nr = g.attributes.normal.array
    return (reach, low, t) => { o.visible = reach > 0.01; if (!o.visible) return; const p = g.attributes.position.array, y0 = TUBE1 + 0.1, drop = y0 - low - 0.015, cd = Math.cos(dir), sd = Math.sin(dir)
      for (let i = 0; i < src.length / 3; i++) { const u = (0.5 - src[i * 3 + 1]), k = u * reach, start = Math.sqrt(clamp(u / 0.05 + 0.02)), h = drop * k * k, X = 0.6, tl = Math.hypot(X, 2 * drop * k), tx = X / tl, ty = -2 * drop * k / tl, tip = reach < 0.995 ? Math.sqrt(1 - clamp((u - 0.88) / 0.12) ** 2) : 1 + 0.9 * clamp((u - 0.94) / 0.06) ** 2
        const w = fat * mix(0.125, 0.062, Math.sqrt(k)) * tip * start * (1 + 0.1 * Math.sin(h * 7 - t * 15 + dir * 2) * k), c = src[i * 3], q = -src[i * 3 + 2], a = X * k - ty * c * w, y = y0 - h + tx * c * w, z = q * w * 1.25
        p[i * 3] = cd * a - sd * z; p[i * 3 + 1] = y; p[i * 3 + 2] = -sd * a - cd * z - 0.03; const na = -ty * c; nr[i * 3] = cd * na - sd * q; nr[i * 3 + 1] = tx * c; nr[i * 3 + 2] = -sd * na - cd * q }
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true } }
  const streams = [[0.1, 1.15], [PI - 0.1, 1.15], [PI / 2, 1], [0.85, 0.8], [PI - 0.9, 0.85]].map(stream), crown = add(new THREE.SphereGeometry(0.25, 48, 24, 0, PI * 2, 0, PI / 2), brewSolid, 0, TUBE1 - 0.01, -0.02, pot)

  // The stove
  for (let i = 0; i < 14; i++) add(roundBox(1.46, 0.5, 15, 0.03), look.wood(new THREE.Color().setHSL(0.075 + rnd(i + 2) * 0.012, 0.5, 0.24 + rnd(i) * 0.07), { along: 'z', roughness: 0.55 }), (i - 6.5) * 1.48, -1.5, 3.4)
  add(roundBox(9, 0.16, 6.6, 0.07), metal('#b9bcbe', 0.34, { colour: 0.03, shine: 0.08, bump: 0.0008, fine: 50, grain: [0.1, 1, 1] }), 0, -1.22, 0)
  add(rod(1.25, 0.18, 0.05), look.steel('#9a9da0'), 0, -1.08, 0); add(rod(1.02, 0.3, 0.06), look.steel('#b9a06a', { roughness: 0.4 }), 0, -0.9, 0); add(rod(1.0, 0.14, 0.05), iron, 0, -0.68, 0)
  for (let i = 0; i < 4; i++) { const g = new THREE.Group(); g.rotation.y = PI / 4 + i * PI / 2; world.add(g); add(roundBox(2.5, 0.2, 0.2, 0.05), iron, 2.15, -0.11, 0, g); add(roundBox(0.22, 1.1, 0.22, 0.05), iron, 3.3, -0.62, 0, g) }
  const ring = [[-1, 0], [1, 0], [0, -1], [0, 1]]; for (const [x, z] of ring) add(roundBox(x ? 0.2 : 4.9, 0.18, x ? 4.9 : 0.2, 0.05), iron, x * 2.4, -0.13, z * 2.4)
  const flameM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 } }, vertexShader: 'varying float h; varying float e; void main() { h = position.y; vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.); vec3 n = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal); e = abs(dot(n, normalize(-p.xyz))); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying float h; varying float e; uniform float k; void main() { vec3 c = mix(vec3(.12, .5, 3.2), vec3(.25, .9, 2.4), smoothstep(.1, .5, h)) + vec3(1.6, .6, .15) * smoothstep(.72, 1., h); gl_FragColor = vec4(c * k * mix(.9, .28, e) * smoothstep(1., .8, h), 1.); }' })
  const flames = new THREE.InstancedMesh(new THREE.LatheGeometry(smooth([[0.03, 0], [0.075, 0.12], [0.085, 0.28], [0.06, 0.55], [0.028, 0.82], [0, 1]], 24), 16), flameM, 26); flames.frustumCulled = false; world.add(flames)
  // Beans on the counter, and a little steam from the spout at the end
  const bg = new THREE.SphereGeometry(1, 32, 24), bp = bg.attributes.position; for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i); bp.setXYZ(i, x * 0.16, Math.max(y, -0.5) * 0.1 - (y > 0 ? 0.045 * Math.exp(-((z - 0.12 * Math.sin(x * 2.5)) ** 2) / 0.008) : 0), z * 0.115) } bg.computeVertexNormals()
  const beans = new THREE.InstancedMesh(bg, look.painted('#4a2a16', { roughness: 0.35 }), 34); for (let i = 0; i < 34; i++) { const g = i < 24 ? [2.1, 5.0, 0.95] : [0, 5.4, 3]; QT.setFromEuler(new THREE.Euler((rnd(i + 3) - 0.5) * 0.7, rnd(i) * 6, (rnd(i + 5) - 0.5) * 0.5)); const a = rnd(i + 1) * 6.28, q = Math.sqrt(rnd(i + 2)) * g[2]; beans.setMatrixAt(i, M4.compose(V.set(g[0] + Math.cos(a) * q, -1.2, g[1] + Math.sin(a) * q * 0.6), QT, SC.set(1, 1, 1))) } beans.castShadow = beans.receiveShadow = true; world.add(beans)
  const cv = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), cx = cv.getContext('2d'), gr = cx.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 128, 128); const puffT = new THREE.CanvasTexture(cv)
  const puffs = Array.from({ length: 26 }, () => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, color: '#e8eeee', transparent: true, depthWrite: false })); pot.add(o); return o })
  // Tiled wall
  const tiles = new THREE.InstancedMesh(roundBox(1.46, 1.46, 0.3, 0.06), worn(new THREE.MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.2 }), { colour: 0.12, shine: 0.1, bump: 0.004, fine: 5, scale: 0.8 }), 15 * 13); let n = 0
  for (let y = 0; y < 13; y++) for (let x = 0; x < 15; x++, n++) { QT.setFromEuler(new THREE.Euler((rnd(n) - 0.5) * 0.025, (rnd(n + 7) - 0.5) * 0.025, 0)); tiles.setMatrixAt(n, M4.compose(V.set((x - 7) * 1.52, (y - 2) * 1.52, -4), QT, SC.set(1, 1, 1))); tiles.setColorAt(n, col.setHSL(0.45 + rnd(n + 3) * 0.025, 0.42, 0.13 + rnd(n + 1) * 0.06)) }
  tiles.castShadow = tiles.receiveShadow = true; world.add(tiles); add(new THREE.PlaneGeometry(26, 22), look.matte('#8d8a7e'), 0, 6, -3.97)

  /* ---- Time ---- */
  const T = (n, k) => mix(at[n].from, at[n].to, k)
  const plan = [[0, 0], [T('press', 0.55), 0], [T('press', 1), Q[1] * 0.45], [T('funnel', 0.3), Q[1]], [T('funnel', 0.42), Q[2]], [T('funnel', 0.95), Q[3]], [T('climb', 0.12), Q[4]], [T('climb', 0.5), Q[5]], [T('climb', 1), Q[5] + 1.8], [T('answer', 1), Q[5] + 5.2]]
  const raw = (t) => { let i = 1; while (i < plan.length - 1 && plan[i][0] < t) i++; const [a, p] = plan[i - 1], [b, q] = plan[i]; return mix(p, q, clamp((t - a) / (b - a))) }
  const moved = (t) => { let s = 0; for (let i = -4; i <= 4; i++) s += raw(t + i * 0.05); return s / 9 }
  const SHOT = { ask: [0.3, 2.35, 12.4, -0.62, 0.2], press: [0, 1.4, 7.1, -0.16, 0.12], funnel: [0, 1.95, 5.7, 0.1, 0.09], climb: [-0.1, 4.05, 6.6, -0.12, 0.13], answer: [0.12, 2.75, 12.3, -0.26, 0.15] }
  return (t) => {
    const since = (k) => t - at[k].from, q = moved(t), low = levelLow(q), heat = ease((t - at.press.from - 0.6) / 2.6)
    const off = since('press') + 0.1; front.position.z = ease(off / 0.6) * 1.6; front.position.x = -ease((off - 0.3) / 0.9) * 13; front.visible = off < 1.25
    water(FLOOR, low); inStem(low, q < Q[1] ? mix(FILL, STEM_TOP, q / Q[1]) : mix(STEM_TOP, 2.25, clamp((q - Q[1]) / V_CONE)))
    wet.value = q < Q[2] ? 0 : mix(BED0 - 0.06, BED1 + 0.08, clamp((q - Q[2]) / V_BED))
    const c4 = clamp((q - Q[3]) / V_CAV), c5 = clamp((q - Q[4]) / V_TUBE); inTube(3, c5 > 0 ? mix(TUBE0, TUBE1, c5) : mix(3, TUBE0, c4))
    const top = levelTop(Math.max(0, q - Q[5] - 0.42)); coffee(CUPF, top)
    const over = q - Q[5], reach = clamp((over - 0.12) / 0.36); crown.visible = over > -0.01; crown.scale.set(1, 0.98 * ease(over / 0.14 + 0.05) * (1 + 0.06 * Math.sin(t * 13)), 1); streams.forEach((f, i) => f(clamp(reach * 1.12 - i * 0.03), Math.max(top, CUPF), t + i))
    // bubbles that leave the hot floor
    for (let i = 0; i < 60; i++) { const a = PI + rnd(i) * PI, sp = 0.5 + rnd(i + 2) * 0.6, u = frac(rnd(i + 1) + t * sp / 1.4), y = FLOOR + 0.02 + u * (low - FLOOR - 0.04), r = 0.35 + rnd(i + 4) * (boilerR(y) - 0.45), s = (0.012 + rnd(i + 5) * 0.022) * (0.5 + u) * clamp(heat * 2.2 - rnd(i + 6)); put(bub, i, Math.cos(a) * r, y, -0.03 + Math.sin(a) * r * 0.5, Math.max(s, 1e-5)) }
    for (let i = 0; i < 26; i++) { const u = frac(rnd(i) + q * 1.1 + t * 0.12 * heat), y = MOUTH + u * (STEM_TOP - MOUTH), on = q > 0.004; put(up, i, (rnd(i + 3) - 0.5) * 0.28, y, -0.01, on ? 0.012 + rnd(i + 5) * 0.014 : 1e-5) }
    for (let i = 0; i < 18; i++) { const y = TUBE0 + frac(rnd(i) + q * 1.2) * (TUBE1 - TUBE0); put(brown, i, (rnd(i + 3) - 0.5) * 0.22, y, -0.005, y < mix(TUBE0, TUBE1, c5) - 0.03 ? 0.012 + rnd(i + 5) * 0.014 : 1e-5) }
    // air and steam: more of it, and faster, as it heats up
    for (let i = 0; i < 170; i++) { const w = 1.3 + rnd(i + 8) * 1.6, ph = t * w, a = Math.abs(frac(rnd(i) + ph * 0.09) * 2 - 1), b = Math.abs(frac(rnd(i + 0.5) + ph * 0.23) * 2 - 1), sd = i % 2 ? 1 : -1, x = 0.32 + a * 1.06, roof = x > 1.18 ? 2.7 : mix(1.94, 2.15, (x - 0.26) / 0.9), y = mix(low + 0.05, roof, b), s = (0.011 + 0.013 * rnd(i + 11)) * clamp(heat * 1.6 - rnd(i + 6) * 0.6); put(gas, i, sd * Math.min(x, boilerR(y) - 0.05), y, -0.05 - rnd(i + 3) * 0.5, Math.max(s, 1e-5)) }
    for (const o of [bub, up, brown, gas]) o.instanceMatrix.needsUpdate = true
    const pr = ease((since('press') - 2.4) / 0.6) * (1 - ease(since('climb') / 0.5)) + ease((since('answer') - 0.9) / 0.6); arrowM.opacity = pr; arrows.forEach((o, i) => { o.visible = pr > 0.01; const u = frac(t * 0.9); o.position.y = low + 0.04 + 0.1 * (1 - ease(u * 1.6)) + 0.0 * i })
    const lit = ease(t / 0.5 + 0.25); flameM.uniforms.k.value = lit; for (let i = 0; i < 26; i++) { const a = i / 26 * PI * 2, h = 0.62 * (0.9 + 0.1 * Math.sin(t * 17 + i * 2.4) + 0.07 * Math.sin(t * 29 + i * 5.1)) * lit; QT.setFromEuler(new THREE.Euler(0, -a, -0.5, 'YXZ')); flames.setMatrixAt(i, M4.compose(V.set(Math.cos(a) * 0.98, -0.7, Math.sin(a) * 0.98), QT, SC.set(1, h, 1))) } flames.instanceMatrix.needsUpdate = true
    const puff = ease((since('climb') - 3) / 2); puffs.forEach((o, i) => { const u = frac(i / 26 + t * 0.32), k = u * 1.7; o.visible = puff > 0; o.position.set(-2.5 + 0.12 * k + 0.13 * Math.sin(k * 3.1 - t * 1.3) * k, 5.24 + k, 0.05 * Math.sin(k * 4 + t)); const w = 0.13 + 0.45 * u; o.scale.set(w, w * 1.5, 1); o.material.opacity = 0.24 * puff * Math.min(1, u * 9) * (1 - u) ** 1.3 })
    // camera: centre of the subject, height of the picture, angles
    const c = SHOT.ask.slice(); for (const k of ['press', 'funnel', 'climb', 'answer']) { const e = ease((since(k) + 0.1) / 1.4); SHOT[k].forEach((v, i) => { c[i] = mix(c[i], v, e) }) }
    const [x, y, h, a0, el] = c, az = a0 + Math.sin(t * 0.35) * 0.035 - 0.13 * (1 - clamp(t / at.press.from)), d = h / 2 / Math.tan(14 * PI / 180), ty = y - h * 0.115
    cam.position.set(x + Math.sin(az) * Math.cos(el) * d, ty + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d); cam.lookAt(x, ty, 0)
    return { focus: d - 0.2, aperture: d * 0.011 }
  }
}
