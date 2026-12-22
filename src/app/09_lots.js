// ---------- Lots : moins d'appels de dessin, moins de triangles, sans toucher au modèle (2026-12-21) ----------
// Un robot, son poste et son atelier sont faits de centaines de petites mailles (vis, bagues, pieds, profilés) : autant d'appels de dessin, que le processeur
// paie un par un, deux fois quand la carte d'ombres est refaite. Un lot est une seule maille qui dessine à leur place toutes les pièces de même matière portées
// par le même nœud mobile. Le modèle lui-même ne change pas : les pièces restent dans le graphe (leçons, écorché en coupe, choc, voile du bras, mesures),
// seulement posées sur un calque que la caméra ne voit pas (LOTS.calque). Le lot est rangé à part (E.g), sa matrice est celle de son porteur.
//   1. Porteurs. lotsVifs essaie la pose, la pince et les outils du robot : tout nœud qui bouge est un porteur, et on ne fusionne qu'à l'intérieur d'un porteur.
//   2. Surveillance (lotsVeille, à chaque image). Une pièce qui se met à bouger défait son lot, qui est refait sans elle ; des pièces dont la matière ou la
//      visibilité ne sont plus les mêmes, ou deviennent translucides (l'ordre de mélange compterait), le suspendent : elles se dessinent elles-mêmes. L'image est
//      donc toujours celle des pièces.
//   3. Calcul. lotCalcul est une fonction pure, exécutée dans un fil à part (Worker) : la page n'est jamais figée ; sans Worker, un lot après l'autre.
//   4. Niveaux de détail (paliers bas des machines sans carte dédiée : qualityLod). Le même calcul regroupe les sommets par cellules de quelques dixièmes à quelques
//      millimètres, choisies plus petites qu'un pixel à la distance de la caméra : rien ne saute à l'écran ;
//      au plus bas (LOTS.mini), une pièce plus petite qu'un pixel n'est pas dessinée. Au rendu « haute », aucune simplification.
// ?lots=0 : sans lots (comparaison au pixel).
const LOTS = { on: new URLSearchParams(location.search).get('lots') !== '0', calque: 30, gros: 20000, niv: [0, 0.6, 1.3, 2.8, 6], lod: 0, mini: 0, ens: [], w: undefined, id: 0, jobs: new Map(), envoi: 0, fige: new WeakSet(), caches: new WeakMap() };

