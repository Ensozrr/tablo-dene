const $ = id => document.getElementById(id);
const CERCEVE = {
  yok:   { ad: 'Çerçevesiz', css: '#dcdad4', renk: null },
  siyah: { ad: 'Siyah',  css: '#1c1c1d', renk: [.012, .012, .013], metal: 0, puruz: .5 },
  beyaz: { ad: 'Beyaz',  css: '#f3f2ee', renk: [.88, .87, .84], metal: 0, puruz: .5 },
  ahsap: { ad: 'Ahşap',  css: '#93663d', renk: [.29, .13, .047], metal: 0, puruz: .65 },
  altin: { ad: 'Altın',  css: '#bd9548', renk: [.62, .4, .12], metal: .75, puruz: .38 },
};
let tablolar = [], acik = null, D = null;   // D: duvar durumu {foto,g,y,ppc,olculu,aci,asili:[{id,x,y}]}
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
let duvarSayac; const duvarKaydet = () => { clearTimeout(duvarSayac); duvarSayac = setTimeout(() => yaz(islem('ayar', 'readwrite', s => s.put(D, 'duvar'))), 300); };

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
const kenar = t => t.cerceve === 'yok' ? 0 : t.kalinlik;
function tabloEl(t, olcek) {                // olcek: ekran pikseli / cm
  const e = document.createElement('div'), k = kenar(t);
  e.className = 'tablo';
  e.style.cssText = `width:${(t.en + 2 * k) * olcek}px;height:${(t.boy + 2 * k) * olcek}px;padding:${k * olcek}px;background:${CERCEVE[t.cerceve].css}`;
  const i = new Image(); i.src = t.resim; i.alt = t.ad; e.append(i);
  return e;
}
const sigdir = (t, g, y) => { const k = 2 * kenar(t); return Math.min(g / (t.en + k), y / (t.boy + k)); };
// Sürükleme: tasi(x, y) alan içi koordinat alır
function surukle(el, alan, basla, tasi, bitti) {
  el.addEventListener('pointerdown', e => {
    if (e.isPrimary === false) return;
    e.preventDefault(); el.setPointerCapture(e.pointerId);
    const r = alan.getBoundingClientRect(), b = basla(e), dx = e.clientX - r.left - b.x, dy = e.clientY - r.top - b.y;
    const oynat = m => { if (m.pointerId === e.pointerId) tasi(m.clientX - r.left - dx, m.clientY - r.top - dy); };
    const son = m => { if (m.pointerId !== e.pointerId) return; el.removeEventListener('pointermove', oynat); el.removeEventListener('pointerup', son); el.removeEventListener('pointercancel', son); bitti && bitti(); };
    el.addEventListener('pointermove', oynat); el.addEventListener('pointerup', son); el.addEventListener('pointercancel', son);
  });
}
const sinirla = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- Ekranlar ---------- */
function git(ad) {
  for (const s of document.querySelectorAll('.ekran')) s.hidden = s.id !== ad;
  if (ad === 'liste') listeCiz();
  if (ad === 'duvar') { olcuKapat(); duvarCiz(); }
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
$('dosyaTablo').onchange = async e => {
  const d = e.target.files[0]; e.target.value = ''; if (!d) return;
  try {
    const c = await kucult(d, 2400);
    K = { c, k: [[.06, .06], [.94, .06], [.94, .94], [.06, .94]] };
    $('kirpImg').src = c.toDataURL('image/jpeg', .85);
    git('kirp'); kirpCiz(true);
  } catch { bildir('Bu resim açılamadı. Başka bir resim dene.'); }
};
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
function duzelt(c, p) {                     // dörtgeni dikdörtgene açar (perspektif düzeltme)
  const [a, b, d, e] = p, uz = (m, n) => Math.hypot(m[0] - n[0], m[1] - n[1]);
  let g = (uz(a, b) + uz(e, d)) / 2, y = (uz(a, e) + uz(b, d)) / 2;
  // dışbükey değilse köşeler karışmış demektir
  const yon = [0, 1, 2, 3].map(i => { const q = p[i], r = p[(i + 1) % 4], s = p[(i + 2) % 4]; return (r[0] - q[0]) * (s[1] - r[1]) - (r[1] - q[1]) * (s[0] - r[0]); });
  if (g < 20 || y < 20 || !yon.every(v => v > 0)) return null;
  const o = Math.min(1, 1600 / Math.max(g, y)); g = Math.round(g * o); y = Math.round(y * o);
  const sx = a[0] - b[0] + d[0] - e[0], sy = a[1] - b[1] + d[1] - e[1], x1 = b[0] - d[0], x2 = e[0] - d[0], y1 = b[1] - d[1], y2 = e[1] - d[1];
  const pay = x1 * y2 - x2 * y1, G = (sx * y2 - x2 * sy) / pay, H = (x1 * sy - sx * y1) / pay;
  const A = b[0] - a[0] + G * b[0], B = e[0] - a[0] + H * e[0], C = b[1] - a[1] + G * b[1], E = e[1] - a[1] + H * e[1];
  const W = c.width, HH = c.height, S = c.getContext('2d').getImageData(0, 0, W, HH).data;
  const ck = document.createElement('canvas'); ck.width = g; ck.height = y;
  const cx = ck.getContext('2d'), im = cx.createImageData(g, y), O = im.data;
  for (let j = 0, q = 0; j < y; j++) for (let i = 0; i < g; i++, q += 4) {
    const u = (i + .5) / g, v = (j + .5) / y, w = G * u + H * v + 1;
    const X = sinirla((A * u + B * v + a[0]) / w - .5, 0, W - 1.001), Y = sinirla((C * u + E * v + a[1]) / w - .5, 0, HH - 1.001);
    const xi = X | 0, yi = Y | 0, fx = X - xi, fy = Y - yi, n = (yi * W + xi) * 4, m = n + W * 4;
    for (let r = 0; r < 3; r++) O[q + r] = (S[n + r] * (1 - fx) + S[n + 4 + r] * fx) * (1 - fy) + (S[m + r] * (1 - fx) + S[m + 4 + r] * fx) * fy;
    O[q + 3] = 255;
  }
  cx.putImageData(im, 0, 0);
  return ck;
}
$('kirpTamam').onclick = async () => {
  const c = duzelt(K.c, K.k.map(p => [p[0] * K.c.width, p[1] * K.c.height]));
  if (!c) return bildir('Köşeler birbirine karışmış. Her yuvarlağı kendi köşesine koy.');
  const oran = c.height / c.width, en = oran > 1 ? 50 : 70;
  const t = { id: 'k' + Date.now(), ad: 'Tablo ' + (tablolar.length + 1), resim: c.toDataURL('image/jpeg', .9), oran, en, boy: Math.round(en * oran * 10) / 10, cerceve: 'yok', kalinlik: 2 };
  tablolar.unshift(t); K = null; $('kirpImg').removeAttribute('src');
  await tabloKaydet(t); navigator.storage?.persist?.();
  detayAc(t); bildir('Eklendi. Şimdi gerçek ölçüsünü cm olarak yaz.');
};

/* ---------- Tablo ayrıntısı ---------- */
$('cerceveler').append(...Object.entries(CERCEVE).map(([k, c]) => {
  const b = document.createElement('button'), i = document.createElement('i');
  i.style.background = c.css; b.dataset.c = k; b.append(i, c.ad);
  b.onclick = () => { acik.cerceve = k; degisti(); }; return b;
}));
function detayAc(t) {
  acik = t; git('detay');
  $('ad').value = t.ad; $('en').value = yazi(t.en); $('boy').value = yazi(t.boy); $('kalin').value = t.kalinlik; $('yedek').checked = localStorage.yedek === '1';
  $('sil').hidden = !!t.hazir; $('olcuUyari').hidden = true; $('ar').disabled = false;
  document.querySelector('#detay main').scrollTop = 0;
  detayCiz();
}
function detayCiz() {
  const t = acik, k = $('onizleme');
  $('detayAd').textContent = t.ad;
  k.replaceChildren(tabloEl(t, sigdir(t, k.clientWidth - 20, k.clientHeight - 24)));
  document.querySelectorAll('#cerceveler button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === t.cerceve));
  $('kalinSatir').hidden = t.cerceve === 'yok'; $('kalinYazi').textContent = yazi(t.kalinlik) + ' cm';
}
const degisti = () => { detayCiz(); tabloKaydet(acik); };
$('ad').oninput = e => { acik.ad = e.target.value.trim() || 'Adsız tablo'; degisti(); };
$('kalin').oninput = e => { acik.kalinlik = +e.target.value; degisti(); };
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
const arDosya = t => usdzYap({ ...t, cerceve: { ...CERCEVE[t.cerceve], kalinlik: t.kalinlik } }, localStorage.yedek === '1' ? 'yedek' : 'duvar');
$('ar').onclick = () => {
  const a = document.createElement('a');
  if (!a.relList.supports('ar')) return bildir("Duvarda görme yalnızca iPhone ve iPad'de çalışır. Burada 'Fotoğrafta dene'yi kullan.");
  const url = URL.createObjectURL(arDosya(acik));
  a.rel = 'ar'; a.download = 'tablo.usdz'; a.href = url + '#allowsContentScaling=0';   // ölçü sabit: parmakla büyümez
  a.append(new Image()); a.style.display = 'none'; document.body.append(a); a.click();
  setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 60000);
};
$('paylas').onclick = async () => {
  const blob = arDosya(acik), dosya = new File([blob], 'tablo.usdz', { type: 'model/vnd.usdz+zip' });
  if (navigator.canShare?.({ files: [dosya] })) { try { await navigator.share({ files: [dosya] }); } catch (e) { if (e.name !== 'AbortError') bildir('Paylaşılamadı.'); } return; }
  const a = document.createElement('a'), url = URL.createObjectURL(blob); a.href = url; a.download = 'tablo.usdz'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000);
};

