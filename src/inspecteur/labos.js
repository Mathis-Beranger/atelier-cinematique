// ----- Labos de physique des autres composants : socle commun -----
// physMake(id, D) fabrique un labo sur le même gabarit que celui du moteur : un schéma animé (canevas 2D), trois graphes,
// des curseurs, des essais tout prêts, les valeurs du moment et trois onglets de texte (ce que tu vois, les lois, dans le robot).
// D = { org, nav, t, s, btn, keys, slow, slows, init(), sliders [{k, t, min, max, step, f}], modes [{k, t, o [[v, t]]}], tog [[k, t]],
//       acts [[t, f(S)]], pre [[t, {…}]], reset(S), leg [[couleur, t]], step(S, dt), calc(S), scene(x, w, h, S, K, C), graphs(S, K, C),
//       vals(S, K) → [[libellé, valeur, alerte]], notes(S, K), text { voir, lois, robot }(S, K, ctx) }
// Les fichiers labo_*.js en définissent un chacun ; outils/construire.py les concatène après celui-ci (ordre : src/page.html).
const PM_KT = 1.5 * PM.p * PM.psi;                                    // constante de couple du servomoteur du labo 1 : 0,318 N·m par ampère crête
const AMIN = Math.PI / 10800;                                         // une minute d'angle, en radians
const physTxt = (x, s, px, py, col, C, sz = 12, al = 'center', wt = 600) => { x.fillStyle = col; x.font = `${wt} ${sz}px ${C.font}`; x.textAlign = al; x.textBaseline = 'middle'; x.fillText(s, px, py); };
const physTime = u => v => Math.abs(v) < 1e-9 ? 'maintenant' : fr(v, Math.abs(v) < 10 && v % 1 ? 1 : 0) + ' ' + u;
// Historique glissant pour les grandeurs simulées pas à pas : push(t, [v0, v1…]) ; pts(i, maintenant, k) → [[(t − maintenant)·k, v]…]
function physHist(W) {
  return { W, t: [], v: [],
    push(t, a) { this.t.push(t); this.v.push(a); let n = 0; while (n < this.t.length - 2 && this.t[n] < t - this.W * 1.03) n++; if (n > 64) { this.t.splice(0, n); this.v.splice(0, n); } },
    pts(i, now, k = 1) { const o = []; for (let j = 0; j < this.t.length; j++) { const d = this.t[j] - now; if (d >= -this.W * 1.001) o.push([d * k, this.v[j][i]]); } return o; },
    clear() { this.t.length = 0; this.v.length = 0; } };
}
// Graphe : séries f(x) ou pts, axes x0..x1 et y0..y1 (ou ±y), curseur vertical en cur (défaut : bord droit), limites en pointillé rouge
function physPlot(G, o, C) {
  const { x, w, h } = G, l = 48, r = 12, b = 22, pw = w - l - r;
  x.clearRect(0, 0, w, h); const t = physHead(x, w, r, o.t + (o.u ? ' (' + o.u + ')' : ''), o.s, C), ph = h - t - b;
  const y0 = o.y0 !== undefined ? o.y0 : -o.y, y1 = o.y1 !== undefined ? o.y1 : o.y, x0 = o.x0, x1 = o.x1, cur = o.cur !== undefined ? o.cur : x1;
  const X = v => l + pw * (v - x0) / (x1 - x0), Y = v => t + ph * (1 - clamp((v - y0) / (y1 - y0), -0.05, 1.05));
  const dy = y1 - y0, dd = dy < 0.5 ? 2 : dy < 12 ? 1 : 0;
  x.strokeStyle = C.line; x.lineWidth = 1; x.fillStyle = C.mute; x.textAlign = 'right';
  for (let k = 0; k <= 4; k++) { const v = y0 + dy * k / 4, yy = Y(v); x.globalAlpha = Math.abs(v) < dy * 1e-6 ? 1 : 0.55; x.beginPath(); x.moveTo(l, yy); x.lineTo(w - r, yy); x.stroke(); x.globalAlpha = 1; x.fillText(fr(v, dd), l - 6, yy); }
  if (y0 < 0 && y1 > 0 && (-y0 / dy * 4) % 1 > 1e-6) { x.beginPath(); x.moveTo(l, Y(0)); x.lineTo(w - r, Y(0)); x.stroke(); }
  const dx = x1 - x0, xd = dx < 0.5 ? 2 : dx < 12 ? 1 : 0; x.textBaseline = 'top';
  for (let k = 0; k <= 4; k++) { const v = x0 + dx * k / 4; x.textAlign = k === 0 ? 'left' : k === 4 ? 'right' : 'center'; x.fillText(o.xf ? o.xf(v) : fr(v, xd) + (o.xu ? ' ' + o.xu : ''), X(v) + (k === 4 ? 4 : k === 0 ? -4 : 0), h - b + 5); }
  if (o.lim) { x.setLineDash([3, 4]); x.strokeStyle = '#C4262C'; o.lim.forEach(v => { if (v < y0 || v > y1) return; x.beginPath(); x.moveTo(l, Y(v)); x.lineTo(w - r, Y(v)); x.stroke(); }); x.setLineDash([]);
    if (o.limT && o.lim[0] >= y0 && o.lim[0] <= y1) { x.fillStyle = '#C4262C'; x.textAlign = 'left'; x.textBaseline = 'bottom'; x.fillText(o.limT, l + 4, Y(o.lim[0]) - 2); } }
  x.save(); x.beginPath(); x.rect(l - 1, t - 6, pw + 6, ph + 12); x.clip();
  o.s.forEach(s => {
    x.strokeStyle = s.c; x.lineWidth = s.lw || (s.thin ? 1.4 : 2); x.setLineDash(s.dash || []); x.globalAlpha = s.thin ? 0.75 : 1; x.lineJoin = 'round'; x.beginPath();
    if (s.pts) s.pts.forEach((q, i) => i ? x.lineTo(X(q[0]), Y(q[1])) : x.moveTo(X(q[0]), Y(q[1])));
    else for (let i = 0; i <= 240; i++) { const v = x0 + dx * i / 240, yv = s.f(v); i ? x.lineTo(X(v), Y(yv)) : x.moveTo(X(v), Y(yv)); }
    x.stroke(); x.setLineDash([]); x.globalAlpha = 1;
    if (s.dot === false) return;
    const q = s.pts ? (s.pts.length ? s.pts[s.pts.length - 1] : null) : [cur, s.f(cur)];
    if (q) { x.fillStyle = s.c; x.beginPath(); x.arc(X(q[0]), Y(q[1]), 3.4, 0, 2 * Math.PI); x.fill(); }
  });
  (o.marks || []).forEach(m => { x.fillStyle = m.c || C.ink; x.strokeStyle = C.card; x.lineWidth = 2; x.beginPath(); x.arc(X(m.x), Y(m.y), m.r || 5, 0, 2 * Math.PI); x.fill(); x.stroke(); });
  x.restore();
  if (o.cur !== undefined || !o.noCur) { x.strokeStyle = C.ink; x.globalAlpha = 0.35; x.lineWidth = 1; x.beginPath(); x.moveTo(X(cur), t); x.lineTo(X(cur), h - b); x.stroke(); x.globalAlpha = 1; }
}
function physMake(id, D) {
  PHYS_LABS[id] = { id, org: D.org, nav: D.nav, t: D.t, s: D.s, btn: D.btn, keys: D.keys, S: null,
    build(box, ctx) {
      const M = this.m3, S = this.S = this.S || Object.assign({ slow: D.slow || 1, play: true, tab: 'voir', show: {}, tv: 0, view: M ? M.view || '3d' : '2d', cut: M && M.cut || 'non' }, D.init());
      (D.tog || []).forEach(([k, , on]) => { if (S.show[k] === undefined) S.show[k] = on !== false; });
      this.ctx = ctx; this.box = box; this.val0 = this.tx0 = null;
      const chips = (a, at) => a.map(([t], i) => `<button type="button" class="chip" data-${at}="${i}">${t}</button>`).join('');
      box.innerHTML = `<div class="pm lb">
        <div class="pm-coupe pm-card" data-v="${S.view}">${M ? `<div class="pm-vh"><div class="seg ic-seg" data-m="view"><button type="button" data-v="3d">Modèle 3D</button><button type="button" data-v="2">3D et schéma</button><button type="button" data-v="2d">Schéma 2D</button></div>
          ${M.cuts ? `<div class="seg ic-seg pm-o3" data-m="cut" title="Où couper le modèle">${M.cuts.map(([v, t]) => `<button type="button" data-v="${v}">${t}</button>`).join('')}</div>` : ''}</div>` : ''}
          <div class="pm-vw">${M ? '<div class="pm3" aria-label="Modèle 3D animé" title="Glisser : tourner · molette : zoom · double-clic : vue de départ"><div class="pm-noms"></div></div>' : ''}<canvas class="lb-c" aria-label="Schéma animé"></canvas></div>
          <div class="pm-leg">${(D.leg || []).map(([c, t]) => c ? `<span style="--c:${c}">${t}</span>` : `<span class="pm-sym">${t}</span>`).join('')}</div></div>
        <div class="pm-gr"><canvas class="pm-card"></canvas><canvas class="pm-card"></canvas><canvas class="pm-card"></canvas></div>
        <div class="pm-side"><div class="pm-ctl pm-card">
          ${D.sliders.map(s => `<label class="pm-s"><span>${s.t}</span><input type="range" data-k="${s.k}" min="${s.min}" max="${s.max}" step="${s.step}"><output></output></label>`).join('')}
          ${(D.modes || []).map(m => `<div class="pm-row"><span class="pm-l">${m.t}</span><div class="seg ic-seg" data-m="${m.k}">${m.o.map(([v, t]) => `<button type="button" data-v="${v}">${t}</button>`).join('')}</div></div>`).join('')}
          <div class="pm-row">${D.slows ? `<span class="pm-l">Ralenti</span><div class="seg ic-seg" data-m="slow">${D.slows.map(k => `<button type="button" data-v="${k}">× ${k}</button>`).join('')}</div>` : ''}
            <button type="button" class="chip" data-play></button>${chips(D.acts || [], 'a')}</div>
          ${D.tog ? `<div class="pm-row pm-tog">${D.tog.map(([k, t]) => `<button type="button" class="chip" data-t="${k}">${t}</button>`).join('')}</div>` : ''}
          <div class="pm-row pm-pre"><span class="pm-l">Essaie</span>${chips(D.pre || [], 'p')}</div>
        </div>
        <div class="pm-txt pm-card"><div class="pm-val"></div>
          <div class="seg ic-seg pm-tabs"><button type="button" data-tab="voir">Ce que tu vois</button><button type="button" data-tab="lois">Les lois</button><button type="button" data-tab="robot">Dans le robot</button></div>
          <div class="pm-tx"></div></div></div></div>`;
      const root = box.firstElementChild;
      root.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.k; if (!k) return; S[k] = +e.target.value; if (D.change) D.change(S, k); this.sync(); });
      root.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return; const d = b.dataset, m = b.parentElement.dataset.m;
        if (m) { S[m] = m === 'slow' ? +d.v : d.v; if (D.change) D.change(S, m); }
        else if ('play' in d) S.play = !S.play;
        else if (d.t) S.show[d.t] = !S.show[d.t];
        else if (d.a) D.acts[+d.a][1](S);
        else if (d.p) { Object.assign(S, D.pre[+d.p][1]); S.play = true; if (D.reset) D.reset(S); }
        else if (d.tab) { S.tab = d.tab; this.text(true); }
        this.sync(); if (m === 'view') this.resize();
      });
      if (M) l3Attach(this, root.querySelector('.pm3'), root.querySelector('.pm-noms'));
      if (D.reset && !S.ready) { D.reset(S); S.ready = true; }
      this.sync(); this.text(true);
    },
    sync() {
      const S = this.S, b = this.box; b.querySelector('.pm-coupe').dataset.v = S.view;
      D.sliders.forEach(s => { const i = b.querySelector(`input[data-k="${s.k}"]`); if (+i.value !== S[s.k]) i.value = S[s.k]; i.nextElementSibling.textContent = s.f(S[s.k], S); });
      b.querySelectorAll('[data-m]').forEach(g => g.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(S[g.dataset.m]) === x.dataset.v)));
      b.querySelector('[data-play]').textContent = S.play ? '❚❚ Pause' : '▶ Lecture';
      b.querySelectorAll('button[data-t]').forEach(x => x.setAttribute('aria-pressed', !!S.show[x.dataset.t]));
      b.querySelectorAll('button[data-tab]').forEach(x => x.setAttribute('aria-pressed', x.dataset.tab === S.tab));
      this.text(false);
    },
    close() { if (this.m3) l3Detach(); },
    resize() { const b = this.box; if (!b) return; this.C = physTheme(); const vw = b.querySelector('.pm-vw'); vw.style.flexDirection = vw.clientWidth > vw.clientHeight * 1.25 ? 'row' : 'column'; this.cv = physCanvas(b.querySelector('.lb-c')); this.g = [...b.querySelectorAll('.pm-gr canvas')].map(physCanvas); },
    frame(dt, now) {
      const S = this.S; if (!this.cv) return;
      if (S.play) D.step(S, dt / S.slow, dt);
      if (S.dirty) { S.dirty = false; this.sync(); }          // le pas de simulation a déplacé une grandeur réglée par un curseur : les curseurs suivent
      const K = this.K = D.calc ? D.calc(S) : {}, C = this.C;
      if (S.view !== '3d') { this.cv.x.clearRect(0, 0, this.cv.w, this.cv.h); this.cv.x.save(); D.scene(this.cv.x, this.cv.w, this.cv.h, S, K, C, now); this.cv.x.restore(); }
      if (S.view !== '2d' && this.m3) l3Render(this, K, S.play ? dt : 0);
      D.graphs(S, K, C).forEach((o, i) => physPlot(this.g[i], o, C));
      S.tv += dt; if (S.tv > 0.15) { S.tv = 0; this.C = physTheme(); this.text(false); }
    },
    text(full) {
      const S = this.S, b = this.box; if (!b) return; const K = D.calc ? D.calc(S) : {};
      const val = D.vals(S, K).map(([a, v, bad]) => `<div class="${bad ? 'bad' : ''}"><span>${a}</span><b>${v}</b></div>`).join('') + (D.notes ? D.notes(S, K) : '');
      if (val !== this.val0) { b.querySelector('.pm-val').innerHTML = val; this.val0 = val; }
      const tx = D.text[S.tab](S, K, this.ctx || {});
      if (full || tx !== this.tx0) { b.querySelector('.pm-tx').innerHTML = tx; this.tx0 = tx; }
    },
  };
}
// Couleurs communes des schémas : acier, pièces fixes, entrée (rapide), sortie (lente), force, courant
const LB = { in: '#E8590C', out: '#1971C2', fix: '#7D8794', f: '#F2B807', ok: '#2B8A3E', bad: '#E03131', vio: '#7048E8' };
const lbNice = v => { const p = 10 ** Math.floor(Math.log10(Math.max(v, 1e-9))), m = v / p; return (m <= 1.0001 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; };   // échelle ronde (1, 2, 5 × 10ⁿ) au-dessus de v
const lbMm = v => Math.abs(v) < 0.0995 ? fr(v * 1000, Math.abs(v) < 0.00995 ? 1 : 0) + ' µm' : fr(v, 2) + ' mm';          // petite longueur donnée en mm, écrite en µm ou en mm
const lbSteel = C => C.dark ? ['#5F6670', '#7B838D', '#3D434B'] : ['#B9C0C8', '#98A1AB', '#59606A'];   // clair, arête, sombre
// Petit engrenage ou couronne : n dents entre les rayons r1 (pied) et r2 (tête), tourné de a
function lbGear(x, cx, cy, r1, r2, n, a, inner) {
  const p = 2 * Math.PI / n; x.beginPath();
  for (let i = 0; i < n; i++) { const t = a + i * p; [[0.0, r1], [0.18, r2], [0.5, r2], [0.68, r1]].forEach(([f, r], j) => { const u = t + f * p, px = cx + r * Math.cos(u), py = cy - r * Math.sin(u); i || j ? x.lineTo(px, py) : x.moveTo(px, py); }); }
  x.closePath(); if (inner) { x.moveTo(cx + inner, cy); x.arc(cx, cy, inner, 0, 2 * Math.PI, true); }
}
// Flèche courbe autour de (cx, cy), du rayon r, de a1 à a2 (sens trigonométrique positif)
function lbArc(x, cx, cy, r, a1, a2, col, lw = 3, hd = 9) {
  const n = 24, P = k => [cx + r * Math.cos(a1 + (a2 - a1) * k / n), cy - r * Math.sin(a1 + (a2 - a1) * k / n)];
  x.strokeStyle = col; x.lineWidth = lw; x.lineCap = 'round'; x.beginPath(); for (let k = 0; k <= n - 4; k++) { const q = P(k); k ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); } x.stroke();
  physArrow(x, ...P(n - 5), ...P(n), col, lw, hd);
}
// Bras plan (2R, 3R) des labos « robot entier », en pixels : P = [[x, y]…], de la base à la pointe. o = { w largeur du premier segment, a opacité,
// ghost (silhouette en pointillé : posture de référence), base (false : pas de socle), pen (false : pas de pointe) }
function lbArm(x, P, C, o = {}) {
  const w = o.w || 10, n = P.length - 1, [st, ed, dk] = lbSteel(C);
  x.save(); x.globalAlpha = o.a || 1; x.lineCap = 'round'; x.lineJoin = 'round';
  if (o.ghost) { x.strokeStyle = C.mute; x.lineWidth = 1.5; x.setLineDash([5, 4]); x.beginPath(); P.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.stroke(); x.setLineDash([]);
    P.forEach((q, i) => { x.beginPath(); x.arc(q[0], q[1], i < n ? 3 : 2, 0, 2 * Math.PI); x.fillStyle = C.mute; x.fill(); }); x.restore(); return; }
  if (o.base !== false) { x.beginPath(); x.arc(P[0][0], P[0][1], w * 1.5, 0, 2 * Math.PI); x.fillStyle = C.dark ? '#3D434B' : '#59606A'; x.fill(); x.strokeStyle = dk; x.lineWidth = 1; x.stroke(); }
  for (let i = 0; i < n; i++) { const ww = w * (1 - 0.13 * i);
    [[ed, ww + 2], [i % 2 ? (C.dark ? '#8A929C' : '#D3D8DE') : st, ww]].forEach(([c, lw]) => { x.strokeStyle = c; x.lineWidth = lw; x.beginPath(); x.moveTo(P[i][0], P[i][1]); x.lineTo(P[i + 1][0], P[i + 1][1]); x.stroke(); }); }
  for (let i = 0; i < n; i++) { const r = w * (0.44 - 0.04 * i); x.beginPath(); x.arc(P[i][0], P[i][1], r, 0, 2 * Math.PI); x.fillStyle = LB.in; x.fill(); x.strokeStyle = C.dark ? '#14171A' : '#fff'; x.lineWidth = 1.2; x.stroke(); }
  if (o.pen !== false) { x.beginPath(); x.arc(P[n][0], P[n][1], w * 0.24, 0, 2 * Math.PI); x.fillStyle = C.dark ? '#fff' : '#14171A'; x.fill(); }
  x.restore();
}
