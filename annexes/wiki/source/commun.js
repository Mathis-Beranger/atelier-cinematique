'use strict';
// Socle commun des animations du glossaire : temps, dessin, réglages. Recopié dans chaque page par construire.py.
const $ = id => document.getElementById(id);
const borne = (x, a, b) => Math.min(b, Math.max(a, x));
const TAU = 2 * Math.PI, RAD = Math.PI / 180;
// Nombre à la française : virgule, vrai signe moins, espace fine à partir de 10 000 (l'article écrit « 1500 tr/min »)
function fr(x, d = 0) {
  const s = Math.abs(x).toFixed(d), [e, f] = s.split('.');
  return (x < 0 && Number(s) ? '−' : '') + (e.length > 4 ? e.replace(/\B(?=(\d{3})+$)/g, '\u202f') : e) + (f ? ',' + f : '');
}
// Espaces insécables : devant : ; ? ! », après «, et entre un nombre et son unité, pour ne jamais couper « 270 µs » en fin de ligne
const insecables = s => s.replace(/ (?=[:;?!»])/g, '\u00a0').replace(/« /g, '«\u00a0').replace(/\bbit (?=\d)/g, 'bit\u00a0').replace(/(\d) (?=(?:ms|µs|mm|cm|V|Hz|kg|N·m|%|°|bits?|octets?|tr\/min|kbit\/s|images?|fois)(?![\wéè]))/g, '$1\u00a0');
const CODE = 'pre,code,.term';      // un programme ou un terminal garde ses espaces tels quels
// Écrit seulement ce qui change : une page à 60 images par seconde ne touche pas au texte pour rien
function ecris(id, html) { const e = typeof id === 'string' ? $(id) : id; if (e._h !== html) { e._h = html; e.innerHTML = e.closest(CODE) ? html : insecables(html); } }

// ---------- Couleurs : celles de la feuille de style, clair ou sombre selon le système ----------
const C = {}, POLICE = "Chiffres,'Atkinson Hyperlegible Next',Inter,system-ui,'Segoe UI',sans-serif", SERIF = "'Times New Roman',Times,serif";
function couleurs() {
  const s = getComputedStyle(document.documentElement);
  for (const k of ['bg', 'bg2', 'carte', 'n', 'n2', 'l', 'creux', 'rail', 'b', 'bt', 'o', 'ot', 'v', 'vt', 'r', 'rt', 'rp', 'j', 'acier', 'acier2', 'acier3', 'tole', 'cuivre', 'cuivre2', 'sombre', 'isolant', 'plein', 'surplein']) C[k] = s.getPropertyValue('--' + k).trim();
}
couleurs();

