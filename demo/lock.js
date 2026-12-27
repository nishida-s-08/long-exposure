import * as THREE from 'three'
import { look, roundBox, rod } from '../src/surfaces.js'
const clamp = (v) => Math.min(1, Math.max(0, v))
const ease = (v) => { v = clamp(v); return v * v * (3 - 2 * v) }
const mix = (a, b, k) => a + (b - a) * k
const rnd = (i) => { const x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x) } // the same random numbers every time

// The lock in numbers. The plug turns around y, the pins lie along +x, z = 0 is the cut
const R = 0.8                                 // radius of the plug: the shear line
const PY = [0.8, 1.35, 1.9, 2.45, 3.0]        // heights of the pins
const LEN = [0.75, 0.58, 0.85, 0.65, 0.7]     // lengths of the key pins, all different
const REST = -0.4, DRV = 0.8, END = 2.3       // tip without a key, length of the driver pins, back of the spring
// The key's cuts. Each is R minus the pin's length deep, so with the key all the way in every gap sits on the shear line
const EDGE = [[-0.2, 0.36], [0.5, 0.36]]
PY.forEach((y, i) => { const c = R - LEN[i]; EDGE.push([y - 0.07, c], [y + 0.07, c]); if (i < 4) EDGE.push([y + 0.275, 0.36]) })
EDGE.push([3.18, 0.1], [3.5, -0.45])
const edgeAt = (y) => {
  if (y > 3.5) return -9
  for (let i = 1; i < EDGE.length; i++) if (y <= EDGE[i][0]) { const [a, p] = EDGE[i - 1], [b, q] = EDGE[i]; return mix(p, q, clamp((y - a) / (b - a))) }
  return -9
}

export const studio = { center: [0, 1.5, 0], radius: 11, sun: { from: [-7, 10, 11], power: 3.4, size: 0.12 }, sky: { power: 2.4 }, exposure: 1.05,
  boxes: [[-6, 5, 6, 6, 8, 8], [8, 3, 5, 3, 9, 5], [0, 10, 2, 9, 6, 4], [0, 1, 14, 9, 5, 1.6]] }