/* ---------- Duvar fotoğrafı ---------- */
const bosDuvar = () => ({ foto: null, g: 1200, y: 1200, ppc: 4, olculu: false, aci: 0, asili: [] });   // 1200 px = 300 cm varsayım
let S = { o: 1, sx: 0, sy: 0 }, olcuUc = null;
$('dosyaDuvar').onchange = async e => {
  const d = e.target.files[0]; e.target.value = ''; if (!d) return;
  try {
    const c = await kucult(d, 2000);
    D = { ...D, foto: c.toDataURL('image/jpeg', .85), g: c.width, y: c.height, ppc: c.width / 300, olculu: false, aci: 0, asili: D.asili.map((a, i) => ({ ...a, x: .5 + i * .06, y: .4 })) };
    olcuKapat(); duvarCiz(); duvarKaydet();
  } catch { bildir('Bu fotoğraf açılamadı. Başka bir fotoğraf dene.'); }
};
function duvarCiz() {
  const s = $('sahne'), W = s.clientWidth, H = s.clientHeight, o = Math.min(W / D.g, H / D.y);
  S = { o, sx: (W - D.g * o) / 2, sy: (H - D.y * o) / 2 };
  const im = $('duvarImg'); im.hidden = !D.foto; $('duvarBos').hidden = !!D.foto;
  if (D.foto) { if (im.src !== D.foto) im.src = D.foto; Object.assign(im.style, { left: S.sx + 'px', top: S.sy + 'px', width: D.g * o + 'px', height: D.y * o + 'px' }); }
  D.asili = D.asili.filter(a => tablolar.some(t => t.id === a.id)); secili = Math.max(0, Math.min(secili, D.asili.length - 1));
  $('asili').replaceChildren(...D.asili.map((a, i) => {
    const el = tabloEl(tablolar.find(t => t.id === a.id), D.ppc * o);
    const koy = () => { el.style.left = S.sx + a.x * D.g * S.o + 'px'; el.style.top = S.sy + a.y * D.y * S.o + 'px'; };
    el.style.transform = `translate(-50%,-50%) rotateY(${D.aci}deg)`; koy();
    if (i === secili && D.asili.length > 1) el.classList.add('secili');
    surukle(el, s, () => { if (secili !== i) { secili = i; $('asili').querySelectorAll('.tablo').forEach((x, j) => x.classList.toggle('secili', j === i)); seritCiz(); } return { x: S.sx + a.x * D.g * S.o, y: S.sy + a.y * D.y * S.o }; },
      (x, y) => { a.x = sinirla((x - S.sx) / (D.g * S.o), 0, 1); a.y = sinirla((y - S.sy) / (D.y * S.o), 0, 1); koy(); }, duvarKaydet);
    return el;
  }));
  $('aci').value = D.aci; $('kaldir').disabled = !D.asili.length; $('yanina').disabled = !tablolar.length; $('olcuAc').disabled = !D.foto;
  $('duvarNot').textContent = !tablolar.length ? 'Önce bir tablo ekle.' : D.olculu ? 'Tablolar gerçek ölçüsünde.' : D.foto ? 'Boyut yaklaşık. Gerçek ölçü için "Ölçü ayarla"ya dokun.' : 'Duvar 3 metre genişliğinde varsayıldı.';
  seritCiz();
}
function seritCiz() {
  const s = $('serit'), kay = s.scrollLeft;
  s.replaceChildren(...tablolar.map(t => {
    const b = document.createElement('button'); b.setAttribute('aria-label', t.ad); b.setAttribute('aria-pressed', D.asili[secili]?.id === t.id);
    b.append(tabloEl(t, sigdir(t, 56, 56)));
    b.onclick = () => { if (D.asili[secili]) D.asili[secili].id = t.id; else D.asili.push({ id: t.id, x: .5, y: .4 }); duvarCiz(); duvarKaydet(); };
    return b;
  }));
  s.scrollLeft = kay;
}
$('fotodaDene').onclick = () => { if (D.asili[secili]) D.asili[secili].id = acik.id; else D.asili.push({ id: acik.id, x: .5, y: .4 }); duvarKaydet(); git('duvar'); };
$('yanina').onclick = () => {
  const s = D.asili[secili], bosta = tablolar.find(t => !D.asili.some(a => a.id === t.id)) || tablolar[0];
  const gen = id => { const t = tablolar.find(x => x.id === id); return (t.en + 2 * kenar(t)) * D.ppc / D.g; };
  let x = .5; if (s) { const ara = (gen(s.id) + gen(bosta.id)) / 2 + 10 * D.ppc / D.g; x = s.x + ara <= .95 ? s.x + ara : s.x - ara; }
  D.asili.push({ id: bosta.id, x: sinirla(x, .05, .95), y: s ? s.y : .4 }); secili = D.asili.length - 1; duvarCiz(); duvarKaydet();
};
$('kaldir').onclick = () => { D.asili.splice(secili, 1); duvarCiz(); duvarKaydet(); };
$('aci').oninput = e => { D.aci = Math.abs(+e.target.value) < 4 ? 0 : +e.target.value; $('asili').querySelectorAll('.tablo').forEach(t => t.style.transform = `translate(-50%,-50%) rotateY(${D.aci}deg)`); duvarKaydet(); };

