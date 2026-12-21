// ---------- Image photographique, 1 / 5 : arbres d'accélération du lancer de rayons (2026-12-21) ----------
// Le lanceur de rayons (src/photo/nuanceurs.js) cherche la première surface rencontrée par un rayon parmi des millions de triangles. Deux étages d'arbres :
//   - un arbre par géométrie, dans le repère de la pièce, construit une fois dans des fils à part (Worker) : la page n'est jamais figée ;
//   - un petit arbre des pièces posées (une boîte par pièce), refait sur place à chaque nouvelle posture : une à deux millisecondes.
// photoArbre et photoMaille sont des fonctions pures, sans THREE ni page : elles sont envoyées telles quelles aux Workers.
// Construction : coupes par casiers au moindre coût de surface (I. Wald, « On fast construction of SAH-based bounding volume hierarchies », IEEE Symposium on
// Interactive Ray Tracing, 2007), puis arbre binaire replié en nœuds de quatre enfants à boîtes quantifiées sur 8 bits (H. Ylitie, T. Karras, S. Laine,
// « Efficient incoherent ray traversal on GPUs through compressed wide BVHs », High Performance Graphics, 2017 : ici quatre enfants au lieu de huit).

// B : boîtes (min xyz, max xyz), n boîtes, maxF : boîtes par feuille (6 au plus). Rend { N : nœuds (12 entiers chacun), nn : leur nombre, ordre : rang d'origine
// de chaque boîte dans l'ordre des feuilles, boite : la boîte de tout }.
// Un nœud : [origine x, y, z (bits de flottants), exposants des trois pas (6 bits chacun, décalés de 32) et nature des enfants (3 bits chacun : 0 vide, 1 nœud,
// n + 1 feuille de n boîtes)], [min x, min y, min z, max x des quatre enfants, 8 bits chacun], [max y, max z, premier enfant nœud, première boîte des feuilles].
function photoArbre(B, n, maxF) {
  const ord = new Uint32Array(n), C = new Float32Array(3 * n), M = Math.max(1, 2 * n), NB = new Float32Array(6 * M), G = new Int32Array(M).fill(-1), D = new Uint32Array(M), K = new Uint32Array(M);
  for (let i = 0; i < n; i++) { ord[i] = i; for (let a = 0; a < 3; a++) C[3 * i + a] = 0.5 * (B[6 * i + a] + B[6 * i + 3 + a]); }
  const Q = 16, cnt = new Int32Array(3 * Q), bb = new Float32Array(18 * Q), cg = new Float32Array(Q), ag = new Float32Array(Q), pile = [0], INF = Infinity;
  const aire = (x, y, z) => x * y + y * z + z * x;
  let nb = 1; K[0] = n;
  while (pile.length) {
    const i = pile.pop(), s = D[i], e = s + K[i], k = K[i];
    let x0 = INF, y0 = INF, z0 = INF, x1 = -INF, y1 = -INF, z1 = -INF, cx0 = INF, cy0 = INF, cz0 = INF, cx1 = -INF, cy1 = -INF, cz1 = -INF;
    for (let j = s; j < e; j++) {
      const o = ord[j], b = 6 * o, c = 3 * o;
      if (B[b] < x0) x0 = B[b]; if (B[b + 1] < y0) y0 = B[b + 1]; if (B[b + 2] < z0) z0 = B[b + 2]; if (B[b + 3] > x1) x1 = B[b + 3]; if (B[b + 4] > y1) y1 = B[b + 4]; if (B[b + 5] > z1) z1 = B[b + 5];
      const u = C[c], v = C[c + 1], w = C[c + 2]; if (u < cx0) cx0 = u; if (u > cx1) cx1 = u; if (v < cy0) cy0 = v; if (v > cy1) cy1 = v; if (w < cz0) cz0 = w; if (w > cz1) cz1 = w;
    }
    const q = 6 * i; NB[q] = x0; NB[q + 1] = y0; NB[q + 2] = z0; NB[q + 3] = x1; NB[q + 4] = y1; NB[q + 5] = z1;
    if (k <= 1) continue;
    const lo = [cx0, cy0, cz0], ex = [cx1 - cx0, cy1 - cy0, cz1 - cz0];
    let mc = INF, ma = -1, mb = 0;
    if (ex[0] > 0 || ex[1] > 0 || ex[2] > 0) {
      cnt.fill(0); for (let j = 0; j < 3 * Q; j++) { const b = 6 * j; bb[b] = bb[b + 1] = bb[b + 2] = INF; bb[b + 3] = bb[b + 4] = bb[b + 5] = -INF; }
      const ks = ex.map(v => v > 0 ? Q * 0.99999 / v : 0);
      for (let j = s; j < e; j++) {
        const o = ord[j], b = 6 * o, c = 3 * o;
        for (let a = 0; a < 3; a++) {
          if (!ks[a]) continue;
          const r = a * Q + ((C[c + a] - lo[a]) * ks[a] | 0), p = 6 * r; cnt[r]++;
          if (B[b] < bb[p]) bb[p] = B[b]; if (B[b + 1] < bb[p + 1]) bb[p + 1] = B[b + 1]; if (B[b + 2] < bb[p + 2]) bb[p + 2] = B[b + 2];
          if (B[b + 3] > bb[p + 3]) bb[p + 3] = B[b + 3]; if (B[b + 4] > bb[p + 4]) bb[p + 4] = B[b + 4]; if (B[b + 5] > bb[p + 5]) bb[p + 5] = B[b + 5];
        }
      }
      for (let a = 0; a < 3; a++) {
        if (!ks[a]) continue;
        let u0 = INF, u1 = INF, u2 = INF, u3 = -INF, u4 = -INF, u5 = -INF, t = 0;
        const plus = p => { if (bb[p] < u0) u0 = bb[p]; if (bb[p + 1] < u1) u1 = bb[p + 1]; if (bb[p + 2] < u2) u2 = bb[p + 2]; if (bb[p + 3] > u3) u3 = bb[p + 3]; if (bb[p + 4] > u4) u4 = bb[p + 4]; if (bb[p + 5] > u5) u5 = bb[p + 5]; };
        for (let r = 0; r < Q - 1; r++) { const c = cnt[a * Q + r]; if (c) { t += c; plus(6 * (a * Q + r)); } cg[r] = t; ag[r] = t ? aire(u3 - u0, u4 - u1, u5 - u2) * t : 0; }
        u0 = u1 = u2 = INF; u3 = u4 = u5 = -INF; t = 0;
        for (let r = Q - 1; r > 0; r--) { const c = cnt[a * Q + r]; if (c) { t += c; plus(6 * (a * Q + r)); } if (!t || !cg[r - 1]) continue; const v = ag[r - 1] + aire(u3 - u0, u4 - u1, u5 - u2) * t; if (v < mc) { mc = v; ma = a; mb = r; } }
      }
    }
    const A = aire(x1 - x0, y1 - y0, z1 - z0);
    if (k <= maxF && !(ma >= 0 && mc + 0.9 * A < k * A)) continue;      // feuille : la couper ne ferait rien gagner
    let m = s;
    if (ma >= 0) {
      const ks = Q * 0.99999 / ex[ma], l = lo[ma]; let f = e - 1;
      while (m <= f) { const o = ord[m]; if (((C[3 * o + ma] - l) * ks | 0) < mb) m++; else { ord[m] = ord[f]; ord[f--] = o; } }
    }
    if (m === s || m === e) m = s + (k >> 1);                              // centres confondus : moitié-moitié
    const g = nb; nb += 2; G[i] = g; D[g] = s; K[g] = m - s; D[g + 1] = m; K[g + 1] = e - m; pile.push(g, g + 1);
  }
  // ----- Repli en nœuds de quatre enfants -----
  const N = new Uint32Array(12 * nb), F = new Float32Array(N.buffer), ordre = new Uint32Array(n), aN = i => { const q = 6 * i; return aire(NB[q + 3] - NB[q], NB[q + 4] - NB[q + 1], NB[q + 5] - NB[q + 2]); };
  let nn = 1, nt = 0; const P = n ? [0, 0] : [];
  while (P.length) {
    const i4 = P.pop(), i2 = P.pop(), ch = G[i2] < 0 ? [i2] : [G[i2], G[i2] + 1];
    while (ch.length < 4) { let m = -1, a = -1; for (let j = 0; j < ch.length; j++) if (G[ch[j]] >= 0) { const v = aN(ch[j]); if (v > a) { a = v; m = j; } } if (m < 0) break; const g = G[ch[m]]; ch.splice(m, 1, g, g + 1); }
    const w = 12 * i4, O = [INF, INF, INF], H = [-INF, -INF, -INF]; let meta = 0;
    for (const c of ch) for (let a = 0; a < 3; a++) { const l = NB[6 * c + a], h = NB[6 * c + 3 + a]; if (l < O[a]) O[a] = l; if (h > H[a]) H[a] = h; }
    const S = [0, 0, 0];
    for (let a = 0; a < 3; a++) { const x = H[a] - O[a]; let q = x > 0 ? Math.max(-32, Math.ceil(Math.log2(x / 255))) : -32; while (x > 255 * 2 ** q) q++; S[a] = 2 ** q; meta |= q + 32 << 6 * a; F[w + a] = O[a]; }
    N[w + 10] = nn; N[w + 11] = nt;
    ch.forEach((c, j) => {
      for (let a = 0; a < 3; a++) {
        const l = Math.max(0, Math.floor((NB[6 * c + a] - O[a]) / S[a])), h = Math.min(255, Math.ceil((NB[6 * c + 3 + a] - O[a]) / S[a]));
        N[w + 4 + a] |= l << 8 * j; N[w + 7 + a] |= h << 8 * j;
      }
      if (G[c] >= 0) { meta |= 1 << 18 + 3 * j; P.push(c, nn++); }
      else { meta |= K[c] + 1 << 18 + 3 * j; for (let t = D[c]; t < D[c] + K[c]; t++) ordre[nt++] = ord[t]; }
    });
    N[w + 3] = meta;
  }
  return { N: N.slice(0, 12 * nn), nn, ordre, boite: Array.from(NB.subarray(0, 6)) };
}

