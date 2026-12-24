// =====================================================================
// 6 quinquies c. Écran Leçons : les leçons de l'atelier (MISSIONS, 07_lecons.js), pas à pas
// =====================================================================
// À gauche la liste des leçons du robot, à droite la leçon ouverte : une seule action à la fois (prédire ou calculer, essayer, retenir).
// Le geste se fait sur les panneaux existants, montrés seulement quand l'étape en a besoin (m.pan) : body[data-lc] les nomme, 20_lecons.css les affiche.
// Moteurs passe dans la colonne de droite, sous la leçon, le temps de l'écran. Une leçon qui se fait au pupitre complet (pan « pup ») l'ouvre à droite
// et se range à gauche. L'atelier vérifie le geste lui-même (msAvance) ; la progression est mémorisée (msSave).
const LC = { cle: '', lst: '', live: '', pan: null, lec: '', agi: false, plie: null, pup: false, gauche: false, ici: null, pupCle: '' };
PHRASES.lecons[1] = 'Tu prédis, tu essaies sur le robot, tu retiens la règle.';
const LC_ETAPES = { predis: 'Prédis', calcul: 'Calcule', essai: 'Essaie', retiens: 'Retiens' };
const LC_COCHE = '<svg aria-hidden="true" width="13" height="13" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.6 9.6l3.7 3.7 7.2-8"/></svg>';
const lcEtapes = m => [...(m.ask ? ['predis'] : []), ...(m.num ? ['calcul'] : []), ...(!m.num || m.geste ? ['essai'] : []), 'retiens'];
const lcTexte = h => String(h).replace(/<[^>]+>/g, '');
function lcListeHTML(R, st, list, plie) {
  const F = MSF[R.id], ligne = (x, k) => `<button type="button" class="lc-lec${F.has(k) ? ' ok' : ''}" data-lec="${k}"${k === st.i ? ' aria-current="true"' : ''} aria-label="Leçon ${k + 1} : ${lcTexte(x.t)}${F.has(k) ? ', réussie' : ''}"><i>${F.has(k) ? LC_COCHE : k + 1}</i><span>${x.t}</span></button>`;
  return `<div class="tete"><h2>Leçons</h2><span class="lc-nb">${F.size} sur ${list.length}</span><button type="button" class="tous" id="lc-plie" aria-expanded="${!plie}" title="${plie ? 'Voir toutes les leçons' : 'Ne garder que la leçon ouverte'}">${plie ? 'Toutes' : 'Replier'}</button></div>`
    + `<div class="lc-lecs">${list.map((x, k) => plie && k !== st.i ? '' : ligne(x, k)).join('')}</div>`;
}
function lcFicheHTML(R, st, list, m, pas) {
  const n = list.length;
  if (!m) return `<div class="tete"><div><h2>Parcours terminé</h2><p>${R.name} · ${MSF[R.id].size} sur ${n} leçons réussies</p></div></div><ul class="lc-bilan">${list.map(x => `<li>${x.k}</li>`).join('')}</ul>`
    + (NEXT[R.id] ? `<button type="button" class="lc-suite" data-go="${NEXT[R.id]}">Passer au ${byId[NEXT[R.id]].name}</button>` : '') + '<button type="button" class="lc-autre" id="lc-tout">Recommencer le parcours</button>';
  msTir(R); const V = x => msV(x, st);
  const E = lcEtapes(m), ie = E.indexOf(pas === 'verdict' ? 'predis' : pas);
  let h = `<div class="tete"><div><h2>${m.t}</h2><p>Leçon ${st.i + 1} sur ${n}</p></div><button type="button" class="ico petit" id="lc-refaire" aria-label="Recommencer cette leçon" title="Recommencer cette leçon"><svg aria-hidden="true" width="19" height="19" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9a7 7 0 1 1-.6 4.5"/><path d="M4 4.5V9h4.5"/></svg></button></div>`
    + `<ol class="lc-etapes" aria-label="Étapes de la leçon">${E.map((e, k) => `<li class="${k < ie ? 'ok' : k === ie ? 'on' : ''}"${k === ie ? ' aria-current="step"' : ''}>${k < ie ? LC_COCHE : ''}${LC_ETAPES[e]}</li>`).join('')}</ol>`;
  const pied = `<div class="lc-pied">${st.help ? '' : '<button type="button" class="lc-autre" id="lc-indice">Indice</button>'}<button type="button" class="link" id="lc-passer">Passer cette leçon</button></div>`;
  if (pas === 'predis' || pas === 'verdict') {
    const a = m.ask, vu = pas === 'verdict';
    h += `<p class="lc-quest">${V(a.q)}</p><div class="lc-choix" role="group" aria-label="Réponses">` + V(a.opts).map((o, k) => `<button type="button" class="lc-opt${vu ? k === a.ok ? ' juste' : k === st.pick ? ' faux' : ' pale' : ''}" data-opt="${k}"${vu ? ' disabled' : ''}><i>${'ABCD'[k]}</i><span>${o}</span></button>`).join('') + '</div>';
    if (vu) h += `<p class="lc-avis ${st.pick === a.ok ? 'ok' : 'non'}"><b>${st.pick === a.ok ? 'Exact.' : 'Pas tout à fait.'}</b> ${V(a.why)}</p><button type="button" class="lc-suite" id="lc-essai">${st.done ? 'Voir ce qu’il faut retenir' : 'À toi d’essayer'}</button>`;
    return h;
  }
  if (pas === 'retiens') return h + `<div class="lc-appris"><strong>À retenir</strong>${V(m.learn)}</div>${lcLabo(m)}<button type="button" class="lc-suite" id="lc-suiv">${st.i + 1 < n ? 'Leçon suivante' : 'Voir le bilan'}</button>`;
  h += `<p class="lc-tache">${V(m.task)}</p>`;
  if (pas === 'calcul') {
    const u = m.num, tried = st.numTry > 0;
    h += `<form class="lc-num" id="lc-num" novalidate><p class="lc-quest">${V(u.q)}</p><div class="lc-champs">`
      + u.f.map((f, k) => `<label><span>${f.l} =</span><input type="text" inputmode="decimal" autocomplete="off" spellcheck="false" name="f${k}" aria-label="${lcTexte(f.l)}" class="${tried ? (st.numBad[k] ? 'faux' : 'juste') : ''}" value="${tried ? st.numVals[k].replace(/"/g, '') : ''}"><u>${f.u}</u></label>`).join('')
      + `</div><button type="submit" class="lc-suite">Vérifier</button>${tried ? `<p class="lc-avis non"><b>${st.numBad.filter(b => !b).length} sur ${u.f.length}.</b> Reprends les valeurs entourées de rouge${st.numTry >= 2 && !st.help ? ' : l’indice donne la formule' : ''}.</p>` : ''}</form>`;
  } else h += '<p class="lc-live" id="lc-live" aria-live="off"></p>';
  if (st.help) h += `<p class="lc-indice"><b>Indice</b> ${V(m.hint)}</p>`;
  return h + pied;
}
// Le pupitre complet, pour les leçons qui s'y font : ouvert sur le bon volet, refermé quand la leçon n'en a plus besoin
// (deux leçons de suite au pupitre : la seconde a peut-être un autre volet), et le réglage demandé amené en haut du pupitre
function lcPupitre(m, on) {
  const cle = on ? LC.lec : ''; if (on === LC.pup && LC.pupCle === cle) return; LC.pupCle = cle;
  if (on) {
    const d = m && m.open && $(m.open), pn = d && d.closest('[data-pane]'); if (d && d.tagName === 'DETAILS' && !d.open) d.open = true; if (pn && pn.dataset.pane !== ptab) setPane(pn.dataset.pane, true);
    if (d) requestAnimationFrame(() => requestAnimationFrame(() => { const p = $('pbody'); if (LC.pup && p && p.contains(d)) p.scrollTop += d.getBoundingClientRect().top - p.getBoundingClientRect().top - 6; }));
  }
  if (on === LC.pup) return; LC.pup = on;
  panel.hidden = !on; document.body.classList.toggle('lc-pup', on); if (window.layoutSync) layoutSync(); requestAnimationFrame(refresh);
}
// « Commence ici » : une seule étiquette, à côté de la première chose à faire, jusqu'au premier geste
function lcIci() {
  if (!LC.ici) { const e = LC.ici = document.createElement('div'); e.className = 'ici lc-ici'; e.setAttribute('aria-hidden', 'true'); e.hidden = true; e.innerHTML = '<b>Commence ici</b><span></span>'; document.body.appendChild(e); }
  const e = LC.ici, c = UI.ecran === 'lecons' && !LC.agi && !GUIDE.on ? $('lc-fiche').querySelector('.lc-opt, .lc-champs input, .lc-tache') : null;
  if (!c || !c.offsetWidth) { e.hidden = true; return; }
  const b = c.getBoundingClientRect(), g = LC.gauche, t = c.classList.contains('lc-opt') ? 'réponds d’abord' : c.tagName === 'INPUT' ? 'écris ton résultat' : 'fais ce geste';
  e.hidden = false; e.classList.toggle('lc-ga', !g); if (e.lastChild.textContent !== t) e.lastChild.textContent = t;
  e.style.top = Math.round(b.top + Math.min(b.height, 44) / 2 - 19) + 'px'; e.style.left = g ? Math.round(b.right + 22) + 'px' : 'auto'; e.style.right = g ? 'auto' : Math.round(innerWidth - b.left + 22) + 'px';
  e.style.visibility = b.top > 80 && b.bottom < innerHeight && (g ? b.right + 260 < innerWidth : b.left > 560) ? '' : 'hidden';
}
ECRANS.lecons = {
  entrer(R) {
    ROBOTS.forEach(o => { o.tab = 'ms'; }); LC.cle = LC.lst = LC.live = LC.lec = ''; LC.pan = null;
    $('bc-x').before($('bc-q'));                               // Moteurs : sous la leçon, à droite
    if (GUIDE.on) lcEssais(true);
    ROBOTS.forEach(o => { const st = MS[o.id], m = MISSIONS[o.id][st.i]; if (m && /predis|verdict|calcul/.test(msStepNow(m, st))) st.entered = false; });      // geste pas encore commencé : la leçon retrouve sa scène de départ
  },
  sortir() {
    ROBOTS.forEach(o => { o.tab = 'wk'; });
    $('bc-m').before($('bc-q')); if (LC.gauche) { LC.gauche = false; $('pg-prog').before($('lc-fiche')); }
    LC.pupCle = ''; if (LC.pup) { LC.pup = false; document.body.classList.remove('lc-pup'); if (UI.ecran !== 'courbes') panel.hidden = true; }
    delete document.body.dataset.lc; LC.pan = null; if (LC.ici) LC.ici.hidden = true;
  },
  sync(R) {
    if (R.wk) { wkClose(R); requestAnimationFrame(refresh); }      // un poste resté ouvert : les leçons se font sur le robot seul
    const st = MS[R.id], list = MISSIONS[R.id], m = list[st.i], pas = m ? msStepNow(m, st) : 'bilan', geste = pas === 'essai' || pas === 'retiens';
    const pan = m && geste ? m.pan || '' : '', pup = !!m && /pup/.test(m.pan || ''), lec = R.id + '|' + st.i;
    if (LC.lec !== lec) { LC.lec = lec; if (m && /\bc\b/.test(m.pan || '')) UI.carte = 'post'; }      // leçon sur les postures : la carte les montre
    if (LC.gauche !== pup) { LC.gauche = pup; if (pup) $('lc-liste').after($('lc-fiche')); else $('pg-prog').before($('lc-fiche')); }
    if (LC.pan !== pan) { LC.pan = pan; document.body.dataset.lc = pan.replace('pup', '').trim(); if (window.layoutSync) layoutSync(); }
    lcPupitre(m, pup && geste);
    const plie = !!m && (LC.plie === null ? (pup || /tr|m/.test(pan)) && innerHeight < 960 || innerWidth <= 760 : LC.plie);      // liste repliée d'elle-même quand la place manque
    const kl = [R.id, st.i, MSF[R.id].size, plie].join('|');
    if (LC.lst !== kl) { LC.lst = kl; $('lc-liste').innerHTML = lcListeHTML(R, st, list, plie); }
    const cle = [R.id, st.i, pas, st.pick, st.help, st.done, st.numTry | 0, MSF[R.id].size].join('|');
    if (LC.cle !== cle) { LC.cle = cle; LC.live = ''; $('lc-fiche').innerHTML = lcFicheHTML(R, st, list, m, pas); requestAnimationFrame(lcIci); }
    if (/tr/.test(pan)) lcTraj(R);
    const live = $('lc-live');
    if (live) { const h = m.live ? m.live(R, st) : ''; if (LC.live !== h) { LC.live = h; live.innerHTML = h; } }
  },
};
// Le panneau « Choisis le mouvement » (13_ecran_courbes.js) n'est tenu à jour que par l'écran Courbes : ici, ses points A et B, son message, ses boutons pendant un mouvement
function lcTraj(R) {
  const E = CB.el, busy = !!playing; if (!E) return;
  E.ab.forEach((b, k) => { const p = R.poses[k], h = p ? poseTxt(R, p) : 'pas encore posé'; if (b._h !== h) { b._h = h; b.innerHTML = h; } });
  ['J', 'L'].forEach(k => { const b = E[k], e = E['e' + k], t = k === 'J' ? 'Au plus vite' : 'Tout droit'; if (b._p !== false) { b._p = false; b.setAttribute('aria-pressed', 'false'); } if (e.textContent !== t) e.textContent = t; });
  if (E.btns[0].disabled !== busy) { E.btns.forEach(b => { b.disabled = busy; }); E.busy = undefined; }
  const mt = R.msg ? R.msg.text : ''; if (E.msg._h !== mt) { E.msg._h = mt; E.msg.innerHTML = mt; }
}
function lcEssais(on) { const p = $('bc-es'), b = $('es-plie'); p.classList.toggle('ouvert', on); b.setAttribute('aria-expanded', on); b.textContent = on ? 'Replier' : 'Voir'; if (window.layoutSync) layoutSync(); }
{
  const fiche = $('lc-fiche'), liste = $('lc-liste');
  const agi = () => { if (!LC.agi) { LC.agi = true; if (LC.ici) LC.ici.hidden = true; } };
  fiche.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const R = cur, st = MS[R.id]; agi();
    if (b.dataset.opt !== undefined) { if (st.pick === null) st.pick = +b.dataset.opt; }
    else if (b.id === 'lc-essai') st.vu = true;
    else if (b.id === 'lc-indice') st.help = true;
    else if (b.id === 'lc-suiv' || b.id === 'lc-passer') msGoto(R, st.i + 1);
    else if (b.id === 'lc-refaire') msGoto(R, st.i);
    else if (b.id === 'lc-tout') { MSF[R.id].clear(); msGoto(R, 0); }
    else if (b.dataset.go) { selectRobot(b.dataset.go); return; }
    else return;
    refresh();
    const f = fiche.querySelector('#lc-essai, #lc-suiv, [data-go]') || fiche.querySelector('.lc-opt:not(:disabled), .lc-champs input'); if (f) f.focus({ preventScroll: true });
  });
  fiche.addEventListener('submit', e => {
    e.preventDefault(); agi(); const R = cur, m = MISSIONS[R.id][MS[R.id].i]; if (!m || !m.num) return;
    msCalcul(R, m.num.f.map((f, k) => e.target.elements['f' + k].value)); refresh();
    const f = fiche.querySelector('#lc-suiv, input.faux'); if (f) f.focus({ preventScroll: true });
  });
  liste.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const R = cur; agi();
    if (b.id === 'lc-plie') { LC.plie = b.getAttribute('aria-expanded') === 'true'; refresh(); $('lc-plie').focus({ preventScroll: true }); return; }
    if (b.dataset.lec === undefined) return;
    msGoto(R, +b.dataset.lec); refresh();
    const f = liste.querySelector('[aria-current]'); if (f) f.focus({ preventScroll: true });
  });
  $('es-plie').addEventListener('click', () => lcEssais(!$('bc-es').classList.contains('ouvert')));
  $('band').addEventListener('pointerdown', e => { if (UI.ecran === 'lecons' && e.target.closest('.rg, .chip, .puce, #bc-tr button')) agi(); }, true);
  window.addEventListener('resize', () => { if (UI.ecran === 'lecons') lcIci(); });
  document.querySelector('#band .col.col-d').addEventListener('scroll', () => { if (UI.ecran === 'lecons') lcIci(); }, { passive: true });
}
// Progression relue par le nom des leçons, et leçon aux valeurs tirées au hasard (?test) : sur une leçon d'essai, retirée ensuite
TESTS_ECRAN.push(add => {
  const S = [JSON.stringify(MS), Object.fromEntries(ROBOTS.map(R => [R.id, new Set(MSF[R.id])])), ['atelier2-ms', 'atelier2-ms-fait', 'atelier2-ms-ordre'].map(k => { try { return localStorage.getItem(k); } catch (e) { return null; } })], L = MISSIONS.r2, copie = L.slice(), noms = () => [...MSF.r2].map(k => L[k].id).sort().join();
  try {
    const ids = ROBOTS.every(R => { const I = MISSIONS[R.id].map(m => m.id); return I.every(x => /^[a-z0-9-]+$/.test(x || '')) && new Set(I).size === I.length && MS_ORDRE[R.id].split(' ').every(x => I.includes(x)); });
    msRelire({ r2: 3 }, { r2: [0, 1, 2] }, {}); const a = [noms(), L[MS.r2.i].id];
    L.splice(1, 0, { id: 'essai-insere', t: 'Essai', tire: () => ({ a: 7 }), task: v => `a = ${v.a}`, num: { q: v => `Combien fait ${v.a} + 1 ?`, f: [{ l: 'x', u: '', v: v => v.a + 1, tol: 0.1 }] }, ...byHand, hint: '', learn: v => `${v.a} + 1 = ${v.a + 1}`, k: '' });
    msRelire({ r2: 3 }, { r2: [0, 1, 2] }, {}); const b = [noms(), L[MS.r2.i].id];
    msRelire({ r2: MS_ORDRE.r2.split(' ').length }, {}, {}); const reste = L[MS.r2.i].id;      // parcours fini avant l'ajout : la leçon neuve est à faire
    add('Leçons : la progression suit les leçons, pas leur numéro', ids && a.join('|') === b.join('|') && a[0] === 'cible,mgd,moteurs' && a[1] === 'mgi-auto' && reste === 'essai-insere', b.join(' ; '));
    msGoto(byId.r2, 1); const h = lcFicheHTML(byId.r2, MS.r2, L, L[1], 'calcul'); msCalcul(byId.r2, ['7']); const non = MS.r2.numOk; msCalcul(byId.r2, ['8']);
    add('Leçons : une valeur tirée au hasard arrive dans l’énoncé, la réponse et la règle', /a = 7/.test(h) && /7 \+ 1 \?/.test(h) && !non && MS.r2.numOk && /7 \+ 1 = 8/.test(lcFicheHTML(byId.r2, MS.r2, L, L[1], 'retiens')), '');
  } finally {
    L.splice(0, L.length, ...copie); const ms = JSON.parse(S[0]); ROBOTS.forEach(R => { Object.assign(MS[R.id], { grabbed: false, numOk: false, numTry: 0, numBad: null, numVals: null, tir: null }, ms[R.id]); MSF[R.id] = S[1][R.id]; });
    ['atelier2-ms', 'atelier2-ms-fait', 'atelier2-ms-ordre'].forEach((k, i) => { try { if (S[2][i] === null) localStorage.removeItem(k); else localStorage.setItem(k, S[2][i]); } catch (e) {} });
  }
});