// ----- Calcul d'un lot : fonction pure, sans THREE ni page (elle est aussi envoyée telle quelle au Worker) -----
// J = { src : [{ n sommets, m : matrice vers le repère du porteur (16 nombres, en colonnes) ou null, idx : indices ou null, i0 : à retrancher aux indices,
//       pos, nor, ao, uv, uv2, col : { a tableau, s pas, o décalage, k facteur } ou absent }], grain : garder la place et la normale d'origine de chaque sommet
//       (le grain procédural s'y accroche), tex : la matière a des images, nc : composantes de la couleur, e : côté des cellules (mm ; 0 : rien n'est simplifié) }.
// Rend { P, Q, U, U2, C, G, H, I, s } : positions, normales et occlusion (int16), coordonnées de texture, couleur, place et normale d'origine, indices, sphère.
function lotCalcul(J) {
  let N = 0, K = 0; for (const s of J.src) { N += s.n; K += s.idx ? s.idx.length : s.n; }
  const S0 = J.src[0], ao = !!S0.ao, uv = !!S0.uv, uv2 = !!S0.uv2, nc = S0.col ? J.nc : 0, gr = !!J.grain;
  let P = new Float32Array(3 * N), Q = new Int16Array(4 * N), U = uv && new Float32Array(2 * N), U2 = uv2 && new Float32Array(2 * N), C = nc && new Float32Array(nc * N), G = gr && new Float32Array(4 * N), H = gr && new Int16Array(4 * N), I = new Uint32Array(K);
  const s16 = x => Math.round(Math.max(-1, Math.min(1, x)) * 32767); let v0 = 0, k0 = 0;
  for (const s of J.src) {
    const m = s.m, A = s.pos, B = s.nor; let c = null, inv = false;
    if (m) {      // normales : cofacteurs (inverse transposée, au signe du déterminant près)
      const a = m[0], b = m[4], d = m[8], e = m[1], f = m[5], g = m[9], h = m[2], i = m[6], j = m[10];
      c = [f * j - g * i, g * h - e * j, e * i - f * h, d * i - b * j, a * j - d * h, b * h - a * i, b * g - d * f, d * e - a * g, a * f - b * e];
      inv = a * c[0] + b * c[1] + d * c[2] < 0; if (inv) c = c.map(x => -x);
    }
    for (let i = 0; i < s.n; i++) {
      const p = i * A.s + A.o, n = i * B.s + B.o, x = A.a[p] * A.k, y = A.a[p + 1] * A.k, z = A.a[p + 2] * A.k, v = v0 + i;
      let nx = B.a[n] * B.k, ny = B.a[n + 1] * B.k, nz = B.a[n + 2] * B.k;
      if (gr) { G[4 * v] = x; G[4 * v + 1] = y; G[4 * v + 2] = z; H[4 * v] = s16(nx); H[4 * v + 1] = s16(ny); H[4 * v + 2] = s16(nz); }      // G.w = 0 : « lire la place d'origine »
      if (m) {
        P[3 * v] = m[0] * x + m[4] * y + m[8] * z + m[12]; P[3 * v + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; P[3 * v + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
        const a = c[0] * nx + c[1] * ny + c[2] * nz, b = c[3] * nx + c[4] * ny + c[5] * nz, d = c[6] * nx + c[7] * ny + c[8] * nz; nx = a; ny = b; nz = d;
      } else { P[3 * v] = x; P[3 * v + 1] = y; P[3 * v + 2] = z; }
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; Q[4 * v] = s16(nx / l); Q[4 * v + 1] = s16(ny / l); Q[4 * v + 2] = s16(nz / l);
      if (ao) Q[4 * v + 3] = s16(s.ao.a[i * s.ao.s + s.ao.o] * s.ao.k);
      if (uv) { const t = i * s.uv.s + s.uv.o; U[2 * v] = s.uv.a[t] * s.uv.k; U[2 * v + 1] = s.uv.a[t + 1] * s.uv.k; }
      if (uv2) { const t = i * s.uv2.s + s.uv2.o; U2[2 * v] = s.uv2.a[t] * s.uv2.k; U2[2 * v + 1] = s.uv2.a[t + 1] * s.uv2.k; }
      for (let q = 0; q < nc; q++) C[nc * v + q] = s.col.a[i * s.col.s + s.col.o + q] * s.col.k;
    }
    const n = s.idx ? s.idx.length : s.n;
    for (let i = 0; i + 2 < n; i += 3) {
      const a = s.idx ? s.idx[i] - s.i0 : i, b = s.idx ? s.idx[i + 1] - s.i0 : i + 1, d = s.idx ? s.idx[i + 2] - s.i0 : i + 2;
      I[k0++] = v0 + a; I[k0++] = v0 + (inv ? d : b); I[k0++] = v0 + (inv ? b : d);
    }
    v0 += s.n;
  }
  // ----- Simplification : un seul point par cellule de côté e -----
  if (J.e > 0 && N) {
    const e = J.e, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < 3 * N; i++) { const a = i % 3; if (P[i] < lo[a]) lo[a] = P[i]; if (P[i] > hi[a]) hi[a] = P[i]; }
    const nx = Math.floor((hi[0] - lo[0]) / e) + 2, ny = Math.floor((hi[1] - lo[1]) / e) + 2;
    let T = 1; while (T < 2 * N) T *= 2;
    const table = () => { const k = new Float64Array(T).fill(-1), v = new Int32Array(T); return (cle, neuf) => { let h = (Math.imul(cle % 4294967296 | 0, 0x9E3779B1) ^ Math.imul((cle / 4294967296 | 0) + 7, 0x85EBCA6B)) >>> 0; h = (h ^ h >>> 15) & T - 1; while (k[h] !== -1) { if (k[h] === cle) return v[h]; h = h + 1 & T - 1; } k[h] = cle; return v[h] = neuf(); }; };
    const cel = new Int32Array(N), tc = table(); let nC = 0; const nouvC = () => nC++;
    for (let i = 0; i < N; i++) cel[i] = tc(Math.floor((P[3 * i] - lo[0]) / e) + nx * (Math.floor((P[3 * i + 1] - lo[1]) / e) + ny * Math.floor((P[3 * i + 2] - lo[2]) / e)), nouvC);
    // Le point d'une cellule est celui qui s'écarte le moins des plans de ses faces, chacune comptée pour son aire (quadriques de Garland et Heckbert) : une grande face
    // reste exactement dans son plan, une arête arrondie devient l'arête vive, et ce qui est posé dessus (ruban, joint, décalque) reste dessus.
    let M, X; const Ar = new Float32Array(k0 / 3), F = new Float32Array(k0);
    for (let i = 0; i < k0; i += 3) {
      const a = 3 * I[i], b = 3 * I[i + 1], c = 3 * I[i + 2], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.sqrt(x * x + y * y + z * z); Ar[i / 3] = l / 2; if (l > 0) { F[i] = x / l; F[i + 1] = y / l; F[i + 2] = z / l; }
    }
    const points = () => {
      M = new Float64Array(15 * nC); X = new Float64Array(4 * nC);      // quadrique (10), somme des sommets (3), leur nombre, aire
      for (let i = 0; i < N; i++) { const o = 15 * cel[i]; M[o + 10] += P[3 * i]; M[o + 11] += P[3 * i + 1]; M[o + 12] += P[3 * i + 2]; M[o + 13]++; }
      for (let i = 0; i < k0; i += 3) {
        const w = Ar[i / 3], a = F[i], b = F[i + 1], c = F[i + 2], p = 3 * I[i]; if (!w) continue;
        for (let j = 0; j < 3; j++) {
          const o = 15 * cel[I[i + j]], n = M[o + 13], d = -(a * (P[p] - M[o + 10] / n) + b * (P[p + 1] - M[o + 11] / n) + c * (P[p + 2] - M[o + 12] / n));      // plans rapportés au centre de la cellule
          M[o] += w * a * a; M[o + 1] += w * a * b; M[o + 2] += w * a * c; M[o + 3] += w * b * b; M[o + 4] += w * b * c; M[o + 5] += w * c * c; M[o + 6] += w * a * d; M[o + 7] += w * b * d; M[o + 8] += w * c * d; M[o + 9] += w * d * d; M[o + 14] += w;
        }
      }
      for (let k = 0; k < nC; k++) {
        const o = 15 * k, n = M[o + 13], r = 2e-3 * M[o + 14] + 1e-9, a = M[o] + r, b = M[o + 1], c = M[o + 2], d = M[o + 3] + r, f = M[o + 4], g = M[o + 5] + r, p = -M[o + 6], q = -M[o + 7], s = -M[o + 8];
        const A = d * g - f * f, B = c * f - b * g, C2 = b * f - c * d, D = a * A + b * B + c * C2; let x = 0, y = 0, z = 0;
        if (D > 0) { x = (A * p + B * q + C2 * s) / D; y = (B * p + (a * g - c * c) * q + (b * c - a * f) * s) / D; z = (C2 * p + (b * c - a * f) * q + (a * d - b * b) * s) / D; }
        const l = Math.sqrt(x * x + y * y + z * z); if (!(l < 1.2 * e)) { const t = l > 0 && l < Infinity ? 1.2 * e / l : 0; x = x * t || 0; y = y * t || 0; z = z * t || 0; }
        X[4 * k] = M[o + 10] / n + x; X[4 * k + 1] = M[o + 11] / n + y; X[4 * k + 2] = M[o + 12] / n + z;
        X[4 * k + 3] = M[o] * x * x + M[o + 3] * y * y + M[o + 5] * z * z + 2 * (b * x * y + c * x * z + f * y * z - p * x - q * y - s * z) + M[o + 9];
      }
    };
    points();
    // Grande plaque plus mince qu'une cellule (ruban, joint, tôle) : ses deux faces ne tiennent pas en un point ; la cellule est partagée en deux, dans l'épaisseur
    const coupe = new Map(); for (let k = 0; k < nC; k++) if (X[4 * k + 3] > 2 * e * e * e * e) coupe.set(k, [0, 0, 0, 0, Infinity, -Infinity, -1]);
    if (coupe.size) {
      for (let i = 0; i < k0; i += 3) for (let j = 0; j < 3; j++) { const c = coupe.get(cel[I[i + j]]); if (c && Ar[i / 3] > c[3]) { c[0] = F[i]; c[1] = F[i + 1]; c[2] = F[i + 2]; c[3] = Ar[i / 3]; } }
      const h = new Float32Array(N);
      for (let i = 0; i < N; i++) { const c = coupe.get(cel[i]); if (!c) continue; h[i] = c[0] * P[3 * i] + c[1] * P[3 * i + 1] + c[2] * P[3 * i + 2]; if (h[i] < c[4]) c[4] = h[i]; if (h[i] > c[5]) c[5] = h[i]; }
      for (let i = 0; i < N; i++) { const c = coupe.get(cel[i]); if (c && c[5] - c[4] > 1e-3 && h[i] > (c[4] + c[5]) / 2) { if (c[6] < 0) c[6] = nC++; cel[i] = c[6]; } }
      points();
    }
    // Sommets : un par cellule, orientation de la normale et place dans l'image ; tous ceux d'une cellule sont au même point (pas de fente). Normales : moyenne pondérée par l'aire
    const cl = new Int32Array(N), tv = table(), rep = [], S = [], pd = new Float32Array(N); let nV = 0;
    for (let i = 0; i < k0; i++) pd[I[i]] += Ar[(i / 3) | 0];
    for (let i = 0; i < N; i++) {
      let k = (Math.round(Q[4 * i] / 21845) + 2) * 25 + (Math.round(Q[4 * i + 1] / 21845) + 2) * 5 + Math.round(Q[4 * i + 2] / 21845) + 2;
      if (J.tex && uv) k += 125 * ((Math.floor(U[2 * i] * 24) & 63) * 64 + (Math.floor(U[2 * i + 1] * 24) & 63));
      const v = tv(cel[i] * 512000 + k, () => { rep.push(i); S.push(0, 0, 0); return nV++; }), w = pd[i] + 1e-9; cl[i] = v;
      S[3 * v] += w * Q[4 * i]; S[3 * v + 1] += w * Q[4 * i + 1]; S[3 * v + 2] += w * Q[4 * i + 2];
      const c = 4 * cel[i], d2 = u => (P[u] - X[c]) ** 2 + (P[u + 1] - X[c + 1]) ** 2 + (P[u + 2] - X[c + 2]) ** 2; if (i !== rep[v] && d2(3 * i) < d2(3 * rep[v])) rep[v] = i;
    }
    const P2 = new Float32Array(3 * nV), Q2 = new Int16Array(4 * nV), pick = (A, n) => { if (!A) return A; const B = new A.constructor(n * nV); for (let v = 0; v < nV; v++) for (let q = 0; q < n; q++) B[n * v + q] = A[n * rep[v] + q]; return B; };
    for (let v = 0; v < nV; v++) {
      const r = rep[v], c = 4 * cel[r], l = Math.sqrt(S[3 * v] ** 2 + S[3 * v + 1] ** 2 + S[3 * v + 2] ** 2) || 1;
      P2[3 * v] = X[c]; P2[3 * v + 1] = X[c + 1]; P2[3 * v + 2] = X[c + 2]; for (let q = 0; q < 3; q++) Q2[4 * v + q] = s16(S[3 * v + q] / l); Q2[4 * v + 3] = Q[4 * r + 3];
    }
    const I2 = new Uint32Array(k0); let n = 0;
    for (let i = 0; i < k0; i += 3) {
      const a = I[i], b = I[i + 1], c = I[i + 2]; if (cel[a] === cel[b] || cel[b] === cel[c] || cel[a] === cel[c]) continue;
      const A = 3 * cl[a], B = 3 * cl[b], D = 3 * cl[c], ux = P2[B] - P2[A], uy = P2[B + 1] - P2[A + 1], uz = P2[B + 2] - P2[A + 2], vx = P2[D] - P2[A], vy = P2[D + 1] - P2[A + 1], vz = P2[D + 2] - P2[A + 2];
      const wx = uy * vz - uz * vy, wy = uz * vx - ux * vz, wz = ux * vy - uy * vx, sg = wx * (Q[4 * a] + Q[4 * b] + Q[4 * c]) + wy * (Q[4 * a + 1] + Q[4 * b + 1] + Q[4 * c + 1]) + wz * (Q[4 * a + 2] + Q[4 * b + 2] + Q[4 * c + 2]);
      if (wx * wx + wy * wy + wz * wz < 1e-12) continue;
      I2[n++] = cl[a]; I2[n++] = sg < 0 ? cl[c] : cl[b]; I2[n++] = sg < 0 ? cl[b] : cl[c];
    }
    U = pick(U, 2); U2 = pick(U2, 2); C = pick(C, nc); G = pick(G, 4); H = pick(H, 4); P = P2; Q = Q2; I = I2.slice(0, n); N = nV;
  }
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; let r2 = 0;
  for (let i = 0; i < 3 * N; i++) { const a = i % 3; if (P[i] < lo[a]) lo[a] = P[i]; if (P[i] > hi[a]) hi[a] = P[i]; }
  const o = N ? lo.map((v, a) => (v + hi[a]) / 2) : [0, 0, 0];
  for (let i = 0; i < N; i++) r2 = Math.max(r2, (P[3 * i] - o[0]) ** 2 + (P[3 * i + 1] - o[1]) ** 2 + (P[3 * i + 2] - o[2]) ** 2);
  return { P, Q, U, U2, C, nc, ao, G, H, I: N < 65536 ? Uint16Array.from(I) : I, s: [...o, Math.sqrt(r2)] };
}
// Entrée du calcul : la partie de chaque tampon que la pièce utilise, recopiée (un tableau de modèle partage le tampon d'un fichier entier)
function lotEntree(g, m) {
  const A = g.attributes, ix = g.index, d = g.drawRange, tot = ix ? ix.count : A.position.count, a = Math.min(d.start, tot), b = Math.min(tot, d.start + d.count);
  let lo = a, hi = b - 1, idx = null;
  if (ix) { idx = ix.array.slice(a, b); lo = Infinity; hi = -1; for (let i = 0; i < idx.length; i++) { const v = idx[i]; if (v < lo) lo = v; if (v > hi) hi = v; } }
  const n = Math.max(0, hi - lo + 1), s = { n, m, idx, i0: ix ? lo : 0 };
  const K = { Int8Array: 1 / 127, Uint8Array: 1 / 255, Int16Array: 1 / 32767, Uint16Array: 1 / 65535 }, at = (x, nom) => {
    if (!x) return; const D = x.isInterleavedBufferAttribute, arr = D ? x.data.array : x.array, st = D ? x.data.stride : x.itemSize;
    s[nom] = { a: arr.slice(lo * st, (hi + 1) * st), s: st, o: D ? x.offset : 0, k: x.normalized ? K[arr.constructor.name] || 1 : 1 };
  };
  if (n) { at(A.position, 'pos'); at(A.normal, 'nor'); at(A.ao, 'ao'); at(A.uv, 'uv'); at(A.uv2, 'uv2'); at(A.color, 'col'); }
  return s;
}
function lotGeo(r) {
  const g = new THREE.BufferGeometry(), I = new THREE.InterleavedBuffer(r.Q, 4), at = (n, a, k, norm) => g.setAttribute(n, new THREE.BufferAttribute(a, k, !!norm));
  at('position', r.P, 3); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(I, 3, 0, true)); if (r.ao) g.setAttribute('ao', new THREE.InterleavedBufferAttribute(I, 1, 3, true));
  if (r.U) at('uv', r.U, 2); if (r.U2) at('uv2', r.U2, 2); if (r.C) at('color', r.C, r.nc); if (r.G) { at('grainP', r.G, 4); at('grainN', r.H, 4, true); }
  g.setIndex(new THREE.BufferAttribute(r.I, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(r.s[0], r.s[1], r.s[2]), r.s[3]); return g;
}
// Le calcul part dans un fil à part ; s'il n'y en a pas (navigateur ancien, politique de sécurité), il est fait ici, un lot par tâche
function lotFil() {
  if (LOTS.w !== undefined) return LOTS.w;
  try {
    const src = lotCalcul + '\nonmessage = e => { const J = e.data; let r = null; try { r = lotCalcul(J); } catch (x) {} postMessage({ id: J.id, r }, r ? [r.P, r.Q, r.U, r.U2, r.C, r.G, r.H, r.I].filter(Boolean).map(a => a.buffer) : []); };';
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })), w = new Worker(url);
    w.onmessage = e => lotRecu(e.data.id, e.data.r);
    w.onerror = () => { LOTS.w = null; w.terminate(); const J = [...LOTS.jobs]; LOTS.jobs.clear(); J.forEach(([, j]) => j.refait()); };
    LOTS.w = w; setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch (e) { LOTS.w = null; }
  return LOTS.w;
}
function lotLancer(J, fini) {
  const id = J.id = ++LOTS.id, w = lotFil();
  LOTS.jobs.set(id, { fini, refait: () => lotLancer(J, fini) });
  if (w) w.postMessage(J); else setTimeout(() => { let r = null; try { r = lotCalcul(J); } catch (e) {} lotRecu(id, r); }, 30);
}
function lotRecu(id, r) { const j = LOTS.jobs.get(id); if (!j) return; LOTS.jobs.delete(id); j.fini(r); }

