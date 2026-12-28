// Resmi telefonda yapay zekâyla netleştirir (Real-ESRGAN general-x4v3, TensorFlow.js). Resim telefondan çıkmaz.
// Model: 3x3 evrişim + PReLU, 32 ara kat, sonda 4 kat büyütme; girdinin kendisi sonuca eklenir.
let keskinAg = null;
const betikYukle = u => new Promise((ok, h) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => { s.remove(); h(new Error('indirilemedi')); }; document.head.append(s); });
async function keskinHazirla() {
  if (keskinAg) return keskinAg;
  const [, y] = await Promise.all([window.tf || betikYukle('keskin/tf.min.js'), fetch('keskin/model.bin').then(y => { if (!y.ok) throw new Error('indirilemedi'); return y.arrayBuffer(); })]);
  if (!await tf.setBackend('webgl')) throw new Error('desteksiz'); await tf.ready();
  const H = new Uint16Array(y), F = new Float32Array(H.length);
  for (let i = 0; i < H.length; i++) { const h = H[i], e = h >> 10 & 31, m = h & 1023; F[i] = (h >> 15 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + m / 1024) : m * 2 ** -24); }
  let n = 0; const al = bicim => { const s = bicim.reduce((a, b) => a * b), t = tf.tensor(F.subarray(n, n + s), bicim); n += s; return t; }, kat = [];
  for (let i = 0; i < 34; i++) kat.push({ w: al([3, 3, i ? 64 : 3, i < 33 ? 64 : 48]), b: al([i < 33 ? 64 : 48]), a: i < 33 ? al([64]) : null });
  return keskinAg = kat;
}
// c: tuval; dönüş: en uzun kenarı en çok `hedef` olan tuval. ilerle(0..1) her karede çağrılır, false dönerse durur.
async function keskinlestir(c, ilerle, hedef = 2600) {
  const kat = await keskinHazirla(), o = Math.min(1, 1300 / Math.max(c.width, c.height)), g = tuval(Math.round(c.width * o), Math.round(c.height * o)), gx = g.getContext('2d', { willReadFrequently: true });
  gx.imageSmoothingQuality = 'high'; gx.drawImage(c, 0, 0, g.width, g.height);
  const K = Math.min(4, hedef / Math.max(g.width, g.height)), son = tuval(Math.round(g.width * K), Math.round(g.height * K)), sx = son.getContext('2d', { willReadFrequently: true }); sx.imageSmoothingQuality = 'high';
  const P = 160, D = 16, B = P + 2 * D, giris = tuval(B, B), ix = giris.getContext('2d', { willReadFrequently: true }), cikis = tuval(B * 4, B * 4), cx = cikis.getContext('2d');
  const en = Math.ceil(g.width / P), boy = Math.ceil(g.height / P), W = g.width, H = g.height, kn = (v, m) => v < 0 ? Math.min(-v, m - 1) : v >= m ? Math.max(0, 2 * m - 2 - v) : v, S = gx.getImageData(0, 0, W, H).data;
  for (let j = 0; j < boy; j++) for (let i = 0; i < en; i++) {
    const im = ix.createImageData(B, B);     // kenarda ayna: karelerin birleşim yeri belli olmaz
    for (let y = 0, q = 0; y < B; y++) for (let x = 0; x < B; x++, q += 4) { const p = (kn(j * P - D + y, H) * W + kn(i * P - D + x, W)) * 4; im.data[q] = S[p]; im.data[q + 1] = S[p + 1]; im.data[q + 2] = S[p + 2]; im.data[q + 3] = 255; }
    const t = tf.tidy(() => {
      const gir = tf.browser.fromPixels(im).toFloat().div(255).expandDims(0); let x = gir;
      for (const k of kat) { x = tf.conv2d(x, k.w, 1, 'same').add(k.b); if (k.a) x = tf.prelu(x, k.a); }
      return tf.depthToSpace(x, 4).add(tf.image.resizeNearestNeighbor(gir, [B * 4, B * 4])).clipByValue(0, 1).mul(255).round().squeeze([0]);
    });
    const v = await t.data(); t.dispose();
    const oi = cx.createImageData(B * 4, B * 4); for (let a = 0, b = 0; a < v.length; a += 3, b += 4) { oi.data[b] = v[a]; oi.data[b + 1] = v[a + 1]; oi.data[b + 2] = v[a + 2]; oi.data[b + 3] = 255; }
    cx.putImageData(oi, 0, 0);
    const pw = Math.min(P, W - i * P), ph = Math.min(P, H - j * P), x0 = Math.round(i * P * K), y0 = Math.round(j * P * K), x1 = Math.round((i * P + pw) * K), y1 = Math.round((j * P + ph) * K);
    sx.drawImage(cikis, (x0 / K - i * P + D) * 4, (y0 / K - j * P + D) * 4, (x1 - x0) / K * 4, (y1 - y0) / K * 4, x0, y0, x1 - x0, y1 - y0);
    if (ilerle((j * en + i + 1) / (en * boy)) === false) return null;
    await new Promise(r => setTimeout(r));
  }
  for (let n = 0; n < 3; n++) aslinaBagla(son, S, W, H);
  return son;
}
// Sonuç küçültülünce asıl resmi vermeli: aradaki fark geri eklenir. Yapay zekânın sildiği ya da uydurduğu çizgi (en çok hat yazısında) böylece düzelir.
function aslinaBagla(son, S, W, H) {
  let k = son; while (k.width > W * 2) { const y = tuval(Math.ceil(k.width / 2), Math.ceil(k.height / 2)), x = y.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(k, 0, 0, y.width, y.height); k = y; }
  const t = tuval(W, H), tx = t.getContext('2d', { willReadFrequently: true }); tx.imageSmoothingQuality = 'high'; tx.drawImage(k, 0, 0, W, H);
  const A = tx.getImageData(0, 0, W, H).data, F = new Float32Array(W * H * 3); for (let i = 0, q = 0; i < A.length; i += 4) {
    const a = S[i] - A[i], b = S[i + 1] - A[i + 1], c = S[i + 2] - A[i + 2], m = Math.max(Math.abs(a), Math.abs(b), Math.abs(c)), g = m > 9 ? (m - 9) / m : 0;   // ufak fark kumdur, geri konmaz
    F[q++] = a * g; F[q++] = b * g; F[q++] = c * g;
  }
  const sx = son.getContext('2d'), G = son.width, Y = son.height, im = sx.getImageData(0, 0, G, Y), O = im.data;
  for (let y = 0, q = 0; y < Y; y++) {
    const v = Math.max(0, Math.min(H - 1.001, (y + .5) * H / Y - .5)), b = v | 0, fy = v - b;
    for (let x = 0; x < G; x++, q += 4) {
      const u = Math.max(0, Math.min(W - 1.001, (x + .5) * W / G - .5)), a = u | 0, fx = u - a, n = (b * W + a) * 3, m = n + W * 3;
      for (let r = 0; r < 3; r++) O[q + r] += .9 * ((F[n + r] * (1 - fx) + F[n + 3 + r] * fx) * (1 - fy) + (F[m + r] * (1 - fx) + F[m + 3 + r] * fx) * fy);
    }
  }
  sx.putImageData(im, 0, 0);
}

