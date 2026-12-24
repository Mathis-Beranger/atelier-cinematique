// Titre et légende d'un graphe ; s'ils ne tiennent pas sur une ligne (petit écran), la légende passe dessous. Renvoie le haut du tracé.
function physHead(x, w, r, titre, series, C) {
  const S = series.filter(s => s.n);
  x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillStyle = C.ink; x.font = `700 12px ${C.font}`; x.fillText(titre, 10, 13); const tt = x.measureText(titre).width;
  x.font = `600 12px ${C.font}`; x.textAlign = 'right';
  const deux = w - r - S.reduce((a, s) => a + x.measureText(s.n).width + 24, 0) + 10 < 10 + tt + 8, ly = deux ? 27 : 13;
  let lx = w - r;
  S.reverse().forEach(s => { x.fillStyle = s.c; const tw = x.measureText(s.n).width; x.fillText(s.n, lx, ly); x.fillRect(lx - tw - 14, ly - 1, 10, s.lw ? 3 : 2); lx -= tw + 24; });
  return deux ? 40 : 26;
}
// ----- Comprendre : labos de physique, ouverts depuis l'inspecteur -----
// Un labo est une page par-dessus la vue 3D : une coupe animée (canevas 2D) ou un modèle 3D (phys3d.js), des courbes en fonction du temps, des curseurs, les lois.
// close() (facultatif) est appelé à la fermeture : le labo du moteur y rend son canevas 3D à l'inspecteur.
// PHYS_LABS[clé d'organe] = { t, s, but, btn, keys (fiches qui y mènent), build(boîte, ctx), frame(dt), resize() }.
// but : « Ce qu'il faut voir », une phrase de 25 mots au plus, vraie avec les réglages d'ouverture. Elle nomme entre <b> et </b> un bouton du labo, par son
// texte exact : ce nom se clique aussi dans la phrase (il appuie sur le vrai bouton).
// ctx.retour = ['à la leçon', f] (facultatif) : d'où l'on vient ; le bouton du haut le dit, et f() est appelée à la fermeture. ctx.lecon : cette leçon, si c'en
// est une (« La leçon qui en parle » n'est pas montré en plus de « Revenir à la leçon »).
// Premier labo : le servomoteur synchrone à aimants. Les suivants (réducteurs, codeur, frein) se branchent de la même façon.
const PHYS = { on: false, lab: null, el: null, last: 0 };
const PHYS_LABS = {};
// Thèmes du menu des labos, dans l'ordre d'affichage
const PHYS_THEMES = [
  ['Faire tourner et commander', ['servo', 'codeur', 'variateur', 'frein', 'asserv']],
  ['Réduire et transmettre', ['hd', 'rv', 'courroie', 'vis', 'conique', 'croise']],
  ['Saisir et sentir', ['pince', 'ventouse', 'couple']],
  ['Le bras entier', ['dyn2r', 'ellipses', 'frottement', 'repet', 'derive']],
];
// Les thèmes avec leurs labos, plus un dernier groupe pour un labo qui n'en aurait pas ; PHYS_LABS est rangé dans ce même ordre
function physThemes() {
  const range = PHYS_THEMES.flatMap(t => t[1]), reste = Object.keys(PHYS_LABS).filter(k => !range.includes(k)), G = reste.length ? [...PHYS_THEMES, ['Autres labos', reste]] : PHYS_THEMES;
  G.forEach(([, cles]) => cles.forEach(k => { const L = PHYS_LABS[k]; if (L) { delete PHYS_LABS[k]; PHYS_LABS[k] = L; } }));
  return G;
}
// Le labo auquel mène une fiche : celui dont keys la contient ; un labo lié à un organe (org) ne s'ouvre que depuis cet organe
const physLab = (key, fiche) => Object.values(PHYS_LABS).find(L => L.keys.includes(fiche) && (!L.org || L.org === key)) || null;
function physDom() {
  if (PHYS.el) return;
  const el = document.createElement('section'); el.className = 'phys'; el.id = 'phys'; el.hidden = true; el.setAttribute('aria-label', 'Comprendre la physique');
  el.innerHTML = `<header class="phys-h"><button type="button" class="insp-b fort" id="physX"></button><div class="verre phys-ti"><b id="physT" role="heading" aria-level="2"></b><span id="physS"></span></div>
    <div class="verre phys-nav"><select id="physSel" aria-label="Labo"></select></div></header>
    <div class="verre phys-but" id="physBut"><h3>Ce qu’il faut voir</h3><p aria-live="polite"></p><div class="phys-lecs"><button type="button" class="phys-lec" id="physLec"></button><div class="rm-pop" id="physLecL" role="group" aria-label="Les leçons qui en parlent" hidden></div></div></div><div class="phys-b" id="physB"></div>`;
  INSP.el.appendChild(el); PHYS.el = el;
  $('physX').addEventListener('click', physClose);
  $('physBut').addEventListener('click', e => { const b = e.target.closest('.phys-geste'), v = b && physGeste(b.textContent); if (v) v.click(); });
  liensDom();
  // Menu des labos : même habillage que celui des robots (menuChoix, 13_menu_robot.js), rangé par thème
  const sel = $('physSel'); sel.innerHTML = Object.entries(PHYS_LABS).map(([k, l]) => `<option value="${k}">${l.nav || l.t}</option>`).join('');
  menuChoix(sel, { id: 'labo', titre: 'Choisis un labo', lib: 'Labo', cls: 'rm-lab', fiche: k => ({ img: PHYS_VIGNETTES[k], txt: PHYS_LABS[k].t }), groupes: physThemes() });
  sel.addEventListener('change', e => physOpen(e.target.value, PHYS.ctx));
  window.addEventListener('resize', () => { if (PHYS.on && PHYS.lab.resize) PHYS.lab.resize(); });
}
// Le bouton du labo ouvert qui porte ce texte
const physGeste = t => [...$('physB').querySelectorAll('button')].find(b => b.textContent.trim() === t.trim()) || null;
// L'écran Intérieur, caché sous le labo, sort du parcours du clavier et des lecteurs d'écran (comme l'atelier sous Intérieur : inspInerte, insp.js)
function physInerte(on) { [...INSP.el.children].forEach(e => { if (e === PHYS.el) return; if (on) { if (!e.inert) { e.inert = true; e.dataset.physInerte = '1'; } } else if (e.dataset.physInerte) { e.inert = false; delete e.dataset.physInerte; } }); }
// Nom d'un graphe pour un lecteur d'écran : son titre et ses courbes, dessinés dans l'image (posé seulement quand il change)
function physNomme(c, o) { const n = 'Graphe : ' + o.t + (o.u ? ' (' + o.u + ')' : '') + (o.s && o.s.some(s => s.n) ? '. Courbes : ' + o.s.map(s => s.n).filter(Boolean).join(', ') : ''); if (c._nom === n) return; c._nom = n; c.setAttribute('role', 'img'); c.setAttribute('aria-label', n); }
function physOpen(key, ctx = {}) {
  const L = PHYS_LABS[key]; if (!L || !INSP.el) return; physDom();
  if (PHYS.on && PHYS.lab && PHYS.lab !== L && PHYS.lab.close) PHYS.lab.close();          // changement de labo : l'ancien rend ce qu'il tenait
  PHYS.ctx = ctx; $('physSel').value = key; MENU_OUVERT = null;      // la liste d'où l'on vient (inspLabos) rend le clavier
  PHYS.lab = L; PHYS.on = true; PHYS.el.hidden = false; physInerte(true); $('physT').textContent = L.t; $('physS').textContent = L.s || '';
  const ou = ctx.retour ? ctx.retour[0] : 'à la 3D';
  $('physX').textContent = '← Revenir ' + ou; $('physX').title = 'Revenir ' + ou + (ctx.lecon ? ' « ' + lcTexte(ctx.lecon.t) + ' »' : '') + ' (Échap)';
  $('physBut').querySelector('p').innerHTML = (L.but || '').replace(/<b>(.*?)<\/b>/, '<button type="button" class="phys-geste" title="Cliquer ici appuie sur ce bouton du labo">$1</button>');
  liensLabo(key, ctx.lecon);
  L.build($('physB'), ctx); if (L.resize) L.resize(); PHYS.last = performance.now();
  // Petit écran : les noms cachent la pièce, ils sont éteints à la première ouverture (le bouton « Noms » les montre)
  if (INSP_TEL.matches && !L._tel) { L._tel = true; const b = [...$('physB').querySelectorAll('button[aria-pressed="true"]')].find(x => x.textContent.trim() === 'Noms'); if (b) b.click(); }
  if (document.activeElement !== $('labobtn')) $('physX').focus({ preventScroll: true });      // labo choisi dans le menu : le clavier y reste
  inspIci();                                                // l'étiquette « Commence ici » de l'inspecteur ne reste pas par-dessus
}
function physClose() {
  if (!PHYS.on) return; PHYS.on = false; PHYS.el.hidden = true; physInerte(false); if (PHYS.lab && PHYS.lab.close) PHYS.lab.close();
  const b = INSP.el && INSP.el.querySelector('[data-do^="phys:"]'), r = PHYS.ctx && PHYS.ctx.retour; PHYS.ctx = null;
  if (r) r[1](); else if (b) b.focus({ preventScroll: true });
}
function physFrame(now) { const dt = Math.min(0.05, (now - PHYS.last) / 1000); PHYS.last = now; if (PHYS.lab) PHYS.lab.frame(dt, now); }
// Canevas net sur les écrans haute densité ; couleurs prises au thème
function physCanvas(c) {
  const r = c.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
  c.width = Math.max(1, Math.round(r.width * d)); c.height = Math.max(1, Math.round(r.height * d));
  const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); return { c, x, w: r.width, h: r.height };
}
// Couleurs du thème (encre : noir ou blanc pur, traits et noms forts des schémas)
let _ptK = null, _ptV = null;
function physTheme() {
  if (_ptK === theme && _ptV) return _ptV;
  _ptK = theme;
  return _ptV = { ink: tok('--ink') || '#14171A', mute: tok('--mute') || '#6B7280', line: tok('--line') || '#DDD', card: tok('--card') || '#fff', bg: tok('--bg') || '#F4F2EE', dark: theme === 'dark', encre: theme === 'dark' ? '#fff' : '#14171A',
    q: tok('--q') || '#1668F5', x: tok('--x') || '#F0641E', xi: tok('--x-ink') || '#C2470A', bad: tok('--bad') || '#E5484D', ok: tok('--ok') || '#12A06A',
    font: getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif' };
}
function physArrow(x, x0, y0, x1, y1, col, lw = 2, hd = 7) {
  const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0); if (L < 1) return; hd = Math.min(hd, L * 0.6);
  x.strokeStyle = x.fillStyle = col; x.lineWidth = lw; x.lineCap = 'round';
  physSeg(x, x0, y0, x1 - Math.cos(a) * hd * 0.7, y1 - Math.sin(a) * hd * 0.7);
  x.beginPath(); x.moveTo(x1, y1); x.lineTo(x1 - hd * Math.cos(a - 0.42), y1 - hd * Math.sin(a - 0.42)); x.lineTo(x1 - hd * Math.cos(a + 0.42), y1 - hd * Math.sin(a + 0.42)); x.closePath(); x.fill();
}
// Petits tracés communs des schémas : disque plein, segment, rectangle à coins arrondis (simple rectangle si le navigateur ne sait pas), ligne brisée (sans beginPath)
function physDisc(x, cx, cy, r, col) { x.beginPath(); x.arc(cx, cy, r, 0, 2 * Math.PI); x.fillStyle = col; x.fill(); }
function physSeg(x, x0, y0, x1, y1) { x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); }
const physRRect = (x, X, Y, w, h, r) => x.roundRect ? x.roundRect(X, Y, w, h, r) : x.rect(X, Y, w, h);
const physPoly = (x, P) => P.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]));

