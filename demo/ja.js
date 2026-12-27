// Japanese labels: shown for ?lang=ja, or when the browser is set to Japanese (?lang=en turns them off)
const q = new URLSearchParams(location.search).get('lang')
export const JA = (q || navigator.language || 'en').startsWith('ja')
export const NAMES = { watch: '腕時計', moka: 'モカポット', box: 'オルゴール', lock: '南京錠' }
if (JA) {
  const $ = (s) => document.querySelector(s), text = (s, t) => { $(s).textContent = t }, label = (s, t) => $(s).setAttribute('aria-label', t)
  document.documentElement.lang = 'ja'
  document.title = 'long-exposure：three.js の絵を写真のように仕上げる'
  text('header p', '光とレンズを少しずつ動かしながら、同じ場面を何度も描いて平均しています。手を止めると仕上がります。')
  const a = document.querySelectorAll('.go a')
  a[0].textContent = 'つくりかたとコード'; a[0].href = 'https://github.com/nishida-s-08/long-exposure/blob/main/README.ja.md'; a[1].textContent = 'ほかの作品'; a[1].href += 'ja/'
  text('#wipe .l', 'ふつうの three.js'); text('#count span', '回分の平均')
  text('#sorry', 'このページには WebGL 2 と浮動小数のテクスチャが必要です。ほかのブラウザで開いてみてください。')
  label('#v', 'その場で描いている3Dの場面。ドラッグで見回せます'); label('#wipe', 'ふつうの three.js と見比べる'); label('#scenes', '場面'); label('#play', '再生'); label('#t', '時刻')
}