/* ---------- Tablo ekranındaki düğme ---------- */
let keskinIs = null;                        // süren iş: { t, yuzde, dur }
function keskinCiz() {
  const t = acik, b = $('keskin'), n = $('keskinNot'), is = keskinIs; if (!t) return;
  b.hidden = n.hidden = !!t.hazir;
  b.textContent = is?.t === t ? (is.yuzde ? `Durdur (%${is.yuzde})` : 'Hazırlanıyor, durdur') : t.asil ? 'Eski haline dön' : 'Resmi netleştir';
  n.textContent = is?.t === t ? 'Bu ekranda kal, resim telefonunda işleniyor.' : t.asil ? 'Netleştirildi. Yazıları kontrol et, bozulan harf varsa eski haline dön.' : t.ham < 600 ? 'Bu resim çok küçük, netleştirme az işe yarar. Tabloyu ekranı dolduracak kadar büyütüp yeniden ekran görüntüsü alman daha iyi olur.' : 'Yapay zekâ telefonunda çalışır, biraz sürebilir. İnce desen ve küçük yazıyı tahminle tamamlar. İlk seferde 4 MB indirir.';
}
$('keskin').onclick = async () => {
  const t = acik;
  if (keskinIs) { keskinIs.dur = true; if (keskinIs.t !== t) bildir('Önceki resim durduruluyor, birazdan yeniden dokun.'); return; }
  if (t.asil) { t.resim = t.asil; t.asil = null; await tabloKaydet(t); keskinCiz(); return detayCiz(); }
  const is = keskinIs = { t, yuzde: 0, dur: false }; keskinCiz(); let kilit;
  try {
    kilit = await navigator.wakeLock?.request('screen').catch(() => null);
    const i = await resimYukle(t.resim), o = Math.min(1, (t.ham || i.naturalWidth) / i.naturalWidth), c = tuval(Math.round(i.naturalWidth * o), Math.round(i.naturalHeight * o)), x = c.getContext('2d');
    x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height);
    const eski = t.resim, r = await keskinlestir(c, p => { is.yuzde = Math.round(p * 100); if (acik === t) keskinCiz(); return !is.dur && !$('detay').hidden && acik === t && t.resim === eski; });
    if (r) { t.asil = eski; t.resim = r.toDataURL('image/jpeg', .94); await tabloKaydet(t); bildir('Resim netleştirildi.'); }
  } catch (h) { bildir(h.message === 'indirilemedi' ? 'Netleştirme indirilemedi. İnterneti kontrol edip yeniden dene.' : 'Bu telefon resmi netleştiremedi. Resim olduğu gibi kaldı.'); }
  finally { kilit?.release?.(); keskinIs = null; if (acik && !$('detay').hidden) { keskinCiz(); detayCiz(); } }
};
