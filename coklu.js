/* ---------- Bir resimdeki tüm tabloları bulma ---------- */
// Dört kenarı da kesintisiz çizgi olan dikdörtgenleri arar; [x0,y0,x1,y1] listesi (0-1) döner
function cokluBul(c) {
  const o = Math.min(1, 640 / Math.max(c.width, c.height)), W = Math.round(c.width * o), H = Math.round(c.height * o), k = tuval(W, H), x = k.getContext('2d');
  x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, W, H);
  const P = x.getImageData(0, 0, W, H).data, EN = Math.min(W, H) * .075, BOS = 4;
  const sicra = (a, b) => Math.abs(P[a] - P[b]) + Math.abs(P[a + 1] - P[b + 1]) + Math.abs(P[a + 2] - P[b + 2]) > 45;
  // [çizgi, baş, son]: kesintisiz kenar parçaları
  function parcalar(n, L, ad) {
    const s = [];
    for (let i = 2; i < n - 2; i++) {
      let bas = -1, son = -1;
      for (let q = 0; q <= L; q++) {
        const v = q < L && (sicra(ad(i - 1, q) * 4, ad(i + 1, q) * 4) || sicra(ad(i - 2, q) * 4, ad(i, q) * 4));
        if (v) { if (bas < 0) bas = q; son = q; }
        else if (bas >= 0 && (q - son > BOS || q === L)) { if (son - bas >= EN) s.push([i, bas, son]); bas = -1; }
      }
    }
    s.sort((a, b) => (b[2] - b[1]) - (a[2] - a[1]));
    const al = [];                          // yan yana duran aynı çizgiler teke iner
    for (const p of s) { if (al.length >= 260) break; if (!al.some(q => Math.abs(q[0] - p[0]) <= 2 && p[1] >= q[1] - 4 && p[2] <= q[2] + 4)) al.push(p); }
    return al;
  }
  const D = parcalar(W, H, (i, s) => s * W + i), Y = parcalar(H, W, (i, s) => i * W + s), aday = [];
  for (const a of D) for (const b of D) {
    const g = b[0] - a[0]; if (g < EN || g > W * .96) continue;
    const t0 = Math.max(a[1], b[1]), t1 = Math.min(a[2], b[2]); if (t1 - t0 < EN) continue;
    const pg = Math.max(4, g * .05), y = Y.filter(h => h[1] <= a[0] + pg && h[2] >= b[0] - pg && h[0] > t0 - 6 && h[0] < t1 + 6);
    if (y.length < 2) continue;
    const u = Math.min(...y.map(h => h[0])), v = Math.max(...y.map(h => h[0])), oran = (v - u) / g;
    if (v - u >= EN && oran > .25 && oran < 4 && t0 - u < 7 + (v - u) * .04 && v - t1 < 7 + (v - u) * .04) aday.push([a[0], u, b[0], v]);
  }
  const alan = r => (r[2] - r[0]) * (r[3] - r[1]), kes = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
  aday.sort((a, b) => alan(b) - alan(a));
  const ayrik = l => { const s = []; for (const r of l) if (s.every(q => kes(q, r) < .1 * alan(r))) s.push(r); return s; }, sec = [];
  for (const r of aday) {
    if (sec.length >= 30) break;
    if (sec.some(q => kes(q, r) > .1 * alan(r))) continue;
    const ic = ayrik(aday.filter(q => q !== r && kes(q, r) > .95 * alan(q) && alan(q) < .7 * alan(r) && alan(q) > .03 * alan(r)));
    if (ic.length >= 2 && ic.reduce((t, q) => t + alan(q), 0) > .25 * alan(r)) continue;   // tabloları çevreleyen duvar ya da ekran çerçevesi
    sec.push(r);
  }
  const orta = sec.map(alan).sort((a, b) => a - b)[sec.length >> 1], enBuyuk = Math.max(...sec.map(alan));
  // Tablonun çevresi düz duvardır: koltuk, bitki, dolap gibi çevresi desenli kutular elenir
  const duvarda = r => { const e = Math.max(4, Math.min(r[2] - r[0], r[3] - r[1]) * .07); let n = 0;
    for (let yan = 0; yan < 4; yan++) { const v = []; for (let s = .08; s < .93; s += .03) for (const m of [1, 1.5]) {
      const i = Math.round(yan < 2 ? r[0] + (r[2] - r[0]) * s : yan === 2 ? r[0] - e * m : r[2] + e * m), j = Math.round(yan > 1 ? r[1] + (r[3] - r[1]) * s : yan === 0 ? r[1] - e * m : r[3] + e * m);
      if (i < 2 || j < 2 || i > W - 3 || j > H - 3) continue; const a = (j * W + i) * 4, f = b => Math.abs(P[a] - P[b]) + Math.abs(P[a + 1] - P[b + 1]) + Math.abs(P[a + 2] - P[b + 2]); v.push(f(a + 8) + f(a + 8 * W)); }
      const deger = v.length < 8 ? -1 : v.sort((a, b) => a - b)[v.length * .6 | 0]; if (deger < 36) n++; } return n; };
  for (let i = sec.length - 1; i >= 0; i--) if (alan(sec[i]) < .24 * orta || alan(sec[i]) < .12 * enBuyuk) sec.splice(i, 1);   // eşya, desen gibi küçük kutular
  const puan = sec.map(duvarda), grup = puan.reduce((a, b) => a + b, 0) >= .36 * 4 * sec.length;   // çoğu düz duvardaysa hepsi birlikte kalır (gölgeli duvar)
  for (let i = sec.length - 1; i >= 0; i--) if (puan[i] < (grup ? 1 : 3)) sec.splice(i, 1);
  const satir = H * .12;                    // okuma sırası: üstten alta, soldan sağa
  return sec.sort((a, b) => Math.abs((a[1] + a[3]) - (b[1] + b[3])) / 2 > satir ? a[1] + a[3] - b[1] - b[3] : a[0] - b[0]).map(r => [r[0] / W, r[1] / H, (r[2] + 1) / W, (r[3] + 1) / H]).map(r => sikilastir(c, r));
}