// ---------- Temps ----------
// pas(dt) : le calcul, en secondes de l'écran ; dessine() : l'image. En pause, l'image se refait seulement quand un réglage change (rafraichir).
const T = { marche: !matchMedia('(prefers-reduced-motion: reduce)').matches, pas: null, dessine: null, avant: 0, demande: false };
function image(t) {
  T.demande = false;
  const dt = borne((t - T.avant) / 1000, 0, 0.05); T.avant = t;
  if (T.marche) T.pas(dt);
  T.dessine();
  if (T.marche) rafraichir();
}
function rafraichir() { if (!T.demande && T.dessine) { T.demande = true; requestAnimationFrame(image); } }
function marche(on) {
  T.marche = on; T.avant = performance.now();
  $('lecture').innerHTML = on ? '<svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true"><rect x="2" y="1" width="3.6" height="12" rx="1"/><rect x="8.4" y="1" width="3.6" height="12" rx="1"/></svg>Pause'
    : '<svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true"><path d="M3 1.3v11.4a.6.6 0 0 0 .9.5l9-5.7a.6.6 0 0 0 0-1L3.9.8a.6.6 0 0 0-.9.5z"/></svg>Lecture';
  rafraichir();
}
function demarre(pas, dessine) {
  T.pas = pas; T.dessine = dessine;
  $('lecture').addEventListener('click', () => marche(!T.marche));
  document.addEventListener('keydown', e => {      // barre d'espace : pause, sauf sur un bouton (elle l'actionne)
    if (e.key !== ' ' || e.ctrlKey || e.altKey || e.target.closest('button,summary,a')) return;
    e.preventDefault(); marche(!T.marche);
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { couleurs(); rafraichir(); });
  if (document.fonts) document.fonts.ready.then(rafraichir);
  const W = document.createTreeWalker(document.querySelector('.page'), NodeFilter.SHOW_TEXT); while (W.nextNode()) { const n = W.currentNode, t = n.parentElement.closest(CODE) ? n.data : insecables(n.data); if (t !== n.data) n.data = t; }
  marche(T.marche); window.pagePrete = true;
  if (new URLSearchParams(location.search).has('test')) setTimeout(testsJoue);      // après le script : les tests de la page sont tous inscrits
}

// ---------- Tests intégrés, comme dans l'atelier : la page ouverte avec ?test joue ses tests et affiche le résultat ----------
// essai('Glissement', 'exemple de l’article : 3,3 %', () => [réussi, 'détail']) ; un test qui lève une erreur est un échec.
const TESTS = [];
const essai = (groupe, nom, f) => TESTS.push({ groupe, nom, f });
const presque = (a, b, tol) => Math.abs(a - b) <= tol;
function testsJoue() {
  const avant = T.marche; T.marche = false;      // le calcul des tests ne se mélange pas à l'animation
  const R = TESTS.map(({ groupe, nom, f }) => { let ok = false, detail = ''; try { const r = f(); [ok, detail] = Array.isArray(r) ? r : [r, '']; } catch (e) { detail = 'erreur : ' + e.message; } return { groupe, nom, ok: !!ok, detail: String(detail || '') }; });
  const bon = R.filter(r => r.ok).length, d = document.createElement('section'); d.id = 'tests'; d.className = 'carte bloc';
  d.innerHTML = `<h3>Tests intégrés : ${bon} / ${R.length}</h3><ol>${R.map(r => `<li class="${r.ok ? 'c-v' : 'c-r'}">${r.ok ? 'OK' : 'ÉCHEC'} · ${r.groupe} · ${r.nom}${r.detail ? ' : ' + r.detail : ''}</li>`).join('')}</ol>`;
  document.querySelector('.page').appendChild(d); T.marche = avant; window.testsResultat = R; rafraichir();
}

// ---------- Dessin ----------
// toile(id) : un canevas net sur tous les écrans ; .w et .h en pixels de la page, .x le contexte
function toile(id) {
  const c = $(id), K = { c, x: c.getContext('2d'), w: 0, h: 0 };
  const taille = () => {
    const r = c.getBoundingClientRect(), d = Math.min(3, window.devicePixelRatio || 1); K.w = r.width; K.h = r.height;
    const w = Math.round(r.width * d), h = Math.round(r.height * d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    K.d = d; rafraichir();
  };
  K.vide = () => { K.x.setTransform(K.d, 0, 0, K.d, 0, 0); K.x.clearRect(0, 0, K.w, K.h); return K.x; };
  new ResizeObserver(taille).observe(c); taille();
  return K;
}
function texte(x, s, px, py, o = {}) {
  x.font = `${o.it ? 'italic ' : ''}${o.g || 600} ${o.t || 13}px ${o.it ? SERIF : POLICE}`; x.textAlign = o.al || 'left'; x.textBaseline = o.ba || 'middle';
  if (o.halo) { x.lineJoin = 'round'; x.lineWidth = 4; x.strokeStyle = C.carte; x.strokeText(s, px, py); }
  x.fillStyle = o.c || C.n; x.fillText(s, px, py); return x.measureText(s).width;
}
function trait(x, P, c, l = 1.5, tirets) { x.beginPath(); P.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.strokeStyle = c; x.lineWidth = l; x.setLineDash(tirets || []); x.lineJoin = 'round'; x.stroke(); x.setLineDash([]); }
function fleche(x, x1, y1, x2, y2, c, l = 2, t = 8) {
  const L = Math.hypot(x2 - x1, y2 - y1); if (L < 1) return; t = Math.min(t, L); const ux = (x2 - x1) / L, uy = (y2 - y1) / L, bx = x2 - ux * t, by = y2 - uy * t;
  if (L > t) trait(x, [[x1, y1], [bx + ux, by + uy]], c, l);
  x.beginPath(); x.moveTo(x2, y2); x.lineTo(bx - uy * t * .5, by + ux * t * .5); x.lineTo(bx + uy * t * .5, by - ux * t * .5); x.closePath(); x.fillStyle = c; x.fill();
}
function boite(x, a, b, w, h, r, c, bord, l = 1) { x.beginPath(); x.roundRect(a, b, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); if (c) { x.fillStyle = c; x.fill(); } if (bord) { x.strokeStyle = bord; x.lineWidth = l; x.stroke(); } }
function rond(x, a, b, r, c, bord, l = 1) { x.beginPath(); x.arc(a, b, r, 0, TAU); if (c) { x.fillStyle = c; x.fill(); } if (bord) { x.strokeStyle = bord; x.lineWidth = l; x.stroke(); } }
// Bouton d'arrêt d'urgence vu de côté (coup de poing rouge, boîtier jaune) : même dessin dans les pages temps réel et bus CAN
function coupDePoing(x, a, b, s, appuye) {
  const h = appuye ? s * .1 : 0;
  boite(x, a - s * .5, b - s * .3, s, s * .3, s * .06, C.j, C.n2, 1); boite(x, a - s * .16, b - s * .42 + h, s * .32, s * .14, 0, C.acier3);
  x.beginPath(); x.moveTo(a - s * .4, b - s * .4 + h); x.quadraticCurveTo(a - s * .38, b - s * .74 + h, a, b - s * .74 + h); x.quadraticCurveTo(a + s * .38, b - s * .74 + h, a + s * .4, b - s * .4 + h); x.closePath(); x.fillStyle = C.r; x.fill();
}

// ---------- Réglages ----------
const REGLES = {};
// Un curseur : <label class="rg"><span>Nom</span><output></output><input type="range" id="…"></label> ; lis(v) → texte affiché, change(v)
function curseur(id, lis, change) {
  const i = $(id), o = i.parentElement.querySelector('output');
  const maj = () => { const v = Number(i.value), h = lis(v); o.innerHTML = h; i.setAttribute('aria-valuetext', o.textContent); i.style.setProperty('--hi', 100 * (v - i.min) / (i.max - i.min) + '%'); return v; };
  i.addEventListener('input', () => { change(maj(), true); rafraichir(); }); maj();
  REGLES[id] = v => { i.value = v; change(maj(), false); rafraichir(); };
}
const regle = (id, v) => REGLES[id](v);
// Un choix : <div class="seg" id="…" role="group"><button data-v="…">
function choix(id, change) {
  const B = [...$(id).querySelectorAll('button')], pose = (v, main) => { B.forEach(b => b.setAttribute('aria-pressed', b.dataset.v === String(v))); change(String(v), main); rafraichir(); };
  B.forEach(b => b.addEventListener('click', () => pose(b.dataset.v, true))); REGLES[id] = v => pose(v, false);
}
// Un interrupteur : bouton aria-pressed
function bascule(id, change) { const b = $(id), pose = on => { b.setAttribute('aria-pressed', on); change(on); rafraichir(); }; b.addEventListener('click', () => pose(b.getAttribute('aria-pressed') !== 'true')); REGLES[id] = pose; }
const clic = (id, f) => $(id).addEventListener('click', () => { f(); rafraichir(); });
// Onglets : <div class="onglets" role="tablist"><button role="tab" aria-controls="…">, flèches du clavier comprises
function onglets(id, change) {
  const B = [...$(id).querySelectorAll('[role=tab]')];
  const ouvre = (b, foc) => { B.forEach(o => { const on = o === b; o.setAttribute('aria-selected', on); o.tabIndex = on ? 0 : -1; $(o.getAttribute('aria-controls')).hidden = !on; }); if (foc) b.focus(); change(b.dataset.v); rafraichir(); };
  B.forEach((b, i) => { b.addEventListener('click', () => ouvre(b)); b.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); ouvre(B[(i + d + B.length) % B.length], true); } }); });
  REGLES[id] = v => ouvre(B.find(b => b.dataset.v === v));
}
// Hasard reproductible (les mêmes tirages à chaque ouverture) : mulberry32
function hasard(g) { return () => { g |= 0; g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
