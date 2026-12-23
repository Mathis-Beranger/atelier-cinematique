// =====================================================================
// 13 bis. Menu de choix du robot (en haut à droite) : vignette, nom, nombre de moteurs, une phrase
// =====================================================================
// La liste #robotsel reste dans la page, invisible, et garde la valeur : selectRobot, la recherche et l'inspecteur s'en servent sans changement.
(() => {
  const TXT = {
    r2: ['2 moteurs', 'Le plus simple, parfait pour commencer.'],
    r3: ['3 moteurs', 'Un moteur de plus : une infinité de postures pour un même point.'],
    scara: ['4 moteurs', 'Prend et pose des pièces à plat, très vite.'],
    r6: ['6 moteurs', 'Place l’outil et l’oriente dans tous les sens.'],
    delta: ['3 moteurs', 'Suspendu, trois bras qui bougent ensemble.'],
  };
  const IMG = RM_VIGNETTES, sel = $('robotsel');
  const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h) e.innerHTML = h; return e; };
  const trait = d => `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;

  const box = el('div', 'rm'), btn = el('button', 'rm-btn'), pop = el('div', 'rm-pop'), titre = el('p', '', 'Choisis un robot'), liste = el('div');
  btn.type = 'button'; btn.id = 'robotbtn';
  btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'robotliste');
  btn.innerHTML = '<img alt=""><span></span>' + trait('M5 8l5 5 5-5');
  titre.id = 'robottitre'; liste.id = 'robotliste';
  liste.setAttribute('role', 'listbox'); liste.setAttribute('aria-labelledby', 'robottitre');
  pop.hidden = true;

  const opts = [...sel.options].map(o => {
    const [n, d] = TXT[o.value] || ['', ''], r = el('div', 'rm-opt');
    r.dataset.id = o.value; r.tabIndex = -1; r.setAttribute('role', 'option');
    r.innerHTML = `<img alt="" src="${IMG[o.value] || ''}"><div><b>${o.textContent} <i>${n}</i></b><span>${d}</span></div>` + trait('M4 10.5l4 4 8-9');
    liste.append(r); return r;
  });
  pop.append(titre, liste); box.append(btn, pop);
  sel.before(box); sel.classList.add('rm-src'); sel.tabIndex = -1; sel.setAttribute('aria-hidden', 'true');

  const sync = () => {
    const o = sel.selectedOptions[0]; if (!o) return;
    btn.children[0].src = IMG[o.value] || ''; btn.children[1].textContent = o.textContent;
    btn.setAttribute('aria-label', 'Robot : ' + o.textContent + '. Changer de robot');
    opts.forEach(r => r.setAttribute('aria-selected', r.dataset.id === o.value));
  };
  // L'atelier écrit parfois sel.value directement (recherche, onglet Intérieur) : le bouton doit suivre.
  const p = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  Object.defineProperty(sel, 'value', { configurable: true, get() { return p.get.call(this); }, set(v) { p.set.call(this, v); sync(); } });
  sel.addEventListener('change', sync);

  let ici = 0;                                               // ligne visée, au clavier ou à la souris
  const viser = (i, defile) => { ici = i; opts[i].focus({ preventScroll: !defile }); };
  const ouvrir = () => { pop.hidden = false; btn.setAttribute('aria-expanded', 'true'); viser(Math.max(0, sel.selectedIndex), true); };
  const fermer = rendre => { if (pop.hidden) return; pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); if (rendre) btn.focus({ preventScroll: true }); };
  const choisir = r => {
    const id = r.dataset.id; fermer(true);
    if (id !== sel.value) { sel.value = id; sel.dispatchEvent(new Event('change', { bubbles: true })); }
  };
  btn.addEventListener('click', () => pop.hidden ? ouvrir() : fermer(true));
  btn.addEventListener('keydown', e => { if (/^Arrow(Down|Up)$/.test(e.key)) { e.preventDefault(); e.stopPropagation(); ouvrir(); } });
  liste.addEventListener('click', e => { const r = e.target.closest('.rm-opt'); if (r) choisir(r); });
  liste.addEventListener('pointermove', e => { const r = e.target.closest('.rm-opt'); if (r && opts[ici] !== r) viser(opts.indexOf(r)); });
  // Sur window, en capture : passe avant l'inspecteur et les raccourcis de l'atelier, qui se fermeraient ou partiraient pendant le choix.
  window.addEventListener('keydown', e => {
    if (pop.hidden) return;
    const n = opts.length, va = { ArrowDown: (ici + 1) % n, ArrowUp: (ici + n - 1) % n, Home: 0, End: n - 1 }[e.key];
    if (e.key === 'Tab' || e.ctrlKey || e.metaKey) { fermer(); return; }
    e.stopImmediatePropagation();
    if (va !== undefined) { e.preventDefault(); viser(va, true); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choisir(opts[ici]); }
    else if (e.key === 'Escape') { e.preventDefault(); fermer(true); }
  }, true);
  document.addEventListener('pointerdown', e => { if (!box.contains(e.target)) fermer(); }, true);
  sync();
})();

TESTS_ECRAN.push(add => {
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
