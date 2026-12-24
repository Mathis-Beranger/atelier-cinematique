// ---------- Image photographique, 4 / 5 : tables et cartes sur la carte graphique ----------
// Le lanceur de rayons travaille en WebGL 2 brut, dans le contexte de three.js (les textures des modèles y sont déjà : elles sont recopiées par la carte graphique, rien n'est
// décodé deux fois) ; T.renderer.resetState() rend la main à three.js après chaque série de dessins.
const PHG = { gl: null, tex: new Set(), prog: {}, vao: null, fbo: null };

function phTexture(fmt, w, h, o = {}) {
  const gl = PHG.gl, F = { f32: [gl.RGBA32F, gl.RGBA, gl.FLOAT, 16], f16: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, 8], u32: [gl.RGBA32UI, gl.RGBA_INTEGER, gl.UNSIGNED_INT, 16], u8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, 4], s8: [gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, 4] }[fmt];
  const t = gl.createTexture(), cible = o.couches ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, niv = o.mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1;
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(cible, t); if (o.couches) gl.texStorage3D(cible, niv, F[0], w, h, o.couches); else gl.texStorage2D(cible, niv, F[0], w, h);
  const lin = o.lineaire; gl.texParameteri(cible, gl.TEXTURE_MIN_FILTER, lin ? (o.mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR) : gl.NEAREST); gl.texParameteri(cible, gl.TEXTURE_MAG_FILTER, lin ? gl.LINEAR : gl.NEAREST);
  gl.texParameteri(cible, gl.TEXTURE_WRAP_S, o.repete ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(cible, gl.TEXTURE_WRAP_T, o.repete ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  const T = { t, cible, w, h, F, fmt, couches: o.couches || 0, octets: w * h * F[3] * (o.couches || 1) * (o.mips ? 4 / 3 : 1) }; PHG.tex.add(T); return T;
}
function phLiberer(T) { if (T && PHG.tex.delete(T)) PHG.gl.deleteTexture(T.t); return null; }
const phOctets = () => { let s = 0; PHG.tex.forEach(t => { s += t.octets; }); return s; };
// Réglages d'envoi : three.js laisse les siens (retournement, prémultiplication) d'une texture à l'autre
function phEnvoi() { const gl = PHG.gl; gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); }
function phEcrire(T, x, y, w, h, d) { const gl = PHG.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, T.F[1], T.F[2], d); }

// ----- Bande : un tableau de texels qui s'allonge, rangé en lignes de 4096 (arbres, triangles, attributs, pièces) -----
class PhBande {
  constructor(fmt, lignes, nom) { this.fmt = fmt; this.nom = nom; this.n = 0; this.T = phTexture(fmt, 4096, lignes); }
  assurer(n) {      // agrandie sur la carte graphique, sans repasser par la page
    const h = Math.ceil(n / 4096); if (h <= this.T.h) return; const gl = PHG.gl, A = this.T, B = phTexture(this.fmt, 4096, Math.min(16384, Math.max(h, Math.ceil(A.h * 1.4))));
    if (h > 16384) throw new Error('photo : modèle trop lourd'); const u = Math.ceil(this.n / 4096);
    if (u) { gl.bindFramebuffer(gl.FRAMEBUFFER, PHG.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, A.t, 0); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, B.t); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, 4096, u); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    phLiberer(A); this.T = B;
  }
  poser(i, d) {      // d : tableau typé, 4 valeurs par texel, posé à partir du texel i
    const n = d.length / 4; this.assurer(i + n); let k = 0;
    while (k < n) { const x = (i + k) & 4095, y = (i + k) >> 12, w = x || n - k < 4096 ? Math.min(4096 - x, n - k) : 4096, h = w === 4096 ? Math.floor((n - k) / 4096) : 1; phEcrire(this.T, x, y, w, h, d.subarray(4 * k, 4 * (k + w * h))); k += w * h; }
    this.n = Math.max(this.n, i + n);
  }
  ajouter(d) { const i = this.n; this.poser(i, d); return i; }
}