// ===== Labo 1 : servomoteur synchrone à aimants permanents =====
// Valeurs typiques d'un servomoteur de 400 W (ordres de grandeur, pas la fiche d'un modèle précis) ; 4 paires de pôles et 12 encoches comme le modèle 3D.
// Commande vectorielle : i_k = I·cos(θe + δ − k·120°), θe = p·θ ; fcem e_k = −ωe·ψ·sin(θe − k·120°) ; u_k = R·i_k + L·di_k/dt + e_k ;
// couple de la phase k : T_k = −p·ψ·i_k·sin(θe − k·120°), somme T = 3/2·p·ψ·I·sin δ (constante).
const PM = { p: 4, Z: 12, psi: 0.053, R: 1.9, L: 0.0055, Udc: 310, Imax: 12, nmax: 6000, eta: 0.8 };
const PM_COL = { U: '#E8590C', V: '#2B8A3E', W: '#7048E8', N: '#E03131', S: '#1971C2' }, PM_PH = ['U', 'V', 'W'], PM_K = 2 * Math.PI / 3;
const PM_PRE = [
  ['Démarrer', { I: 4, d: 90, n: 600 }], ['À l’arrêt, il tient la charge', { I: 4, d: 90, n: 0 }], ['Plein couple', { I: 12, d: 90, n: 600 }],
  ['Vitesse nominale', { I: 4, d: 90, n: 3000 }], ['Courant sans couple (δ = 0°)', { I: 6, d: 0, n: 600 }], ['Tension au plafond', { I: 8, d: 90, n: 6000 }], ['Défluxage (δ > 90°)', { I: 8, d: 135, n: 6000 }], ['Il freine (génératrice)', { I: 4, d: 90, n: -1500 }],
];
function pmCalc(S) {
  const p = PM.p, we = p * S.n * 2 * Math.PI / 60, wm = we / p, d = S.d * DEG, I = S.I, id = I * Math.cos(d), iq = I * Math.sin(d);
  const T = 1.5 * p * PM.psi * iq, ud = PM.R * id - we * PM.L * iq, uq = PM.R * iq + we * PM.L * id + we * PM.psi;
  return { we, wm, T, E: Math.abs(we) * PM.psi, U: Math.hypot(ud, uq), P: T * wm, Pj: 1.5 * PM.R * I * I, fe: Math.abs(we) / (2 * Math.PI), Ulim: PM.Udc / Math.sqrt(3), Tmax: 1.5 * p * PM.psi * PM.Imax };
}
const pmI = (S, th, k) => S.I * Math.cos(th + S.d * DEG - k * PM_K);
const pmE = (we, th, k) => -we * PM.psi * Math.sin(th - k * PM_K);
const pmU = (S, we, th, k) => { const a = th + S.d * DEG - k * PM_K; return PM.R * S.I * Math.cos(a) - PM.L * S.I * we * Math.sin(a) + pmE(we, th, k); };
const pmT = (S, th, k) => -PM.p * PM.psi * pmI(S, th, k) * Math.sin(th - k * PM_K);