export default function build({ scene: s, cam, at }) {
  cam.fov = 28; cam.updateProjectionMatrix()
  const mat = (c, metalness = 0, roughness = 0.8, o = {}) => look.matte(c, { roughness, ...o })
  const add = (g, m, x, y, z, p = s) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o }
  const box = (x0, x1, y0, y1, z0, z1, m, p) => add(roundBox(x1 - x0, y1 - y0, z1 - z0, .025), m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, p)
  const shape = (pts) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))
  const slab = (sh, z0, z1, m, p, b = 0) => add(new THREE.ExtrudeGeometry(sh, { depth: z1 - z0 - b * 2, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 4, curveSegments: 32 }), m, 0, 0, z0 + b, p)

  // a simple room for the metal to reflect

  // the wooden door, its grain drawn with fixed random numbers
  for (let i = 0; i < 9; i++) {
    add(roundBox(2.36, 34, 0.4, .05), look.wood(new THREE.Color().setHSL(.45 + rnd(i) * .02, .38, .17 + rnd(i + 3) * .05)), (i - 4) * 2.4 + 0.6, 1, -2.2)
  }
  box(-12, 12, -18, 18, -2.6, -2.4, mat('#22302e'))

  const steel = look.steel(), iron = look.castIron()
  const shell = look.painted('#2f5a78'), cut = look.milled(), dark = look.matte('#232a2e', { roughness: .7 })
  const brass = look.brass(), slot = look.matte('#3a2a12'), red = look.anodised('#e23a17'), teal = look.anodised('#0f8fa6'), keyM = look.brass('#d9c79a', { roughness: .3 })

  // the fitting on the door and the shackle. The shackle stays, the body drops when it opens
  add(new THREE.TorusGeometry(1.2, 0.13, 16, 60), iron, 0, 7.55, -0.7).rotation.y = Math.PI / 2
  box(-0.7, 0.7, 5.7, 9.4, -2, -1.88, iron)
  const LX = 1.45, notch = (y0) => { // legs of the shackle, with grooves for the balls
    const p = [[0, y0], [0.24, y0], [0.32, y0 + 0.08], [0.32, 4.14], [0.18, 4.28], [0.18, 4.52], [0.32, 4.66], [0.32, 5.6]]
    return new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 32) }
  add(notch(2.85), steel, -LX, 0, 0); add(notch(3.95), steel, LX, 0, 0)
  add(new THREE.TorusGeometry(LX, 0.32, 24, 60, Math.PI), steel, 0, 5.6, 0)

  // the body: swings a little around the left leg once open
  const hinge = new THREE.Group(); hinge.position.x = -LX; s.add(hinge)
  const lock = new THREE.Group(); lock.position.x = LX; hinge.add(lock)
  const arc = (x, y, a) => [...Array(9)].map((_, i) => [x + 0.5 * Math.cos(a + i * Math.PI / 16), y + 0.5 * Math.sin(a + i * Math.PI / 16)])
  const BL = arc(-2.1, 0.5, Math.PI), BR = arc(2.1, 0.5, -Math.PI / 2), TR = arc(2.1, 4.7, 0), TL = arc(-2.1, 4.7, Math.PI / 2)
  slab(shape([...BL, ...BR, ...TR, ...TL]), -1.15, -0.9, shell, lock)
  const skin = [cut, shell]
  slab(shape([...BL, [-0.82, 0], [-0.82, 3.72], [-0.3, 3.72], [-0.3, 4.1], [-1.1, 4.1], [-1.1, 2.7], [-1.8, 2.7], [-1.8, 5.2], ...TL]), -0.9, 0, skin, lock, .02)
  const comb = PY.flatMap((y) => [[0.82, y - 0.19], [END, y - 0.19], [END, y + 0.19], [0.82, y + 0.19]])
  slab(shape([[0.82, 0], ...BR, ...TR, [1.8, 5.2], [1.8, 3.85], [1.1, 3.85], [1.1, 4.1], [0.3, 4.1], [0.3, 3.72], [0.82, 3.72], ...comb.reverse()]), -0.9, 0, skin, lock, .02)
  slab(shape([[-1.1, 4.7], [1.1, 4.7], [1.1, 5.2], [-1.1, 5.2]]), -0.9, 0, skin, lock, .02)
  box(0.84, END, 0.5, 3.3, -0.9, -0.2, dark, lock); box(-1.8, -1.1, 2.7, 5.2, -0.9, -0.4, dark, lock); box(1.1, 1.8, 3.85, 5.2, -0.9, -0.4, dark, lock)
  const cover = slab(shape([...BL, ...BR, ...TR, ...TL]), 0, 0.95, shell, lock, 0.1)

  // the plug, cut in half, and the cam above it
  const plug = new THREE.Group(); lock.add(plug)
  add(new THREE.CylinderGeometry(R, R, 3.4, 48, 1, false, Math.PI / 2, Math.PI), brass, 0, 2, 0, plug)
  add(new THREE.PlaneGeometry(R * 2, 3.4), brass, 0, 2, 0, plug)
  add(rod(R, .45), brass, 0, 0.075, 0, plug)
  box(-0.62, 0.38, -0.16, -0.149, -0.11, 0.11, slot, plug)
  box(-0.62, 0.38, 0.3, 3.6, -0.01, 0.004, slot, plug)
  PY.forEach((y) => box(0.3, R, y - 0.19, y + 0.19, -0.01, 0.004, slot, plug))
  add(new THREE.CylinderGeometry(0.2, 0.2, 0.5, 24), brass, 0, 3.9, 0, plug)
  const camG = add(rod(1, .5, .05), brass, 0, 4.4, 0, plug); camG.scale.set(0.75, 1, 0.25)
  const balls = [-1, 1].map((k) => { const o = add(new THREE.SphereGeometry(0.24, 32, 24), steel, 0, 4.4, 0, lock); o.userData.k = k; return o })

  // the key
  const ks = shape([[-0.6, -0.2], [-0.6, 3.3], [-0.45, 3.5], ...EDGE.slice().reverse().map(([y, x]) => [x, y]), [0.62, -0.2], [0.62, -0.42]])
  ks.absarc(0, -1.05, 0.82, 0.8, Math.PI - 0.8, true); ks.lineTo(-0.62, -0.42); ks.lineTo(-0.62, -0.2)
  const hole = new THREE.Path(); hole.absarc(0, -1.35, 0.24, 0, Math.PI * 2); ks.holes.push(hole)
  const key = slab(ks, -0.09, 0.09, keyM, plug, 0.015)

  // pins and springs
  const lie = (g) => g.rotateZ(-Math.PI / 2) // lay a shape that stands along y down along +x
  const lower = LEN.map((L, i) => { const g = new THREE.LatheGeometry([[0, 0], [0.05, 0.01], [0.165, 0.15], [0.165, L - 0.02], [0.145, L], [0, L]].map(([x, y]) => new THREE.Vector2(x, y)), 28); return add(lie(g), red, 0, PY[i], 0, plug) })
  const upper = PY.map((y) => add(lie(new THREE.LatheGeometry([[0, 0], [0.145, 0], [0.165, 0.02], [0.165, DRV - 0.02], [0.145, DRV], [0, DRV]].map(([x, y]) => new THREE.Vector2(x, y)), 28)), teal, 0, y, 0, lock))
  class Coil extends THREE.Curve { getPoint(t, v = new THREE.Vector3()) { const a = t * Math.PI * 2 * 6; return v.set(t, Math.cos(a) * 0.12, Math.sin(a) * 0.12) } }
  const coilG = new THREE.TubeGeometry(new Coil(), 160, 0.022, 8)
  const coils = PY.map((y) => add(coilG, steel, 0, y, 0, lock))
  // the line that shows the shear line
  const lineM = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.2, 1.1), transparent: true, opacity: 0, depthTest: false })
  const line = box(R - 0.04, R + 0.04, 0.32, 3.68, 0.2, 0.21, lineM, lock); line.castShadow = line.receiveShadow = false; line.renderOrder = 5

  // framing: x and y are the middle of the picture above the caption, h is how much height fits, az and el are the angles
  const SHOT = { ask: [0, 0.6, 18.0, 0.42, -0.16], pins: [0.72, 1.95, 7.7, 0.2, 0.08], insert: [0.05, 1.9, 11.2, 0.2, 0.06], align: [0.5, 1.5, 9.1, 0.12, 0.05], turn: [0, 1.9, 14.8, 0.24, 0.05] }
  return (t) => {
    const since = (n) => t - at[n].from, part = (n, a, b) => ease((since(n) / (at[n].to - at[n].from) - a) / (b - a))
    // take the cover off towards us and move it aside
    const off = since('pins'); cover.position.z = 0.1 + ease(off / 0.6) * 1.3; cover.position.x = -ease((off - 0.35) / 0.9) * 13; cover.visible = off < 1.3
    // the key's movement
    const ins = part('insert', 0.12, 0.8)
    key.position.y = t < at.pins.from + 0.6 ? -4.3 + part('ask', 0.2, 1) * 0.6 : mix(-7, 0, ins)
    key.visible = t < at.pins.from + 0.6 || since('insert') > -0.2
    // the plug: without the key it gives a little, then catches
    const th = part('turn', 0.2, 0.46) * Math.PI / 2, jam = Math.sin(off * 9) * 0.035 * ease((off - 2) / 0.4) * (1 - ease(since('insert') / 0.3 + 1))
    plug.rotation.y = -th + jam
    balls.forEach((o) => { o.position.x = o.userData.k * (0.24 + Math.hypot(0.75 * Math.cos(th), 0.25 * Math.sin(th))) })
    PY.forEach((y, i) => {
      const x = Math.max(REST, edgeAt(y - key.position.y)), e = x + LEN[i]
      lower[i].position.x = x; upper[i].position.x = e; coils[i].position.x = e + DRV; coils[i].scale.x = END - e - DRV
    })
    lineM.opacity = part('align', 0.3, 0.5) * (0.75 + 0.25 * Math.sin(since('align') * 5)) * (1 - part('turn', 0.05, 0.18))
    const drop = part('turn', 0.52, 0.64); lock.position.y = -1.7 * drop; hinge.rotation.y = -0.35 * part('turn', 0.6, 0.85)
    // camera
    const c = SHOT.ask.slice(), go = (n, d) => { const k = ease(since(n) / d); SHOT[n].forEach((v, i) => { c[i] = mix(c[i], v, k) }) }
    go('pins', 1.5); go('insert', 1); go('align', 1.1); go('turn', 1.4)
    const [x, y, h, az0, el] = c, az = az0 + Math.sin(t * 0.4) * 0.03, d = h / 2 / Math.tan(THREE.MathUtils.degToRad(14)), ty = y - h * 0.115
    cam.position.set(x + Math.sin(az) * Math.cos(el) * d, ty + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d); cam.lookAt(x, ty, 0)
    return { focus: d - 0.3, aperture: 0.16 }
  }
}
