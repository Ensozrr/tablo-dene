/* ---------- Duvar fotoğrafındaki ışığa uyum ----------
   Duvarın kendi parlaklık ve renk değişimi ölçülür; tablo aynı ışığı alır, gölgesi ışığın tersine düşer. */
let ORTAM = null, ortamNo = 0;
const yumusak = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const parlak = (r, g, b) => .3 * r + .59 * g + .11 * b;

function kutuBulanik(a, W, H, r) {          // iki geçişli kutu bulanıklığı, kenarda taşma yok
  let s = a;
  for (let gecis = 0; gecis < 2; gecis++) for (const yatay of [true, false]) {
    const c = new Float32Array(W * H), N = yatay ? W : H, L = yatay ? H : W, ad = yatay ? 1 : W, sat = yatay ? W : 1;
    for (let l = 0; l < L; l++) {
      const b = l * sat; let t = 0, n = 0;
      for (let i = 0; i < Math.min(r, N); i++) { t += s[b + i * ad]; n++; }
      for (let i = 0; i < N; i++) { if (i + r < N) { t += s[b + (i + r) * ad]; n++; } if (i - r - 1 >= 0) { t -= s[b + (i - r - 1) * ad]; n--; } c[b + i * ad] = t / n; }
    }
    s = c;
  }
  return s;
}
const ortaDeger = (l, o = .5) => l.length ? l.sort((a, b) => a - b)[Math.min(l.length - 1, l.length * o | 0)] : 0;