// ----- Ensembles : un robot, son décor de cellule, un atelier, les accessoires, le robot de l'inspecteur -----
// o : { vifs : nœuds qui bougent ou se cachent, gele : objets dont la géométrie est refaite à la volée, robot : pièces coupées par segment, equiv : deux matières
//       de même contenu n'en font qu'une, gros : sommets au-delà desquels une pièce reste seule, seuls : pas de fusion, seulement des niveaux de détail,
//       souple : une pièce déplacée suspend son lot au lieu de le défaire (vue éclatée), sauf : ensemble dont les lots passent avant }
function lotsCreer(nom, racine, scene, o = {}) {
  const E = { nom, racine, scene, vifs: new Set(o.vifs || []), gele: new Set(o.gele || []), robot: !!o.robot, equiv: !!o.equiv, gros: o.gros || LOTS.gros, seuls: !!o.seuls, souple: !!o.souple, sauf: o.sauf || null, lots: [], pris: new Map(), g: new THREE.Group(), refaire: true };
  E.vifs.delete(undefined); E.vifs.delete(null); E.g.name = 'lots|' + nom; E.g.matrixAutoUpdate = false; E.g.updateMatrixWorld = () => { if (E.g.visible) E.g.children.forEach(c => c.updateMatrixWorld()); }; scene.add(E.g); LOTS.ens.push(E); return E;
}
function lotsOter(E) {
  if (!E) return; E.lots.slice().forEach(L => lotDefaire(E, L)); E.scene.remove(E.g); E.mort = true;
  const i = LOTS.ens.indexOf(E); if (i >= 0) LOTS.ens.splice(i, 1);
}
function lotDefaire(E, L) {
  lotMontrer(L, false); L.mort = true; L.src.forEach(s => E.pris.delete(s.o)); L.nds.forEach((n, i) => { if (!L.man[i]) { n.matrixAutoUpdate = true; LOTS.fige.delete(n); } });
  if (!L.simple) L.geos.forEach(g => g && g.dispose()); E.g.remove(L.mesh); const i = E.lots.indexOf(L); if (i >= 0) E.lots.splice(i, 1);
}
// Montre le lot et cache ses pièces, ou l'inverse. Une pièce peut avoir deux lots (inspecteur : fondue avec ses voisines, ou seule et allégée) : elle se redessine quand aucun ne la montre
function lotMontrer(L, v) {
  if (!v) L.mesh.visible = false; if (L.actif === v) return; L.actif = v;
  L.src.forEach(({ o }) => { const n = (LOTS.caches.get(o) || 0) + (v ? 1 : -1); LOTS.caches.set(o, n); o.layers.mask = n > 0 ? 1 << LOTS.calque : 1; });
}
const LOT_MAT = ['type', 'opacity', 'transparent', 'side', 'depthWrite', 'depthTest', 'alphaTest', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits', 'flatShading', 'vertexColors', 'roughness', 'metalness', 'clearcoat', 'clearcoatRoughness', 'emissiveIntensity', 'envMapIntensity', 'toneMapped', 'onBeforeCompile'],
  LOT_TEX = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'alphaMap', 'emissiveMap', 'envMap', 'bumpMap'];