// Kenarda duran ince ölçü çizgisini geçip tablonun gerçek sınırına oturur
function sikilastir(c, r) {
  const x0 = r[0] * c.width, y0 = r[1] * c.height, g = (r[2] - r[0]) * c.width, y = (r[3] - r[1]) * c.height, o = 300 / Math.min(g, y), D = 12, W = Math.round(g * o), H = Math.round(y * o), t = tuval(W + 2 * D, H + 2 * D), x = t.getContext('2d');
  x.imageSmoothingQuality = 'high'; x.drawImage(c, x0 - D / o, y0 - D / o, g + 2 * D / o, y + 2 * D / o, 0, 0, t.width, t.height);
  const P = x.getImageData(0, 0, t.width, t.height).data, T = t.width, sinir = Math.round(300 * .11);
  const kay = [0, 1, 2, 3].map(kn => {      // 0 üst, 1 alt, 2 sol, 3 sağ
    const L = kn < 2 ? W : H, N = kn < 2 ? t.height : t.width, renk = i => { const v = [[], [], []]; for (let s = Math.round(L * .2); s < L * .8; s += 3) { const n = ((kn === 0 ? i * T + s + D : kn === 1 ? (N - 1 - i) * T + s + D : kn === 2 ? (s + D) * T + i : (s + D) * T + N - 1 - i)) * 4; for (let k = 0; k < 3; k++) v[k].push(P[n + k]); } return v.map(a => a.sort((p, q) => p - q)[a.length >> 1]); };
    const dis = renk(3), R = Array.from({ length: D + sinir + 5 }, (_, i) => { const n = renk(i); return Math.abs(n[0] - dis[0]) + Math.abs(n[1] - dis[1]) + Math.abs(n[2] - dis[2]) > 90; });
    for (let i = D - 4; i < D + sinir; i++) if (R[i] && R[i + 1] && R[i + 2] && R[i + 3] && R[i + 4]) return i - D;
    return 0;
  });
  return [r[0] + kay[2] / o / c.width, r[1] + kay[0] / o / c.height, r[2] - kay[3] / o / c.width, r[3] - kay[1] / o / c.height];
}
// Eğik çekilmiş fotoğrafta da çalışan tek tablo araması: düz çizgileri bulur, dört kenarı en iyi destekleneni seçer
function dortgenAra(c) {
  const o = Math.min(1, 320 / Math.max(c.width, c.height)), W = Math.round(c.width * o), H = Math.round(c.height * o), k = tuval(W, H), x = k.getContext('2d');
  x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, W, H);
  const P = x.getImageData(0, 0, W, H).data, E = [new Uint8Array(W * H), new Uint8Array(W * H)], fark = (a, b) => Math.abs(P[a] - P[b]) + Math.abs(P[a + 1] - P[b + 1]) + Math.abs(P[a + 2] - P[b + 2]);
  for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const n = j * W + i, a = fark((n - 1) * 4, (n + 1) * 4), b = fark((n - W) * 4, (n + W) * 4); if (a > 40 && a >= b * .8) E[0][n] = 1; if (b > 40 && b >= a * .8) E[1][n] = 1; }
  const EG = 28, ADIM = .0125;              // eğim: ±0,35
  const cizgi = yon => {                    // yon 0: dike yakın x = a + t(y-H/2); 1: yataya yakın y = a + t(x-W/2)
    const N = yon ? H : W, L = yon ? W : H, S = 2 * EG + 1, A = new Uint16Array(N * S);
    for (let s = 1; s < L - 1; s++) for (let i = 1; i < N - 1; i++) if (E[yon][yon ? i * W + s : s * W + i]) for (let t = 0; t < S; t++) { const a = Math.round(i - (t - EG) * ADIM * (s - L / 2)); if (a >= 0 && a < N) A[a * S + t]++; }
    const l = []; for (let n = 0; n < A.length; n++) if (A[n] > L * .13) l.push([A[n], (n / S) | 0, n % S]);
    l.sort((a, b) => b[0] - a[0]); const al = [];
    for (const q of l) { if (al.length >= 20) break; if (al.every(p => Math.abs(p[1] - q[1]) > 3 || Math.abs(p[2] - q[2]) > 7)) al.push(q); }
    return al.map(q => ({ a: q[1], t: (q[2] - EG) * ADIM }));
  };
  const V = cizgi(0).sort((p, q) => p.a - q.a), Y = cizgi(1).sort((p, q) => p.a - q.a);
  const kesis = (v, h) => { const X = (v.a + v.t * (h.a - h.t * W / 2 - H / 2)) / (1 - v.t * h.t); return [X, h.a + h.t * (X - W / 2)]; };
  const destek = (p, q, yon) => { let n = 0, bos = 0, enBos = 0; for (let s = 0; s <= 50; s++) { const X = Math.round(p[0] + (q[0] - p[0]) * s / 50), Z = Math.round(p[1] + (q[1] - p[1]) * s / 50); let v = 0; for (let e = -1; e <= 1 && !v; e++) { const i = yon ? X : X + e, j = yon ? Z + e : Z; if (i >= 0 && j >= 0 && i < W && j < H) v = E[yon][j * W + i]; } if (v) { n++; bos = 0; } else enBos = Math.max(enBos, ++bos); } return enBos > 9 ? 0 : n / 51; };
  let en = null, puan = 0;
  for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) for (let m = 0; m < Y.length; m++) for (let n = m + 1; n < Y.length; n++) {
    const p = [kesis(V[i], Y[m]), kesis(V[j], Y[m]), kesis(V[j], Y[n]), kesis(V[i], Y[n])];
    if (p.some(q => q[0] < -2 || q[1] < -2 || q[0] > W + 1 || q[1] > H + 1)) continue;
    const g = Math.min(p[1][0] - p[0][0], p[2][0] - p[3][0]), y = Math.min(p[3][1] - p[0][1], p[2][1] - p[1][1]); if (g < W * .14 || y < H * .1 || g * y * 1.3 < puan) continue;
    const e = Math.max(p[1][0] - p[0][0], p[2][0] - p[3][0]) / g, f = Math.max(p[3][1] - p[0][1], p[2][1] - p[1][1]) / y; if (e > 1.8 || f > 1.8) continue;
    let az = 1; for (const [a, b, yon] of [[0, 1, 1], [3, 2, 1], [0, 3, 0], [1, 2, 0]]) { az = Math.min(az, destek(p[a], p[b], yon)); if (az < .74) break; }
    const deger = g * y * az * (1.25 - .5 * (p[0][1] + p[2][1]) / 2 / H);   // eşit adaylarda yukarıdaki: tablo duvarda, eşya aşağıdadır
    if (az >= .74 && deger > puan) { puan = deger; en = p; }
  }
  return en && en.map(q => [sinirla((q[0] + .5) / W, 0, 1), sinirla((q[1] + .5) / H, 0, 1)]);
}