// ----- Programmes : compilés à la première photo, en parallèle, sans jamais attendre le pilote -----
function phProgramme(nom, frag) {
  const gl = PHG.gl, p = gl.createProgram(), s = [[gl.VERTEX_SHADER, PH_SOMMET], [gl.FRAGMENT_SHADER, frag]].map(([t, x]) => { const h = gl.createShader(t); gl.shaderSource(h, x); gl.compileShader(h); gl.attachShader(p, h); return h; });
  gl.linkProgram(p); if (PHG.prog[nom]) gl.deleteProgram(PHG.prog[nom].p); PHG.prog[nom] = { p, s, u: null, pret: false }; return PHG.prog[nom];
}
function phPret(P) {
  const gl = PHG.gl; if (P.pret) return true; if (PHG.para && !gl.getProgramParameter(P.p, PHG.para.COMPLETION_STATUS_KHR)) return false;
  if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) { const m = P.s.map(s => gl.getShaderInfoLog(s)).join('\n') + gl.getProgramInfoLog(P.p); throw new Error('photo : programme refusé\n' + m.slice(0, 1500)); }
  P.s.forEach(s => gl.deleteShader(s)); P.u = {}; const n = gl.getProgramParameter(P.p, gl.ACTIVE_UNIFORMS); let u = 0;
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(P.p, i), k = a.name.replace(/\[0\]$/, ''), s = [gl.SAMPLER_2D, gl.UNSIGNED_INT_SAMPLER_2D, gl.SAMPLER_2D_ARRAY].includes(a.type); P.u[k] = { l: gl.getUniformLocation(P.p, a.name), t: a.type, n: a.size, u: s ? u++ : -1 }; }
  return P.pret = true;
}
// Dessin d'une passe : programme, uniformes { nom: nombre | tableau | texture }, cibles (textures de même taille, ou null : l'écran), rectangle, mélange additif
function phPasse(nom, U, cibles, rect, add) {
  const gl = PHG.gl, P = PHG.prog[nom]; gl.useProgram(P.p);
  for (const k in U) {
    const x = P.u[k], v = U[k]; if (!x || v === undefined || v === null) continue;
    if (x.u >= 0) { const T = v.t ? v : null; gl.activeTexture(gl.TEXTURE0 + x.u); if (T) gl.bindTexture(T.cible, T.t); else gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(x.l, x.u); continue; }
    switch (x.t) {
      case gl.FLOAT: x.n > 1 ? gl.uniform1fv(x.l, v) : gl.uniform1f(x.l, v); break; case gl.INT: gl.uniform1i(x.l, v); break;
      case gl.FLOAT_VEC2: gl.uniform2fv(x.l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(x.l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(x.l, v); break;
      case gl.INT_VEC2: gl.uniform2iv(x.l, v); break; case gl.FLOAT_MAT3: gl.uniformMatrix3fv(x.l, false, v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(x.l, false, v); break; default: gl.uniform1i(x.l, v);
    }
  }
  if (cibles) gl.bindFramebuffer(gl.FRAMEBUFFER, phCibles(cibles)); else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS); gl.depthMask(true); }      // à l'écran : la profondeur aussi
  gl.viewport(rect[0], rect[1], rect[2], rect[3]); if (add) { gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE); } else gl.disable(gl.BLEND);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
const PHC = new Map();      // assemblages de cibles déjà faits
function phCibles(L) {
  const gl = PHG.gl; let f = PHC.get(L); if (f) return f; f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  L.forEach((T, i) => { if (T) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, T.t, 0); }); gl.drawBuffers(L.map((T, i) => T ? gl.COLOR_ATTACHMENT0 + i : gl.NONE));
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('photo : cibles refusées'); PHC.set(L, f); return f;
}
function phEtat() {      // état commun aux passes : ni profondeur, ni ciseaux, ni masque ; un tableau de sommets vide
  const gl = PHG.gl; gl.bindVertexArray(PHG.vao); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.STENCIL_TEST); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.disable(gl.POLYGON_OFFSET_FILL); gl.colorMask(true, true, true, true); gl.depthMask(false);
}
function phRendre() { const gl = PHG.gl; for (let i = 0; i < 16; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindTexture(gl.TEXTURE_2D_ARRAY, null); } gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.depthMask(true); T.renderer.resetState(); }

