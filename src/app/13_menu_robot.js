// =====================================================================
// 13 bis. Menus de choix illustrés : le robot (en haut à droite) et le labo de physique (src/inspecteur/phys.js)
// =====================================================================
// menuChoix(sel, o) habille une liste <select> : la liste reste dans la page, invisible, et garde la valeur ; tout ce qui la lit, l'écrit ou écoute
// son « change » continue sans rien savoir du menu. o = { id : préfixe des identifiants, titre, lib : ce qu'on choisit (« Robot »), cls : classe du panneau,
// fiche(valeur) → { img, note, txt }, groupes : [[titre, [valeurs]]…] (facultatif) }. Rend { ouvert(), sync() }.
// Clavier : un seul écouteur, sur window, en capture, posé au chargement. Il passe ainsi avant l'inspecteur et les raccourcis de l'atelier (qui se
// fermeraient pendant le choix), même pour un menu créé plus tard ; MENU_OUVERT est la fonction du menu ouvert, ou null.
let MENU_OUVERT = null;
window.addEventListener('keydown', e => {
  if (MENU_OUVERT) MENU_OUVERT(e);
  else if (/^Arrow(Down|Up)$/.test(e.key) && e.target.classList && e.target.classList.contains('rm-btn')) { e.preventDefault(); e.stopImmediatePropagation(); e.target.click(); }      // flèche sur le bouton : le menu s'ouvre
}, true);
const rmTrait = d => `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
// Une carte du menu : F = { img, note, txt }. Sert aussi à la liste des labos d'Intérieur (inspLabos, insp.js)
const rmCarte = (nom, F) => `<img alt="" src="${F.img || ''}"><div><b>${nom}${F.note ? ' <i>' + F.note + '</i>' : ''}</b><span>${F.txt || ''}</span></div>` + rmTrait('M4 10.5l4 4 8-9');
// Clavier : la carte où mène la touche depuis la carte ici, ou −1. Flèches haut et bas : la carte la plus proche sur la rangée d'à côté (une ou plusieurs
// colonnes) ; au bout, on repart de l'autre côté
function rmVoisine(cartes, ici, touche) {
  const n = cartes.length, rangee = s => {
    const a = cartes[ici].getBoundingClientRect(); let k = -1, m = 1e9;
    cartes.forEach((r, i) => { const b = r.getBoundingClientRect(), d = (b.top - a.top) * s; if (d > 4 && d * 3 + Math.abs(b.left - a.left) < m) { m = d * 3 + Math.abs(b.left - a.left); k = i; } });
    return k >= 0 ? k : s > 0 ? 0 : n - 1;
  }, va = { ArrowDown: () => rangee(1), ArrowUp: () => rangee(-1), ArrowRight: () => (ici + 1) % n, ArrowLeft: () => (ici + n - 1) % n, Home: () => 0, End: () => n - 1 }[touche];
  return va ? va() : -1;
}
function menuChoix(sel, o) {
  const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h) e.innerHTML = h; return e; };
  const box = el('div', 'rm'), btn = el('button', 'rm-btn'), pop = el('div', 'rm-pop' + (o.cls ? ' ' + o.cls : '')), titre = el('p', '', o.titre), liste = el('div', 'rm-liste');
  btn.type = 'button'; btn.id = o.id + 'btn';
  btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', o.id + 'liste');
  btn.innerHTML = '<img alt=""><span></span>' + rmTrait('M5 8l5 5 5-5');
  titre.id = o.id + 'titre'; liste.id = o.id + 'liste';
  liste.setAttribute('role', 'listbox'); liste.setAttribute('aria-labelledby', titre.id);
  pop.hidden = true;

  const nom = v => [...sel.options].find(x => x.value === v).textContent;
  const opts = (o.groupes || [['', [...sel.options].map(x => x.value)]]).flatMap(([g, vals]) => {
    const G = g ? el('div', 'rm-groupe') : liste; if (g) { G.setAttribute('role', 'group'); G.setAttribute('aria-label', g); G.append(el('h3', '', g)); liste.append(G); }
    return vals.map(v => {
      const r = el('div', 'rm-opt', rmCarte(nom(v), o.fiche(v)));
      r.dataset.id = v; r.tabIndex = -1; r.setAttribute('role', 'option');
      G.append(r); return r;
    });
  });
  pop.append(titre, liste); box.append(btn, pop);
  sel.before(box); sel.classList.add('rm-src'); sel.tabIndex = -1; sel.setAttribute('aria-hidden', 'true');

  const sync = () => {
    const c = sel.selectedOptions[0]; if (!c) return;
    btn.children[0].src = o.fiche(c.value).img || ''; btn.children[1].textContent = c.textContent;
    btn.setAttribute('aria-label', o.lib + ' : ' + c.textContent + '. Changer de ' + o.lib.toLowerCase());
    opts.forEach(r => r.setAttribute('aria-selected', r.dataset.id === c.value));
  };
  // Le code écrit parfois sel.value directement (recherche, onglet Intérieur) : le bouton doit suivre.
  const p = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  Object.defineProperty(sel, 'value', { configurable: true, get() { return p.get.call(this); }, set(v) { p.set.call(this, v); sync(); } });
  sel.addEventListener('change', sync);

  let ici = 0;                                               // case visée, au clavier ou à la souris
  const viser = (i, defile) => { ici = i; opts[i].focus({ preventScroll: !defile }); };
  const ouvrir = () => { pop.hidden = false; MENU_OUVERT = touche; btn.setAttribute('aria-expanded', 'true'); viser(Math.max(0, opts.findIndex(r => r.dataset.id === sel.value)), true); };
  const fermer = rendre => { if (pop.hidden) return; pop.hidden = true; if (MENU_OUVERT === touche) MENU_OUVERT = null; btn.setAttribute('aria-expanded', 'false'); if (rendre) btn.focus({ preventScroll: true }); };
  const choisir = r => {
    const v = r.dataset.id; fermer(true);
    if (v !== sel.value) { sel.value = v; sel.dispatchEvent(new Event('change', { bubbles: true })); }
  };
  btn.addEventListener('click', () => pop.hidden ? ouvrir() : fermer(true));
  liste.addEventListener('click', e => { const r = e.target.closest('.rm-opt'); if (r) choisir(r); });
  liste.addEventListener('pointermove', e => { const r = e.target.closest('.rm-opt'); if (r && opts[ici] !== r) viser(opts.indexOf(r)); });
  function touche(e) {
    if (!btn.isConnected || !btn.offsetParent) { fermer(); return; }      // labo fermé avec son menu ouvert
    if (e.key === 'Tab' || e.ctrlKey || e.metaKey) { fermer(); return; }
    e.stopImmediatePropagation();
    const va = rmVoisine(opts, ici, e.key);
    if (va >= 0) { e.preventDefault(); viser(va, true); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choisir(opts[ici]); }
    else if (e.key === 'Escape') { e.preventDefault(); fermer(true); }
  }
  document.addEventListener('pointerdown', e => { if (!box.contains(e.target)) fermer(); }, true);
  sync();
  return { sync, ouvert: () => !pop.hidden };
}
{
  const TXT = {
    r2: ['2 moteurs', 'Le plus simple, parfait pour commencer.'],
    r3: ['3 moteurs', 'Un moteur de plus : une infinité de postures pour un même point.'],
    scara: ['4 moteurs', 'Prend et pose des pièces à plat, très vite.'],
    r6: ['6 moteurs', 'Place l’outil et l’oriente dans tous les sens.'],
    delta: ['3 moteurs', 'Suspendu, trois bras qui bougent ensemble.'],
  };
  menuChoix($('robotsel'), { id: 'robot', titre: 'Choisis un robot', lib: 'Robot', fiche: v => ({ img: RM_VIGNETTES[v], note: (TXT[v] || [])[0], txt: (TXT[v] || [])[1] }) });
}

TESTS_ECRAN.push(add => {
  // Menu des labos : tous les labos, une vignette et une question chacun ; clic, flèches, Échap (le menu se ferme, pas le labo)
  if (T.ok) {
    const on = INSP.on, L0 = PHYS.on ? PHYS.lab.id : null, S0 = {}, v = $('voile'), charge = v && !v.classList.contains('fin'); Object.keys(PHYS_LABS).forEach(k => { S0[k] = PHYS_LABS[k].S; });
    try {
      if (!on) inspOpen(cur); if (charge) v.classList.add('fin');
      physOpen('servo', inspPhysCtx(null)); const b = $('labobtn'), m = document.querySelector('.rm-lab'), c = [...m.querySelectorAll('.rm-opt')], cles = Object.keys(PHYS_LABS), va = k => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
      add('Menu des labos : tous les labos, chacun avec sa vignette et sa question', c.length === cles.length && cles.every(k => c.some(r => r.dataset.id === k && PHYS_VIGNETTES[k] && r.querySelector('span').textContent === PHYS_LABS[k].t)), c.length + ' labos sur ' + cles.length);
      b.click(); const ouvert = !m.hidden, coupe = c.filter(r => [...r.querySelectorAll('b, span')].some(e => e.scrollWidth > e.clientWidth + 1)).map(r => r.dataset.id); c.find(r => r.dataset.id === 'couple').click(); const clic = PHYS.lab.id === 'couple' && m.hidden && b.textContent === PHYS_LABS.couple.nav;
      b.focus(); va('ArrowDown'); const parFleche = !m.hidden; va('ArrowDown'); const vise = document.activeElement.dataset.id; va('Escape'); const echap = m.hidden && PHYS.on && PHYS.lab.id === 'couple';
      add('Menu des labos : clic, flèches et Échap, sans fermer le labo ; aucun texte coupé', ouvert && clic && parFleche && !!vise && vise !== 'couple' && echap && !coupe.length, [ouvert, clic, parFleche, vise, echap].join(', ') + (coupe.length ? ' ; coupés : ' + coupe.join(', ') : ''));
    } finally { Object.keys(S0).forEach(k => { PHYS_LABS[k].S = S0[k]; }); if (L0 && on) physOpen(L0, inspPhysCtx(null)); else physClose(); if (!on) inspClose(); if (charge) v.classList.remove('fin'); }
  }
  const r0 = cur.id, sel = $('robotsel'), btn = $('robotbtn'), pop = btn.parentNode.querySelector('.rm-pop'), rate = [];
  const opts = [...pop.querySelectorAll('.rm-opt')], touche = k => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  ecranSet('piloter');
  add('Menu des robots : cinq robots, chacun avec sa vignette et sa phrase', opts.length === ROBOTS.length && opts.every(o => RM_VIGNETTES[o.dataset.id] && o.querySelector('span').textContent && o.querySelector('i').textContent), opts.map(o => o.dataset.id).join(', '));
  add('Menu des robots : le nombre de moteurs annoncé est le bon', ROBOTS.every(R => parseInt(pop.querySelector(`[data-id="${R.id}"] i`).textContent, 10) === R.joints.length), ROBOTS.map(R => R.id + ' ' + R.joints.length).join(', '));
  ROBOTS.forEach(R => { btn.click(); const vu = !pop.hidden; pop.querySelector(`[data-id="${R.id}"]`).click(); if (!vu || !pop.hidden || cur.id !== R.id || sel.value !== R.id || btn.textContent !== sel.selectedOptions[0].textContent) rate.push(R.id); });
  add('Menu des robots : un clic change le robot et referme le menu', !rate.length, rate.length ? 'raté : ' + rate.join(', ') : 'cinq robots');
  const v = $('voile'), charge = v && !v.classList.contains('fin'); if (charge) v.classList.add('fin');     // ?test joue sous l'écran de chargement, qui retient le clavier
  selectRobot(ROBOTS[0].id); btn.click(); touche('ArrowDown'); touche('Enter'); const bas = cur.id;
  btn.click(); touche('ArrowDown'); touche('Escape'); if (charge) v.classList.remove('fin');
  add('Menu des robots : flèches, Entrée et Échap', bas === sel.options[1].value && pop.hidden && cur.id === bas, 'robot ' + cur.id);
  selectRobot(r0);
  add('Menu des robots : le bouton suit un robot choisi ailleurs', btn.textContent === sel.selectedOptions[0].textContent && opts.filter(o => o.getAttribute('aria-selected') === 'true').map(o => o.dataset.id).join() === r0, btn.textContent);
  btn.blur();
});