/* ---------- Tablonun üstünde ya da altında yazan ölçüyü okuma (telefonda çalışır) ---------- */
let okuyucu;
const okuyucuAc = () => okuyucu ??= (async () => {
  await new Promise((ok, h) => { const s = document.createElement('script'); s.src = 'ocr/tesseract.min.js'; s.onload = ok; s.onerror = h; document.head.append(s); });
  const yol = new URL('ocr/', location.href).href, w = await Tesseract.createWorker('eng', 1, { workerPath: yol + 'worker.min.js', corePath: yol, langPath: yol });
  await w.setParameters({ tessedit_pageseg_mode: '6', tessedit_char_whitelist: '0123456789xX×.,cmCM ' });
  return w;
})().catch(e => { okuyucu = null; throw e; });
async function olcuOku(c, r, alt = 0) {     // alt 0: tablonun üstüne, 1: altına bakar; r: [x0,y0,x1,y1] (0-1)
  const w = await okuyucuAc(), [x0, y0, x1, y1] = [r[0] * c.width, r[1] * c.height, r[2] * c.width, r[3] * c.height], g = x1 - x0;
  const yer = Math.floor(alt ? c.height - y1 - 2 : y0), denenen = new Set(); if (yer < 10) return null;
  for (const pay of [.22, .32, .14]) {
    let h = Math.min(yer, Math.round(Math.max(24, Math.min(g, y1 - y0) * pay)));
    let ust = alt ? y1 + 2 : y0 - h;          // şerit resimden taşmaz; aynı şerit yinelenecekse ölçü çizgisi dışarıda bırakılır
    if (denenen.has(h)) { const kes = Math.round(h * .16 * denenen.size); denenen.add(-h * denenen.size); h -= kes; if (alt) ust += kes; } else denenen.add(h);
    const kat = Math.max(1, Math.min(4, 110 / h * 1.6));
    const t = tuval(Math.round(g * 1.04 * kat) + 40, Math.round(h * kat) + 40), x = t.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, t.width, t.height);
    x.imageSmoothingQuality = 'high'; x.filter = 'none'; x.drawImage(c, x0 - g * .02, ust, g * 1.04, h, 20, 20, t.width - 40, t.height - 40);
    const m = (await w.recognize(t)).data.text, b = olcuBul(m.replace(/,(?=\d{2})/g, ' '));
    if (b && b.en && b.boy && b.en >= 5 && b.boy >= 5 && Math.max(b.en, b.boy) / Math.min(b.en, b.boy) < 5) return b;
  }
  return null;
}