function lotMatEgale(a, b) {
  if (a === b) return true;
  for (const k of LOT_MAT) if (a[k] !== b[k]) return false;
  for (const k of LOT_TEX) if ((a[k] || null) !== (b[k] || null)) return false;
  return !!a.color === !!b.color && (!a.color || a.color.equals(b.color)) && (!a.emissive || a.emissive.equals(b.emissive)) && (!a.normalScale || a.normalScale.equals(b.normalScale)) && a.userData.grain === b.userData.grain && !a.clippingPlanes && !b.clippingPlanes;
}
const lotVersion = g => { const p = g.attributes.position; return (p.data || p).version; };
// Range les pièces de l'ensemble pas encore prises dans des lots : même porteur, même matière, mêmes ombres, mêmes attributs, même nature dans la coupe
function lotsGrouper(E) {
  E.refaire = false; const G = new Map(), rep = [], orgs = [];
  const matCle = m => { if (!E.equiv) return m.uuid; let r = rep.find(x => lotMatEgale(x, m)); if (!r) rep.push(r = m); return r.uuid; };
  const voir = (o, port, ch, piece, seg) => {
    if (o.userData.fbSkin || o.isSprite || o.isLine) return;
    if (o.userData.coupe) piece = o.userData.coupe; if (o.userData.seg !== undefined) { seg = o.userData.seg; piece = o.userData.coupe || ''; }
    if (o === E.racine || E.vifs.has(o) || !o.visible) { port = o; ch = []; } else ch = ch.concat(o);
    const g = o.geometry, m = o.material;
    if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(m) && (m.isMeshStandardMaterial || m.isMeshPhongMaterial || m.isMeshLambertMaterial || m.isMeshBasicMaterial) && g && g.attributes.position && g.attributes.normal && !E.pris.has(o) && !E.gele.has(o) && !o.userData.sansLot && !g.morphAttributes.position && (o.layers.mask & 1)) {
      const A = g.attributes, at = Object.keys(A).filter(k => k !== 'tangent').sort(), n = g.index ? Math.min(g.index.count, g.drawRange.count) : A.position.count;
      if (n > 2 && at.every(k => LOT_ATT.has(k)))
        { const cle = [port.id, matCle(m), E.robot ? piece + '|' + seg : '', +o.castShadow, +o.receiveShadow, o.renderOrder, +o.frustumCulled, at.join()].join('/'); if (!G.has(cle)) G.set(cle, { port, L: [] }); G.get(cle).L.push({ o, ch, n: Math.min(A.position.count, n) }); }
    }
    for (const c of o.children) voir(c, port, ch, piece, seg);
  };
  voir(E.racine, E.racine, [], '', -1);
  G.forEach(({ port, L }) => {
    const petites = E.seuls ? [] : L.filter(s => s.n <= E.gros), seules = L.filter(s => !petites.includes(s));
    if (petites.length > 1) lotFaire(E, port, petites, false); else seules.push(...petites);
    if (!E.souple) seules.forEach(s => lotFaire(E, s.o, [{ o: s.o, ch: [] }], true));      // seule : portée par elle-même, elle peut bouger
  });
}
const LOT_ATT = new Set(['position', 'normal', 'ao', 'uv', 'uv2', 'color']);
function lotFaire(E, port, L, simple) {
  const nds = [...new Set(L.flatMap(s => s.ch))], o0 = L[0].o, main = n => !n.matrixAutoUpdate && !LOTS.fige.has(n), src = L.map(({ o, ch }) => {
    const m = new THREE.Matrix4(); ch.forEach(n => { if (!main(n)) n.updateMatrix(); m.multiply(n.matrix); }); return { o, m, g: o.geometry, v: lotVersion(o.geometry) }; });
  const mats = [...new Set(L.map(s => s.o.material))];      // plusieurs matières de même contenu (E.equiv) : comparées à chaque image
  const X = { E, port, simple, src, nds, mats: mats.length > 1 ? mats : null, tu: false, par: nds.map(n => n.parent), man: nds.map(main), pose: new Float64Array(12 * nds.length), geos: simple ? null : new Map(), dem: new Set(), i: -1, actif: false, mort: false, tri: L.reduce((t, s) => t + (s.o.geometry.index ? Math.min(s.o.geometry.index.count, s.o.geometry.drawRange.count) : s.o.geometry.attributes.position.count) / 3, 0) };
  nds.forEach((n, i) => { lotPose(n, X.man[i], X.pose, 12 * i, true); if (!X.man[i] && !E.souple) { n.matrixAutoUpdate = false; LOTS.fige.add(n); } });      // ne bouge pas : sa matrice n'est plus recalculée (souple : la vue éclatée la déplace)
  const me = X.mesh = new THREE.Mesh(o0.geometry, o0.material); me.visible = false; me.matrixAutoUpdate = false; me.raycast = () => {}; me.renderOrder = o0.renderOrder; me.castShadow = o0.castShadow; me.receiveShadow = o0.receiveShadow; me.frustumCulled = o0.frustumCulled; me.userData.lot = X; me.userData.uvw = true;
  me.updateMatrixWorld = () => { me.matrixWorld.copy(port.matrixWorld); };
  // sphère englobante dans le repère du lot : sert au choix du niveau de détail avant même que le lot soit calculé
  const b = new THREE.Box3(), t = new THREE.Box3(); src.forEach(s => { if (!s.g.boundingBox) s.g.computeBoundingBox(); t.copy(s.g.boundingBox); if (!simple) t.applyMatrix4(s.m); b.union(t); }); X.sph = b.getBoundingSphere(new THREE.Sphere());
  L.forEach(s => E.pris.set(s.o, X)); E.g.add(me); E.lots.push(X); return X;
}
// Pose d'un nœud comparée à celle notée (12 nombres) ; ecrire : la noter
function lotPose(n, man, P, i, ecrire) {
  if (man) { const e = n.matrix.elements; for (let k = 0, j = 0; k < 16; k++) { if (k % 4 === 3) continue; if (ecrire) P[i + j] = e[k]; else if (P[i + j] !== e[k]) return true; j++; } return false; }
  const p = n.position, q = n.quaternion, s = n.scale;
  if (ecrire) { P[i] = p.x; P[i + 1] = p.y; P[i + 2] = p.z; P[i + 3] = q.x; P[i + 4] = q.y; P[i + 5] = q.z; P[i + 6] = q.w; P[i + 7] = s.x; P[i + 8] = s.y; P[i + 9] = s.z; return false; }
  return P[i] !== p.x || P[i + 1] !== p.y || P[i + 2] !== p.z || P[i + 3] !== q.x || P[i + 4] !== q.y || P[i + 5] !== q.z || P[i + 6] !== q.w || P[i + 7] !== s.x || P[i + 8] !== s.y || P[i + 9] !== s.z;
}
// Niveaux de détail d'une pièce seule : rangés avec sa géométrie (la même pièce montée six fois, dans l'atelier et dans l'inspecteur, n'est calculée qu'une fois)
const LOT_SEULS = new WeakMap();
function lotGeos(L) {
  if (L.geos) return L.geos; const g = L.src[0].g; let M = LOT_SEULS.get(g);
  if (!M) { LOT_SEULS.set(g, M = new Map([[0, g]])); M.dem = new Set(); g.addEventListener('dispose', function f() { g.removeEventListener('dispose', f); M.forEach((x, i) => { if (i && x) x.dispose(); }); LOT_SEULS.delete(g); }); }
  L.dem = M.dem; return L.geos = M;
}
// Demande le niveau i d'un lot. Le résultat arrive plus tard ; un niveau qui n'allège presque rien est remplacé par le précédent
function lotDemander(L, i) {
  const geos = lotGeos(L); if (L.dem.has(i)) return; L.dem.add(i);
  const m = L.src[0].o.material, src = L.src.map(s => lotEntree(s.g, L.simple ? null : s.m.elements.slice())).filter(s => s.n);
  if (!src.length) { L.mort = true; return; }
  const tex = LOT_TEX.some(k => k !== 'envMap' && m[k]) || (typeof GLB_US !== 'undefined' && GLB_US.has(m));
  lotLancer({ src, grain: !L.simple && !!m.userData.grain, tex, nc: L.src[0].g.attributes.color ? L.src[0].g.attributes.color.itemSize : 0, e: LOTS.niv[i] / (L.ech || 1) }, r => {
    if ((L.mort && !L.simple) || !r) return;
    let bas = i - 1; while (bas > 0 && !geos.get(bas)) bas--; const ref = geos.get(bas), nt = ref && i ? (ref.index ? Math.min(ref.index.count, ref.drawRange.count) : ref.attributes.position.count) : 3 * L.tri;
    geos.set(i, i && ref && r.I.length > 0.85 * nt ? ref : lotGeo(r));
  });
}
const _lo = { c: null, v: null };
// Niveau voulu : la plus grande cellule qui reste sous « tol » pixel à la distance de la caméra. Une marge évite l'aller-retour à la frontière entre deux niveaux
function lotNiveau(L, cam, k) {
  if (!LOTS.lod) { L.petit = false; return 0; }
  const c = _lo.c || (_lo.c = new THREE.Vector3()); c.copy(L.sph.center).applyMatrix4(L.port.matrixWorld);
  if (!L.ech) L.ech = Math.cbrt(Math.abs(L.port.matrixWorld.determinant())) || 1;
  const d = c.distanceTo(cam), mm = Math.max(1, d - L.sph.radius * L.ech) * k * LOTS.lod, V = LOTS.niv; let i = 0;
  L.petit = LOTS.mini > 0 && 2 * L.sph.radius * L.ech < LOTS.mini * (L.petit ? 1.25 : 1) * d * k;
  while (i + 1 < V.length && V[i + 1] <= mm * (i + 1 <= L.i ? 1.25 : 1)) i++;
  return i;
}
// À chaque image, pour un ensemble affiché. k : millimètres couverts par un pixel, à un millimètre de la caméra
function lotsVeille(E, cam, k) {
  if (E.refaire && !LOTS.jobs.size) lotsGrouper(E);
  const t0 = performance.now(), vis = E.vis || (E.vis = new Map()); vis.clear();
  const montre = o => { let v = vis.get(o); if (v === undefined) { v = o.visible && (o === E.racine || !o.parent || montre(o.parent)); vis.set(o, v); } return v; };
  for (let a = E.lots.length - 1; a >= 0; a--) {
    const L = E.lots[a], N = L.nds, S = L.src; let casse = false, bon = true;
    for (let i = 0; i < N.length; i++) {
      const n = N[i]; if (n.parent !== L.par[i]) { casse = true; continue; }
      if (lotPose(n, L.man[i], L.pose, 12 * i, false)) { if (E.souple) bon = false; else { E.vifs.add(n); casse = true; } } else if (!n.visible) bon = false;
    }
    const m = S[0].o.material, X = L.mats;
    for (let i = 0; i < S.length; i++) {
      const s = S[i], o = s.o;
      if (o.geometry !== s.g) casse = true; else if (lotVersion(s.g) !== s.v) { E.gele.add(o); casse = true; }
      else if (o.material !== m && !(X && X.includes(o.material))) bon = false;
    }
    if (bon && X) for (let i = 0; i < X.length; i++) if (!lotMatEgale(X[i], m)) { bon = false; break; }
    if (casse) { lotDefaire(E, L); E.refaire = true; continue; }
    if (!montre(L.port)) { L.mesh.visible = false; L.tu = true; continue; }
    const i = lotNiveau(L, cam, k), M = E.sauf && E.sauf.pris.get(S[0].o);
    if (L.tu = L.simple && !i || !bon || (M && M.actif) || (m.transparent && m.opacity < 1 && (!LOTS.lod || E.souple)) || Array.isArray(m)) { L.i = i; lotMontrer(L, false); continue; }
    const geos = lotGeos(L);
    if (!geos.has(i) && LOTS.jobs.size < 8 && performance.now() - t0 < 4) lotDemander(L, i);
    let j = i; while (j > 0 && !geos.has(j)) j--;
    const g = geos.get(j); L.i = i;
    if (!g || (L.simple && !j)) { lotMontrer(L, false); continue; }
    if (L.mesh.geometry !== g) { if (!g.userData.vu) { if (LOTS.envoi > 80000) continue; LOTS.envoi += g.attributes.position.count; g.userData.vu = true; } L.mesh.geometry = g; }      // envoi à la carte graphique : étalé
    if (L.mesh.material !== m) L.mesh.material = m;
    lotMontrer(L, true); L.mesh.visible = !L.petit;        // visserie plus petite qu'un pixel calculé : pas dessinée (paliers bas)
  }
}
// Reste-t-il des lots à calculer pour ce qui est affiché ? (outils de mesure et de comparaison)
const lotsCalme = () => !LOTS.on || (!LOTS.jobs.size && LOTS.ens.every(E => !E.g.visible || !E.refaire && E.lots.every(L => L.actif || L.mort || L.tu)));