PHYS_LABS.servo = {
  id: 'servo', org: 'servo', nav: 'Servomoteur', t: 'Comment tourne un servomoteur', s: 'Moteur synchrone à aimants permanents · coupe, courants, tensions, couple',
  but: 'Clique <b>À l’arrêt, il tient la charge</b> : les courants n’ondulent plus, le rotor ne tourne plus, mais le couple reste le même.',
  btn: 'Le champ tournant en coupe animée, les courants et les tensions en courbes, le couple qui en sort', keys: ['org_servo', 'stator', 'bobinage', 'aimant', 'culasse_rotor', 'arbre_moteur'],
  S: null,
  build(box, ctx) {
    const S = this.S = this.S || { I: 4, d: 90, n: 600, slow: 100, th: 0, play: !CALM.matches, tab: 'voir', view: '3d', cut: 'mid', show: { bob: true, aim: true, lig: true, f: true, cour: true, noms: true }, tv: 0 };
    this.ctx = ctx; this.val0 = this.tx0 = null;      // boîte neuve : ce qui y était écrit est à refaire
    const tog = [['bob', 'Champ des bobines'], ['aim', 'Aimants'], ['lig', 'Lignes de champ'], ['f', 'Forces'], ['cour', 'Courants ⊙ ⊗']];
    const cur = (id, t, min, max, step) => `<label class="pm-s"><span>${t}</span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}"><output id="${id}v" aria-live="off"></output></label>`;
    box.innerHTML = `<div class="pm lb pm-moteur">
      <div class="pm-coupe pm-card" data-v="${S.view}">
        <div class="pm-vh"><div class="seg ic-seg" id="pmV"><button type="button" data-v="3d">Modèle 3D</button><button type="button" data-v="2">3D et coupe</button><button type="button" data-v="2d">Coupe 2D</button></div>
          <div class="pm-slow"><span class="pm-l">Ralenti</span><div class="seg ic-seg" id="pmSlow">${[1, 10, 100, 1000].map(k => `<button type="button" data-k="${k}">×${frInt(k)}</button>`).join('')}</div><button type="button" class="chip pm-play" id="pmPlay"></button></div></div>
        <div class="pm-vw"><div class="pm3" id="pm3" role="group" aria-label="Modèle 3D du moteur, animé" title="Glisser : tourner · molette : zoom · double-clic : vue de départ"><canvas class="pm-vec" id="pmVec"></canvas><div class="pm-noms" id="pmNoms"></div>
          <div class="seg ic-seg pm-cut" id="pmCut" title="Où couper le moteur"><button type="button" data-c="mid">Coupé au milieu</button><button type="button" data-c="quart">Quart enlevé</button><button type="button" data-c="non">Entier</button></div></div>
          <canvas id="pmC" role="img" aria-label="Coupe du moteur animée"></canvas></div>
        <div class="pm-foot"><div class="pm-leg"><span style="--c:${PM_COL.U}">phase U</span><span style="--c:${PM_COL.V}">phase V</span><span style="--c:${PM_COL.W}">phase W</span>
          <span style="--c:${PM_COL.N}">pôle nord</span><span style="--c:${PM_COL.S}">pôle sud</span><span style="--c:#F2B807">couple</span>
          <span class="pm-sym pm-o2">⊙ courant qui sort de l’écran · ⊗ qui y entre</span></div></div>
        <div class="pm-ctl">
          <div class="pm-ctl-l">${cur('pmI', 'Courant <b>I</b> (crête)', 0, PM.Imax, 0.1)}${cur('pmD', 'Angle du courant <b>δ</b>', 0, 180, 1)}${cur('pmN', 'Vitesse <b>n</b>', -PM.nmax, PM.nmax, 50)}
            <div class="pm-row pm-tog" id="pmTog">${tog.map(([k, t]) => `<button type="button" class="chip" data-t="${k}">${t}</button>`).join('')}<button type="button" class="chip pm-o3" data-t="noms">Noms</button></div></div>
          <div class="pm-ess"><span class="pm-l">Essais en un clic</span><div class="pm-pre">${PM_PRE.map(([t], i) => `<button type="button" class="chip" data-p="${i}">${t}</button>`).join('')}</div></div>
        </div></div>
      <div class="pm-gr"><canvas class="pm-card" id="pmG1" role="img" aria-label="Courants en fonction du temps"></canvas><canvas class="pm-card" id="pmG2" role="img" aria-label="Tensions en fonction du temps"></canvas><canvas class="pm-card" id="pmG3" role="img" aria-label="Couple en fonction du temps"></canvas></div>
      <div class="pm-side"><div class="pm-card pm-valc"><div class="pm-val" id="pmVal"></div></div>
        <div class="pm-txt pm-card"><div class="seg ic-seg pm-tabs" id="pmTabs"><button type="button" data-tab="voir">Ce que tu vois</button><button type="button" data-tab="lois">Les lois</button><button type="button" data-tab="robot">Dans le robot</button></div>
          <div class="pm-tx" id="pmTx"></div></div></div>
    </div>`;
    { const c = box.querySelector('#pmCut'); ['pointerdown', 'dblclick', 'wheel'].forEach(t => c.addEventListener(t, e => e.stopPropagation())); }      // le choix de coupe ne fait pas tourner le modèle
    const q = s => box.querySelector(s), sync = () => this.sync();
    q('#pmI').value = S.I; q('#pmD').value = S.d; q('#pmN').value = S.n;
    q('#pmI').addEventListener('input', e => { S.I = +e.target.value; S.pi = null; sync(); });
    q('#pmD').addEventListener('input', e => { S.d = +e.target.value; S.pi = null; sync(); });
    q('#pmN').addEventListener('input', e => { S.n = +e.target.value; S.pi = null; sync(); });
    q('#pmSlow').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { S.slow = +b.dataset.k; sync(); } });
    q('#pmPlay').addEventListener('click', () => { S.play = !S.play; sync(); });
    box.firstElementChild.addEventListener('click', e => { const b = e.target.closest('button[data-t]'); if (b) { S.show[b.dataset.t] = !S.show[b.dataset.t]; sync(); } });
    q('#pmV').addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (b && b.dataset.v !== S.view) { S.view = b.dataset.v; sync(); this.resize(); } });
    q('#pmCut').addEventListener('click', e => { const b = e.target.closest('button[data-c]'); if (b) { S.cut = b.dataset.c; sync(); } });
    pm3Attach(q('#pm3'), q('#pmNoms'));
    box.querySelector('.pm-pre').addEventListener('click', e => { const b = e.target.closest('button[data-p]'); if (!b) return; Object.assign(S, PM_PRE[+b.dataset.p][1], { pi: +b.dataset.p, play: true }); q('#pmI').value = S.I; q('#pmD').value = S.d; q('#pmN').value = S.n; sync(); });
    q('#pmTabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { S.tab = b.dataset.tab; this.text(true); sync(); } });
    this.box = box; sync(); this.text(true);
  },
  sync() {
    const S = this.S, b = this.box, q = s => b.querySelector(s);
    q('#pmIv').innerHTML = fr(S.I, 1) + '<small>A</small>'; q('#pmDv').textContent = Math.round(S.d) + '°'; q('#pmNv').innerHTML = frInt(S.n) + '<small>tr/min</small>';
    q('#pmSlow').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', +x.dataset.k === S.slow));
    { const p = q('#pmPlay'); p.textContent = S.play ? '❚❚' : '▶'; p.title = S.play ? 'Pause' : 'Lecture'; p.setAttribute('aria-label', p.title); }
    [['#pmI', S.I], ['#pmD', S.d], ['#pmN', S.n]].forEach(([id, v]) => { const i = q(id), pc = u => (u - i.min) / (i.max - i.min) * 100, z = pc(Math.max(0, +i.min)); i.style.setProperty('--lo', Math.min(z, pc(v)) + '%'); i.style.setProperty('--hi', Math.max(z, pc(v)) + '%'); });      // piste noircie depuis zéro
    b.querySelectorAll('.pm-pre button[data-p]').forEach(x => x.setAttribute('aria-pressed', S.pi === +x.dataset.p));
    b.querySelectorAll('button[data-t]').forEach(x => x.setAttribute('aria-pressed', !!S.show[x.dataset.t]));
    q('#pmV').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === S.view)); q('.pm-coupe').dataset.v = S.view;
    q('#pmCut').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.c === S.cut));
    q('#pmTabs').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.tab === S.tab));
    this.text(false);
  },
  resize() {
    const b = this.box; if (!b) return; this.C = physTheme();
    const vw = b.querySelector('.pm-vw'); vw.style.flexDirection = vw.clientWidth > vw.clientHeight * 1.25 ? 'row' : 'column';   // « 3D et coupe » : côte à côte si la place est large
    this.cv = physCanvas(b.querySelector('#pmC')); this.g = ['#pmG1', '#pmG2', '#pmG3'].map(s => physCanvas(b.querySelector(s)));
    const h3 = b.querySelector('#pm3'), R = clamp(Math.min(h3.clientWidth * 0.12, h3.clientHeight * 0.13), 46, 76), vc = b.querySelector('#pmVec');   // vecteurs, en médaillon sur la 3D
    vc.style.width = 2 * R + 10 + 'px'; vc.style.height = 2 * R + 38 + 'px'; this.vc = physCanvas(vc); this.vR = R;
  },
  close() { pm3Detach(); },
  frame(dt) {
    const S = this.S; if (!this.cv) return;
    const K = pmCalc(S);
    if (S.play) S.th = (S.th + K.wm * dt / S.slow) % (2 * Math.PI * 1000);
    if (S.view !== '3d') this.coupe(K);
    if (S.view !== '2d') { pm3Render(this, K, S.play ? dt : 0); if (S.view === '3d') { this.vc.x.clearRect(0, 0, this.vc.w, this.vc.h); this.vecteurs(this.vc.x, this.vR, 1, 1, PM.p * S.th, this.C); } }
    this.graphs(K);
    S.tv += dt; if (S.tv > 0.15) { S.tv = 0; this.C = physTheme(); this.text(false, K); }
  },
  // ----- Coupe du moteur -----
  coupe(K) {
    const { x, w, h } = this.cv, S = this.S, C = this.C, p = PM.p, th = S.th, the = p * th, Rs = Math.min(w * 0.4, h * 0.38), cx = w * 0.55, cy = h * 0.57;
    const P = (r, a) => [cx + r * Rs * Math.cos(a), cy - r * Rs * Math.sin(a)], pt = (rho, a, off) => [cx + Rs * (rho * Math.cos(a) - off * Math.sin(a)), cy - Rs * (rho * Math.sin(a) + off * Math.cos(a))];
    const r = { out: 1, sb: 0.86, tt: 0.665, bore: 0.62, rot: 0.598, mag: 0.52, sh: 0.16 }, hw = 0.075, D30 = Math.PI / 6, a0 = Math.PI / 2;
    const rho = rr => Math.sqrt(rr * rr - hw * hw), line = pts => { x.beginPath(); physPoly(x, pts); };
    const arc = (rr, a1, a2, n = 14) => { const L = []; for (let s = 0; s <= n; s++) L.push(P(rr, a1 + (a2 - a1) * s / n)); return L; };
    x.clearRect(0, 0, w, h);
    const lam = C.dark ? '#5F6670' : '#B9C0C8', lamE = C.dark ? '#7B838D' : '#98A1AB', iron = C.dark ? '#3D434B' : '#59606A';
    // Culasse du stator
    x.beginPath(); x.arc(cx, cy, r.out * Rs, 0, 2 * Math.PI); x.arc(cx, cy, r.sb * Rs, 0, 2 * Math.PI, true); x.fillStyle = lam; x.fill();
    x.strokeStyle = lamE; x.lineWidth = 1; x.beginPath(); x.arc(cx, cy, r.out * Rs, 0, 2 * Math.PI); x.stroke();
    // Dents : tôles, puis teinte du pôle que crée le courant (rouge : nord tourné vers le rotor ; bleu : sud)
    const mm = []; for (let j = 0; j < PM.Z; j++) mm.push(pmI(S, the, j % 3) / PM.Imax);
    for (let j = 0; j < PM.Z; j++) {
      const a = a0 + j * D30, sh1 = a - 0.21, sh2 = a + 0.21;
      line([...arc(r.bore, sh1, sh2, 8), P(r.tt, sh2), pt(rho(r.tt), a, hw), pt(rho(r.sb) + 0.012, a, hw), pt(rho(r.sb) + 0.012, a, -hw), pt(rho(r.tt), a, -hw), P(r.tt, sh1)]); x.closePath();
      x.fillStyle = lam; x.fill(); x.strokeStyle = lamE; x.lineWidth = 0.8; x.stroke();
      const m = mm[j];
      if (S.show.bob && Math.abs(m) > 0.02) { x.globalAlpha = Math.min(0.75, 0.12 + 0.6 * Math.abs(m)); x.fillStyle = m > 0 ? PM_COL.S : PM_COL.N; x.fill(); x.globalAlpha = 1; }
    }
    // Bobines : chaque dent porte une bobine de la phase j mod 3 ; ⊙ du côté trigonométrique quand le courant est positif (champ vers l'extérieur de la dent)
    for (let j = 0; j < PM.Z; j++) {
      const k = j % 3, i = pmI(S, the, k), a = a0 + j * D30, ph = PM_COL[PM_PH[k]];
      [1, -1].forEach(sd => {
        const am = a + sd * D30 * 0.5 - sd * 0.028, r1 = r.tt + 0.018, r2 = r.sb - 0.02;
        line([pt(rho(r1), a, sd * (hw + 0.014)), pt(rho(r2), a, sd * (hw + 0.014)), ...arc(r2, a + sd * Math.asin((hw + 0.014) / r2), am, 5), ...arc(r1, am, a + sd * Math.asin((hw + 0.014) / r1), 5)]); x.closePath();
        x.globalAlpha = 0.22 + 0.78 * Math.abs(i) / PM.Imax; x.fillStyle = ph; x.fill(); x.globalAlpha = 1;
        if (S.show.cour && Math.abs(i) > 0.05) {
          const [sx, sy] = P((r1 + r2) / 2, a + sd * D30 * 0.33), rs = Math.max(3.5, Rs * 0.026), out = (i > 0) === (sd > 0);
          x.globalAlpha = Math.min(1, 0.35 + Math.abs(i) / PM.Imax); x.fillStyle = '#fff'; x.strokeStyle = C.ink; x.lineWidth = 1.2;
          x.beginPath(); x.arc(sx, sy, rs, 0, 2 * Math.PI); x.fill(); x.stroke();
          if (out) { physDisc(x, sx, sy, rs * 0.32, C.ink); }
          else { const e = rs * 0.62; x.beginPath(); x.moveTo(sx - e, sy - e); x.lineTo(sx + e, sy + e); x.moveTo(sx + e, sy - e); x.lineTo(sx - e, sy + e); x.stroke(); }
          x.globalAlpha = 1;
        }
      });
    }
    // Champ des bobines : une flèche le long de chaque dent (vers l'extérieur : la dent est un pôle sud vu du rotor)
    if (S.show.bob) for (let j = 0; j < PM.Z; j++) {
      const m = mm[j]; if (Math.abs(m) < 0.06) continue;
      const a = a0 + j * D30, L = 0.15 * Math.abs(m), rm = 0.76, [x0, y0] = P(rm - Math.sign(m) * L / 2, a), [x1, y1] = P(rm + Math.sign(m) * L / 2, a);
      physArrow(x, x0, y0, x1, y1, '#fff', Math.max(2, Rs * 0.016), Rs * 0.05);
      if (Math.abs(m) > 0.2) { const [lx, ly] = P(r.bore + 0.025, a); x.fillStyle = '#fff'; x.font = `700 ${Math.round(Rs * 0.05)}px ${C.font}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(m > 0 ? 'S' : 'N', lx, ly); }
    }
    // Entrefer et rotor
    physDisc(x, cx, cy, r.bore * Rs, C.dark ? 'rgba(255,255,255,.04)' : 'rgba(20,23,26,.04)');
    physDisc(x, cx, cy, r.mag * Rs, iron);
    for (let k = 0; k < 2 * p; k++) {
      const a = a0 + th + k * Math.PI / p, a1 = a - Math.PI / (2 * p) + 0.035, a2 = a + Math.PI / (2 * p) - 0.035, N_ = k % 2 === 0;
      x.beginPath(); x.arc(cx, cy, r.rot * Rs, -a1, -a2, true); x.arc(cx, cy, r.mag * Rs, -a2, -a1, false); x.closePath();
      x.fillStyle = N_ ? PM_COL.N : PM_COL.S; x.globalAlpha = S.show.aim ? 1 : 0.35; x.fill(); x.globalAlpha = 1;
      const [lx, ly] = P((r.rot + r.mag) / 2, a); x.fillStyle = '#fff'; x.font = `800 ${Math.round(Rs * 0.052)}px ${C.font}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(N_ ? 'N' : 'S', lx, ly);
    }
    // Lignes de champ des aimants seuls : du nord, par l'entrefer, les dents et la culasse du stator, vers le sud voisin, et retour par la culasse du rotor
    if (S.show.lig) {
      x.save(); x.lineWidth = 1.4; x.strokeStyle = C.dark ? 'rgba(235,240,246,.55)' : 'rgba(20,23,26,.5)'; x.setLineDash([5, 7]); x.lineDashOffset = -performance.now() / 45;
      pmLoops().forEach(L => {   // boucles communes avec le modèle 3D (phys3d.js), tournées de l'angle du rotor
        const Q = L.map(([rr2, aa]) => P(rr2, aa + th)), n = Q.length, mid = (u, v) => [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2];
        x.beginPath(); const m0 = mid(Q[n - 1], Q[0]); x.moveTo(m0[0], m0[1]);
        for (let i = 0; i < n; i++) { const m1 = mid(Q[i], Q[(i + 1) % n]); x.quadraticCurveTo(Q[i][0], Q[i][1], m1[0], m1[1]); }
        x.stroke();
      });
      x.restore();
    }
    // Arbre (un repère pour voir tourner)
    physDisc(x, cx, cy, r.sh * Rs, C.dark ? '#AEB5BD' : '#CDD2D8'); x.strokeStyle = iron; x.lineWidth = 1; x.stroke();
    { const [ax, ay] = P(0.02, a0 + th), [bx, by] = P(r.sh * 0.9, a0 + th); x.strokeStyle = iron; x.lineWidth = 3; physSeg(x, ax, ay, bx, by); }
    // Forces sur le rotor et couple
    const Tn = K.T / K.Tmax;
    if (S.show.f && Math.abs(Tn) > 0.01) {
      for (let k = 0; k < 2 * p; k++) {
        const a = a0 + th + k * Math.PI / p, L = 0.42 * Math.abs(Tn) + 0.04, s = Math.sign(Tn), [ax, ay] = P(0.46, a - s * L / 2 / 0.46 * 0.5), [bx, by] = P(0.46, a + s * L / 2 / 0.46 * 0.5);
        physArrow(x, ax, ay, bx, by, '#FFFFFF', Math.max(2, Rs * 0.014), Rs * 0.045);
      }
      const s = Math.sign(Tn), A1 = a0 + 0.35, A2 = A1 + s * (0.5 + 1.6 * Math.abs(Tn)), L = arc(0.29, A1, A2, 24);
      x.strokeStyle = '#FFD43B'; x.lineWidth = Math.max(3, Rs * 0.02); x.beginPath(); physPoly(x, L); x.stroke();
      const [ex, ey] = L[L.length - 1], [fx, fy] = L[L.length - 3]; physArrow(x, fx, fy, ex, ey, '#FFD43B', Math.max(3, Rs * 0.02), Rs * 0.07);
    }
    // Sens de rotation, à l'extérieur
    if (Math.abs(S.n) > 0) { const s = Math.sign(S.n), A1 = a0 + 2.3, L = arc(1.07, A1, A1 + s * 0.5, 16); x.strokeStyle = C.mute; x.lineWidth = 2; x.beginPath(); physPoly(x, L); x.stroke(); physArrow(x, ...L[L.length - 3], ...L[L.length - 1], C.mute, 2, 9);
      const [tx, ty] = P(1.15, A1 + s * 0.25); x.fillStyle = C.mute; x.font = `600 12px ${C.font}`; x.textAlign = 'center'; x.fillText('rotation', tx, ty); }
    // Vecteurs, vus en angle électrique : axes des phases, ψ des aimants, courant i (ses projections sont les trois courants)
    this.vecteurs(x, Math.min(w * 0.13, h * 0.14), 16, 16, the, C);
  },
  vecteurs(x, R, ox, oy, the, C) {
    const S = this.S, cx = ox + R + 4, cy = oy + R + 26, P = (r, a) => [cx + r * R * Math.cos(a), cy - r * R * Math.sin(a)], a0 = Math.PI / 2;
    x.fillStyle = C.card; x.strokeStyle = C.line; x.lineWidth = 1; x.beginPath(); physRRect(x, ox, oy, 2 * R + 8, 2 * R + 36, 12); x.fill(); x.stroke();
    x.fillStyle = C.mute; x.font = `600 12px ${C.font}`; x.textAlign = 'left'; x.textBaseline = 'top'; x.fillText('Vecteurs i et ψ', ox + 8, oy + 7);
    x.beginPath(); x.arc(cx, cy, R * 0.92, 0, 2 * Math.PI); x.strokeStyle = C.line; x.stroke();
    PM_PH.forEach((n, k) => {
      const a = a0 + k * PM_K, [ex, ey] = P(0.92, a), [fx, fy] = P(-0.92, a); x.strokeStyle = PM_COL[n]; x.globalAlpha = 0.45; x.lineWidth = 1; physSeg(x, fx, fy, ex, ey); x.globalAlpha = 1;
      const v = pmI(S, the, k) / PM.Imax * 0.85, [px, py] = P(v, a); physDisc(x, px, py, 3.6, PM_COL[n]);
      const [lx, ly] = P(1.04, a); x.font = `700 12px ${C.font}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, lx, ly);
    });
    const [ax, ay] = P(0.62, a0 + the); physArrow(x, cx, cy, ax, ay, PM_COL.N, 2.4, 8);
    const [lx, ly] = P(0.74, a0 + the); x.fillStyle = PM_COL.N; x.font = `700 12px ${C.font}`; x.fillText('ψ', lx, ly);
    if (S.I > 0.05) { const L = 0.85 * S.I / PM.Imax, [bx, by] = P(L, a0 + the + S.d * DEG); physArrow(x, cx, cy, bx, by, C.ink, 2.6, 8); const [mx, my] = P(L + 0.12, a0 + the + S.d * DEG); x.fillStyle = C.ink; x.fillText('i', mx, my); }
  },
  // ----- Courbes : courants, tensions, couple, sur la fenêtre de temps réel qui précède l'instant affiché -----
  graphs(K) {
    const S = this.S, the = PM.p * S.th, W = K.fe > 0 ? clamp(2.5 / K.fe * 1000, 5, 50) : 50, at = tau => the + K.we * tau / 1000, Ul = K.Ulim;
    const ph = f => PM_PH.map((n, k) => ({ c: PM_COL[n], n, f: tau => f(at(tau), k) }));
    this.plot(this.g[0], { t: 'Courants des phases', u: 'A', y: PM.Imax, W, s: ph((t, k) => pmI(S, t, k)) });
    const Uy = [25, 50, 100, 150, 220].find(v => v >= 1.15 * Math.max(K.U, K.E)) || 220;            // échelle qui suit la tension (elle croît avec la vitesse)
    this.plot(this.g[1], { t: 'Tensions des phases', u: 'V', y: Uy, W, s: [...ph((t, k) => pmU(S, K.we, t, k)), { c: PM_COL.U, n: 'fcem e U', dash: [4, 4], f: tau => pmE(K.we, at(tau), 0) }], lim: [Ul, -Ul], limT: 'limite du variateur' });
    this.plot(this.g[2], { t: 'Couple', u: 'N·m', y: 4, W, s: [...ph((t, k) => pmT(S, t, k)).map(s => Object.assign(s, { n: s.n, thin: true })), { c: this.C.ink, n: 'total', lw: 3, f: tau => [0, 1, 2].reduce((a, k) => a + pmT(S, at(tau), k), 0) }] });
  },
  plot(G, o) { physPlot(G, { t: o.t, u: o.u, y: o.y, x0: -o.W, x1: 0, xf: physTime('ms'), s: o.s, lim: o.lim, limT: o.limT }, this.C); },      // même tracé que les autres labos (labos.js)
  // ----- Valeurs du moment et textes -----
  text(full, K0) {
    const S = this.S, K = K0 || pmCalc(S), b = this.box; if (!b) return;
    const sat = K.U > K.Ulim, gen = K.P + K.Pj < -0.5, frein = !gen && K.P < -0.5, eta = K.P > 0.5 ? K.P / (K.P + K.Pj) : null;
    const val = `<div><span>Couple</span><b>${fr(K.T, 2)} N·m</b></div><div><span>Vitesse</span><b>${frInt(S.n)} tr/min</b></div>
      <div><span>Fréquence des courants</span><b>${fr(K.fe, 0)} Hz</b></div><div><span>Courant</span><b>${fr(S.I, 1)} A crête · ${fr(S.I / Math.SQRT2, 1)} A eff.</b></div>
      <div class="${sat ? 'bad' : ''}"><span>Tension d’une phase</span><b>${frInt(K.U)} V crête</b></div><div><span>Puissance mécanique</span><b>${frInt(K.P)} W</b></div>
      <div><span>Pertes dans le cuivre</span><b>${frInt(K.Pj)} W</b></div><div><span>Rendement (cuivre seul)</span><b>${eta === null ? '—' : frInt(eta * 100) + ' %'}</b></div>
      ${sat ? `<p class="pm-warn">Il faudrait ${frInt(K.U)} V : le variateur (bus de ${PM.Udc} V) ne donne que ${frInt(K.Ulim)} V par phase. À cette vitesse, on « défluxe » : δ au-delà de 90° pour faire baisser la tension.</p>` : ''}
      ${gen ? '<p class="pm-note">Couple et vitesse de signes opposés : le moteur freine la charge et renvoie de l’énergie au variateur (génératrice).</p>' : ''}${frein ? `<p class="pm-note">Couple et vitesse de signes opposés : le moteur freine. Mais les ${frInt(-K.P)} W pris à la charge sont moins que les ${frInt(K.Pj)} W perdus dans le cuivre : tout part en chaleur, et le variateur fournit encore ${frInt(K.P + K.Pj)} W.</p>` : ''}`;
    if (val !== this.val0) { b.querySelector('#pmVal').innerHTML = val; this.val0 = val; }
    const x = this.ctx || {}, N = x.N || null, red = x.red || 'réducteur', ax = x.axe ? `l’axe ${x.axe}` : 'son axe', rob = x.robot || 'robot';
    const T = {
      voir: `<p><b>12 dents</b> au stator (fixe) et <b>8 aimants</b> au rotor, soit 4 paires de pôles, comme le servomoteur du robot.</p>
        <p><b>Modèle 3D</b> (glisser pour tourner). <b>Coupé au milieu</b> : la moitié avant est enlevée ; la face coupée, c’est exactement la <b>coupe 2D</b>, avec les mêmes repères. <b>Quart enlevé</b> : on voit chaque bobine entourer sa dent ; les petites flèches blanches en font le tour dans le sens du courant : elles montent d’un côté de la dent (⊙ dans la coupe), passent devant, redescendent de l’autre (⊗), et repartent en sens inverse quand le courant change de signe.</p>
        <ul><li><b>Bobines</b> : chaque dent porte une bobine d’une phase, U, V, W, dans l’ordre. ⊙ : le courant sort de l’écran ; ⊗ : il y entre. Plus la couleur est vive, plus le courant est fort.</li>
        <li><b>Dents colorées</b> : le courant aimante la dent. Rouge : un pôle nord tourné vers le rotor ; bleu : un pôle sud. Ce motif tourne avec les courants : c’est le <b>champ tournant</b>.</li>
        <li><b>Aimants</b> : N rouge, S bleu. Les pointillés qui avancent suivent le flux des aimants : il sort d’un nord, traverse l’entrefer, les dents et la culasse du stator, et rentre par le sud voisin.</li>
        <li><b>Forces</b> : chaque nord du rotor est attiré par le pôle sud du stator placé devant lui et repoussé par le nord placé derrière. Flèches blanches sur le rotor : ces forces ; flèche jaune autour de l’arbre : le couple qu’elles font ensemble.</li>
        <li>Dans le médaillon en haut à gauche, le courant vu comme un <b>vecteur i</b>, à l’angle δ de l’axe des aimants <b>ψ</b> ; les trois courants de phase sont ses projections sur les axes U, V, W. Ce dessin tourne 4 fois plus vite que le rotor (angle électrique = 4 × angle mécanique).</li></ul>
        <p>Essaie : δ = 0° (le courant pousse dans l’axe des aimants, plus de couple), ou une vitesse nulle (les courants deviennent constants : le moteur tient la charge sans tourner).</p>`,
      lois: `<h4>Force de Laplace</h4><p>Un conducteur de longueur ℓ parcouru par un courant i dans un champ B subit F = B · i · ℓ. Additionnées sur toutes les encoches, ces forces donnent la bonne valeur du couple. L’image est simplifiée : dans un moteur à encoches, le champ tire aussi sur le fer des dents, qui reçoit une part de l’effort.</p>
        <h4>Couple</h4><p>T = 3/2 · p · ψ · I · sin δ = 3/2 × 4 × ${fr(PM.psi, 3)} Wb × ${fr(S.I, 1)} A × sin ${Math.round(S.d)}° = <b>${fr(K.T, 2)} N·m</b>. À courant donné, le couple est maximal pour δ = 90° : c’est ce que vise la commande vectorielle.</p>
        <h4>Les trois courants</h4><p>i<sub>U</sub> = I cos(θ<sub>e</sub> + δ), i<sub>V</sub> = I cos(θ<sub>e</sub> + δ − 120°), i<sub>W</sub> = I cos(θ<sub>e</sub> + δ − 240°), avec θ<sub>e</sub> = p · θ. Leur somme est nulle à chaque instant. Chaque phase donne un couple qui pulse (courbes fines) ; leur somme est constante (courbe épaisse).</p>
        <h4>Force contre-électromotrice</h4><p>Un aimant qui défile devant une bobine y induit une tension (loi de Faraday, e = dΦ/dt) : E = p · ψ · ω = <b>${frInt(K.E)} V</b> crête à ${frInt(Math.abs(S.n))} tr/min. Elle croît avec la vitesse.</p>
        <h4>Tension d’une phase</h4><p>u = R · i + L · di/dt + e, avec R = ${fr(PM.R, 1)} Ω et L = ${fr(PM.L * 1000, 1)} mH : <b>${frInt(K.U)} V</b> crête. Le variateur, sur un bus continu de ${PM.Udc} V, plafonne à ${PM.Udc}/√3 ≈ ${frInt(K.Ulim)} V.</p>
        <h4>Puissance</h4><p>P = T · ω = <b>${frInt(K.P)} W</b> ; pertes Joule dans le cuivre 3/2 · R · I² = <b>${frInt(K.Pj)} W</b> (les pertes dans le fer et les frottements ne sont pas comptées).</p>
        <p class="pm-note">Valeurs : un servomoteur de 400 W typique (ordres de grandeur, pas la fiche d’un modèle précis).</p>`,
      robot: `${N ? `<p>Dans ${rob}, ce moteur entraîne ${ax} par un ${red} de rapport <b>${fr(N, N % 1 ? 1 : 0)}</b> (celui du modèle 3D ; les robots réels utilisent plutôt 50 à 160).</p>
        <p>Couple à l’articulation ≈ N · T · η = ${fr(N, N % 1 ? 1 : 0)} × ${fr(K.T, 2)} × ${fr(PM.eta, 1)} = <b>${fr(N * K.T * PM.eta, 1)} N·m</b> ; vitesse de l’articulation = n / N = <b>${fr(S.n * 6 / N, 1)} °/s</b>.</p>` : '<p>Ce moteur entraîne son axe à travers un réducteur : le couple est multiplié par le rapport N, la vitesse divisée par N.</p>'}
        <h4>Qui fabrique les courants ?</h4><p>Le variateur, dans l’armoire. Il lit l’angle du rotor sur le codeur, calcule θ<sub>e</sub> = 4 θ et règle les trois courants par modulation de largeur d’impulsion (MLI), des milliers de fois par seconde. Cette commutation électronique remplace les balais d’un moteur à courant continu.</p>
        <h4>Trois boucles imbriquées</h4><p>Position (consignes du MGI) → vitesse → courant. Commander le courant, c’est commander le couple : T est proportionnel à I.</p>
        <h4>Freiner et tenir</h4><p>Quand le bras descend, le couple et la vitesse sont de signes opposés : le moteur freine en génératrice. À l’arrêt, il tient la charge avec des courants constants ; hors tension, c’est le frein à ressorts qui prend le relais.</p>`,
    };
    if (full || T[S.tab] !== this.tx0) { b.querySelector('#pmTx').innerHTML = T[S.tab]; this.tx0 = T[S.tab]; }
  },
};
