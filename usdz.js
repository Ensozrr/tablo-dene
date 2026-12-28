// iPhone'un AR ekranı (Quick Look) için tarayıcıda USDZ dosyası üretir. Kütüphane yok.
// Tablo yerel eksenleri: x sağ, y yukarı, z duvardan dışarı. Birim: metre.
(function () {
  const f = n => (+n.toFixed(5)).toString();

  function kutu(m, x0, x1, y0, y1, z0, z1) {
    const q = (n, a, b, c, d) => { m.yuz.push([a, b, c, d]); m.nor.push(n); };
    q([0, 0, 1], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    q([0, 0, -1], [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    q([-1, 0, 0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    q([1, 0, 0], [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    q([0, 1, 0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
    q([0, -1, 0], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
  }

  function mesh(ad, m, mat, cevir, uv) {
    const nokta = v => '(' + cevir(v).map(f).join(', ') + ')';
    const yon = v => { const o = cevir([0, 0, 0]), p = cevir(v); return '(' + p.map((a, i) => f(a - o[i])).join(', ') + ')'; };
    const n = m.yuz.length;
    return `
      def Mesh "${ad}" (
        prepend apiSchemas = ["MaterialBindingAPI"]
      )
      {
        uniform bool doubleSided = 1
        int[] faceVertexCounts = [${Array(n).fill(4).join(', ')}]
        int[] faceVertexIndices = [${Array.from({ length: n * 4 }, (_, i) => i).join(', ')}]
        point3f[] points = [${m.yuz.flat().map(nokta).join(', ')}]
        normal3f[] normals = [${m.nor.flatMap(v => Array(4).fill(yon(v))).join(', ')}] (
          interpolation = "vertex"
        )
        ${uv ? `texCoord2f[] primvars:st = [(0, 0), (1, 0), (1, 1), (0, 1)] (
          interpolation = "vertex"
        )` : ''}
        uniform token subdivisionScheme = "none"
        rel material:binding = </Root/Materials/${mat}>
      }`;
  }

  // t: {en, boy (cm), cerceve:{renk:[r,g,b]|null, kalinlik cm, metal, puruz}, resim: dataURL(jpeg)}
  // yontem: 'duvar' (dikey yüzeye sabit) | 'yedek' (çapasız, dik duran model)
  function usdaYaz(t, yontem) {
    const w = t.en / 200, h = t.boy / 200, c = t.cerceve, k = c.renk ? c.kalinlik / 100 : 0;
    const on = c.renk ? 0.015 : 0.03;
    // Dikey çapada iPhone modelin +Y eksenini duvardan dışarı çevirir: tabloyu sırtüstü yatırıyoruz.
    const cevir = yontem === 'duvar' ? v => [v[0], v[2], -v[1]] : v => [v[0], v[1] + h + k, v[2]];

    const govde = { yuz: [], nor: [] };
    if (c.renk) {
      const d = 0.025;
      kutu(govde, -w - k, w + k, h, h + k, 0, d);
      kutu(govde, -w - k, w + k, -h - k, -h, 0, d);
      kutu(govde, -w - k, -w, -h, h, 0, d);
      kutu(govde, w, w + k, -h, h, 0, d);
    } else kutu(govde, -w, w, -h, h, 0, on - 0.0005);
    const yuz = { yuz: [[[-w, -h, on], [w, -h, on], [w, h, on], [-w, h, on]]], nor: [[0, 0, 1]] };
    const renk = (c.renk || [0.86, 0.85, 0.82]).map(f).join(', ');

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
${mesh('Govde', govde, 'GovdeMat', cevir)}
${mesh('Resim', yuz, 'ResimMat', cevir, true)}
    }
  }

  def Scope "Materials"
  {
    def Material "GovdeMat"
    {
      token outputs:surface.connect = </Root/Materials/GovdeMat/Yuzey.outputs:surface>
      def Shader "Yuzey"
      {
        uniform token info:id = "UsdPreviewSurface"
        color3f inputs:diffuseColor = (${renk})
        float inputs:roughness = ${f(c.renk ? c.puruz : 0.9)}
        float inputs:metallic = ${f(c.renk ? c.metal : 0)}
        token outputs:surface
      }
    }
    def Material "ResimMat"
    {
      token outputs:surface.connect = </Root/Materials/ResimMat/Yuzey.outputs:surface>
      def Shader "Yuzey"
      {
        uniform token info:id = "UsdPreviewSurface"
        color3f inputs:diffuseColor.connect = </Root/Materials/ResimMat/Doku.outputs:rgb>
        float inputs:roughness = 0.85
        float inputs:metallic = 0
        token outputs:surface
      }
      def Shader "Uv"
      {
        uniform token info:id = "UsdPrimvarReader_float2"
        string inputs:varname = "st"
        float2 outputs:result
      }
      def Shader "Doku"
      {
        uniform token info:id = "UsdUVTexture"
        asset inputs:file = @textures/resim.jpg@
        float2 inputs:st.connect = </Root/Materials/ResimMat/Uv.outputs:result>
        token inputs:sourceColorSpace = "sRGB"
        token inputs:wrapS = "clamp"
        token inputs:wrapT = "clamp"
        float3 outputs:rgb
      }
    }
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

  window.usdzYap = (t, yontem) => zip([
    ['model.usda', new TextEncoder().encode(usdaYaz(t, yontem))],
    ['textures/resim.jpg', Uint8Array.from(atob(t.resim.split(',')[1]), c => c.charCodeAt(0))],
  ]);
})();
