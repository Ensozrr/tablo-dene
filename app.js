const $ = id => document.getElementById(id);
// Çerçeve kesitleri: [dıştan içe oran, yükseklik oranı]
const MODEL = {
  yok:     { ad: 'Çerçevesiz' },
  duz:     { ad: 'Düz', k: 3, kesit: [[0, 0], [0, .95], [.03, .99], [.07, 1], [.88, 1], [.95, .97], [1, .9], [1, .44]] },
  ince:    { ad: 'İnce', k: 1, kesit: [[0, 0], [0, .92], [.12, 1], [.88, 1], [1, .92], [1, .44]] },
  yuvarlak:{ ad: 'Yuvarlak', k: 4, kesit: [[0, 0], [0, .5], [.04, .66], [.12, .81], [.24, .93], [.38, .99], [.5, 1], [.62, .97], [.75, .88], [.87, .74], [1, .56], [1, .44]] },
  egimli:  { ad: 'İçe eğimli', k: 5, kesit: [[0, 0], [0, .96], [.03, 1], [.14, 1], [.18, .95], [.88, .62], [.9, .67], [.97, .67], [1, .6], [1, .44]] },
  basamak: { ad: 'Basamaklı', k: 5, kesit: [[0, 0], [0, .72], [.02, .75], [.2, .75], [.22, .87], [.24, .88], [.42, .88], [.44, .98], [.46, 1], [.72, 1], [.75, .97], [.75, .78], [.96, .76], [1, .7], [1, .44]] },
  klasik:  { ad: 'Klasik', k: 7, kesit: [[0, 0], [0, .62], [.03, .7], [.07, .74], [.12, .74], [.14, .81], [.19, .91], [.26, .98], [.33, 1], [.4, .98], [.46, .91], [.51, .82], [.57, .75], [.65, .71], [.73, .71], [.75, .77], [.79, .81], [.83, .81], [.87, .77], [.88, .69], [.95, .66], [1, .6], [1, .44]] },
  yuzen:   { ad: 'Boşluklu', k: 2.5, yuzen: true, kesit: [[0, 0], [0, .98], [.03, 1], [.42, 1], [.45, .98], [.45, .08], [1, .08]] },
  paspartu:{ ad: 'Paspartulu', k: 2, pas: 5, kesit: [[0, 0], [0, .95], [.05, 1], [.9, 1], [1, .92], [1, .44]] },
};
const RENK = {
  siyah: { ad: 'Siyah', css: '#29292a', renk: [.018, .018, .02], metal: 0, puruz: .38 },
  beyaz: { ad: 'Beyaz', css: '#edebe6', renk: [.86, .85, .82], metal: 0, puruz: .45 },
  mese:  { ad: 'Meşe', css: '#c69c6a', ahsap: [198, 156, 106], renk: [.56, .33, .14], metal: 0, puruz: .55 },
  ceviz: { ad: 'Ceviz', css: '#7a5133', ahsap: [122, 81, 51], renk: [.2, .08, .03], metal: 0, puruz: .5 },
  altin: { ad: 'Altın', css: '#c39a4b', renk: [.8, .53, .17], metal: .9, puruz: .33 },
  gumus: { ad: 'Gümüş', css: '#b4b6b8', renk: [.68, .69, .7], metal: .9, puruz: .32 },
};
const eskiCerceve = t => { const y = { siyah: 'siyah', beyaz: 'beyaz', ahsap: 'ceviz', altin: 'altin' }[t.cerceve]; if (y) { t.renk = y; t.cerceve = y === 'altin' ? 'klasik' : 'duz'; } t.renk ||= 'siyah'; if (!t.ince) { t.ince = 1; if (t.derinlik === 3 || t.derinlik === 3.5) t.derinlik = 2; } return t; };   // ince: eski kalın ön ayar bir kez inceltilir
let tablolar = [], acik = null, D = null;   // D: duvar durumu, asili konumları duvarda cm
let secili = 0;

/* ---------- Kayıt (telefonda, IndexedDB) ---------- */
const db = new Promise((ok, hata) => {
  const r = indexedDB.open('tablo-dene', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('tablo', { keyPath: 'id' }); r.result.createObjectStore('ayar'); };
  r.onsuccess = () => ok(r.result); r.onerror = () => hata(r.error);
});
const islem = async (depo, mod, is) => { const d = await db; return new Promise((ok, h) => { const t = d.transaction(depo, mod), r = is(t.objectStore(depo)); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => h(t.error); }); };
const yaz = p => p.catch(() => bildir('Kaydedilemedi. Telefonda yer kalmamış olabilir.'));
const tabloKaydet = t => {
  if (!t.hazir) return yaz(islem('tablo', 'readwrite', s => s.put(t)));
  const { resim, ...ayar } = t;           // hazır tablonun yalnızca ayarları saklanır
  return yaz(islem('tablo', 'readwrite', s => s.put(ayar)));
};
let duvarSayac; const duvarKaydet = () => { clearTimeout(duvarSayac); duvarSayac = setTimeout(() => yaz(islem('ayar', 'readwrite', s => s.put(D, 'duvar2'))), 300); };

/* ---------- Yardımcılar ---------- */
let bildirSayac;
function bildir(m) { $('bildirim').textContent = m; $('bildirim').hidden = false; clearTimeout(bildirSayac); bildirSayac = setTimeout(() => $('bildirim').hidden = true, 4500); }
const sayi = v => { const n = parseFloat(String(v).replace(',', '.')); return n > 0 && n <= 1000 ? n : null; };
const yazi = n => String(Math.round(n * 10) / 10).replace('.', ',');
const resimYukle = src => new Promise((ok, h) => { const i = new Image(); i.onload = () => ok(i); i.onerror = h; i.src = src; });
const veriUrl = blob => new Promise((ok, h) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = h; r.readAsDataURL(blob); });
async function kucult(dosya, enCok) {      // dönüş bilgisi düzeltilmiş, küçültülmüş tuval
  const url = URL.createObjectURL(dosya);
  try {
    const i = await resimYukle(url), o = Math.min(1, enCok / Math.max(i.naturalWidth, i.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * o); c.height = Math.round(i.naturalHeight * o);
    const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height);
    return c;
  } finally { URL.revokeObjectURL(url); }
}
const pas = t => MODEL[t.cerceve].pas || 0;
const kenar = t => t.cerceve === 'yok' ? 0 : t.kalinlik + pas(t);
const camVar = t => t.cerceve !== 'yok' && !MODEL[t.cerceve].yuzen, camli = t => camVar(t) && t.cam !== false;
const derin = t => t.derinlik || 2;