// ----- Ombres : la carte n'est refaite que si ce qui la dessine a changé -----
// Une carte d'ombres coûte autant d'appels et de triangles que l'image elle-même. Elle ne dépend pas de la caméra (sauf l'écorché en coupe, dont les plans la
// suivent) : au repos, ou quand on tourne autour du robot, la refaire ne sert à rien. Juste avant chaque rendu (onBeforeRender : matrices à jour), tout ce qui projette une
// ombre est comparé à la fois d'avant, valeur par valeur : lampe, matrices, géométries, instances, plans de coupe. Une demande extérieure (needsUpdate) est
// respectée. Ailleurs (inspecteur, labos), la carte est refaite à chaque image, comme avant.
// Rendu allégé (OMBRES.pas > 1) : tant que ça bouge, une image sur « pas » ; la dernière pose a toujours son ombre exacte.
const OMBRES = { v: new Float64Array(4096), n: 0, i: 0, chg: false, pas: 1, attente: 0, refaites: 0 };
function ombreNote(x) { const O = OMBRES; if (O.i >= O.v.length) { const w = new Float64Array(2 * O.v.length); w.set(O.v); O.v = w; O.chg = true; } if (O.v[O.i] !== x) { O.v[O.i] = x; O.chg = true; } O.i++; }
function ombreMat(M) { const e = M.elements; for (let k = 0; k < 16; k++) if (k % 4 !== 3) ombreNote(e[k]); }
function ombresSuivies(scene, lampe) {
  const O = OMBRES, voir = o => {
    if (!o.visible) return;
    if (o.castShadow && (o.isMesh || o.isLine || o.isPoints) && (o.layers.mask & 1)) {
      const g = o.geometry, d = g.drawRange, m = o.material; ombreNote(o.id); ombreNote(g.id); ombreNote(lotVersion(g)); ombreNote(d.start); ombreNote(d.count); ombreMat(o.matrixWorld);
      if (o.isInstancedMesh) { ombreNote(o.count); ombreNote(o.instanceMatrix.version); }
      if (m.visible === false) ombreNote(-1);
      if (m.clipShadows && m.clippingPlanes) for (const p of m.clippingPlanes) { ombreNote(p.normal.x); ombreNote(p.normal.y); ombreNote(p.normal.z); ombreNote(p.constant); }
    }
    const c = o.children; for (let i = 0; i < c.length; i++) voir(c[i]);
  };
  scene.onBeforeRender = (R, s, cam) => {
    const sm = R.shadowMap; O.mien = sm.autoUpdate && !CHAUFFE.blanc; if (!O.mien) return;      // ombres coupées par ailleurs (selfTest), ou passe à blanc du préchauffage : rien à dire
    O.i = 0; O.chg = false; ombreMat(lampe.matrixWorld); ombreMat(lampe.target.matrixWorld); ombreMat(lampe.shadow.camera.projectionMatrix); voir(scene); if (O.i !== O.n) { O.n = O.i; O.chg = true; }
    if (O.chg) O.du = true; const force = sm.needsUpdate; sm.autoUpdate = false;
    const maj = force || O.du && (O.pas < 2 || !O.chg || ++O.attente >= O.pas); if (maj) { O.du = false; O.attente = 0; O.refaites++; } sm.needsUpdate = maj;
  };
  scene.onAfterRender = R => { if (O.mien) R.shadowMap.autoUpdate = true; };
}

