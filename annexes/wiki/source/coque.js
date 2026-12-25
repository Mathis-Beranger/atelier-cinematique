'use strict';
// Outils communs aux cinq pages du glossaire : temps, toiles, dessin, nombres, adresses des étapes.
var Coque = (() => {
  const TAU = 2 * Math.PI, RAD = Math.PI / 180, borne = (x, a, b) => Math.min(b, Math.max(a, x));
  const POLICE = "Chiffres,'Atkinson Hyperlegible Next',Inter,system-ui,'Segoe UI',sans-serif", SERIF = "'STIX Two Text','Times New Roman',Times,serif";
  // Nombre à la française : virgule, vrai signe moins, espace fine à partir de 10 000
  function fr(x, d = 0) {
    const s = Math.abs(x).toFixed(d), [e, f] = s.split('.');
    return (x < 0 && Number(s) ? '−' : '') + (e.length > 4 ? e.replace(/\B(?=(\d{3})+$)/g, '\u202f') : e) + (f ? ',' + f : '');
  }
  function hasard(g) { return () => { g |= 0; g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  // Couleurs de la feuille de style, jour ou nuit : à relire quand le thème change
  function couleurs(app) {
    const s = getComputedStyle(app), C = {};
    for (const k of ['b', 'bt', 'o', 'ot', 'v', 'vt', 'r', 'rt', 'j', 'jt', 'n', 'n2', 'fond1', 'fond2', 'verre', 'bord', 'rang', 'rang2', 'l', 'actif', 'suractif', 'grille']) C[k] = s.getPropertyValue('--' + k).trim();
    C.jour = app.classList.contains('jour'); return C;
  }
  // Une toile nette sur tous les écrans : .x le contexte, .w et .h en pixels de la page
  function toile(c, change) {
    const K = { c, x: c.getContext('2d'), w: 0, h: 0, d: 1 };
    const taille = () => {
      const w = c.clientWidth, h = c.clientHeight, d = Math.min(2.5, window.devicePixelRatio || 1), W = Math.round(w * d), H = Math.round(h * d);
      K.w = w; K.h = h; K.d = d; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } if (change) change();
    };
    K.vide = () => { K.x.setTransform(K.d, 0, 0, K.d, 0, 0); K.x.clearRect(0, 0, K.w, K.h); return K.x; };
    K.ro = new ResizeObserver(taille); K.ro.observe(c); K.fin = () => K.ro.disconnect(); taille(); return K;
  }
  // Le rectangle libre entre les panneaux, dans le repère de la scène
  function zone(app) { const z = app.querySelector('.centre').getBoundingClientRect(), a = app.getBoundingClientRect(), k = a.width / app.offsetWidth || 1; return { x: (z.left - a.left) / k, y: (z.top - a.top) / k, w: z.width / k, h: z.height / k }; }
  // Le temps : pas(dt) avance le calcul (secondes de l'écran), dessine() refait l'image. En pause, l'image ne se refait que sur demande.
  class Temps {
    constructor(pas, dessine) { this.pas = pas; this.dessine = dessine; this.mq = matchMedia('(prefers-reduced-motion: reduce)'); this.marche = !this.mq.matches; this.id = 0; this.avant = performance.now(); this.vitesse = 1; this.im = t => this.image(t); this.chg = () => { if (this.mq.matches) this.met(false); }; this.mq.addEventListener('change', this.chg); }
    image(t) { this.id = 0; const dt = borne((t - this.avant) / 1000, 0, .05); this.avant = t; if (this.marche) this.pas(dt * this.vitesse); this.dessine(); if (this.marche) this.encore(); }
    encore() { if (!this.id) this.id = requestAnimationFrame(this.im); }      // à appeler après chaque réglage
    met(on) { this.marche = on; this.avant = performance.now(); this.encore(); }
    fin() { cancelAnimationFrame(this.id); this.id = -1; this.mq.removeEventListener('change', this.chg); }
  }
  // ---- dessin ----
  function texte(x, s, px, py, o = {}) {      // o : t taille, g graisse, c couleur, al alignement, ba ligne de base, it italique, halo couleur du contour
    x.font = `${o.it ? 'italic ' : ''}${o.g || 600} ${o.t || 15}px ${o.it ? SERIF : POLICE}`; x.textAlign = o.al || 'left'; x.textBaseline = o.ba || 'middle';
    if (o.halo) { x.lineJoin = 'round'; x.lineWidth = o.hl || 4; x.strokeStyle = o.halo; x.strokeText(s, px, py); }
    x.fillStyle = o.c || '#fff'; x.fillText(s, px, py); return x.measureText(s).width;
  }
  function trait(x, P, c, l = 1.5, tirets) { x.beginPath(); P.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.strokeStyle = c; x.lineWidth = l; x.setLineDash(tirets || []); x.lineJoin = x.lineCap = 'round'; x.stroke(); x.setLineDash([]); }
  function fleche(x, x1, y1, x2, y2, c, l = 2, t = 9) {
    const L = Math.hypot(x2 - x1, y2 - y1); if (L < 1) return; t = Math.min(t, L); const ux = (x2 - x1) / L, uy = (y2 - y1) / L, bx = x2 - ux * t, by = y2 - uy * t;
    if (L > t) { x.beginPath(); x.moveTo(x1, y1); x.lineTo(bx + ux, by + uy); x.strokeStyle = c; x.lineWidth = l; x.lineCap = 'butt'; x.stroke(); }
    x.beginPath(); x.moveTo(x2, y2); x.lineTo(bx - uy * t * .52, by + ux * t * .52); x.lineTo(bx + uy * t * .52, by - ux * t * .52); x.closePath(); x.fillStyle = c; x.fill();
  }
  function boite(x, a, b, w, h, r, c, bord, l = 1) { x.beginPath(); x.roundRect(a, b, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); if (c) { x.fillStyle = c; x.fill(); } if (bord) { x.strokeStyle = bord; x.lineWidth = l; x.stroke(); } }
  function rond(x, a, b, r, c, bord, l = 1) { x.beginPath(); x.arc(a, b, Math.max(0, r), 0, TAU); if (c) { x.fillStyle = c; x.fill(); } if (bord) { x.strokeStyle = bord; x.lineWidth = l; x.stroke(); } }
  // Étiquette sur la scène, dessinée dans la toile : même allure que .etq
  function etiquette(x, s, px, py, o = {}) {
    const t = o.t || 15, m = t * .62; x.font = `${o.g || 650} ${t}px ${POLICE}`; const w = x.measureText(s).width + 2 * m, h = t * 1.8, a = o.al === 'left' ? px : o.al === 'right' ? px - w : px - w / 2;
    boite(x, a, py - h / 2, w, h, t * .6, o.f || (o.jour ? '#FFFFFF' : 'rgba(15,18,22,.92)'), o.jour ? 'rgba(18,28,44,.16)' : 'rgba(255,255,255,.16)', 1); texte(x, s, a + m, py + t * .04, { t, g: o.g || 650, c: o.c || (o.jour ? '#12161C' : '#F4F6F9') }); return { x: a, y: py - h / 2, w, h };
  }
  function image(url, pret) { const i = new Image(); i.onload = () => { i.ok = true; if (pret) pret(); }; i.src = url; return i; }
  // Téléphone : la rangée d'onglets défile pour montrer celui qu'on vient d'ouvrir
  document.addEventListener('click', e => { const o = e.target.closest && e.target.closest('.onglet'), n = o && o.parentElement; if (n && n.scrollWidth > n.clientWidth + 2) n.scrollTo({ left: o.offsetLeft - (n.clientWidth - o.offsetWidth) / 2, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); });
  // L'adresse ouvre une étape : page.html#nom, dans l'ordre des onglets. Comme un clic sur l'onglet, une fois la page affichée ; un nom inconnu ne change rien.
  function etapes(noms) {
    const onglets = () => document.querySelectorAll('#dc-root .onglets [role=tab]'), ouvre = () => { const o = onglets()[noms.indexOf(decodeURIComponent(location.hash.slice(1)))]; if (o) o.click(); };
    const attend = () => { if (onglets().length < noms.length) return void requestAnimationFrame(attend); setTimeout(() => { ouvre(); window.addEventListener('hashchange', ouvre); requestAnimationFrame(() => requestAnimationFrame(() => { window.pagePrete = true; })); }); };      // un tour plus tard : la page a fini de se poser sur sa première étape
    attend();
  }
  // Téléphone : un doigt posé sur un curseur pour faire défiler la page ne doit pas le régler ; le navigateur annule le geste, on remet la valeur d'avant
  { let g = null; const pose = (e, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, v); for (const n of ['input', 'change']) e.dispatchEvent(new Event(n, { bubbles: true })); };
    document.addEventListener('pointerdown', e => { g = e.pointerType === 'touch' && e.target.type === 'range' ? [e.target, e.target.value] : null; }, true);
    document.addEventListener('pointercancel', e => { if (g && e.target === g[0] && g[0].value !== g[1]) pose(...g); g = null; }, true); }
  return { etapes, TAU, RAD, borne, fr, hasard, rem, couleurs, toile, zone, Temps, texte, trait, fleche, boite, rond, etiquette, image };
})();
