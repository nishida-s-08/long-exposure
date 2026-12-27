/* Optional helpers: uneven surfaces, soft boxes for metal to reflect, bevelled shapes. MIT licence */
import { Color, DoubleSide, ExtrudeGeometry, LatheGeometry, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, PMREMGenerator, PlaneGeometry, Scene, Shape, Vector2, Vector3, Vector4 } from 'three'

/* Surfaces that are not perfectly even: patches of colour, uneven shine, fine bumps. Uses the object's own coordinates, so it stays put when the object moves. */
export function worn(m, { scale = 1, colour = 0.1, shine = 0.18, bump = 0.012, fine = 14, grain = [1, 1, 1] } = {}) {
  const u = { wG: { value: new Vector3(...grain).multiplyScalar(scale) }, wK: { value: new Vector4(colour, shine, bump, fine) } } // uniforms, so that all worn surfaces share one shader
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vObj; uniform vec3 wG; uniform vec4 wK; float h3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      float fb(vec3 p) { return n3(p) * .5 + n3(p * 2.03 + 7.) * .27 + n3(p * 4.1 + 3.) * .15 + n3(p * 8.3) * .08; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat wA = fb(vObj * 1.3 * wG), wB = fb(vObj * wK.w * wG); diffuseColor.rgb *= 1. + ((wA - .5) * 2. + wB - .5) * wK.x;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + ((wA - .5) * 2. + wB - .5) * wK.y, .06, 1.);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{ vec3 dx = dFdx(vViewPosition), dy = dFdy(vViewPosition); float px = length(dx) * wK.w * WSC, k = wK.z * smoothstep(1.2, .2, px); vec2 dh = vec2(dFdx(wB), dFdy(wB)) * k; vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float dt = dot(dx, r1) * faceDirection; normal = normalize(abs(dt) * normal - sign(dt) * (dh.x * r1 + dh.y * r2)); }`.replace('WSC', 'wS'))
      .replace('uniform vec4 wK;', 'uniform vec4 wK; uniform float wS;')
    s.uniforms.wS = { value: scale }
  }
  m.customProgramCacheKey = () => 'worn'; return m
}

/* Ready-made surfaces. Colours are the ones you would pick by eye. along: the axis of the shape ('x', 'y' or 'z') that grain and brush marks follow */
const S = (color, metalness, roughness, w, { along, ...o } = {}) => {
  if (along && w.grain) { const lo = Math.min(...w.grain), hi = Math.max(...w.grain); w = { ...w, grain: ['x', 'y', 'z'].map((a) => a === along ? lo : hi) } }
  return worn(new MeshPhysicalMaterial({ color, metalness, roughness, ...o }), w)
}
export const look = {
  steel: (c = '#c9cdd0', o) => S(c, 1, 0.28, { colour: 0.035, shine: 0.1, bump: 0.0022, fine: 38, grain: [1, 0.1, 1], scale: 1.6 }, o),   // drawn along y
  milled: (c = '#a9b1b6', o) => S(c, 0.9, 0.46, { colour: 0.07, shine: 0.14, bump: 0.004, fine: 26, grain: [0.05, 1.6, 1], scale: 2 }, o),   // cut face, marks along x
  brass: (c = '#dcb565', o) => S(c, 1, 0.27, { colour: 0.03, shine: 0.07, bump: 0.0009, fine: 60, grain: [0.1, 1, 1], scale: 1.6 }, o),
  anodised: (c, o) => S(c, 0.75, 0.36, { colour: 0.05, shine: 0.12, bump: 0.002, fine: 40, grain: [1, 0.15, 1], scale: 1.6 }, o),
  painted: (c, o) => S(c, 0, 0.42, { colour: 0.06, shine: 0.16, bump: 0.005, fine: 26, scale: 1.3 }, { clearcoat: 0.35, clearcoatRoughness: 0.4, ...o }), // enamel, slight orange peel
  castIron: (c = '#3d4043', o) => S(c, 0.7, 0.62, { colour: 0.2, shine: 0.25, bump: 0.006, fine: 24, scale: 1.4 }, o),
  matte: (c, o) => S(c, 0, 0.85, { colour: 0.09, shine: 0.1, bump: 0.008, fine: 20 }, o),
  wood: (c, o) => S(c, 0, 0.7, { colour: 0.5, shine: 0.25, bump: 0.03, fine: 7, grain: [3.2, 0.07, 3.2], scale: 1.5 }, o),                // grain along y
}
/* A dark room with soft boxes: what metal needs to look like metal */
export function softboxes(r, scene, boxes = [[-6, 5, 5, 5, 7, 9], [7, 3, 4, 2.5, 9, 5], [0, 10, 1, 9, 6, 4], [-2, -8, 6, 12, 5, 0.8]], { wall = '#2c2d2c', intensity = 1 } = {}) {
  const room = new Scene(); room.background = new Color(wall)
  for (const [x, y, z, w, h, k] of boxes) { const o = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(k, k * 0.97, k * 0.92), side: DoubleSide })); o.position.set(x, y, z); o.lookAt(0, 0, 0); room.add(o) }
  scene.environment = new PMREMGenerator(r).fromScene(room, 0.02).texture; scene.environmentIntensity = intensity
}
/* Real things have no razor edges. A box and a rod with a small bevel */
export function roundBox(w, h, d, b = 0.03) {
  b = Math.min(b, w / 2.01, h / 2.01, d / 2.01); const x = w / 2 - b, y = h / 2 - b, q = new Shape(), c = Math.PI / 2
  q.absarc(x, y, b, 0, c); q.absarc(-x, y, b, c, 2 * c); q.absarc(-x, -y, b, 2 * c, 3 * c); q.absarc(x, -y, b, 3 * c, 4 * c)
  return new ExtrudeGeometry(q, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelOffset: -b, bevelThickness: b, bevelSegments: 3, curveSegments: 4 }).translate(0, 0, -(d - 2 * b) / 2)
}
export function rod(rad, h, b = 0.03, seg = 64) {
  const y = h / 2, p = [[0, -y], [rad - b, -y], [rad - b * 0.3, -y + b * 0.3], [rad, -y + b], [rad, y - b], [rad - b * 0.3, y - b * 0.3], [rad - b, y], [0, y]]
  const out = []; p.forEach((v, i) => { out.push(v); if (i === 1 || i === 6 || i === 0) out.push(v) }) // doubled points keep the flat ends flat
  return new LatheGeometry(out.map(([a, c]) => new Vector2(Math.max(a, 0.0001), c)), seg)
}