// Kenarda sayfanın zemininden kalan ince, düz renkli çizgiyi bulur. Kalın düz kenar posterin kendi boşluğudur, ona dokunmaz.
function inceKenar(t) {
  const N = 400, c = tuval(N, N), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(t, 0, 0, N, N);
  const P = x.getImageData(0, 0, N, N).data, enCok = 14;
  const kes = [0, 1, 2, 3].map(kn => {      // üst, sağ, alt, sol
    const sira = i => { const o = [0, 0, 0], v = []; for (let s = 20; s < N - 20; s += 3) { const [X, Y] = kn === 0 ? [s, i] : kn === 1 ? [N - 1 - i, s] : kn === 2 ? [s, N - 1 - i] : [i, s], q = (Y * N + X) * 4; v.push([P[q], P[q + 1], P[q + 2]]); for (let r = 0; r < 3; r++) o[r] += P[q + r]; } return { o: o.map(a => a / v.length), v }; };
    const ilk = sira(1).o, benzer = i => { const { v } = sira(i); return v.filter(p => Math.max(...p.map((a, r) => Math.abs(a - ilk[r]))) < 40).length / v.length; };
    if (benzer(1) < .9) return 0;
    let i = 2; while (i <= enCok && benzer(i) > .12) i++;
    return i > enCok ? 0 : (i + 1) / N;
  });
  const [u, g, a, l] = kes; if (!(u || g || a || l)) return null;
  return [[l, u], [1 - g, u], [1 - g, 1 - a], [l, 1 - a]];
}
// Çıkarılan resmin kenarında asıl duvardan ince, eğik bir şerit kalmışsa sınırı bulur (birim karede dört köşe ya da null).
// Yalnızca eğik şerit kırpılır: posterin kendi çizdiği düz kenarlık resme paraleldir ve korunur.
function seritBul(t) {
  const N = 320, c = tuval(N, N), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(t, 0, 0, N, N);
  const P = x.getImageData(0, 0, N, N).data, L = [], n = 48;
  for (let kn = 0; kn < 4; kn++) {          // 0 üst, 1 sağ, 2 alt, 3 sol; s kenar boyunca, i içeri
    const al = (s, i, r) => { const [X, Y] = kn === 0 ? [s, i] : kn === 1 ? [N - 1 - i, s] : kn === 2 ? [s, N - 1 - i] : [i, s]; return P[(Y * N + X) * 4 + r]; };
    const G = Array.from({ length: n }, (_, k) => { const s = Math.round((.06 + .88 * k / (n - 1)) * (N - 1)), v = new Float32Array(60); for (let i = 3; i < 58; i++) { let t = 0; for (let r = 0; r < 3; r++) t += al(s, i + 2, r) - al(s, i - 2, r); v[i] = t; } return v; });
    let en = null;
    for (let a = 4; a < 25; a++) for (let b = 4; b < 25; b++) {
      let ar = 0, ek = 0, top = 0; for (let k = 0; k < n; k++) { const i = Math.round(a + (b - a) * (.06 + .88 * k / (n - 1))); let v = G[k][i]; for (const j of [i - 1, i + 1]) if (Math.abs(G[k][j]) > Math.abs(v)) v = G[k][j]; if (v > 15) ar++; else if (v < -15) ek++; top += Math.min(90, Math.abs(v)); }
      const o = Math.max(ar, ek) / n, puan = o + top / n / 600; if (o >= .7 && (!en || puan > en.puan)) en = { a, b, puan };
    }
    L.push(en);
  }
  const var_ = L.filter(Boolean); if (var_.length < 3 || !var_.some(l => Math.abs(l.a - l.b) >= 12)) return null;
  const [u, g, a, l] = L.map(q => q ? [q.a / N, q.b / N] : [0, 0]);
  const kes = (yat, dik) => { let X = 0, Y = 0; for (let i = 0; i < 6; i++) { Y = yat(X); X = dik(Y); } return [X, Y]; };   // yatay ve dikey sınırın kesişimi
  const U = X => u[0] + (u[1] - u[0]) * X, A = X => 1 - a[0] - (a[1] - a[0]) * X, S_ = Y => l[0] + (l[1] - l[0]) * Y, G_ = Y => 1 - g[0] - (g[1] - g[0]) * Y;
  return [kes(U, S_), kes(U, G_), kes(A, G_), kes(A, S_)];
}