// ----- Cartes des matières : recopiées dans deux textures à couches (normales, occlusion, rugosité, métal ; couleurs) -----
// Une carte three.js pas encore arrivée (image du site en cours de lecture) laisse sa couche à refaire (PhCartes.attente).
class PhCartes {
  constructor() { this.cles = new Map(); this.L = []; this.teintes = new Map(); this.Lt = []; this.Lg = []; this.T = null; this.Tt = null; this.Tg = null; }
  // Rang des couches d'une matière : n (normales…), mode 1 : carte cuite (normales + occlusion fine), 2 : matière photo (normales + rugosité), 3 : et métal ; c : couleur
  rang(m, us) {
    const r = { n: -1, mode: 0, c: -1, taille: 1 }, nor = m.normalMap || null, a = us ? us.t : null, rm = m.roughnessMap || null;
    if (nor || a || rm) { const k = [nor, a, rm].map(x => x ? x.uuid : '').join('|'); if (!this.cles.has(k)) { this.cles.set(k, this.L.length); this.L.push({ nor, a: a || rm, mode: a ? 1 : rm ? (m.metalnessMap ? 3 : 2) : 1, v: -1 }); } r.n = this.cles.get(k); r.mode = this.L[r.n].mode; }
    if (m.map) { const k = m.map.uuid; if (!this.teintes.has(k)) { this.teintes.set(k, this.Lt.length); this.Lt.push({ a: m.map, v: -1 }); } r.c = this.teintes.get(k); const g = this.Lg.findIndex(e => e.a === m.map); if (g >= 0) r.c += (g + 1) / 64; }
    return r;
  }
  // Images de plus de 1024 points (inscriptions, plaques, étiquettes) : elles ont aussi une couche de 2048 points, les plus grandes d'abord ; son rang + 1, en soixante-quatrièmes, s'ajoute au rang
  classer() { const cote = e => { const i = e.a.image; return e.a.cote ? e.a.cote : i ? Math.max(i.width || 0, i.height || 0) : 0; }, G = this.Lt.filter(e => cote(e) > 1024).sort((a, b) => cote(b) - cote(a)).slice(0, 14), A = this.Lg.map(e => e.a); if (G.some(e => !A.includes(e.a))) this.Lg = G.map(e => ({ a: e.a, v: -1 })); }
  // Taille des couches : la plus grande qui tienne dans le budget (Mo) ; refaites quand leur nombre ou leur taille change
  allouer() {
    const im = t => { const i = t && t.image; return t && t.cote ? t.cote : i ? Math.max(i.width || 0, i.height || 0) : 0; }, taille = (L, f, mx, bud) => { let s = 256; while (s < mx && L.some(e => f(e) > s)) s *= 2; while (s > 256 && s * s * 4 * 1.33 * L.length > bud * 1e6) s /= 2; return s; };
    const faire = (nom, L, s, fmt) => { const T = this[nom]; if (T && T.w === s && T.couches >= L.length) return; phLiberer(T); this[nom] = phTexture(fmt, s, s, { couches: Math.max(1, L.length), mips: true, lineaire: true, repete: true }); L.forEach(e => { e.v = -1; }); };
    faire('T', this.L, taille(this.L, e => Math.max(im(e.nor), im(e.a)), 4096, 420), 'u8'); faire('Tt', this.Lt, taille(this.Lt, e => im(e.a), 1024, 340), 's8'); if (this.Lg.length) faire('Tg', this.Lg, 2048, 's8'); else this.Tg = phLiberer(this.Tg);
  }
  // Recopie les couches qui manquent, une par appel ; rend vrai s'il en reste
  copier() {
    const gl = PHG.gl, R = T.renderer, ver = t => t ? (t.version || 0) : 0, tx = t => { if (!t) return null; R.initTexture(t); return R.properties.get(t).__webglTexture || null; };
    // couleurs : three.js r128 garde les octets sRGB tels quels, la couche SRGB8 les recode à l'écriture ; COPIE les décode donc (uK.w), et les réduit avec les niveaux de la source
    const une = (L, X, f) => { const i = L.findIndex(e => e.v !== f(e)); if (i < 0) return false; const e = L[i], teinte = X !== this.T, a = tx(e.nor || (teinte ? e.a : null)), b = tx(e.a), v = f(e); phEtat();
      if (X === this.T && !a) return this.uni(X, i), e.v = v, true; if (!a && !b) { e.v = v; return true; }
      const F = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, F); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, X.t, 0, i); gl.drawBuffers([gl.COLOR_ATTACHMENT0]); const P = PHG.prog.COPIE; gl.useProgram(P.p); gl.disable(gl.BLEND); gl.viewport(0, 0, X.w, X.h);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a); gl.uniform1i(P.u.uT.l, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b || a); gl.uniform1i(P.u.uT2.l, 1); gl.uniform4f(P.u.uK.l, 1 / X.w, 1 / X.h, teinte ? 0 : e.mode === 1 ? (b ? 1 : 0) : 2, teinte ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(F); e.v = v; X.sale = true; return true; };
    if (une(this.L, this.T, e => ver(e.nor) * 1000 + ver(e.a)) || une(this.Lt, this.Tt, e => ver(e.a)) || une(this.Lg, this.Tg, e => ver(e.a))) { phRendre(); return true; }
    [this.T, this.Tt, this.Tg].forEach(X => { if (X && X.sale) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, X.t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); X.sale = false; } });
    phRendre(); return false;
  }
  uni(X, i) { const gl = PHG.gl, F = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, F); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, X.t, 0, i); gl.clearColor(0.5, 0.5, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(F); X.sale = true; }
  liberer() { this.T = phLiberer(this.T); this.Tt = phLiberer(this.Tt); this.Tg = phLiberer(this.Tg); this.cles.clear(); this.teintes.clear(); this.L.length = this.Lt.length = this.Lg.length = 0; }
}

