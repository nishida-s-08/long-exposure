import * as THREE from 'three'
import { look, roundBox, rod, worn } from '../src/surfaces.js'
const clamp = (v) => Math.min(1, Math.max(0, v)), ease = (v) => { v = clamp(v); return v * v * (3 - 2 * v) }, mix = (a, b, k) => a + (b - a) * k
const rnd = (i) => { const x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x) }
const TAU = Math.PI * 2

// ---------- The mechanism in numbers. x = axis of the cylinder. An angle p means the direction (y, z) = (sin p, cos p): 0 points at the comb
const AY = 1.65                          // height of the axis
const RC = 1, PIN = 0.16, RPIN = 0.035   // cylinder radius, pin height above it, pin radius
const TEETH = 18, PITCH = 0.215, XK = (k) => (k - (TEETH - 1) / 2) * PITCH
const Y0 = 0.3                           // underside of the teeth, above the axis
const PREL = 26 * Math.PI / 180          // a pin lets go at this angle ...
const RP = RC + PIN, ZT = RP * Math.cos(PREL) - RPIN * Math.sin(PREL) // ... so this is where the tips must end
const liftAt = (p) => ZT * Math.tan(p) + RPIN / Math.cos(p) - Y0      // the tip rides on the upper side of the pin
const LEN = (k) => mix(1.72, 0.78, k / (TEETH - 1))                   // long = low, short = high
const TT = 0.075

// ---------- The tune (traditional, "Ah! vous dirai-je, maman"), 16 beats = one turn. [beat, tooth]
const SEMI = [0, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24, 26, 28, 29, 31]
export const pitch = (k) => 261.63 * 2 ** (SEMI[k] / 12)
const NOTES = [[0, 6], [1, 6], [2, 10], [3, 10], [4, 11], [5, 11], [6, 10], [8, 9], [9, 9], [10, 8], [11, 8], [12, 7], [13, 7], [14, 6]]
;['C', 'C', 'F', 'C', 'F', 'C', 'G', 'C'].forEach((c, i) => { const a = { C: [0, 1, 3, 1], F: [2, 4, 6, 4], G: [3, 5, 7, 5] }[c]; a.forEach((k, j) => { const b = i * 2 + j / 2; if (!NOTES.some(([x, y]) => y === k && Math.abs(x - b) < 0.9)) NOTES.push([b, k]) }) })
NOTES.push([0, 13], [1.5, 15], [2, 17], [3.5, 15], [4, 16], [5.5, 13], [6.5, 15], [7, 17], [7.5, 15], [8, 13], [9.5, 16], [10, 15], [11.5, 13], [12, 14], [13, 12], [14.5, 13], [15, 15], [15.5, 17])

for (const [b, k] of [[1, 8], [3, 8], [4, 9], [5, 9], [6, 8], [7, 8], [7.5, 6], [9, 11], [10, 10], [11, 10], [12, 9], [13, 9], [14, 8], [15, 10], [15.5, 8], [0.5, 10], [4.5, 13], [8.5, 13], [12.5, 11]]) if (!NOTES.some(([x, y]) => { const d = Math.abs(x - b); return y === k && Math.min(d, 16 - d) < 0.8 })) NOTES.push([b, k]) // inner voice

// Beats played at time t. The speed eases between scenes, so the whole thing is one closed formula
export function clockwork(at) {
  const A = 0, P = at.pluck.from, C = at.comb.from, T = at.tune.from, E = at.tune.to, D = 0.8
  const S = (u) => u <= 0 ? 0 : u >= 1 ? u - 0.5 : u * u * u - u * u * u * u / 2 // integral of the easing curve
  const slow = 0.46, first = 2.05                                        // slow motion; seconds into "pluck" when the first bass tooth is let go
  const at0 = -0.35, b0 = 16                                            // beat at t = 0, beat at that release
  const v1 = (b0 - at0 - slow * (first - D / 2)) / (P + D / 2 - A)
  const bC = b0 + slow * (C - P - first), v2 = (31.5 - bC + slow * -D / 2 * 1) / (E - 0.45 - C - D / 2)
  const beats = (t) => at0 + v1 * t + (slow - v1) * D * S((t - P) / D) + (v2 - slow) * D * S((t - C) / D)
  const when = (b) => { let a = -3, z = E + 3; for (let i = 0; i < 50; i++) { const m = (a + z) / 2; beats(m) < b ? a = m : z = m } return a }
  const events = NOTES.flatMap(([b, k]) => [-1, 0, 1, 2].map((r) => ({ k, t: when(b + r * 16), beat: b + r * 16 }))).filter((e) => e.t > -2.5 && e.t < E + 0.5).sort((a, b) => a.t - b.t)
  return { beats, events, v1, v2 }
}