function olcuCiz() {
  const n = olcuUc.map(p => [S.sx + p.x * D.g * S.o, S.sy + p.y * D.y * S.o]), l = $('olcuSvg').firstElementChild;
  n.forEach((q, i) => { olcuUc[i].el.style.left = q[0] + 'px'; olcuUc[i].el.style.top = q[1] + 'px'; l.setAttribute('x' + (i + 1), q[0]); l.setAttribute('y' + (i + 1), q[1]); });
}
function olcuKapat() {
  olcuUc?.forEach(p => p.el.remove()); olcuUc = null;
  $('olcuPanel').hidden = true; $('olcuSvg').style.display = 'none'; $('asili').style.display = '';
  for (const i of ['araclar', 'aciSatir', 'duvarNot', 'serit']) $(i).hidden = false;
}
$('olcuAc').onclick = () => {
  for (const i of ['araclar', 'aciSatir', 'duvarNot', 'serit']) $(i).hidden = true;
  $('olcuPanel').hidden = false; $('olcuSvg').style.display = ''; duvarCiz(); $('asili').style.display = 'none';
  olcuUc = [{ x: .3, y: .5 }, { x: .7, y: .5 }].map(p => {
    p.el = document.createElement('div'); p.el.className = 'tutamac'; $('sahne').append(p.el);
    surukle(p.el, $('sahne'), () => ({ x: S.sx + p.x * D.g * S.o, y: S.sy + p.y * D.y * S.o }), (x, y) => { p.x = sinirla((x - S.sx) / (D.g * S.o), 0, 1); p.y = sinirla((y - S.sy) / (D.y * S.o), 0, 1); olcuCiz(); });
    return p;
  });
  olcuCiz();
};
$('olcuTamam').onclick = () => {
  const cm = sayi($('olcuCm').value), [a, b] = olcuUc, px = Math.hypot((a.x - b.x) * D.g, (a.y - b.y) * D.y);
  if (!cm) return bildir('Uzunluğu cm olarak yaz.');
  if (px < 20) return bildir('İki yuvarlak çok yakın. Uçlara doğru aç.');
  D.ppc = px / cm; D.olculu = true; $('olcuCm').blur(); olcuKapat(); duvarCiz(); duvarKaydet();
};

