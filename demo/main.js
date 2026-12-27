import * as THREE from 'three'
import { LongExposure } from '../src/long-exposure.js'
import { softboxes } from '../src/surfaces.js'
import { SCENES } from './scenes.js'
import { JA, NAMES } from './ja.js'
const $ = (s) => document.querySelector(s), Q = new URLSearchParams(location.search), MAX = 256
let r; try { r = new THREE.WebGLRenderer({ canvas: $('#v'), antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); if (!r.getContext().getExtension('EXT_color_buffer_float')) throw 0 } catch (e) { $('#sorry').hidden = false; throw e }
const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 200); let now, t = 0, playing = false, split = +(Q.get('split') ?? 0.5), dirty = true, yaw = 0, pitch = 0, zoom = 1, per = 6, last = 0

/* the usual three.js way, for the left side: one sun with a filtered shadow map, the environment map for the rest, 4x multisampling. Same scene, same tone curve */
const plainRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })
function load(name) {
  const { build, studio, times } = SCENES[name]; if (now) now.le.dispose()
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#20262a'); softboxes(r, scene, studio.boxes, studio.room)
  const le = new LongExposure(r, scene, studio), at = {}; let e = 0; for (const [n, d] of times) at[n] = { from: e, to: (e += d) }
  now = { name, scene, le, at, end: SCENES[name].end ?? e, pose: build({ scene, cam, at, W: innerWidth, H: innerHeight }) }
  t = SCENES[name].start; $('#t').value = t / now.end; yaw = pitch = 0; zoom = 1; dirty = true; size(); for (const b of $('#scenes').children) b.setAttribute('aria-pressed', b.dataset.n === name)
}
const E = new THREE.Vector3(), T = new THREE.Vector3(), O = new THREE.Vector3(), sph = new THREE.Spherical()
/* the scene places the camera. The visitor turns it around the point in focus */
function place() {
  cam.clearViewOffset(); const s = now.pose(t) ?? {}; cam.updateMatrixWorld(); const f = s.focus ?? cam.position.distanceTo(now.le.C); cam.getWorldDirection(E); T.copy(cam.position).addScaledVector(E, f)
  const wide = Math.max(1, 0.82 / cam.aspect * 0.62); O.copy(cam.position).sub(T); sph.setFromVector3(O); sph.theta += yaw; sph.phi = Math.min(1.75, Math.max(0.35, sph.phi + pitch)); sph.radius *= zoom * wide; if (yaw || pitch || zoom !== 1 || wide !== 1) { cam.position.copy(T).add(O.setFromSpherical(sph)); cam.lookAt(T) }
  return { ...s, focus: sph.radius }
}
function plain() {
  const { le, scene } = now, dev = le.mDev; le.sky.intensity = 0; le.sky.shadow.radius = 1.5; le.sun.position.copy(le.C).addScaledVector(le.S, le.o.radius * 2); le.sun.target.position.copy(le.C); le.sun.intensity = le.o.sun.power
  cam.clearViewOffset(); cam.updateMatrixWorld(); r.setRenderTarget(plainRT); r.setClearColor(0, 1); r.render(scene, cam); le.sky.shadow.radius = 1.4142
  const u = dev.uniforms, o = le.o; u.t.value = plainRT.texture; u.k.value = 1; u.e.value = o.exposure; u.a.value = plainRT.width / plainRT.height; u.c0.value = o.contrast; u.p.value.set(0, 0, 0, o.saturation)
  r.setRenderTarget(null); r.setScissorTest(true); r.setScissor(0, 0, innerWidth * split, innerHeight); const c = r.autoClear; r.autoClear = false; le.pass(dev, null); r.autoClear = c; r.setScissorTest(false); u.t.value = le.sum.texture
}
function size() { const w = innerWidth, h = innerHeight; r.setPixelRatio(Math.min(devicePixelRatio, w < 760 ? 1.5 : 1.5) * (now?.q ?? 1)); r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); const s = r.getDrawingBufferSize(new THREE.Vector2()); plainRT.setSize(s.x, s.y); dirty = true; wipe() }
function wipe() { $('#wipe').style.left = split * 100 + '%'; $('#wipe').setAttribute('aria-valuenow', Math.round(split * 100)); needs = true }
let needs = true, still = false
const ic = () => $('#ic').setAttribute('d', playing ? 'M7 5h4v14H7zM13 5h4v14h-4z' : 'M7 5v14l12-7z')
function tick(ms) {
  const dt = Math.min(0.1, (ms - last) / 1000); last = ms
  if (playing) { t += dt; if (t >= now.end - 0.02) { t = now.end - 0.02; playing = false; ic() } $('#t').value = t / now.end; dirty = true }
  const { le } = now, start = dirty; if (dt > 0.024) per = Math.max(2, per - 1); else if (dt < 0.0185 && per < 12) per += 0.1
  if (dirty) { le.reset(); dirty = false; needs = true }
  if (!still && (le.count < MAX || needs)) { const s = place(); for (let i = 0; i < Math.floor(per) && le.count < MAX; i++) le.expose(cam, s); le.develop(); plain(); needs = false; $('#count output').value = le.count }
  requestAnimationFrame(tick)
}
/* hands */
const pts = new Map(); let pinch = 0
$('#v').onpointerdown = (e) => { pts.set(e.pointerId, [e.clientX, e.clientY]); $('#v').setPointerCapture(e.pointerId) }
$('#v').onpointermove = (e) => { const p = pts.get(e.pointerId); if (!p) return; if (pts.size === 1) { yaw -= (e.clientX - p[0]) * 0.005; pitch -= (e.clientY - p[1]) * 0.005; yaw = Math.max(-1.1, Math.min(1.1, yaw)); pitch = Math.max(-0.9, Math.min(0.9, pitch)); dirty = true } p[0] = e.clientX; p[1] = e.clientY
  if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) { zoom = Math.max(0.5, Math.min(2, zoom * pinch / d)); dirty = true } pinch = d } }
