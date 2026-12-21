// ===== Décodage des modèles, des images et du décor hors du fil principal (2026-12-21) =====
// Les octets lus par la couche de données (09_donnees.js) sont dépliés, décodés et mis en forme dans un « worker » : la page n'est pas figée
// pendant ce temps, et sur un processeur lent ce travail se fait à côté de la construction de la scène. Le worker n'est pas un fichier à part :
// son code est celui des fonctions dec* ci-dessous, recopié dans un Blob, ce qui marche aussi dans le fichier autonome ouvert en file://. Elles ne
// se servent donc que les unes des autres et de ce que tout worker connaît. Sans worker (navigateur ancien, politique de sécurité), les mêmes
// fonctions tournent dans la page : même résultat.
// GLB « compacts » (extension ATELIER_compact) : écrits par outils/modeles/glbio.py (compacter, qui décrit le format), quatre à cinq fois plus légers.
// decGlb les rend comme un GLB ordinaire : { J : le JSON glTF, bin : son binaire (positions float32, normales et occlusion int8…) }.
const DEC = { w: null, n: 0, att: new Map(), ms: 0 };
// Dépliage zlib : celui du navigateur (DecompressionStream), sinon decInflate
async function decGonfler(u8, n) {
  if (typeof DecompressionStream === 'undefined') return decInflate(u8, n);
  return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
}
// zlib (RFC 1950 et 1951) en JavaScript, pour un navigateur sans DecompressionStream (avant 2023) ; n : longueur dépliée
function decInflate(u8, n) {
  const out = new Uint8Array(n), LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258],
    DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  let i = 2, o = 0, b = 0, k = 0, fin = 0;
  const bits = m => { while (k < m) { b |= u8[i++] << k; k += 8; } const v = b & ((1 << m) - 1); b >>>= m; k -= m; return v; };
  // code de Huffman canonique : nombre de codes par longueur, symboles rangés
  const table = L => { const c = new Uint16Array(16), d = new Uint16Array(16), s = new Uint16Array(L.length); L.forEach(l => { c[l]++; }); c[0] = 0; for (let l = 1; l < 16; l++) d[l] = d[l - 1] + c[l - 1]; L.forEach((l, x) => { if (l) s[d[l]++] = x; }); return { c, s }; };
  const symbole = t => { let code = 0, prem = 0, rang = 0; for (let l = 1; l < 16; l++) { code |= bits(1); const c = t.c[l]; if (code - c < prem) return t.s[rang + code - prem]; rang += c; prem = (prem + c) << 1; code <<= 1; } throw new Error('zlib : code inconnu'); };
  while (!fin) {
    fin = bits(1); const type = bits(2); let tl, td;
    if (type === 0) { b = k = 0; const l = u8[i] | u8[i + 1] << 8; i += 4; out.set(u8.subarray(i, i + l), o); i += l; o += l; continue; }
    if (type === 1) { tl = table(Array.from({ length: 288 }, (_, x) => x < 144 ? 8 : x < 256 ? 9 : x < 280 ? 7 : 8)); td = table(new Array(30).fill(5)); }
    else {
      const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, C = new Array(19).fill(0), L = [];
      for (let x = 0; x < nc; x++) C[[16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15][x]] = bits(3);
      const tc = table(C);
      while (L.length < nl + nd) { const s = symbole(tc); if (s < 16) L.push(s); else { const v = s === 16 ? L[L.length - 1] : 0; for (let r = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); r; r--) L.push(v); } }
      tl = table(L.slice(0, nl)); td = table(L.slice(nl));
    }
    for (let s; (s = symbole(tl)) !== 256;) {
      if (s < 256) { out[o++] = s; continue; }
      s -= 257; const l = LB[s] + (s < 8 || s === 28 ? 0 : bits((s >> 2) - 1)), d = symbole(td), e = DB[d] + (d < 4 ? 0 : bits((d >> 1) - 1));
      for (let x = 0; x < l; x++, o++) out[o] = out[o - e];
    }
  }
  return out;
}
// Un GLB (compact ou ordinaire) → { J, bin }. sphere, sur chaque primitive : centre et rayon de sa sphère englobante (three.js la recalculerait
// dans le fil principal, avec le même calcul)
async function decGlb(buf) {
  const lire = u8 => JSON.parse(new TextDecoder().decode(u8)), jl = new DataView(buf).getUint32(12, true), J0 = lire(new Uint8Array(buf, 20, jl)), b0 = 28 + jl, X = J0.extensions && J0.extensions.ATELIER_compact;
  let J = J0, bin;
  if (!X) bin = buf.slice(b0);
  else {
    const b = await decGonfler(new Uint8Array(buf, b0, X.z), X.octets), nj = new DataView(b.buffer).getUint32(0, true);
    J = lire(b.subarray(4, 4 + nj)); bin = decMailles(J, b, 4 + nj, new Uint8Array(buf, b0 + ((X.z + 3) & ~3)), X.images);
  }
  J.meshes.forEach(m => m.primitives.forEach(p => {
    const a = J.accessors[p.attributes.POSITION], v = J.bufferViews[a.bufferView];
    p.sphere = decSphere(new Float32Array(bin, (v.byteOffset || 0) + (a.byteOffset || 0), 3 * a.count));
  }));
  return { J, bin };
}
function decSphere(P) {
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, r = 0;
  for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; if (x < x0) x0 = x; if (y < y0) y0 = y; if (z < z0) z0 = z; if (x > x1) x1 = x; if (y > y1) y1 = y; if (z > z1) z1 = z; }
  const cx = (x0 + x1) * 0.5, cy = (y0 + y1) * 0.5, cz = (z0 + z1) * 0.5;
  for (let i = 0; i < P.length; i += 3) { const x = cx - P[i], y = cy - P[i + 1], z = cz - P[i + 2], d = x * x + y * y + z * z; if (d > r) r = d; }
  return [cx, cy, cz, Math.sqrt(r)];
}
// Les primitives d'un bloc déplié b (flux à partir de o) → le binaire du glTF ordinaire. Le format est décrit dans outils/modeles/glbio.py
function decMailles(J, b, o, apres, images) {
  const A = J.accessors, V = J.bufferViews, S = new ArrayBuffer(J.buffers[0].byteLength), M = J.mailles, codees = new Set(), F = {}; delete J.mailles;
  const nb = (m, k) => { const [, , iu, ii, , n, np, gi, gp, go] = m; return k === 'ix' ? A[ii].count * gi : k === 'sommet' ? n * gp : k === 'pos' ? 3 * np * go : k === 'nor' ? 3 * n : k === 'ao' ? n : iu < 0 ? 0 : A[iu].componentType === 5126 ? 8 * n : 4 * n; };
  ['ix', 'sommet', 'pos', 'nor', 'ao', 'uv'].forEach(k => { F[k] = o; M.forEach(m => { o += nb(m, k); }); });
  const plans = (k, n, g) => { const q = F[k], U = new Uint32Array(n); F[k] += n * g; for (let i = 0; i < n; i++) U[i] = b[q + i] | b[q + n + i] << 8; if (g > 2) for (let i = 0; i < n; i++) U[i] |= b[q + 2 * n + i] << 16; return U; };
  M.forEach(m => {
    const [ip, in_, iu, ii, grille, n, np, gi, gp, go, kz] = m, vue = i => { codees.add(A[i].bufferView); return V[A[i].bufferView].byteOffset; };
    { const U = plans('ix', A[ii].count, gi), I = new (A[ii].componentType === 5123 ? Uint16Array : Uint32Array)(S, vue(ii), U.length); let h = 0; for (let i = 0; i < U.length; i++) { const r = U[i]; I[i] = h - r; if (!r) h++; } }
    { const L = plans('sommet', n, gp), Q = new Int32Array(3 * np), P = new Float32Array(S, vue(ip), 3 * n); let h = 0;
      for (let a = 0; a < 3; a++) { const U = plans('pos', np, go); let v = 0; for (let i = 0; i < np; i++) { const u = U[i]; v = v + ((u >>> 1) ^ -(u & 1)) << 8 >> 8; Q[3 * i + a] = v; } }
      for (let i = 0; i < n; i++) { const r = L[i], k = 3 * (h - r); if (!r) h++; P[3 * i] = Q[k] / grille; P[3 * i + 1] = Q[k + 1] / grille; P[3 * i + 2] = Q[k + 2] / grille; } }
    { const N = new Int8Array(S, vue(in_), 4 * n), q = F.nor, w = F.ao; F.nor += 3 * n; F.ao += n; let x = 0, y = 0, z = 0, t = 0;
      for (let i = 0; i < n; i++) {
        N[4 * i] = x += b[q + i]; N[4 * i + 1] = y += b[q + n + i]; N[4 * i + 3] = t += b[w + i];
        const u = b[q + 2 * n + i];
        if (kz) { const a = N[4 * i], c = N[4 * i + 1], e = u >> 1, v = Math.floor(Math.sqrt(Math.max(0, 16129 - a * a - c * c)) + 0.5) + ((e >> 1) ^ -(e & 1)); N[4 * i + 2] = u & 1 ? -v : v; } else N[4 * i + 2] = z += u;
      } }
    if (iu < 0) return;
    const ou = vue(iu);
    if (A[iu].componentType === 5126) { new Uint8Array(S, ou, 8 * n).set(b.subarray(F.uv, F.uv + 8 * n)); F.uv += 8 * n; return; }
    const T = new Uint16Array(S, ou, 2 * n);
    for (let a = 0; a < 2; a++) { const U = plans('uv', n, 2); let v = 0; for (let i = 0; i < n; i++) { const u = U[i]; v = v + ((u >>> 1) ^ -(u & 1)) & 0xffff; T[2 * i + a] = v << 2 | v >> 12; } }
  });
  const I = new Map(images.map(([v, q, n]) => [v, apres.subarray(q, q + n)]));
  V.forEach((v, k) => { if (codees.has(k)) return; let u = I.get(k); if (!u) { u = b.subarray(o, o + v.byteLength); o += v.byteLength; } new Uint8Array(S, v.byteOffset, v.byteLength).set(u); });
  return S;
}
// Une image (WebP, JPEG, PNG) → ImageBitmap, sans conversion de couleur ; cote : réduite à ce côté si elle est plus grande (machine sans marge)
async function decImage(u8, type, cote) {
  const o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }, i = await createImageBitmap(new Blob([u8], { type }), o);
  if (!cote || Math.max(i.width, i.height) <= cote) return i;
  const k = cote / Math.max(i.width, i.height), r = await createImageBitmap(i, Object.assign({ resizeWidth: Math.round(i.width * k), resizeHeight: Math.round(i.height * k), resizeQuality: 'medium' }, o));
  i.close(); return r;
}
// Maillages et lumière du pack du décor (faire_decor.py ; vues, E, prims : son en-tête) : { env : pixels RGBE, prims : [{ pos, nor, uv, ix, sphere }] }
async function decDecor(buf, base, vues, E, prims) {
  const vue = i => new Uint8Array(buf, base + vues[i][0], vues[i][1]), n = E.w * E.h, raw = await decGonfler(vue(E.vue), 4 * n), env = new Uint8Array(4 * n), R = [];
  for (let i = 0; i < n; i++) { env[4 * i] = raw[i]; env[4 * i + 1] = raw[n + i]; env[4 * i + 2] = raw[2 * n + i]; env[4 * i + 3] = raw[3 * n + i]; }
  for (const p of prims) {
    const nv = p.nv, pad = x => (x + 3) & ~3, d = await decGonfler(vue(p.vue), pad(6 * nv) + pad(3 * nv) + 4 * nv + p.ni * (p.i32 ? 4 : 2)), b = d.buffer; let o = 0;
    const qp = new Int16Array(b, o, nv * 3); o += pad(nv * 6); const nor = new Int8Array(b, o, nv * 3).slice(); o += pad(nv * 3);
    const qu = new Uint16Array(b, o, nv * 2); o += nv * 4; const ix = (p.i32 ? new Uint32Array(b, o, p.ni) : new Uint16Array(b, o, p.ni)).slice();
    const pos = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
    for (let i = 0; i < nv * 3; i++) { const a = i % 3; pos[i] = p.c[a] + qp[i] / 32767 * p.h[a]; }
    for (let i = 0; i < nv * 2; i++) { const a = i & 1; uv[i] = p.u0[a] + qu[i] / 65535 * p.su[a]; }
    R.push({ pos, nor, uv, ix, sphere: decSphere(pos) });
  }
  return { env, prims: R };
}
const DEC_FAIRE = { decGlb, decImage, decDecor };
// Ce qui se transmet sans copie du worker à la page
const decCede = r => r instanceof ArrayBuffer ? [r] : typeof ImageBitmap !== 'undefined' && r instanceof ImageBitmap ? [r] : r && r.bin ? [r.bin] : r && r.env ? [r.env.buffer].concat(r.prims.flatMap(p => [p.pos.buffer, p.nor.buffer, p.uv.buffer, p.ix.buffer])) : [];
// Le worker, créé à la première demande ; null s'il n'y en a pas
function decOuvrier() {
  if (DEC.w !== null) return DEC.w || null;
  DEC.w = false;
  if (typeof Worker === 'undefined' || typeof Blob === 'undefined') return null;
  try {
    const F = [decGonfler, decInflate, decGlb, decSphere, decMailles, decImage, decDecor], src = '"use strict";\n' + F.map(String).join('\n') + '\nconst decCede = ' + decCede + ', DEC_FAIRE = { decGlb, decImage, decDecor };\n'
      + 'onmessage = async e => { const { n, quoi, args } = e.data, t = performance.now(); try { const r = await DEC_FAIRE[quoi](...args); postMessage({ n, r, ms: performance.now() - t }, decCede(r)); } catch (x) { postMessage({ n, err: String(x && x.message || x) }); } };';
    const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
    // Une demande que le worker rate est refaite dans la page (elle garde ses octets jusqu'à la réponse) : si elle y échoue aussi, l'erreur est la bonne
    const rendre = (n, r, err) => { const d = DEC.att.get(n); if (!d) return; DEC.att.delete(n); if (err === undefined) d.ok(r); else DEC_FAIRE[d.quoi](...d.args).then(d.ok, d.ko); };
    w.addEventListener('message', e => { DEC.ms += e.data.ms || 0; rendre(e.data.n, e.data.r, e.data.err); });
    w.addEventListener('error', () => { DEC.w = false; [...DEC.att.keys()].forEach(n => rendre(n, null, 'worker')); });
    DEC.w = w;
  } catch (e) { DEC.w = false; }
  return DEC.w || null;
}
// decoder('decGlb', octets) : promesse du résultat, calculé dans le worker, ou dans la page à défaut. Les arguments sont copiés : d'un grand
// tampon, ne passer que la tranche utile (slice)
function decoder(quoi, ...args) {
  const w = decOuvrier(); if (!w) return DEC_FAIRE[quoi](...args);
  return new Promise((ok, ko) => { const n = ++DEC.n; DEC.att.set(n, { ok, ko, quoi, args }); w.postMessage({ n, quoi, args }); });
}