function ortamHesapla(im, kose) {           // kose: ölçüsü verilen duvar (0-1) ya da null
  const o = 256 / Math.max(im.naturalWidth, im.naturalHeight), W = Math.round(im.naturalWidth * o), H = Math.round(im.naturalHeight * o), N = W * H;
  const buyuk = tuval(W * 4, H * 4), bx = buyuk.getContext('2d', { willReadFrequently: true }); bx.imageSmoothingQuality = 'high'; bx.drawImage(im, 0, 0, W * 4, H * 4);
  const k = tuval(W, H), x = k.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(buyuk, 0, 0, W, H);
  const P = x.getImageData(0, 0, W, H).data, R = [0, 1, 2].map(() => new Float32Array(N)), Y = new Float32Array(N);
  for (let i = 0; i < N; i++) { for (let c = 0; c < 3; c++) R[c][i] = P[i * 4 + c] / 255; Y[i] = parlak(R[0][i], R[1][i], R[2][i]); }
  const icinde = (i, j) => { if (!kose) return j < H * .8; const px = (i + .5) / W, py = (j + .5) / H; return kose.every((a, n) => { const b = kose[(n + 1) % 4]; return (b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0]) >= 0; }); };
  const duz = i => { const a = Y[i]; return Math.abs(a - Y[Math.min(N - 1, i + 1)]) + Math.abs(a - Y[Math.min(N - 1, i + W)]) < .035; };
  const alan = []; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (icinde(i, j)) alan.push(j * W + i);

  // Duvarın rengi: düz bölgelerde en sık görülen renk tonu
  const ton = i => { const t = R[0][i] + R[1][i] + R[2][i] + .03; return [R[0][i] / t, R[1][i] / t]; }, B = 64, kova = new Float32Array(B * B);
  for (const i of alan) if (Y[i] > .1 && Y[i] < .985 && duz(i)) { const [a, b] = ton(i); kova[(b * B | 0) * B + (a * B | 0)] += .3 + Y[i]; }
  const kv = kutuBulanik(kova, B, B, 1); let en = 0; for (let i = 0; i < B * B; i++) if (kv[i] > kv[en]) en = i;
  const ta = (en % B + .5) / B, tb = ((en / B | 0) + .5) / B, uzak = i => { const [a, b] = ton(i); return Math.hypot(a - ta, b - tb); };
  let duvar = alan.filter(i => uzak(i) < .035 && Y[i] > .08); if (duvar.length < 60) duvar = alan.length ? alan : [...Y.keys()];
  const esik = ortaDeger(duvar.map(i => Y[i]), .8), ust = duvar.filter(i => Math.abs(Y[i] - esik) < .05);
  const ref = [0, 1, 2].map(c => Math.max(.05, ust.reduce((t, i) => t + R[c][i], 0) / ust.length));

  // Bu fotoğrafta beyaz bir kâğıt nasıl görünürdü?
  const doygun = 1 - Math.min(...ref) / Math.max(...ref), yR = parlak(...ref), p97 = ortaDeger([...Y], .97), p1 = ortaDeger([...Y], .01);
  const beyazDuvar = yumusak(.42, .16, doygun) * yumusak(.5, .92, yR / Math.max(.05, p97));
  const m6 = [0, 1, 2].map(c => { let t = 0; for (let i = 0; i < N; i++) if (Y[i] < .97) t += R[c][i] ** 6; return (t / N) ** (1 / 6) + .01; }), mx = Math.max(...m6);
  const foto = m6.map(v => (v / mx * .55 + .45) * Math.min(.97, p97)), dMax = Math.max(...ref), duvarB = ref.map(v => Math.min(1, (v * .8 + dMax * .2) * 1.05));
  const beyaz = foto.map((v, c) => Math.max(.12, v + (duvarB[c] - v) * beyazDuvar));

  // Işık haritası: duvarın her noktası, duvarın genel rengine göre ne kadar aydınlık (eşyalar sayılmaz)
  let w = new Float32Array(N);
  for (let i = 0; i < N; i++) { const r = Y[i] / yR; w[i] = yumusak(.075, .035, uzak(i)) * yumusak(.22, .34, r) * yumusak(1.7, 1.4, r); }
  const e = new Float32Array(N); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let v = 1; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const q = (j + b) * W + i + a; if (i + a >= 0 && i + a < W && j + b >= 0 && j + b < H) v = Math.min(v, w[q]); } e[j * W + i] = v; }
  w = e;
  const oranli = r => { const pay = kutuBulanik(w, W, H, r); return { pay, k: R.map((K, c) => { const u = new Float32Array(N); for (let i = 0; i < N; i++) u[i] = K[i] / ref[c] * w[i]; const b = kutuBulanik(u, W, H, r); for (let i = 0; i < N; i++) b[i] = pay[i] > .002 ? b[i] / pay[i] : 1; return b; }) }; };
  const ince = oranli(1), orta = oranli(5), genis = oranli(22);
  const oynak = ortaDeger(duvar.filter(i => ince.pay[i] > .6).map(i => Math.abs(ince.k[1][i] - orta.k[1][i])), .6), desenli = yumusak(.03, .07, oynak);   // tuğla, desenli kâğıt: deseni tabloya basma
  const harita = [0, 1, 2].map(c => { const s = new Float32Array(N); for (let i = 0; i < N; i++) { const g = genis.k[c][i], m = g + (orta.k[c][i] - g) * yumusak(.15, .6, orta.pay[i]); s[i] = m + (ince.k[c][i] - m) * yumusak(.5, .95, ince.pay[i]) * (1 - desenli); } return s; });

  // Desenli kâğıtta koyu desen gölge sayılmasın: genel seviye duvarın ortancasına göre, fotoğraftaki en açık tonu aşmadan yükseltilir
  const ortanca = Math.max(.6, Math.min(1, ortaDeger(duvar.map(i => genis.k[1][i])))), yB = parlak(...beyaz), art = Math.max(1, Math.min(1 / ortanca * 1.1, Math.max(yB, p97 * 1.15) / yB));
  for (let c = 0; c < 3; c++) beyaz[c] = Math.min(1, beyaz[c] * art);

  // Işığın yönü: duvarın aydınlık tarafı; belirgin değilse yukarıdan
  let s0 = 0, sx = 0, sy = 0, sz = 0, xx = 0, yy = 0, xy = 0, xz = 0, yz = 0;
  for (const i of duvar) { const X = (i % W) / W - .5, Z = ((i / W | 0) - H / 2) / W, v = genis.k[1][i]; s0++; sx += X; sy += Z; sz += v; xx += X * X; yy += Z * Z; xy += X * Z; xz += X * v; yz += Z * v; }
  const A = xx - sx * sx / s0, Bz = yy - sy * sy / s0, Cx = xy - sx * sy / s0, E = xz - sx * sz / s0, F = yz - sy * sz / s0, det = A * Bz - Cx * Cx;
  let gx = det > 1e-6 ? (E * Bz - F * Cx) / det : 0, gy = det > 1e-6 ? (F * A - E * Cx) / det : 0;
  const guc = Math.min(1, Math.hypot(gx, gy) / .3), b = Math.hypot(gx, gy) || 1; gx = gx / b * guc; gy = Math.min(.45, gy / b * guc);
  const yon = [gx * .95, gy * .7 - .62 * (1 - .45 * guc)];

  // Fotoğrafın kumlanması: düz duvarda komşu noktaların farkı
  const G = bx.getImageData(0, 0, W * 4, H * 4).data, f = []; for (let n = 0; n < duvar.length; n += 7) { const i = duvar[n]; if (w[i] < .8) continue; const q = ((i / W | 0) * 4 + 1) * W * 4 * 4 + ((i % W) * 4 + 1) * 4; f.push(Math.abs(G[q + 1] - G[q + 5])); }
  return { W, H, harita, beyaz, yon, siyah: Math.min(.055, p1 * .5), kum: Math.min(7, ortaDeger(f, .5) * .85 * (1 - desenli)), duvar: ref, bilgi: { beyazDuvar, doygun, desenli, guc, ortanca, art, p97 } };
}
// Fotoğraf ya da duvar köşeleri değiştiyse yeniden ölçer; hazır olunca hazir() çağrılır
function ortamAl(hazir) {
  if (!D.foto) { ORTAM = null; return null; }
  const kose = D.olculu && !D.parca ? D.kose : null, iz = JSON.stringify(kose);
  if (ORTAM && ORTAM.foto === D.foto && ORTAM.iz === iz) return ORTAM;
  const no = ++ortamNo, foto = D.foto;
  resimYukle(foto).then(im => { if (no !== ortamNo || D.foto !== foto) return; ORTAM = { ...ortamHesapla(im, kose), foto, iz }; hazir(); }).catch(() => { });
  return ORTAM && ORTAM.foto === foto ? ORTAM : null;
}
const isikYonu = () => D.isik ? [D.isik.x, D.isik.y] : ORTAM ? ORTAM.yon : [0, -.62];