// ----- Albédo directionnel de GGX (table 32 × 32 : cosinus de la vue, rugosité), par tirage des facettes visibles : E = F0 · A + B -----
function photoDfg() {
  const N = 32, K = 128, R = new Float32Array(4 * N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const c = Math.max(1e-3, (i + 0.5) / N), r = (j + 0.5) / N, a = Math.max(1e-3, r * r), v = [Math.sqrt(1 - c * c), 0, c]; let A = 0, B = 0;
    const s = [v[0] * a, 0, v[2]], l = Math.hypot(...s), wz = s[2] / l, wx = s[0] / l, G = z => 0.5 * (Math.sqrt(1 + a * a * (1 - z * z) / (z * z)) - 1), lv = G(c);
    for (let k = 0; k < K; k++) {
      let y = 0; for (let b = 0.5, q = k; q; q >>= 1, b /= 2) if (q & 1) y += b; const f = 2 * Math.PI * (k + 0.5) / K, z = (1 - y) * (1 + wz) - wz, t = Math.sqrt(Math.max(0, 1 - z * z)); let h = [(t * Math.cos(f) + wx) * a, t * Math.sin(f) * a, Math.max(1e-6, z + wz)]; const m = Math.hypot(...h); h = h.map(x => x / m);
      const vh = v[0] * h[0] + v[2] * h[2], lz = 2 * vh * h[2] - v[2]; if (lz <= 0 || vh <= 0) continue; const w = (1 + lv) / (1 + lv + G(lz)), F = (1 - vh) ** 5; A += w * (1 - F); B += w * F;
    }
    const q = 4 * (j * N + i); R[q] = A / K; R[q + 1] = B / K; R[q + 2] = 0; R[q + 3] = 1;
  }
  return R;
}
// ----- Ciel : carte équirectangulaire w × h (radiances rgb), densité de tirage dans a, et 65 536 texels tirés d'avance selon leur puissance (rangés sous la carte) -----
// Tirage systématique : un texel sort en proportion exacte de sa puissance ; sa densité est ce qui est réellement sorti, donc sans biais même pour un texel oublié.
function photoCiel(w, h, rad) {
  const M = 65536, L = Math.ceil(M / w), D = new Float32Array(4 * w * (h + L)), P = new Float64Array(w * h); let S = 0;
  for (let y = 0; y < h; y++) { const s = Math.sin(Math.PI * (y + 0.5) / h); for (let x = 0; x < w; x++) { const i = y * w + x, r = rad[3 * i], g = rad[3 * i + 1], b = rad[3 * i + 2]; D[4 * i] = r; D[4 * i + 1] = g; D[4 * i + 2] = b; S += P[i] = (0.2126 * r + 0.7152 * g + 0.0722 * b) * s; } }
  let c = 0, k = 0; for (let i = 0; i < w * h; i++) { c += P[i] / S * M; let n = 0; while (k < M && k + 0.5 < c) { const q = 4 * (w * h + k); D[q] = i % w; D[q + 1] = Math.floor(i / w); k++; n++; } D[4 * i + 3] = n / M; }
  while (k < M) { const q = 4 * (w * h + k), p = q - 4; D[q] = D[p]; D[q + 1] = D[p + 1]; D[4 * (D[p + 1] * w + D[p]) + 3] += 1 / M; k++; }
  return { D, w, h: h + L, hc: h, puissance: S * 2 * Math.PI * Math.PI / (w * h) };
}