// Une géométrie : J = { n sommets, idx : indices ou null, i0 : à retrancher aux indices, pos, nor, ao, uv, phR : { a tableau, s pas, o décalage, k facteur } ou absents }.
// Rend { nt, nn, N : nœuds, T : triangles (12 flottants : un sommet, deux arêtes), A : attributs (8 entiers : trois normales octaédriques 2 × 16 bits et l'occlusion
// des trois sommets ; trois coordonnées de texture 2 × 16 bits ; numéro du repère de la pièce, 09_matieres_photo.js), uv : [décalage, échelle], boite }.
// Normales : le modèle les code sur 8 bits (± 0,4°), trop peu pour un reflet net : un cylindre poli y montre des marches. On les recalcule des faces voisines (pondérées par
// l'angle), et on ne garde que ce qui reste dans la case d'arrondi du codage : la normale d'origine n'est jamais contredite, seulement précisée.
function photoMaille(J) {
  const n = J.n, P = new Float32Array(3 * n), lire = (S, d) => { const R = new Float32Array(d * n); if (S.k === 1 && S.s === d && !S.o) { R.set(S.a.subarray(0, d * n)); return R; } for (let i = 0; i < n; i++) for (let q = 0; q < d; q++) R[d * i + q] = S.a[i * S.s + S.o + q] * S.k; return R; };
  P.set(lire(J.pos, 3));
  const m = Math.floor((J.idx ? J.idx.length : n) / 3), I = new Uint32Array(3 * m), FN = new Float32Array(3 * m); let nt = 0;
  for (let t = 0; t < m; t++) {
    const a = J.idx ? J.idx[3 * t] - J.i0 : 3 * t, b = J.idx ? J.idx[3 * t + 1] - J.i0 : 3 * t + 1, c = J.idx ? J.idx[3 * t + 2] - J.i0 : 3 * t + 2;
    const ux = P[3 * b] - P[3 * a], uy = P[3 * b + 1] - P[3 * a + 1], uz = P[3 * b + 2] - P[3 * a + 2], vx = P[3 * c] - P[3 * a], vy = P[3 * c + 1] - P[3 * a + 1], vz = P[3 * c + 2] - P[3 * a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.sqrt(x * x + y * y + z * z);
    if (!(l > 1e-10)) continue;                                            // triangle réduit à un trait
    I[3 * nt] = a; I[3 * nt + 1] = b; I[3 * nt + 2] = c; FN[3 * nt] = x / l; FN[3 * nt + 1] = y / l; FN[3 * nt + 2] = z / l; nt++;
  }
  let Nr;
  if (J.nor) {
    Nr = lire(J.nor, 3); const pas = J.nor.k;
    if (pas > 1e-3 && pas < 1) {                                           // codées sur 8 bits : à préciser
      let T = 1; while (T < 2 * n) T *= 2;
      const tab = new Int32Array(T).fill(-1), g = new Int32Array(n), PI = new Int32Array(P.buffer), S = new Float32Array(3 * n), R = J.nor;
      for (let i = 0; i < n; i++) {
        const r = i * R.s + R.o, kx = PI[3 * i], ky = PI[3 * i + 1], kz = PI[3 * i + 2], kn = (R.a[r] & 255) | (R.a[r + 1] & 255) << 8 | (R.a[r + 2] & 255) << 16;
        let h = Math.imul(kx, 0x9E3779B1) ^ Math.imul(ky, 0x85EBCA6B) ^ Math.imul(kz, 0xC2B2AE35) ^ Math.imul(kn, 0x27D4EB2F); h = (h ^ h >>> 15) & T - 1;
        for (;;) {
          const j = tab[h]; if (j < 0) { tab[h] = i; g[i] = i; break; }
          const s = j * R.s + R.o;
          if (PI[3 * j] === kx && PI[3 * j + 1] === ky && PI[3 * j + 2] === kz && R.a[s] === R.a[r] && R.a[s + 1] === R.a[r + 1] && R.a[s + 2] === R.a[r + 2]) { g[i] = j; break; }
          h = h + 1 & T - 1;
        }
      }
      for (let t = 0; t < nt; t++) for (let q = 0; q < 3; q++) {
        const a = I[3 * t + q], b = I[3 * t + (q + 1) % 3], c = I[3 * t + (q + 2) % 3];
        const ux = P[3 * b] - P[3 * a], uy = P[3 * b + 1] - P[3 * a + 1], uz = P[3 * b + 2] - P[3 * a + 2], vx = P[3 * c] - P[3 * a], vy = P[3 * c + 1] - P[3 * a + 1], vz = P[3 * c + 2] - P[3 * a + 2];
        const l = Math.sqrt((ux * ux + uy * uy + uz * uz) * (vx * vx + vy * vy + vz * vz)), w = l > 0 ? Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy + uz * vz) / l))) : 0, d = 3 * g[a];
        S[d] += w * FN[3 * t]; S[d + 1] += w * FN[3 * t + 1]; S[d + 2] += w * FN[3 * t + 2];
      }
      for (let i = 0; i < n; i++) {
        const d = 3 * g[i], l = Math.hypot(S[d], S[d + 1], S[d + 2]), q = Math.hypot(Nr[3 * i], Nr[3 * i + 1], Nr[3 * i + 2]); if (!(l > 1e-6)) continue;
        for (let a = 0; a < 3; a++) Nr[3 * i + a] += Math.max(-0.52 * pas, Math.min(0.52 * pas, S[d + a] / l * q - Nr[3 * i + a]));
      }
    }
  }
  // ----- Coordonnées de texture : ramenées à [0, 1] par une échelle propre à la géométrie -----
  const U = J.uv ? lire(J.uv, 2) : null, uv = [0, 0, 1, 1];
  if (U) { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < n; i++) { const x = U[2 * i], y = U[2 * i + 1]; if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; }
    if (a < 0 || b < 0 || c > 1 || d > 1) { uv[0] = a; uv[1] = b; uv[2] = Math.max(1e-9, c - a); uv[3] = Math.max(1e-9, d - b); } }
  // ----- Arbre -----
  const B = new Float32Array(6 * nt); let mx = 0; for (let i = 0; i < 3 * n; i++) { const x = P[i] < 0 ? -P[i] : P[i]; if (x > mx) mx = x; } const marge = 1e-5 + 5e-7 * mx;
  for (let t = 0; t < nt; t++) {
    const i = 3 * I[3 * t], j = 3 * I[3 * t + 1], k = 3 * I[3 * t + 2], b = 6 * t;
    for (let a = 0; a < 3; a++) { const x = P[i + a], y = P[j + a], z = P[k + a]; let l = x, h = x; if (y < l) l = y; else if (y > h) h = y; if (z < l) l = z; else if (z > h) h = z; B[b + a] = l - marge; B[b + 3 + a] = h + marge; }
  }
  const X = photoArbre(B, nt, 4), T = new Float32Array(12 * nt), A = new Uint32Array(8 * nt), ao = J.ao ? lire(J.ao, 1) : null, rep = J.phR ? lire(J.phR, 1) : null;
  // attributs codés une fois par sommet (ou par triangle quand le modèle n'a pas de normales)
  const S = Nr || FN, no = S.length / 3, O = new Uint32Array(no), V = U && new Uint32Array(n), Z = ao && new Uint8Array(n);
  for (let i = 0; i < no; i++) {
    const x = S[3 * i], y = S[3 * i + 1], z = S[3 * i + 2], ax = x < 0 ? -x : x, ay = y < 0 ? -y : y, l = ax + ay + (z < 0 ? -z : z) || 1; let u = x / l, v = y / l;
    if (z < 0) { const a = (1 - ay / l) * (x >= 0 ? 1 : -1); v = (1 - ax / l) * (y >= 0 ? 1 : -1); u = a; }
    O[i] = (Math.round(u * 32767) & 65535 | (Math.round(v * 32767) & 65535) << 16) >>> 0;
  }
  if (V) for (let i = 0; i < n; i++) V[i] = (Math.round((U[2 * i] - uv[0]) / uv[2] * 65535) & 65535 | (Math.round((U[2 * i + 1] - uv[1]) / uv[3] * 65535) & 65535) << 16) >>> 0;
  if (Z) for (let i = 0; i < n; i++) { const x = ao[i]; Z[i] = x > 1 ? 255 : x > 0 ? 255 * x + 0.5 : 0; }
  for (let j = 0; j < nt; j++) {
    const t = X.ordre[j], a = I[3 * t], b = I[3 * t + 1], c = I[3 * t + 2], w = 12 * j, r = 8 * j;
    for (let q = 0; q < 3; q++) { const x = P[3 * a + q]; T[w + q] = x; T[w + 4 + q] = P[3 * b + q] - x; T[w + 8 + q] = P[3 * c + q] - x; }
    if (Nr) { A[r] = O[a]; A[r + 1] = O[b]; A[r + 2] = O[c]; } else A[r] = A[r + 1] = A[r + 2] = O[t];
    A[r + 3] = Z ? Z[a] | Z[b] << 8 | Z[c] << 16 : 0xFFFFFF;
    if (V) { A[r + 4] = V[a]; A[r + 5] = V[b]; A[r + 6] = V[c]; }
    if (rep) A[r + 7] = rep[a];
  }
  return { nt, nn: X.nn, N: X.N, T, A, uv, boite: X.boite };
}