const resimDepo = new Map();                // sürüklerken ve yeniden çizerken resim titremesin
function resimHazir(src, is) {
  const v = resimDepo.get(src); if (v) return is(v);
  resimYukle(src).then(i => { if (resimDepo.size > 40) resimDepo.clear(); resimDepo.set(src, i); is(i); }).catch(() => { });
}
let kumDoku;
function kumlu() {
  if (kumDoku) return kumDoku; const c = kumDoku = tuval(160, 160), x = c.getContext('2d'), d = x.createImageData(160, 160);
  for (let i = 0; i < d.data.length; i += 4) { const v = (Math.random() + Math.random() + Math.random() - 1.5) * 2; d.data[i] = d.data[i + 1] = d.data[i + 2] = v > 0 ? 255 : 0; d.data[i + 3] = Math.abs(v) * 85; }
  x.putImageData(d, 0, 0); return c;
}
// tablo3d ile yapılmış gövdeyi odanın ışığına uydurur; dönen işlev tablo taşındıkça çağrılır
function isikla(el, t, a, U) {
  const [golge, ust, alt, sol, sag, on] = el.children, k = kenar(t), g = (t.en + 2 * k), y = (t.boy + 2 * k), d = derin(t) * U;
  const kat = Math.max(1, Math.min(devicePixelRatio || 1, 1 / S.o, 1600 / Math.max(g, y) / U)), c = tuval(Math.max(2, Math.round(g * U * kat)), Math.max(2, Math.round(y * U * kat))), x = c.getContext('2d');
  const n = Math.max(4, Math.min(64, Math.round(64 * Math.min(1, g / y)))), m = Math.max(4, Math.min(64, Math.round(64 * Math.min(1, y / g)))), kucuk = tuval(n, m), kx = kucuk.getContext('2d'), veri = kx.createImageData(n, m);
  let taban = null;
  const yenile = () => {
    const O = ORTAM; if (!O) return;
    let top = 0;
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      const q = ekrana(a.x + ((i + .5) / n - .5) * g, a.y + ((j + .5) / m - .5) * y), X = Math.max(0, Math.min(O.W - 1.001, (q.x - S.sx) / S.g * O.W - .5)), Z = Math.max(0, Math.min(O.H - 1.001, (q.y - S.sy) / S.y * O.H - .5)), p = (Z | 0) * O.W + (X | 0), u = X % 1, v = Z % 1, e = (j * n + i) * 4;
      for (let r = 0; r < 3; r++) { const h = O.harita[r], s = ((h[p] * (1 - u) + h[p + 1] * u) * (1 - v) + (h[p + O.W] * (1 - u) + h[p + O.W + 1] * u) * v) * O.beyaz[r]; veri.data[e + r] = Math.min(1, s) * 255; if (r === 1) top += Math.min(1, s); }
      veri.data[e + 3] = 255;
    }
    const ort = top / n / m, [lx, ly] = isikYonu(), koyu = 1 - ort;
    if (taban) {
      kx.putImageData(veri, 0, 0); x.globalCompositeOperation = 'copy'; x.drawImage(taban, 0, 0);
      x.globalCompositeOperation = 'multiply'; x.imageSmoothingQuality = 'high'; x.drawImage(kucuk, 0, 0, c.width, c.height);
      const s = O.siyah * 255 | 0; if (s) { x.globalCompositeOperation = 'screen'; x.fillStyle = `rgb(${s},${s},${s})`; x.fillRect(0, 0, c.width, c.height); }
      x.globalCompositeOperation = 'source-over'; if (O.kum > .6) { x.globalAlpha = Math.min(1, O.kum / 60); x.fillStyle = x.createPattern(kumlu(), 'repeat'); x.fillRect(0, 0, c.width, c.height); x.globalAlpha = 1; }
    }
    // Yan yüzler: ışığa bakan aydınlık, arkası karanlık
    [[ust, 0, -1], [alt, 0, 1], [sol, -1, 0], [sag, 1, 0]].forEach(([e, p, q]) => e.style.setProperty('--k', Math.max(.04, Math.min(.86, 1 - (1 - koyu) * (.66 + .36 * (p * lx + q * ly)))).toFixed(3)));
    // Gölge: duvara değen ince koyu hat + ışığın tersine düşen yumuşak gölge + çevre kararması
    const renk = O.duvar.map(v => v * 255 * .16 | 0).join(), aydin = yumusak(.25, .8, ort), px = v => (v * d).toFixed(2) + 'px';
    golge.style.boxShadow = `${px(-lx * .12)} ${px(-ly * .12)} ${px(.22)} rgba(${renk},.5),${px(-lx * .55)} ${px(-ly * .55)} ${px(.7)} rgba(${renk},${(.2 + .16 * aydin).toFixed(2)}),${px(-lx * 1.25)} ${px(-ly * 1.25)} ${px(1.7)} rgba(${renk},${(.14 + .2 * aydin).toFixed(2)}),0 0 ${px(3.2)} rgba(${renk},.14)`;
    on.style.setProperty('--cam', (.25 + .75 * ort).toFixed(2)); on.style.setProperty('--sx', (-lx * 1.3).toFixed(2)); on.style.setProperty('--sy', (-ly * 1.3).toFixed(2));
  };
  resimHazir(t.resim, im => {
    const b = tuval(c.width, c.height), q = b.getContext('2d'), cer = on.querySelector(':scope>canvas'), ic = on.querySelector('.ic'), p = k * U * kat;
    q.imageSmoothingQuality = 'high'; q.fillStyle = on.style.background || '#dcdad4'; q.fillRect(0, 0, b.width, b.height); if (cer) q.drawImage(cer, 0, 0, b.width, b.height);
    q.drawImage(im, p, p, b.width - 2 * p, b.height - 2 * p);
    taban = b; yenile(); on.insertBefore(c, on.querySelector(':scope>i')); cer?.remove(); ic.style.visibility = 'hidden'; on.style.background = 'none';
  });
  yenile();
  return yenile;
}