export const studio = { center: [-0.2, 2.6, 0.2], radius: 11, sun: { from: [-7, 11, 8], power: 3.3, size: 0.1 }, sky: { power: 2.5 }, exposure: 1.05,
  boxes: [[-7, 6, 5, 5, 7, 9], [8, 4, 5, 3, 8, 5], [0, 10, 1, 10, 6, 4], [0, 3, 13, 9, 4, 1.4], [0, 9, -8, 14, 6, 2.2]] }

export default function build({ scene: s, cam, at }) {
  cam.fov = 28; cam.updateProjectionMatrix()
  const { beats, events } = clockwork(at)
  const add = (g, m, x = 0, y = 0, z = 0, p = s) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o }
  const box = (x0, x1, y0, y1, z0, z1, m, p, b = 0.03) => add(roundBox(x1 - x0, y1 - y0, z1 - z0, b), m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, p)
  const group = (x, y, z, p = s) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g }
  const lieX = (g) => g.rotateZ(Math.PI / 2)                 // from standing (y) to lying along x
  const lathe = (pts, seg = 96) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg)
  const turned = (c, roughness = 0.27) => worn(new THREE.MeshPhysicalMaterial({ color: c, metalness: 1, roughness }), { colour: 0.05, shine: 0.1, bump: 0.0005, fine: 40, grain: [0.12, 1, 0.12], scale: 1.6 })

  const brass = look.brass('#e4c07a'), brassT = turned('#e6c178', 0.3), cap = worn(new THREE.MeshPhysicalMaterial({ color: '#e6c178', metalness: 1, roughness: 0.38 }), { colour: 0.02, shine: 0.04, bump: 0.0004, fine: 30, scale: 1.2 }), steel = look.steel(), milled = look.milled('#b9c0c4'), iron = look.castIron('#34383b')
  const red = look.anodised('#e0321a'), blue = look.anodised('#1f63c9', { roughness: 0.3 })
  const wal = (i = 0, along = 'x') => worn(new THREE.MeshPhysicalMaterial({ color: new THREE.Color().setHSL(0.042 + i * 0.006, 0.6, 0.15 + i * 0.02), roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35 }), { colour: 0.42, shine: 0.14, bump: 0.004, fine: 5, grain: ['x', 'y', 'z'].map((a) => a === along ? 0.13 : 2.4), scale: 1.5 })
  const oak = (i) => worn(new THREE.MeshPhysicalMaterial({ color: new THREE.Color().setHSL(0.075 + rnd(i) * 0.012, 0.42, 0.2 + rnd(i + 9) * 0.05), roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.4 }), { colour: 0.34, shine: 0.2, bump: 0.012, fine: 6, grain: [0.16, 2.2, 2.2], scale: 1.5 })
  const raw = look.wood('#d2a470', { along: 'x' }), rawZ = look.wood('#d2a470', { along: 'z' })

  // ---------- Room: a table and a panelled wall
  for (let i = 0; i < 12; i++) box(-20, 20, -0.95, -0.55, -6.6 + i * 2.2, -4.45 + i * 2.2, oak(i), s, 0.045)
  for (let i = 0; i < 34; i++) box(-22 + i * 2, -20.03 + i * 2, -3, 22, -7.4, -7, look.painted(new THREE.Color().setHSL(0.47 + rnd(i) * 0.01, 0.25, 0.17 + rnd(i + 5) * 0.015), { roughness: 0.6, clearcoat: 0 }), s, 0.07)

  // ---------- The box. The front and the left side come apart at y = CUT
  const X0 = -3.5, X1 = 3.1, Z0 = -2.75, Z1 = 3.35, W = 0.3, H = 3.2, CUT = 0.42
  for (const [g, y0, y1, b, i] of [[0.16, -0.55, -0.22, 0.09, 1], [0, -0.23, 0, 0.02, 0]]) {
    box(X0 - W - g, X1 + W + g, y0, y1, Z1, Z1 + W + g, wal(i), s, b); box(X0 - W - g, X0, y0, y1, Z0 - W - g, Z1 + W + g - 0.04, wal(i, 'z'), s, b); box(X1, X1 + W + g, y0, y1, Z0 - W - g, Z1 + W + g - 0.04, wal(i, 'z'), s, b)
  }
  box(X0 - 0.1, X1 + 0.1, -0.3, 0, Z0 - W, Z1 + 0.1, wal(0), s)
  box(X0 - W, X1 + W, 0, H, Z0 - W, Z0, wal(1), s)
  box(X1, X1 + W, 0, H, Z0, Z1, wal(1, 'z'), s, 0.01); box(X1 + 0.01, X1 + W - 0.01, CUT, H - 0.01, Z1, Z1 + 0.012, look.wood('#d2a470'), s, 0.005)
  box(X0 - W - 0.008, X0 - W + 0.01, 0, H - 0.02, Z0 - W + 0.02, Z0, wal(1, 'z'), s, 0.005)
  box(X0 - W, X1 + W, 0, CUT, Z1, Z1 + W, wal(1), s, 0.01); box(X0 - W, X0, 0, CUT, Z0, Z1, wal(1, 'z'), s, 0.01)
  box(X0 - W + 0.01, X1 + W - 0.01, CUT, CUT + 0.015, Z1 + 0.01, Z1 + W - 0.01, raw, s, 0.005); box(X0 - W + 0.01, X0 - 0.01, CUT, CUT + 0.015, Z0, Z1 + 0.01, rawZ, s, 0.005) // the sawn faces
  const front = group(0, 0, 0), left = group(0, 0, 0)
  box(X0 - W, X1 + W, CUT + 0.02, H, Z1 + 0.02, Z1 + W, wal(1), front); box(X0 - W, X0, CUT + 0.02, H, Z0 + 0.01, Z1 - 0.01, wal(1, 'z'), left)
  const inlay = look.wood('#c9924e', { along: 'x', roughness: 0.4 })
  const inlayY = look.wood('#c9924e', { along: 'y', roughness: 0.4 })
  for (const y of [0.75, 2.85]) box(X0 + 0.1, X1 - 0.1, y, y + 0.06, Z1 + W - 0.02, Z1 + W + 0.012, inlay, front, 0.01)
  for (const x of [X0 + 0.1, X1 - 0.16]) box(x, x + 0.06, 0.81, 2.85, Z1 + W - 0.02, Z1 + W + 0.012, inlayY, front, 0.01)

  const lid = group(0, H + 0.02, Z0 - W + 0.05), LZ = Z1 - Z0 + 2 * W
  box(X0 - W - 0.1, X1 + W + 0.1, 0.02, 0.3, -0.05, LZ + 0.08, wal(2), lid, 0.09)
  box(X0 + 0.02, X1 - 0.02, -0.06, 0.03, W + 0.05, LZ - W - 0.1, look.matte('#6d1f24', { roughness: 0.95 }), lid, 0.03) // cloth lining
  { // the tune sheet, pasted inside the lid
    const c = document.createElement('canvas'); c.width = 1200; c.height = 800; const g = c.getContext('2d')
    g.fillStyle = '#eadfc2'; g.fillRect(0, 0, 1200, 800); g.strokeStyle = g.fillStyle = '#4a3524'; g.lineWidth = 7; g.strokeRect(40, 40, 1120, 720); g.lineWidth = 2; g.strokeRect(56, 56, 1088, 688)
    g.font = '150px "Apple Symbols", serif'; const mel = [0, 0, 4, 4, 5, 5, 4, null, 3, 3, 2, 2, 1, 1, 0]
    for (let r = 0; r < 2; r++) { const y = 250 + r * 300; g.lineWidth = 3; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(110, y + i * 26); g.lineTo(1090, y + i * 26); g.stroke() }
      g.fillText('\u{1D11E}', 112, y + 104); for (const x of [110, 640, 1090]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 104); g.stroke() }
      for (let i = 0; i < 7; i++) { const n = mel[r * 8 + i], x = 250 + i * 108 + (i > 3 ? 40 : 0), yy = y + 130 - n * 13; g.save(); g.translate(x, yy); g.rotate(-0.35); g.beginPath(); g.ellipse(0, 0, 18, 13, 0, 0, 7); i === 6 ? (g.lineWidth = 6, g.stroke()) : g.fill(); g.restore(); g.lineWidth = 4; g.beginPath(); g.moveTo(x + 16, yy - 4); g.lineTo(x + 16, yy - 86); g.stroke(); if (!n) { g.lineWidth = 3; g.beginPath(); g.moveTo(x - 30, yy); g.lineTo(x + 30, yy); g.stroke() } } }
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8
    const sheet = add(new THREE.PlaneGeometry(4.2, 2.8), look.matte('#ffffff', { map: tx, roughness: 0.9 }), -0.2, -0.075, LZ / 2, lid); sheet.rotation.x = Math.PI / 2
  }

  // ---------- Bed plate, brackets
  box(X0 + 0.35, X1 - 0.12, 0.1, 0.32, Z0 + 0.12, Z1 - 0.12, iron, s, 0.05); box(X0 + 0.5, X1 - 0.3, 0, 0.12, Z0 + 0.3, Z1 - 0.3, iron, s)
  const screw = (x, y, z, r = 0.13) => { const g = group(x, y, z); add(rod(r, 0.09, 0.025), blue2, 0, 0.045, 0, g); box(-r * 0.8, r * 0.8, 0.084, 0.094, -0.016, 0.016, dark, g, 0.004); g.rotation.y = rnd(x * 7 + z) * 3; return g }
  const blue2 = look.steel('#5b6b86', { roughness: 0.3 }), dark = look.matte('#14171a')
  const BX = -2.22, BZ = -1.5, GX = -2.42                                  // left bracket, barrel axis, plane of the gears
  const bracket = (x, z, w, top) => { const q = new THREE.Shape(); q.moveTo(-w * 1.5, 0.32 - AY); q.lineTo(w * 1.5, 0.32 - AY); q.lineTo(w, -0.1); q.absarc(0, 0, w, 0, Math.PI); q.lineTo(-w * 1.5, 0.32 - AY)
    add(new THREE.ExtrudeGeometry(q, { depth: 0.08, bevelSize: 0.02, bevelThickness: 0.02, bevelOffset: -0.02, curveSegments: 32 }).translate(0, 0, -0.04).rotateY(-Math.PI / 2), brass, x, AY, z); add(rod(0.1, 0.04, 0.01), steel, x - 0.07, AY, z).rotation.z = Math.PI / 2 }
  bracket(BX, 0, 0.2); bracket(BX, BZ, 0.26); bracket(-BX, 0, 0.2); for (const z of [0.45, -0.75]) screw(BX, 0.32, z); screw(-BX, 0.32, -0.5)
  box(BX - 0.1, BX + 0.1, 0.32, 0.4, BZ - 0.6, 0.65, brass, s, 0.02); box(-BX - 0.1, -BX + 0.1, 0.32, 0.4, -0.7, 1.35, brass, s, 0.02)

  // ---------- Gears: tooth i of a gear with n teeth points at i / n of a turn
  const gear = (n, m, th, mat, x, y, z, spokes = 0) => { const q = new THREE.Shape(), r = n * m / 2
    for (let i = 0; i < n; i++) for (const [a, d] of [[-0.29, -1.15], [-0.14, 1], [0.14, 1], [0.29, -1.15]]) { const p = (i + a) / n * TAU, R = r + d * m * 0.92; q[i || a > -0.29 ? 'lineTo' : 'moveTo'](R * Math.cos(p), R * Math.sin(p)) }
    for (let i = 0; i < spokes; i++) { const h = new THREE.Path(), a0 = i / spokes * TAU + 0.16, a1 = (i + 1) / spokes * TAU - 0.16; h.absarc(0, 0, r - 0.16, a0, a1, false); h.absarc(0, 0, 0.24, a1 - 0.2, a0 + 0.2, true); q.holes.push(h) }
    const g = group(x, y, z); add(new THREE.ExtrudeGeometry(q, { depth: th - 0.02, bevelSize: 0.01, bevelThickness: 0.01, bevelOffset: -0.01, bevelSegments: 2, curveSegments: 40 }).translate(0, 0, -th / 2 + 0.01).rotateY(-Math.PI / 2), mat, 0, 0, 0, g); return g }
  const mesh = (p1, n1, n2, psi) => -(p1 - psi) * n1 / n2 + psi + Math.PI + Math.PI / n2 // angle of wheel 2, when wheel 1 stands at p1 and wheel 2 lies in direction psi

  // ---------- Cylinder and its pins
  const drum = group(0, AY, 0), HL = 2.08, prof = [[RC - 0.04, -HL], [RC - 0.04, -HL], [RC, -HL + 0.04], [RC, -HL + 0.04]]
  for (let k = 0; k <= TEETH; k++) { const x = XK(k) - PITCH / 2; prof.push([RC, x - 0.012], [RC, x - 0.012], [RC - 0.01, x], [RC, x + 0.012], [RC, x + 0.012]) }
  prof.push([RC, HL - 0.04], [RC, HL - 0.04], [RC - 0.04, HL], [RC - 0.04, HL]); for (const e of [-1, 1]) add(lieX(rod(RC - 0.035, 0.05, 0.005, 128)), cap, e * (HL - 0.026), 0, 0, drum); add(lathe(prof, 160).rotateZ(-Math.PI / 2), brassT, 0, 0, 0, drum)
  add(lieX(rod(0.09, 5.1, 0.02)), steel, 0, 0, 0, drum)
  for (const e of [-1, 1]) { add(lieX(lathe([[0.5, 0], [0.5, 0], [0.52, 0.02], [0.86, 0.02], [0.88, 0], [0.88, 0]])), cap, e * HL, 0, 0, drum); add(lieX(rod(0.24, 0.06, 0.02)), steel, e * (HL + 0.02), 0, 0, drum) }
  const pinG = rod(RPIN, PIN + 0.05, 0.01, 24)
  for (const [b, k] of NOTES) { const a = PREL - b / 16 * TAU, r = RC + (PIN - 0.05) / 2; add(pinG, red, XK(k), r * Math.sin(a), r * Math.cos(a), drum).rotation.x = Math.PI / 2 - a }

  // ---------- Comb
  const tooth = (k) => { const L = LEN(k) + 0.06, w = PITCH - 0.045, b = 0.012, q = new THREE.Shape(), x = w / 2 - b
    q.moveTo(-x, 0); q.lineTo(x, 0); q.lineTo(w / 2, b); q.lineTo(w / 2, TT - b); q.lineTo(x, TT); q.lineTo(-x, TT); q.lineTo(-w / 2, TT - b); q.lineTo(-w / 2, b); q.lineTo(-x, 0)
    const g = new THREE.ExtrudeGeometry(q, { depth: L, steps: 28, bevelEnabled: false }), p = g.attributes.position, bent = g.clone(), v = bent.attributes.position
    for (let i = 0; i < p.count; i++) { const u = clamp(1 - p.getZ(i) / LEN(k)), d = (3 * u * u - u * u * u) / 2, sl = (3 * u - 1.5 * u * u) / LEN(k) * 0.2; v.setY(i, p.getY(i) + d); v.setZ(i, p.getZ(i) + (p.getY(i)) * sl) } // the bend of a bar clamped at one end, tip up by 1
    // normals for a 0.2 bend, stretched to 1
    const test = g.clone(), tv = test.attributes.position; for (let i = 0; i < p.count; i++) tv.setY(i, p.getY(i) + (v.getY(i) - p.getY(i)) * 0.2); test.computeVertexNormals(); g.computeVertexNormals()
    const dp = new Float32Array(p.count * 3), dn = new Float32Array(p.count * 3); for (let i = 0; i < dp.length; i++) { dp[i] = v.array[i] - p.array[i]; dn[i] = (test.attributes.normal.array[i] - g.attributes.normal.array[i]) * 5 }
    g.morphAttributes.position = [new THREE.BufferAttribute(dp, 3)]; g.morphAttributes.normal = [new THREE.BufferAttribute(dn, 3)]; g.morphTargetsRelative = true; return g }
  const teeth = [...Array(TEETH)].map((_, k) => { const o = add(tooth(k), look.steel('#e2e6e8', { along: 'z', roughness: 0.4, metalness: 0.8, emissive: '#ff6a12', emissiveIntensity: 0 }), XK(k), AY + Y0, ZT); o.updateMorphTargets(); o.frustumCulled = false; return o })
  const root = (x) => ZT + mix(LEN(0), LEN(TEETH - 1), (x - XK(0)) / (XK(TEETH - 1) - XK(0))), CF = 3.02, cx = XK(TEETH - 1) + 0.16
  const plate = (y0, y1, dz, m, b, grow = 0) => { const q = new THREE.Shape([[-cx - grow, -CF - grow], [cx + grow, -CF - grow], [cx + grow, -root(cx) - dz], [-cx - grow, -root(-cx) - dz]].map(([x, z]) => new THREE.Vector2(x, z)))
    return add(new THREE.ExtrudeGeometry(q, { depth: y1 - y0 - 2 * b, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 3 }).rotateX(-Math.PI / 2), m, 0, y0 + b, 0) }
  plate(AY + Y0 - 0.02, AY + Y0 + 0.13, 0, look.milled('#c3c9cc'), 0.02); plate(0.32, AY + Y0 - 0.02, 0.16, look.painted('#2f5a50', { roughness: 0.45 }), 0.06, 0.08)
  for (const y of [0.52, 1.72]) box(-1.85, 1.85, y, y + 0.035, CF + 0.07, CF + 0.095, brass, s, 0.008)
  for (const x of [-1.85, 1.815]) box(x, x + 0.035, 0.555, 1.72, CF + 0.07, CF + 0.095, brass, s, 0.008)
  for (const x of [-1.6, -0.55, 0.5, 1.55]) screw(x, AY + Y0 + 0.125, mix(root(x), CF, 0.55), 0.15)

  // ---------- Spring barrel: turned by the spring, turns the cylinder
  const N1 = 20, N2 = 40, M = 0.05, small = gear(N1, M, 0.14, steel, GX, AY, 0), big = gear(N2, M, 0.12, brass, GX, AY, BZ)
  const RB = 0.88, BL = -3.28, barrel = group(0, AY, BZ)
  add(lathe([[0.16, GX - 0.06], [0.16, GX - 0.06], [RB, GX - 0.06], [RB, GX - 0.06], [RB, BL + 0.02], [RB, BL + 0.02], [RB - 0.02, BL], [RB - 0.02, BL], [RB - 0.09, BL], [RB - 0.09, BL], [RB - 0.1, BL + 0.01], [RB - 0.1, BL + 0.01], [RB - 0.1, GX - 0.14], [RB - 0.1, GX - 0.14], [0.16, GX - 0.14]].reverse(), 128).rotateZ(-Math.PI / 2), brassT, 0, 0, 0, barrel)
  const arbor = group(0, AY, BZ); add(lieX(rod(0.15, 1.05, 0.02)), steel, -2.8, 0, 0, arbor); box(-3.46, -3.3, -0.09, 0.09, -0.09, 0.09, steel, arbor, 0.015)
  const cover = group(0, 0, 0, left); add(lieX(rod(RB, 0.05, 0.015)), brassT, BL - 0.03, AY, BZ, cover)
  // key on the left side
  { const k = group(X0 - W, AY, BZ, left); add(lieX(rod(0.3, 0.05, 0.02)), brass, -0.02, 0, 0, k); add(lieX(rod(0.12, 0.6, 0.02)), brass, -0.3, 0, 0, k)
    for (const e of [-1, 1]) { const q = new THREE.Shape(); q.absarc(0, 0, 0.34, 0, TAU); const h = new THREE.Path(); h.absarc(0, 0, 0.16, 0, TAU); q.holes.push(h); add(new THREE.ExtrudeGeometry(q, { depth: 0.06, bevelSize: 0.025, bevelThickness: 0.025, bevelOffset: -0.025, bevelSegments: 4, curveSegments: 40 }).translate(0, 0, -0.03), brass, -0.62, e * 0.36, 0, k) }; k.rotation.x = 0.5 }
  // the spring: a steel band from the arbor to the wall of the barrel, wound a little less with every turn
  const SEG = 420, sp = new THREE.BufferGeometry(), sP = new Float32Array((SEG + 1) * 8 * 3), sN = new Float32Array(sP.length), sI = []
  for (let i = 0; i < SEG; i++) for (let f = 0; f < 4; f++) { const a = i * 8 + f * 2, b = a + 8; sI.push(a, b, a + 1, a + 1, b, b + 1) }
  sp.setAttribute('position', new THREE.BufferAttribute(sP, 3)); sp.setAttribute('normal', new THREE.BufferAttribute(sN, 3)); sp.setIndex(sI)
  const springM = look.anodised('#6ba6ee', { roughness: 0.38, metalness: 0.55, side: THREE.DoubleSide }), spring = add(sp, springM, 0, 0, 0, arbor); spring.frustumCulled = false
  const xa = BL + 0.07, xb = GX - 0.2, TH = 0.017
  const wind = (from, turns) => { for (let i = 0; i <= SEG; i++) { const u = i / SEG, a = from + u * turns * TAU, r = mix(0.165, RB - 0.12, u ** 1.25), S = Math.sin(a), C = Math.cos(a)
      const c = [[xa, r - TH, -1, 0], [xa, r + TH, -1, 0], [xa, r + TH, 0, 1], [xb, r + TH, 0, 1], [xb, r + TH, 1, 0], [xb, r - TH, 1, 0], [xb, r - TH, 0, -1], [xa, r - TH, 0, -1]]
      for (let j = 0; j < 8; j++) { const o = (i * 8 + j) * 3, [x, R, nx, nr] = c[j]; sP[o] = x; sP[o + 1] = R * S; sP[o + 2] = R * C; sN[o] = nx; sN[o + 1] = nr * S; sN[o + 2] = nr * C } }
    sp.attributes.position.needsUpdate = sp.attributes.normal.needsUpdate = true }

  // ---------- Air brake on the right: wheel, pinion, wheel, worm, fan
  const m2 = 1 / 30, wA = gear(48, m2, 0.1, brass, 2.42, AY, 0, 5), QZ = 1, pB = gear(12, m2, 0.14, steel, 2.42, AY, QZ), wB = gear(48, m2, 0.07, brass, 2.68, AY, QZ, 4)
  add(lieX(rod(0.05, 0.62, 0.01)), steel, 2.5, AY, QZ); bracket(-BX, QZ, 0.14)
  const VZ = QZ + 0.8 + 0.075, fan = group(2.68, 0, VZ); add(rod(0.035, 2.25, 0.01, 24), steel, 0, 1.45, 0, fan)
  class Worm extends THREE.Curve { getPoint(u, v = new THREE.Vector3()) { const a = u * TAU * 5; return v.set(Math.cos(a) * 0.055, AY + (u - 0.5) * 5 * m2 * Math.PI, Math.sin(a) * 0.055) } }
  add(new THREE.TubeGeometry(new Worm(), 120, 0.024, 8), steel, 0, 0, 0, fan)
  for (const e of [-1, 1]) box(e > 0 ? 0.03 : -0.27, e > 0 ? 0.27 : -0.03, 2.1, 2.55, -0.012, 0.012, brass, fan, 0.008)
  box(2.5, 2.86, 0.32, 0.42, VZ - 0.18, VZ + 0.18, brass, s, 0.02)

  // ---------- Camera: centre of the part of the picture above the captions, height of the picture, angle round, angle up
  const SHOT = { ask: [-0.2, 2.75, 0.2, 19.6, -0.46, 0.36], spring: [-1.8, 1.75, -0.5, 9, -0.86, 0.26], pluck: [XK(0), AY + Y0 + 0.02, ZT + 0.22, 2.7, -1.17, 0.15], comb: [-0.35, AY + 0.2, 1.7, 7.4, 0.12, 0.85], tune: [-0.2, 2.75, 0.2, 17.8, -0.42, 0.42] }
  const plain = new THREE.Color('#e2e6e8'), warm = new THREE.Color('#ff7a1c')
  const right = new THREE.Vector3(), up = new THREE.Vector3(), dir = new THREE.Vector3(), look2 = new THREE.Vector3()
  return (t) => {
    const since = (n) => t - at[n].from
    // cover off: the front goes right, the left side goes left with the key and the lid of the barrel
    const a = since('spring') + 0.1
    lid.rotation.x = -mix(0.75, 1.88, ease((t + 0.25) / 1.7))
    front.position.z = ease(a / 0.45) * 0.5; front.position.x = ease((a - 0.25) / 0.9) * 15; front.visible = a < 1.15
    left.position.x = -ease(a / 1.1) * 13; left.visible = a < 1.1
    // the train
    const th = beats(t) / 16 * TAU
    drum.rotation.x = wA.rotation.x = small.rotation.x = -th
    const pb = mesh(th, N1, N2, Math.PI), p2 = mesh(th, 48, 12, 0); big.rotation.x = -pb; barrel.rotation.x = -pb
    wind(0.6, 5.4 - (th * N1 / N2) / TAU)
    pB.rotation.x = wB.rotation.x = -p2; fan.rotation.y = p2 * 48
    // the teeth: carried by a pin, or ringing after it
    teeth.forEach((o, k) => {
      let y = 0, last = -99
      for (const e of events) if (e.k === k) {
        if (e.t <= t) last = Math.max(last, e.t)
        else { const p = PREL - (e.beat / 16 * TAU - th); if (p > 0 && p <= PREL) y = Math.max(y, liftAt(p)) }
      }
      const q = t - last, amp = 0.7 * Math.exp(-q * 7) + 0.3 * Math.exp(-q * 2.2)
      if (y <= 0) y = liftAt(PREL) * 0.55 * amp * Math.cos(q * TAU * (31 + k * 1.7)); if (q < 0.004) y = Math.max(y, 0)
      o.morphTargetInfluences[0] = y; const lit = Math.exp(-q * 3.8) * ease(q / 0.03) * (1 - 0.6 * ease(since('pluck') / 0.4) * (1 - ease(since('comb') / 0.4))); o.material.emissiveIntensity = 0.7 * lit; o.material.color.copy(plain).lerp(warm, lit)
    })
    // camera
    const c = SHOT.ask.slice(), go = (n, d, to = SHOT[n]) => { const k = ease((since(n) + 0.1) / d); to.forEach((v, i) => { c[i] = i === 3 ? c[i] * (v / c[i]) ** k : mix(c[i], v, k) }) }
    go('spring', 1.5); go('pluck', 1.1); go('comb', 1.2); { const k = ease((since('comb') - 1.1) / 1.6); c[0] += 0.9 * k * (1 - ease(since('tune') / 1.4)) } go('tune', 1.5)
    const [x, y, z, h, az0, el] = c, az = az0 + (t - at.tune.to / 2) * 0.006, d = h / 2 / Math.tan(THREE.MathUtils.degToRad(14))
    dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); right.set(Math.cos(az), 0, -Math.sin(az)); up.crossVectors(dir, right)
    look2.set(x, y, z).addScaledVector(up, -h * 0.1); cam.position.copy(look2).addScaledVector(dir, d); cam.lookAt(look2)
    return { focus: d, aperture: d * 0.0075 }
  }
}