// ----- Fils de calcul : créés à la première demande, fermés quand la photo est libérée -----
const PHF = { fils: null, file: [], jobs: new Map(), id: 0 };
function photoFils() {
  if (PHF.fils) return PHF.fils;
  PHF.fils = [];
  try {
    const src = photoArbre + '\n' + photoMaille + '\nonmessage = e => { let r = null, x = ""; try { r = photoMaille(e.data); } catch (z) { x = String(z); } postMessage({ id: e.data.id, r, x }, r ? [r.N.buffer, r.T.buffer, r.A.buffer] : []); };';
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })), k = Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 4) - 2));
    for (let i = 0; i < k; i++) { const w = new Worker(url), f = { w, libre: true }; w.onmessage = e => { f.libre = true; photoFilRecu(e.data); }; w.onerror = () => { f.mort = true; photoFilRecu({ id: f.id, r: null, x: 'fil interrompu' }); }; PHF.fils.push(f); }
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch (e) { PHF.fils = []; }
  return PHF.fils;
}
// Promesse de l'arbre d'une géométrie. gros : nombre de triangles (les plus lourdes d'abord : les fils finissent ensemble)
function photoArbreDemande(J, gros, copies) {
  return new Promise((ok, non) => { const id = J.id = ++PHF.id; PHF.jobs.set(id, { ok, non }); PHF.file.push({ J, gros, copies }); PHF.file.sort((a, b) => a.gros - b.gros); photoFilSuite(); });
}
function photoFilSuite() {
  for (const f of photoFils()) { if (!f.libre || f.mort || !PHF.file.length) continue; const { J, copies } = PHF.file.pop(); f.libre = false; f.id = J.id; f.w.postMessage(J, copies); }
}
function photoFilRecu({ id, r, x }) { const j = PHF.jobs.get(id); if (j) { PHF.jobs.delete(id); r ? j.ok(r) : j.non(new Error(x)); } photoFilSuite(); }
function photoFilsFin() { (PHF.fils || []).forEach(f => f.w.terminate()); PHF.fils = null; PHF.file.length = 0; PHF.jobs.forEach(j => j.non(new Error('photo libérée'))); PHF.jobs.clear(); }
