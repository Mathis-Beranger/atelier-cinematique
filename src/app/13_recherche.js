// =====================================================================
// 6 septies. Recherche (Ctrl + K, ou /) : une seule entrée vers les robots, les leçons, les 15 postes, les 19 labos, les essais du robot affiché,
// les notions de « À retenir » et les commandes des menus
// =====================================================================
// La liste est refaite à chaque ouverture (robot affiché, bascules en cours). Une commande rejoue le clic du bouton qui existe déjà :
// la recherche ne connaît aucun état de plus que l'écran.
const FIND = { cat: 'tout', i: 0, items: [], vis: [] };
const FIND_CATS = [['tout', 'Tout'], ['robot', 'Robots'], ['lecon', 'Leçons'], ['atelier', 'Postes'], ['labo', 'Labos'], ['essai', 'Essais'], ['notion', 'Notions'], ['action', 'Commandes']];
const FIND_H = { robot: 'Robots', lecon: 'Leçons', atelier: 'Postes industriels', labo: 'Labos de physique', essai: 'Essais en un clic', notion: 'Notions à retenir', action: 'Commandes' };
const FIND_IC = {
  robot: '<path d="M3 13.5h6M6 13.5V9.2l4.2-4 2.6 2.3"/><circle cx="6" cy="9" r="1.3"/><circle cx="10.3" cy="5.1" r="1.3"/>',
  lecon: '<path d="M8 4.1C6.6 3 4.6 2.7 2.4 3v9.3c2.2-.3 4.2 0 5.6 1.1 1.4-1.1 3.4-1.4 5.6-1.1V3C11.4 2.7 9.4 3 8 4.1zM8 4.1v9.3"/>',
  atelier: '<path d="M8 2.2l5.3 2.9v5.8L8 13.8l-5.3-2.9V5.1z"/><path d="M2.9 5.2L8 8l5.1-2.8M8 8v5.6"/>',
  labo: '<path d="M6.3 2.5h3.4M6.9 2.5v3.9L3.4 12a1.1 1.1 0 0 0 1 1.6h7.2a1.1 1.1 0 0 0 1-1.6L9.1 6.4V2.5"/><path d="M5.2 10.2h5.6"/>',
  essai: '<path d="M5 3.2v9.6l7.6-4.8z"/>',
  notion: '<path d="M4 2.5h8v11L8 11l-4 2.5z"/>',
  action: '<path d="M2.5 5h4M10 5h3.5M2.5 11h6.5M12.5 11h1"/><circle cx="8.2" cy="5" r="1.6"/><circle cx="10.8" cy="11" r="1.6"/>',
};
// Commandes : [nom, bouton existant, mots voisins]. Le sous-titre vient de l'infobulle du bouton, l'état de son aria-pressed.
const FIND_ACT = [
  ['Piloter', '#ecrans [data-ecran="piloter"]', 'écran moteurs outil placer'],
  ['Leçons', '#ecrans [data-ecran="lecons"]', 'écran essais comprendre'],
  ['Courbes', '#ecrans [data-ecran="courbes"]', 'écran MoveJ MoveL trajectoire comparer'],
  ['Robot seul', '#seulbtn', 'cacher panneaux plein écran'],
  ['Intérieur', '#inspbtn', 'écran ouvrir le robot inspecteur éclaté pelure coupe pièces fiches moteur réducteur labos'],
  ['Liste des postes', '#ecrans [data-ecran="programme"]', 'écran ateliers industriels programme'],
  ['Espace de travail', '#wsbtn', 'portée atteignable zone'],
  ['Ellipse de vitesse', '#ellbtn', 'jacobienne manipulabilité'],
  ['Schéma', '#skbtn', 'squelette axes cotes'],
  ['Écorché', '#ecbtn', 'intérieur carters transparents organes'],
  ['Vue de l’opérateur', '#opbtn', 'pupitre barrière caméra'],
  ['Vue de face', '#dock [data-view="face"]', 'caméra'],
  ['Vue de côté', '#dock [data-view="cote"]', 'caméra'],
  ['Vue de dessus', '#dock [data-view="dessus"]', 'caméra'],
  ['Vue en perspective', '#dock [data-view="iso"]', 'caméra iso'],
  ['Recentrer la vue', '#recenter', 'caméra'],
  ['Pupitre complet', '#settings [data-act="panel"]', 'calcul courbes loi de vitesse dimensions analyser'],
  ['Télécommande avancée', '#settings [data-act="pad"]', 'pavé jog manette repères poignées'],
  ['À retenir', '#keepbtn', 'définitions glossaire notions'],
  ['Revoir le guide', '#settings [data-act="guide"]', 'aide visite étapes'],
  ['Mon compte rendu', '#crbtn', 'imprimer pdf rendre professeur relevé résultats bilan nom élève tp'],
  ['Nouvel élève', '#neufbtn', 'effacer tout remettre à zéro progression pc partagé classe suivant recommencer'],
  ['Réinitialiser le robot', '#settings [data-act="reset"]', 'départ remettre à zéro'],
  ['Effacer la trace', '#trclear', 'encre gestes'],
  ['Mode sombre', '#themebtn', 'thème clair nuit'],
  ['Projection', '#projbtn', 'vidéoprojecteur tableau grand'],
];
// Sans accent, en minuscules, caractère par caractère : la chaîne garde sa longueur, les positions servent au surlignage
const findNorm = s => [...String(s)].map(c => c.normalize('NFD')[0].toLowerCase()).join('');
const findTxt = h => String(h || '').replace(/<[^>]+>/g, '');
// Mots voisins d'un sigle : ce qu'un élève tape quand il ne connaît pas « MGD » ou « det J »
const FIND_VOIS = [[/\bMGD\b/, 'modèle géométrique direct cinématique directe'], [/\bMGI\b/, 'modèle géométrique inverse cinématique inverse'], [/\bdet J\b/, 'déterminant']];
const findVois = t => FIND_VOIS.filter(([r]) => r.test(t)).map(v => v[1]).join(' ');
function findItems() {
  const L = [], opt = r => document.querySelector(`#robotsel [value="${r.id}"]`), nom = r => opt(r).textContent;
  // nt : le nom ; nv : ses mots voisins (mots : ceux qu'on lui donne en plus) ; nk : sous-titre, étiquette et mots clés
  const add = (c, t, s, tag, k, go, mots) => { t = findTxt(t); s = findTxt(s); L.push({ c, t, s, tag, go, nt: findNorm(t), nv: findNorm(findVois(t) + ' ' + (mots || '')), nk: findNorm(s + ' ' + findTxt(tag) + ' ' + (k || '') + ' ' + findVois(s)) }); };
  ROBOTS.forEach(r => add('robot', nom(r), opt(r).title, r === cur ? 'affiché' : '', r.name + ' robot', () => selectRobot(r.id)));
  [cur, ...ROBOTS.filter(r => r !== cur)].forEach(r => MISSIONS[r.id].forEach((m, i) => add('lecon', m.t, m.k, `${nom(r)} · leçon ${i + 1}`, 'cours exercice', () => leconOuvre(r, i))));      // leconOuvre (13_liens.js) : la leçon déjà ouverte garde ses réponses, les leçons réussies ne changent pas
  ESSAIS[cur.id].forEach((E, i) => add('essai', E.n, E.s, nom(cur), 'essai ' + (E.k || ''), () => essaiGo(i)));
  [cur, ...ROBOTS.filter(r => r !== cur)].forEach(r => WORKS[r.id].forEach((d, i) => add('atelier', d.title, d.sector, nom(r), (d.short || '') + ' atelier poste', () => { if (cur !== r) selectRobot(r.id); wkOpen(r, i); sideShow(true); })));
  Object.keys(PHYS_LABS).forEach(id => { const P = PHYS_LABS[id]; add('labo', P.nav || P.t, P.s || P.t, '', (P.t || '') + ' labo physique', () => { const go = () => physOpen(id, inspPhysCtx(null)); if (INSP.on) go(); else inspOpen(cur, go); }); });
  qsa('#keep article').forEach(a => {
    const h = a.querySelector('h4'), tg = h.querySelector('.tag');
    add('notion', h.firstChild.textContent.trim(), a.querySelector('p').textContent, tg ? tg.innerHTML : '', 'définition', () => { $('keep').showModal(); a.scrollIntoView({ block: 'center' }); a.classList.add('hit'); setTimeout(() => a.classList.remove('hit'), 2600); }, a.dataset.mots);
  });
  FIND_ACT.forEach(([t, sel, k]) => { const b = document.querySelector(sel); if (b) add('action', t, b.title || '', b.getAttribute('aria-pressed') === 'true' ? 'activé' : '', k, () => b.click()); });
  return L;
}
// Tous les mots doivent être trouvés ; un mot au début du nom pèse plus qu'au milieu, puis viennent les mots voisins du nom, puis le sous-titre
function findScore(it, toks) {
  let sc = 0;
  for (const k of toks) { const a = it.nt.indexOf(k); if (a === 0) sc += 6; else if (a > 0) sc += it.nt[a - 1] === ' ' ? 4 : 3; else if (it.nv.includes(k)) sc += /^mg[di]\b/.test(it.nt) ? 5 : 3; else if (it.nk.includes(k)) sc += 1; else return 0; }
  return sc;
}
function findMark(it, toks) {
  const on = new Array(it.t.length).fill(false), cs = [...it.t];
  if (cs.length !== it.nt.length) return it.t;
  toks.forEach(k => { const a = it.nt.indexOf(k); if (a >= 0) for (let j = a; j < a + k.length; j++) on[j] = true; });
  let h = '', o = false; cs.forEach((c, j) => { if (on[j] !== o) { h += on[j] ? '<mark>' : '</mark>'; o = on[j]; } h += c; }); return h + (o ? '</mark>' : '');
}
// Résultats par groupe. Sans texte, « Tout » montre un aperçu de chaque groupe ; avec un texte, le groupe du meilleur résultat passe devant.
function findQuery(q, cat) {
  const toks = findNorm(q).split(/\s+/).filter(Boolean), by = {};
  FIND.items.forEach((it, n) => { const sc = toks.length ? findScore(it, toks) : 1; if (sc) (by[it.c] = by[it.c] || []).push({ it, sc, n }); });
  let cats = FIND_CATS.slice(1).map(c => c[0]).filter(c => by[c]);
  if (toks.length) { cats.forEach(c => by[c].sort((a, b) => b.sc - a.sc || a.n - b.n)); cats.sort((a, b) => by[b][0].sc - by[a][0].sc); }
  const count = { tout: 0 }; cats.forEach(c => { count[c] = by[c].length; count.tout += by[c].length; });
  const cap = c => cat !== 'tout' ? 1e9 : toks.length ? 5 : ({ robot: 5, lecon: 3, essai: 7, atelier: 3, labo: 3, notion: 3, action: 4 })[c];
  const groups = cats.filter(c => cat === 'tout' || c === cat).map(c => ({ c, total: by[c].length, rows: by[c].slice(0, cap(c)).map(x => x.it) }));
  return { toks, count, groups };
}
function findRender() {
  const q = $('fd-q').value, r = findQuery(q, FIND.cat), list = $('fd-list');
  if (FIND.cat !== 'tout' && !r.count[FIND.cat] && r.count.tout) { FIND.cat = 'tout'; return findRender(); }
  $('fd-tabs').innerHTML = FIND_CATS.map(([c, l]) => `<button type="button" role="tab" data-cat="${c}" aria-selected="${FIND.cat === c}"${r.count[c] ? '' : ' disabled'} tabindex="-1">${l}<i>${r.count[c] || 0}</i></button>`).join('');
  FIND.vis = [];
  let h = '';
  r.groups.forEach(g => {
    h += `<div class="fd-g" role="presentation"><span>${FIND_H[g.c]}${g.c === 'essai' ? ' · ' + g.rows[0].tag : ''}</span>${g.rows.length < g.total ? `<button type="button" data-cat="${g.c}" tabindex="-1">tout voir · ${g.total}</button>` : ''}</div>`;
    g.rows.forEach(it => {
      const k = FIND.vis.push(it) - 1, tag = it.c === 'essai' ? '' : it.tag;
      h += `<div class="fd-it" role="option" id="fd-o-${k}" data-i="${k}" aria-selected="false"><i class="fd-ic ${it.c}" aria-hidden="true"><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${FIND_IC[it.c]}</svg></i>`
        + `<span class="fd-tx"><b>${findMark(it, r.toks)}</b>${it.s ? `<small>${it.s}</small>` : ''}</span>${tag ? `<em class="fd-tag${it.tag === 'activé' || it.tag === 'affiché' ? ' ok' : ''}">${tag}</em>` : ''}<kbd aria-hidden="true">↵</kbd></div>`;
    });
  });
  if (!FIND.vis.length) h = `<div class="fd-no"><b>Rien pour « ${q.replace(/[<&]/g, '')} »</b><span>Essaie le nom d’un robot, d’une leçon, d’un organe ou d’une notion :</span><p>${['SCARA', 'codeur', 'singularité', 'palettisation'].map(s => `<button type="button" class="chip" data-sug="${s}" tabindex="-1">${s}</button>`).join('')}</p></div>`;
  list.innerHTML = h; list.scrollTop = 0; findSel(0);
  // Nombre de résultats, dit une fois la frappe posée (150 ms, annoncer : 13_ecran.js)
  const n = FIND.cat === 'tout' ? r.count.tout : r.count[FIND.cat] || 0; annoncer(!r.toks.length && FIND.cat === 'tout' ? '' : (n ? `${n} résultat${n > 1 ? 's' : ''}` : `Rien pour « ${q} »`) + (FIND.cat === 'tout' ? '' : ', ' + FIND_CATS.find(c => c[0] === FIND.cat)[1]), 'fd-dit');
}
function findSel(i, scroll) {
  const n = FIND.vis.length; FIND.i = n ? (i + n) % n : 0;
  qsa('#fd-list .fd-it').forEach((el, k) => { const on = k === FIND.i; el.setAttribute('aria-selected', on); if (on && scroll) el.scrollIntoView({ block: 'nearest' }); });
  if (n) $('fd-q').setAttribute('aria-activedescendant', 'fd-o-' + FIND.i); else $('fd-q').removeAttribute('aria-activedescendant');
}
function findOpen(q) {
  const d = $('find'); if (d.open) return;
  const autre = document.querySelector('dialog[open]'); if (autre) autre.close();
  $('settings').open = false;
  FIND.items = findItems(); FIND.cat = 'tout'; $('fd-q').value = q || '';
  d.showModal(); findRender(); $('fd-q').focus();
}
function findGo(i) {
  const it = FIND.vis[i]; if (!it) return;
  $('find').close();
  if (it.c !== 'labo' && INSP.on && !(it.c === 'action' && it.t === 'Intérieur')) inspClose();      // tout sauf un labo se passe sur l'écran principal
  it.go(); refresh();
}
function findCat(c) { FIND.cat = c; findRender(); $('fd-q').focus(); }
{
  const d = $('find'), inp = $('fd-q'), mac = /Mac|iPhone|iPad/.test(navigator.platform || '');
  $('findbtn').addEventListener('click', () => findOpen());
  window.addEventListener('keydown', e => {
    const k = (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k';
    const slash = e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && !document.querySelector('dialog[open]');
    if (!k && !slash) return;
    e.preventDefault(); if (d.open) d.close(); else findOpen();
  });
  inp.addEventListener('input', findRender);
  inp.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); findSel(FIND.i + (e.key === 'ArrowDown' ? 1 : -1), true); }
    else if (e.key === 'Enter') { e.preventDefault(); findGo(FIND.i); }
    else if (e.key === 'Tab') {
      e.preventDefault(); const ok = qsa('#fd-tabs button:not(:disabled)').map(b => b.dataset.cat), n = ok.length; if (!n) return;
      findCat(ok[(ok.indexOf(FIND.cat) + (e.shiftKey ? n - 1 : 1)) % n]);
    }
  });
  d.addEventListener('pointermove', e => { const el = e.target.closest('.fd-it'); if (el && +el.dataset.i !== FIND.i) findSel(+el.dataset.i); });
  d.addEventListener('click', e => {
    if (e.target === d) { d.close(); return; }                              // clic sur le voile
    const it = e.target.closest('.fd-it'); if (it) { findGo(+it.dataset.i); return; }
    const c = e.target.closest('[data-cat]'); if (c) { findCat(c.dataset.cat); return; }
    const s = e.target.closest('[data-sug]'); if (s) { inp.value = s.dataset.sug; findRender(); inp.focus(); }
  });
}
// Test intégré : l'index couvre tout l'atelier, un mot mène au bon résultat (sans accent, en tête de liste), un choix agit sur l'écran
function selfTestFind(out) {
  const r0 = cur.id, top = (q, cat) => { const r = findQuery(q, cat || 'tout'); return r.groups.length ? r.groups[0].rows[0] : null; }, faux = [];
  FIND.items = findItems();
  const n = c => FIND.items.filter(i => i.c === c).length;
  if (n('robot') !== 5 || n('atelier') !== 15 || n('labo') !== Object.keys(PHYS_LABS).length || n('notion') < 10 || n('action') !== FIND_ACT.length) faux.push('index incomplet');
  [['scara', 'robot'], ['singularite', 'notion'], ['ecorche', 'action'], ['harmonique', 'labo'], ['colle', 'atelier'], ['hors de portee', 'essai']].forEach(([q, c]) => { const t = top(q); if (!t || t.c !== c) faux.push(`« ${q} » → ${t ? t.c + ' ' + t.t : 'rien'}`); });
  if (top('zzzz')) faux.push('un mot inconnu donne un résultat');
  FIND.vis = [top('delta', 'robot')]; findGo(0); if (cur.id !== 'delta') faux.push('le choix d’un robot ne l’affiche pas');
  selectRobot(r0);
  out.push({ groupe: 'Recherche', nom: 'Index complet, mots sans accent, un choix agit', ok: !faux.length, detail: faux.join(' ; ') || FIND.items.length + ' entrées' });
}
// Les leçons sont dans la recherche ; les mots d'un élève mènent aux sigles ; choisir une leçon l'ouvre sur le bon robot sans toucher à la progression
TESTS_ECRAN.push(add => {
  const S0 = { r: cur.id, e: UI.ecran, ms: ROBOTS.map(R => ({ ...MS[R.id] })), fait: ROBOTS.map(R => new Set(MSF[R.id])) }, cherche = (q, c = 'tout') => findQuery(q, c).groups.flatMap(g => g.rows);
  try {
    FIND.items = findItems(); const n = FIND.items.filter(i => i.c === 'lecon').length, N = ROBOTS.reduce((s, R) => s + MISSIONS[R.id].length, 0), L = [['jacobienne', 'lecon', 'Découvre la jacobienne'], ['repere', 'lecon', 'Change de repère'], ['repere', 'notion', 'Repères base et outil'], ['cinematique directe', 'notion', 'MGD'], ['cinematique inverse', 'notion', 'MGI'], ['modele geometrique inverse', 'lecon', 'Calcule le MGI à la main'], ['modele geometrique direct', 'notion', 'MGD'], ['determinant', 'notion', 'Singularité'], ['leçon 14', 'lecon', 'Passe à la dynamique']];
    const ko = L.filter(([q, c, t]) => !cherche(q).some(x => x.c === c && x.t === t)).map(x => x[0]), prem = cherche('cinematique inverse')[0].t;
    MSF.scara.add(0); MSF.r2.add(3); const f = JSON.stringify(ROBOTS.map(R => [...MSF[R.id]])); selectRobot('r2'); msGoto(cur, 5); MS.r2.pick = 1; findOpen('Garde la pièce droite'); findGo(0); const a = cur.id === 'scara' && UI.ecran === 'lecons' && MISSIONS.scara[MS.scara.i].id === 'orientation' && MS.r2.i === 5 && MS.r2.pick === 1;
    findOpen('Change de posture sur place'); findGo(0); const b = cur.id === 'r2' && MS.r2.i === 5 && MS.r2.pick === 1 && JSON.stringify(ROBOTS.map(R => [...MSF[R.id]])) === f;
    add('Recherche : les leçons et les mots voisins des sigles', n === N && !ko.length && prem === 'MGI', ko.length ? 'introuvables : ' + ko.join(', ') : n + ' leçons'); add('Recherche : une leçon s’ouvre sur son robot, la progression reste', a && b, [a, b].join(', '));
  } finally { if ($('find').open) $('find').close(); ROBOTS.forEach((R, i) => { Object.assign(MS[R.id], S0.ms[i]); MSF[R.id] = S0.fait[i]; }); msSave(); selectRobot(S0.r); ecranSet(S0.e); refresh(); }
});