/* Işık yönü düğmesi: güneşi sürükle; ortasına dokununca yeniden otomatik */
function isikDugme() {
  const e = $('isikYon'), [x, y] = isikYonu(); e.hidden = !D.foto || !D.asili.length;
  e.firstElementChild.style.transform = `translate(${x * 20}px,${y * 20}px)`; e.classList.toggle('oto', !D.isik);
}
{
  const e = $('isikYon'); let bas = null, oynadi = false;
  const ayarla = m => { const r = e.getBoundingClientRect(), x = (m.clientX - r.left - r.width / 2) / 24, y = (m.clientY - r.top - r.height / 2) / 24, b = Math.max(1, Math.hypot(x, y)); D.isik = { x: x / b, y: y / b }; isikDugme(); yenileler.forEach(f => f()); };
  e.addEventListener('pointerdown', m => { m.preventDefault(); try { e.setPointerCapture(m.pointerId); } catch { } bas = [m.clientX, m.clientY]; oynadi = false; });
  e.addEventListener('pointermove', m => { if (bas && (oynadi || Math.hypot(m.clientX - bas[0], m.clientY - bas[1]) > 4)) { oynadi = true; ayarla(m); } });
  const bitir = m => {
    if (!bas) return; const r = e.getBoundingClientRect(); bas = null;
    if (!oynadi) { if (Math.hypot(m.clientX - r.left - r.width / 2, m.clientY - r.top - r.height / 2) < 12) { D.isik = null; isikDugme(); yenileler.forEach(f => f()); bildir('Işık yönü fotoğraftan otomatik alınıyor.'); } else ayarla(m); }
    duvarKaydet();
  };
  e.addEventListener('pointerup', bitir); e.addEventListener('pointercancel', () => { bas = null; });
}