$('#v').onpointerup = $('#v').onpointercancel = (e) => { pts.delete(e.pointerId); pinch = 0 }
$('#v').addEventListener('wheel', (e) => { e.preventDefault(); zoom = Math.max(0.5, Math.min(2, zoom * Math.exp(e.deltaY * 0.0012))); dirty = true }, { passive: false })
const W = $('#wipe'); let held = false; W.onpointerdown = (e) => { held = true; W.setPointerCapture(e.pointerId) }; W.onpointermove = (e) => { if (held) { split = Math.max(0, Math.min(1, e.clientX / innerWidth)); wipe() } }; W.onpointerup = W.onpointercancel = () => { held = false }
W.onkeydown = (e) => { const d = { ArrowLeft: -0.03, ArrowRight: 0.03 }[e.key]; if (d) { split = Math.max(0, Math.min(1, split + d)); wipe(); e.preventDefault() } }
$('#t').oninput = () => { t = $('#t').value * now.end * 0.9995; playing = false; ic(); dirty = true }
$('#play').onclick = () => { if (!playing && t > now.end - 0.1) t = 0; playing = !playing; ic() }
const names = Object.keys(SCENES); if (names.length > 1) for (const n of names) { const b = document.createElement('button'); b.type = 'button'; b.dataset.n = n; b.textContent = JA ? NAMES[n] : SCENES[n].label; b.onclick = () => { load(n); $('#t').value = t / now.end }; $('#scenes').append(b) }
addEventListener('resize', size); load(Q.get('scene') && SCENES[Q.get('scene')] ? Q.get('scene') : names[0]); $('#t').value = t / now.end; requestAnimationFrame((m) => { last = m; tick(m) })
window.ready = 1; window.demo = { get count() { return now.le.count }, get per() { return per }, set(o) { if ('t' in o) t = o.t; if ('split' in o) split = o.split; if ('yaw' in o) yaw = o.yaw; dirty = true; wipe() }, load,
  film(at, sp) { playing = false; still = true; split = sp; wipe(); now.le.frame(cam, (x) => { t = x; return place() }, at, { shutter: 0.02, samples: 64 }); t = at; plain(); dirty = needs = false } }