// ----- Atelier -----
// Ce qui bouge dans un robot : on lui fait prendre une autre posture, ouvrir la pince, changer d'outil, et on regarde. La pose est remise aussitôt ; les
// boucles de syncScene remettent le reste (pince, vérin, outil) dans la même image.
function lotsVifs(R) {
  const B = R.body, K = R.kit, V = new Set([B.broche, K.wrist, ...K.motors.map(m => m.grp), ...K.sk, ...K.triads, ...K.arcs.map(a => a && a.g), ...K.arrows.map(a => a && a.g), ...K.spin.map(s => s.o)]), gele = new Set([...K.spin.filter(s => s.lourd).map(s => s.o), ...K.arcs.map(a => a && a.mesh)]);
  const N = []; B.root.traverse(o => N.push(o)); const P = new Float64Array(12 * N.length), vu = N.map(o => o.visible), ver = N.map(o => o.geometry && o.geometry.attributes.position ? lotVersion(o.geometry) : 0);
  N.forEach((o, i) => { if (o.userData.defile) gele.add(o); lotPose(o, false, P, 12 * i, true); });
  const voir = () => N.forEach((o, i) => { if (lotPose(o, false, P, 12 * i, false) || o.visible !== vu[i]) V.add(o); if (o.geometry && o.geometry.attributes.position && lotVersion(o.geometry) !== ver[i]) gele.add(o); });
  const q = (R.qv || R.q).slice(), q2 = q.map((v, i) => { const J = R.joints[i], d = 0.02 * (J.max - J.min); return v + d > J.max ? v - d : v + d; }), essai = f => { try { f(); } catch (e) {} voir(); };
  essai(() => B.set(q2)); if (B.grip) { essai(() => B.grip(1)); essai(() => B.grip(0)); }
  if (B.tool) { Object.keys(TOOLS).forEach(k => essai(() => B.tool(k))); B.toolK = undefined; }
  if (B.souffle) [1, 0].forEach(u => essai(() => B.souffle(u))); if (B.cupZ) [0, 10].forEach(z => essai(() => B.cupZ(z)));
  K.spin.forEach(s => { if (s.maj && !s.lourd) essai(() => s.maj(q2)); }); K.spin.forEach(s => { if (s.maj && !s.lourd) essai(() => s.maj(q)); });
  B.set(q); K._eq = null; return { vifs: V, gele, robot: true };
}
// Les ensembles du robot affiché, créés au calme après la première image et recréés quand le robot est reconstruit
function lotsPreparer(R) {
  if (!LOTS.on || !CHAUFFE.vue || INSP.on) return;
  if (R.lots && R.lots.own !== R.own) { lotsOter(R.lots); R.lots = null; }
  if (!R.lots && !R.manque.length) { R.lots = lotsCreer(R.id, R.body.root, T.scene, lotsVifs(R)); R.lots.own = R.own; return; }
  if (R.lotsE && R.lotsE.racine !== R.env) { lotsOter(R.lotsE); R.lotsE = null; }
  if (!R.lotsE && R.env && R.station) { const st = R.station; R.lotsE = lotsCreer(R.id + '|cellule', R.env, T.scene, { equiv: true, vifs: [st.estop, st.guard, st.g, ...R.env.children.filter(c => c.userData.prop)] }); R.lotsE.gele.add(st.estop); return; }
  const W = R.wk; if (W && W.g && !W.lots) {
    const A = W.g.userData, X = [...(W.meshes || []), ...(W.scrM || []), W.spark, W.rg]; (A.belts || []).forEach(B => X.push(...B.rolls)); if (A.press) X.push(A.press.ram, A.press.rod); if (A.lathe) X.push(A.lathe.door, A.lathe.spin);
    W.lots = lotsCreer(R.id + '|' + W.def.id, W.g, T.scene, { equiv: true, vifs: X }); return; }
  if (LOTS.lod && DECOR.propsG && !LOTS.decor) LOTS.decor = lotsCreer('decor', DECOR.propsG, T.scene, { seuls: true, vifs: DECOR.props.map(p => p.g) });
}
// Millimètres couverts par un pixel calculé, à un millimètre de la caméra
const lotsPas = c => 2 / (c.projectionMatrix.elements[5] * T.renderer.getDrawingBufferSize(_lo.v || (_lo.v = new THREE.Vector2())).y);
function lotsSync(R) {
  if (!LOTS.on) return; LOTS.envoi = 0; const k = lotsPas(T.camera);
  for (const E of LOTS.ens) {
    const v = E === R.lots || E === R.lotsE || (R.wk && E === R.wk.lots) || (E === LOTS.decor && DECOR.propsG.visible); E.g.visible = v;
    if (v) lotsVeille(E, T.camera.position, k);
  }
}