/* ---------- Bulunan tabloları gösterme, düzeltme ve ekleme ---------- */
let C = null;                               // {c, oge:[{dis, sec, en, boy, durum, resim, pay, renk}]}
const dortKose = r => [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
function ogeYap(c, dis, ic) {
  const px = dis.map(q => [q[0] * c.width, q[1] * c.height]), b = ic ? null : cerceveBul(c, px), o = { dis, sec: true, pay: 0, renk: 'siyah' };
  const uz = (p, i, j) => Math.hypot((p[i][0] - p[j][0]) * c.width, (p[i][1] - p[j][1]) * c.height);
  o.ic = ic || (b ? icKose(c, px, b) : dis);
  o.pay = Math.max(0, 1 - uz(o.ic, 0, 1) / uz(dis, 0, 1)) / 2; if (o.pay < .015) o.pay = 0;
  if (o.pay) {                              // çerçevenin rengi: kenar bantlarının ortasından
    const x = c.getContext('2d'), n = []; for (let s = .2; s <= .8; s += .05) for (const [i, j] of [[0, 1], [1, 2], [2, 3], [3, 0]]) { const f = (p, e) => p[i][e] + (p[j][e] - p[i][e]) * s, d = x.getImageData(Math.round((f(dis, 0) + f(o.ic, 0)) / 2 * c.width), Math.round((f(dis, 1) + f(o.ic, 1)) / 2 * c.height), 1, 1).data; n.push([d[0], d[1], d[2]]); }
    const orta = [0, 1, 2].map(r => n.map(v => v[r]).sort((a, b) => a - b)[n.length >> 1]);
    o.orta = orta; const say = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), uzak = k => Math.hypot(...say(RENK[k].css).map((v, i) => v - orta[i]));
    o.renk = Object.keys(RENK).sort((a, b) => uzak(a) - uzak(b))[0];
  }
  if (o.pay && Math.min(...o.orta) > 205) { o.ic = dis; o.pay = 0; }   // beyaz kenar çerçeve değil, posterin kendi boşluğudur
  const kes = p => duzelt(c, p.map(q => [q[0] * c.width, q[1] * c.height])); let t = kes(o.ic); if (!t && !ic) { o.ic = dis; o.pay = 0; t = kes(dis); } if (!t) return null;
  for (let n = 0, sr; !ic && n < 3 && (sr = (!n && seritBul(t)) || inceKenar(t)); n++) {                                 // şeridi köşelere yansıtıp yeniden kes
    const M = kareden(o.ic.map(q => [q[0] * c.width, q[1] * c.height])), yeni = sr.map(([u, v]) => { const w = M[6] * u + M[7] * v + 1; return [(M[0] * u + M[1] * v + M[2]) / w / c.width, (M[3] * u + M[4] * v + M[5]) / w / c.height]; }), y = kes(yeni);
    if (!y) break; if (!o.pay) o.dis = dis = yeni; o.ic = yeni; t = y;
  }
  o.ham = t.width; o.resim = netlestir(t).toDataURL('image/jpeg', .94); o.oran = uz(dis, 1, 2) / uz(dis, 0, 1);
  o.kutu = [Math.min(...dis.map(q => q[0])), Math.min(...dis.map(q => q[1])), Math.max(...dis.map(q => q[0])), Math.max(...dis.map(q => q[1]))];
  return o;
}
async function cokluAc(c, kutular) {
  C = { c, oge: kutular.map(r => ogeYap(c, dortKose(r))).filter(Boolean) }; const bu = C;
  const cer = C.oge.filter(o => o.pay), say = r => cer.filter(o => o.renk === r).length, cok = Object.keys(RENK).sort((a, b) => say(b) - say(a))[0];
  if (cer.length > 2 && say(cok) >= cer.length * .6) cer.forEach(o => o.renk = cok);   // takımın çerçeveleri aynıdır
  $('cokluImg').src = c.toDataURL('image/jpeg', .85); tahminEt(); git('coklu'); $('cokluDurum').textContent = 'Tabloların üstündeki ölçüler okunuyor.';
  try {
    for (const alt of [0, 1]) {             // ölçüler üstte yazmıyorsa hepsi için altta aranır
      for (const o of [...C.oge]) { await ogeOku(bu, o, alt); if (C !== bu) return; tahminEt(); cokluCiz(); }
      if (bu.oge.some(o => o.durum === 'okundu')) { bu.alt = alt; break; }
    }
    const okunan = bu.oge.filter(o => o.durum === 'okundu').length;   // çoğunda ölçü yazıyorsa yazmayan büyük olasılıkla tablo değildir
    if (okunan >= 3 && okunan >= bu.oge.length * .7) bu.oge = bu.oge.filter(o => o.durum !== 'tahmin');
  } catch { }
  bu.okundu = true; if (C === bu) cokluCiz();
}
async function ogeOku(bu, o, alt = bu.alt) {
  const b = await olcuOku(bu.c, o.kutu, alt); if (!b || o.durum === 'elle') return;
  [o.en, o.boy] = Math.abs(Math.log(b.boy / b.en / o.oran)) <= Math.abs(Math.log(b.en / b.boy / o.oran)) ? [b.en, b.boy] : [b.boy, b.en]; o.durum = 'okundu';
}
const gen = o => (o.kutu[2] - o.kutu[0]) * C.c.width;
function tahminEt() {                       // ölçüsü yazmayanlar, yazanlara göre oranlanır
  const bilinen = C.oge.filter(o => o.durum === 'okundu' || o.durum === 'elle').map(o => o.en / gen(o)).sort((a, b) => a - b);
  const kat = bilinen.length ? bilinen[bilinen.length >> 1] : 40 / Math.max(...C.oge.map(gen));
  for (const o of C.oge) if (!o.durum || o.durum === 'tahmin') { o.en = Math.max(5, Math.round(gen(o) * kat)); o.boy = Math.max(5, Math.round(o.en * o.oran)); o.durum = 'tahmin'; }
}
function cokluYaz() {
  const n = C.oge.filter(o => o.sec).length, t = C.oge.filter(o => o.sec && o.durum === 'tahmin').length;
  $('cokluBaslik').textContent = `${C.oge.length} tablo bulundu`; $('cokluAs').textContent = `Duvara as (${n})`; $('cokluAs').disabled = $('cokluEkle').disabled = !n;
  if (C.okundu) $('cokluDurum').textContent = t ? `${t} tablonun ölçüsü tahmini. Kontrol edip düzelt.` : 'Ölçüler hazır. İstemediğin tabloya resimde dokunup çıkar.';
}
function cokluCiz() {
  const alan = $('cokluAlan'), W = alan.clientWidth, H = alan.clientHeight, o = Math.min(W / C.c.width, H / C.c.height), g = C.c.width * o, y = C.c.height * o, sx = (W - g) / 2, sy = (H - y) / 2;
  Object.assign($('cokluImg').style, { left: sx + 'px', top: sy + 'px', width: g + 'px', height: y + 'px' });
  alan.querySelectorAll('.kutu').forEach(e => e.remove());
  C.oge.forEach((q, i) => {
    const b = document.createElement('button'), n = document.createElement('span'); b.className = 'kutu'; n.textContent = i + 1; b.append(n); b.setAttribute('aria-pressed', q.sec); b.setAttribute('aria-label', `Tablo ${i + 1}`);
    b.style.cssText = `left:${sx + q.kutu[0] * g}px;top:${sy + q.kutu[1] * y}px;width:${(q.kutu[2] - q.kutu[0]) * g}px;height:${(q.kutu[3] - q.kutu[1]) * y}px`;
    b.onclick = () => { q.sec = !q.sec; cokluCiz(); }; alan.append(b);
  });
  if (!$('cokluListe').contains(document.activeElement) || document.activeElement.tagName !== 'INPUT') $('cokluListe').replaceChildren(...C.oge.map((q, i) => {
    const s = document.createElement('div'), n = document.createElement('b'), im = new Image(), d = document.createElement('small'), z = document.createElement('button'); s.className = 'oge'; s.classList.toggle('kapali', !q.sec);
    n.textContent = i + 1; im.src = q.resim; im.alt = `Tablo ${i + 1}`; d.textContent = q.durum === 'okundu' ? 'Resimden okundu' : q.durum === 'elle' ? 'Sen yazdın' : 'Tahmini';
    if (q.durum === 'tahmin') d.className = 'tahmini';
    const kutu = (alan, ad) => { const e = document.createElement('input'); e.inputMode = 'decimal'; e.value = yazi(q[alan]); e.setAttribute('aria-label', `Tablo ${i + 1} ${ad} cm`); e.oninput = () => { const v = sayi(e.value); if (v) { q[alan] = v; q.durum = 'elle'; d.textContent = 'Sen yazdın'; d.className = ''; cokluYaz(); } }; return e; };
    const olculer = document.createElement('div'); olculer.className = 'olculer'; olculer.append(kutu('en', 'en'), '×', kutu('boy', 'boy'), 'cm', d);
    z.className = 'duz'; z.textContent = 'Düzelt'; z.onclick = () => kirpAc({ c: C.c, k: q.ic.map(p => [...p]), dis: q.dis.map(p => [...p]), ic: q.pay ? 1 : 0, oge: i });
    s.append(n, im, olculer, z); return s;
  }));
  cokluYaz();
}
$('kutuEkle').onclick = () => kirpAc({ c: C.c, k: [[.3, .3], [.7, .3], [.7, .7], [.3, .7]], ic: 0, oge: -1 });
$('tekTablo').onclick = () => { const c = C.c; C = null; tekEkle(c); };
function ogeKaydet() {                      // köşe ekranından dönüş
  const o = ogeYap(K.c, (K.ic ? K.dis : K.k).map(q => [...q]), K.k.map(q => [...q])), eski = C.oge[K.oge], bu = C;
  if (!o) return bildir('Köşeler birbirine karışmış. Her yuvarlağı kendi köşesine koy.');
  if (eski) { if (eski.durum !== 'tahmin') Object.assign(o, { en: eski.en, boy: eski.boy, durum: eski.durum }); C.oge[K.oge] = o; } else C.oge.push(o);
  K = null; tahminEt(); git('coklu');
  if (o.durum === 'tahmin') ogeOku(bu, o).then(() => { if (C === bu) { tahminEt(); if (!$('coklu').hidden) cokluCiz(); } }).catch(() => { });
}
// Yazan ölçü çerçeve dahil dış ölçüdür; çerçeve ayıklandıysa benzeri takılır ve toplam ölçü korunur
function ogeOlcu(o) {
  const k = o.pay ? Math.max(.5, Math.min(Math.min(o.en, o.boy) / 5, Math.round(o.pay * o.en * 2) / 2)) : 0, en = Math.round((o.en - 2 * k) * 10) / 10, boy = Math.round((o.boy - 2 * k) * 10) / 10;
  return { resim: o.resim, ham: o.ham, asil: null, oran: boy / en, en, boy, cerceve: k ? (k < 1.5 ? 'ince' : 'duz') : 'yok', renk: o.renk, kalinlik: k || 3, derinlik: 2, ince: 1 };
}
/* Tek tablo: kendiliğinden çıkarılır ve doğrudan eklenir */
let kaynak = null;                          // son eklenen tablonun asıl resmi, kırpmayı düzeltmek için
// Dörtgenin üst ya da alt kenarı, tam ekran açılmış resmin siyah/beyaz zeminle sınırı mı? (hemen dışındaki satır baştan başa düz)
function zeminde(c, d) {
  const x = c.getContext('2d');
  return [[Math.min(d[0][1], d[1][1]), -1], [Math.max(d[2][1], d[3][1]), 1]].some(([v, yon]) => {
    const y = Math.round(v * c.height + yon * c.height * .008); if (y < 0 || y >= c.height) return false;
    const P = x.getImageData(0, y, c.width, 1).data; let en = 255, cok = 0; for (let i = 1; i < P.length; i += 4) { if (P[i] < en) en = P[i]; if (P[i] > cok) cok = P[i]; }
    return cok - en < 10;
  });
}
async function tekEkle(c, bilgi, kutu) {
  const ara = dortgenAra(c); let aday = ara;
  if (kutu && (kutu[2] - kutu[0]) * (kutu[3] - kutu[1]) > .025) {   // iki yöntem aynı tabloyu gösteriyorsa eğimi de bilen, yoksa duvardaki kutu
    const m = e => (ara[0][e] + ara[1][e] + ara[2][e] + ara[3][e]) / 4, al = ara && ara.reduce((t, a, i) => t + a[0] * ara[(i + 1) % 4][1] - ara[(i + 1) % 4][0] * a[1], 0) / 2;
    if (!ara || m(0) < kutu[0] || m(0) > kutu[2] || m(1) < kutu[1] || m(1) > kutu[3] || al < .7 * (kutu[2] - kutu[0]) * (kutu[3] - kutu[1]) || (al > 1.06 * (kutu[2] - kutu[0]) * (kutu[3] - kutu[1]) && zeminde(c, ara))) aday = dortKose(kutu);
  }
  const o = (aday && ogeYap(c, aday)) || ogeYap(c, dortgenBul(c) || otoKose(c)) || ogeYap(c, dortKose([0, 0, 1, 1]));
  olcuYerlestir(o, bilgi?.en ? bilgi : null);
  const t = { id: 'k' + Date.now(), ad: bilgi?.ad || 'Tablo ' + (tablolar.length + 1), ...ogeOlcu(o) };
  tablolar.unshift(t); kaynak = { id: t.id, c, o }; await tabloKaydet(t); navigator.storage?.persist?.();
  detayAc(t);
  if (bilgi?.en) return bildir(`Tablo çıkarıldı. Ölçü sayfadan alındı: ${yazi(o.en)} × ${yazi(o.boy)} cm. Kontrol et.`);
  bildir('Tablo çıkarıldı. Şimdi gerçek ölçüsünü cm olarak yaz.');
  const ilk = t.en + '/' + t.boy;           // ölçü resimde yazıyorsa arka planda okunur
  try { const b = await olcuOku(c, o.kutu, 0) || await olcuOku(c, o.kutu, 1); if (b && ilk === t.en + '/' + t.boy && tablolar.includes(t)) { olcuYerlestir(o, b); const { en, boy, oran, kalinlik } = ogeOlcu(o); Object.assign(t, { en, boy, oran }, t.cerceve === 'yok' ? {} : { kalinlik }); tabloKaydet(t); if (acik === t && !$('detay').hidden) { detayAc(t); bildir(`Resimde ölçü okundu: ${yazi(o.en)} × ${yazi(o.boy)} cm.`); } } } catch { }
}
function olcuYerlestir(o, b) {              // 70x100 / 100x70 yazımı resmin yönüne göre seçilir
  if (!b) { o.en = o.oran > 1 ? 50 : 70; o.boy = Math.round(o.en * o.oran * 10) / 10; return; }
  [o.en, o.boy] = Math.abs(Math.log(b.boy / b.en / o.oran)) <= Math.abs(Math.log(b.en / b.boy / o.oran)) ? [b.en, b.boy] : [b.boy, b.en];
}
$('kirpDuzelt').onclick = () => { const { c, o } = kaynak; kirpAc({ c, k: o.ic.map(q => [...q]), dis: o.dis.map(q => [...q]), ic: o.pay ? 1 : 0, tablo: acik }); };
function tekDuzelt() {
  const o = ogeYap(K.c, (K.ic ? K.dis : K.k).map(q => [...q]), K.k.map(q => [...q])), t = K.tablo;
  if (!o) return bildir('Köşeler birbirine karışmış. Her yuvarlağı kendi köşesine koy.');
  olcuYerlestir(o, null); const e = kaynak.o; if (e.en) { o.en = e.en; o.boy = Math.abs(o.oran / e.oran - 1) < .08 ? e.boy : Math.round(e.en * o.oran * 10) / 10; }
  Object.assign(t, ogeOlcu(o)); kaynak.o = o; K = null; tabloKaydet(t); detayAc(t);
}
async function cokluKaydet() {
  const an = Date.now(), sec = C.oge.filter(o => o.sec), yeni = sec.map((o, i) => ({ id: `k${an}-${String(99 - i)}`, ad: 'Tablo ' + (tablolar.length + i + 1), ...ogeOlcu(o) }));
  tablolar.unshift(...yeni); for (const t of yeni) await tabloKaydet(t); navigator.storage?.persist?.();
  return { yeni, sec };
}
let mesgul = false;
const tekSefer = is => async () => { if (mesgul) return; mesgul = true; try { await is(); } finally { mesgul = false; } };
$('cokluEkle').onclick = tekSefer(async () => { const { yeni } = await cokluKaydet(); C = null; git('liste'); bildir(`${yeni.length} tablo eklendi.`); });
$('cokluAs').onclick = tekSefer(async () => {
  if (D.asili.length && confirm('Duvarda asılı tablolar var. Yeniler asılmadan önce onlar kaldırılsın mı?')) D.asili = [];
  const { yeni, sec } = await cokluKaydet();
  // Resimdeki düzen korunur: aralıklar, en çok yer isteyen tabloya göre ölçeklenir ki çakışma olmasın
  const G = C.c.width, Y = C.c.height, s = Math.max(...sec.map(o => Math.max(o.en / ((o.kutu[2] - o.kutu[0]) * G), o.boy / ((o.kutu[3] - o.kutu[1]) * Y))));
  const m = sec.map(o => [(o.kutu[0] + o.kutu[2]) / 2 * G * s, (o.kutu[1] + o.kutu[3]) / 2 * Y * s]), uc = (e, y) => [Math.min(...sec.map((o, i) => m[i][e] - o[y] / 2)), Math.max(...sec.map((o, i) => m[i][e] + o[y] / 2))];
  const [a, b] = uc(0, 'en'), [u, v] = uc(1, 'boy'), dx = D.en / 2 - (a + b) / 2, dy = Math.max((v - u) / 2 + 5, D.boy * .42) - (u + v) / 2;
  yeni.forEach((t, i) => D.asili.push({ id: t.id, x: m[i][0] + dx, y: m[i][1] + dy })); secili = D.asili.length - 1;
  C = null; duvarKaydet(); git('duvar'); if (b - a > D.en || v - u > D.boy) bildir('Bu düzen yazdığın duvardan büyük. Duvar ölçüsünü kontrol et.');
});

