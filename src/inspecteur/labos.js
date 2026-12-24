// ----- Labos de physique des autres composants : socle commun -----
// physMake(id, D) fabrique un labo sur le même gabarit que celui du moteur : un schéma animé (canevas 2D), trois graphes,
// des curseurs, des essais tout prêts, les valeurs du moment et trois onglets de texte (ce que tu vois, les lois, dans le robot).
// D = { org, nav, t, s, but, btn, keys, slow, slows, init(), sliders [{k, t, min, max, step, f}], modes [{k, t, o [[v, t]]}], tog [[k, t]],
//       acts [[t, f(S)]], pre [[t, {…}]], reset(S), leg [[couleur, t]], step(S, dt), calc(S), scene(x, w, h, S, K, C), graphs(S, K, C),
//       venu(S, leçon) : réglage à l'ouverture depuis une leçon (facultatif),
//       vals(S, K) → [[libellé, valeur, alerte ou classe 'q' | 'x' | 'bad']], notes(S, K), pills(S, K) → [[couleur, texte]], change(S, clé), text { voir, lois, robot }(S, K, ctx) }
// but : la phrase « Ce qu'il faut voir » (phys.js). Facultatifs : org, modes, acts, reset, change, pills. Chaque labo a aussi son modèle 3D (PHYS_LABS[id].m3, gabarit en tête de labos3d.js).
// Un curseur peut porter une bande de zones sous sa piste : zones [[|v| max, 'ok' | 'x' | 'bad']…], zleg (légende), zn(S) (mention en bleu).
// Disposition : le modèle (3D et schéma) en vedette avec ses commandes dessous (curseurs à gauche, essais en un clic à droite),
// les courbes au milieu, les valeurs et le texte à droite.
// Les fichiers labo_*.js en définissent un chacun ; outils/construire.py les concatène après celui-ci (ordre : src/page.html).
const PM_KT = 1.5 * PM.p * PM.psi;                                    // constante de couple du servomoteur du labo 1 : 0,318 N·m par ampère crête
const AMIN = Math.PI / 10800;                                         // une minute d'angle, en radians
const physTxt = (x, s, px, py, col, C, sz = 12, al = 'center', wt = 600) => { sz = Math.max(12, sz); x.fillStyle = col; x.font = `${wt} ${sz}px ${C.font}`; x.textAlign = al; x.textBaseline = 'middle'; x.fillText(s, px, py); };
const physTime = u => Object.assign(v => Math.abs(v) < 1e-9 ? 'maintenant' : fr(v, v % 1 ? 1 : 0) + ' ' + u, { rond: true });      // rond : l'axe accepte des graduations rondes
// Historique glissant pour les grandeurs simulées pas à pas : push(t, [v0, v1…]) ; pts(i, maintenant, k) → [[(t − maintenant)·k, v]…]
function physHist(W) {
  return { W, t: [], v: [],
    push(t, a) { this.t.push(t); this.v.push(a); let n = 0; while (n < this.t.length - 2 && this.t[n] < t - this.W * 1.03) n++; if (n > 64) { this.t.splice(0, n); this.v.splice(0, n); } },
    pts(i, now, k = 1) { const o = []; for (let j = 0; j < this.t.length; j++) { const d = this.t[j] - now; if (d >= -this.W * 1.001) o.push([d * k, this.v[j][i]]); } return o; },
    clear() { this.t.length = 0; this.v.length = 0; } };
}
// Graphe : séries f(x) ou pts, axes x0..x1 et y0..y1 (ou ±y), curseur vertical en cur (défaut : bord droit), limites en pointillé rouge
const physPas = (d, n) => { const p = 10 ** Math.floor(Math.log10(d / n)), s = [1, 2, 2.5, 5, 10].map(k => k * p).find(v => d / v <= n + 1e-6); let q = 0; while (q < 6 && Math.abs(s * 10 ** q - Math.round(s * 10 ** q)) > 1e-6) q++; return [s, q]; };      // pas rond d'au plus n intervalles sur d, et ses décimales
function physPlot(G, o, C) {
  const { x, w, h } = G, l = 48, r = 12, b = 22, pw = w - l - r;
  x.clearRect(0, 0, w, h); const tit = o.t + (o.u ? ' (' + o.u + ')' : ''); let t = physHead(x, w, r, tit, o.s, C), hy = 13;
  const dans = o.hr && o.s.some(s => s.n);      // légende déjà à droite du titre : ce texte va dans le tracé, en haut à droite, sinon il s'écrirait par-dessus
  if (o.hr && !dans) { x.font = `700 12px ${C.font}`; const tw = x.measureText(tit).width, hw = x.measureText(o.hr[0]).width; if (10 + tw + 14 + hw > w - r) { hy = t === 26 ? 27 : t + 1; t = Math.max(t, hy + 13); } }   // texte en haut à droite : sous le titre s'il n'y a pas la place
  const ph = h - t - b;
  const y0 = o.y0 !== undefined ? o.y0 : -o.y, y1 = o.y1 !== undefined ? o.y1 : o.y, x0 = o.x0, x1 = o.x1, cur = o.cur !== undefined ? o.cur : x1;
  const X = v => l + pw * (v - x0) / (x1 - x0), Y = v => t + ph * (1 - clamp((v - y0) / (y1 - y0), -0.05, 1.05));
  if (o.hr && !dans) { x.font = `700 12px ${C.font}`; x.fillStyle = o.hr[1]; x.textAlign = 'right'; x.textBaseline = 'middle'; x.fillText(o.hr[0], w - r, hy); }
  (o.zones || []).forEach(([a, b2, c]) => { const u = X(Math.max(a, x0)), v = X(Math.min(b2, x1)); if (v > u) { x.fillStyle = c; x.fillRect(u, t, v - u, ph); } });
  // Graduations rondes (1, 2, 2,5 ou 5 × 10ⁿ), écrites avec le nombre de décimales qu'il leur faut : 0,25 n'est jamais arrondi à 0,3
  const dy = y1 - y0, [sy, ddy] = physPas(dy, ph < 90 ? 3 : 5); x.font = `600 12px ${C.font}`; x.strokeStyle = C.line; x.lineWidth = 1; x.fillStyle = C.mute; x.textAlign = 'right'; x.textBaseline = 'middle';
  for (let k = Math.ceil(y0 / sy - 1e-6); k * sy <= y1 + sy * 1e-6; k++) { const yy = Y(k * sy); x.globalAlpha = k ? 0.55 : 1; physSeg(x, l, yy, w - r, yy); x.globalAlpha = 1; x.fillText(fr(k * sy, ddy), l - 6, yy); }
  const dx = x1 - x0, L = [], libre = !o.xf || o.xf.rond; x.textBaseline = 'top';
  if (libre) { const [sx, ddx] = physPas(dx, pw < 330 ? 4 : 6); for (let k = Math.ceil(x0 / sx - 1e-6); k * sx <= x1 + sx * 1e-6; k++) L.push([k * sx, o.xf ? o.xf(k * sx) : fr(k * sx, ddx) + (o.xu ? ' ' + o.xu : '')]); }
  else for (let k = 0; k <= 4; k += pw < 330 ? 2 : 1) { const v = x0 + dx * k / 4; L.push([v, o.xf(v)]); }
  let fin = w; for (let k = L.length - 1; k >= 0; k--) { const tw = x.measureText(L[k][1]).width, X0 = clamp(X(L[k][0]) - tw / 2, l - 6, w - r + 4 - tw); if (X0 + tw > fin - 8) continue; fin = X0; x.textAlign = 'left'; x.fillText(L[k][1], X0, h - b + 5); }      // de droite à gauche, sans chevauchement
  if (o.lim) { x.setLineDash([3, 4]); x.strokeStyle = '#C4262C'; o.lim.forEach(v => { if (v < y0 || v > y1) return; physSeg(x, l, Y(v), w - r, Y(v)); }); x.setLineDash([]);
    if (o.limT && o.lim[0] >= y0 && o.lim[0] <= y1) { x.fillStyle = '#C4262C'; x.textAlign = 'left'; x.textBaseline = 'bottom'; x.fillText(o.limT, l + 4, Y(o.lim[0]) - 2); } }
  x.save(); x.beginPath(); x.rect(l - 1, t - 6, pw + 6, ph + 12); x.clip();
  o.s.forEach(s => {
    x.strokeStyle = s.c; x.lineWidth = s.lw || (s.thin ? 1.4 : 2); x.setLineDash(s.dash || []); x.globalAlpha = s.thin ? 0.75 : 1; x.lineJoin = 'round'; x.beginPath();
    if (s.pts) s.pts.forEach((q, i) => i ? x.lineTo(X(q[0]), Y(q[1])) : x.moveTo(X(q[0]), Y(q[1])));
    else for (let i = 0; i <= 240; i++) { const v = x0 + dx * i / 240, yv = s.f(v); i ? x.lineTo(X(v), Y(yv)) : x.moveTo(X(v), Y(yv)); }
    x.stroke(); x.setLineDash([]); x.globalAlpha = 1;
    if (s.dot === false) return;
    const q = s.pts ? (s.pts.length ? s.pts[s.pts.length - 1] : null) : [cur, s.f(cur)];
    if (q) { physDisc(x, X(q[0]), Y(q[1]), 3.4, s.c); }
  });
  (o.marks || []).forEach(m => { if (m.vl) { x.setLineDash([3, 3]); x.strokeStyle = m.c || C.ink; x.lineWidth = 1.5; physSeg(x, X(m.x), Y(m.y), X(m.x), t + ph); x.setLineDash([]); }
    x.fillStyle = m.c || C.ink; x.strokeStyle = C.card; x.lineWidth = 2; x.beginPath(); x.arc(X(m.x), Y(m.y), m.r || 5, 0, 2 * Math.PI); x.fill(); x.stroke(); });
  x.restore();
  if (dans) { x.font = `700 12px ${C.font}`; x.textAlign = 'right'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 4; x.strokeStyle = C.card; x.strokeText(o.hr[0], w - r - 5, t + 11); x.fillStyle = o.hr[1]; x.fillText(o.hr[0], w - r - 5, t + 11); }
  if (o.cur !== undefined || !o.noCur) { x.strokeStyle = C.ink; x.globalAlpha = 0.35; x.lineWidth = 1; physSeg(x, X(cur), t, X(cur), h - b); x.globalAlpha = 1; }
}
function physMake(id, D) {
  PHYS_LABS[id] = { id, def: D, org: D.org, nav: D.nav, t: D.t, s: D.s, but: D.but, btn: D.btn, keys: D.keys, S: null,
    build(box, ctx) {
      const M = this.m3, S = this.S = this.S || Object.assign({ slow: D.slow, play: !CALM.matches, tab: 'voir', show: {}, tv: 0, view: M.view, cut: M.cut || 'non' }, D.init());
      D.tog.forEach(([k, , on]) => { if (S.show[k] === undefined) S.show[k] = on !== false; });
      if (D.venu && ctx.lecon) D.venu(S, ctx.lecon);
      this.ctx = ctx; this.box = box; this.val0 = this.tx0 = this.pi0 = null;
      const chips = (a, at) => a.map(([t], i) => `<button type="button" class="chip" data-${at}="${i}">${t}</button>`).join('');
      const zone = (sl, v) => (sl.zones.find(([m]) => Math.abs(v) <= m) || sl.zones[sl.zones.length - 1])[1];
      const ZC = { ok: 'var(--ok)', x: 'var(--x)', bad: 'var(--bad)' };
      const band = sl => { const cuts = [sl.min, ...sl.zones.map(([m]) => -m).reverse(), ...sl.zones.map(([m]) => m), sl.max].filter(v => v >= sl.min && v <= sl.max && isFinite(v)).sort((u, v) => u - v), pc = v => (v - sl.min) / (sl.max - sl.min) * 100;
        return 'linear-gradient(to right,' + cuts.slice(0, -1).map((v, i) => `${ZC[zone(sl, (v + cuts[i + 1]) / 2)]} ${pc(v).toFixed(2)}% ${pc(cuts[i + 1]).toFixed(2)}%`).join(',') + ')'; };
      this.zone = zone;
      box.innerHTML = `<div class="pm lb">
        <div class="pm-coupe pm-card" data-v="${S.view}">
          <div class="pm-vh"><div class="seg ic-seg" data-m="view"><button type="button" data-v="2">3D et schéma</button><button type="button" data-v="3d">Modèle 3D</button><button type="button" data-v="2d">Schéma animé</button></div>
            <div class="pm-slow"><span class="pm-l">Ralenti</span><div class="seg ic-seg" data-m="slow">${D.slows.map(k => `<button type="button" data-v="${k}">×${frInt(k)}</button>`).join('')}</div><button type="button" class="chip pm-play" data-play></button></div></div>
          <div class="pm-vw"><div class="pm3" role="group" aria-label="Modèle 3D animé" title="Glisser : tourner · molette : zoom · double-clic : vue de départ">${M.cuts ? `<div class="seg ic-seg pm-cut" data-m="cut" title="Où couper le modèle">${M.cuts.map(([v, t]) => `<button type="button" data-v="${v}">${t}</button>`).join('')}</div>` : ''}<div class="pm-noms"></div></div><canvas class="lb-c" aria-label="Schéma animé"></canvas></div>
          <div class="pm-foot"><div class="pm-leg">${D.leg.map(([c, t]) => c ? `<span style="--c:${c}">${t}</span>` : `<span class="pm-sym">${t}</span>`).join('')}</div><div class="pm-pills"></div></div>
          <div class="pm-ctl">
            <div class="pm-ctl-l">
              ${D.sliders.map(sl => `<label class="pm-s${sl.zones ? ' pm-z' : ''}"><span>${sl.t}</span><input type="range" data-k="${sl.k}" min="${sl.min}" max="${sl.max}" step="${sl.step}"><output aria-live="off"></output>${sl.zones ? `<i class="pm-band" style="background:${band(sl)}"></i><small class="pm-zl">${sl.zleg || ''}<em></em></small>` : ''}</label>`).join('')}
              ${(D.modes || []).map(m => `<div class="pm-row"><span class="pm-l">${m.t}</span><div class="seg ic-seg" data-m="${m.k}">${m.o.map(([v, t]) => `<button type="button" data-v="${v}">${t}</button>`).join('')}</div></div>`).join('')}
              <div class="pm-row pm-tog">${D.tog.map(([k, t]) => `<button type="button" class="chip" data-t="${k}">${t}</button>`).join('')}${chips(D.acts || [], 'a')}</div>
            </div>
            <div class="pm-ess"><span class="pm-l">Essais en un clic</span><div class="pm-pre">${chips(D.pre, 'p')}</div></div>
          </div></div>
        <div class="pm-gr"><canvas class="pm-card"></canvas><canvas class="pm-card"></canvas><canvas class="pm-card"></canvas></div>
        <div class="pm-side"><div class="pm-card pm-valc"><div class="pm-val"></div></div>
          <div class="pm-txt pm-card"><div class="seg ic-seg pm-tabs"><button type="button" data-tab="voir">Ce que tu vois</button><button type="button" data-tab="lois">Les lois</button><button type="button" data-tab="robot">Dans le robot</button></div>
          <div class="pm-tx"></div></div></div></div>`;
      const root = box.firstElementChild;
      // Première ouverture : si le modèle et le schéma devaient se serrer côte à côte (fenêtre moyenne) ou sur un téléphone, le modèle 3D seul, en grand
      if (!S.vu) { S.vu = true; const v = root.querySelector('.pm-vw'); if (S.view === '2' && (INSP_TEL.matches || (v.clientWidth > v.clientHeight * 1.25 && v.clientWidth < 900))) { S.view = '3d'; root.querySelector('.pm-coupe').dataset.v = '3d'; } }
      root.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.k; if (!k) return; S[k] = +e.target.value; S.pi = null; if (D.change) D.change(S, k); this.sync(); });
      root.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return; const d = b.dataset, m = b.parentElement.dataset.m;
        if (m) { S[m] = m === 'slow' ? +d.v : d.v; if (m !== 'slow' && m !== 'view' && m !== 'cut') S.pi = null; if (D.change) D.change(S, m); }
        else if ('play' in d) S.play = !S.play;
        else if (d.t) S.show[d.t] = !S.show[d.t];
        else if (d.a) D.acts[+d.a][1](S);
        else if (d.p) { const pr = D.pre[+d.p][1]; Object.assign(S, pr); if (pr.show) S.show = { ...pr.show }; S.play = true; S.pi = +d.p; if (D.reset) D.reset(S); }
        else if (d.tab) { S.tab = d.tab; this.text(true); }
        this.sync(); if (m === 'view') this.resize();
      });
      l3Attach(this, root.querySelector('.pm3'), root.querySelector('.pm-noms'));
      const cut = root.querySelector('.pm-cut'); if (cut) ['pointerdown', 'dblclick', 'wheel'].forEach(t => cut.addEventListener(t, e => e.stopPropagation()));   // le choix de coupe ne fait pas tourner le modèle
      if (D.reset && !S.ready) { D.reset(S); S.ready = true; }
      this.sync(); this.text(true);
    },
    sync() {
      const S = this.S, b = this.box; b.querySelector('.pm-coupe').dataset.v = S.view;
      D.sliders.forEach(sl => {
        const i = b.querySelector(`input[data-k="${sl.k}"]`), v = S[sl.k]; if (+i.value !== v) i.value = v;
        const t = sl.f(v, S), m = /^(.*\d.*?)\s([^\s\d][^\s]*)$/.exec(t), o = i.nextElementSibling, h = m ? `${m[1]}<small>${m[2]}</small>` : t; if (o.innerHTML !== h) o.innerHTML = h;
        const pc = x => (x - sl.min) / (sl.max - sl.min) * 100, z0 = sl.min < 0 && sl.max > 0 ? pc(0) : 0;
        if (sl.zones) { const z = this.zone(sl, v), c = z === 'bad' ? 'var(--bad-ink)' : z === 'x' ? 'var(--x-ink)' : 'var(--ink)'; i.style.setProperty('--c', c); o.style.color = c; i.style.setProperty('--lo', '0%'); i.style.setProperty('--hi', '0%');
          const e = i.parentElement.querySelector('.pm-zl em'), n = sl.zn ? sl.zn(S) : ''; if (e.textContent !== n) e.textContent = n; }
        else { i.style.setProperty('--lo', Math.min(z0, pc(v)).toFixed(1) + '%'); i.style.setProperty('--hi', Math.max(z0, pc(v)).toFixed(1) + '%'); }
      });
      b.querySelectorAll('.pm-pre button[data-p]').forEach(x => x.setAttribute('aria-pressed', S.pi === +x.dataset.p));
      b.querySelectorAll('[data-m]').forEach(g => g.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(S[g.dataset.m]) === x.dataset.v)));
      const pl = b.querySelector('[data-play]'); pl.textContent = S.play ? '❚❚' : '▶'; pl.title = S.play ? 'Pause' : 'Lecture'; pl.setAttribute('aria-label', pl.title);
      b.querySelectorAll('button[data-t]').forEach(x => x.setAttribute('aria-pressed', !!S.show[x.dataset.t]));
      b.querySelectorAll('button[data-tab]').forEach(x => x.setAttribute('aria-pressed', x.dataset.tab === S.tab));
      this.text(false);
    },
    close() { l3Detach(); },
    resize() { const b = this.box; if (!b) return; this.C = physTheme(); const vw = b.querySelector('.pm-vw'); vw.style.flexDirection = vw.clientWidth > vw.clientHeight * 1.25 ? 'row' : 'column'; this.cv = physCanvas(b.querySelector('.lb-c')); this.g = [...b.querySelectorAll('.pm-gr canvas')].map(physCanvas); },
    frame(dt, now) {
      const S = this.S; if (!this.cv) return;
      if (S.play) D.step(S, dt / S.slow, dt);
      if (S.dirty) { S.dirty = false; this.sync(); }          // le pas de simulation a déplacé une grandeur réglée par un curseur : les curseurs suivent
      const K = D.calc(S), C = this.C;
      if (S.view !== '3d') { this.cv.x.clearRect(0, 0, this.cv.w, this.cv.h); this.cv.x.save(); D.scene(this.cv.x, this.cv.w, this.cv.h, S, K, C, now); this.cv.x.restore(); }
      if (S.view !== '2d') l3Render(this, K, S.play ? dt : 0);
      D.graphs(S, K, C).forEach((o, i) => { physPlot(this.g[i], o, C); physNomme(this.g[i].c, o); });
      S.tv += dt; if (S.tv > 0.15) { S.tv = 0; this.C = physTheme(); this.text(false, K); }
    },
    text(full, K0) {
      const S = this.S, b = this.box; if (!b) return; const K = K0 || D.calc(S);
      const val = D.vals(S, K).map(([a, v, c]) => `<div class="${c === true ? 'bad' : c || ''}"><span>${a}</span><b>${v}</b></div>`).join('') + D.notes(S, K);
      if (val !== this.val0) { b.querySelector('.pm-val').innerHTML = val; this.val0 = val; }
      const pi = D.pills ? D.pills(S, K).map(([c, t]) => `<span style="--c:${c}">${t}</span>`).join('') : '';
      if (pi !== this.pi0) { b.querySelector('.pm-pills').innerHTML = pi; this.pi0 = pi; }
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
// Bras plan (2R, 3R) des labos « robot entier », en pixels : P = [[x, y]…], de la base à la pointe. o = { w largeur du premier segment,
// ghost (silhouette en pointillé : posture de référence), pen (false : pas de pointe) }
function lbArm(x, P, C, o = {}) {
  const w = o.w || 10, n = P.length - 1, [st, ed, dk] = lbSteel(C);
  x.save(); x.globalAlpha = 1; x.lineCap = 'round'; x.lineJoin = 'round';
  if (o.ghost) { x.strokeStyle = C.mute; x.lineWidth = 1.5; x.setLineDash([5, 4]); x.beginPath(); physPoly(x, P); x.stroke(); x.setLineDash([]);
    P.forEach((q, i) => { physDisc(x, q[0], q[1], i < n ? 3 : 2, C.mute); }); x.restore(); return; }
  physDisc(x, P[0][0], P[0][1], w * 1.5, C.dark ? '#3D434B' : '#59606A'); x.strokeStyle = dk; x.lineWidth = 1; x.stroke();
  for (let i = 0; i < n; i++) { const ww = w * (1 - 0.13 * i);
    [[ed, ww + 2], [i % 2 ? (C.dark ? '#8A929C' : '#D3D8DE') : st, ww]].forEach(([c, lw]) => { x.strokeStyle = c; x.lineWidth = lw; physSeg(x, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]); }); }
  for (let i = 0; i < n; i++) { const r = w * (0.44 - 0.04 * i); physDisc(x, P[i][0], P[i][1], r, LB.in); x.strokeStyle = C.dark ? '#14171A' : '#fff'; x.lineWidth = 1.2; x.stroke(); }
  if (o.pen !== false) { physDisc(x, P[n][0], P[n][1], w * 0.24, C.encre); }
  x.restore();
}
// Tests des labos (joués par selfTestEcran) : graduations justes, sens de l'hystérésis, signe du retard, modèles 3D sains, curseurs bien rangés
TESTS_ECRAN.push(add => {
  const t = [[1, 4], [1.6, 4], [0.05, 5], [50, 5], [205, 4], [2.8, 5]].map(([d, n]) => { const [s, q] = physPas(d, n); return d / s <= n + 1e-6 && Math.abs(+s.toFixed(q) - s) < 1e-12 && [1, 2, 2.5, 5, 10].some(k => Math.abs(s / 10 ** Math.floor(Math.log10(s) + 1e-9) - k) < 1e-6); });
  add('Labos : graduations rondes, écrites sans arrondi', t.every(Boolean), physPas(1, 4).join(' à ') + ' décimales pour 0 à 1');
  if (!T.ok) return;
  const on = INSP.on, L0 = PHYS.on ? PHYS.lab.id : null, mem = {};
  try {
    if (!on) inspOpen(cur);
    const ouvre = k => { mem[k] = mem[k] || { S: PHYS_LABS[k].S }; physOpen(k, inspPhysCtx(null)); return PHYS_LABS[k]; };
    { const lire = () => { ouvre('servo').frame(0.016, 0); return $('pmVal').textContent.trim() + $('pmTx').textContent.trim(); }, un = lire(); ouvre('hd'); const deux = lire();
      add('Labo Servomoteur : valeurs et textes écrits aussi à la réouverture', un.length > 100 && deux.length > 100, un.length + ' puis ' + deux.length + ' caractères'); }
    // Boucle d'hystérésis : le travail du couple sur un cycle fermé est perdu (positif), et à couple nul la torsion garde le signe du couple qu'on vient de lâcher
    { const L = ouvre('hd'), S = L.S; Object.assign(S, { alt: 'oui', T: 14, n: 600, td: 0 }); let E = 0, a = null, r = 0; for (let k = 0; k < 600; k++) { L.frame(1 / 60, k); const c = S.tr[S.tr.length - 1]; if (k > 200) { if (a) { E += (c[0] + a[0]) / 2 * (c[1] - a[1]); if (a[0] > 0 && c[0] <= 0) r = c[1]; } a = c; } }
      add('Labo harmonique : la boucle d’hystérésis dissipe de l’énergie', E > 0 && r > 1 && r < 2, 'travail ' + E.toFixed(0) + ' N·m·′, torsion résiduelle ' + r.toFixed(2) + '′'); }
    { const L = ouvre('courroie'), lire = C => { L.S.Cm = C; L.S.T0 = 40; L.sync(); return [...$('physB').querySelectorAll('.pm-val span')].map(e => e.textContent).find(s => /de la poulie menée/.test(s)); }, p = lire(0.3), m = lire(-0.3);
      add('Labo courroie : la poulie menée est en retard quand le moteur tire', /^Retard/.test(p) && /^Avance/.test(m), p + ' ; couple inversé : ' + m); }
    // Audit du 2026-12-23 : une famille d'erreurs, un test (docs/PHYSIQUE.md § 1.11)
    { const L = ouvre('variateur'), S = L.S, r = [1, 2, 4, 8, 16].map(f => { Object.assign(S, { n: 600, I: 6, fs: f, inj: 'non' }); return vaWave(S).rip; }), q = r.slice(1).map((v, i) => r[i] / v);
      add('Labo variateur : doubler le découpage divise l’ondulation par deux', q.every(v => v > 1.9 && v < 2.1) && Math.abs(r[1] - 1.075) < 0.05, 'de 1 à 16 kHz : ' + r.map(v => v.toFixed(2)).join(' · ') + ' A'); }
    { ouvre('vis'); let pire = 0, E = 0; for (let k = 0; k < 80; k++) { const K = vbDyn({ m: 2, p: 20, mu: 0.005, Tc: 1.6, mv: 'r' }, k * 0.02), J = VB.Jm * VB.belt * K.aq * VB.belt * K.wq * 2 + (2 * VB.Jn + 2e-4 + 2 * 9e-4) * K.aq * K.wq / VB.eb; pire = Math.max(pire, Math.abs(K.P - J)); E = Math.max(E, Math.abs(K.I4)); }
      add('Labo vis : tourner sans monter ne coûte que l’inertie', pire < 1e-9 && E > 0.1, 'écart de puissance au pire ' + pire.toExponential(1) + ' W');
      const L = PHYS_LABS.vis, S = L.S, G = L.m3.G, pose = t => { S.t = t; L.frame(0, 1); return [G.sh.position.z, G.n3.rotation.z, G.m3.rotation.z]; }; Object.assign(S, { mv: 'z', play: false, view: '3d' }); L.sync(); const [z0, n0, m0] = pose(0.2), [z1, n1, m1] = pose(0.21), c = G.thread.geometry.parameters.path, u = c.getPointAt(0.5), v = c.getPointAt(0.5005), pas = 2 * Math.PI * (v.z - u.z) / Math.atan2(u.x * v.y - u.y * v.x, u.x * v.x + u.y * v.y);
      add('Labo vis : filet à droite, la tige monte dans le bon sens ; poulies dans le même sens', pas > 0 && Math.abs((z1 - z0) + pas * (n1 - n0) / (2 * Math.PI)) < 0.03 * Math.abs(z1 - z0) && Math.abs((m1 - m0) / (n1 - n0) - VB.belt) < 1e-6, 'pas du filet ' + (pas * 100).toFixed(1) + ' mm, montée ' + ((z1 - z0) * 100).toFixed(2) + ' mm'); }
    { ouvre('ellipses'); const k = elKin({ rob: '2', q1: 20, q2: 90, q3: 0 }), L = PHYS_LABS.ellipses, S = L.S; Object.assign(S, { rob: '2', q1: 20, q2: 90, psi: 0, F: 20, mvt: 'non' }); L.sync(); const h = 1e-6, e = i => (elKin({ rob: '2', q1: 20 + (i ? 0 : h), q2: 90 + (i ? h : 0), q3: 0 }).T[0] - k.T[0]) / 1000 * 20 / (h * DEG), t = [...$('physB').querySelectorAll('.pm-val div')].find(d => /pousser/.test(d.textContent));
      const lu = t ? t.querySelector('b').textContent.replace(/−/g, '-').replace(/,/g, '.').split('·').map(parseFloat) : [];
      add('Labo ellipses : τ = Jᵀ·F est le couple qui fait pousser le robot vers F', [0, 1].every(i => Math.abs(lu[i] - e(i)) < 0.006), 'travaux virtuels : ' + [0, 1].map(i => e(i).toFixed(2)).join(' · ') + ' N·m'); }
    { const L = ouvre('hd'), S = L.S, G = L.m3.G, pc = 2 * Math.PI / HD.Zc; let pen = 0; Object.assign(S, { view: '3d', play: false, n: 0 }); L.sync(); [[0, 0], [1, 0], [2.7, 6.5], [7.3, -20]].forEach(([th, T]) => { S.th = th; S.Tc = S.Te = T; L.frame(0, 1); const p = G.def[0].g.attributes.position.array, a0 = G.flex.rotation.z - Math.PI / 2;
        for (let i = 0; i < p.length; i += 3) { let f = (Math.atan2(p[i + 1], p[i]) + a0) / pc; f -= Math.floor(f); const r = f < 0.18 ? 0.803 - 0.026 * f / 0.18 : f < 0.5 ? 0.777 : f < 0.68 ? 0.777 + 0.026 * (f - 0.5) / 0.18 : 0.803; pen = Math.max(pen, Math.hypot(p[i], p[i + 1]) - r); } });
      add('Labo harmonique : les dents de la flexspline ne traversent pas la couronne', pen < 1e-3, 'pénétration au pire ' + (pen * 1000).toFixed(2) + ' ‰ du rayon'); }
    { const S = { N: 32, d: 0, b: 0 }, m = [1, -1].map(s => { let a = 0, b = 0, p = cdAB(S, 0.1); for (let k = 1; k < 400; k++) { const c = cdAB(S, 0.1 + s * k * 0.001); if (!a && p.A <= 0 && c.A > 0) a = k; if (a && !b && p.B <= 0 && c.B > 0) b = k; p = c; } return (b - a) * 0.001 * S.N / (2 * Math.PI); });
      const L = ouvre('codeur'), Q = L.S, G = L.m3.G; let faux = 0; Object.assign(Q, { N: 32, d: 0, mode: 'inc', view: '3d', play: false }); L.sync(); for (let k = 0; k < 40; k++) { Q.th = k * 0.013; L.frame(0, 1); const s = cdAB(Q, Q.th); [s.A, s.B].forEach((v, i) => { const c = G.cells[i], a = Math.atan2(c.g.position.y, c.g.position.x), l = (1 + Math.cos(Q.N * (a - Q.th))) / 2; if (Math.abs(l - (1 + v) / 2) > 0.02 || Math.abs(c.m.emissiveIntensity / 1.5 - l) > 0.02) faux++; }); }
      add('Labo codeur : A devant B dans le sens +, et cellules éclairées comme les courbes', Math.abs(m[0] - 0.25) < 0.02 && Math.abs(m[1] - 0.75) < 0.02 && !faux, 'retard de B : ' + m.map(v => v.toFixed(2)).join(' puis ') + ' période, ' + faux + ' désaccord'); }
    { const L = ouvre('pince'), S = L.S, joue = a => { Object.assign(S, { r: 70, m: 4, a, mu: 0.05, l: 40, type: 'p', prise: 'o', en: 'on', slow: 1, play: true }); pnStart(S); let b = 0; for (let k = 0; k < 90; k++) { L.frame(0.02, k); b = Math.min(b, S.s); } return b * 1000; }, a = joue(12), b = joue(16);
      add('Labo pince : par forme, la pièce se soulève quand le robot freine trop fort en haut', a > -0.01 && b < -0.5, 'à 12 m/s² : ' + Math.abs(a).toFixed(1) + ' mm ; à 16 : ' + (-b).toFixed(1) + ' mm'); }
    { const S = ouvre('pince').S, D = PHYS_LABS.pince.def, glisse = k => { Object.assign(S, { r: 70, m: 1, mu: 0.3, l: 40, type: 'e', prise: 'f', en: 'on', play: false }); S.a = 1; S.a = D.calc(S).amax * k; pnStart(S); for (let i = 0; i < 250; i++) { D.step(S, 0.01); if (Math.abs(S.s) > 1e-6) return true; } return false; }, a = glisse(0.98), b = glisse(1.03);
      add('Labo pince électrique : la pièce tient jusqu’à l’accélération annoncée, glisse au-delà', !a && b, 'à 98 % : ' + (a ? 'glisse' : 'tient') + ' ; à 103 % : ' + (b ? 'glisse' : 'tient')); }
    { ouvre('asserv'); const z = (Kp, fv, Ks, m) => asAmort({ Kp, fv, Ks, m })[0], D = PHYS_LABS.asserv; add('Labo asservissement : l’alerte de vibration suit l’amortissement', z(25, 16, 30, 2) > 0.2 && z(25, 120, 30, 2) < 0.1 && z(200, 150, 60, 10) < 0, 'bien réglé ' + z(25, 16, 30, 2).toFixed(2) + ', trop nerveuse ' + z(25, 120, 30, 2).toFixed(2)); }
    { const L = ouvre('couple'); L.S.zone = 'visage'; L.sync(); const t = $('physB').querySelector('.pm-val').textContent; add('Labo capteur de couple : visage, contact interdit et aucune vitesse admissible', /interdit/.test(t) && !/admissible[^|]{0,20}\d/.test(t.replace(/F \/ √\(μ·k\)/, ''))); }
    // Contrôle du physicien, 2026-12-24 (docs/PHYSIQUE.md § 1.12)
    { const S = ouvre('ventouse').S, D = PHYS_LABS.ventouse.def, joue = (o, n = 1500) => { Object.assign(S, { ps: 4.5, d: 30, m: 0.5, a: 0, lk: 0, vac: 'on', mv: 'v' }, o); D.reset(S); for (let i = 0; i < n && S.tg === null && S.st !== 'chute'; i++) D.step(S, 0.001); return S.tg === null ? Infinity : S.tg * 1000; };
      const t = [0, 0.04, 0.08, 0.1, 0.2, 0.6].map(lk => joue({ lk })), b = joue({ ps: 6 });
      add('Labo ventouse : plus ça fuit, plus la prise est lente, puis elle n’arrive plus ; 6 bar ne la rendent pas plus rapide', t.every((v, i) => !i || v > t[i - 1] || v === Infinity) && t[3] < Infinity && t[4] === Infinity && t[5] === Infinity && Math.abs(b / t[0] - 1) < 0.05, [...t, b].map(v => v === Infinity ? 'jamais' : v.toFixed(0) + ' ms').join(', '));
      joue({ m: 3, a: 45 }); for (let i = 0; i < 100 && S.st !== 'chute'; i++) D.step(S, 0.001); const p = Math.max(...S.H.v.map(a => a[2] - a[1])), g = D.graphs(S, D.calc(S), physTheme())[2];
      add('Labo ventouse : la courbe montre la force nécessaire au-dessus de la tenue quand la pièce lâche', S.st === 'chute' && p > 100 && g.marks.length === 2 && g.marks[0].y > g.marks[1].y && /164 N/.test(g.hr[0]), 'dépassement relevé : ' + p.toFixed(0) + ' N ; ' + g.hr[0]); }
    { const S = ouvre('frein').S, D = PHYS_LABS.frein.def, joue = (o, n) => { Object.assign(S, D.init(), { slow: 1, play: false, fin: false }, o); D.reset(S); let v = 0; for (let i = 0; i < n; i++) { D.step(S, 0.001); v = Math.min(v, S.om * 30 / Math.PI); } return v; }, e = { sw: 'off', mot: 'non', _st: 'rel' };
      joue({ ...e, n0: 3000 }, 150); const a = [S.E, Math.abs(S.ang) / (2 * Math.PI), S.om]; const v = joue({ ...e, n0: -3000 }, 150), b = [S.E, Math.abs(S.ang) / (2 * Math.PI), S.om];
      add('Labo frein : un arrêt d’urgence en descente chauffe six fois plus et va plus loin qu’en montée', !a[2] && !b[2] && b[0] / a[0] > 5.5 && b[0] / a[0] < 6.5 && b[1] / a[1] > 2.4 && v < -3500, [a, b].map(q => q[0].toFixed(1) + ' J, ' + q[1].toFixed(2) + ' tour').join(' ; '));
      const w = joue({ sw: 'on', mot: 'non', _st: 'clamp' }, 3000), n = D.notes(S, D.calc(S)); add('Labo frein : un bras qui tombe arrête l’essai à la vitesse limite du moteur', S.fin && w < -5900 && w > -6100 && /Essai arrêté/.test(n), w.toFixed(0) + ' tr/min'); }
    { const S = ouvre('asserv').S, D = PHYS_LABS.asserv.def, r = [[25, 120, 30, 2], [190, 16, 30, 2], [25, 16, 5, 6]].map(([Kp, fv, Ks, m]) => { Object.assign(S, { Kp, fv, Ks, m }); const K = D.calc(S); return [K.part, K.gain, D.notes(S, K)]; });
      add('Labo asservissement : la note dit la part que voit le codeur, et la bonne cause', [0.12, 0.67, 0.54].every((v, i) => Math.abs(r[i][0] - v) < 0.02) && r.map(q => q[1]).join() === 'false,true,false' && /presque rien/.test(r[0][2]) && !/presque rien/.test(r[1][2] + r[2][2]) && /réducteur rigide/.test(r[1][2]), r.map(q => (q[0] * 100).toFixed(0) + ' %').join(', ')); }
    { const S = ouvre('variateur').S, D = PHYS_LABS.variateur.def, f = o => { Object.assign(S, { fs: 8, inj: 'non' }, o); const W = vaWave(S); let c = 0, s = 0; W.t.forEach((t, j) => { const q = j + 1 < W.t.length ? W.t[j + 1] : W.Te, u = vaU(W.g[j]); c += u * (Math.sin(W.we * q) - Math.sin(W.we * t)); s -= u * (Math.cos(W.we * q) - Math.cos(W.we * t)); }); const g = D.graphs(S, D.calc(S), physTheme())[1], n = g.s.find(q => /voit/.test(q.n)); let m = 0; for (let k = 0; k <= 400; k++) m = Math.max(m, n.f(W.Te * k / 400 * 1000)); return [Math.hypot(c, s) / Math.PI, W.Vr, W.Vm, m]; }, a = f({ n: 5500, I: 8 }), b = f({ n: 3000, I: 4 });
      add('Labo variateur : la courbe « ce que voit le moteur » est la moyenne des créneaux, plafond compris', Math.abs(a[0] - a[1]) < 0.7 && a[2] - a[1] > 5 && a[3] < a[2] - 5 && Math.abs(b[1] - b[2]) < 0.1 && Math.abs(b[3] - b[2]) < 0.5, 'au plafond : ' + a[2].toFixed(0) + ' V demandés, ' + a[1].toFixed(0) + ' reçus'); }
    { const S = ouvre('frottement').S, D = PHYS_LABS.frottement.def; Object.assign(S, { tc: 2, rs: 1.45, f: 30, T: 8, comp: 'trop' }); D.reset(S); let m = 0; for (let i = 0; i < 2000; i++) { D.step(S, 0.008); if (S.t > 8) S.H.v.slice(-3).forEach(a => { m = Math.max(m, Math.abs(a[0])); }); } const em = D.calc(S).em * 1000;
      add('Labo frottement : le plus grand écart affiché est celui de la courbe', em >= m - 1e-6 && em < m * 1.05 && em > 35, 'affiché ' + em.toFixed(1) + ' µm, courbe ' + m.toFixed(1)); }
    { ouvre('dyn2r'); const L = PHYS_LABS.dyn2r, m = MISSIONS.r2.find(l => l.id === 'dynamique'), p = []; [null, m].forEach(l => { L.S = null; physOpen('dyn2r', Object.assign(inspPhysCtx(null), l ? { lecon: l } : {})); p.push(L.S.plan); }); add('Labo dynamique : ouvert depuis sa leçon, le bras est à plat comme dans la leçon', p.join() === 'v,h', p.join(' puis ')); }
    // Un texte en haut à droite d'un graphe ne s'écrit pas par-dessus la légende
    { const c = document.createElement('canvas'), x = c.getContext('2d'), M = [], f = x.fillText.bind(x); x.fillText = (s, a, b) => { M.push([s, a - (x.textAlign === 'right' ? x.measureText(s).width : 0), b, x.measureText(s).width]); f(s, a, b); };
      const croise = [320, 420, 560].filter(w => { M.length = 0; physPlot({ x, w, h: 190 }, { t: 'Forces sur l’armature', u: 'N', hr: ['électroaimant : 2 650 N', LB.bad], y0: 0, y1: 600, x0: -1, x1: 0, s: [{ c: LB.ok, n: 'ressorts', f: () => 150 }, { c: LB.bad, n: 'électroaimant', f: () => 600 }] }, physTheme()); const h = M.find(q => /2 650/.test(q[0])); return !h || M.some(q => q !== h && Math.abs(q[2] - h[2]) < 11 && q[1] < h[1] + h[3] && h[1] < q[1] + q[3]); });
      add('Labos : la valeur écrite en haut d’un graphe ne couvre ni le titre ni la légende', !croise.length, croise.join(', ') || 'à 320, 420 et 560 px'); }
    // Modèles 3D : aucune cote invalide, un coût borné ; curseurs : la valeur reste dans sa colonne
    let tri = 0, pire = '', faux = [], range = [];
    Object.keys(PHYS_LABS).forEach(k => { const L = ouvre(k); for (let i = 0; i < 2; i++) L.frame(0.016, performance.now() + i * 16);
      const sc = k === 'servo' ? PM3V.G.sc : L.m3.G.sc; let n = 0; sc.traverse(o => { const g = o.isMesh && o.geometry, p = g && g.attributes.position; if (!p) return; if (p.array.some(v => !isFinite(v))) faux.push(k); n += (g.index ? g.index.count : p.count) / 3 * (o.isInstancedMesh ? o.count : 1); }); if (n > tri) { tri = n; pire = k; }
      const c = $('physB').querySelector('.pm-ctl-l'), d = c.getBoundingClientRect().right; if ([...c.querySelectorAll('output')].some(e => e.getBoundingClientRect().right > d + 1.5)) range.push(k); });
    add('Labos : modèles 3D sans cote invalide, moins de 120 000 triangles', !faux.length && tri < 120000, faux.length ? faux.join(', ') : 'le plus lourd : ' + pire + ', ' + frInt(tri) + ' triangles');
    add('Labos : la valeur d’un curseur reste dans sa colonne', !range.length, range.join(', ') || Object.keys(PHYS_LABS).length + ' labos');
  } finally { Object.keys(mem).forEach(k => { PHYS_LABS[k].S = mem[k].S; }); if (L0 && on) physOpen(L0, inspPhysCtx(null)); else physClose(); if (!on) inspClose(); }
});
// Tests des phrases « Ce qu'il faut voir » et de la liste des labos en images d'Intérieur (inspLabos, insp.js)
TESTS_ECRAN.push(add => {
  const cles = Object.keys(PHYS_LABS), mots = L => (L.but || '').replace(/<[^>]+>/g, '').split(/\s+/).filter(m => /[\p{L}\p{N}]/u.test(m)).length;
  const hors = cles.filter(k => !mots(PHYS_LABS[k]) || mots(PHYS_LABS[k]) > 25 || (PHYS_LABS[k].but.match(/<b>/g) || []).length !== 1);
  add('Labos : une phrase « Ce qu’il faut voir » chacun, de 25 mots au plus, avec un bouton à cliquer', !hors.length, hors.join(', ') || cles.length + ' phrases, la plus longue : ' + Math.max(...cles.map(k => mots(PHYS_LABS[k]))) + ' mots');
  if (!T.ok) return;
  const on = INSP.on, L0 = PHYS.on ? PHYS.lab.id : null, S0 = {}, v = $('voile'), charge = v && !v.classList.contains('fin'), plus = $('settings').open; cles.forEach(k => { S0[k] = PHYS_LABS[k].S; });
  $('settings').open = false; if (charge) v.classList.add('fin');      // Échap est d'abord au menu « Plus » ; ?test joue sous l'écran de chargement, qui retient le clavier
  try {
    if (!on) inspOpen(cur);
    // La phrase est à l'écran, sans défiler, et son bouton appuie sur le vrai : un réglage du labo change
    const rate = [], etat = L => JSON.stringify(Object.entries(L.S).filter(([k, x]) => k !== 'tv' && k !== 'pi' && typeof x !== 'object'));
    cles.forEach(k => { const L = PHYS_LABS[k]; L.S = null; physOpen(k, inspPhysCtx(null)); const g = $('physBut').querySelector('.phys-geste'), b = g && physGeste(g.textContent), r = $('physBut').getBoundingClientRect(), a = etat(L); if (b) g.click();
      if (!b || !b.closest('.pm-coupe') || etat(L) === a || r.height < 20 || r.top < 0 || r.bottom > innerHeight) rate.push(k); });
    add('Labos : la phrase est à l’écran et son bouton appuie sur le vrai bouton du labo', !rate.length, rate.join(', ') || cles.length + ' labos'); physClose();
    const B = $('inspLabosB'), L = $('inspLabosL'), C = [...L.querySelectorAll('.rm-opt')], ici = () => (document.activeElement.dataset || {}).do, touche = k => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    B.focus(); B.click(); const vue = !L.hidden && B.getAttribute('aria-expanded') === 'true' && ici() === 'lab:servo', coupes = C.filter(r => [...r.querySelectorAll('b, span')].some(e => e.scrollWidth > e.clientWidth + 1)).length, img = C.every(r => /^data:/.test(r.querySelector('img').getAttribute('src')));
    touche('ArrowRight'); const droite = ici(); touche('ArrowDown'); const bas = ici(); document.activeElement.click(); const lab = PHYS.on && PHYS.lab.id, dit = $('physX').textContent; touche('Escape'); const rendu = !PHYS.on && !L.hidden && ici() === bas; touche('Escape'); const ferme = L.hidden && INSP.on && document.activeElement === B;
    add('Intérieur : la liste des labos en images se parcourt aux flèches, un labo fermé y ramène, Échap la referme', vue && img && !coupes && droite === 'lab:codeur' && !!bas && bas !== droite && 'lab:' + lab === bas && /aux labos/.test(dit) && rendu && ferme, [vue, img, coupes + ' coupé', droite, bas, lab, dit, rendu, ferme].join(', '));
    add('Intérieur : tous les labos y sont, rangés par thème', C.map(r => r.dataset.do.slice(4)).join() === cles.join() && cles.join() === PHYS_THEMES.flatMap(t => t[1]).join(), cles.length + ' labos, ' + L.querySelectorAll('.rm-groupe').length + ' thèmes');
  } finally { cles.forEach(k => { PHYS_LABS[k].S = S0[k]; }); if (L0 && on) physOpen(L0, inspPhysCtx(null)); else physClose(); if (!on) inspClose(); $('settings').open = plus; if (charge) v.classList.remove('fin'); }
});
// Clavier et lecteur d'écran dans les labos (?test) : rien de caché ne répond, les graphes ont un nom, les compteurs se taisent
TESTS_ECRAN.push(add => {
  if (!T.ok) return; const on = INSP.on, S0 = {}, ko = [], v = $('voile'), charge = v && !v.classList.contains('fin'); if (charge) v.classList.add('fin'); Object.keys(PHYS_LABS).forEach(k => { S0[k] = PHYS_LABS[k].S; });
  try {
    if (!on) inspOpen(cur);
    Object.keys(PHYS_LABS).forEach(k => {
      const L = PHYS_LABS[k]; physOpen(k, inspPhysCtx(null)); L.frame(0.02, performance.now());
      if ([...INSP.el.children].some(e => e !== PHYS.el && !e.inert)) ko.push(k + ' : écran caché encore au clavier');
      if ([...PHYS.el.querySelectorAll('.pm-gr canvas')].some(c => c.getAttribute('role') !== 'img' || !c.getAttribute('aria-label'))) ko.push(k + ' : graphe sans nom');
      if ([...PHYS.el.querySelectorAll('output')].some(o => o.getAttribute('aria-live') !== 'off')) ko.push(k + ' : compteur annoncé');
    });
    physClose(); if ([...INSP.el.children].some(e => e.dataset.physInerte || e !== PHYS.el && e.inert)) ko.push('Intérieur reste inerte après le labo');
    add('Labos au clavier : rien de caché ne répond, graphes nommés, compteurs muets', !ko.length, ko.slice(0, 4).join(' ; ') || Object.keys(S0).length + ' labos');
  } finally { Object.keys(S0).forEach(k => { PHYS_LABS[k].S = S0[k]; }); if (PHYS.on) physClose(); if (!on) inspClose(); if (charge) v.classList.remove('fin'); }
});