// ----- Inspecteur : appelé par inspFrame juste avant le rendu -----
// Deux ensembles : les pièces fermées de même matière d'un organe, fondues (robot entier au repos ; une pièce écartée, survolée ou choisie suspend son lot) ; et
// aux paliers bas, chaque pièce seule avec ses niveaux de détail, pour tout ce que le premier ne montre pas. inspPick vise toujours les pièces elles-mêmes.
function lotsInsp() {
  const I = INSP; if (!LOTS.on || !I.root) return;
  if (I.lots && I.lots.racine !== I.root) { lotsOter(I.lots2); lotsOter(I.lots); I.lots = I.lots2 = null; }
  if (!I.lots) {
    const N = [], q = I.qm || I.q0, V = new Set(I.K.spin.map(s => s.o)), pieces = new Set(I.meshes); I.root.traverse(o => N.push(o));
    I.exE.forEach(e => { if (!pieces.has(e.obj)) V.add(e.obj); }); (I.meca || []).forEach(O => { V.add(O.rot); O.items.forEach(it => V.add(it.m)); });
    const P = new Float64Array(12 * N.length); N.forEach((o, i) => lotPose(o, false, P, 12 * i, true));
    I.body.set(q.map((v, i) => { const J = I.R.joints[i], d = 0.02 * (J.max - J.min); return v + d > J.max ? v - d : v + d; })); N.forEach((o, i) => { if (lotPose(o, false, P, 12 * i, false)) V.add(o); });
    inspPose(I.ex, q); I.lots = lotsCreer('inspecteur', I.root, I.scene, { vifs: V, gros: 4000, souple: true });
  }
  if (!I.lots2 && LOTS.lod) I.lots2 = lotsCreer('inspecteur, pièces', I.root, I.scene, { seuls: true, sauf: I.lots });
  LOTS.envoi = 0; const k = lotsPas(I.camera); lotsVeille(I.lots, I.camera.position, k); if (I.lots2) lotsVeille(I.lots2, I.camera.position, k);
}