/* ---------- Duvarda "+": istediğin kadar tablo seç ---------- */
const secim = new Set();
$('arti').onclick = () => { secim.clear(); seciciCiz(); $('secici').hidden = false; };
$('seciciKapat').onclick = () => { $('secici').hidden = true; };
$('seciciLink').onclick = () => $('linkAc').click();
function seciciCiz() {
  $('seciciListe').replaceChildren(...tablolar.map(t => {
    const b = document.createElement('button'), y = document.createElement('div'), o = document.createElement('small'), n = D.asili.filter(a => a.id === t.id).length; b.className = 'kart sec'; y.className = 'yer'; y.append(tabloEl(t, sigdir(t, 78, 78)));
    o.textContent = `${yazi(t.en + 2 * kenar(t))} × ${yazi(t.boy + 2 * kenar(t))}` + (n ? ', asılı' : ''); b.setAttribute('aria-label', t.ad); b.setAttribute('aria-pressed', secim.has(t.id));
    b.append(y, o); b.onclick = () => { secim.has(t.id) ? secim.delete(t.id) : secim.add(t.id); b.setAttribute('aria-pressed', secim.has(t.id)); seciciYaz(); }; return b;
  }));
  $('seciciBos').hidden = tablolar.length > 0; seciciYaz();
}
const seciciYaz = () => { $('seciciAs').disabled = !secim.size; $('seciciAs').textContent = secim.size ? `Duvara as (${secim.size})` : 'Tablo seç'; };
$('seciciAs').onclick = () => { for (const t of tablolar) if (secim.has(t.id)) duvaraEkle(t.id); $('secici').hidden = true; duvarCiz(); duvarKaydet(); };
function duvaraEkle(id) {                   // duvarın ortasına en yakın boş yere asar
  const t = tabloBul(id), w = t.en / 2 + kenar(t), h = t.boy / 2 + kenar(t), dolu = D.asili.map(a => { const q = tabloBul(a.id); return q && [a.x, a.y, q.en / 2 + kenar(q), q.boy / 2 + kenar(q)]; }).filter(Boolean), X = D.en / 2, Y = D.boy * .42;
  let en = null, puan = Infinity;
  for (let x = Math.min(w, X); x <= Math.max(D.en - w, X); x += 2.5) for (let y = Math.min(h, Y); y <= Math.max(D.boy - h, Y); y += 2.5) {
    const p = Math.hypot(x - X, (y - Y) * 1.6); if (p < puan && dolu.every(q => Math.abs(q[0] - x) >= q[2] + w + 5 || Math.abs(q[1] - y) >= q[3] + h + 5)) { puan = p; en = [x, y]; }
  }
  const [x, y] = !dolu.length ? [X, Y] : en || [X, Y]; if (!en && dolu.length) bildir('Duvarda boş yer kalmadı, üst üste geldi. Sürükleyerek ayır.');
  D.asili.push({ id, x, y }); secili = D.asili.length - 1;
}
$('duvarAr').onclick = () => {
  if (!D.asili.length) return bildir('Önce duvara tablo as.');
  const img = [...$('asili').children].map(e => e.querySelector('.ic img')), n = D.asili.length;
  arAc(() => arDosya(D.asili.map((a, i) => ({ t: tabloBul(a.id), img: img[i], x: a.x, y: -a.y })), n > 9 ? 640 : n > 3 ? 1280 : n > 1 ? 1800 : 2400));
};
