# long-exposure

**Make a three.js scene look photographed, by drawing it many times and keeping the average.**

![A watch movement. The line sweeps across it: plain three.js on the left, long-exposure on the right](media/watch.webp)

[**Try the live demo**](https://nishida-s-08.github.io/long-exposure/) (drag the white line, turn the watch, then hold still) · [日本語](README.ja.md)

A camera gathers light while its shutter is open. This does the same with ordinary WebGL draws. For each exposure it moves four things a little:

| What moves | What you get |
| --- | --- |
| the sun, across its own disc | shadows that are sharp at the contact and soft further away |
| one light somewhere in the sky | dark corners and contact shade, on metal reflections too |
| the camera, across the lens | real depth of field, with no smeared edges |
| the pixel grid | antialiasing |

For video, time moves too, and you get motion blur.

One file, about 100 lines. No path tracer, no BVH, no baking, no textures to download. Your materials, skinned meshes, instancing and custom shaders keep working, because each exposure is a normal `renderer.render()`.

## Use it

```sh
npm install three github:nishida-s-08/long-exposure
```

Or copy [`src/long-exposure.js`](src/long-exposure.js) into your project.

```js
import { LongExposure } from 'long-exposure'

const photo = new LongExposure(renderer, scene, { center: [0, 1, 0], radius: 5 })

renderer.setAnimationLoop(() => {
  controls.update()
  photo.live(camera, { focus: 8, aperture: 0.06 })   // instead of renderer.render(scene, camera)
})
```

It starts again when the camera moves and settles when it stops. If something in the scene moved, pass `changed: true`.

- `center` and `radius` say where the shadows are. Fit them tightly around your subject.
- Turn on `castShadow` and `receiveShadow` for your meshes, and set a `scene.environment` if you have metal.
- Remove your own sun, ambient and hemisphere lights. It brings a sun and a sky.

A complete page is in [`examples/orbit.html`](examples/orbit.html).

### Video frames

```js
const pose = (t) => { wheel.rotation.z = t; return { focus: 8, aperture: 0.06 } }   // put everything where it is at time t
photo.frame(camera, pose, 1.25, { shutter: 1 / 50, samples: 64 })
```

`frame()` depends on nothing but `t`, so the same call always gives the same picture. Save the canvas, go to the next frame.

## Options

```js
new LongExposure(renderer, scene, {
  center: [0, 0, 0], radius: 10, shadowSize: 2048,
  sun: { from: [-6, 12, 12], color: '#ffe9cf', power: 3, size: 0.09 },   // size: larger is softer
  sky: { top: '#cfe0f2', side: '#f1e6d6', ground: '#8f7a62', power: 2.6, low: -0.35 },   // low: how far below the horizon light still comes from
  exposure: 1, contrast: 1.28, saturation: 1.1, bloom: 0.05, vignette: 0.3, grain: 0.012,
  environmentDiffuse: 0.12,   // how much unshadowed diffuse light the environment map keeps
  reflectionShadow: 1,        // how strongly blocked sky dims reflections
})
```

| Method | |
| --- | --- |
| `live(camera, { focus, aperture, changed, perFrame, max })` | one call per animation frame, returns the number of exposures so far |
| `frame(camera, pose, t, { shutter, samples })` | one finished video frame |
| `reset()`, `expose(camera, shot, i)`, `develop(target)` | the parts, if you want your own loop |
| `aim([x, y, z])` | move the sun |

`src/surfaces.js` is optional. It has what the demo scenes use: slightly uneven steel, brass, enamel and wood without image files, soft boxes for metal to reflect, and bevelled boxes and rods.

## What it costs

On an Apple M1 Pro laptop, one exposure of the watch at 1280x800 takes about 1.5 ms, so the demo adds up to 12 per frame and reaches 256 in a little over a second. You draw the scene that many times, plus two shadow maps each, so draw calls matter more than pixels.

## What it does not do

- Light does not bounce. There is no colour bleeding, and objects do not mirror each other. For that, use [three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer).
- It is for things that can hold still for a moment: product views, configurators, thumbnails, stills, and video rendered frame by frame. While the camera moves you see the first few exposures.
- It has one sun. Your own point and spot lights still work, with their usual shadows.
- It owns the final image, so it does not chain with EffectComposer. `develop(target)` can write to a render target.
- It edits two of three.js's shader chunks when created, so create it before your first render. WebGLRenderer only. Checked with three.js 0.172, 0.180 and 0.187.

If you only need soft shadows on the ground, drei's `AccumulativeShadows` is lighter.

## Build the demo

```sh
npm install && npm run build   # writes docs/
```

The four demo scenes are plain code, with no model files. The moka pot and the music box were written by Claude Code from one question each, with the [cutaway-video](https://github.com/nishida-s-08/cutaway-video) skill, which draws its videos with this file.

MIT licence.

The hosted page counts visits with [GoatCounter](https://www.goatcounter.com/): page path, title, referring site and screen width, without cookies. Copies you host yourself are not counted.
