// iPhone'un AR ekranı (Quick Look) için tarayıcıda USDZ dosyası üretir. Kütüphane yok.
// Tablo yerel eksenleri: x sağ, y yukarı, z duvardan dışarı. Birim: metre.
(function () {
  const f = n => (+n.toFixed(5)).toString();
  const vek = v => '(' + v.map(f).join(', ') + ')';
  const cikar = (a, b) => a.map((x, i) => x - b[i]);
  const capraz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const ic = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  const yeniMesh = () => ({ nokta: [], normal: [], uv: [], uv2: [] });
  function yuzEkle(m, p, n, uv) {             // sarım yönünü normale göre düzeltir
    const boy = Math.hypot(...n); n = n.map(x => x / boy);
    let s = [0, 1, 2, 3];
    if (ic(capraz(cikar(p[1], p[0]), cikar(p[2], p[0])), n) < 0) s = [3, 2, 1, 0];
    for (const i of s) { m.nokta.push(p[i]); m.normal.push(n); m.uv.push(uv[i]); m.uv2.push([p[i][0] / .024, p[i][1] / .024]); }
  }
  // Dikdörtgenin dört kenarı: d dışa bakan yön, a kenar boyunca yön
  const KENAR = [{ d: [0, 1], a: [1, 0] }, { d: [0, -1], a: [-1, 0] }, { d: [-1, 0], a: [0, 1] }, { d: [1, 0], a: [0, -1] }];
  // Kesit noktaları [içeri mesafe, yükseklik]; köşeleri gönyeli birleşen gerçek çerçeve üretir
  function cerceveMesh(W, H, k, d, kesit) {
    const m = yeniMesh();
    for (const { d: o, a } of KENAR) {
      const nok = (i, z, s) => [o[0] * (W - i) + a[0] * s * (W - i), o[1] * (H - i) + a[1] * s * (H - i), z];
      let yol = 0;
      for (let q = 1; q < kesit.length; q++) {
        const [i0, z0] = [kesit[q - 1][0] * k, kesit[q - 1][1] * d], [i1, z1] = [kesit[q][0] * k, kesit[q][1] * d];
        const L = Math.hypot(i1 - i0, z1 - z0), p = [nok(i0, z0, -1), nok(i0, z0, 1), nok(i1, z1, 1), nok(i1, z1, -1)];
        const boyca = v => (v[0] * a[0] + v[1] * a[1]) / .3, y0 = yol / .15, y1 = (yol + L) / .15; yol += L;
        yuzEkle(m, p, [o[0] * (z1 - z0), o[1] * (z1 - z0), i1 - i0], p.map((v, n) => [boyca(v), n < 2 ? y0 : y1]));
      }
    }
    return m;
  }
  // Kasnağa gerilmiş kanvas: kenarı yuvarlak, resim yanlara aynalanarak devam eder
  function kanvasMesh(w, h, d) {
    const m = yeniMesh(), r = Math.min(.004, d / 3), uv = (x, y) => [(x / w + 1) / 2, (y / h + 1) / 2];
    const on = [[r - w, r - h, d], [w - r, r - h, d], [w - r, h - r, d], [r - w, h - r, d]];
    yuzEkle(m, on, [0, 0, 1], on.map(v => uv(v[0], v[1])));
    const S = [[r, d, r], [.3 * r, d - .3 * r, .3 * r], [0, d - r, 0], [0, 0, d - r]];   // [içeri, yükseklik, resimdeki içerilik]
    for (const { d: o, a } of KENAR) for (let q = 1; q < S.length; q++) {
      const p = [], t = [];
      for (const [n, s] of [[q - 1, -1], [q - 1, 1], [q, 1], [q, -1]]) {
        const [i, z, g] = S[n], bx = a[0] * s * (w - i), by = a[1] * s * (h - i);
        p.push([o[0] * (w - i) + bx, o[1] * (h - i) + by, z]); t.push(uv(o[0] * (w - g) + bx, o[1] * (h - g) + by));
      }
      const di = S[q][0] - S[q - 1][0], dz = S[q][1] - S[q - 1][1];
      yuzEkle(m, p, [o[0] * -dz, o[1] * -dz, -di], t);
    }
    return m;
  }

  function meshYaz(ad, m, mat, cevir) {
    const o = cevir([0, 0, 0]), n = m.nokta.length;
    return `
      def Mesh "${ad}" (
        prepend apiSchemas = ["MaterialBindingAPI"]
      )
      {
        uniform bool doubleSided = 1
        int[] faceVertexCounts = [${Array(n / 4).fill(4).join(', ')}]
        int[] faceVertexIndices = [${Array.from({ length: n }, (_, i) => i).join(', ')}]
        point3f[] points = [${m.nokta.map(v => vek(cevir(v))).join(', ')}]
        normal3f[] normals = [${m.normal.map(v => vek(cikar(cevir(v), o))).join(', ')}] (
          interpolation = "vertex"
        )
        texCoord2f[] primvars:st = [${m.uv.map(vek).join(', ')}] (
          interpolation = "vertex"
        )
        texCoord2f[] primvars:st1 = [${m.uv2.map(vek).join(', ')}] (
          interpolation = "vertex"
        )
        uniform token subdivisionScheme = "none"
        rel material:binding = </Root/Materials/${mat}>
      }`;
  }

  // o: {renk, doku, normal, saydam, puruz, metal, ior}
  function malzeme(ad, o) {
    const yol = `/Root/Materials/${ad}`, parca = [];
    const oku = (n, st) => `
      def Shader "${n}"
      {
        uniform token info:id = "UsdPrimvarReader_float2"
        string inputs:varname = "${st}"
        float2 outputs:result
      }`;
    const doku = (n, dosya, uv, uzay, sar, ek) => `
      def Shader "${n}"
      {
        uniform token info:id = "UsdUVTexture"
        asset inputs:file = @textures/${dosya}@
        float2 inputs:st.connect = <${yol}/${uv}.outputs:result>
        token inputs:sourceColorSpace = "${uzay}"
        token inputs:wrapS = "${sar}"
        token inputs:wrapT = "${sar}"${ek}
      }`;
    if (o.isik) parca.push(doku('Isik', o.doku, 'Uv', 'sRGB', 'clamp', `\n        float4 inputs:scale = (${o.isik}, ${o.isik}, ${o.isik}, 1)\n        float3 outputs:rgb`));   // loş odada resim kararmasın diye çok hafif kendi ışığı
    if (o.doku) parca.push(oku('Uv', 'st'), doku('Doku', o.doku, 'Uv', 'sRGB', o.tekrar ? 'repeat' : 'clamp', '\n        float3 outputs:rgb' + (o.saydam ? '\n        float outputs:a' : '')));
    if (o.normal) parca.push(oku('Uv1', o.normalUv || 'st1'), doku('Kabartma', o.normal, 'Uv1', 'raw', 'repeat', `\n        float4 inputs:scale = (2, 2, 2, 1)\n        float4 inputs:bias = (-1, -1, -1, 0)\n        float3 outputs:rgb`));
    return `
    def Material "${ad}"
    {
      token outputs:surface.connect = <${yol}/Yuzey.outputs:surface>
      def Shader "Yuzey"
      {
        uniform token info:id = "UsdPreviewSurface"
        color3f inputs:diffuseColor${o.doku && !o.saydam ? `.connect = <${yol}/Doku.outputs:rgb>` : ` = ${vek(o.renk)}`}${o.saydam ? `
        float inputs:opacity.connect = <${yol}/Doku.outputs:a>` : ''}${o.isik ? `
        color3f inputs:emissiveColor.connect = <${yol}/Isik.outputs:rgb>` : ''}${o.normal ? `
        normal3f inputs:normal.connect = <${yol}/Kabartma.outputs:rgb>` : ''}
        float inputs:roughness = ${f(o.puruz)}
        float inputs:metallic = ${f(o.metal || 0)}
        float inputs:ior = ${f(o.ior || 1.5)}${o.cam ? `
        float inputs:clearcoat = 0.3
        float inputs:clearcoatRoughness = 0.04` : ''}
        token outputs:surface
      }${parca.join('')}
    }`;
  }

  // t: {en, boy, derinlik (cm), cerceve:{kesit|null, renk, kalinlik cm, metal, puruz}, dokular:{resim, golge, kumas, ahsap?}}
  // yontem: 'duvar' (dikey yüzeye sabit) | 'yedek' (çapasız, dik duran model)
  // liste birden çok tablo içerebilir; x, y (cm) tablonun duvardaki yeri, y yukarı
  function usdaYaz(liste, yontem) {
    const mesh = [], mat = [];
    const kutu = liste.map(t => { const c = t.cerceve, k = c.kesit ? c.kalinlik + (c.pas || 0) : 0; return [t.x - t.en / 2 - k, t.x + t.en / 2 + k, t.y - t.boy / 2 - k, t.y + t.boy / 2 + k]; });
    const uc = (f, i) => f(...kutu.map(q => q[i])), ox = (uc(Math.min, 0) + uc(Math.max, 1)) / 200, oy = (uc(Math.min, 2) + uc(Math.max, 3)) / 200;
    const taban = oy - uc(Math.min, 2) / 100 + Math.max(...liste.map(t => t.golgePay)) / 100;
    liste.forEach((t, no) => {
    const w = t.en / 200, h = t.boy / 200, d = t.derinlik / 100, c = t.cerceve, kc = c.kesit ? c.kalinlik / 100 : 0, ps = (c.pas || 0) / 100, k = kc + ps, pay = t.golgePay / 100;
    const X = t.x / 100 - ox, Y = t.y / 100 - oy, gz = .001 + no * .0003;
    // Dikey çapada iPhone modelin +Y eksenini duvardan dışarı çevirir: tabloyu sırtüstü yatırıyoruz.
    const cevir = yontem === 'duvar' ? v => [v[0] + X, v[2], -v[1] - Y] : v => [v[0] + X, v[1] + Y + taban, v[2]];
    const G = [w + k + pay, h + k + pay], g = yeniMesh();
    yuzEkle(g, [[-G[0], -G[1], gz], [G[0], -G[1], gz], [G[0], G[1], gz], [-G[0], G[1], gz]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    mesh.push(meshYaz('Golge' + no, g, 'GolgeMat' + no, cevir)); mat.push(malzeme('GolgeMat' + no, { renk: [0, 0, 0], doku: `golge${no}.png`, saydam: true, puruz: 1, ior: 1 }));
    if (c.kesit) {
      mesh.push(meshYaz('Cerceve' + no, cerceveMesh(w + k, h + k, kc, d, c.kesit), 'CerceveMat' + no, cevir));
      mat.push(malzeme('CerceveMat' + no, { renk: c.renk, doku: t.dokular.ahsap && `ahsap-${t.renkAd}.jpg`, tekrar: true, normal: t.dokular.kabartma && `kabartma-${t.renkAd}.jpg`, normalUv: 'st', puruz: c.puruz, metal: c.metal }));
      if (ps) {
        mesh.push(meshYaz('Paspartu' + no, cerceveMesh(w + ps, h + ps, ps, d, [[0, .5], [.96, .5], [1, .44]]), 'PaspartuMat' + no, cevir));
        mat.push(malzeme('PaspartuMat' + no, { renk: [.87, .86, .82], puruz: .95 }));
      }
      const y = yeniMesh(), z = d * .44;
      yuzEkle(y, [[-w, -h, z], [w, -h, z], [w, h, z], [-w, h, z]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]);
      mesh.push(meshYaz('Resim' + no, c.yuzen ? kanvasMesh(w, h, d * .9) : y, 'ResimMat' + no, cevir));
    } else mesh.push(meshYaz('Resim' + no, kanvasMesh(w, h, d), 'ResimMat' + no, cevir));
    mat.push(malzeme('ResimMat' + no, { doku: `resim${no}.jpg`, normal: (!c.kesit || c.yuzen) && 'kumas.jpg', isik: .14, puruz: t.cam ? .45 : c.kesit && !c.yuzen ? .6 : .8, cam: t.cam }));
    });
    return `#usda 1.0
(
  defaultPrim = "Root"
  metersPerUnit = 1
  upAxis = "Y"
)

def Xform "Root" (
  kind = "component"
)
{
  def Scope "Scenes" (
    kind = "sceneLibrary"
  )
  {
    def Xform "Scene" (
      customData = {
        bool preliminary_collidesWithEnvironment = 0
        string sceneName = "Tablo"
      }
      sceneName = "Tablo"
    )
    {${yontem === 'duvar' ? `
      token preliminary:anchoring:type = "plane"
      token preliminary:planeAnchoring:alignment = "vertical"` : ''}
${mesh.join('\n')}
    }
  }

  def Scope "Materials"
  {${mat.join('')}
  }
}
`;
  }

  const TABLO = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n; });
  const crc32 = b => { let c = ~0; for (let i = 0; i < b.length; i++) c = TABLO[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };

  // Sıkıştırmasız zip; USDZ kuralı gereği her dosyanın verisi 64 baytın katında başlar.
  function zip(dosyalar) {
    const enc = new TextEncoder(), parca = [], merkez = [];
    let yer = 0;
    for (const [ad, veri] of dosyalar) {
      const isim = enc.encode(ad), crc = crc32(veri);
      let ek = (64 - (yer + 30 + isim.length) % 64) % 64;
      if (ek > 0 && ek < 4) ek += 64;
      const b = new Uint8Array(30 + isim.length + ek), d = new DataView(b.buffer);
      d.setUint32(0, 0x04034b50, true); d.setUint16(4, 20, true); d.setUint16(12, 0x21, true);
      d.setUint32(14, crc, true); d.setUint32(18, veri.length, true); d.setUint32(22, veri.length, true);
      d.setUint16(26, isim.length, true); d.setUint16(28, ek, true);
      b.set(isim, 30);
      if (ek) { d.setUint16(30 + isim.length, 0x1986, true); d.setUint16(32 + isim.length, ek - 4, true); }
      const m = new Uint8Array(46 + isim.length), e = new DataView(m.buffer);
      e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); e.setUint16(6, 20, true); e.setUint16(14, 0x21, true);
      e.setUint32(16, crc, true); e.setUint32(20, veri.length, true); e.setUint32(24, veri.length, true);
      e.setUint16(28, isim.length, true); e.setUint32(42, yer, true);
      m.set(isim, 46);
      parca.push(b, veri); merkez.push(m);
      yer += b.length + veri.length;
    }
    const boy = merkez.reduce((a, m) => a + m.length, 0), s = new Uint8Array(22), v = new DataView(s.buffer);
    v.setUint32(0, 0x06054b50, true); v.setUint16(8, merkez.length, true); v.setUint16(10, merkez.length, true);
    v.setUint32(12, boy, true); v.setUint32(16, yer, true);
    return new Blob([...parca, ...merkez, s], { type: 'model/vnd.usdz+zip' });
  }

  const bayt = u => Uint8Array.from(atob(u.split(',')[1]), c => c.charCodeAt(0));
  window.usdzYap = (liste, yontem) => {
    const d = new Map([['model.usda', new TextEncoder().encode(usdaYaz(liste, yontem))], ['textures/kumas.jpg', bayt(liste[0].dokular.kumas)]]);
    liste.forEach((t, no) => {
      d.set(`textures/resim${no}.jpg`, bayt(t.dokular.resim)); d.set(`textures/golge${no}.png`, bayt(t.dokular.golge));
      if (t.dokular.kabartma) d.set(`textures/kabartma-${t.renkAd}.jpg`, bayt(t.dokular.kabartma));
      if (t.dokular.ahsap) d.set(`textures/ahsap-${t.renkAd}.jpg`, bayt(t.dokular.ahsap));
    });
    return zip([...d]);
  };
})();