/* Klavye açılıp kapanınca ya da ekran dönünce yerleri yenile */
addEventListener('resize', () => {
  if (!$('kirp').hidden && K) kirpCiz();
  if (!$('duvar').hidden) { duvarCiz(); if (olcuUc) olcuCiz(); }
  if (!$('detay').hidden) detayCiz();
});

/* ---------- Açılış ---------- */
(async () => {
  let kayit = [];
  try { kayit = await islem('tablo', 'readonly', s => s.getAll()); D = await islem('ayar', 'readonly', s => s.get('duvar')); }
  catch { bildir('Telefon kaydı açılamadı. Eklediklerin bu açılışta geçici kalır.'); }
  D = { ...bosDuvar(), ...D };
  tablolar = kayit.filter(t => !t.hazir).sort((a, b) => a.id < b.id ? 1 : -1);
  git('liste');
  try {                                     // tablolar/liste.json: herkeste görünen hazır tablolar
    const liste = await (await fetch('tablolar/liste.json')).json();
    const hazir = await Promise.all(liste.map(async h => {
      try {
        const y = await fetch('tablolar/' + encodeURIComponent(h.dosya)); if (!y.ok) return null;
        const resim = await veriUrl(await y.blob()), i = await resimYukle(resim), id = 'h-' + h.dosya;
        return { id, hazir: true, ad: h.ad, en: h.en, boy: h.boy, oran: i.naturalHeight / i.naturalWidth, cerceve: 'yok', kalinlik: 2, ...kayit.find(k => k.id === id), resim };
      } catch { return null; }
    }));
    tablolar.push(...hazir.filter(Boolean));
    if (!$('liste').hidden) listeCiz();
    if (!$('duvar').hidden) duvarCiz();
  } catch { /* liste yoksa yalnızca telefondakiler görünür */ }
})();
if ('serviceWorker' in navigator && location.hostname !== 'localhost') navigator.serviceWorker.register('sw.js');
