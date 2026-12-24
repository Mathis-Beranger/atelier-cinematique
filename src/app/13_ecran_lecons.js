// =====================================================================
// 6 quinquies c. Écran Leçons : les leçons de l'atelier (MISSIONS, 07_lecons.js), pas à pas
// =====================================================================
// À gauche la liste des leçons du robot, à droite la leçon ouverte : une seule action à la fois (prédire ou calculer, essayer, retenir).
// Le geste se fait sur les panneaux existants, montrés seulement quand l'étape en a besoin (m.pan) : body[data-lc] les nomme, 20_lecons.css les affiche.
// Moteurs passe dans la colonne de droite, sous la leçon, le temps de l'écran. Une leçon qui se fait au pupitre complet (pan « pup ») l'ouvre à droite
// et se range à gauche. L'atelier vérifie le geste lui-même (msAvance) ; la progression est mémorisée (msSave).
const LC = { cle: '', lst: '', live: '', pan: null, lec: '', agi: false, plie: null, pup: false, gauche: false, ici: null, pupCle: '', vue: '', tout: '', xy: null, dit: null, dire: '', diteur: 0, bouge: 0 };
PHRASES.lecons[1] = 'Tu prédis, tu essaies sur le robot, tu retiens la règle.';
const LC_ETAPES = { predis: 'Prédis', calcul: 'Calcule', essai: 'Essaie', retiens: 'Retiens' };
const LC_COCHE = '<svg aria-hidden="true" width="13" height="13" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.6 9.6l3.7 3.7 7.2-8"/></svg>';
const LC_REVOIR = '<svg aria-hidden="true" width="13" height="13" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7.4a5.7 5.7 0 1 1-.5 3.7"/><path d="M3.2 3.6v3.8H7"/></svg>';
const LC_CROIX = '<svg aria-hidden="true" width="13" height="13" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M4.4 4.4l9.2 9.2M13.6 4.4l-9.2 9.2"/></svg>';
const lcEtapes = m => [...(m.ask ? ['predis'] : []), ...(m.num ? ['calcul'] : []), ...(!m.num || m.geste ? ['essai'] : []), 'retiens'];
const lcTexte = h => String(h).replace(/<[^>]+>/g, '');
// Annonce pour les lecteurs d'écran : une seule zone, invisible, et une phrase par événement (geste réussi, calcul ou question jugés). Elle attend que plus rien ne bouge :
// réglage glissé ou au clavier, bouton du pilotage en vitesse tenu, point tiré sur la scène, mouvement joué.
function lcDire(t) { LC.dire = t; clearTimeout(LC.diteur); LC.diteur = setTimeout(lcDireTic, 150); }
function lcDireTic() {
  clearTimeout(LC.diteur); if (!LC.dire) return;
  if (UI.gl || JOG.dir || T.drag || playing || performance.now() - LC.bouge < 600) { LC.diteur = setTimeout(lcDireTic, 250); return; }
  const t = LC.dire; LC.dire = ''; LC.dit.textContent = LC.dit.textContent === t ? t + '\u00a0' : t;      // même phrase deux fois : elle doit changer pour être relue
}
const lcListe = L => L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' et ' + L[L.length - 1];
// Calcul faux : combien de valeurs justes, et le nom de celles à reprendre
function lcReprends(u, st) { const F = u.f.filter((f, k) => st.numBad[k]).map(f => f.l), n = u.f.length; return `<b>${n - F.length} sur ${n}.</b> Reprends ${F.length > 2 && F.length === n ? 'toutes les valeurs' : `<b>${lcListe(F)}</b>`}`; }
function lcListeHTML(R, st, list, plie) {
  const F = MSF[R.id], ligne = (x, k) => `<button type="button" class="lc-lec${F.has(k) ? ' ok' : ''}" data-lec="${k}"${k === st.i ? ' aria-current="true"' : ''} aria-label="Leçon ${k + 1} : ${lcTexte(x.t)}${F.has(k) ? ', faite' : ''}"><i>${F.has(k) ? LC_COCHE : k + 1}</i><span>${x.t}</span></button>`;
  return `<div class="tete"><h2>Leçons</h2><span class="lc-nb">${F.size} sur ${list.length}</span><button type="button" class="tous" id="lc-plie" aria-expanded="${!plie}" title="${plie ? 'Voir toutes les leçons' : 'Ne garder que la leçon ouverte'}">${plie ? 'Toutes' : 'Replier'}</button></div>`
    + `<div class="lc-lecs">${list.map((x, k) => plie && k !== st.i ? '' : ligne(x, k)).join('')}</div>` + (!plie && F.size === list.length && st.i < list.length ? '<button type="button" class="lc-autre" id="lc-bil">Voir le bilan</button>' : '');
}
// Question à choix : a = m.ask, st = la réponse en cours, ordre = l'ordre d'affichage des réponses (absent : celui de la leçon). suite : bouton et phrase sous le verdict
function lcChoixHTML(a, st, suite) {
  const V = x => msV(x, st), O = V(a.opts), vu = st.pick !== null, bon = st.pick === a.ok;
  return `<p class="lc-quest">${V(a.q)}</p><div class="lc-choix" role="group" aria-label="Réponses">` + (st.ordre || O.map((o, k) => k)).map((k, i) => `<button type="button" class="lc-opt${vu ? k === a.ok ? ' juste' : k === st.pick ? ' faux' : ' pale' : ''}" data-opt="${k}"${vu ? ' disabled' : ''}><i>${!vu || k !== a.ok && k !== st.pick ? 'ABCD'[i] : `${k === a.ok ? LC_COCHE : LC_CROIX}<span class="lc-vc">${k === a.ok ? 'Bonne réponse : ' : 'Ta réponse, fausse : '}</span>`}</i><span>${O[k]}</span></button>`).join('') + '</div>'
    + (vu ? `<p class="lc-avis ${bon ? 'ok' : 'non'}"><b>${bon ? 'Exact.' : 'Pas tout à fait.'}</b> <span id="lc-avis">${V(a.why)}${suite.note ? ` <span class="lc-note">${suite.note}</span>` : ''}</span></p><button type="button" class="lc-suite" id="${suite.id}" aria-describedby="lc-avis">${suite.t}</button>` : '');
}
// Calcul à la main : u = m.num. Au doigt, un bouton ± devant chaque case : le pavé de chiffres d'un iPhone n'a pas de signe moins. Pas pour une grandeur toujours positive (pos: true)
function lcNumHTML(u, st) {
  const V = x => msV(x, st), tried = st.numTry > 0;
  return `<form class="lc-num" id="lc-num" novalidate><p class="lc-quest">${V(u.q)}</p><div class="lc-champs">`
    + u.f.map((f, k) => `<label><span>${f.l} =</span>${f.pos ? '' : `<i class="lc-pm" role="button" tabindex="0" aria-label="Changer le signe de ${lcTexte(f.l)}">±</i>`}${tried ? `<em class="lc-signe ${st.numBad[k] ? 'non' : 'ok'}">${st.numBad[k] ? LC_CROIX : LC_COCHE}</em>` : ''}<input type="text" inputmode="decimal" autocomplete="off" spellcheck="false" name="f${k}" aria-label="${lcTexte(f.l)}"${tried && st.numBad[k] ? ' aria-invalid="true"' : ''} class="${tried ? (st.numBad[k] ? 'faux' : 'juste') : ''}" value="${tried ? st.numVals[k].replace(/"/g, '') : ''}"><u>${f.u}</u></label>`).join('')
    + `</div><button type="submit" class="lc-suite">Vérifier</button>${tried ? `<p class="lc-avis non">${lcVerdict(u, st)}</p>` : ''}</form>`;
}
// Bilan : ce qui reste à revoir (sans la règle, qui donnerait la réponse), puis les règles du parcours, rangées selon la réponse de l'élève
function lcBilanHTML(R, list) {
  const F = MSF[R.id], N = MSR[R.id], g = m => N[m.id] === 0 ? 0 : !F.has(list.indexOf(m)) ? 4 : N[m.id] === 1 ? 1 : N[m.id] === 2 ? 2 : 3, L = [0, 1, 2, 3, 4].map(i => list.filter(m => g(m) === i)), nr = L[0].length;
  const Q = list.filter(m => N[m.id] !== undefined), nq = Q.filter(m => N[m.id] !== 1).length, pl = (n, ...M) => [n, ...M.map(x => x + (n > 1 ? 's' : ''))].join(' ');      // Q : questions répondues ; nq : ratées au premier essai
  const groupe = (i, t, signe, x) => L[i].length ? `<h3 class="lc-g g${i}">${signe}${t}<span>${L[i].length}</span></h3><ul class="lc-bilan g${i}">${L[i].map(m => `<li>${m[x]}</li>`).join('')}</ul>` : '';
  return `<div class="tete"><div><h2>Parcours terminé</h2><p>${R.name} · ${pl(F.size, 'leçon', 'faite')} sur ${list.length}${Q.length ? `<br>${pl(Q.length - nq, 'question')} sur ${Q.length} juste${Q.length - nq > 1 ? 's' : ''} du premier coup` : ''}</p></div></div>`
    + groupe(0, 'À revoir', LC_REVOIR, 't') + (nr ? `<button type="button" class="lc-suite" id="lc-revoir">${nr > 1 ? `Revoir ces ${nr} questions` : 'Revoir cette question'}</button>` : L[2].length ? '<p class="lc-avis ok"><b>Plus rien à revoir.</b> Les questions ratées sont maintenant justes.</p>' : '')
    + groupe(4, 'Pas encore fait', '', 't') + (NEXT[R.id] ? `<button type="button" class="${nr ? 'lc-autre large' : 'lc-suite'}" data-go="${NEXT[R.id]}">Passer au ${byId[NEXT[R.id]].name}</button>` : '')
    + '<button type="button" class="lc-autre large" data-cr="">Mon compte rendu</button>'
    + groupe(1, 'Juste du premier coup', LC_COCHE, 'k') + groupe(2, 'Juste après révision', LC_COCHE, 'k') + groupe(3, L[1].length + L[2].length + nr ? 'Fait sur le robot' : 'À retenir', '', 'k')
    + (LC.tout !== R.id ? '<button type="button" class="lc-autre large" id="lc-tout">Recommencer le parcours</button>'
      : `<div class="lc-conf" role="group" aria-labelledby="lc-conf"><p id="lc-conf"><b>Tout effacer ?</b> Les leçons faites et tes réponses sur ce robot seront perdues.</p><div><button type="button" class="lc-autre" id="lc-tout-non">Garder</button><button type="button" class="lc-autre" id="lc-tout-oui">Effacer</button></div></div>`);
}
// Une question ratée, reposée au bilan (REV, 07_lecons.js)
function lcRevoirHTML(m) {
  const st = REV.st, reste = REV.file.length - (revJuste(m) ? 1 : 0), bon = revJuste(m), suite = { id: 'lc-rvsuite', t: !reste ? 'Retour au bilan' : !bon && reste === 1 ? 'Reposer la question' : 'Question suivante', note: bon ? '' : reste > 1 ? 'Elle reviendra après les autres.' : '' };
  return `<div class="tete"><div><h2>Questions à revoir</h2><p>${!reste ? 'Plus rien à revoir' : reste > 1 ? `Encore ${reste} questions` : 'Encore une question'}</p></div></div><p class="lc-rap">${m.t}</p>`
    + (!m.num ? lcChoixHTML(m.ask, st, suite) : `<p class="lc-tache">${msV(m.task, st)}</p>` + (bon ? `<p class="lc-avis ok"><b>Exact.</b> <span id="lc-avis">${msV(m.learn, st)}</span></p><button type="button" class="lc-suite" id="lc-rvsuite" aria-describedby="lc-avis">${suite.t}</button>` : lcNumHTML(m.num, st) + aideHTML(m, st, true)))
    + `<div class="lc-pied">${m.num && !bon ? aideBouton(m, st, true) : ''}${reste ? '<button type="button" class="link" id="lc-rvfin">Revenir au bilan</button>' : ''}</div>`;
}
function lcFicheHTML(R, st, list, m, pas) {
  const n = list.length;
  if (!m) { const r = REV && REV.r === R.id && revM(); return r ? lcRevoirHTML(r) : lcBilanHTML(R, list); }
  msTir(R); const V = x => msV(x, st);
  const E = lcEtapes(m), ie = E.indexOf(pas === 'verdict' ? 'predis' : pas), rate = m.ask && st.pick !== null && st.pick !== m.ask.ok;      // rate : pronostic faux, l'étape passée ne se coche pas
  const etape = (e, k) => e === 'predis' && k < ie && rate ? `<li class="non" title="Prédis : à revoir">${LC_REVOIR}À revoir</li>` : `<li class="${k < ie ? 'ok' : k === ie ? 'on' : ''}"${k === ie ? ' aria-current="step"' : ''}>${k < ie ? LC_COCHE : ''}${LC_ETAPES[e]}</li>`;
  let h = `<div class="tete"><div><h2>${m.t}</h2><p>Leçon ${st.i + 1} sur ${n}</p></div><button type="button" class="ico petit" id="lc-refaire" aria-label="Recommencer cette leçon" title="Recommencer cette leçon"><svg aria-hidden="true" width="19" height="19" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9a7 7 0 1 1-.6 4.5"/><path d="M4 4.5V9h4.5"/></svg></button></div>`
    + `<ol class="lc-etapes" aria-label="Étapes de la leçon">${E.map(etape).join('')}</ol>`;
  const calcul = pas === 'calcul', pied = `<div class="lc-pied">${aideBouton(m, st, calcul)}<button type="button" class="link" id="lc-passer">Passer cette leçon</button></div>`;
  if (pas === 'predis' || pas === 'verdict') return h + lcChoixHTML(m.ask, st, { id: 'lc-essai', t: st.done ? 'Voir ce qu’il faut retenir' : 'À toi d’essayer', note: rate && MSR[R.id][m.id] === 0 ? 'La question reviendra au bilan.' : '' });
  const autres = m.tire ? '<button type="button" class="lc-autre large" id="lc-valeurs" title="Refaire avec d’autres nombres. La leçon reste cochée.">Autres valeurs</button>' : '';
  if (pas === 'retiens') return h + `<div class="lc-appris"><strong>À retenir</strong>${V(m.learn)}</div><button type="button" class="lc-suite" id="lc-suiv">${st.i + 1 < n ? 'Leçon suivante' : 'Voir le bilan'}</button>` + autres + lcLabo(m);
  h += `<p class="lc-tache" tabindex="-1">${V(m.task)}</p>`;
  if (calcul) h += exHTML(R, m, st) + lcNumHTML(m.num, st);
  else h += '<p class="lc-live" id="lc-live" aria-live="off"></p>';
  return h + aideHTML(m, st, calcul) + pied;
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
  const e = LC.ici, c = UI.ecran === 'lecons' && !LC.agi && !GUIDE.on ? ['.lc-opt', '#lc-ex[aria-expanded="true"]', '.lc-champs input', '.lc-tache'].map(s => $('lc-fiche').querySelector(s)).find(Boolean) : null;
  if (!c || !c.offsetWidth) { e.hidden = true; return; }
  const b = c.getBoundingClientRect(), g = LC.gauche, t = c.classList.contains('lc-opt') ? 'réponds d’abord' : c.id === 'lc-ex' ? 'lis l’exemple' : c.tagName === 'INPUT' ? 'écris ton résultat' : 'fais ce geste';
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
    LC.tout = LC.dire = LC.dit.textContent = ''; LC.pupCle = ''; if (LC.pup) { LC.pup = false; document.body.classList.remove('lc-pup'); if (UI.ecran !== 'courbes') panel.hidden = true; }
    delete document.body.dataset.lc; LC.pan = null; if (LC.ici) LC.ici.hidden = true;
  },
  sync(R) {
    if (R.wk) { wkClose(R); requestAnimationFrame(refresh); }      // un poste resté ouvert : les leçons se font sur le robot seul
    const st = MS[R.id], list = MISSIONS[R.id], m = list[st.i], pas = m ? msStepNow(m, st) : 'bilan', geste = pas === 'essai' || pas === 'retiens';
    const pan = m && geste ? m.pan || '' : '', pup = !!m && /pup/.test(m.pan || ''), lec = R.id + '|' + st.i;
    if (LC.lec !== lec) { LC.lec = lec; if (m && /\bc\b/.test(m.pan || '')) UI.carte = 'post'; }      // leçon sur les postures : la carte les montre
    if (LC.gauche !== pup) { LC.gauche = pup; if (pup) $('lc-liste').after($('lc-fiche')); else $('pg-prog').before($('lc-fiche')); }
    if (LC.pan !== pan) { LC.pan = pan; document.body.dataset.lc = pan.replace('pup', '').trim(); if (window.layoutSync) layoutSync(); }
    lcPupitre(m, pup && (geste || !!m.pupQ && innerWidth > 760)); if (m || REV || LC.tout !== R.id) LC.tout = '';
    const plie = !!m && (LC.plie === null ? (pup || /tr|m/.test(pan)) && innerHeight / echelle() < 960 || innerWidth <= 760 : LC.plie);      // liste repliée d'elle-même quand la place manque
    const kl = [R.id, st.i, MSF[R.id].size, plie].join('|'), rv = !m && REV && REV.r === R.id ? REV.st : null;
    if (LC.lst !== kl) { LC.lst = kl; $('lc-liste').innerHTML = lcListeHTML(R, st, list, plie); }
    const cle = [R.id, st.i, pas, st.pick, st.help, st.done, st.numTry | 0, MSF[R.id].size, JSON.stringify(m ? st.tir : MSR[R.id]), rv ? [REV.file, rv.ordre, rv.pick, rv.help, rv.numTry, JSON.stringify(rv.tir)].join() : '', LC.tout].join('|');
    if (LC.cle !== cle) { LC.cle = cle; LC.live = ''; $('lc-fiche').innerHTML = lcFicheHTML(R, st, list, m, pas); requestAnimationFrame(lcIci); }
    const vue = [R.id, st.i, pas === 'verdict' ? 'predis' : pas, rv ? REV.file[0] + rv.ordre : ''].join('|');      // nouvelle étape : la fiche se relit depuis son début (téléphone, petit écran)
    if (LC.vue !== vue) { LC.vue = vue; $('lc-fiche').classList.add('neuf'); [$('band'), $('lc-fiche').closest('.col')].forEach(e => { if (e && e.scrollTop) e.scrollTop = 0; }); }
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
  LC.dit = document.createElement('div'); LC.dit.className = 'lc-vc'; LC.dit.id = 'lc-dit'; LC.dit.setAttribute('role', 'status'); document.body.appendChild(LC.dit);
  document.addEventListener('input', e => { if (e.target.type === 'range') LC.bouge = performance.now(); }, { capture: true, passive: true });
  const agi = () => { if (!LC.agi) { LC.agi = true; if (LC.ici) LC.ici.hidden = true; } };
  // Nouvelle fiche sous une souris immobile (« Leçon suivante » est à la place des réponses) : rien n'y est mis en avant tant que la souris n'a pas bougé (classe « neuf », 20_lecons.css)
  fiche.addEventListener('pointermove', e => { if (fiche.classList.contains('neuf') && !(LC.xy && Math.hypot(e.clientX - LC.xy[0], e.clientY - LC.xy[1]) < 5)) fiche.classList.remove('neuf'); }, { passive: true });
  // ± : change le signe de la case voisine, sans refermer le clavier du téléphone
  const signe = p => { const i = p.parentElement.querySelector('input'), v = i.value.trim(); i.value = /^[−–-]/.test(v) ? v.slice(1) : '−' + v; i.focus({ preventScroll: true }); };
  fiche.addEventListener('mousedown', e => { if (e.target.closest('.lc-pm')) e.preventDefault(); });
  fiche.addEventListener('keydown', e => { const p = e.target.closest('.lc-pm'); if (p && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); signe(p); } });
  fiche.addEventListener('click', e => {
    const p = e.target.closest('.lc-pm'); if (p) { e.preventDefault(); agi(); signe(p); return; }
    const b = e.target.closest('button'); if (!b) return; LC.xy = e.detail ? [e.clientX, e.clientY] : null; const R = cur, st = MS[R.id], rv = REV && REV.r === R.id && !MISSIONS[R.id][st.i]; agi();
    if (b.id === 'lc-ex') { exBascule(st, b); return; }
    const ecrit = b.id === 'lc-indice' ? [...fiche.querySelectorAll('.lc-champs input')].map(i => i.value) : [];      // demander un indice n'efface pas ce qui est déjà écrit
    if (b.dataset.opt !== undefined) (rv ? revPredit : msPredit)(R, +b.dataset.opt);
    else if (b.id === 'lc-essai') st.vu = true;
    else if (b.id === 'lc-indice') { const m = rv ? revM() : MISSIONS[R.id][st.i], S = rv ? REV.st : st; aideDemande(m, S, rv || msStepNow(m, S) === 'calcul'); }
    else if (b.id === 'lc-suiv' || b.id === 'lc-passer') msGoto(R, st.i + 1);
    else if (b.id === 'lc-refaire') msGoto(R, st.i);
    else if (b.id === 'lc-valeurs') { const pick = st.pick; msGoto(R, st.i); if (pick !== null) Object.assign(st, { pick, vu: true }); }      // valeurs au hasard : msGoto en tire de nouvelles ; droit au calcul, la question est déjà répondue
    else if (b.id === 'lc-tout') LC.tout = R.id;
    else if (b.id === 'lc-tout-non') LC.tout = '';
    else if (b.id === 'lc-tout-oui') { LC.tout = ''; MSF[R.id].clear(); MSR[R.id] = {}; MSN[R.id] = {}; msGoto(R, 0); }
    else if (b.id === 'lc-revoir') revOuvre(R);
    else if (b.id === 'lc-rvsuite') revSuite(R);
    else if (b.id === 'lc-rvfin') REV = null;
    else if (b.dataset.go) { selectRobot(b.dataset.go); return; }
    else return;
    refresh(); if (ecrit.length) fiche.querySelectorAll('.lc-champs input').forEach((i, k) => { i.value = ecrit[k]; });
    if (/^lc-tout(-non)?$/.test(b.id)) { const c = $(LC.tout ? 'lc-tout-non' : 'lc-tout'); c.focus({ preventScroll: true }); (LC.tout ? c.closest('.lc-conf') : c).scrollIntoView({ block: 'nearest' }); return; }      // la confirmation remplace le bouton, sur place
    if (b.dataset.opt !== undefined) { const m = rv ? revM() : MISSIONS[R.id][st.i], S = rv ? REV.st : st, bon = S.pick === m.ask.ok; lcDire(bon ? 'Exact.' : `Pas tout à fait. La bonne réponse : ${lcTexte(msV(m.ask.opts, S)[m.ask.ok])}.`); }
    // Le bouton cliqué a disparu : le clavier va à la première chose utile de l'étape (l'indice demandé ; la suite ; une réponse, une case ; sinon la consigne du geste)
    const f = b.id === 'lc-indice' && fiche.querySelector('.lc-indice') || fiche.querySelector('#lc-essai, #lc-suiv, #lc-rvsuite, #lc-revoir, [data-go]') || fiche.querySelector('.lc-opt:not(:disabled), .lc-champs input') || fiche.querySelector('.lc-tache');
    if (f) { f.focus({ preventScroll: true }); if (b.id === 'lc-indice') fiche.querySelector('.lc-pied').scrollIntoView({ block: 'nearest' }); if (b.dataset.opt !== undefined || b.id === 'lc-indice') f.scrollIntoView({ block: 'nearest' }); }      // verdict, indice : amenés à l'écran avec leur bouton
  });
  fiche.addEventListener('submit', e => {
    e.preventDefault(); agi(); const R = cur, l = MISSIONS[R.id][MS[R.id].i], m = l || (REV && REV.r === R.id ? revM() : null); if (!m || !m.num) return;
    const vals = m.num.f.map((f, k) => e.target.elements['f' + k].value); if (!vals.some(v => v.trim())) { e.target.elements.f0.focus(); return; }      // rien d'écrit : ce n'est pas un essai
    (l ? msCalcul : revCalcul)(R, vals); refresh(); const S = l ? MS[R.id] : REV.st;
    if (!S.numOk) lcDire(lcVerdictDit(m.num, S)); else if (!l) lcDire('Calcul juste.'); else if (m.geste) lcDire('Calcul juste. Passe à l’essai sur le robot.');      // juste et sans geste : msAvance l'annonce avec la règle
    const f = fiche.querySelector('#lc-suiv, #lc-rvsuite, input.faux') || fiche.querySelector('.lc-tache'), v = fiche.querySelector('.lc-avis.non'); if (f) f.focus({ preventScroll: true }); if (v) v.scrollIntoView({ block: 'nearest' });
  });
  liste.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const R = cur; agi();
    if (b.id === 'lc-plie') { LC.plie = b.getAttribute('aria-expanded') === 'true'; refresh(); $('lc-plie').focus({ preventScroll: true }); return; }
    if (b.id === 'lc-bil') msGoto(R, MISSIONS[R.id].length); else if (b.dataset.lec === undefined) return; else msGoto(R, +b.dataset.lec);
    refresh();
    const f = b.id === 'lc-bil' ? fiche.querySelector('#lc-revoir, [data-go], #lc-tout') : liste.querySelector('[aria-current]'); if (f) f.focus({ preventScroll: true });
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
// Exercices : calculs aux valeurs tirées au hasard, pronostic faux visible, bilan et questions reposées, par les boutons de l'écran
TESTS_ECRAN.push(add => {
  const K = ['atelier2-ms', 'atelier2-ms-fait', 'atelier2-ms-ordre', 'atelier2-ms-rep'], lit = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, rep = JSON.stringify(MSR);
  const S = { ms: JSON.stringify(MS), fait: ROBOTS.map(R => [...MSF[R.id]]), cle: K.map(lit), plie: LC.plie, agi: LC.agi, e: UI.ecran }, remettre = selfTestEtat();
  const fiche = $('lc-fiche'), clic = s => { const b = fiche.querySelector(s) || document.querySelector(s); if (b) b.click(); return !!b; }, texte = () => fiche.textContent;
  const remetRep = () => { msRepLire(JSON.parse(rep)); REV = null; try { if (S.cle[3] === null) localStorage.removeItem(K[3]); else localStorage.setItem(K[3], S.cle[3]); } catch (e) {} };
  const ecrire = L => { L.forEach((v, k) => { fiche.querySelector(`[name=f${k}]`).value = v; }); $('lc-num').querySelector('.lc-suite').click(); };
  try {
    ecranSet('lecons'); LC.plie = false; ROBOTS.forEach(R => { MSF[R.id] = new Set(); MSR[R.id] = {}; });
    // 1. Quatre calculs, 40 tirages chacun : la réponse, refaite ici par une autre voie, est acceptée ; changée de signe, refusée ; le robot arrive là où l'énoncé le demande, sans erreur
    { const cas = [['r2', 'mgd', v => { const A = [200 * Math.cos(v.a * DEG), 200 * Math.sin(v.a * DEG)], c = Math.cos(v.b * DEG), s = Math.sin(v.b * DEG); return [A[0] + 0.75 * (c * A[0] - s * A[1]), A[1] + 0.75 * (s * A[0] + c * A[1])]; }, (v, w) => w],
        ['r2', 'mgi', v => { const d = Math.hypot(v.x, v.y), al = Math.asin(v.y / d) / DEG, be = Math.acos((40000 + d * d - 22500) / (400 * d)) / DEG, t = 180 - Math.acos((62500 - d * d) / 60000) / DEG; return [t, al - be, -t, al + be]; }, v => [v.x, v.y]],
        ['scara', 'mgi', v => [300 - v.z, v.phi - v.q1 - v.q2], v => [, , v.z]], ['r6', 'centre-poignet', v => v.p.map((x, i) => x - 90 * DIR_W[v.d].a[i]), v => v.p]], ko = [], vus = [];
      cas.forEach(([r, id, f, but]) => { selectRobot(r); const R = cur, i = MISSIONS[r].findIndex(m => m.id === id), T = new Set();
        for (let k = 0; k < 40; k++) { msGoto(R, i); const st = MS[r], v = st.tir, w = f(v), faux = w.slice(); faux[w.length - 1] *= -1; T.add(JSON.stringify(v)); msCalcul(R, faux.map(x => fr(x, 1))); const a = st.numOk; msCalcul(R, w.map(x => fr(x, 1))); const p = fkSafe(R, R.q).tip;
          if (a || !st.numOk || R.err || but(v, w).some((x, n) => Math.abs(p[n] - x) > 0.01)) ko.push(id + ' ' + JSON.stringify(v)); }
        vus.push(`${id} ${T.size}`); });
      add('Leçons : les quatre calculs à la main, valeurs tirées au hasard', !ko.length, ko.slice(0, 3).join(' ; ') || 'tirages différents sur 40 : ' + vus.join(', ')); }
    // 2. Champs vides : pas un essai ; à moitié remplis : corrigés sans compter. « Autres valeurs » : nouvel énoncé, leçon toujours réussie, premier essai gardé
    { selectRobot('r2'); const R = cur; MSF.r2.clear(); MSR.r2 = {}; const i = MISSIONS.r2.findIndex(m => m.id === 'mgd'); msGoto(R, i); refresh(); const f = () => R2.fk([MS.r2.tir.a, MS.r2.tir.b]).op.map(x => fr(x, 0)), t0 = fiche.querySelector('.lc-tache').textContent; ecrire(['', '']); const rien = !MS.r2.numTry; ecrire([f()[0], '']); const moitie = MS.r2.numTry === 1 && MSR.r2.mgd === undefined; ecrire(f()); refresh();
      const a = rien && moitie && MS.r2.done && MSR.r2.mgd === 1, b = clic('#lc-valeurs'), t1 = fiche.querySelector('.lc-tache').textContent; ecrire(['1', '1']); const c = !!fiche.querySelector('.lc-avis.non') && fiche.querySelectorAll('input[aria-invalid]').length > 0 && MSR.r2.mgd === 1 && MSF.r2.has(i); ecrire(f()); refresh();
      add('Leçons : « Autres valeurs » refait le calcul sans perdre la leçon réussie', a && b && t0 !== t1 && c && MS.r2.done && MSF.r2.has(i), t0.slice(-24) + ' puis ' + t1.slice(-24)); }
    // 3. Un pronostic faux ne se coche pas : signe et mot « À revoir » ; juste, il se coche
    { const etape = k => { msGoto(cur, MISSIONS.r2.findIndex(m => m.id === 'moteurs')); refresh(); clic(`.lc-opt[data-opt="${k}"]`); clic('#lc-essai'); return fiche.querySelector('.lc-etapes li'); }, a = etape(1), x = a.className === 'non' && a.textContent === 'À revoir' && !!a.querySelector('svg') && MSR.r2.moteurs === 0 && !!$('lc-live'), b = etape(0);
      add('Leçons : un pronostic faux ne se coche pas en vert et n’arrête pas la leçon', x && b.className === 'ok' && b.textContent === 'Prédis' && MSR.r2.moteurs === 2, ''); }
    // 4. Bilan : ce qui est juste du premier coup, ce qui est à revoir (sans la règle), puis la reprise jusqu'à ce que tout soit juste ; mémorisé par le nom des leçons
    { selectRobot('scara'); const R = cur, L = MISSIONS.scara, n = L.length, q = id => L.find(m => m.id === id); MSF.scara = new Set(L.keys()); MSR.scara = { axes: 0, descente: 1, mgi: 0, volume: 2 }; msGoto(R, n); refresh();
      const G = i => { const u = fiche.querySelector('ul.g' + i); return u ? u.textContent : ''; }, a = G(0) === q('axes').t + q('mgi').t && G(1) === lcTexte(q('descente').k) && G(2) === lcTexte(q('volume').k) && !texte().includes(lcTexte(q('axes').k)) && /Revoir ces 2 questions/.test(texte());
      clic('#lc-revoir'); const ordre = () => [...fiche.querySelectorAll('.lc-opt')].map(b => +b.dataset.opt), ok = q('axes').ask.ok, o1 = ordre(); clic(`.lc-opt[data-opt="${(ok + 1) % 3}"]`); const b = o1.length === 3 && o1.indexOf(ok) !== ok && MSR.scara.axes === 0 && !!fiche.querySelector('.lc-avis.non');
      clic('#lc-rvsuite'); const v = REV && REV.st.tir, c = !!v && !!$('lc-num'); if (c) { ecrire(['1', '1']); ecrire([300 - v.z, v.phi - v.q1 - v.q2].map(String)); } const d = c && MSR.scara.mgi === 2 && REV.file.join() === 'mgi,axes';
      clic('#lc-rvsuite'); const o2 = ordre(); clic(`.lc-opt[data-opt="${ok}"]`); const e = o2.indexOf(ok) !== o1.indexOf(ok) && MSR.scara.axes === 2; clic('#lc-rvsuite');
      const mem = lit(K[3]), g = !REV && !fiche.querySelector('#lc-revoir') && /Plus rien à revoir/.test(texte()) && (!mem || JSON.parse(mem).scara.axes === 2); msRepLire(JSON.parse(mem || '{"scara":{"axes":2}}'));
      add('Leçons : le bilan repose les questions ratées, réponses mélangées, jusqu’à ce qu’elles soient justes', a && b && d && e && g && MSR.scara.axes === 2, [a, b, c, d, e, g].join(', ') + ` ; ordres ${o1} puis ${o2}`); }
  } finally {
    const ms = JSON.parse(S.ms); ROBOTS.forEach((R, i) => { Object.assign(MS[R.id], { grabbed: false, numOk: false, numTry: 0, numBad: null, numVals: null, tir: null }, ms[R.id]); MSF[R.id] = new Set(S.fait[i]); });
    K.forEach((k, i) => { try { if (S.cle[i] === null) localStorage.removeItem(k); else localStorage.setItem(k, S.cle[i]); } catch (e) {} });
    LC.plie = S.plie; LC.agi = S.agi; remetRep(); Promise.resolve().then(remetRep);      // une seconde fois après les tests qui suivent : ils répondent eux aussi à des questions
    ecranSet(S.e); remettre();
  }
});
// Leçon avec question, calcul puis geste (?test) : « Autres valeurs » ramène droit au calcul ; au bilan, son calcul revient dans la posture de l'énoncé, sans demander le geste
TESTS_ECRAN.push(add => {
  const S = [JSON.stringify(MS.r2), new Set(MSF.r2), { ...MSR.r2 }, UI.ecran, cur.id], cles = ['atelier2-ms', 'atelier2-ms-fait', 'atelier2-ms-ordre', 'atelier2-ms-rep'], ls = cles.map(k => { try { return localStorage.getItem(k); } catch (e) { return null; } }), fiche = $('lc-fiche');
  const ecrire = st => { const m = REV ? revM() : MISSIONS.r2[MS.r2.i], I = fiche.querySelectorAll('.lc-champs input'); m.num.f.forEach((f, k) => { I[k].value = fr(msV(f.v, st), 2); }); fiche.querySelector('#lc-num').requestSubmit(); refresh(); };
  try {
    ecranSet('lecons'); selectRobot('r2'); const R = cur, L = MISSIONS.r2.filter(m => m.geste), ko = [];
    L.forEach(m => {
      msGoto(R, MISSIONS.r2.indexOf(m)); Object.assign(MS.r2, { pick: m.ask.ok, vu: true }); refresh(); ecrire(MS.r2); if (msStepNow(m, MS.r2) !== 'essai') ko.push(m.id + ' : pas d’essai après le calcul');
      MS.r2.done = true; refresh(); const b = $('lc-valeurs'); if (b) b.click(); if (!b || msStepNow(m, MS.r2) !== 'calcul') ko.push(m.id + ' : « Autres valeurs » ne ramène pas au calcul');
      MSR.r2 = { [m.id]: 0 }; msGoto(R, MISSIONS.r2.length); revOuvre(R); refresh(); const v = REV.st.tir, t = fiche.querySelector('.lc-tache').textContent;
      if (v.q1 !== undefined && !(R.q[0] === v.q1 && R.q[1] === v.q2) || m.plaque && !PD.lecon) ko.push(m.id + ' : la scène ne suit pas l’énoncé'); ecrire(REV.st);
      if (!REV.st.numOk || MSR.r2[m.id] !== 2 || fiche.querySelector('.lc-tache').textContent !== t) ko.push(m.id + ' : le bilan demande encore le geste'); REV = null; refresh();
    });
    add('Leçons à calcul puis geste : « Autres valeurs » et bilan', L.length > 0 && !ko.length && !PD.lecon, ko.join(' ; ') || L.map(m => m.id).join(', '));
  } finally {
    REV = null; Object.assign(MS.r2, { grabbed: false, numOk: false, numTry: 0, numBad: null, numVals: null, tir: null }, JSON.parse(S[0])); MSF.r2 = S[1]; MSR.r2 = S[2]; ecranSet(S[3]); if (cur.id !== S[4]) selectRobot(S[4]); refresh();
    cles.forEach((k, i) => { try { if (ls[i] === null) localStorage.removeItem(k); else localStorage.setItem(k, ls[i]); } catch (e) {} });
  }
});
// Contrôle du 2026-12-24 : ce que les leçons demandent, vérifient et rendent, joué par les boutons de l'écran (?test)
TESTS_ECRAN.push(add => {
  const K = ['atelier2-ms', 'atelier2-ms-fait', 'atelier2-ms-ordre', 'atelier2-ms-rep', 'atelier2-law'], lit = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, remettre = selfTestEtat(), fiche = $('lc-fiche'), rq = window.requestAnimationFrame;
  const S = { ms: JSON.stringify(MS), fait: ROBOTS.map(R => [...MSF[R.id]]), rep: JSON.stringify(MSR), cle: K.map(lit), e: UI.ecran, plie: LC.plie, agi: LC.agi, prof: profile, law: JSON.stringify(LAWS), jog: { ...JOG }, dt: T.dt, sc: schema, co: calcOpen, ui: [UI.carte, UI.qi, UI.xk], poses: ROBOTS.map(R => R.poses.slice()), traces: ROBOTS.map(R => R.traces) };
  const voile = $('voile'), charge = voile && !voile.classList.contains('fin'); if (charge) voile.classList.add('fin');      // ?test joue sous l'écran de chargement, qui cache la page et retient le clavier
  const clic = s => { const b = document.querySelector(s); if (b) b.click(); return !!b; }, st = () => MS[cur.id], lecon = () => MISSIONS[cur.id][st().i], live = () => $('lc-live') ? $('lc-live').textContent : '';
  const ouvre = (r, id) => { if (cur.id !== r) selectRobot(r); msGoto(cur, MISSIONS[r].findIndex(m => m.id === id)); refresh(); return cur; };
  const repond = () => { clic(`#lc-fiche .lc-opt[data-opt="${lecon().ask.ok}"]`); clic('#lc-essai'); };
  const tient = (d, n) => { JOG.dir = d; for (let k = 0; k < n; k++) stepMotion(1 / 60); JOG.dir = null; refresh(); };      // bouton du pilotage en vitesse tenu n soixantièmes de seconde
  const images = n => { const F = []; window.requestAnimationFrame = f => { F.push(f); return 0; }; T.dt = 40; for (let k = 0; k < n; k++) { syncScene(); F.splice(0).forEach(f => f()); } window.requestAnimationFrame = rq; };      // n images de la scène, avec ce qu'elles demandent pour l'image suivante
  const oter = o => Object.keys(o).forEach(k => { delete o[k]; }), loi = (o, p) => { oter(LAWS); Object.assign(LAWS, o); lawSave(); profile = p; };
  try {
    ecranSet('lecons'); LC.plie = false; schema = false;
    { // Prends et dépose : pince fermée puis ouverte par le bouton du pupitre ; seule l'animation de la scène fait avancer la leçon
      ouvre('scara', 'cycle'); repond(); const R = cur, va = p => { setMode(R, 'op'); R.target = [...p, R.target[3]]; solveCurrent(R); R.qv = null; refresh(); images(40); }, o = live();
      va([300, 200, 80]); clic('#gripbtn'); images(60); const prise = T.piece.held && /en main/.test(live()); va([300, -200, 60]); const loin = /: 0 mm/.test(live()), avant = st().done; clic('#gripbtn'); images(80);
      add('Leçons : pièce du SCARA prise puis posée, la leçon le voit et se valide seule', /ferme-la/.test(o) && prise && loin && !avant && !T.piece.held && st().done, [prise, loin, !avant, st().done].join(', ')); }
    { // Centre du poignet : montré par le champ « centre », après la question et avec « À retenir », dans la leçon seulement
      const vu = () => { images(1); return cur.kit.wrist.visible && !!LCS.w && LCS.w._on; }, L = MISSIONS.r6.filter(m => m.centre).map(m => m.id).join(); ouvre('r6', 'poignet'); const a = vu(); repond(); const b = vu(); st().done = true; refresh(); const c = vu();
      ouvre('r6', 'centre-poignet'); const d = vu(); msCalcul(cur, centreW(st().tir).map(String)); refresh(); const e = st().done && vu(), f = MISSIONS.r6.filter(m => !m.centre).some(m => { ouvre('r6', m.id); return vu(); }); ouvre('r6', 'centre-poignet'); ecranSet('piloter'); const g = vu(); ecranSet('lecons');
      add('Leçons : le centre du poignet se montre dans les deux leçons qui en parlent', L === 'poignet,centre-poignet' && !a && b && c && d && e && !f && !g, [!a, b, c, d, e, !f, !g].join(', ')); }
    { // MGD à la main : les traits vert et rose des axes vont avec la phrase qui les explique, et mesurent bien L₁·cos θ₁, L₂·cos(θ₁ + θ₂)…
      calcOpen = true; ouvre('r2', 'mgd'); images(1); const a = T.cz.some(b => b.visible), v = st().tir, q = [v.a * DEG, (v.a + v.b) * DEG]; msCalcul(cur, R2.fk([v.a, v.b]).op.map(x => fr(x, 1))); refresh(); cur.qv = null; images(1);
      const W = [200 * Math.cos(q[0]), 150 * Math.cos(q[1]), 200 * Math.sin(q[0]), 150 * Math.sin(q[1])], ok = W.every((w, i) => T.cz[i].visible && Math.abs(T.cz[i].scale[i < 2 ? 'x' : 'y'] - Math.max(9, Math.abs(w))) < 0.01), t = /vert/.test(fiche.textContent) && /rose/.test(fiche.textContent); ouvre('r2', 'cible'); images(1);
      add('Leçons : les traits vert et rose du MGD, avec leur phrase', !a && ok && t && !T.cz.some(b => b.visible), [!a, ok, t].join(', ')); calcOpen = S.co; }
    { // Trouve la limite : pas sans avoir vu l'espace de travail
      ouvre('r2', 'limite'); repond(); bdAxis(cur, 'x', 0, 350); refresh(); const a = st().done, b = /Clique « Espace de travail »/.test(live()); clic('#wsbtn'); add('Leçons : la limite se trouve avec l’espace de travail affiché', !a && b && st().done, [!a, b, st().done].join(', ')); showWS = false; }
    { // Pilote en vitesse : J⁻¹ exacte remise, retour demandé, essai en moindres carrés amortis compté seulement si l'outil a bougé ; même après un arrêt bras exactement tendu
      Object.assign(JOG, { meth: 'dls', v: 300, lam: 0 }); ouvre('r2', 'vitesse'); repond(); const R = cur, a = JOG.meth === 'exact' && JOG.v === 100 && JOG.lam === 40; tient('out', 90); const b = /^2\./.test(live()); clic('#panel [data-jm="dls"]'); tient('out', 90); const c = !st().done && Math.abs(R.q[1]) < 0.5;
      tient('in', 90); const d = Math.abs(R.q[1]) >= 45 && !st().done && /^4\./.test(live()); let m = 0; JOG.dir = 'out'; for (let k = 0; k < 90 && !st().done; k++) { stepMotion(1 / 60); m = Math.max(m, JOG.info.raw); } JOG.dir = null; refresh();
      add('Leçons : le pilotage en vitesse ne se valide qu’en ayant bougé des deux façons', a && b && c && d && st().done && m < 0.6, [a, b, c, d, st().done].join(', ') + ` ; moteurs à ${fr(m * 100, 0)} % au plus en moindres carrés amortis`); }
    { // Espace nul : même départ, même flèche ; sans, la pointe reste bloquée ; avec, elle va au moins deux fois plus loin, sans quitter sa droite
      JOG.nul = true; ouvre('r3', 'espace-nul'); repond(); refresh(); const R = cur, p0 = tipOf(R), a = !JOG.nul && NUL_Q.every((v, i) => v === R.q[i]); tient([-1, 0], 240); const d0 = p0[0] - tipOf(R)[0], b = !st().done && limitsInfo(R, R.q).marge < 0.01; clic('#jognul'); const c = JOG.nul && NUL_Q.every((v, i) => v === R.q[i]);
      tient([-1, 0], 240); const p = tipOf(R), d1 = p0[0] - p[0]; add('Leçons : l’espace nul, un essai sans et un essai avec', a && b && c && st().done && d0 > 90 && d0 < 120 && d1 > 2 * d0 && Math.abs(p[1] - p0[1]) < 3, `${frInt(d0)} mm sans, ${frInt(d1)} mm avec`); }
    { // Loi de vitesse : celle d'origine pendant la leçon, celle de l'élève rendue par toutes les sorties, et toujours mémorisée
      const ko = [], mien = () => profile === 'tri' && LAWS.aJ === 20 && LAWS.aL === 2500 && R2.law.aJ === 20 && DELTA.law.aL === 2500 && JSON.parse(lit('atelier2-law') || '{"aJ":20}').aJ === 20, neuve = () => profile === 'trap' && !Object.keys(LAWS).length && R2.law.aJ === 100 && DELTA.law.aL === 20000;
      const D = [['r2', 'profils', () => ouvre('r2', 'dynamique')], ['r2', 'profils', () => ecranSet('courbes')], ['delta', 'cycle', () => selectRobot('scara')]]; ouvre('r2', 'mgd'); loi({ aJ: 20, aL: 2500 }, 'tri');
      D.forEach(([r, id, sort], k) => { ouvre(r, id); if (!neuve()) ko.push(id + ' : loi de l’élève gardée'); LAWS.aJ = 50; lawSave(); profile = 'tri'; refresh(); if (JSON.parse(lit('atelier2-law') || '{"aJ":20}').aJ !== 20) ko.push(id + ' : réglage de la leçon mémorisé'); clic('#lc-refaire'); if (!neuve()) ko.push(id + ' : pas remise en recommençant'); sort(); refresh(); if (!mien()) ko.push('sortie ' + (k + 1) + ' : pas rendue'); ecranSet('lecons'); });
      ouvre('r2', 'profils'); repond(); ecranSet('courbes'); ecranSet('lecons'); if (!neuve()) ko.push('retour en pleine leçon : pas remise');
      ouvre('delta', 'cycle'); const c = planCycle(cur).legs, t = ['trap', 'tri'].map(p => cycleLaw(cur, c, p, 'L', 1).T); if (!(t[1] > t[0] * 1.05)) ko.push('durées ' + t.map(x => fr(x, 2)).join(' et ')); ouvre('delta', 'masse');
      add('Leçons : la loi de vitesse d’origine pendant la leçon, celle de l’élève rendue à la sortie', !ko.length, ko.join(' ; ') || `trois sorties ; cycle du Delta : ${t.map(x => fr(x, 2) + ' s').join(' en trapèze, ')} en triangle`); }
    { // Signe moins au doigt : un bouton ± par case qui peut être négative, et pas de pavé de chiffres pour un réglage qui peut l'être
      ouvre('r2', 'mgi'); const I = $('lc-num').elements.f2, p = fiche.querySelectorAll('.lc-pm'), v = []; I.value = '90'; p[2].click(); v.push(I.value); p[2].click(); v.push(I.value); I.value = ''; p[2].click(); v.push(I.value); ouvre('scara', 'mgi'); const n = fiche.querySelectorAll('.lc-pm').length;
      const ko = ROBOTS.flatMap(R => { selectRobot(R.id); return qsa('.champ').filter(c => { const r = c.parentElement.querySelector('.regle2'); return r && (+r.min < 0) !== (c.inputMode === 'text'); }).map(c => c.id); });
      add('Leçons et réglages : le signe moins s’écrit aussi au doigt', p.length === 4 && v.join() === '−90,90,−' && parseNum('−90') === -90 && n === 1 && !ko.length, v.join(' ; ') + (ko.length ? ' ; ' + ko.join(', ') : '')); }
    { // Téléphone : au pupitre d'une leçon, une seule boîte défile, .pbody, celle que lcPupitre place sur le réglage demandé
      const G = [...document.styleSheets].flatMap(f => { try { return [...f.cssRules]; } catch (e) { return []; } }).filter(r => r.media && /max-width: ?760px/.test(r.media.mediaText)).flatMap(r => [...r.cssRules]).filter(r => /lc-pup/.test(r.selectorText || '')), P = G.filter(r => /\.panel|\.pbody/.test(r.selectorText));
      const h = x => { const r = P.filter(r => r.selectorText.includes(x) && r.style.maxHeight).pop(); return r && r.style.maxHeight; }; add('Leçons au pupitre : sur téléphone, le pupitre défile sous le doigt', !!h('.panel') && h('.panel') === h('.pbody') && !P.some(r => r.style.overflow || r.style.overflowY), `${h('.panel')} et ${h('.pbody')}`); }
    { // Bilan : leçons faites et questions justes du premier coup, comptées à part ; tout effacer demande une confirmation
      selectRobot('delta'); const L = MISSIONS.delta, n = L.length; MSF.delta = new Set(L.keys()); MSR.delta = Object.fromEntries(L.map((m, i) => [m.id, i === 3 ? 1 : i === 4 ? 2 : 0])); msGoto(cur, n); refresh(); const t = fiche.querySelector('.tete p').innerText.replace(/\s+/g, ' '), a = /9 leçons faites sur 9/.test(t) && /1 question sur 9 juste du premier coup/.test(t);
      clic('#lc-tout'); const b = MSF.delta.size === n && document.activeElement === $('lc-tout-non'); clic('#lc-tout-non'); const c = MSF.delta.size === n && !!$('lc-tout') && !$('lc-tout-oui'); clic('#lc-tout'); ecranSet('piloter'); ecranSet('lecons'); const d = !$('lc-tout-oui'); clic('#lc-tout'); clic('#lc-tout-oui');
      add('Leçons : le bilan dit ce qui est fait et ce qui est juste ; tout effacer se confirme', a && b && c && d && !MSF.delta.size && !Object.keys(MSR.delta).length && MS.delta.i === 0, t); }
    { // Réponse sous une souris immobile : pas mise en avant à l'ouverture de la question
      ouvre('r2', 'moteurs'); const f = (x, y) => fiche.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, bubbles: true })), on = () => fiche.classList.contains('neuf'); LC.xy = [500, 400]; const a = on(); f(501, 401); const b = on(); f(520, 401); add('Leçons : une réponse n’est mise en avant que si la souris bouge', a && b && !on(), ''); LC.xy = null; }
    { // Juste ou à reprendre : un signe en plus de la couleur, et la valeur à reprendre nommée, dans la leçon et au bilan
      const signes = () => [...fiche.querySelectorAll('.lc-champs label')].map(l => { const e = l.querySelector('.lc-signe'); return e && e.querySelector('svg') ? e.classList.contains('non') ? '✗' : '✓' : '?'; }).join(''), ecrit = V => { V.forEach((v, k) => { $('lc-num').elements['f' + k].value = String(v); }); $('lc-num').querySelector('.lc-suite').click(); }, dit = () => fiche.querySelector('.lc-avis.non').textContent;
      ouvre('scara', 'mgi'); const v = st().tir; ecrit([300 - v.z, 999]); const a = signes() === '✓✗' && /^1 sur 2\. Reprends q₄\.$/.test(dit()); ecrit([1, 999]); const b = signes() === '✗✗' && /Reprends d₃ et q₄/.test(dit());
      MSR.scara = { axes: 0, mgi: 0 }; msGoto(cur, MISSIONS.scara.length); refresh(); clic('#lc-revoir'); const ok = MISSIONS.scara[0].ask.ok; clic(`#lc-fiche .lc-opt[data-opt="${(ok + 1) % 3}"]`); const c = ['juste', 'faux'].every(k => { const e = fiche.querySelector('.lc-opt.' + k + ' > i'); return e && !!e.querySelector('svg') && /réponse/.test(e.textContent); });
      clic('#lc-rvsuite'); const w = REV.st.tir; ecrit([999, w.phi - w.q1 - w.q2]); const d = signes() === '✗✓' && /Reprends d₃\./.test(dit()); REV = null;
      add('Leçons : juste ou à reprendre se lit sans la couleur, et la valeur est nommée', a && b && c && d, [a, b, c, d].join(', ')); }
    { // Annonces : une seule zone, une phrase par événement, jamais pendant un réglage
      const lu = () => { LC.bouge = 0; lcDireTic(); const t = LC.dit.textContent.replace(/\u00a0$/, ''); LC.dit.textContent = ''; return t; }, V = [], ecrit = L => { L.forEach((v, k) => { $('lc-num').elements['f' + k].value = String(v); }); $('lc-num').querySelector('.lc-suite').click(); };
      ouvre('r2', 'moteurs'); LC.dire = ''; clic('#lc-fiche .lc-opt[data-opt="1"]'); V.push(/^Pas tout à fait\. La bonne réponse/.test(lu())); clic('#lc-essai'); [90, -90].forEach((x, i) => { const e = $('bd-q-' + i); e.value = x; ['input', 'change'].forEach(t => e.dispatchEvent(new Event(t, { bubbles: true }))); }); refresh();
      lcDireTic(); V.push(st().done && !LC.dit.textContent); LC.bouge = 0; UI.gl = {}; lcDireTic(); V.push(!LC.dit.textContent); UI.gl = null; V.push(/^Réussi\. À retenir : MGD/.test(lu()));
      ouvre('r2', 'jacobienne'); repond(); lu(); ecrit([9999, 9999]); V.push(/^0 sur 2\. Reprends ẋ et ẏ\.$/.test(lu())); ecrit(lecon().num.f.map(f => fr(f.v(st().tir), 1))); V.push(/^Calcul juste\. Passe à l’essai/.test(lu()));
      MSR.r2 = { moteurs: 0 }; msGoto(cur, MISSIONS.r2.length); refresh(); clic('#lc-revoir'); clic('#lc-fiche .lc-opt[data-opt="0"]'); V.push(lu() === 'Exact.'); REV = null; V.push(LC.dit.getAttribute('role') === 'status' && LC.dit.isConnected && qsa('#lc-fiche [aria-live="polite"], #lc-fiche [role="status"]').length === 0);
      add('Leçons : question, calcul et geste jugés s’annoncent, en une phrase, une fois le réglage fini', V.every(Boolean), V.join(', ')); }
    { // Clavier : le bouton qu'on vient d'activer disparaît, la place reste sur la première chose utile
      const ici = () => document.activeElement, V = []; ouvre('r2', 'moteurs'); clic('#lc-fiche .lc-opt[data-opt="0"]'); V.push(ici().id === 'lc-essai'); clic('#lc-essai'); V.push(ici().className === 'lc-tache'); clic('#lc-indice'); V.push(ici().className === 'lc-indice'); clic('#lc-passer'); V.push(ici().name === 'f0');
      ouvre('r2', 'jacobienne'); repond(); V.push(ici().name === 'f0'); lecon().num.f.forEach((f, k) => { $('lc-num').elements['f' + k].value = fr(f.v(st().tir), 1); }); $('lc-num').querySelector('.lc-suite').click(); V.push(ici().className === 'lc-tache'); add('Leçons : le clavier garde sa place d’une étape à l’autre', V.every(Boolean), V.join(', ')); }
    { // Textes : plus de renvoi à une figure que la leçon ne montre pas, ni de pupitre « à droite » sur téléphone
      const ko = ROBOTS.flatMap(R => MISSIONS[R.id].filter(m => { const t = [m.k, m.task, m.hint, m.learn, m.ask && m.ask.q, m.ask && m.ask.why].join(' '); return /Plan des angles/.test(t) || /à droite/.test(t.replace(/<span class="lc-large">[^<]*<\/span><span class="lc-etroit">[^<]*<\/span>/g, '')) && /pup/.test(m.pan || ''); }).map(m => R.id + ' ' + m.id));
      add('Leçons : les textes ne renvoient qu’à ce que l’élève a sous les yeux', !ko.length, ko.join(', ')); }
  } finally {
    window.requestAnimationFrame = rq; playing = null; JOG.dir = null; Object.assign(JOG, S.jog); T.dt = S.dt; schema = S.sc; calcOpen = S.co; showWS = false; LC.tout = '';
    if (UI.ecran === 'lecons') ecranSet('piloter'); oter(LAWS); Object.assign(LAWS, JSON.parse(S.law)); applyLaw(); profile = S.prof;
    const ms = JSON.parse(S.ms); ROBOTS.forEach((R, i) => { Object.assign(MS[R.id], { grabbed: false, numOk: false, numTry: 0, numBad: null, numVals: null, tir: null }, ms[R.id]); MSF[R.id] = new Set(S.fait[i]); R.poses = S.poses[i]; R.traces = S.traces[i]; R.msg = null; }); msRepLire(JSON.parse(S.rep));
    K.forEach((k, i) => { try { if (S.cle[i] === null) localStorage.removeItem(k); else localStorage.setItem(k, S.cle[i]); } catch (e) {} });
    [UI.carte, UI.qi, UI.xk] = S.ui; resetPiece(); LC.plie = S.plie; LC.agi = S.agi; remettre(); ecranSet(S.e); refresh(); if (charge) voile.classList.remove('fin');
  }
});
