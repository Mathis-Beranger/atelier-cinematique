// =====================================================================
// 13 sexies. Compte rendu de l'élève, postes réussis avec l'exemple, « Nouvel élève »
// =====================================================================
// « Mon compte rendu » (menu Plus, recherche, tout bouton [data-cr]) : une feuille que l'élève imprime ou enregistre en PDF pour son professeur. Rien n'est envoyé.
// crLit() relève le travail gardé dans ce navigateur : leçons (MSF), réponses (MSR), calculs à la main (MSN), postes (WK_DONE, WK_COMMENT) et programmes (PRG_MEM) ;
// crHTML() en fait la feuille, la même à l'écran (#cr-f, dans la fenêtre #cr) et sur le papier (#cr-papier, montré seulement à l'impression, 23_compte_rendu.css).
// Tout ce que l'élève a écrit (nom, réponses) passe par crTxt avant d'entrer dans la page.
const crTxt = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const crPl = (n, un, des) => `${n} ${n > 1 ? des : un}`;
// L'énoncé de chaque calcul en une ligne, avec ses valeurs tirées (07_lecons.js, tire). Une leçon à calcul de plus : l'ajouter ici (contrôlé par ?test)
const CR_CALC = {
  r2: {
    mgd: v => `Place de la pointe pour θ₁ = ${msD(v.a)}°, θ₂ = ${msD(v.b)}° ?`,
    reperes: v => `Trou en (${v.u} ; ${v.v}) d’une plaque posée en (${v.ox} ; ${v.oy}) et tournée de ${v.a}° : où est-il, vu de la base ?`,
    mgi: v => `Les deux postures pour x = ${msD(v.x)}, y = ${msD(v.y)} mm ?`,
    jacobienne: v => `Vitesse de la pointe à θ₁ = ${v.q1}°, θ₂ = ${v.q2}°, moteur 2 seul à 1 rad/s ?`,
    dynamique: v => `Couple de l’axe 1 pour une charge de ${msD(v.m)} kg, à ${v.acc} rad/s² ?`,
  },
  scara: { mgi: v => `d₃ et q₄ pour q₁ = ${msD(v.q1)}°, q₂ = ${msD(v.q2)}°, Z = ${v.z} mm, φ = ${msD(v.phi)}° ?` },
  r6: { 'centre-poignet': v => `Centre W du poignet pour P = ${msTriplet(v.p)} mm, a = ${msTriplet(DIR_W[v.d].a)} ?` },
  delta: { 'mgi-bras': v => `D et les deux θ₁ d’un bras, plateforme au centre à Z = ${frInt(v.z)} mm ?` },
};
const CR_AIDE = ['aucune', 'la démarche', 'la formule'];
// Groupes de leçons, du plus utile au professeur au moins utile : même classement que le bilan d'un parcours (lcBilanHTML, 13_ecran_lecons.js)
const CR_G = [['À revoir', LC_REVOIR], ['Juste du premier coup', LC_COCHE], ['Juste après révision', LC_COCHE], ['Faites, sans question', LC_COCHE], ['Pas encore faites', '']];
// Programme en mémoire d'un poste (ou 'libre'), sans rien changer à ce que l'élève a sous les yeux
function crProg(R, k) { const n = R.ptN[k], P = R.progs[k] || prgLire(R, k); if (n === undefined) delete R.ptN[k]; else R.ptN[k] = n; return P; }
const crLignes = P => P.map(L => L.p ? { k: L.k, nom: L.p.name, x: L.p.op } : { k: L.k });
function crLit() {
  return ROBOTS.map(R => {
    const L = MISSIONS[R.id], F = MSF[R.id], N = MSR[R.id], G = CR_G.map(() => []);
    L.forEach((m, i) => G[N[m.id] === 0 ? 0 : !F.has(i) ? 4 : N[m.id] === 1 ? 1 : N[m.id] === 2 ? 2 : 3].push({ i, t: lcTexte(m.t) + (N[m.id] === 0 && (MSN[R.id][m.id] || {}).ok ? ' (juste ensuite)' : '') }));
    const C = L.map((m, i) => {
      const x = m.num && MSN[R.id][m.id]; if (!x) return null; let q = ''; const st = { tir: x.v || {} };
      const f = m.num.f.map((f, k) => { let ok = false; try { ok = Math.abs(parseNum(x.r[k]) - msV(f.v, st)) <= f.tol; } catch (e) {} return { l: f.l, u: f.u, r: String(x.r[k] === undefined ? '' : x.r[k]).slice(0, 24), ok }; });
      try { q = CR_CALC[R.id][m.id](st.tir).replace(/ (?=[?;:=]|(mm|kg|rad)\b)|(?<==) /g, '\u00a0'); } catch (e) {} if (!q || /undefined|NaN|Infinity/.test(q)) q = lcTexte(m.t);      // valeurs illisibles (mémoire abîmée) : le nom de la leçon
      return { i, q, f, n: x.n, a: CR_AIDE[x.a] || CR_AIDE[0], ok: !!x.ok };
    }).filter(Boolean);
    const P = WORKS[R.id].map(d => {
      const fait = wkFait(R, d.id), c = fait && wkComment(R, d.id) || null, p = { t: d.title, tool: d.tool, fait, ex: wkEx(R, d.id), c, l: c && c.l || [] };
      if (!fait) { const Q = crProg(R, d.id); p.exl = prgExemple(R, d, Q); if (!p.exl) p.l = crLignes(Q); } return p;
    });
    const libre = crLignes(crProg(R, 'libre')), rep = L.filter(m => (m.ask || m.num) && N[m.id] !== undefined), nf = P.filter(p => p.fait).length;
    return { R, G, C, P, libre, nl: L.length, faites: L.filter((m, i) => F.has(i)).length, nq: rep.length, un: rep.filter(m => N[m.id] === 1).length, justes: C.filter(c => c.ok).length, seul: C.filter(c => c.ok && c.a === CR_AIDE[0]).length, nf, nx: P.filter(p => p.ex).length,
      vide: !F.size && !rep.length && !C.length && !nf && !libre.length && !P.some(p => p.l.length || p.exl) };
  });
}
// Le programme, court : un mouvement par ligne, avec l'action de l'outil qui le suit (« 2 MoveL P2 (300 ; 80), colle ON »). Les numéros sont ceux du pupitre, les coordonnées dans son ordre (ordOf) ;
// les angles ne sont écrits que s'ils changent d'un point au suivant.
const crPoint = (R, x, av) => { const L = [...ordOf(R, R.ops).map(i => [x[i], R.ops[i].unit, av && av[i]]), ...(R.redundant ? [[x[2], '°', av && av[2]]] : [])].map(([v, u, w]) => [frInt(v || 0) + (u === '°' ? '°' : ''), u, w === undefined || w === null ? '' : frInt(w) + (u === '°' ? '°' : '')]), tourne = L.some(([t, u, w]) => u === '°' && t !== w); return `(${L.filter(p => p[1] !== '°' || tourne).map(p => p[0]).join('\u202f;\u00a0')})`; };
function crProgHTML(R, tool, l) {
  const t = TOOLS[tool] || {}, acte = L => { const a = (L.k === 'G' ? t.on : t.off) || (L.k === 'G' ? 'marche' : 'arrêt'); return a[0].toLowerCase() + a.slice(1); }, H = []; let av = null;
  l.forEach((L, i) => { if (L.x) { H.push([i + 1, `<b>Move${L.k} ${crTxt(L.nom)}</b> ${crPoint(R, L.x, av)}`]); av = L.x; } else if (H.length) { const h = H[H.length - 1], a = acte(L), k = a.lastIndexOf(' ') + 1; h[1] += ', ' + (k && / ON$/.test(h[1]) && h[1].endsWith(', ' + a.slice(0, k) + 'ON') ? a.slice(k) : a); } else H.push([i + 1, acte(L)]); });
  return H.length ? `<ol class="cr-prg ${R.id}">${H.map(([n, h]) => `<li><i>${n}</i>${h}</li>`).join('')}</ol>` : '';
}
const crNom = () => ELEVE.nom.trim();
const crJour = (o = { day: 'numeric', month: 'long', year: 'numeric' }) => new Date().toLocaleDateString('fr-FR', o);
function crPosteHTML(R, p, i) {
  const c = p.c, T = c && c.T ? `, cycle de ${fr(c.T, 1)} s` : '';
  const dit = p.ex ? `Réussi avec l’exemple${c.m ? ', fini à la main' : T}` : !p.fait ? p.exl ? 'Pas encore réussi. Exemple chargé.' : p.l.length ? `Pas encore réussi. Programme en cours, ${crPl(p.l.length, 'ligne', 'lignes')}.` : 'Pas encore réussi'
    : !c ? 'Réussi' : c.m ? 'Réussi seul, fini à la main' : `Réussi seul${T}`;
  return `<div class="cr-poste${p.fait ? '' : ' non'}"><p><b>${i === undefined ? p.t : `Poste ${i + 1}. ${p.t}`}</b> <span>${p.fait ? LC_COCHE : ''}${dit}</span></p>${crProgHTML(R, p.tool, p.l)}</div>`;
}
function crRobotHTML(D) {
  const { R, G, C, P } = D, le = x => `<span>${x.i + 1}.\u00a0${x.t}</span>`, rienP = p => !p.fait && !p.l.length && !p.exl, reste = P.map((p, i) => rienP(p) ? `<i>Poste\u00a0${i + 1}. ${p.t}</i>` : '').filter(Boolean), lecons = D.faites || D.nq;
  let h = `<section class="cr-rob"><h2>${R.name}</h2>`;
  if (lecons) h += `<table class="cr-lec" aria-label="Leçons"><tbody>${G.map((g, i) => g.length ? `<tr class="g${i}"><th scope="row">${CR_G[i][1]}${CR_G[i][0]}</th><td>${g.length}</td><td>${g.map(le).join(' ')}</td></tr>` : '').join('')}</tbody></table>`;
  if (C.length) h += `<table class="cr-calc"><thead><tr><th scope="col">Calculs à la main</th><th scope="col">Réponse écrite</th><th scope="col">Résultat</th><th scope="col">Essais</th><th scope="col">Aide</th></tr></thead><tbody>${C.map(c =>
    `<tr><td>${c.i + 1}.\u00a0${c.q}</td><td>${c.f.map(f => `<span class="${f.ok ? 'ok' : 'non'}">${f.l} = ${f.r.trim() ? crTxt(f.r) + (f.u === '°' ? '' : '\u00a0') + f.u : '…'}\u00a0${f.ok ? LC_COCHE : LC_CROIX}<i class="vh">${f.ok ? 'juste' : 'faux'}</i></span>`).join(' ')}</td><td><b>${c.ok ? 'Juste' : 'Faux'}</b></td><td data-t="Essais">${c.n}</td><td data-t="Aide">${c.a}</td></tr>`).join('')}</tbody></table>`;
  if (D.nf || P.some(p => p.l.length || p.exl)) h += `<div class="cr-postes" role="group" aria-label="Postes">${P.map((p, i) => rienP(p) ? '' : crPosteHTML(R, p, i)).join('')}${reste.length ? `<div class="cr-poste non"><p><b>${reste.length > 1 ? 'Pas encore réussis' : 'Pas encore réussi'}</b> <span>${reste.join(' ')}</span></p></div>` : ''}</div>`;
  if (D.libre.length) h += `<div class="cr-poste"><p><b>Programme sans poste</b> <span>${crPl(D.libre.length, 'ligne', 'lignes')}</span></p>${crProgHTML(R, R.tool0, D.libre)}</div>`;
  return h + '</section>';
}
// La feuille. En tête, ce qu'un professeur cherche d'abord : le total en quatre nombres, puis une ligne par robot commencé ; le détail suit. Un robot sans travail tient dans la dernière phrase.
function crHTML(L = crLit()) {
  const V = L.filter(D => !D.vide), s = k => V.reduce((n, D) => n + D[k], 0), nc = V.reduce((n, D) => n + D.C.length, 0), rien = L.filter(D => D.vide).map(D => D.R.name), nom = crNom();
  const tete = `<header class="cr-tete"><div><h1>Compte rendu</h1><p>Atelier cinématique</p></div><div class="cr-id"><p>Nom : <b class="cr-qui${nom ? '' : ' blanc'}">${crTxt(nom)}</b></p><p>${crJour()}</p></div></header>`;
  if (!V.length) return tete + '<p class="cr-rien">Rien à montrer pour l’instant. Fais une leçon ou un poste, puis reviens ici.</p>';
  const corps = V.map(crRobotHTML).join(''), dont = (x, t) => x ? `, dont ${x} ${t}` : '', case4 = (n, t) => `<li><b>${n}</b><span>${t}</span></li>`;
  return tete + `<ul class="cr-bande">${case4(s('faites'), s('faites') > 1 ? 'leçons faites' : 'leçon faite')}${case4(s('nq') ? `${s('un')} sur ${s('nq')}` : 0, s('un') > 1 || !s('nq') ? 'réponses justes du premier coup' : 'réponse juste du premier coup')}${case4(nc ? `${s('justes')} sur ${nc}` : 0, `${s('justes') > 1 ? 'calculs justes' : 'calcul juste'}${dont(s('seul'), 'sans aide')}`)}${case4(s('nf'), `${s('nf') > 1 ? 'postes réussis' : 'poste réussi'}${dont(s('nx'), 'avec l’exemple')}`)}</ul>
    <table class="cr-syn"><thead><tr><th scope="col">Robot</th><th scope="col">Leçons faites</th><th scope="col">Justes du premier coup</th><th scope="col">À revoir</th><th scope="col">Calculs justes</th><th scope="col">Postes réussis</th></tr></thead><tbody>${V.map(D =>
      `<tr><th scope="row">${D.R.name}</th><td data-t="Leçons faites">${D.faites} sur ${D.nl}</td><td data-t="Justes du premier coup">${D.nq ? `${D.un} sur ${D.nq}` : '–'}</td><td data-t="À revoir">${D.nq ? D.G[0].length : '–'}</td><td data-t="Calculs justes">${D.C.length ? `${D.justes} sur ${D.C.length}` : '–'}</td><td data-t="Postes réussis">${D.nf} sur ${D.P.length}${dont(D.nx, 'avec l’exemple')}</td></tr>`).join('')}</tbody></table>
    ${rien.length ? `<p class="cr-reste">Pas encore commencé : ${lcListe(rien)}.</p>` : ''}${corps}
    <footer class="cr-pied"><p><b>Relevé fait par l’atelier</b>, dans le navigateur de l’élève. Il peut être effacé ou modifié : ce n’est pas une preuve.</p><p><b>Juste du premier coup</b> : première réponse, ou premier essai du calcul. <b>À revoir</b> : ratée, pas encore refaite au bilan.
    <b>Réussi avec l’exemple</b> : programme exemple joué tel quel. <b>Réussi seul</b> : avec un autre programme, écrit par l’élève ou tiré de l’exemple.${/cr-prg/.test(corps) ? ' <b>Points des programmes</b> : l’outil en mm (X ; Y, puis Z), puis ses angles, écrits quand ils changent (φ, ou Rx ; Ry ; Rz).' : ''}</p></footer>`;
}
// ---------- La fenêtre, l'impression ----------
const CR_FERME = '<svg aria-hidden="true" width="19" height="19" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l10 10M16 6L6 16"/></svg>';
function crRendre() {
  const L = crLit(), h = crHTML(L); $('cr-f').innerHTML = $('cr-papier').innerHTML = h; $('cr-imp').disabled = L.every(D => D.vide); crNomme();
}
// Le nom, dans la feuille et au pied de chaque page imprimée (Chrome et Edge ; ailleurs, le pied de page du navigateur)
function crNomme() {
  const n = crNom(), css = n.replace(/[^\p{L}\p{N} .-]/gu, c => `\\${c.codePointAt(0).toString(16)} `);
  qsa('.cr-qui').forEach(e => { e.textContent = n; e.classList.toggle('blanc', !n); });
  $('cr-page').textContent = `@page compte{size:A4 portrait;margin:10mm 12mm 13mm;@bottom-left{content:"${css}";font:8pt Inter,system-ui,sans-serif;color:#000}@bottom-right{content:"Page " counter(page) " sur " counter(pages);font:8pt Inter,system-ui,sans-serif;color:#000}}`;
}
function crOuvre() {
  if ($('cr').open) return; qsa('dialog[open]').forEach(d => d.close()); $('settings').open = false;
  document.documentElement.classList.add('cr-on'); $('cr-nom').value = ELEVE.nom; crRendre(); $('cr').showModal(); $('cr').querySelector('.cr-corps').scrollTop = 0;
  (crNom() || matchMedia('(pointer:coarse)').matches ? $('cr-imp').disabled ? $('cr-x') : $('cr-imp') : $('cr-nom')).focus({ preventScroll: true });
}
// Une fenêtre ouverte depuis le menu Plus, refermé entre-temps : le clavier revient au bouton du menu
const crClavier = () => { const a = document.activeElement; if (!a || a === document.body || !a.getClientRects().length) $('settings').querySelector('summary').focus({ preventScroll: true }); };
// ---------- Nouvel élève ----------
// Clés du navigateur. Le travail, et ce que l'élève a choisi pour lui, partent ; les réglages de l'ordinateur restent.
//  - Travail (memTravail, MEM.K) : leçons (atelier2-ms, -ms-fait, -ms-ordre), réponses (-ms-rep), calculs (-ms-calc), postes (-wk, -wk-comment), programmes (-prog), repère « Le mien » (-uframe), nom (-eleve).
//  - Choix de l'élève, remis à l'origine : loi de vitesse (-law, elle change les temps de cycle), niveau des formules (-level), panneau Montrer (-montrer), étiquettes (-labels), télécommande (-pad), onglet du pupitre (-ptab), robot affiché (-tab).
//  - Ordinateur, gardés : qualité (-quality), thème (-theme), décor (-decor), Projection (-cards), raccourcis à une touche (-touches).
const NEUF_CHOIX = ['law', 'level', 'montrer', 'labels', 'pad', 'ptab', 'tab'].map(k => 'atelier2-' + k), NEUF_GARDE = ['quality', 'theme', 'decor', 'cards', 'touches'].map(k => 'atelier2-' + k);
// Ce que cet onglet a en mémoire. ailleurs : le nouvel élève a été choisi dans un autre onglet ; la scène attend alors la fin du geste en cours (memAutre est appelé au milieu d'un enregistrement)
function eleveOublie(ailleurs) {
  REV = null; msRelire({}, {}, {}); [MEM_REPONSES, MEM_CALCULS, MEM_POSTES, MEM_COMMENT, MEM_REPERES].forEach(K => K.pose({}));
  [PRG_MEM, MS_TIR, LAWS].forEach(o => Object.keys(o).forEach(k => delete o[k])); applyLaw(); profile = 'trap'; if (LCS.loi) Object.assign(LCS.loi, { prof: 'trap', txt: '{}', mem: null });
  ROBOTS.forEach(R => { Object.assign(R, { progs: {}, ptN: {}, prgHist: {}, prgMsg: null, prgChrono: null, prgBad: -1, played: {}, optimDone: false }); R.prgVer++; });
  level = 'lycee'; LBL = 'essentielles'; ptab = 'pilot'; Object.assign(PD, { variant: 'pave', frame: 'base', speed: 0.35, open: true, teach: null, tp: [], key: '' }); if (PD.lecon) PD.lecon.frame = 'base';
  Object.assign(VUE, { pos: true, ang: true, num: true, base: false, axes: false, outil: false, rep: 'T' }); VUE.n++; UI.trace = true;
  Object.values(MEM.K).forEach(memCale);
  if (!ailleurs) eleveScene(); else setTimeout(() => { if (!window.atelierPret) return; eleveScene(); if ($('neuf').open) $('neuf').close(); if ($('cr').open) $('cr').close(); if (!$('neuf-dit')) memPhrase('neuf-dit', '<b>Nouvel élève.</b> Le travail d’avant a été effacé depuis un autre onglet.', [['Compris', () => {}]]); }, 0);
}
// Ce qui est à l'écran : tout ce qu'un élève peut avoir laissé ouvert ou réglé, sur les cinq robots
function eleveScene() {
  if (INSP.on || INSP.attend) { INSP.suivre = false; inspClose(); } if (playing) { if (playing.prog) prgStop(playing.R); else playing = null; }
  guideClose(); BD.next = []; essaiCur = null; NULLRUN = null; Object.assign(JOG, { dir: null, v: 100, meth: 'exact', lam: 40, nul: false, info: null, seen: {} });
  ecranSet('piloter'); refresh();                              // sortir des Leçons rend ce que la leçon avait mis de côté (repère, loi de vitesse), déjà vidé
  calcOpen = curvesOpen = qpOpen = jogOpen = parOpen = prgOpen = showWS = false; chartMode = 'live'; lawKind = 'L'; ellSet(false); $('wsbtn').setAttribute('aria-pressed', false); aspectSet('robot'); lblSync();
  document.body.classList.remove('seul'); $('seulbtn').setAttribute('aria-pressed', false); padShow(false); panelShow(false); prgSet(false);
  ROBOTS.forEach(R => {
    if (R.wk) wkClose(R); Object.values(R.wkState).forEach(W => Object.assign(W, wkFresh(W.def), { neuf: true, dits: null }));      // le décor des postes déjà dessinés reste, leurs pièces reviennent au départ
    if (R.params && !R.sameParams(R.getParams(), R.origin)) applyParams(R, { ...R.origin }); if (R.cut !== undefined) R.cut = { r6: 400, delta: -650 }[R.id];
    Object.assign(R, { pDraft: null, pErr: null, estop: false, err: null, msg: null, redMsg: null, hitStop: null, gripMsg: null, gripFx: null, grip: 0, gripV: 0, wkRan: null, wkGoals: [], poses: [], traces: [], seg: 0, ghostQ: null, mode: 'joint', qv: null });
    R.rec.length = 0; poserQ(R, R.q0); if (R.trGroup) bdTrClear(R);
  });
  resetPiece(); LC.agi = PG.agi = CB.vu = false; LC.plie = null; LC.tout = LC.cle = LC.lst = LC.lec = ''; PG.vue = ''; Object.assign(CB, { sel: 'J', courbe: 'eca', lent: true, key: '' }); Object.assign(UI, { carte: 'calc', wkVu: null }); msKey = ''; T.dragged = false;
  BD.key = ''; selectRobot('r2'); if (T.op) goView('iso', true);      // BD.key : panneaux refaits, « Commence ici » compris
}
// Le bouton « Tout effacer ». Le nouveau numéro d'abord : un autre onglet qui enregistre au même instant oublie son travail au lieu de l'écrire par-dessus.
// Le travail est remplacé par du vide, pas retiré : une valeur retirée veut dire « effacée à la main », et les onglets la remettraient (memSave).
function eleveNeuf() {
  const n = ELEVE.n; MEM_ELEVE.pose({ n: Date.now().toString(36) + Math.random().toString(36).slice(2, 8) }); if (!MEM.K['atelier2-eleve'].ecrire(MEM_ELEVE.lit())) MEM_ELEVE.pose({ n });      // rien ne s'écrit : garder l'ancien numéro, sinon le prochain enregistrement croirait à un autre élève
  eleveOublie();
  Object.values(MEM.K).forEach(K => { K.ecrire(memCopie(K.lit())); memCale(K); }); try { NEUF_CHOIX.forEach(k => localStorage.removeItem(k)); } catch (e) {}
}
// Ce qui sera perdu, en clair
function neufPerdu() {
  const L = crLit(), s = f => L.reduce((n, D) => n + f(D), 0), lec = s(D => D.faites), cal = s(D => D.C.length), po = s(D => D.nf), nr = s(D => D.nq);
  const pg = Object.values(PRG_MEM).reduce((n, o) => n + Object.keys(o).length, 0), nom = crNom();
  return [lec && crPl(lec, 'leçon faite', 'leçons faites'), nr && crPl(nr, 'réponse', 'réponses'), cal && crPl(cal, 'calcul à la main', 'calculs à la main'), po && crPl(po, 'poste réussi', 'postes réussis'), pg && crPl(pg, 'programme', 'programmes'),
    Object.keys(MEM_REPERES.lit()).length && 'le repère « Le mien »', nom && `le nom « ${crTxt(nom)} »`].filter(Boolean);
}
function neufOuvre() {
  if ($('neuf').open) return; qsa('dialog[open]').forEach(d => d.close()); $('settings').open = false; const P = neufPerdu(), d = $('neuf');
  d.innerHTML = `<h2 id="neuf-t">Nouvel élève ?</h2><div id="neuf-d">${P.length ? `<p>Ce travail sera effacé de ce navigateur, sans retour possible :</p><ul>${P.map(t => `<li>${t}</li>`).join('')}</ul>` : '<p>Aucun travail n’est enregistré ici. Les robots et les panneaux reviendront au départ.</p>'}<p class="neuf-n">Les réglages de l’ordinateur restent : qualité, décor, mode sombre, Projection, raccourcis.</p></div>
    ${P.length ? '<button type="button" class="lc-autre large" id="neuf-cr">Voir d’abord mon compte rendu</button>' : ''}<div class="neuf-b"><button type="button" class="lc-autre" id="neuf-non">Annuler</button><button type="button" class="lc-autre" id="neuf-oui">${P.length ? 'Tout effacer' : 'Recommencer'}</button></div>`;
  d.showModal(); $('neuf-non').focus({ preventScroll: true });      // Entrée par réflexe n'efface rien
}
{
  const mk = (tag, id, cls, h, lu) => { const e = document.createElement(tag); e.id = id; e.className = cls; e.innerHTML = h; if (lu) e.setAttribute('aria-labelledby', lu); document.body.appendChild(e); return e; };
  const d = mk('dialog', 'cr', 'cr', `<header class="cr-h"><h2 id="cr-t">Mon compte rendu</h2><button type="button" class="ico petit" id="cr-x" aria-label="Fermer" title="Fermer">${CR_FERME}</button>
    <label class="cr-l" for="cr-nom">Ton nom <small>Facultatif. Il reste dans ce navigateur.</small></label><input type="text" id="cr-nom" maxlength="60" autocomplete="off" spellcheck="false"><button type="button" class="lc-suite" id="cr-imp">Imprimer ou enregistrer en PDF</button>
    <p class="cr-aide">Pour un PDF : dans la fenêtre d’impression, choisis « Enregistrer au format PDF » à la place de l’imprimante. Rien n’est envoyé sur Internet.</p></header>
    <div class="cr-corps" tabindex="0" role="region" aria-label="Aperçu de la feuille"><article class="cr-f" id="cr-f"></article></div>`, 'cr-t');
  mk('div', 'cr-papier', 'cr-f', ''); const pg = document.createElement('style'); pg.id = 'cr-page'; document.head.appendChild(pg);
  const n = mk('dialog', 'neuf', 'neuf', '', 'neuf-t'); n.setAttribute('role', 'alertdialog'); n.setAttribute('aria-describedby', 'neuf-d');
  document.addEventListener('click', e => { if (e.target.closest('#crbtn,[data-cr]')) crOuvre(); else if (e.target.closest('#neufbtn')) neufOuvre(); });
  const range = () => { document.documentElement.classList.remove('cr-on'); $('cr-papier').innerHTML = ''; crClavier(); };      // fermée (bouton, Échap, adresse) : la page s'imprime de nouveau comme avant
  d.addEventListener('close', range);
  d.addEventListener('click', e => { if (e.target.closest('#cr-x')) { d.close(); range(); } else if (e.target.closest('#cr-imp')) window.print(); });
  $('cr-nom').addEventListener('input', e => { ELEVE.nom = e.target.value; crNomme(); memSave('atelier2-eleve'); });
  n.addEventListener('close', crClavier);
  n.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; if (b.id === 'neuf-cr') { n.close(); crOuvre(); return; } if (b.id !== 'neuf-oui') { n.close(); return; }
    eleveNeuf(); n.innerHTML = '<h2 id="neuf-t">C’est fait</h2><div id="neuf-d"><p>L’atelier est comme au premier jour, prêt pour un nouvel élève.</p></div><div class="neuf-b"><button type="button" class="lc-suite" id="neuf-fin">Commencer</button></div>'; $('neuf-fin').focus({ preventScroll: true });
  });
  // Le nom du fichier PDF proposé par le navigateur est le titre de la page : le temps de l'impression, « Compte rendu Léa Martin 2026-12-24 »
  let titre = null; const rends = () => { if (titre !== null) { document.title = titre; titre = null; } };
  window.addEventListener('beforeprint', () => { if (!d.open) return; rends(); titre = document.title; document.title = ['Compte rendu', crNom().replace(/[\\/:*?"<>|]/g, ' '), crJour({ year: 'numeric', month: '2-digit', day: '2-digit' }).split('/').reverse().join('-')].filter(Boolean).join(' '); });
  window.addEventListener('afterprint', rends);
  window.addEventListener('storage', e => { if (d.open && MEM.K[e.key]) { if (document.activeElement !== $('cr-nom')) $('cr-nom').value = ELEVE.nom; crRendre(); } });      // travail continué dans un autre onglet
}
// ---------- Tests (?test) ----------
// La feuille dit exactement le travail fait : comptes, groupes, énoncé et réponses d'un calcul, poste et programme ; ce qu'écrit l'élève s'affiche tel quel ; sans travail, une phrase
TESTS_ECRAN.push(add => {
  const rendre = memPhoto(), remettre = selfTestEtat(), e0 = UI.ecran, MS0 = JSON.stringify(MS), T = h => { const d = document.createElement('div'); d.innerHTML = h; return d; }, txt = e => e.textContent.replace(/\s+/g, ' ').trim(), ko = [], veut = (nom, a, b) => { if (a !== b) ko.push(`${nom} : « ${a} » au lieu de « ${b} »`); };
  try {
    ROBOTS.forEach(R => { MSF[R.id] = new Set(); MSR[R.id] = {}; MSN[R.id] = {}; R.progs = {}; R.ptN = {}; }); [WK_DONE, WK_COMMENT, PRG_MEM].forEach(o => Object.keys(o).forEach(k => delete o[k])); ELEVE.nom = '';
    add('Compte rendu : sans travail, une phrase et rien à imprimer', crLit().every(D => D.vide) && /Rien à montrer/.test(crHTML()) && !/cr-syn|cr-rob/.test(crHTML()), '');
    // Un élève connu : 2R, quatre leçons sur quatorze, trois réponses, deux calculs ; SCARA, un poste avec l'exemple ; Delta, un programme en cours
    const k = id => MISSIONS.r2.findIndex(m => m.id === id), n = MISSIONS.r2.length; ['moteurs', 'mgd', 'cible', 'mgi-auto'].forEach(id => MSF.r2.add(k(id))); Object.assign(MSR.r2, { moteurs: 1, mgd: 0, 'mgi-auto': 2, mgi: 0 });
    MSN.r2 = { mgd: { v: { a: 30, b: 60 }, r: ['173,2', '250'], n: 2, a: 1, ok: true }, mgi: { v: { x: 150, y: 200 }, r: ['90', '<img src=x onerror=alert(1)>', '', '90'], n: 3, a: 2, ok: false } };
    WK_DONE.r2 = ['colle']; WK_COMMENT.r2 = { colle: { e: 0, T: 8.42, l: [{ k: 'J', nom: 'P1', x: [150, -60] }, { k: 'G' }, { k: 'L', nom: 'P2', x: [300, -60] }, { k: 'O' }] } }; WK_DONE.scara = ['vissage', 'etui']; WK_COMMENT.scara = { vissage: { e: 1, T: 7.3 } };
    PRG_MEM.delta = { chocolats: { n: 1, l: [{ k: 'J', q: DELTA.q0.slice(), nom: 'P1' }, { k: 'G' }] } }; ELEVE.nom = '<b>Zoé</b> & "Léo"';
    const h = crHTML(), d = T(h), li = [...d.querySelectorAll('.cr-bande li')].map(txt), tr = s => [...d.querySelectorAll(s + ' tbody tr')].map(r => [...r.children].map(txt).join(' | ')), P = [...d.querySelectorAll('.cr-poste>p')].map(txt);
    veut('nom', d.querySelector('.cr-qui').textContent, ELEVE.nom); veut('balises de l’élève', d.querySelectorAll('.cr-qui *,img,script').length, 0);
    veut('bande', li.join(' / '), '4leçons faites / 1 sur 4réponse juste du premier coup / 1 sur 2calcul juste / 3postes réussis, dont 1 avec l’exemple');
    veut('synthèse', tr('.cr-syn').join(' / '), `Plan 2R | 4 sur ${n} | 1 sur 4 | 2 | 1 sur 2 | 1 sur 3 / SCARA | 0 sur 8 | – | – | – | 2 sur 3, dont 1 avec l’exemple / Delta | 0 sur 9 | – | – | – | 0 sur 3`);
    veut('robots sans travail', txt(d.querySelector('.cr-reste')), 'Pas encore commencé : Plan 3R et 6 axes.');
    veut('groupes', tr('.cr-lec').slice(0, 4).join(' / '), `À revoir | 2 | ${k('mgd') + 1}. Calcule le MGD à la main (juste ensuite) ${k('mgi') + 1}. Calcule le MGI à la main / Juste du premier coup | 1 | 1. Pilote les moteurs / Juste après révision | 1 | ${k('mgi-auto') + 1}. Laisse le robot calculer / Faites, sans question | 1 | ${k('cible') + 1}. Vise la cible`);
    veut('calculs', tr('.cr-calc').join(' / '), `${k('mgd') + 1}. Place de la pointe pour θ₁ = 30°, θ₂ = 60° ? | x = 173,2 mm juste y = 250 mm juste | Juste | 2 | la démarche / ${k('mgi') + 1}. Les deux postures pour x = 150, y = 200 mm ? | θ₂ coude droit = 90° juste θ₁ coude droit = <img src=x onerror=alert° faux θ₂ coude gauche = … faux θ₁ coude gauche = 90° juste | Faux | 3 | la formule`);
    veut('postes', P.join(' / '), 'Poste 1. Dépose d’un cordon de colle Réussi seul, cycle de 8,4 s / Pas encore réussis Poste 2. Chargement d’une presse Poste 3. Pâte à braser sur un circuit imprimé / Poste 1. Vissage d’un couvercle en croix Réussi avec l’exemple, cycle de 7,3 s / Poste 2. Mise en plateau depuis le convoyeur Réussi / Pas encore réussi Poste 3. Chargement d’une centrifugeuse / Poste 1. Mise en boîte de chocolats Pas encore réussi. Programme en cours, 2 lignes. / Pas encore réussis Poste 2. Tri qualité : retirer les biscuits brûlés Poste 3. Report de composants sur une carte');
    veut('programme', [...d.querySelector('.cr-prg').children].map(txt).join(' / '), '1MoveJ P1 (150 ; −60), colle ON / 3MoveL P2 (300 ; −60), colle OFF'); veut('ce n’est pas une preuve', /ce n’est pas une preuve/.test(txt(d.querySelector('.cr-pied'))), true);
    add('Compte rendu : exactement le travail fait, et le texte de l’élève affiché tel quel', !ko.length, ko.slice(0, 3).join(' ; ') || `${li.length} totaux, ${tr('.cr-calc').length} calculs, ${P.length} lignes de postes`);
    // Un angle n'est écrit que s'il change ; un énoncé pour chaque leçon à calcul, lisible quel que soit le tirage ; des valeurs perdues ne cassent rien
    const a6 = crProgHTML(R6, 'grip', [[300, 0, 400, 0, 0, 180], [300, 0, 300, 0, 0, 180], [300, 0, 300, 90, 0, 180]].map((x, i) => ({ k: 'L', nom: 'P' + (i + 1), x }))), faux = [], lu = [...T(a6).querySelectorAll('li')].map(txt).join(' / ');
    if (lu !== '1MoveL P1 (300 ; 0 ; 400 ; 180° ; 0° ; 0°) / 2MoveL P2 (300 ; 0 ; 300) / 3MoveL P3 (300 ; 0 ; 300 ; 180° ; 0° ; 90°)') faux.push('angles : ' + lu);
    ROBOTS.forEach(R => MISSIONS[R.id].filter(m => m.num).forEach(m => { for (let i = 0; i < 20; i++) { let q = ''; try { q = CR_CALC[R.id][m.id](m.tire()); } catch (e) {} if (!/ \?$/.test(q) || /undefined|NaN|<|>/.test(q)) { faux.push(R.id + ' ' + m.id); break; } } MSN[R.id][m.id] = { v: {}, r: ['1'], n: 1, a: 9, ok: false }; }));
    let casse = ''; try { casse = crHTML(); } catch (e) { faux.push('valeurs perdues : ' + e.message); } if (/undefined|NaN/.test(casse)) faux.push('valeurs perdues affichées');
    add('Compte rendu : un énoncé par calcul, des angles écrits quand ils changent', !faux.length, faux.join(' ; ') || ROBOTS.reduce((n, R) => n + MISSIONS[R.id].filter(m => m.num).length, 0) + ' énoncés');
  } finally { rendre(); Object.entries(JSON.parse(MS0)).forEach(([k, v]) => Object.assign(MS[k], v)); remettre(); ecranSet(e0); refresh(); }
});
// Réussi avec l'exemple, puis seul : le même poste, par les boutons de l'écran
TESTS_ECRAN.push(add => {
  const rendre = memPhoto(), remettre = selfTestEtat(), e0 = UI.ecran, R = byId.r2, hist = R.prgHist, W0 = R.wkState, vu = [], ko = [], bon = (nom, x) => { vu.push(nom); if (!x) ko.push(nom); };
  const clic = s => { const b = document.querySelector(s); if (b) b.click(); refresh(); return !!b; }, joue = () => { if (!clic('#prgrun') || !playing) return; let c = playing.t0, k = 0; while (playing && k++ < 20000) { c += 20; stepPlay(c); } playing = null; refresh(); };
  const fiche = s => $('side').querySelector(s), carte = () => $('side').querySelector('.pg-poste[data-wk="0"]'), pose = (q, nom) => { const f = R.fk(q); return { q, op: f.op.slice(), cfg: R.detectCfg(q), tip: f.tip.slice(), name: nom }; }, voile = $('voile'), couvert = !!voile && !voile.classList.contains('fin');
  try {
    if (couvert) voile.classList.add('fin');                  // sous l'écran de chargement (?test), rien ne prend le clavier
    selectRobot('r2'); if (R.wk) wkClose(R); ecranSet('programme'); R.progs = {}; R.ptN = {}; R.prgHist = {}; R.wkState = {}; [WK_DONE, WK_COMMENT].forEach(o => { delete o.r2; }); refresh();
    clic('.pg-poste[data-wk="0"]'); const def = R.wk.def, exemple = () => { const D = def.demo(Object.create(R, { q: { value: (def.q0 || R.q0).slice() } }), wkFresh(def)); return D.lines; }, bouge = (i, mm) => { const P = exemple(), p = P[i].p, r = solveIK(R, [p.op[0] + mm, p.op[1]], p.cfg, p.q); P[i].p = pose(r.q, p.name); return P; };
    bon('l’exemple est reconnu, même relu ou repris à 1 mm près', prgExemple(R, def, exemple()) && prgExemple(R, def, bouge(7, 1)));
    bon('un point à 5 mm, une ligne en moins, MoveJ pour MoveL, deux lignes échangées : ce n’est plus lui', !prgExemple(R, def, bouge(7, 5)) && !prgExemple(R, def, exemple().slice(0, -1)) && !prgExemple(R, def, exemple().map((L, i) => i === 3 ? { ...L, k: 'J' } : L)) && !prgExemple(R, def, exemple().map((L, i, A) => i === 3 ? A[4] : i === 4 ? A[3] : L)));
    { const autre = []; ROBOTS.forEach(o => WORKS[o.id].forEach(d => { const q = o.q.slice(), D = d.demo(Object.create(o, { q: { value: (d.q0 || o.q0).slice() }, wk: { value: wkFresh(d) } }), wkFresh(d)); if (!prgExemple(o, d, D.lines) || o.q.some((v, i) => v !== q[i])) autre.push(d.id); })); bon('les quinze exemples sont reconnus, sans bouger le robot' + (autre.length ? ' : ' + autre.join() : ''), !autre.length); }
    clic('#wk-demo'); joue(); const c1 = wkComment(R, 'colle'); bon('exemple joué : « Réussi avec l’exemple » dans la fiche', !!c1 && c1.e === 1 && c1.T > 1 && !c1.l && !!fiche('.pg-seul .pg-reussi.ex') && wkFait(R, 'colle'));
    bon('l’indice reste possible après l’exemple', !!$('wk-help')); clic('#wk-back');
    bon('dans la liste et le compteur', carte().classList.contains('ex') && /Réussi avec l’exemple/.test(carte().textContent) && /1 sur 3 réussis, dont 1 avec l’exemple/.test(fiche('.tete').textContent) && /avec l’exemple/.test(carte().getAttribute('aria-label')));
    clic('.pg-poste[data-wk="0"]'); $('wk-seul').focus(); clic('#wk-seul'); bon('« Essayer seul » : programme vidé, pièces remises, indice là, clavier sur l’indice', !progOf(R).length && !R.wk.bead.length && !R.wk.done && document.activeElement === $('wk-help') && wkEx(R, 'colle'));
    document.querySelector('#prgmsg [data-prgundo]').click(); refresh(); bon('« Reprendre l’exemple » le rend', prgExemple(R, def, progOf(R)));
    // Le programme de l'élève, joué sur la colle de l'exemple : ne compte pas ; pièces remises : « Réussi »
    clic('#wk-demo'); joue(); R.progs.colle = bouge(7, 20); R.prgVer++; refresh(); joue(); bon('colle de l’exemple encore là : toujours avec l’exemple, et la fiche dit quoi faire', wkEx(R, 'colle') && /remets à zéro/.test(fiche('.pg-seul').textContent));
    clic('#wk-reset'); joue(); const c2 = wkComment(R, 'colle'); bon('avec son programme : « Réussi », son temps et ses lignes', c2.e === 0 && c2.T > 1 && c2.l.length === 8 && c2.l[7].nom === 'P6' && !wkEx(R, 'colle') && !fiche('.pg-seul') && fiche('.pg-reussi').textContent === 'Réussi');
    clic('#wk-demo'); joue(); bon('l’exemple rejoué ne l’efface pas', memPareil(wkComment(R, 'colle'), c2) && fiche('.pg-reussi').textContent === 'Réussi');
    // Réussi avant ce relevé, sans détail : l'exemple rejoué n'y change rien
    delete WK_COMMENT.r2; R.wk.done = false; clic('#wk-demo'); joue(); bon('réussi avant ce relevé : reste « Réussi »', R.wk.done && !wkComment(R, 'colle') && !wkEx(R, 'colle'));
    // Deux onglets, mémoire abîmée
    { const K = MEM.K['atelier2-wk-comment'], base = { r2: { colle: { e: 1, T: 5 } } }, m = memFusion(base, { r2: { colle: { e: 0, T: 6 } } }, { r2: { colle: { e: 1, T: 5 }, pate: { e: 1 } }, r6: { tour: { e: 0, m: 1 } } }, K.n);
      bon('deux onglets : chacun garde ses postes', memPareil(m, { r2: { colle: { e: 0, T: 6 }, pate: { e: 1 } }, r6: { tour: { e: 0, m: 1 } } }));
      const L = [{ k: 'J', nom: 'P1', x: [1, 2] }, { k: 'G' }]; bon('mémoire abîmée : ce qui est bon reste', memPareil(K.net({ r2: { colle: { e: 1, T: 'x' }, presse: { e: 2 }, pate: { e: 0, T: 4, l: [...L, { k: 'J', nom: '<b>', x: [1] }] }, a: 5 }, r3: 'x', r6: { tour: { e: 0, m: 1, T: 9, l: L } } }), { r2: { colle: { e: 1 }, pate: { e: 0, T: 4 } }, r6: { tour: { e: 0, m: 1, T: 9, l: L } } })); }
    add('Postes : réussi avec l’exemple, puis seul', !ko.length, ko.join(' ; ') || vu.length + ' points');
  } finally { if (couvert) voile.classList.remove('fin'); playing = null; if (R.wk) wkClose(R); R.wkState = W0; rendre(); remettre(); R.prgHist = hist; ecranSet(e0); refresh(); }
});
// « Nouvel élève » : la confirmation, ce qui part et ce qui reste ; un onglet resté à l'élève d'avant ne ramène rien. Avec de vrais onglets et une page neuve pour comparer : outils/test_compte_rendu_scene.py
TESTS_ECRAN.push(add => {
  const rendre = memPhoto(), remettre = selfTestEtat(), e0 = UI.ecran, S = { ms: JSON.stringify(MS), prof: profile, law: { ...LAWS }, level, LBL, ptab, pd: { variant: PD.variant, frame: PD.frame, speed: PD.speed, open: PD.open }, vue: Object.fromEntries([...VUE_K, 'rep'].map(k => [k, VUE[k]])), trace: UI.trace, agi: [LC.agi, PG.agi, CB.vu, UI.agi], hist: ROBOTS.map(R => R.prgHist), poses: ROBOTS.map(R => R.poses.slice()), traces: ROBOTS.map(R => R.traces) }, ko = [], bon = (nom, x) => { if (!x) ko.push(nom); };
  const toutes = ['ms', 'ms-fait', 'ms-ordre', 'ms-rep', 'ms-calc', 'wk', 'wk-comment', 'prog', 'uframe', 'eleve'].map(k => 'atelier2-' + k), lit = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, sale = () => { MSF.r2.add(0); MSR.r2.moteurs = 1; MSN.r2.mgd = { v: { a: 30, b: 60 }, r: ['1', '2'], n: 1, a: 0, ok: false }; WK_DONE.r2 = ['colle']; WK_COMMENT.r2 = { colle: { e: 1, T: 5 } }; PRG_MEM.r2 = { libre: { n: 0, l: [{ k: 'G' }] } }; byId.scara.uframe = { o: [1, 2, 3], ax: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] }; ELEVE.nom = 'Zoé'; Object.keys(MEM.K).forEach(memSave); };
  const vide = () => crLit().every(D => D.vide) && !Object.keys(MEM_REPERES.lit()).length && !ELEVE.nom && !neufPerdu().length, voile = $('voile'), couvert = !!voile && !voile.classList.contains('fin');
  try {
    if (couvert) voile.classList.add('fin');
    bon('chaque clé est classée', [...new Set([...toutes, ...NEUF_CHOIX, ...NEUF_GARDE])].length === 22 && Object.keys(MEM.K).every(k => toutes.includes(k)));
    ROBOTS.forEach(R => { MSF[R.id] = new Set(); }); [MEM_REPONSES, MEM_CALCULS, MEM_POSTES, MEM_COMMENT, MEM_REPERES].forEach(K => K.pose({})); Object.keys(PRG_MEM).forEach(k => delete PRG_MEM[k]); sale(); const garde = {}; try { NEUF_GARDE.forEach((k, i) => { localStorage.setItem(k, k.endsWith('cards') ? '{"proj":false}' : 'essai' + i); garde[k] = lit(k); }); NEUF_CHOIX.forEach(k => localStorage.setItem(k, '{}')); } catch (e) {} LAWS.vJ = 40; applyLaw(); profile = 'tri'; level = 'sup';
    neufOuvre(); const d = $('neuf'); bon('confirmation dans la page, clavier sur « Annuler »', d.open && document.activeElement === $('neuf-non') && ['1 leçon faite', '1 réponse', '1 calcul à la main', '1 poste réussi', '1 programme', 'le repère « Le mien »', 'le nom « Zoé »'].every(t => d.textContent.includes(t)));
    $('neuf-non').click(); bon('« Annuler » ne touche à rien', !d.open && MSF.r2.has(0) && WK_DONE.r2.length === 1);
    neufOuvre(); $('neuf-cr').click(); bon('le compte rendu d’abord', !d.open && $('cr').open && /Zoé/.test($('cr-f').textContent) && $('cr-papier').innerHTML === $('cr-f').innerHTML); $('cr-x').click(); bon('compte rendu fermé : plus rien à imprimer', !$('cr').open && !$('cr-papier').innerHTML);
    neufOuvre(); const n0 = ELEVE.n; $('neuf-oui').click(); bon('tout est vide en mémoire', vide() && ELEVE.n && ELEVE.n !== n0 && !LAWS.vJ && byId.r2.law.vJ === 100 && profile === 'trap' && level === 'lycee' && UI.ecran === 'piloter' && cur.id === 'r2');
    if (lit('atelier2-eleve')) {
      bon('et dans le navigateur', NEUF_CHOIX.filter(k => k !== 'atelier2-tab').every(k => lit(k) === null) && lit('atelier2-wk') === '{}' && lit('atelier2-prog') === '{}' && !/Zoé|colle|"r2":\[0/.test(toutes.map(lit).join())); bon('les réglages de l’ordinateur restent', NEUF_GARDE.every(k => lit(k) === garde[k]));
      // L'autre onglet : encore à l'élève d'avant, il enregistre ; puis il reçoit la nouvelle
      const av = JSON.stringify(toutes.map(lit)), n1 = ELEVE.n; sale(); const sali = lit('atelier2-wk') !== '{}'; localStorage.setItem('atelier2-eleve', '{"n":"autre"}'); toutes.filter(k => k !== 'atelier2-eleve').forEach((k, i) => localStorage.setItem(k, JSON.parse(av)[i]));
      WK_DONE.r6 = ['tour']; memSave('atelier2-wk'); bon('un onglet resté à l’élève d’avant oublie au lieu d’écrire', sali && ELEVE.n === 'autre' && lit('atelier2-wk') === '{}' && vide());
      ELEVE.n = n1; MSF.r6.add(2); window.dispatchEvent(new StorageEvent('storage', { key: 'atelier2-eleve', newValue: lit('atelier2-eleve') })); bon('prévenu par l’autre onglet : il oublie aussi', vide() && ELEVE.n === 'autre');
    }
    d.close(); add('Nouvel élève : confirmé, effacé partout, réglages gardés', !ko.length, ko.join(' ; '));
  } finally {
    if (couvert) voile.classList.remove('fin'); ['neuf', 'cr'].forEach(id => { if ($(id).open) $(id).close(); }); profile = S.prof; Object.keys(LAWS).forEach(k => delete LAWS[k]); Object.assign(LAWS, S.law); applyLaw(); level = S.level; LBL = S.LBL; lblSync(); ptab = S.ptab; Object.assign(PD, S.pd); Object.assign(VUE, S.vue); VUE.n++; UI.trace = S.trace;
    rendre(); Object.entries(JSON.parse(S.ms)).forEach(([k, v]) => Object.assign(MS[k], v)); ROBOTS.forEach((R, i) => { R.prgHist = S.hist[i]; R.poses = S.poses[i]; R.traces = S.traces[i]; }); remettre(); [LC.agi, PG.agi, CB.vu, UI.agi] = S.agi; ecranSet(e0); refresh();
  }
});
// Trace des calculs à la main (MSN, 07_lecons.js) : ce que le compte rendu montre
TESTS_ECRAN.push(add => {
  const rendre = memPhoto(), R = byId.r2, k = MISSIONS.r2.findIndex(m => m.id === 'mgd'), S = { MS: { ...MS.r2 }, F: new Set(MSF.r2), REP: { ...MSR.r2 }, N: memCopie(MSN.r2), mode: R.mode, q: R.q.slice(), qv: R.qv }, vu = [];
  try {
    MSN.r2 = {}; msGoto(R, k); const v = memCopie(MS.r2.tir), juste = R2.fk([v.a, v.b]).op.slice(0, 2).map(x => fr(x, 1)), lit = () => JSON.stringify(MSN.r2.mgd);
    msCalcul(R, ['12', '']); vu.push(lit() === undefined); msCalcul(R, ['1', '2']); vu.push(MSN.r2.mgd.n === 2 && !MSN.r2.mgd.ok && MSN.r2.mgd.r.join() === '1,2');
    MS.r2.help = true; msCalcul(R, juste); const bon = lit(); vu.push(MSN.r2.mgd.ok && MSN.r2.mgd.a === 2 && MSN.r2.mgd.n === 3 && JSON.stringify(MSN.r2.mgd.v) === JSON.stringify(v) && MSN.r2.mgd.r.join() === juste.join());
    msGoto(R, k); msCalcul(R, ['1', '2']); vu.push(lit() === bon);
    vu.push(JSON.stringify(MEM_CALCULS.net({ r2: { mgd: { v: {}, r: ['1'], n: 1 }, cible: 5, limite: { r: 'x', n: 1 } }, r3: 'x' })) === '{"r2":{"mgd":{"v":{},"r":["1"],"n":1}}}');
  } finally { MSF.r2 = S.F; MSR.r2 = S.REP; MSN.r2 = S.N; Object.assign(MS.r2, { grabbed: false, numOk: false, numTry: 0, numBad: null, numVals: null, tir: null }, S.MS); R.mode = S.mode; R.q = S.q; R.qv = S.qv; rendre(); buildPanel(cur); refresh(); }
  add('Leçons : chaque calcul garde ses valeurs, les réponses, les essais et l’aide ; un calcul juste n’est pas remplacé par un faux', vu.length === 5 && vu.every(Boolean), vu.map(b => b ? '✓' : '✗').join(' '));
});
