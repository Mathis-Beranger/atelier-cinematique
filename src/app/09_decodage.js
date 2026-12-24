// ===== Décodage des modèles, des images et du décor hors du fil principal (2026-12-21) =====
// Les octets lus par la couche de données (09_donnees.js) sont dépliés, décodés et mis en forme dans un « worker » : la page n'est pas figée
// pendant ce temps, et sur un processeur lent ce travail se fait à côté de la construction de la scène. Le worker n'est pas un fichier à part :
// son code est celui des fonctions dec* ci-dessous, recopié dans un Blob, ce qui marche aussi dans le fichier autonome ouvert en file://. Elles ne
// se servent donc que les unes des autres et de ce que tout worker connaît. Sans worker (navigateur ancien, politique de sécurité), les mêmes
// fonctions tournent dans la page : même résultat.
// GLB « compacts » (extension ATELIER_compact) : écrits par outils/modeles/glbio.py (compacter, qui décrit le format), quatre à cinq fois plus légers.
// decGlb les rend comme un GLB ordinaire : { J : le JSON glTF, bin : son binaire (positions float32, normales et occlusion int16…) }.
// Machine forte (fin) : normales sur 16 bits, et arêtes des carters recoupées sur la surface courbe que leurs triangles remplacent (decCourber) ; ailleurs, normales
// sur 8 bits et triangles du fichier : ni mémoire ni calcul de plus.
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
async function decGlb(buf, fin) {
  const lire = u8 => JSON.parse(new TextDecoder().decode(u8)), jl = new DataView(buf).getUint32(12, true), J0 = lire(new Uint8Array(buf, 20, jl)), b0 = 28 + jl, X = J0.extensions && J0.extensions.ATELIER_compact;
  let J = J0, bin;
  if (!X) bin = buf.slice(b0);
  else {
    const b = await decGonfler(new Uint8Array(buf, b0, X.z), X.octets), nj = new DataView(b.buffer).getUint32(0, true);
    J = lire(b.subarray(4, 4 + nj)); bin = decMailles(J, b, 4 + nj, new Uint8Array(buf, b0 + ((X.z + 3) & ~3)), X.images, fin);
  }
  if (fin) bin = decCourber(J, bin);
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
function decMailles(J, b, o, apres, images, fin) {
  const A = J.accessors, V = J.bufferViews, S = new ArrayBuffer(J.buffers[0].byteLength), M = J.mailles, codees = new Set(), F = {}; delete J.mailles;
  const nb = (m, k) => { const [, , iu, ii, , n, np, gi, gp, go] = m; return k === 'ix' ? A[ii].count * gi : k === 'sommet' ? n * gp : k === 'pos' ? 3 * np * go : k === 'nor' ? (m[10] === 2 ? 4 : 3) * n : k === 'ao' ? n : iu < 0 ? 0 : A[iu].componentType === 5126 ? 8 * n : 4 * n; };
  ['ix', 'sommet', 'pos', 'nor', 'ao', 'uv'].forEach(k => { F[k] = o; M.forEach(m => { o += nb(m, k); }); });
  const plans = (k, n, g) => { const q = F[k], U = new Uint32Array(n); F[k] += n * g; for (let i = 0; i < n; i++) U[i] = b[q + i] | b[q + n + i] << 8; if (g > 2) for (let i = 0; i < n; i++) U[i] |= b[q + 2 * n + i] << 16; return U; };
  M.forEach(m => {
    const [ip, in_, iu, ii, grille, n, np, gi, gp, go, kz] = m, vue = i => { codees.add(A[i].bufferView); return V[A[i].bufferView].byteOffset; };
    { const U = plans('ix', A[ii].count, gi), I = new (A[ii].componentType === 5123 ? Uint16Array : Uint32Array)(S, vue(ii), U.length); let h = 0; for (let i = 0; i < U.length; i++) { const r = U[i]; I[i] = h - r; if (!r) h++; } }
    { const L = plans('sommet', n, gp), Q = new Int32Array(3 * np), P = new Float32Array(S, vue(ip), 3 * n); let h = 0;
      for (let a = 0; a < 3; a++) { const U = plans('pos', np, go); let v = 0; for (let i = 0; i < np; i++) { const u = U[i]; v = v + ((u >>> 1) ^ -(u & 1)) << 8 >> 8; Q[3 * i + a] = v; } }
      for (let i = 0; i < n; i++) { const r = L[i], k = 3 * (h - r); if (!r) h++; P[3 * i] = Q[k] / grille; P[3 * i + 1] = Q[k + 1] / grille; P[3 * i + 2] = Q[k + 2] / grille; } }
    if (kz === 2) {      // octaèdre déplié, 2 × 11 bits ; l'accessor de l'occlusion suit celui des normales dans la même vue
      const N = new (fin ? Int16Array : Int8Array)(S, vue(in_), 4 * n), m16 = fin ? 32767 : 127, E = [0, 0].map(() => plans('nor', n, 2)), w = F.ao; F.ao += n; let x = 0, y = 0, t = 0;
      if (!fin) A.forEach(a => { if (a.bufferView !== A[in_].bufferView) return; a.componentType = 5120; if (a.byteOffset) a.byteOffset = 3; V[a.bufferView].byteStride = 4; });
      for (let i = 0; i < n; i++) {
        const u = E[0][i], v = E[1][i]; x = x + ((u >>> 1) ^ -(u & 1)) << 20 >> 20; y = y + ((v >>> 1) ^ -(v & 1)) << 20 >> 20; t = t + b[w + i] & 255;
        const p = x / 1023, q = y / 1023, z = 1 - Math.abs(p) - Math.abs(q), r = Math.max(-z, 0), nx = p - (p < 0 ? -r : r), ny = q - (q < 0 ? -r : r), l = Math.sqrt(nx * nx + ny * ny + z * z);
        N[4 * i] = Math.floor(nx / l * m16 + 0.5); N[4 * i + 1] = Math.floor(ny / l * m16 + 0.5); N[4 * i + 2] = Math.floor(z / l * m16 + 0.5); N[4 * i + 3] = Math.floor(t / 127 * m16 + 0.5);
      }
    } else { const N = new Int8Array(S, vue(in_), 4 * n), q = F.nor, w = F.ao; F.nor += 3 * n; F.ao += n; let x = 0, y = 0, z = 0, t = 0;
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
// Peaux lissées (machine forte) : les triangles d'un carter approchent une surface courbe ; de près, en 4K, sa silhouette montre leurs cordes. Une arête dont la flèche dépasse la
// tolérance du modèle (extras.courbe : mm par matière, '' : les autres) est coupée en son milieu, pris sur cette surface, et ses deux triangles avec elle ; jusqu'à cinq passes.
// Même règle que carters.fleches (outils/modeles/carters.py) : arête lisse, triangle courbe de Vlachos, Peters, Boyd et Mitchell (« Curved PN Triangles », I3D 2001) ; arête vive,
// cubique d'Hermite tangente à l'intersection des deux surfaces. Les deux triangles d'une arête reçoivent le même milieu : pas de fente. L'ordre des triangles et les bornes des
// pièces (extras.pieces) suivent. Rend le binaire allongé (J.accessors et J.bufferViews mis à jour).
function decCourber(J, bin) {
  const A = J.accessors, V = J.bufferViews, ajouts = []; let taille = bin.byteLength + 7 & ~7;
  const tab = (i, n, C) => { const v = V[A[i].bufferView], o = (v.byteOffset || 0) + (A[i].byteOffset || 0); return new C(bin, o, n * A[i].count); };
  const poser = (i, T, extra) => { const v = V[A[i].bufferView]; v.byteOffset = taille; v.byteLength = T.byteLength; A[i].byteOffset = 0; Object.assign(A[i], extra); ajouts.push([taille, T]); taille = taille + T.byteLength + 7 & ~7; };
  const casiers = n => { let c = 16; while (c < 2 * n) c *= 2; return c; };                             // taille d'une table à adressage ouvert pour n entrées
  J.scenes[0].nodes.forEach(r => {
    const tol = (J.nodes[r].extras || {}).courbe; if (!tol) return;
    (J.nodes[r].children || []).forEach(c => {
      // ----- primitives de la maille ; sommets confondus : un numéro par place
      const prims = J.meshes[J.nodes[c].mesh].primitives.filter(p => A[p.attributes.NORMAL].componentType === 5122), X = [], G = []; let nP = 0;
      const pl = casiers(prims.reduce((s, p) => s + A[p.attributes.POSITION].count, 0)), C = new Int32Array(pl).fill(-1);
      const place = (x, y, z) => {
        const a = Math.round(x * 2000), b = Math.round(y * 2000), e = Math.round(z * 2000); let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(e, 83492791)) & pl - 1;
        for (let w; (w = C[h]) >= 0; h = h + 1 & pl - 1) if (G[3 * w] === a && G[3 * w + 1] === b && G[3 * w + 2] === e) return w;
        C[h] = nP; G.push(a, b, e); X.push(x, y, z); return nP++;
      };
      const L = prims.map(p => {
        const a = p.attributes, n = A[a.POSITION].count, P = tab(a.POSITION, 3, Float32Array), N = tab(a.NORMAL, 4, Int16Array), iu = a.TEXCOORD_0, U = iu === undefined ? null : tab(iu, 2, A[iu].componentType === 5126 ? Float32Array : Uint16Array);
        const nom = J.materials[p.material].name.replace(/#\d+$/, ''), W = [];
        for (let i = 0; i < n; i++) W.push(place(P[3 * i], P[3 * i + 1], P[3 * i + 2]));
        const Nf = new Array(3 * n); for (let i = 0; i < n; i++) { const x = N[4 * i], y = N[4 * i + 1], z = N[4 * i + 2], l = Math.sqrt(x * x + y * y + z * z) || 1; Nf[3 * i] = x / l; Nf[3 * i + 1] = y / l; Nf[3 * i + 2] = z / l; }
        const I = Array.from(tab(p.indices, 1, A[p.indices].componentType === 5125 ? Uint32Array : Uint16Array)), o = Array.from({ length: I.length / 3 }, (_, i) => i);
        return { p, vif: o.map(() => 1), n0: n, n, W, N: Nf, O: Array.from({ length: n }, (_, i) => N[4 * i + 3]), U: U && Array.from(U), I, o, tol: tol[nom] ?? tol[''] };
      });
      const D = [0, 0, 0];
      const facette = (d, k) => { const a = 3 * d.W[d.I[k]], b = 3 * d.W[d.I[k + 1]], e = 3 * d.W[d.I[k + 2]], ux = X[b] - X[a], uy = X[b + 1] - X[a + 1], uz = X[b + 2] - X[a + 2], vx = X[e] - X[a], vy = X[e + 1] - X[a + 1], vz = X[e + 2] - X[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.sqrt(x * x + y * y + z * z) || 1; return [x / l, y / l, z / l, l]; };      // normale, deux fois l'aire
      const sc = (P, i, Q, j) => P[i] * Q[j] + P[i + 1] * Q[j + 1] + P[i + 2] * Q[j + 2];
      // Flèche de l'arête a → b vue de deux faces (n1a, n1b ; n2a, n2b : normales des bouts de chaque côté) ; rend sa longueur, dans D le déplacement
      const fleche = (a, b, d1, i1a, i1b, f1, d2, i2a, i2b, f2) => {
        const ex = X[b] - X[a], ey = X[b + 1] - X[a + 1], ez = X[b + 2] - X[a + 2], l2 = ex * ex + ey * ey + ez * ez, P = d1.N, Q = d2.N;
        if (Math.min(sc(P, i1a, f1, 0), sc(P, i1b, f1, 0), sc(Q, i2a, f2, 0), sc(Q, i2b, f2, 0)) <= 0.64) return 0;
        const sa = sc(P, i1a, Q, i2a), sb = sc(P, i1b, Q, i2b), L = Math.sqrt(l2);
        if (sa > 0.98 && sb > 0.98) {
          for (let t = 0, j = i1a, k = i2a; t < 2; t++, j = i1b, k = i2b) { const x = P[j] + Q[k], y = P[j + 1] + Q[k + 1], z = P[j + 2] + Q[k + 2], s = (t ? 1 : -1) * (ex * x + ey * y + ez * z) / (x * x + y * y + z * z) / 8; if (!t) { D[0] = s * x; D[1] = s * y; D[2] = s * z; } else { D[0] += s * x; D[1] += s * y; D[2] += s * z; } }
        } else if (sa < 0.9 && sb < 0.9) {
          for (let t = 0, j = i1a, k = i2a; t < 2; t++, j = i1b, k = i2b) {
            const x = P[j + 1] * Q[k + 2] - P[j + 2] * Q[k + 1], y = P[j + 2] * Q[k] - P[j] * Q[k + 2], z = P[j] * Q[k + 1] - P[j + 1] * Q[k], l = Math.sqrt(x * x + y * y + z * z), s = ex * x + ey * y + ez * z;
            if (Math.abs(s) <= 0.76 * L * l) return 0;
            const w = (t ? -1 : 1) * Math.sign(s) * L / l / 8; if (!t) { D[0] = w * x; D[1] = w * y; D[2] = w * z; } else { D[0] += w * x; D[1] += w * y; D[2] += w * z; }
          }
        } else return 0;
        const f = Math.sqrt(D[0] * D[0] + D[1] * D[1] + D[2] * D[2]); return f > Math.min(0.13 * L, 0.5) || f < 0.005 * L || (sa > 0.98 && f > 0.25 * Math.min(f1[3], f2[3]) / L) ? 0 : f;
      };
      let change = false;
      for (let tour = 0; tour < 5; tour++) {
        // ----- arêtes : les deux triangles qui les partagent (−2 : plus de deux) ; milieux de celles qu'il faut couper. Après la première passe, seules celles des triangles
        // recoupés (vif) sont à revoir. Table à adressage ouvert : KA, KB, les deux places d'une arête ; E1, E2, ses deux demi-arêtes (rang × 64 + primitive) ; MI, son milieu
        const nc = casiers(L.reduce((s, d) => s + 3 * d.vif.reduce((t, v) => t + v, 0), 0)), KA = new Int32Array(nc).fill(-1), KB = new Int32Array(nc), E1 = new Int32Array(nc), E2 = new Int32Array(nc).fill(-1), MI = new Int32Array(nc).fill(-1), mil = [];
        const casier = (a, b) => { if (a > b) { const t = a; a = b; b = t; } let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663)) & nc - 1; while (KA[h] >= 0 && (KA[h] !== a || KB[h] !== b)) h = h + 1 & nc - 1; return h; };
        L.forEach((d, q) => { for (let k = 0; k < d.I.length; k++) { if (!d.vif[(k - k % 3) / 3]) continue; const a = d.W[d.I[k]], b = d.W[d.I[k % 3 === 2 ? k - 2 : k + 1]]; if (a === b) continue;
          const h = casier(a, b); if (KA[h] < 0) { KA[h] = Math.min(a, b); KB[h] = Math.max(a, b); E1[h] = k * 64 + q; } else E2[h] = E2[h] === -1 ? k * 64 + q : -2; } });
        for (let c = 0; c < nc; c++) {
          if (KA[c] < 0 || E2[c] < 0) continue;
          const d1 = L[E1[c] % 64], k1 = Math.floor(E1[c] / 64), d2 = L[E2[c] % 64], k2 = Math.floor(E2[c] / 64), s = k => k % 3 === 2 ? k - 2 : k + 1;
          if (d1.W[d1.I[k1]] !== d2.W[d2.I[s(k2)]]) continue;
          const a = d1.W[d1.I[k1]], b = d1.W[d1.I[s(k1)]], t = Math.min(d1.tol, d2.tol), x = X[3 * b] - X[3 * a], y = X[3 * b + 1] - X[3 * a + 1], z = X[3 * b + 2] - X[3 * a + 2]; if (x * x + y * y + z * z < 59 * t * t) continue;      // flèche ≤ 0,13 fois la longueur
          const f = fleche(3 * a, 3 * b, d1, 3 * d1.I[k1], 3 * d1.I[s(k1)], facette(d1, k1 - k1 % 3), d2, 3 * d2.I[s(k2)], 3 * d2.I[k2], facette(d2, k2 - k2 % 3));
          if (f > t) { MI[c] = mil.length; mil.push([(X[3 * a] + X[3 * b]) / 2 + D[0], (X[3 * a + 1] + X[3 * b + 1]) / 2 + D[1], (X[3 * a + 2] + X[3 * b + 2]) / 2 + D[2], -1]); }
        }
        if (!mil.length) break; change = true;
        // ----- triangles recoupés sur place
        L.forEach(d => {
          const neufs = new Map(), I = d.I, J2 = [], o2 = [], vif = [];
          const milieu = (i, j) => {
            const a = d.W[i], b = d.W[j], ab = casier(a, b), m = KA[ab] < 0 || MI[ab] < 0 ? null : mil[MI[ab]]; if (!m) return -1;
            const c = i < j ? i * 1048576 + j : j * 1048576 + i; let n = neufs.get(c); if (n !== undefined) return n;
            if (m[3] < 0) { m[3] = nP++; X.push(m[0], m[1], m[2]); }
            n = d.n++; neufs.set(c, n); d.W.push(m[3]); d.O.push(Math.round((d.O[i] + d.O[j]) / 2)); if (d.U) d.U.push((d.U[2 * i] + d.U[2 * j]) / 2, (d.U[2 * i + 1] + d.U[2 * j + 1]) / 2);
            // normale : interpolation quadratique (Vlachos 2001), qui rend l'inflexion d'une surface en S
            const N = d.N, ex = X[3 * b] - X[3 * a], ey = X[3 * b + 1] - X[3 * a + 1], ez = X[3 * b + 2] - X[3 * a + 2], x = N[3 * i] + N[3 * j], y = N[3 * i + 1] + N[3 * j + 1], z = N[3 * i + 2] + N[3 * j + 2], s = 2 * (ex * x + ey * y + ez * z) / (ex * ex + ey * ey + ez * ez);
            const hx = x - s * ex, hy = y - s * ey, hz = z - s * ez, h = 2 * (Math.sqrt(hx * hx + hy * hy + hz * hz) || 1), px = x / 4 + hx / h, py = y / 4 + hy / h, pz = z / 4 + hz / h, l = Math.sqrt(px * px + py * py + pz * pz) || 1; N.push(px / l, py / l, pz / l);
            return n;
          };
          const d2 = (i, j) => { const a = 3 * d.W[i], b = 3 * d.W[j]; return (X[a] - X[b]) ** 2 + (X[a + 1] - X[b + 1]) ** 2 + (X[a + 2] - X[b + 2]) ** 2; };
          for (let k = 0; k < I.length; k += 3) {
            if (!d.vif[k / 3]) { J2.push(I[k], I[k + 1], I[k + 2]); o2.push(d.o[k / 3]); vif.push(0); continue; }
            const v = [I[k], I[k + 1], I[k + 2]], m = [milieu(v[0], v[1]), milieu(v[1], v[2]), milieu(v[2], v[0])], n = (m[0] >= 0) + (m[1] >= 0) + (m[2] >= 0), n0 = J2.length;
            if (!n) J2.push(...v);
            else if (n === 3) J2.push(v[0], m[0], m[2], m[0], v[1], m[1], m[2], m[1], v[2], m[0], m[1], m[2]);
            else {
              const q = n === 1 ? m.findIndex(x => x >= 0) : m.findIndex(x => x < 0), a = v[q], b = v[(q + 1) % 3], e = v[(q + 2) % 3];
              if (n === 1) J2.push(a, m[q], e, m[q], b, e);
              else { const s = m[(q + 1) % 3], t = m[(q + 2) % 3]; J2.push(s, e, t); if (d2(a, s) <= d2(b, t)) J2.push(a, b, s, a, s, t); else J2.push(a, b, t, b, s, t); }
            }
            for (let i = n0; i < J2.length; i += 3) { o2.push(d.o[k / 3]); vif.push(n ? 1 : 0); }
          }
          d.I = J2; d.o = o2; d.vif = vif;
        });
      }
      if (!change) return;
      // ----- écriture
      L.forEach(d => {
        if (d.n === d.n0) return;
        const a = d.p.attributes, n = d.n, P = new Float32Array(3 * n), N = new Int16Array(4 * n);
        for (let i = 0; i < n; i++) { for (let q = 0; q < 3; q++) { P[3 * i + q] = X[3 * d.W[i] + q]; N[4 * i + q] = Math.floor(d.N[3 * i + q] * 32767 + 0.5); } N[4 * i + 3] = d.O[i]; }
        poser(a.POSITION, P, { count: n }); const v = V[A[a.NORMAL].bufferView]; poser(a.NORMAL, N, { count: n }); v.byteStride = 8;
        if (a._AO !== undefined) Object.assign(A[a._AO], { count: n, byteOffset: 6 });
        if (d.U) { const iu = a.TEXCOORD_0; poser(iu, A[iu].componentType === 5126 ? Float32Array.from(d.U) : Uint16Array.from(d.U, x => Math.floor(x + 0.5)), { count: n }); }
        poser(d.p.indices, n < 65536 ? Uint16Array.from(d.I) : Uint32Array.from(d.I), { count: d.I.length, componentType: n < 65536 ? 5123 : 5125 });
        const pieces = d.p.extras && d.p.extras.pieces;
        if (pieces) { const deb = new Map(), nb = new Map(); d.o.forEach((t, i) => { if (!deb.has(t)) deb.set(t, i); nb.set(t, (nb.get(t) || 0) + 1); }); pieces.forEach(q => { let s = 0; for (let t = q[1] / 3; t < (q[1] + q[2]) / 3; t++) s += nb.get(t); q[1] = 3 * deb.get(q[1] / 3); q[2] = 3 * s; }); }
      });
    });
  });
  if (!ajouts.length) return bin;
  const S = new ArrayBuffer(taille), O = new Uint8Array(S); O.set(new Uint8Array(bin)); ajouts.forEach(([o, T]) => O.set(new Uint8Array(T.buffer), o)); return S;
}
// Une image (WebP, JPEG, PNG) → ImageBitmap, sans conversion de couleur ; cote : réduite à ce côté si elle est plus grande (machine sans marge)
async function decImage(u8, type, cote) {
  const o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }, i = await createImageBitmap(new Blob([u8], { type }), o);
  if (!cote || Math.max(i.width, i.height) <= cote) return i;
  const k = cote / Math.max(i.width, i.height), r = await createImageBitmap(i, Object.assign({ resizeWidth: Math.round(i.width * k), resizeHeight: Math.round(i.height * k), resizeQuality: 'medium' }, o));
  i.close(); return r;
}
// Maillages et lumière du pack du décor (faire_decor.py ; vues, E, prims, mailles : son en-tête) : { env : pixels RGBE, prims : [{ pos, nor, uv, ix, sphere }] }
// Maillages : un seul bloc ; par primitive, chaque indice compté depuis le premier sommet jamais vu, puis, colonne par colonne (position, normale, uv), l'écart de
// chaque sommet au précédent, en plans d'octets (coder_maille)
async function decDecor(buf, base, vues, E, prims, mailles) {
  const vue = i => new Uint8Array(buf, base + vues[i][0], vues[i][1]), n = E.w * E.h, raw = await decGonfler(vue(E.vue), 4 * n), env = new Uint8Array(4 * n), R = [];
  for (let i = 0; i < n; i++) { env[4 * i] = raw[i]; env[4 * i + 1] = raw[n + i]; env[4 * i + 2] = raw[2 * n + i]; env[4 * i + 3] = raw[3 * n + i]; }
  const b = await decGonfler(vue(mailles.vue), mailles.octets); let o = 0;
  const plans = (n, g) => { const U = new Uint32Array(n); for (let k = 0; k < g; k++) for (let i = 0; i < n; i++) U[i] |= b[o++] << 8 * k; return U; };
  for (const p of prims) {
    const nv = p.nv, X = plans(p.ni, p.i32 ? 3 : 2), ix = new (p.i32 ? Uint32Array : Uint16Array)(p.ni), pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 3), uv = new Float32Array(nv * 2);
    for (let i = 0, h = 0; i < p.ni; i++) { ix[i] = h - X[i]; if (!X[i]) h++; }
    for (let a = 0; a < 3; a++) { const U = plans(nv, 2); for (let i = 0, v = 0; i < nv; i++) { v = v + (U[i] >>> 1 ^ -(U[i] & 1)) << 16 >> 16; pos[3 * i + a] = p.c[a] + v / 32767 * p.h[a]; } }
    for (let a = 0; a < 3; a++) for (let i = 0, v = 0; i < nv; i++) { v = v + b[o++] << 24 >> 24; nor[3 * i + a] = v; }
    for (let a = 0; a < 2; a++) { const U = plans(nv, 2); for (let i = 0, v = 0; i < nv; i++) { v = v + (U[i] >>> 1 ^ -(U[i] & 1)) & 65535; uv[2 * i + a] = p.u0[a] + v / 65535 * p.su[a]; } }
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
    const F = [decGonfler, decInflate, decGlb, decSphere, decMailles, decCourber, decImage, decDecor], src = '"use strict";\n' + F.map(String).join('\n') + '\nconst decCede = ' + decCede + ', DEC_FAIRE = { decGlb, decImage, decDecor };\n'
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