/* ---------- Malzeme dokuları ---------- */
const tuval = (g, y) => { const c = document.createElement('canvas'); c.width = g; c.height = y; return c; };
const bir = is => { let v; return () => v ??= is(); };
// Çerçeve dokuları (doku/): 30 x 15 cm'lik gerçekçi yüzey ve kabartması; yüklenemezse kodla çizilen yedek kullanılır
const DOKU = {};
async function dokulariYukle() {
  await Promise.all(Object.keys(RENK).map(async ad => {
    try {
      const y = await fetch(`doku/${ad}.jpg`); if (!y.ok) return;
      const url = await veriUrl(await y.blob()), im = await resimYukle(url), kat = [];
      for (let g = 1024; g >= 32; g /= 2) { const c = tuval(g, g / 2), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(kat.at(-1) || im, 0, 0, g, g / 2); if (ad === 'beyaz' && !kat.length) { x.globalCompositeOperation = 'color-dodge'; x.fillStyle = '#1e1e1e'; x.fillRect(0, 0, g, g / 2); } kat.push(c); }   // beyaz doku AR için koyudur, ekranda açılır
      const o = kat[2], d = tuval(o.height, o.width), x = d.getContext('2d'); x.translate(o.height, 0); x.rotate(Math.PI / 2); x.drawImage(o, 0, 0);
      DOKU[ad] = { url, kat, yatik: o.toDataURL('image/jpeg', .88), dik: d.toDataURL('image/jpeg', .88) };
    } catch { }
  }));
  for (const ad of Object.keys(DOKU)) fetch(`doku/${ad}-kabartma.jpg`).then(async y => { if (y.ok) DOKU[ad].kabartma = await veriUrl(await y.blob()); }).catch(() => { });
}
const ahsaplar = {};
const ahsapDoku = renk => ahsaplar[renk] ??= ahsapYap(RENK[renk].ahsap);
function ahsapYap(taban) {                  // damarları yatay akan ahşap yüzey
  const N = 256, c = tuval(N, N), x = c.getContext('2d'), im = x.createImageData(N, N), T = 2 * Math.PI / N;
  for (let j = 0, q = 0; j < N; j++) for (let i = 0; i < N; i++, q += 4) {
    const y = j + 5 * Math.sin(i * T + 1) + 2.5 * Math.sin(2 * i * T + j * T * 3);
    const v = .5 * Math.sin(y * T * 9 + 2 * Math.sin(y * T * 2)) + .3 * Math.sin(y * T * 31 + 1) + .2 * Math.sin(y * T * 67) + (Math.random() - .5) * .25;
    for (let r = 0; r < 3; r++) im.data[q + r] = taban[r] * (1 + v * .19); im.data[q + 3] = 255;
  }
  x.putImageData(im, 0, 0); return { url: c.toDataURL('image/jpeg', .9), tuval: c };
}
const kumasDoku = bir(() => {               // kanvas dokumasının kabartması (normal harita)
  const N = 128, T = 2 * Math.PI / N * 8, c = tuval(N, N), x = c.getContext('2d'), im = x.createImageData(N, N);
  const yuk = (i, j) => Math.abs(Math.sin(i * T / 2)) * (.6 + .4 * Math.sin(j * T / 2 + (Math.floor(i / 8) % 2) * Math.PI)) + Math.abs(Math.sin(j * T / 2)) * .6;
  for (let j = 0, q = 0; j < N; j++) for (let i = 0; i < N; i++, q += 4) {
    const dx = (yuk(i - 1, j) - yuk(i + 1, j)) * .55, dy = (yuk(i, j + 1) - yuk(i, j - 1)) * .55, b = Math.hypot(dx, dy, 1);
    im.data[q] = (dx / b + 1) * 127.5; im.data[q + 1] = (dy / b + 1) * 127.5; im.data[q + 2] = (1 / b + 1) * 127.5; im.data[q + 3] = 255;
  }
  x.putImageData(im, 0, 0); return c.toDataURL('image/jpeg', .95);
});
function golgeDoku(g, y, pay, d) {          // tablonun duvara düşen gölgesi (cm): değdiği yerde koyu, uzakta yumuşak
  const o = 512 / Math.max(g + 2 * pay, y + 2 * pay), c = tuval(Math.round((g + 2 * pay) * o), Math.round((y + 2 * pay) * o)), x = c.getContext('2d'), U = 4000;
  for (const [alfa, yay, in_] of [[.85, 1.1, .25], [.55, 2 + d * .8, .5 + d * .5], [.42, 4 + d * 1.1, 1 + d * .9]]) {
    x.shadowColor = `rgba(0,0,0,${alfa})`; x.shadowBlur = yay * o * 1.6; x.shadowOffsetX = U; x.shadowOffsetY = in_ * o;
    x.fillRect(pay * o - U, pay * o, g * o, y * o);
  }
  return c.toDataURL('image/png');
}
function resimDoku(t, img, enCok = 2400) {                // çerçevenin resmin üstüne düşen iç gölgesi
  if (!img?.complete || !img.naturalWidth) return t.resim;
  const o = Math.min(1, enCok / Math.max(img.naturalWidth, img.naturalHeight)), sade = t.cerceve === 'yok' || MODEL[t.cerceve].yuzen;
  if (sade && o === 1) return t.resim;
  const c = tuval(Math.round(img.naturalWidth * o), Math.round(img.naturalHeight * o)), x = c.getContext('2d'), W = c.width, H = c.height, s = derin(t) * (pas(t) ? .12 : .75) * W / t.en;
  x.drawImage(img, 0, 0, W, H);
  if (sade) return c.toDataURL('image/jpeg', .93);
  for (const [x0, y0, x1, y1, a] of [[0, 0, 0, s, .36], [0, 0, s * .7, 0, .22], [W, 0, W - s * .7, 0, .18], [0, H, 0, H - s * .35, .2]]) {
    const g = x.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(.4, `rgba(0,0,0,${a * .35})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
  }
  return c.toDataURL('image/jpeg', .93);
}

/* ---------- Ekranda tablo ---------- */
const zemin = (t, U, dik) => DOKU[t.renk] ? `url(${DOKU[t.renk][dik ? 'dik' : 'yatik']}) 0 0/${dik ? `${15 * U}px ${30 * U}px` : `${30 * U}px ${15 * U}px`}` : RENK[t.renk].ahsap ? `url(${ahsapDoku(t.renk).url}) 0 0/160px` : RENK[t.renk].css;
// Çerçevenin önden görünüşü: her kesit yüzeyi, üstten sol taraftan gelen ışığa göre aydınlanır
function cerceveCiz(W, H, k, model, renk, olcek) {   // olcek: piksel / cm
  const kat = Math.min(2, 2200 / Math.max(W, H)), c = tuval(Math.round(W * kat), Math.round(H * kat)), x = c.getContext('2d'), R = RENK[renk], K = MODEL[model].kesit;
  x.scale(kat, kat);
  const isik = [-.36, .62, .7], sert = R.metal ? 1.5 : 1;
  for (const [o, a] of [[[0, 1], [1, 0]], [[0, -1], [-1, 0]], [[-1, 0], [0, 1]], [[1, 0], [0, -1]]]) {
    const nok = (i, s) => [W / 2 + (o[0] + a[0] * s) * (W / 2 - i), H / 2 - (o[1] + a[1] * s) * (H / 2 - i)];
    const yol = (i0, i1) => { x.beginPath(); [nok(i0, -1), nok(i0, 1), nok(i1, 1), nok(i1, -1)].forEach((p, n) => n ? x.lineTo(...p) : x.moveTo(...p)); x.closePath(); };
    x.save(); yol(0, k); x.clip(); x.fillStyle = R.css; x.fillRect(0, 0, W, H);
    const Q = DOKU[renk];
    if (Q) {                                // dokunun ekrandaki boyuna en yakın küçültülmüş kopyası: uzaktan kumlanmaz
      const e = 30 * olcek * kat, d = Q.kat.findLast(c => c.width >= e) || Q.kat[0], p = x.createPattern(d, 'repeat');
      p.setTransform(new DOMMatrix().translate(o[0] * 37 + o[1] * 11, o[1] * 23).rotate(o[0] ? 90 : 0).scale(30 * olcek / d.width)); x.fillStyle = p; x.fillRect(0, 0, W, H);
    } else if (R.ahsap) { const p = x.createPattern(ahsapDoku(renk).tuval, 'repeat'); p.setTransform(new DOMMatrix().rotate(o[0] ? 90 : 0).scale(.6)); x.fillStyle = p; x.fillRect(0, 0, W, H); }
    for (let q = 1; q < K.length; q++) {
      const di = K[q][0] - K[q - 1][0], dz = (K[q][1] - K[q - 1][1]) * .9; if (di < .001) continue;
      const b = Math.hypot(di, dz), s = ((o[0] * isik[0] + o[1] * isik[1]) * dz / b + isik[2] * di / b) / isik[2] - 1;
      const g = K[q][1] < .3 ? -.82 : Math.max(-.7, Math.min(.6, s * .62 * sert));
      yol(K[q - 1][0] * k - .3, K[q][0] * k); x.fillStyle = g < 0 ? `rgba(0,0,0,${-g})` : `rgba(255,255,255,${g})`; x.fill();
    }
    x.restore();
    x.beginPath(); x.moveTo(...nok(0, 1)); x.lineTo(...nok(k, 1)); x.strokeStyle = 'rgba(0,0,0,.28)'; x.lineWidth = Math.max(.4, k * .015); x.stroke();   // gönye birleşimi
  }
  return c;
}
function tabloEl(t, olcek) {                // önden görünüş; olcek: ekran pikseli / cm
  const e = document.createElement('div'), ic = document.createElement('div'), M = MODEL[t.cerceve], kc = M.kesit ? t.kalinlik * olcek : 0, p = pas(t) * olcek, k = kc + p, W = t.en * olcek + 2 * k, H = t.boy * olcek + 2 * k;
  e.className = 'tablo'; ic.className = 'ic';
  e.style.cssText = `width:${W}px;height:${H}px;background:${p ? '#f4f2ec' : '#dcdad4'}`;
  if (kc) { const c = cerceveCiz(W, H, kc, t.cerceve, t.renk, olcek); e.append(c); }
  const g = derin(t) * olcek * .6, golge = (inset, gg) => { const s = document.createElement('i'); s.style.cssText = `inset:${inset}px;--g:${gg}px`; return s; };
  ic.style.inset = k + 'px';
  const i = new Image(); i.src = t.resim; i.alt = t.ad; ic.append(i); e.append(ic);
  if (kc && !M.yuzen) e.append(golge(kc, g)); if (p) { const s = golge(k, g * .16); s.className = 'pasKenar'; e.append(s); }
  if (camli(t)) { const s = document.createElement('u'); s.className = 'cam'; s.style.inset = kc + 'px'; e.append(s); }
  return e;
}
function tablo3d(t, U) {                    // gerçek kalınlıklı tablo; merkezi (0,0), arkası duvarda
  const e = document.createElement('div'), k = kenar(t), W = (t.en + 2 * k) * U, H = (t.boy + 2 * k) * U, d = derin(t) * U;
  e.className = 'cisim';
  const yuz = (g, y, donus, stil) => { const x = document.createElement('div'); x.className = 'yuz'; x.style.cssText = `width:${g}px;height:${y}px;margin:${-y / 2}px 0 0 ${-g / 2}px;transform:${donus};${stil}`; e.append(x); return x; };
  yuz(W, H, 'none', `box-shadow:0 ${d * .15}px ${d * .5}px rgba(0,0,0,.45),0 ${d * .75}px ${d * 1.7}px rgba(0,0,0,.4);background:linear-gradient(rgba(0,0,0,.35),rgba(0,0,0,.35)),${kenar(t) ? zemin(t, U) : `url(${t.resim}) 0 0/100% 100%`}`);   // dolu arka: yüzlerin birleştiği yerden duvar sızmaz
  const yan = (g, y, donus, ters, yer, koyu) => yuz(g, y, `${donus} ${ters}`, `background:linear-gradient(rgba(0,0,0,var(--k,${koyu})),rgba(0,0,0,var(--k,${koyu}))),` + (kenar(t) ? zemin(t, U, g < y) : `url(${t.resim}) ${yer}/${W}px ${H}px`));
  yan(W, d, `translate3d(0,${-H / 2}px,${d / 2}px) rotateX(90deg)`, 'scaleY(-1)', 'left top', .05);
  yan(W, d, `translate3d(0,${H / 2}px,${d / 2}px) rotateX(-90deg)`, 'scaleY(-1)', 'left bottom', .5);
  yan(d, H, `translate3d(${-W / 2}px,0,${d / 2}px) rotateY(-90deg)`, 'scaleX(-1)', 'left top', .22);
  yan(d, H, `translate3d(${W / 2}px,0,${d / 2}px) rotateY(90deg)`, 'scaleX(-1)', 'right top', .32);
  const on = tabloEl(t, U); on.classList.add('yuz'); on.style.margin = `${-H / 2}px 0 0 ${-W / 2}px`; on.style.transform = `translateZ(${d}px)`; e.append(on);
  return e;
}
const sigdir = (t, g, y) => { const k = 2 * kenar(t); return Math.min(g / (t.en + k), y / (t.boy + k)); };
// Sürükleme: tasi(x, y) alan içi koordinat alır
let surukleniyor = false, kisma = false;    // kisma: iki parmak ekranda; bütün parmaklar kalkana dek sürükleme durur
function surukle(el, alan, basla, tasi, bitti) {
  el.addEventListener('pointerdown', e => {
    if (e.isPrimary === false) return;
    e.preventDefault(); el.setPointerCapture(e.pointerId); surukleniyor = true;
    const r = alan.getBoundingClientRect(), b = basla(e), dx = e.clientX - r.left - b.x, dy = e.clientY - r.top - b.y;
    const oynat = m => { if (m.pointerId === e.pointerId && !kisma) tasi(m.clientX - r.left - dx, m.clientY - r.top - dy); };
    const son = m => { if (m.pointerId !== e.pointerId) return; surukleniyor = false; el.removeEventListener('pointermove', oynat); el.removeEventListener('pointerup', son); el.removeEventListener('pointercancel', son); bitti && bitti(); };
    el.addEventListener('pointermove', oynat); el.addEventListener('pointerup', son); el.addEventListener('pointercancel', son);
  });
}
const sinirla = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- Ekranlar ---------- */
function git(ad) {
  $('bildirim').hidden = true;
  for (const s of document.querySelectorAll('.ekran')) s.hidden = s.id !== ad;
  if (ad === 'liste') listeCiz();
  if (ad === 'duvar') { olcuKapat(); $('secici').hidden = true; duvarCiz(); }
  if (ad === 'coklu') cokluCiz();
}
document.querySelectorAll('[data-git]').forEach(b => b.onclick = () => git(b.dataset.git));

function listeCiz() {
  $('bos').hidden = tablolar.length > 0;
  $('izgara').replaceChildren(...tablolar.map(t => {
    const b = document.createElement('button'), y = document.createElement('div'), a = document.createElement('b'), o = document.createElement('small');
    b.className = 'kart'; y.className = 'yer'; y.append(tabloEl(t, sigdir(t, 140, 155)));
    a.textContent = t.ad; o.textContent = `${yazi(t.en)} × ${yazi(t.boy)} cm`;
    b.append(y, a, o); b.onclick = () => detayAc(t); return b;
  }));
}

/* ---------- Tablo ekleme: köşe seçme ve düzeltme ---------- */
let K = null;
$('dosyaTablo').onchange = e => { const d = e.target.files[0]; e.target.value = ''; if (d) resimdenEkle(d); };
// Mağaza ekranındaki düz renkli kutu ve düğmeleri (beden, renk, "Sepete ekle") tablo sayma
function doluKutu(c, kutular) {
  if (kutular.length < 2) return kutular;
  const N = 24, t = tuval(N, N), x = t.getContext('2d', { willReadFrequently: true });
  const dolu = kutular.filter(r => {
    const k = dortKose(r), X = k.map(p => p[0] * c.width), Y = k.map(p => p[1] * c.height), x0 = Math.min(...X), y0 = Math.min(...Y), g = Math.max(...X) - x0, y = Math.max(...Y) - y0;
    x.drawImage(c, x0 + g * .08, y0 + y * .08, g * .84, y * .84, 0, 0, N, N);
    const P = x.getImageData(0, 0, N, N).data, say = new Map(); for (let i = 0; i < P.length; i += 4) { const a = (P[i] >> 4) * 256 + (P[i + 1] >> 4) * 16 + (P[i + 2] >> 4); say.set(a, (say.get(a) || 0) + 1); }
    return Math.max(...say.values()) < N * N * .85;
  });
  return dolu.length ? dolu : kutular;
}
async function resimdenEkle(blob, bilgi) {
  try {
    const c = await kucult(blob, 3200), kutular = doluKutu(c, cokluBul(c));
    if (kutular.length > 1) cokluAc(c, kutular); else await tekEkle(c, bilgi, kutular[0]);
  } catch { bildir('Bu resim açılamadı. Başka bir resim dene.'); }
}
function kirpAc(yeni) {
  K = yeni; ayikYaz();
  $('kirpImg').src = K.c.toDataURL('image/jpeg', .85); git('kirp'); kirpCiz(true);
}
$('kirpGeri').onclick = () => { if (K?.tablo) detayAc(K.tablo); else git(K?.oge === undefined ? 'liste' : 'coklu'); };
// Dört kenarı da düz çizgiyle desteklenen en büyük dikdörtgeni arar (duvardaki ya da odadaki tablo)
function dortgenBul(c) {
  const o = Math.min(1, 260 / Math.max(c.width, c.height)), W = Math.max(8, Math.round(c.width * o)), H = Math.max(8, Math.round(c.height * o)), k = tuval(W, H), x = k.getContext('2d');
  x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, W, H);
  const P = x.getImageData(0, 0, W, H).data, sicra = (u, v) => Math.abs(P[u] - P[v]) + Math.abs(P[u + 1] - P[v + 1]) + Math.abs(P[u + 2] - P[v + 2]) > 42;
  // toplam[çizgi][uzunluk]: çizgi boyunca birikimli kenar noktası sayısı
  const birik = (n, L, ad) => Array.from({ length: n }, (_, i) => { const t = new Uint16Array(L + 1); for (let s = 0; s < L; s++) { let v = 0; for (let q = Math.max(1, i - 1); q <= Math.min(n - 2, i + 1) && !v; q++) v = sicra(ad(q - 1, s) * 4, ad(q + 1, s) * 4) ? 1 : 0; t[s + 1] = t[s] + v; } return t; });
  const dik = birik(W, H, (i, s) => s * W + i), yat = birik(H, W, (i, s) => i * W + s);
  const sec = (d, L) => { const s = d.map((t, i) => [t[L], i]).sort((a, b) => b[0] - a[0]), al = []; for (const [v, i] of s) { if (v < L * .12 || al.length > 25) break; if (al.every(j => Math.abs(j - i) > 2)) al.push(i); } return al.sort((a, b) => a - b); };
  const X = sec(dik, H), Y = sec(yat, W); let en = null, puan = 0;
  for (const x0 of X) for (const x1 of X) if (x1 - x0 > W * .15) for (const y0 of Y) for (const y1 of Y) if (y1 - y0 > H * .15) {
    const g = x1 - x0, y = y1 - y0, m = Math.min((dik[x0][y1] - dik[x0][y0]) / y, (dik[x1][y1] - dik[x1][y0]) / y, (yat[y0][x1] - yat[y0][x0]) / g, (yat[y1][x1] - yat[y1][x0]) / g);
    if (m > .72 && g * y * m > puan) { puan = g * y * m; en = [x0, y0, x1, y1]; }
  }
  if (!en) return null;
  const [l, t, r, b] = [en[0] / W, en[1] / H, (en[2] + 1) / W, (en[3] + 1) / H];
  return [[l, t], [r, t], [r, b], [l, b]];
}
function otoKose(c) {                       // düz zeminli ürün resminde tablonun sınırını kendisi bulur
  const N = 200, o = Math.min(1, N / Math.max(c.width, c.height)), k = tuval(Math.max(8, Math.round(c.width * o)), Math.max(8, Math.round(c.height * o)));
  const x = k.getContext('2d'), W = k.width, H = k.height; x.drawImage(c, 0, 0, W, H);
  const p = x.getImageData(0, 0, W, H).data, al = (i, j) => { const q = (j * W + i) * 4; return [p[q], p[q + 1], p[q + 2]]; }, fark = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
  const ks = [al(1, 1), al(W - 2, 1), al(1, H - 2), al(W - 2, H - 2)], varsay = [[0, 0], [1, 0], [1, 1], [0, 1]];
  if (ks.some(q => fark(q, ks[0]) > 14)) return varsay;
  const sut = Array(W).fill(0), sat = Array(H).fill(0);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (fark(al(i, j), ks[0]) > 28) { sut[i]++; sat[j]++; }
  const sol = sut.findIndex(v => v > H * .12), sag = W - 1 - [...sut].reverse().findIndex(v => v > H * .12), ust = sat.findIndex(v => v > W * .12), alt = H - 1 - [...sat].reverse().findIndex(v => v > W * .12);
  if (sol < 0 || ust < 0 || sag - sol < W * .2 || alt - ust < H * .2) return varsay;
  const [a, b, s, t] = [sol / W, (sag + 1) / W, ust / H, (alt + 1) / H];
  return [[a, s], [b, s], [b, t], [a, t]];
}
function kirpCiz(kur) {
  const alan = $('kirpAlan'), W = alan.clientWidth, H = alan.clientHeight, o = Math.min(W / K.c.width, H / K.c.height);
  const g = K.c.width * o, y = K.c.height * o, sx = (W - g) / 2, sy = (H - y) / 2;
  Object.assign($('kirpImg').style, { left: sx + 'px', top: sy + 'px', width: g + 'px', height: y + 'px' });
  if (kur) {
    alan.querySelectorAll('.tutamac').forEach(t => t.remove());
    K.t = K.k.map((p, i) => {
      const t = document.createElement('div'); t.className = 'tutamac'; alan.append(t);
      surukle(t, alan, () => ({ x: K.sx + p[0] * K.g, y: K.sy + p[1] * K.y }), (x, yy) => { p[0] = sinirla((x - K.sx) / K.g, 0, 1); p[1] = sinirla((yy - K.sy) / K.y, 0, 1); kirpCiz(); });
      return t;
    });
  }
  Object.assign(K, { g, y, sx, sy });
  const n = K.k.map(p => [sx + p[0] * g, sy + p[1] * y]);
  n.forEach((p, i) => { K.t[i].style.left = p[0] + 'px'; K.t[i].style.top = p[1] + 'px'; });
  $('kirpSvg').firstElementChild.setAttribute('points', n.join(' '));
}
function kareden(p) {                       // birim kareyi dörtgene taşıyan izdüşüm (3x3, satır satır)
  const [a, b, d, e] = p, sx = a[0] - b[0] + d[0] - e[0], sy = a[1] - b[1] + d[1] - e[1], x1 = b[0] - d[0], x2 = e[0] - d[0], y1 = b[1] - d[1], y2 = e[1] - d[1];
  const pay = x1 * y2 - x2 * y1, G = (sx * y2 - x2 * sy) / pay, H = (x1 * sy - sx * y1) / pay;
  return [b[0] - a[0] + G * b[0], e[0] - a[0] + H * e[0], a[0], b[1] - a[1] + G * b[1], e[1] - a[1] + H * e[1], a[1], G, H, 1];
}
const disbukey = p => p.every((q, i) => { const r = p[(i + 1) % 4], s = p[(i + 2) % 4]; return (r[0] - q[0]) * (s[1] - r[1]) - (r[1] - q[1]) * (s[0] - r[0]) > 0; });
const kubik = f => [f * (-.5 + f * (1 - .5 * f)), 1 + f * f * (1.5 * f - 2.5), f * (.5 + f * (2 - 1.5 * f)), f * f * (.5 * f - .5)];
// Küçük kesilen resmi büyütüp kenarlarını toplar. Yeni ayrıntı uydurmaz; hale olmasın diye sonuç çevredeki tonların dışına çıkmaz.
function netlestir(c, hedef = 2400) {
  const o = Math.min(2.2, hedef / Math.max(c.width, c.height)); if (o < 1.15) return c;
  const W = Math.round(c.width * o), H = Math.round(c.height * o), t = tuval(W, H), x = t.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, W, H);
  const im = x.getImageData(0, 0, W, H), P = im.data, n = W * H, L = new Float32Array(n), Y = new Float32Array(n), B = new Float32Array(n), R = 2;
  for (let i = 0; i < n; i++) L[i] = .299 * P[i * 4] + .587 * P[i * 4 + 1] + .114 * P[i * 4 + 2];
  const K = [.4, .24, .06];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const q = j * W + i; let v = K[0] * L[q]; for (let k = 1; k <= R; k++) v += K[k] * (L[q - Math.min(k, i)] + L[q + Math.min(k, W - 1 - i)]); Y[q] = v; }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const q = j * W + i; let v = K[0] * Y[q]; for (let k = 1; k <= R; k++) v += K[k] * (Y[q - Math.min(k, j) * W] + Y[q + Math.min(k, H - 1 - j) * W]); B[q] = v; }
  for (let j = R; j < H - R; j++) for (let i = R; i < W - R; i++) {
    const q = j * W + i; let f = L[q] - B[q]; const m = Math.abs(f); if (m < .6) continue;            // düz alanın kumu büyütülmez
    let en = 255, ust = 0; for (let b = -R; b <= R; b += R) for (let a = -R; a <= R; a += R) { const v = L[q + b * W + a]; if (v < en) en = v; if (v > ust) ust = v; }
    f = Math.min(ust + 3, Math.max(en - 3, L[q] + f * 2.2 * Math.min(1, (m - .6) / 2))) - L[q];
    for (let r = 0; r < 3; r++) P[q * 4 + r] += f;
  }
  x.putImageData(im, 0, 0); return t;
}
function duzelt(c, p, enCok = 2000) {                     // dörtgeni dikdörtgene açar (perspektif düzeltme)
  const [a, b, d, e] = p, uz = (m, n) => Math.hypot(m[0] - n[0], m[1] - n[1]);
  let g = (uz(a, b) + uz(e, d)) / 2, y = (uz(a, e) + uz(b, d)) / 2;
  if (g < 20 || y < 20 || !disbukey(p)) return null;
  const o = Math.min(1, enCok / Math.max(g, y)); g = Math.round(g * o); y = Math.round(y * o);
  const ck = document.createElement('canvas');
  if (o === 1 && Math.max(Math.abs(a[1] - b[1]), Math.abs(d[1] - e[1]), Math.abs(a[0] - e[0]), Math.abs(b[0] - d[0])) < 1.5) {   // zaten düz: pikselleri olduğu gibi kes
    const X = Math.round((a[0] + e[0]) / 2), Y = Math.round((a[1] + b[1]) / 2); ck.width = Math.min(g, c.width - X); ck.height = Math.min(y, c.height - Y);
    ck.getContext('2d', { willReadFrequently: true }).drawImage(c, -X, -Y); return ck;
  }
  const [A, B, , C, E, , G, H] = kareden(p), keskin = o > .7;
  const W = c.width, HH = c.height, S = c.getContext('2d').getImageData(0, 0, W, HH).data;
  ck.width = g; ck.height = y;
  const cx = ck.getContext('2d'), im = cx.createImageData(g, y), O = im.data;
  for (let j = 0, q = 0; j < y; j++) for (let i = 0; i < g; i++, q += 4) {
    const u = (i + .5) / g, v = (j + .5) / y, w = G * u + H * v + 1;
    const X = sinirla((A * u + B * v + a[0]) / w - .5, 0, W - 1.001), Y = sinirla((C * u + E * v + a[1]) / w - .5, 0, HH - 1.001);
    const xi = X | 0, yi = Y | 0, fx = X - xi, fy = Y - yi, n = (yi * W + xi) * 4, m = n + W * 4;
    if (keskin && xi > 0 && yi > 0 && xi < W - 2 && yi < HH - 2) {   // kübik örnekleme: iki doğrusal kadar yumuşatmaz
      const kx = kubik(fx), ky = kubik(fy);
      for (let r = 0; r < 3; r++) { let t = 0; for (let k = 0; k < 4; k++) { const z = n + (k - 1) * W * 4 + r; t += ky[k] * (kx[0] * S[z - 4] + kx[1] * S[z] + kx[2] * S[z + 4] + kx[3] * S[z + 8]); } O[q + r] = t; }
    } else for (let r = 0; r < 3; r++) O[q + r] = (S[n + r] * (1 - fx) + S[n + 4 + r] * fx) * (1 - fy) + (S[m + r] * (1 - fx) + S[m + 4 + r] * fx) * fy;
    O[q + 3] = 255;
  }
  cx.putImageData(im, 0, 0);
  return ck;
}
// Tablo sınırının içinde, dört kenarda da aynı derinlikte uzanan çizgi varsa orası çerçevenin iç kenarıdır
function cerceveBul(c, p) {
  const r = duzelt(c, p, 360); if (!r) return 0;
  const W = r.width, H = r.height, P = r.getContext('2d').getImageData(0, 0, W, H).data, kisa = Math.min(W, H), son = Math.floor(kisa * .24), ilk = Math.max(5, Math.round(kisa * .02));
  const al = (kn, i, s) => { const [x, y] = kn === 0 ? [s, i] : kn === 1 ? [s, H - 1 - i] : kn === 2 ? [i, s] : [W - 1 - i, s]; return (y * W + x) * 4; };
  const guc = [0, 1, 2, 3].map(kn => {      // her derinlikte kenar boyunca renk sıçraması olan noktaların oranı
    const L = kn < 2 ? W : H, a = Math.round(L * .27), b = Math.round(L * .73);
    return Array.from({ length: son + 3 }, (_, i) => { if (i < 2) return 0; let n = 0; for (let s = a; s < b; s++) { const u = al(kn, i - 2, s), v = al(kn, i + 1, s); if (Math.abs(P[u] - P[v]) + Math.abs(P[u + 1] - P[v + 1]) + Math.abs(P[u + 2] - P[v + 2]) > 54) n++; } return n / (b - a); });
  });
  for (let i = son; i >= ilk; i--) {        // en içtekinden dışa doğru ara
    const y = guc.map(g => { let en = 0, yer = i; for (let j = Math.max(2, i - 3); j <= Math.min(son + 2, i + 3); j++) if (g[j] > en) { en = g[j]; yer = j; } return [en, yer]; });
    const s = y.map(v => v[0]).sort((p, q) => p - q);
    if (s[0] > .15 && s[0] <= .55 && s[1] > .72) { const z = y.find(v => v[0] === s[0]); z[0] = .6; z[1] = Math.round(y.filter(v => v !== z).reduce((t, v) => t + v[1], 0) / 3); }   // bir kenarda çerçeveyle aynı renkte desen olabilir
    if (y.every(v => v[0] > .55) && y.reduce((t, v) => t + v[0], 0) > 2.7) return { ust: (y[0][1] + 2) / H, alt: (y[1][1] + 2) / H, sol: (y[2][1] + 2) / W, sag: (y[3][1] + 2) / W };
  }
  return 0;
}
function icKose(c, px, b) {                  // çerçeve paylarını resimdeki köşelere çevirir
  const M = kareden(px), nok = (u, v) => { const w = M[6] * u + M[7] * v + 1; return [(M[0] * u + M[1] * v + M[2]) / w / c.width, (M[3] * u + M[4] * v + M[5]) / w / c.height]; };
  return [nok(b.sol, b.ust), nok(1 - b.sag, b.ust), nok(1 - b.sag, 1 - b.alt), nok(b.sol, 1 - b.alt)];
}
function ayikla(kendi) {
  const px = K.k.map(q => [q[0] * K.c.width, q[1] * K.c.height]), b = cerceveBul(K.c, px);
  if (b) {
    K.dis = K.k.map(q => [...q]);
    icKose(K.c, px, b).forEach((q, i) => { K.k[i][0] = q[0]; K.k[i][1] = q[1]; });
    K.ic = kendi && Math.max(b.ust, b.alt, b.sol, b.sag) < .03 ? 0 : 1;   // çok ince pay çerçeve değil, yalnızca sınır düzeltmesidir
  } else if (!kendi) bildir('Çerçeve sınırı bulunamadı. Yuvarlakları elle çerçevenin iç köşelerine koy.');
  ayikYaz();
}
function ayikYaz() { $('ayikla').textContent = K.ic ? 'Çerçeveyi geri koy' : 'Çerçeveyi ayıkla'; $('kirpNot').textContent = K.ic ? 'Fotoğraftaki çerçeve ayıklandı. Yuvarlaklar resmin köşelerinde değilse sürükle.' : 'Yuvarlakları tablonun köşelerine sürükle. Fotoğrafta çerçeve varsa "Çerçeveyi ayıkla"ya dokun.'; }
$('ayikla').onclick = () => { if (K.ic) { K.dis.forEach((q, i) => { K.k[i][0] = q[0]; K.k[i][1] = q[1]; }); K.ic = 0; ayikYaz(); } else ayikla(); kirpCiz(); };
$('kirpTamam').onclick = () => K.tablo ? tekDuzelt() : ogeKaydet();

/* ---------- Tablo ayrıntısı ---------- */
function cerceveSecenek() {
  const t = acik;
  $('cerceveler').replaceChildren(...Object.entries(MODEL).map(([k, m]) => {
    const b = document.createElement('button'), o = document.createElement('div'); o.className = 'kose';
    if (m.kesit) { const c = cerceveCiz(150, 150, 10 + m.k * 4, k, t.renk); c.style.width = c.style.height = '150px'; o.append(c); if (m.pas) o.classList.add('pasli'); } else o.classList.add('bos');
    b.append(o, m.ad); b.setAttribute('aria-pressed', k === t.cerceve);
    b.onclick = () => { if (t.cerceve !== k) { t.cerceve = k; if (m.k) t.kalinlik = m.k; $('kalin').value = t.kalinlik; } cerceveSecenek(); degisti(); };
    return b;
  }));
  $('renkler').replaceChildren(...Object.entries(RENK).map(([k, r]) => {
    const b = document.createElement('button'), i = document.createElement('i'); i.style.background = DOKU[k] ? `url(${DOKU[k].yatik}) 0 0/120px` : r.css;
    b.append(i, r.ad); b.setAttribute('aria-pressed', k === t.renk);
    b.onclick = () => { t.renk = k; const s = $('cerceveler').scrollLeft; cerceveSecenek(); $('cerceveler').scrollLeft = s; degisti(); };
    return b;
  }));
  $('renkSatir').hidden = t.cerceve === 'yok';
}
function detayAc(t) {
  acik = t; git('detay');
  $('ad').value = t.ad; $('en').value = yazi(t.en); $('boy').value = yazi(t.boy); $('kalin').value = t.kalinlik; $('derin').value = derin(t); $('yedek').checked = localStorage.yedek === '1';
  $('sil').hidden = !!t.hazir; $('olcuUyari').hidden = true; $('ar').disabled = false;
  document.querySelector('#detay main').scrollTop = 0;
  $('kirpDuzelt').hidden = kaynak?.id !== t.id;
  $('cerceveler').scrollLeft = 0; cerceveSecenek(); keskinCiz(); detayCiz();
}
function detayCiz() {
  const t = acik, k = $('onizleme');
  $('detayAd').textContent = t.ad;
  const c = tablo3d(t, sigdir(t, k.clientWidth - 70, k.clientHeight - 44));
  c.style.transform = donme(); k.replaceChildren(c);
  $('derinYazi').textContent = yazi(derin(t)) + ' cm';
  $('camSatir').hidden = !camVar(t); $('cam').checked = t.cam !== false;
  $('kalinSatir').hidden = t.cerceve === 'yok'; $('kalinYazi').textContent = yazi(t.kalinlik) + ' cm';
}
let bakis = { x: -28, y: 6 };
const donme = () => `rotateX(${-bakis.y}deg) rotateY(${bakis.x}deg)`;
surukle($('onizleme'), $('onizleme'), () => ({ x: bakis.x * 2, y: bakis.y * 2 }), (x, y) => { bakis = { x: sinirla(x / 2, -70, 70), y: sinirla(y / 2, -40, 40) }; $('onizleme').firstElementChild.style.transform = donme(); });
const degisti = () => { detayCiz(); tabloKaydet(acik); };
$('ad').oninput = e => { acik.ad = e.target.value.trim() || 'Adsız tablo'; degisti(); };
$('cam').onchange = e => { acik.cam = e.target.checked; degisti(); };
$('kalin').oninput = e => { acik.kalinlik = +e.target.value; degisti(); };
$('derin').oninput = e => { acik.derinlik = +e.target.value; degisti(); };
function olcu(alan) {
  const n = sayi($(alan).value), diger = alan === 'en' ? 'boy' : 'en';
  if (n) {                                  // en yazılınca boy resmin oranından dolar; boy ayrıca düzeltilebilir
    acik[alan] = n;
    if (alan === 'en') { acik.boy = Math.round(n * acik.oran * 10) / 10; $('boy').value = yazi(acik.boy); }
  }
  const tamam = sayi($('en').value) && sayi($('boy').value);
  $('ar').disabled = !tamam; $('olcuUyari').hidden = false;
  const sapma = Math.abs(acik.boy / acik.en / acik.oran - 1);
  if (!tamam) $('olcuUyari').textContent = 'Ölçüyü cm olarak yaz, 0 ile 1000 arasında.';
  else if (sapma > .05) $('olcuUyari').textContent = `Bu ölçü resmin oranına uymuyor, resim esner. ${yazi(acik.en)} cm ene uygun boy: ${yazi(acik.en * acik.oran)} cm.`;
  else $('olcuUyari').hidden = true;
  if (tamam) degisti();
}
$('en').oninput = () => olcu('en'); $('boy').oninput = () => olcu('boy');
$('yedek').onchange = e => localStorage.yedek = e.target.checked ? '1' : '0';
$('sil').onclick = async () => {
  if (!confirm(`"${acik.ad}" silinsin mi?`)) return;
  const id = acik.id; tablolar = tablolar.filter(t => t.id !== id);
  D.asili = D.asili.filter(a => a.id !== id); secili = 0; duvarKaydet();
  await yaz(islem('tablo', 'readwrite', s => s.delete(id))); git('liste');
};

/* ---------- AR ---------- */
// liste: [{t, img, x, y}] konumlar cm; birden çok tablo tek AR sahnesinde yan yana durur
function arDosya(liste, enCok) {
  const hepsi = liste.map(({ t, img, x = 0, y = 0 }) => {
    const c = { ...RENK[t.renk], ...MODEL[t.cerceve], kalinlik: t.kalinlik }, k = kenar(t), d = derin(t), pay = d * 3.2 + 9;
    return { en: t.en, boy: t.boy, x, y, derinlik: d, golgePay: pay, cerceve: c, renkAd: t.renk, dokular: { resim: resimDoku(t, img, enCok), kumas: kumasDoku(), golge: golgeDoku(t.en + 2 * k, t.boy + 2 * k, pay, d), ahsap: c.kesit && (DOKU[t.renk]?.url || (c.ahsap && ahsapDoku(t.renk).url)), kabartma: c.kesit && DOKU[t.renk]?.kabartma }, cam: camli(t) };
  });
  return usdzYap(hepsi, localStorage.yedek === '1' ? 'yedek' : 'duvar');
}
const tekDosya = () => arDosya([{ t: acik, img: $('onizleme').querySelector('img') }]);
function arAc(yap) {
  const a = document.createElement('a');
  if (!a.relList.supports('ar')) return bildir("Kamerada görme yalnızca iPhone ve iPad'de çalışır. Burada duvar ekranını kullan.");
  const url = URL.createObjectURL(yap());
  a.rel = 'ar'; a.download = 'tablo.usdz'; a.href = url;   // tek parmak taşır, iki parmak boyutlandırır (iPhone'un kendi hareketi); kilitlenirse boyut bırakınca geri zıplar
  a.append(new Image()); a.style.display = 'none'; document.body.append(a); a.click();
  setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 60000);
}
$('ar').onclick = () => arAc(tekDosya);
$('paylas').onclick = async () => {
  const blob = tekDosya(), dosya = new File([blob], 'tablo.usdz', { type: 'model/vnd.usdz+zip' });
  if (navigator.canShare?.({ files: [dosya] })) { try { await navigator.share({ files: [dosya] }); } catch (e) { if (e.name !== 'AbortError') bildir('Paylaşılamadı.'); } return; }
  const a = document.createElement('a'), url = URL.createObjectURL(blob); a.href = url; a.download = 'tablo.usdz'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000);
};

/* ---------- Duvar ---------- */
// en, boy: işaretlenen alanın cm ölçüsü; kose: fotoğraftaki dört köşe (0-1); parca: duvarın tamamı değil, kapı gibi bir şey işaretli
const bosDuvar = () => ({ foto: null, g: 0, y: 0, en: 350, boy: 260, kose: null, parca: false, olculu: false, isik: null, asili: [] });
let yenileler = [];                         // fotoğrafta her tablonun ışığını tazeleyen işlevler (isik.js)
const TAM = () => [[0, 0], [1, 0], [1, 1], [0, 1]];
let S = null, olcuT = null, eski = null;    // S: ekran yerleşimi ve izdüşüm
$('dosyaDuvar').onchange = async e => {
  const d = e.target.files[0]; e.target.value = ''; if (!d) return;
  try {
    const c = await kucult(d, 2000), eskiEn = D.en, eskiBoy = D.boy;
    olcuKapat();
    Object.assign(D, { foto: c.toDataURL('image/jpeg', .85), g: c.width, y: c.height, kose: TAM(), en: 300, boy: 300 * c.height / c.width, parca: false, olculu: false, isik: null });
    D.asili.forEach((a, i) => { a.x = 150 + i * 20; a.y = D.boy * .4; });
    duvarCiz(); duvarKaydet(); olcuAc([[.12, .15], [.88, .15], [.88, .85], [.12, .85]], eskiEn, eskiBoy);
  } catch { bildir('Bu fotoğraf açılamadı. Başka bir fotoğraf dene.'); }
};
function yerlesim() {
  const s = $('sahne'), W = s.clientWidth, H = s.clientHeight, pay = D.foto ? 0 : 14, g = D.foto ? D.g : D.en, y = D.foto ? D.y : D.boy;
  const o = Math.min((W - 2 * pay) / g, (H - 2 * pay) / y), sx = (W - g * o) / 2, sy = (H - y * o) / 2;
  const p = (D.foto ? D.kose : TAM()).map(q => [sx + q[0] * g * o, sy + q[1] * y * o]);
  const M = kareden(p).map((v, i) => i % 3 === 0 ? v / D.en : i % 3 === 1 ? v / D.boy : v);
  // Telefon kamerasının yaklaşık odak uzaklığıyla duvardan dışarı çıkan yön bulunur; kalınlık doğru taraftan görünür
  const cx = W / 2, cy = H / 2, f = .74 * Math.max(g, y) * o;
  const r = i => [(M[i] - cx * M[i + 6]) / f, (M[i + 3] - cy * M[i + 6]) / f, M[i + 6]], a = r(0), b = r(1), boy = v => Math.hypot(...v);
  const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], kat = -(boy(a) + boy(b)) / 2 / boy(n), z = n.map(v => v * kat);
  S = { o, sx, sy, g: g * o, y: y * o, M, Z: [f * z[0] + cx * z[2], f * z[1] + cy * z[2], z[2]], U: Math.max(.2, Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) / D.en), p };
}
const ekrana = (x, y) => { const M = S.M, w = M[6] * x + M[7] * y + M[8]; return { x: (M[0] * x + M[1] * y + M[2]) / w, y: (M[3] * x + M[4] * y + M[5]) / w }; };
const duvara = (X, Y) => {                  // ekran noktası -> duvarda cm
  const M = S.M, a = M[0] - X * M[6], b = M[1] - X * M[7], c = X * M[8] - M[2], d = M[3] - Y * M[6], e = M[4] - Y * M[7], f = Y * M[8] - M[5], q = a * e - b * d;
  return [(c * e - b * f) / q, (a * f - c * d) / q];
};
const tabloBul = id => tablolar.find(t => t.id === id);
// Duvarda iki parmak: seçili tabloyu ortasından büyütür, küçültür. İkinci parmak tablonun dışına da değebilir.
{
  const alan = $('sahne'), parmak = new Map(); let k = null;
  const ara = () => { const [a, b] = [...parmak.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  alan.addEventListener('pointerdown', e => {
    if (e.isPrimary) { parmak.clear(); kisma = false; k = null; }
    if (olcuT || e.target.closest('button')) return;
    parmak.set(e.pointerId, [e.clientX, e.clientY]);
    const a = D.asili[secili], t = a && tabloBul(a.id); if (parmak.size !== 2 || !t) return;
    try { alan.setPointerCapture(e.pointerId); } catch { }
    kisma = true; k = { a, t, d: Math.max(30, ara()), en: t.en, boy: t.boy, o: 1, el: $('asili').children[secili] };
  }, true);
  alan.addEventListener('pointermove', e => {
    if (!parmak.has(e.pointerId)) return; parmak.set(e.pointerId, [e.clientX, e.clientY]); if (!k) return;
    k.o = sinirla(ara() / k.d, Math.max(10 / k.en, 10 / k.boy), Math.min(300 / k.en, 300 / k.boy));
    k.el.style.transform = `translate3d(${k.a.x * S.U}px,${k.a.y * S.U}px,0) scale(${k.o})`;
    $('duvarNot').textContent = `Yeni ölçü: ${yazi(Math.round(k.en * k.o))} × ${yazi(Math.round(k.boy * k.o))} cm`;
  });
  const kalk = e => {
    if (!parmak.delete(e.pointerId)) return;
    if (k) { const { t, en, boy, o } = k; k = null; if (Math.abs(o - 1) > .01) { t.en = Math.round(en * o); t.boy = Math.round(boy * t.en / en * 10) / 10; tabloKaydet(t); } }
    if (!parmak.size && kisma) { kisma = false; requestAnimationFrame(duvarCiz); }   // sürüklenen öğe parmak üstündeyken yenilenmez
  };
  alan.addEventListener('pointerup', kalk); alan.addEventListener('pointercancel', kalk);
}
function duvarCiz() {
  yerlesim();
  const { M, Z, U } = S, im = $('duvarImg'); im.hidden = !D.foto;
  if (D.foto) { if (im.src !== D.foto) im.src = D.foto; Object.assign(im.style, { left: S.sx + 'px', top: S.sy + 'px', width: S.g + 'px', height: S.y + 'px' }); }
  $('duz').hidden = !!D.foto; Object.assign($('duz').style, { left: S.sx + 'px', top: S.sy + 'px', width: S.g + 'px', height: S.y + 'px' });
  D.asili = D.asili.filter(a => tabloBul(a.id)); secili = Math.max(0, Math.min(secili, D.asili.length - 1));
  const m = [M[0] / U, M[3] / U, 0, M[6] / U, M[1] / U, M[4] / U, 0, M[7] / U, Z[0] / U, Z[1] / U, 0, Z[2] / U, M[2], M[5], 1000, M[8]];
  $('asili').style.transform = `matrix3d(${m.map(v => v.toFixed(12)).join(',')})`;
  const ortam = ortamAl(() => { if (!surukleniyor && !$('duvar').hidden && !olcuT) duvarCiz(); }); yenileler = [];
  $('asili').classList.toggle('fotoda', !!D.foto);
  $('asili').replaceChildren(...D.asili.map((a, i) => {
    const el = tablo3d(tabloBul(a.id), U), koy = () => el.style.transform = `translate3d(${a.x * U}px,${a.y * U}px,0)`; koy();
    const isik = ortam && isikla(el, tabloBul(a.id), a, U); if (isik) yenileler[i] = isik;
    if (i === secili && D.asili.length > 1) el.classList.add('secili');
    surukle(el, $('sahne'), () => { if (secili !== i) { secili = i; [...$('asili').children].forEach((x, j) => x.classList.toggle('secili', j === i)); seritCiz(); } notYaz(); return ekrana(a.x, a.y); },
      (x, y) => {
        [a.x, a.y] = duvara(sinirla(x, S.sx, S.sx + S.g), sinirla(y, S.sy, S.sy + S.y));
        if (!D.parca && Math.abs(a.x - D.en / 2) < 3) a.x = D.en / 2;   // ortaya yaklaşınca tam ortaya oturur
        koy(); isik && isik(); notYaz();
      }, duvarKaydet);
    return el;
  }));
  $('kaldir').disabled = !D.asili.length; $('duvarAr').disabled = !D.asili.length; $('fotoSil').hidden = !D.foto;
  isikDugme(); notYaz(); seritCiz();
}
function notYaz() {
  const a = D.asili[secili], n = $('duvarNot');
  if (!tablolar.length) return n.textContent = '"+" düğmesine dokunup tablo ekle.';
  if (!a) return n.textContent = '"+" düğmesine dokun, asmak istediğin tabloları seç.';
  if (D.foto && !D.olculu) return n.textContent = 'Boyut yaklaşık. Doğru ölçü için "Duvar ölçüsü"ne dokun.';
  if (D.parca) return n.textContent = 'Tablolar gerçek ölçüsünde. Sürükleyerek yerini değiştir.';
  const t = tabloBul(a.id), w = t.en / 2 + kenar(t), h = t.boy / 2 + kenar(t), c = v => Math.round(v);
  n.textContent = `${Math.abs(a.x - D.en / 2) < .01 ? 'Tam ortada. ' : ''}Soldan ${c(a.x - w)}, sağdan ${c(D.en - a.x - w)}, yerden ${c(D.boy - a.y - h)}, tavandan ${c(a.y - h)} cm`;
}
function seritCiz() {
  const s = $('serit'), kay = s.scrollLeft;
  s.replaceChildren(...tablolar.map(t => {
    const b = document.createElement('button'); b.setAttribute('aria-label', t.ad); b.setAttribute('aria-pressed', D.asili[secili]?.id === t.id);
    b.append(tabloEl(t, sigdir(t, 56, 56)));
    b.onclick = () => { as(t.id); duvarCiz(); duvarKaydet(); };
    return b;
  }));
  s.scrollLeft = kay;
}
const as = id => { if (D.asili[secili]) D.asili[secili].id = id; else D.asili.push({ id, x: D.en / 2, y: D.boy * .42 }); };
$('fotodaDene').onclick = () => { const i = D.asili.findIndex(a => a.id === acik.id); if (i < 0) duvaraEkle(acik.id); else secili = i; duvarKaydet(); git('duvar'); };
$('kaldir').onclick = () => { D.asili.splice(secili, 1); duvarCiz(); duvarKaydet(); };
$('fotoSil').onclick = () => { const a = D.asili; D = { ...bosDuvar(), asili: a }; a.forEach((q, i) => { q.x = D.en / 2 + i * 20; q.y = D.boy * .42; }); duvarCiz(); duvarKaydet(); };

/* Duvar ölçüsü: fotoğrafta dört köşe, düz duvarda yalnızca en ve boy */
const ALT = ['araclar', 'duvarNot', 'serit', 'arti', 'isikYon'];
function olcuCiz() {
  const n = D.kose.map(q => [S.sx + q[0] * S.g, S.sy + q[1] * S.y]);
  n.forEach((q, i) => { olcuT[i].style.left = q[0] + 'px'; olcuT[i].style.top = q[1] + 'px'; });
  $('olcuSvg').firstElementChild.setAttribute('points', n.join(' '));
}
function olcuKapat() {
  olcuT?.forEach(t => t.remove()); olcuT = null; eski = null;
  $('olcuPanel').hidden = true; $('olcuSvg').style.display = 'none'; $('asili').style.visibility = '';
  for (const i of ALT) $(i).hidden = false;
}
function olcuAc(kose, en, boy) {
  eski = { kose: D.kose };
  for (const i of ALT) $(i).hidden = true;
  $('olcuPanel').hidden = false; $('kosele').hidden = $('parcaSatir').hidden = !D.foto; $('parca').checked = D.parca;
  $('duvarEn').value = yazi(en); $('duvarBoy').value = yazi(boy); $('asili').style.visibility = 'hidden';
  if (D.foto) {
    D.kose = kose.map(q => [...q]); yerlesim(); $('olcuSvg').style.display = '';
    const im = $('duvarImg'); Object.assign(im.style, { left: S.sx + 'px', top: S.sy + 'px', width: S.g + 'px', height: S.y + 'px' });
    olcuT = D.kose.map(q => {
      const t = document.createElement('div'); t.className = 'tutamac'; $('sahne').append(t);
      surukle(t, $('sahne'), () => ({ x: S.sx + q[0] * S.g, y: S.sy + q[1] * S.y }), (x, y) => { q[0] = sinirla((x - S.sx) / S.g, 0, 1); q[1] = sinirla((y - S.sy) / S.y, 0, 1); olcuCiz(); });
      return t;
    });
    olcuCiz();
  }
}
$('olcuAc').onclick = () => olcuAc(D.foto && !D.olculu ? [[.12, .15], [.88, .15], [.88, .85], [.12, .85]] : D.kose, D.en, D.boy);
$('olcuVazgec').onclick = () => { D.kose = eski.kose; olcuKapat(); duvarCiz(); };
$('olcuTamam').onclick = () => {
  const en = sayi($('duvarEn').value), boy = sayi($('duvarBoy').value);
  if (!en || !boy) return bildir('En ve boyu cm olarak yaz.');
  if (D.foto && (!disbukey(D.kose.map(q => [q[0] * D.g, q[1] * D.y])) || S.g * S.y * Math.abs((D.kose[2][0] - D.kose[0][0]) * (D.kose[2][1] - D.kose[0][1])) < 900)) return bildir('Köşeler karışmış ya da çok yakın. Her yuvarlağı kendi köşesine koy.');
  // Asılı tablolar ekranda durdukları yerde kalsın
  const yeni = D.kose; D.kose = eski.kose; yerlesim(); const yer = D.asili.map(a => ekrana(a.x, a.y)), eEn = D.en, eBoy = D.boy;
  Object.assign(D, { kose: yeni, en, boy, parca: !!D.foto && $('parca').checked, olculu: true });
  yerlesim(); D.asili.forEach((a, i) => { if (D.foto) [a.x, a.y] = duvara(yer[i].x, yer[i].y); else { a.x *= en / eEn; a.y *= boy / eBoy; } });
  document.activeElement?.blur(); olcuKapat(); duvarCiz(); duvarKaydet();
};

/* ---------- Linkten ya da panodan ekleme ---------- */
// Tarayıcı başka siteyi doğrudan okuyamaz; sayfayı r.jina.ai, resmi wsrv.nl aracılığıyla alır.
const araResim = (u, w) => `https://wsrv.nl/?url=${encodeURIComponent(u)}&w=${w}&we&output=jpg&q=90&bg=white`;
const olcuBul = m => { const r = /(?<![\d.,])(\d{2,3}(?:[.,]\d)?)\s*(?:cm)?\s*[x×*X]\s*(\d{2,3}(?:[.,]\d)?)(?![\d.,]*\d)/.exec(m || ''); return r ? { en: sayi(r[1]), boy: sayi(r[2]) } : null; };
const adKisalt = m => (m || '').split(/\s[|–]\s|\s-\s(?=[^-]*$)/)[0].replace(/\s+/g, ' ').trim().replace(/^(.{0,38}\S)(\s.*)?$/, '$1').slice(0, 40).trim();
let linkBilgi = null, linkNo = 0;
$('linkAc').onclick = () => { $('linkUrl').value = ''; $('adaylar').replaceChildren(); linkBilgi = null; linkDurum(''); git('link'); };
const linkDurum = (m, ss) => { $('linkDurum').textContent = m; $('ssSec').hidden = !ss; };
$('dosyaSs').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) resimdenEkle(f, linkBilgi); };
$('yapistir').onclick = async () => {
  try {
    for (const o of await navigator.clipboard.read()) {
      const r = o.types.find(t => t.startsWith('image/')); if (r) return resimdenEkle(await o.getType(r), linkBilgi);
      if (o.types.includes('text/plain')) { $('linkUrl').value = (await (await o.getType('text/plain')).text()).trim(); return linkGetir(); }
      if (o.types.includes('text/uri-list')) { $('linkUrl').value = (await (await o.getType('text/uri-list')).text()).trim(); return linkGetir(); }
    }
    linkDurum('Panoda link ya da resim yok. Önce ürünün linkini ya da resmini kopyala.');
  } catch { linkDurum('Yapıştırmaya izin verilmedi. Linki yukarıdaki kutuya elle yapıştırabilirsin.'); }
};
$('linkGetir').onclick = () => linkGetir();
$('linkUrl').onkeydown = e => { if (e.key === 'Enter') linkGetir(); };
async function linkGetir() {
  const no = ++linkNo, bul = /https?:\/\/\S+/.exec($('linkUrl').value); $('adaylar').replaceChildren(); document.activeElement?.blur();
  let u; try { u = new URL(bul[0]); } catch { return linkDurum('Bu bir link değil. Ürün sayfasının linkini https ile başlayacak şekilde yapıştır.'); }
  let yol = u.pathname; try { yol = decodeURIComponent(yol); } catch { }
  linkBilgi = { ...olcuBul(yol) };
  if (/\.(jpe?g|png|webp|avif)$/i.test(u.pathname)) return adaySec(u.href);
  linkDurum('Sayfa okunuyor, 20 saniye kadar sürebilir.');
  const kes = new AbortController(), sure = setTimeout(() => kes.abort(), 35000);
  try {
    const y = await fetch('https://r.jina.ai/' + u.href, { headers: { 'x-return-format': 'html' }, signal: kes.signal });
    const h = y.ok ? await y.text() : ''; if (no !== linkNo) return;
    const { ad, olcu, resimler } = sayfaCoz(h, u.href);
    if (!resimler.length) throw 0;
    linkBilgi = { ad, ...(olcu || olcuBul(yol)) };
    linkDurum((linkBilgi.en ? `Ölçü bulundu: ${yazi(linkBilgi.en)} × ${yazi(linkBilgi.boy)} cm. ` : 'Ölçü sayfada bulunamadı, sonra yazarsın. ') + 'Tablonun en düz göründüğü resme dokun.');
    $('adaylar').append(...resimler.map(r => { const b = document.createElement('button'), i = new Image(); i.alt = 'Ürün resmi'; i.src = araResim(r, 300); i.onerror = () => { b.remove(); if (!$('adaylar').children.length) engelli(); }; b.append(i); b.onclick = () => adaySec(r); return b; }));
  } catch { if (no === linkNo) engelli(); }
  finally { clearTimeout(sure); }
}
const engelli = () => linkDurum((linkBilgi?.en ? `Ölçüyü linkten aldım: ${yazi(linkBilgi.en)} × ${yazi(linkBilgi.boy)} cm. ` : '') + 'Bu mağaza resmi vermiyor, ekran görüntüsüyle ekleyelim. Mağazada tablonun resmine dokunup tam ekran aç, parmaklarınla ekrana sığacak kadar büyüt ve ekran görüntüsü al. Sonra aşağıdan onu seç.', true);
async function adaySec(r) {
  linkDurum('Resim alınıyor.');
  try { const y = await fetch(araResim(r, 1800)); if (!y.ok) throw 0; const b = await y.blob(); linkDurum(''); await resimdenEkle(b, linkBilgi); } catch { engelli(); }
}
function sayfaCoz(h, taban) {
  const d = new DOMParser().parseFromString(h, 'text/html'), meta = n => d.querySelector(`meta[property="${n}"],meta[name="${n}"]`)?.content;
  let urunAd = '', acikla = ''; const res = [];
  const ekle = v => { if (typeof v === 'string') res.push(v); else if (Array.isArray(v)) v.forEach(ekle); else if (v) ekle(v.contentUrl || v.url); };
  ekle(meta('og:image')); ekle(meta('twitter:image'));
  const gez = o => { if (Array.isArray(o)) return o.forEach(gez); if (!o || typeof o !== 'object') return; if (/^Product/.test([].concat(o['@type'])[0])) { urunAd ||= o.name || ''; acikla ||= String(o.description || ''); ekle(o.image); } gez(o['@graph']); gez(o.mainEntity); };
  d.querySelectorAll('script[type="application/ld+json"]').forEach(s => { try { gez(JSON.parse(s.textContent)); } catch { } });
  const baslik = urunAd || meta('og:title') || d.querySelector('h1')?.textContent || d.title;
  if (/just a moment|access denied|attention required|security check|captcha/i.test(d.title)) return { resimler: [] };
  if (res.length < 3) d.querySelectorAll('main img, [class*=product i] img, [class*=gallery i] img').forEach(i => { const k = i.getAttribute('data-src') || i.getAttribute('src'); if (k && !/^data:|\.svg|logo|icon|sprite/i.test(k)) res.push(k); });
  const gorulen = new Set(), resimler = [];
  for (const r of res) { try { const u = new URL(r, taban), k = u.pathname.split('/').pop(); if (/^https?:$/.test(u.protocol) && !gorulen.has(k)) { gorulen.add(k); resimler.push(u.href); } } catch { } }
  d.querySelectorAll('script,style,noscript').forEach(e => e.remove());
  const govde = /(?:ölçü|ebat|boyut|size|dimension)[^\d]{0,40}\d{2,3}[^]{0,30}/i.exec(d.body?.textContent || '')?.[0];
  return { ad: adKisalt(baslik), olcu: olcuBul(baslik) || olcuBul(meta('og:title')) || olcuBul(acikla) || olcuBul(govde), resimler: resimler.slice(0, 12) };
}

/* Klavye açılıp kapanınca ya da ekran dönünce yerleri yenile */
addEventListener('resize', () => {
  if (!$('kirp').hidden && K) kirpCiz();
  if (!$('coklu').hidden && C) cokluCiz();
  if (!$('detay').hidden) detayCiz();
});

// Duvar alanının boyu değişince (şerit dolunca, klavye açılınca) yerleşimi yenile
new ResizeObserver(() => { if (!$('duvar').hidden && D && !surukleniyor) { duvarCiz(); if (olcuT) olcuCiz(); } }).observe($('sahne'));

/* ---------- Açılış ---------- */
(async () => {
  let kayit = [];
  try { kayit = await islem('tablo', 'readonly', s => s.getAll()); D = await islem('ayar', 'readonly', s => s.get('duvar2')); }
  catch { bildir('Telefon kaydı açılamadı. Eklediklerin bu açılışta geçici kalır.'); }
  await dokulariYukle();
  D = { ...bosDuvar(), ...D };
  kayit.forEach(eskiCerceve);
  tablolar = kayit.filter(t => !t.hazir).sort((a, b) => a.id < b.id ? 1 : -1);
  git('liste');
  try {                                     // tablolar/liste.json: herkeste görünen hazır tablolar
    const liste = await (await fetch('tablolar/liste.json')).json();
    const hazir = await Promise.all(liste.map(async h => {
      try {
        const y = await fetch('tablolar/' + encodeURIComponent(h.dosya)); if (!y.ok) return null;
        const resim = await veriUrl(await y.blob()), i = await resimYukle(resim), id = 'h-' + h.dosya;
        return { id, hazir: true, ad: h.ad, en: h.en, boy: h.boy, oran: i.naturalHeight / i.naturalWidth, cerceve: 'yok', renk: 'siyah', kalinlik: 3, derinlik: 2, ...kayit.find(k => k.id === id), resim };
      } catch { return null; }
    }));
    tablolar.push(...hazir.filter(Boolean));
    if (!$('liste').hidden) listeCiz();
    if (!$('duvar').hidden) duvarCiz();
  } catch { /* liste yoksa yalnızca telefondakiler görünür */ }
})();
if ('serviceWorker' in navigator && location.hostname !== 'localhost') navigator.serviceWorker.register('sw.js');
