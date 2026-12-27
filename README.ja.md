# long-exposure

**three.js の画面を、写真のような絵にする部品です。同じ場面を少しずつ条件を変えて何度も描き、平均します。**

![腕時計の機械。線の左がふつうの three.js、右が long-exposure](media/watch.webp)

[**デモをさわる**](https://nishida-s-08.github.io/long-exposure/?lang=ja)（白い線を動かす・時計を回す・手を止める） · [English](README.md)

カメラは、シャッターが開いている間の光を集めて1枚にします。同じことを、ふつうの WebGL の描画でやっています。1回描くごとに、次の4つを少しずつ動かします。

| 動かすもの | 絵に出るもの |
| --- | --- |
| 太陽（円盤の中で） | 物の近くはくっきり、離れるほどやわらかい影 |
| 空のどこか1か所からの光 | すき間や接している所の暗がり（金属の映り込みにも効きます） |
| レンズの中でのカメラの位置 | 輪郭がにじまない、本物のぼけ |
| 画素の位置 | なめらかな輪郭 |

動画のときは時刻も動かすので、動きのぶれも付きます。

本体は1ファイル、約100行です。画像の用意も、事前の計算もいりません。1回ごとの描画は `renderer.render()` そのままなので、今の素材・骨の入ったモデル・自作のシェーダーも使えます。

## 使い方

```sh
npm install three github:nishida-s-08/long-exposure
```

[`src/long-exposure.js`](src/long-exposure.js) を自分のプロジェクトへ写すだけでも動きます。

```js
import { LongExposure } from 'long-exposure'

const photo = new LongExposure(renderer, scene, { center: [0, 1, 0], radius: 5 })

renderer.setAnimationLoop(() => {
  controls.update()
  photo.live(camera, { focus: 8, aperture: 0.06 })   // renderer.render(scene, camera) の代わり
})
```

カメラが動くと最初からやり直し、止まると仕上がっていきます。物が動いたときは `changed: true` を渡してください。

- `center` と `radius` は影を計算する範囲です。見せたい物にぴったり合わせます
- 物の `castShadow` と `receiveShadow` を有効にします。金属があるなら `scene.environment` も入れます
- 太陽と空の光はこの部品が用意するので、自分の平行光や環境光は外します

そのまま開ける例は [`examples/orbit.html`](examples/orbit.html) です。

動画は `photo.frame(camera, pose, t, { shutter: 1 / 50, samples: 64 })` で1コマずつ描きます。`pose(t)` で時刻 t の位置に物を置いてください。同じ t なら、いつも同じ絵になります。

細かい設定は [英語の説明](README.md#options) にあります。

## できないこと

- 光の跳ね返りは計算しません。色の写り込みや、物どうしの映り込みが必要なら [three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer) が向いています
- 動き続ける画面には向きません。商品の表示、サムネイル、静止画、1コマずつ書き出す動画のための物です
- EffectComposer とはつなげられません。WebGLRenderer 専用です

この部品を使って、1文の質問から断面の3D解説動画を作るスキル [cutaway-video](https://github.com/nishida-s-08/cutaway-video) も公開しています。

MIT ライセンスです。

公開しているページでは、訪問数を [GoatCounter](https://www.goatcounter.com/) で数えています。送るのはページの場所と題名、どのサイトから来たか、画面の幅だけで、Cookie は使いません。ご自分で置いたページは数えません。
