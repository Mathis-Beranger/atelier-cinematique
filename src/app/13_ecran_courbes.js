// =====================================================================
// 6 sexies b. Écran Courbes : de A à B en MoveJ et en MoveL
// =====================================================================
// Les deux mouvements sont calculés d'avance par les fonctions de l'atelier (planJ, planL, timeLaw avec le profil et les limites en cours, makeTrace) :
// mêmes chemins, mêmes lois, mêmes durées que ceux que joue le pupitre. cbCalc les refait quand A, B, le profil ou les limites changent.
// Scène : les deux chemins dans le calque SVG de 13_vue_3d.js, avec un chevron tous les CB.dt secondes (écartés : l'outil va vite ; serrés : lentement).
// Panneau du bas : une courbe au choix dans le temps, et un curseur de temps qui place le robot sur la loi (cbVa). Jouer passe par play() de l'atelier.
// Hors de cet écran, trRun garde l'ancien comportement (essais en un clic, « Voir l'idée » des ateliers).
const CB = { key: '', J: null, L: null, sel: 'J', courbe: 'eca', lent: true, t: 0, tr: null, w: 0, h: 124, vu: false, n: 0, dt: 0.05, gk: '', bk: '', vk: '', sk: NaN, gx: null, el: null, sc: null };
const CB_NOM = { J: 'MoveJ', L: 'MoveL' };
const CB_COURBES = [['eca', 'Écart à la droite', 'M3 24C14 24 16 5 23 5s9 19 20 19', 'Écart'], ['ang', 'Angles des moteurs', 'M3 22C16 22 20 7 43 7M3 9c14 0 22 13 40 13', 'Angles'], ['vit', 'Vitesses des moteurs', 'M3 25L14 7h18l11 18', 'Vitesses'], ['pos', 'Position de l’outil', 'M3 23C18 23 24 6 43 6M3 12c16 0 20 7 40 7', 'Position']];      // clé, nom, dessin, nom court (écran étroit)
const cbCle = R => R.poses.length < 2 ? '' : [R.id, R.poses[0].q.join(), R.poses[1].q.join(), profile, JSON.stringify(R.law || {})].join('|');
// Un mouvement de A à B : plan, loi horaire, trace prête à jouer, puis ce que les courbes montrent (pointe à chaque instant, écart à la droite AB)
function cbUn(R, k) {
  const A = R.poses[0], B = R.poses[1], pl = k === 'J' ? planJ(R, A, B) : planL(R, A, B), m = { k, fail: pl.fail || null, law: null, tr: null, T: 0, len: 0, pts: [], ec: [], emax: 0, jmax: 0 };
  if (pl.qs.length < 2) { if (!m.fail) m.fail = { t: 0, msg: 'Le point de départ n’est pas atteignable.' }; return m; }
  const law = timeLaw(R, pl.qs, profile, k); m.tr = makeTrace(R, pl.qs, k, CB_NOM[k], law, autresProfils(p => timeLaw(R, pl.qs, p, k)), pl.fail);
  m.law = law; m.T = law.T; m.len = m.tr.len;
  // MoveL garde la configuration de A (coude, bras, poignet) : si B est appris dans une autre, il atteint le point B dans une autre posture
  m.autre = k === 'L' && !pl.fail && autrePosture(R, pl.qs[pl.qs.length - 1], B.q);
  const d2 = pdIs2D(R), a = A.tip, ab = B.tip.map((v, i) => v - a[i]), l2 = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2] || 1;
  m.pts = law.xs.map(x => d2 ? [x[0], x[1], 0] : x.slice(0, 3));
  m.ec = m.pts.map(p => { const d = p.map((v, i) => v - a[i]), u = (d[0] * ab[0] + d[1] * ab[1] + d[2] * ab[2]) / l2, e = Math.hypot(d[0] - u * ab[0], d[1] - u * ab[1], d[2] - u * ab[2]); return e < 0.05 ? 0 : e; });
  m.ec.forEach((e, j) => { if (e > m.emax) { m.emax = e; m.jmax = j; } });
  m.pied = m.pts[m.jmax].map((v, i) => { const d = m.pts[m.jmax].map((x, c) => x - a[c]), u = (d[0] * ab[0] + d[1] * ab[1] + d[2] * ab[2]) / l2; return a[i] + u * ab[i]; });
  return m;
}
function cbCalc(R) {
  const k = cbCle(R); if (k === CB.key) return; CB.key = k; CB.J = CB.L = null; CB.t = 0; CB.n++; if (!k) return;
  CB.J = cbUn(R, 'J'); CB.L = cbUn(R, 'L');
  const Tm = Math.max(CB.J.T, CB.L.T); CB.dt = CB_PAS.find(d => Tm / d <= 22) || 5;
}
const cbTm = () => Math.max(CB.J ? CB.J.T : 0, CB.L ? CB.L.T : 0, 1e-6);
// Posture à l'instant t de la loi (même lecture que stepPlay), et rang de l'échantillon le plus proche
function cbQ(m, t) {
  const S = m.law.samples; let lo = 0, hi = S.length - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (S[mid].t <= t) lo = mid; else hi = mid; }
  const a = S[lo], b = S[hi], f = b.t > a.t ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 0; return a.q.map((v, k) => v + (b.q[k] - v) * f);
}
const cbRang = (m, t) => clamp(Math.round(t / (m.T || 1) * (m.law.samples.length - 1)), 0, m.law.samples.length - 1);
// Le curseur de temps : le robot prend la posture de la loi à l'instant t du mouvement choisi
function cbVa(R, t) {
  if (playing || R.estop) return; cbCalc(R); const m = CB[CB.sel]; if (!m || !m.law) return;
  bdGeste(); CB.t = clamp(t, 0, m.T); if (R.mode !== 'joint') setMode(R, 'joint');
  R.q = cbQ(m, CB.t); R.qv = null; R.err = null; R.msg = null;
}
function cbPlay(R, k) {
  cbCalc(R); const m = CB[k]; CB.sel = k;
  if (!m || !m.tr) { R.msg = { bad: true, text: '<b>' + CB_NOM[k] + ' impossible.</b> ' + (m && m.fail ? m.fail.msg : 'Pose d’abord deux points A et B.') }; refresh(); return; }
  CB.vu = true; lawKind = k; R.seg = 0; const tr = CB.tr = { ...m.tr, progress: 0, tNow: 0 }; play(R, tr);
  if (playing && playing.trace === tr) { const s = CB.lent ? 3 : 1; tr.slow = s; playing.dur = Math.max(1, m.T * s * 1000); }
}
// ---------- Trajectoire A → B : on rejoint A en douceur, puis MoveJ, MoveL ou les deux ----------
function trRun(R, kinds) {
  if (playing) return;
  bdGeste(); guideMark('traj');
  if (R.poses.length < 2) abDefaut(R, true);
  const A = R.poses[0], steps = [];
  kinds.forEach(k => { steps.push(() => bdGoQ(R, A.q)); steps.push(() => UI.ecran === 'courbes' ? cbPlay(R, k) : runChain(R, k)); });
  BD.next = steps; BD.nextT = 0;
}
function poseTxt(R, p) {
  if (R.joints.length <= 3) return R.joints.map((J, i) => sub(J.label) + ' ' + (J.unit === '°' ? fr(p.q[i], 0) + '°' : frInt(p.q[i]) + ' mm')).join(' · ');
  return ['x', 'y', 'z'].map((n, i) => n + ' ' + frInt(p.tip[i])).join(' · ') + ' mm';
}
// ---------- Panneaux ----------
// Gauche (#bc-tr, reconstruit avec le robot par bandBuild) : les deux mouvements, la vitesse de lecture, A et B, le cycle du robot qui l'a
function courbesBuild(R) {
  const g0 = $('cb-g'); if (g0 && g0.parentNode !== band) band.appendChild(g0);      // téléphone : le panneau des courbes est dans la carte, on le sort avant de la refaire
  const AB = (a, b, d) => '<svg aria-hidden="true" width="52" height="42" viewBox="0 0 52 42" fill="none"><path d="' + d + '" stroke="var(--c)" stroke-width="2.6" stroke-linecap="round"/><circle cx="' + a[0] + '" cy="' + a[1] + '" r="7.5" fill="#12161C" stroke="#fff" stroke-width="1.2"/><circle cx="' + b[0] + '" cy="' + b[1] + '" r="7.5" fill="#12161C" stroke="#fff" stroke-width="1.2"/><g font-size="9.5" font-weight="700" fill="#fff" text-anchor="middle"><text x="' + a[0] + '" y="' + (a[1] + 3.4) + '">A</text><text x="' + b[0] + '" y="' + (b[1] + 3.4) + '">B</text></g></svg>';
  const JOUE = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 22 22"><path d="M7 4.5v13l10-6.5z" fill="currentColor"/></svg>';
  const carte = (k, c, d, t, s) => '<button type="button" class="cb-carte ' + c + '" id="tr' + k + '" aria-pressed="false" title="' + t + '">' + d + '<span><strong>' + CB_NOM[k] + '</strong><em id="cb-e' + k + '">' + s + '</em></span><i>' + JOUE + '</i></button>';
  $('bc-tr').innerHTML = '<div class="tete"><div><h2>Choisis le mouvement</h2><p>Même départ A, même arrivée B</p></div></div>'
    + carte('J', 'q', AB([9, 31], [43, 18], 'M9 30C12 4 36 2 43 17'), 'Les moteurs vont tout droit de A à B, chacun à son rythme, et arrivent ensemble', 'Au plus vite')
    + carte('L', 'x', AB([9, 30], [43, 16], 'M9 29L43 16'), 'L’outil va en ligne droite de A à B', 'Tout droit')
    + '<button type="button" class="cb-duo" id="trC" title="MoveJ, puis MoveL, depuis A">' + JOUE + 'Jouer les deux</button>'
    + '<div class="cb-seg" role="group" aria-label="Vitesse de lecture"><button type="button" data-cbv="1" aria-pressed="false">Vraie vitesse</button><button type="button" data-cbv="3" aria-pressed="true">3 fois ralenti</button></div>'
    + '<div class="cb-ab">' + ['A', 'B'].map((nm, k) => '<div class="cb-p"><i>' + nm + '</i><b id="tr-' + k + '"></b><button type="button" class="cb-pr" data-take="' + k + '" title="Le point ' + nm + ' prend la pose actuelle du robot">prendre la pose actuelle</button></div>').join('') + '</div>'
    + '<p class="cb-n">Glisse A ou B dans la scène pour les déplacer.</p>'
    + (R.cycle ? '<button type="button" class="cb-cy" id="trCy" title="Cycle de référence des robots de prise et dépose : monter de 25 mm, traverser 305 mm, redescendre, puis revenir">Cycle 25-305-25</button>' : '')
    + '<p class="cb-msg" id="tr-msg" aria-live="polite"></p>';
  const q = s => document.querySelector('#bc-tr ' + s);
  if (CB.place) CB.place();
  CB.el = { J: $('trJ'), L: $('trL'), eJ: $('cb-eJ'), eL: $('cb-eL'), ab: [$('tr-0'), $('tr-1')], msg: $('tr-msg'), v: [q('[data-cbv="1"]'), q('[data-cbv="3"]')], btns: [...document.querySelectorAll('#bc-tr button')] };
  CB.key = ''; CB.gk = CB.bk = CB.vk = '';
}
{
  const band = $('band'), mk = (id, cls, lu, h) => { const e = document.createElement('section'); e.id = id; e.className = cls; e.setAttribute('aria-label', lu); e.innerHTML = h; return e; };
  // Droite : lequel choisir, avec les vrais nombres ; puis ce que la courbe choisie fait voir
  band.querySelector('.col.col-d').appendChild(mk('cb-q', 'verre pan', 'Lequel choisir', '<div class="tete"><h2>Lequel choisir ?</h2>' + MOT('<b>J</b> pour joint : chaque moteur va tout droit de son angle de départ à son angle d’arrivée, et tous arrivent ensemble.<br><b>L</b> pour linéaire : l’outil suit la ligne droite, et le calcul inverse (MGI) trouve les angles à chaque instant.') + '</div>'
    + '<div id="cb-bars"></div><div class="vu-fil"></div><p class="cb-qd"><b class="q">MoveJ</b><span>pour aller vite d’un point à l’autre</span></p><p class="cb-qd"><b class="x">MoveL</b><span>pour un chemin précis : coller, souder, insérer</span></p>'
    + '<div class="vu-fil"></div><div class="cb-voir" role="status"><h3>Ce qu’il faut voir</h3><p id="cb-voir"></p></div>'));
  // Bas : une courbe au choix, le curseur de temps, les valeurs à cet instant
  band.appendChild(mk('cb-g', 'verre cb-g pan-bas', 'Les courbes dans le temps', '<div class="cb-sel" role="group" aria-label="Choisis une courbe">' + CB_COURBES.map(([k, t, d, c]) => '<button type="button" data-cbc="' + k + '" aria-pressed="false" aria-label="' + t + '" title="' + t + '"><svg aria-hidden="true" width="30" height="22" viewBox="0 0 46 30" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="' + d + '"/></svg><span>' + t + '</span><b>' + c + '</b></button>').join('') + '</div>'
    + '<div class="cb-z" id="cb-z"><svg id="cb-svg" role="img" aria-label="Courbes du mouvement dans le temps"></svg><div class="cb-tl"><button type="button" class="cb-lit" id="cb-lit" aria-label="Jouer le mouvement choisi" title="Jouer le mouvement choisi"><svg aria-hidden="true" width="15" height="15" viewBox="0 0 22 22"><path d="M7 4.5v13l10-6.5z" fill="currentColor"/></svg></button>'
    + '<input type="range" class="cb-t" id="cb-t" min="0" max="1000" step="5" value="0" aria-label="Temps du mouvement : le robot suit le curseur"><output id="cb-tps" for="cb-t" aria-live="off"></output></div></div><div class="cb-lg" id="cb-lg" aria-live="off"></div>'));
  const ici = document.createElement('div'); ici.className = 'ici'; ici.id = 'cb-ici'; ici.setAttribute('aria-hidden', 'true'); ici.hidden = true; ici.innerHTML = '<b>Commence ici</b><span>lance les deux</span>'; document.body.appendChild(ici);
  $('bc-tr').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || playing) return; const R = cur;
    if (b.dataset.take !== undefined) {
      const k = +b.dataset.take, p = mkPose(R, R.q); if (!p) { R.msg = { bad: true, text: 'Cette posture n’a pas de pose d’outil valable.' }; refresh(); return; }
      if (R.poses.length < 2) abDefaut(R, true);
      R.poses[k] = p; posNames(R); R.seg = 0; R.traces = R.traces.filter(t => t.kind === 'P'); rebuildTraces(R); R.msg = null; refresh(); return;
    }
    if (b.dataset.cbv) { CB.lent = b.dataset.cbv === '3'; refresh(); return; }
    const kinds = { trJ: ['J'], trL: ['L'], trC: ['J', 'L'] }[b.id];
    if (kinds) { if (kinds.length === 1) CB.sel = kinds[0]; trRun(R, kinds); refresh(); return; }
    if (b.id === 'trCy') { bdGeste(); CB.vu = true; runCycle(R); }
  });
  const g = $('cb-g'), tps = $('cb-t'), svg = $('cb-svg');
  g.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.cbc) { CB.courbe = b.dataset.cbc; refresh(); return; }
    if (b.id === 'cb-lit' && !playing) { trRun(cur, [CB.sel]); refresh(); }
  });
  tps.addEventListener('input', () => { cbVa(cur, +tps.value / 1000); refresh(); });
  // Glisser dans le graphe : le temps sous le pointeur
  const vers = e => { const G = CB.gx; if (!G || playing) return; const b = svg.getBoundingClientRect(), z = b.width / (svg.clientWidth || b.width) || 1; cbVa(cur, clamp(((e.clientX - b.left) / z - G.x0) / (G.x1 - G.x0), 0, 1) * G.Tm); refresh(); };
  svg.addEventListener('pointerdown', e => { if (e.button > 0 || playing) return; e.preventDefault(); try { svg.setPointerCapture(e.pointerId); } catch (x) {} CB.tire = true; vers(e); });
  svg.addEventListener('pointermove', e => { if (CB.tire) vers(e); });
  ['pointerup', 'pointercancel'].forEach(t => svg.addEventListener(t, () => { CB.tire = false; }));
  const tel = window.matchMedia('(max-width:960px)');      // téléphone et fenêtre étroite : les courbes sont dans la carte de gauche
  // Largeur et hauteur du graphe : ce que laisse le panneau, une fois ôtés ses marges et le curseur de temps (34 px). Dans la carte : le panneau suit le graphe, qui garde sa hauteur
  const mesure = () => { const w = $('cb-z').clientWidth, h = tel.matches ? 124 : clamp($('cb-g').clientHeight - 54, 80, 124); if (w && (w !== CB.w || h !== CB.h)) { CB.w = w; CB.h = h; if (UI.ecran === 'courbes') refresh(); } cbIci(); };
  CB.mesure = mesure; if (window.ResizeObserver) { const ro = new ResizeObserver(mesure); ro.observe($('cb-z')); ro.observe($('cb-g')); } window.addEventListener('resize', mesure);
  // Dans la carte, les courbes viennent juste après « Jouer les deux », avant A et B, pour que le curseur de temps soit sous le pouce
  CB.place = () => { const g = $('cb-g'), ab = document.querySelector('#bc-tr .cb-ab'); if (tel.matches && ab) { if (g.nextSibling !== ab) ab.parentNode.insertBefore(g, ab); } else if (g.parentNode !== band) band.appendChild(g); };
  tel.addEventListener('change', () => { CB.place(); mesure(); }); CB.place();
}
// « Commence ici » : à droite de « Jouer les deux », tant qu'aucun mouvement n'a été lancé
function cbIci() {
  const e = $('cb-ici'), b = $('trC'), on = UI.ecran === 'courbes' && !CB.vu && !GUIDE.on && !cur.estop && !!b; if (e.hidden === on) e.hidden = !on; if (!on) return;
  const r = b.getBoundingClientRect(); e.style.left = r.right + 18 + 'px'; e.style.top = r.top + r.height / 2 - 19 + 'px'; e.style.visibility = r.width && r.right + 230 < innerWidth ? '' : 'hidden';
}
// Comparaison : durée, chemin de l'outil, écart à la droite ; et pourquoi un mouvement est impossible
function cbBars(R) {
  const J = CB.J, L = CB.L; if (!J || !L) return '<p class="cb-bad">Pose deux points A et B.</p>';
  const u2 = v => fr(v, 2) + ' s', mm = v => frInt(v) + ' mm', fini = m => !!m.law && !m.fail, mieux = (a, b, f, min) => !fini(J) || !fini(L) || L.autre ? '' : Math.abs(a - b) < min ? '<em>égal</em>' : '<em class="' + (a < b ? 'q' : 'x') + '">− ' + f(Math.abs(a - b)) + '</em>';
  const ligne = (m, v, mx, f) => '<div class="cb-b ' + (m.k === 'J' ? 'q' : 'x') + '"><span>' + CB_NOM[m.k] + '</span><i><u style="width:' + (fini(m) ? clamp(v / (mx || 1), 0.02, 1) * 100 : 0).toFixed(1) + '%"></u></i><b' + (fini(m) ? '>' + f(v) : ' class="cb-non">' + (m.law ? 'n’arrive pas à B' : 'impossible')) + '</b></div>';      // un mouvement qui s'arrête en route n'a ni durée ni longueur à comparer
  const bloc = (t, a, b, f, min) => '<div class="cb-bt"><h3>' + t + '</h3>' + mieux(a, b, f, min) + '</div>' + ligne(J, a, Math.max(fini(J) ? a : 0, fini(L) ? b : 0), f) + ligne(L, b, Math.max(fini(J) ? a : 0, fini(L) ? b : 0), f);
  let h = bloc('Durée', J.T, L.T, u2, 0.005) + bloc('Chemin de l’outil', J.len, L.len, mm, 0.5) + bloc('Écart à la droite', J.emax, L.emax, mm, 0.5).replace(/<em class="x">[^<]*<\/em>/, '<em class="x">aucun en MoveL</em>');
  if (L.autre) h += '<p class="cb-bad"><b>MoveL arrive au point B, mais pas dans la posture B.</b> Il garde le coude ou le poignet de A : les deux durées ne se comparent pas.</p>';
  [J, L].forEach(m => { if (m.fail) h += '<p class="cb-bad"><b>' + CB_NOM[m.k] + (m.law ? ' s’arrête à ' + Math.round(m.fail.t * 100) + ' % du chemin' : ' impossible') + '.</b> ' + m.fail.msg + '</p>'; });
  return h;
}
// Les lignes de la courbe choisie : m le mouvement, v(j) la valeur à l'échantillon j
function cbLignes(R) {
  const c = CB.courbe, m = CB[CB.sel];
  if (c === 'eca') return ['J', 'L'].map(k => CB[k]).filter(x => x && x.law).map(x => ({ n: CB_NOM[x.k], i: x.k, c: x.k === 'J' ? 'q' : 'x', m: x, u: ' mm', d: 0, v: j => x.ec[j] }));
  if (!m || !m.law) return [];
  if (c === 'pos') return (pdIs2D(R) ? [0, 1] : [0, 1, 2]).map(i => ({ n: ['Avant', 'Côté', 'Hauteur'][i], i: 'XYZ'[i], c: 'a' + i, m, u: ' mm', d: 0, v: j => m.pts[j][i] }));
  return R.joints.map((J, i) => ({ n: NOMS_Q[R.id][i], i: i + 1, c: 't' + i, m, u: (J.unit === '°' ? '°' : ' mm') + (c === 'vit' ? '/s' : ''), d: J.unit === '°' ? 1 : 0, v: j => m.law.samples[j][c === 'vit' ? 'qd' : 'q'][i] }));
}
function cbVoir(R) {
  const m = CB[CB.sel], k = CB.sel, c = CB.courbe, J = CB.J; if (!m || !m.law) return m && m.fail ? CB_NOM[k] + ' est impossible entre ces deux points : ' + m.fail.msg : '';
  const o = CB[k === 'L' ? 'J' : 'L'];
  if (m.fail) return CB_NOM[k] + ' s’arrête à ' + Math.round(m.fail.t * 100) + ' % du chemin, il n’arrive pas à B. ' + m.fail.msg + ' Déplace A ou B' + (o && o.law && !o.fail ? ', ou choisis ' + CB_NOM[o.k] : '') + '.';
  if (c === 'eca') return k === 'L' ? '0 mm du début à la fin : l’outil suit exactement la ligne droite de A à B.' : J.emax < 1 ? 'Ici MoveJ suit presque la ligne droite : les deux chemins se confondent.' : 'Au plus loin, l’outil passe à ' + frInt(J.emax) + ' mm de la ligne droite. S’il y a un obstacle là, il le touche.';
  if (c === 'ang') {
    if (k === 'J') return 'Chaque moteur tourne d’un trait, sans revenir en arrière. Ils partent et arrivent tous ensemble.';
    const S = m.law.samples, r = R.joints.findIndex((_, i) => { let lo = Infinity, hi = -Infinity; S.forEach(s => { lo = Math.min(lo, s.q[i]); hi = Math.max(hi, s.q[i]); }); return hi - lo - Math.abs(S[S.length - 1].q[i] - S[0].q[i]) > 0.5; });
    return (r < 0 ? 'Les angles ne vont plus tout droit : ils se courbent.' : NOMS_Q[R.id][r] + ' part dans un sens, puis revient.') + ' Les moteurs s’adaptent à chaque instant pour garder l’outil sur la droite.';
  }
  if (c === 'vit') { const t = loiPhrase(R, m.law); return t ? t + '.' : 'Le mouvement est trop court pour atteindre une limite.'; }      // d'après les vrais pics (03_panneau.js)
  return k === 'J' ? 'X, Y et Z ne changent pas dans les mêmes proportions : le chemin de l’outil est une courbe.' : 'X, Y et Z changent ensemble, dans les mêmes proportions : le chemin est droit.';
}
// Graphe : refait quand le mouvement, la courbe ou la largeur change ; le curseur, lui, est déplacé sur place
function cbGraphe(R) {
  const w = CB.w, H = CB.h, x0 = 49, x1 = Math.max(x0 + 40, w - 117), y0 = 14, y1 = H - 8, Tm = cbTm(), Ls = cbLignes(R), svg = $('cb-svg'), m = CB[CB.sel];
  CB.gx = { x0, x1, Tm, Ls, Y: null }; svg.setAttribute('viewBox', '0 0 ' + w + ' ' + H); svg.setAttribute('width', w); svg.setAttribute('height', H);
  const X = t => x0 + (x1 - x0) * t / Tm; let mn = 0, mx = 0;
  Ls.forEach(l => { for (let j = 0; j < l.m.law.samples.length; j += 2) { const v = l.v(j); if (v < mn) mn = v; if (v > mx) mx = v; } });
  if (mx - mn < 1e-6) mx = mn + 1;
  const p10 = Math.pow(10, Math.floor(Math.log10((mx - mn) / 3))), pas = [1, 2, 5, 10].map(k => k * p10).find(s => (mx - mn) / s <= 4), lo = Math.floor(mn / pas + 1e-9) * pas, hi = Math.ceil(mx / pas - 1e-9) * pas, Y = v => y1 - (v - lo) / (hi - lo) * (y1 - y0);
  CB.gx.Y = Y;
  let h = '';
  for (let v = lo; v <= hi + pas / 2; v += pas) h += '<path class="cb-gr' + (Math.abs(v) < pas / 2 ? ' z' : '') + '" d="M' + (x0 - 9) + ' ' + Y(v).toFixed(1) + 'H' + (x1 + 9) + '"/><text class="cb-gy" x="' + (x0 - 15) + '" y="' + (Y(v) + 4).toFixed(1) + '">' + fr(v, pas < 1 ? 1 : 0) + '</text>';
  const un = [...new Set(Ls.map(l => l.u.trim()))].join(' ou '); h += '<text class="cb-gu" x="' + (x0 - 2) + '" y="10">' + un + '</text>';
  if (m && m.law && m.T < Tm - 1e-3) h += '<path class="cb-fin" d="M' + X(m.T).toFixed(1) + ' ' + y0 + 'V' + y1 + '"/>';
  Ls.forEach(l => { const S = l.m.law.samples; let d = ''; for (let j = 0; j < S.length; j += 2) d += (j ? 'L' : 'M') + X(S[j].t).toFixed(1) + ' ' + Y(l.v(j)).toFixed(1); h += '<path class="cb-l ' + l.c + (l.m === m ? '' : ' autre') + '" d="' + d + '"/>'; });
  if (!Ls.length) h += '<text class="cb-vide" x="' + ((x0 + x1) / 2) + '" y="' + (H / 2) + '">' + (m && m.fail ? CB_NOM[CB.sel] + ' impossible entre ces deux points' : 'Pose deux points A et B') + '</text>';
  h += '<path class="cb-cur" id="cb-cur" d=""/>' + Ls.map(l => '<circle class="cb-pt ' + l.c + '" r="4.5"/>').join('');
  svg.innerHTML = h;
  $('cb-lg').innerHTML = Ls.map(l => '<div class="cb-li ' + l.c + '"><i>' + l.i + '</i><span>' + l.n + '</span><b></b></div>').join('');
  CB.gx.cur = $('cb-cur'); CB.gx.pts = [...svg.querySelectorAll('.cb-pt')]; CB.gx.val = [...document.querySelectorAll('#cb-lg b')]; CB.gx.k = '';
  const t = $('cb-t'); t.max = Math.round(Tm * 1000); t.step = Math.max(1, Math.round(Tm * 5)); t.style.left = x0 - 9 + 'px'; t.style.width = x1 - x0 + 18 + 'px';
}
function cbCurseur(R) {
  const G = CB.gx, m = CB[CB.sel]; if (!G) return; const t = m && m.law ? Math.min(CB.t, m.T) : 0, k = t.toFixed(4); if (G.k === k) return; G.k = k;
  const x = (G.x0 + (G.x1 - G.x0) * t / G.Tm).toFixed(1); G.cur.setAttribute('d', 'M' + x + ' 12V' + (CB.h - 6));
  G.Ls.forEach((l, i) => { const v = l.v(cbRang(l.m, Math.min(t, l.m.T))); G.pts[i].setAttribute('cx', l.m === m || CB.courbe === 'eca' ? (G.x0 + (G.x1 - G.x0) * Math.min(t, l.m.T) / G.Tm).toFixed(1) : x); G.pts[i].setAttribute('cy', G.Y(v).toFixed(1)); G.val[i].textContent = fr(v, l.d) + l.u; });
  const e = $('cb-t'), ms = String(Math.round(t * 1000)); if (e.value !== ms) e.value = ms;
  const tx = fr(t, 2) + ' s'; $('cb-tps').textContent = tx + (m && m.law ? ' / ' + fr(m.T, 2) + ' s' : ''); e.setAttribute('aria-valuetext', tx.replace(' s', ' seconde'));
}
// ---------- Scène : les deux chemins, leurs chevrons à intervalle de temps régulier, l'écart le plus grand ----------
// Rangs des échantillons où tombe un chevron : un tous les CB.dt secondes
function cbChevrons(m, dt = CB.dt) { const J = [], n = m.law.samples.length - 1; for (let t = dt; t < m.T - dt * 0.25; t += dt) J.push(Math.round(t / m.T * n)); return J; }
const CB_PAS = [0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5];
// Intervalle de temps des chevrons selon la longueur des chemins à l'écran : le même pour les deux mouvements, assez grand pour qu'ils ne se touchent pas (18 px en moyenne)
function cbPas(L) { let d = CB.dt; ['J', 'L'].forEach(k => { const m = CB[k]; if (m.law && L[k] > 0) d = Math.max(d, CB_PAS.find(p => m.T / p <= L[k] / 18) || 99); }); return d; }
// Place de l'étiquette d'écart : au bout du trait, ou un peu plus loin, ou décalée de côté, là où elle ne couvre aucun numéro de moteur
function cbLibre(R, a, ux, uy, d0, w) {
  const B = R.kit && R.kit.badges.length && R.kit.badges[0].sp.visible ? _bd.L.slice(0, R.kit.badges.length) : [], m = BADGE_PX / 2 + 4;
  const pris = (x, y) => B.some(b => Math.abs(T.w / 2 + b.x - x) < w / 2 + m && Math.abs(T.h / 2 - b.y - y) < 13 + m);
  for (const e of [0, 12, 24, 36, 48]) for (const c of [0, 16, -16, 32, -32]) { const x = a[0] + ux * (d0 + e) - uy * c, y = a[1] + uy * (d0 + e) + ux * c; if (!pris(x, y)) return [x, y]; }
  return [a[0] + ux * d0, a[1] + uy * d0];
}
function cbScene(R) {
  if (!VUE.s || !R.body) return;
  const c = UI.ecran === 'courbes', g = VUE.s.cb, on = c && !T.op && R.body.root.visible !== false && !!CB.J && !!CB.L && CB.key.startsWith(R.id + '|');
  if (R.trGroup) R.trGroup.visible = !c;                           // sur cet écran, les deux chemins du calque remplacent les traces de la scène
  vuShow(g, on); if (!on) { CB.sk = NaN; return; }
  if (!CB.sc) { const mk = VUE.mk, S = CB.sc = {}; ['hJ', 'hL', 'pJ', 'pL', 'cJ', 'cL', 'eh', 'ec', 'bad'].forEach(k => { S[k] = mk('path', 'cb-' + k, g); }); S.eg = mk('g', 'cb-eg', g); S.er = mk('rect', '', S.eg); S.et = mk('text', '', S.eg); }
  const k = vuCle(R, [CB.n, CB.sel === 'J' ? 1 : 2, CB.courbe.charCodeAt(0)]); if (k === CB.sk) return; CB.sk = k;
  const S = CB.sc, P = p => vuP(R, p), z = R.floorTool ? 2 : 0, pz = p => P(z ? [p[0], p[1], p[2] + z] : p);
  const PR = {}, LG = {}; ['J', 'L'].forEach(kd => { const m = CB[kd]; if (!m.law) return; const pr = PR[kd] = m.pts.map(pz); let l = 0; for (let j = 4; j < pr.length; j += 4) if (pr[j] && pr[j - 4]) l += Math.hypot(pr[j][0] - pr[j - 4][0], pr[j][1] - pr[j - 4][1]); LG[kd] = l; });
  const pas = CB.pas = cbPas(LG);
  ['J', 'L'].forEach(kd => {
    const m = CB[kd]; let d = '', ch = '';
    if (m.law) {
      const pr = PR[kd], tc = clamp(LG[kd] / Math.max(1, m.T / pas) / 5, 3, 5); for (let j = 0; j < pr.length; j += 4) { const p = pr[j]; if (p) d += (d ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }
      cbChevrons(m, pas).forEach(j => { const p = pr[j], a = pr[Math.max(0, j - 3)], b = pr[Math.min(pr.length - 1, j + 3)]; if (!p || !a || !b) return; const ux = b[0] - a[0], uy = b[1] - a[1], l = Math.hypot(ux, uy); if (l < 0.05) return; const x = ux / l * tc, y = uy / l * tc; ch += 'M' + (p[0] - x - y).toFixed(1) + ' ' + (p[1] - y + x).toFixed(1) + 'L' + (p[0] + x * 0.4).toFixed(1) + ' ' + (p[1] + y * 0.4).toFixed(1) + 'L' + (p[0] - x + y).toFixed(1) + ' ' + (p[1] - y - x).toFixed(1); });
    }
    vuSet(S['p' + kd], 'd', d); vuSet(S['h' + kd], 'd', d); vuSet(S['c' + kd], 'd', ch); vuSet(S['p' + kd], 'class', 'cb-p' + kd + (CB.sel === kd ? ' sel' : '')); vuSet(S['c' + kd], 'class', 'cb-c' + kd + (CB.sel === kd ? ' sel' : ''));
  });
  const L = CB.L, J = CB.J, fin = L.fail && L.law ? pz(L.pts[L.pts.length - 1]) : null; vuSet(S.bad, 'd', fin ? vuRond(fin, 6) : '');
  const a = CB.courbe === 'eca' && J.law && J.emax > 3 ? pz(J.pts[J.jmax]) : null, b = a ? pz(J.pied) : null, e = vuSeg(a, b); vuSet(S.ec, 'd', e); vuSet(S.eh, 'd', e); vuShow(S.eg, !!e);
  if (e) {
    const t = frInt(J.emax) + ' mm d’écart', w = 22 + t.length * 7.6, dx = a[0] - b[0], dy = a[1] - b[1], l = Math.hypot(dx, dy) || 1, d0 = 16 + Math.abs(dx / l) * w / 2 + Math.abs(dy / l) * 13, [cx, cy] = cbLibre(R, a, dx / l, dy / l, d0, w);
    vuSet(S.er, 'x', (cx - w / 2).toFixed(1)); vuSet(S.er, 'y', (cy - 13).toFixed(1)); vuSet(S.er, 'width', w.toFixed(0)); vuSet(S.er, 'height', '26'); vuSet(S.er, 'rx', '9'); vuSet(S.et, 'x', cx.toFixed(1)); vuSet(S.et, 'y', (cy + 4.5).toFixed(1)); if (S.et.textContent !== t) S.et.textContent = t;
  }
}
// ---------- Accroches de l'écran ----------
ECRANS.courbes = {
  entrer(R) { if (R.poses.length < 2 && !playing) abDefaut(R, true); cbCalc(R); CB.mesure(); },
  sortir() { ROBOTS.forEach(r => { if (r.trGroup) r.trGroup.visible = true; }); $('cb-ici').hidden = true; },
  sync(R) {
    const E = CB.el, busy = !!playing; if (!E) return;
    if (!busy && FB.ab < 0) cbCalc(R);                           // A ou B qu'on déplace : les mouvements sont refaits quand on le lâche
    const P = playing && playing.R === R ? playing : null;
    if (P && P.trace === CB.tr) { CB.sel = CB.tr.kind; CB.t = CB.tr.tNow; }
    E.ab.forEach((b, k) => { const p = R.poses[k], h = p ? poseTxt(R, p) : 'pas encore posé'; if (b._h !== h) { b._h = h; b.innerHTML = h; } });
    ['J', 'L'].forEach(k => {
      const b = E[k], on = CB.sel === k, m = CB[k]; if (b._p !== on) { b._p = on; b.setAttribute('aria-pressed', on); }
      const t = !m ? '' : !m.law ? 'Impossible ici' : m.fail ? 'S’arrête à ' + Math.round(m.fail.t * 100) + ' %' : (k === 'J' ? 'Au plus vite' : 'Tout droit') + ' · ' + fr(m.T, 2) + ' s', e = E['e' + k]; if (e.textContent !== t) e.textContent = t;
    });
    E.v.forEach((b, i) => { const on = CB.lent === (i === 1); if (b._p !== on) { b._p = on; b.setAttribute('aria-pressed', on); } });
    if (E.busy !== busy) { E.busy = busy; E.btns.forEach(b => { b.disabled = busy; }); $('cb-lit').disabled = busy; $('cb-t').disabled = busy; }
    const mt = R.msg && !R.msg.bad ? R.msg.text : ''; if (E.msg._h !== mt) { E.msg._h = mt; E.msg.innerHTML = mt; }
    const bk = CB.n + '|' + CB.key; if (CB.bk !== bk) { CB.bk = bk; $('cb-bars').innerHTML = cbBars(R); }
    const vk = bk + CB.sel + CB.courbe; if (CB.vk !== vk) { CB.vk = vk; $('cb-voir').textContent = cbVoir(R); document.querySelectorAll('#cb-g [data-cbc]').forEach(b => b.setAttribute('aria-pressed', b.dataset.cbc === CB.courbe)); }
    if (!CB.w) return;
    const gk = vk + '|' + CB.w + '|' + CB.h; if (CB.gk !== gk) { CB.gk = gk; cbGraphe(R); }
    cbCurseur(R);
    const ici = $('cb-ici'); if (ici.hidden === (!CB.vu && !GUIDE.on && !R.estop)) cbIci();
  },
};
// ---------- Tests intégrés ----------
TESTS_ECRAN.push(add => {
  const S0 = { sel: CB.sel, courbe: CB.courbe, lent: CB.lent, vu: CB.vu, poses: ROBOTS.map(R => R.poses), traces: ROBOTS.map(R => R.traces) };
  try {
    ROBOTS.forEach(R => {
      selectRobot(R.id); if (R.wk) wkClose(R); playing = null; BD.next = []; R.estop = false; abDefaut(R, true); poserQ(R, R.q0); ecranSet('courbes'); refresh();
      const J = CB.J, L = CB.L, T0 = {}; let ok = !!(J && L && J.law && L.law), dT = 0, dq = 0, n = 0;
      if (!ok) { add(R.name + ' : MoveJ et MoveL calculés entre A et B', false, 'un des deux mouvements est impossible entre les points d’origine'); return; }
      // Durées : celles des mouvements que lance l'atelier (runChain, comme le pupitre et les essais), et celles qui sont écrites
      ['J', 'L'].forEach(k => { runChain(R, k); T0[k] = playing ? playing.trace.law.T : NaN; dT = Math.max(dT, Math.abs(T0[k] - CB[k].T), Math.abs((playing ? playing.trace.len : NaN) - CB[k].len)); playing = null; });
      R.traces = R.traces.filter(t => t.kind === 'P'); R.msg = null; refresh();
      const ecrit = ['J', 'L'].every(k => $('cb-bars').textContent.includes(fr(T0[k], 2) + ' s') && $('cb-e' + k).textContent.includes(fr(T0[k], 2) + ' s'));
      // Curseur de temps : par la fonction, puis par le vrai curseur de la page
      ['J', 'L'].forEach(k => {
        CB.sel = k; const m = CB[k], S = m.law.samples;
        [0, 100, 237, 400].forEach(j => { cbVa(R, S[j].t); dq = Math.max(dq, ...R.q.map((v, i) => Math.abs(v - S[j].q[i]))); n++; });
        const e = $('cb-t'), ms = Math.round(m.T * 500); refresh(); e.value = ms; e.dispatchEvent(new Event('input', { bubbles: true }));
        const q = cbQ(m, +e.value / 1000), f = R.fk(R.q), g = R.fk(q); dq = Math.max(dq, ...R.q.map((v, i) => Math.abs(v - q[i])), ...f.tip.map((v, i) => Math.abs(v - g.tip[i]))); n++;
        if (Math.abs(CB.t - +e.value / 1000) > 1e-9 || R.mode !== 'joint') ok = false;
      });
      add(R.name + ' : durées et longueurs de MoveJ et MoveL égales à celles de l’atelier', ok && dT < 1e-9 && ecrit, 'MoveJ ' + fr(T0.J, 2) + ' s, MoveL ' + fr(T0.L, 2) + ' s, écart ' + dT.toExponential(1));
      add(R.name + ' : le curseur de temps donne la pose de la loi', ok && dq < 1e-9, n + ' instants, écart ' + dq.toExponential(1));
      if (R.id === 'r6') { const c = cbChevrons(J), S = J.law.samples, r = c.map((j, i) => Math.abs(S[j].t - (i + 1) * CB.dt)); add('Chevrons posés à intervalle de temps régulier', c.length >= 4 && Math.max(...r) <= J.T / 400, c.length + ' chevrons, un tous les ' + fr(CB.dt, 2) + ' s'); }
      if (R.cycle || R.id === 'delta') add(R.name + ' : cycle 25-305-25 proposé', !!$('trCy') === !!R.cycle, R.cycle ? 'bouton présent' : 'pas de cycle');
    });
    // MoveL impossible : la raison est écrite, MoveJ reste jouable
    selectRobot('r2'); const R = cur, pa = esPose(R, 0, [-170, 70], { elbow: 1 }) && esPose(R, 1, [170, 70], { elbow: 1 }); refresh();
    const L = CB.L, t = $('cb-bars').textContent;
    add('MoveL impossible : la raison est écrite', pa && !!L && !!L.fail && t.includes(L.fail.msg) && !!CB.J.law && /impossible|s’arrête/.test(t), L && L.fail ? L.fail.msg.slice(0, 70) : 'pas d’échec');
    const bs = [...document.querySelectorAll('#cb-bars .cb-b.x b')].map(b => b.textContent), sansT = !$('cb-bars').querySelector('.cb-bt em') && bs.length === 3 && bs.every(x => x === 'n’arrive pas à B') && !t.includes(fr(L.T, 2) + ' s');
    CB.sel = 'L'; CB.courbe = 'eca'; refresh(); const vo = $('cb-voir').textContent;
    add('MoveL incomplet : aucune comparaison de durée ni de longueur affichée', pa && !!L.law && !!L.fail && sansT && /n’arrive pas à B/.test(vo) && !/exactement/.test(vo), bs.join(' | ') + ' · ' + vo.slice(0, 60));
    add('Courbes : le pupitre complet ne s’ouvre plus tout seul', panel.hidden, panel.hidden ? 'fermé' : 'ouvert');
  } finally {
    playing = null; BD.next = []; ROBOTS.forEach((R, i) => { R.poses = S0.poses[i]; R.traces = S0.traces[i]; R.msg = null; if (T.ok) rebuildTraces(R); }); CB.sel = S0.sel; CB.courbe = S0.courbe; CB.lent = S0.lent; CB.vu = S0.vu; CB.key = '';
  }
});
// Ce qui limite un mouvement : la même phrase à l'écran Courbes, à la fin du mouvement et au pupitre, d'accord avec les vrais pics des moteurs (relevés ici sur la loi, à part)
TESTS_ECRAN.push(add => {
  const S0 = { r: cur.id, e: UI.ecran, sel: CB.sel, courbe: CB.courbe, vu: CB.vu, lk: lawKind, pt: ptab, poses: ROBOTS.map(R => R.poses), traces: ROBOTS.map(R => R.traces) };
  try {
    const dit = (R, k) => {
      selectRobot(R.id); if (R.wk) wkClose(R); playing = null; BD.next = []; R.estop = false; abDefaut(R, true); poserQ(R, R.q0); ecranSet('courbes'); CB.sel = k; CB.courbe = 'vit'; refresh(); const a = $('cb-voir').textContent.replace(/\.$/, '');
      runChain(R, k); const L = playing.trace.law; playing.t0 = -1e9; stepPlay(performance.now()); refresh(); const b = $('tr-msg').textContent; lawKind = k; panelShow(true); setPane('vit'); const c = $('mg-say').textContent; panelShow(false);
      const pic = f => R.joints.map((J, i) => Math.max(...L.samples.map(s => Math.abs(s[f === 'v' ? 'qd' : 'qdd'][i]) / R[f + 'max'][i]))), pv = pic('v'), pa = pic('a'), cap = k === 'J' ? [R.law.vJ / 100, R.law.aJ / 100] : [1, 1], touche = pv.some(v => v > cap[0] * 0.985) || pa.some(v => v > cap[1] * 0.985);
      return { a, b, c, pv, touche, trois: a.length > 20 && b.includes(a) && c.includes(a), juste: /[Aa]ucun moteur n’est à sa limite/.test(a) === !touche && (!/ atteint sa limite/.test(a) || touche) };
    };
    const L = dit(byId.r3, 'L'), J = dit(byId.r3, 'J'), n = Math.round(100 * Math.max(...L.pv)); add('Limite d’un MoveL : même phrase aux trois endroits, d’accord avec les vrais pics (3R, scène d’origine)', L.trois && L.juste && !L.touche && L.a.includes(`Coude θ₂ monte à ${n} %`) && !/plafonne|atteint sa limite/.test(L.c), L.a);
    add('Limite d’un MoveJ : même phrase aux trois endroits, d’accord avec les vrais pics (3R)', J.trois && J.juste && J.touche && /atteint sa limite de vitesse/.test(J.a), J.a);
    const faux = ROBOTS.flatMap(R => ['J', 'L'].map(k => [R.name + ' Move' + k, dit(R, k)])).filter(x => !x[1].trois || !x[1].juste); add('Limite d’un mouvement : vraie et répétée à l’identique sur les cinq robots', !faux.length, faux.map(x => x[0] + ' : ' + x[1].a).join(' ; ') || '10 mouvements');
    // Le graphe suit la hauteur du panneau : dans un panneau bas, le bouton de lecture reste dedans ; chaque courbe a son nom complet et un nom court
    selectRobot('r6'); ecranSet('courbes'); const g = $('cb-g'); if (!g.closest('.col')) { g.style.height = '150px'; CB.mesure(); refresh(); const b = $('cb-lit').getBoundingClientRect(), p = g.getBoundingClientRect(); g.style.height = ''; CB.mesure(); refresh(); add('Courbes : le bouton de lecture reste dans le panneau, même bas', b.bottom <= p.bottom - 4 && b.top > p.top, Math.round(p.bottom - b.bottom) + ' px sous le bouton'); }
    const B = [...document.querySelectorAll('#cb-g [data-cbc]')]; add('Courbes : un mot à côté de chaque dessin, un nom complet pour chacun', B.length === 4 && B.every((x, i) => x.getAttribute('aria-label') === CB_COURBES[i][1] && x.querySelector('b').textContent === CB_COURBES[i][3]), B.map(x => x.querySelector('b').textContent).join(', '));
  } finally { playing = null; BD.next = []; panelShow(false); setPane(S0.pt, true); lawKind = S0.lk; ROBOTS.forEach((R, i) => { R.poses = S0.poses[i]; R.traces = S0.traces[i]; R.msg = null; if (T.ok) rebuildTraces(R); }); Object.assign(CB, { sel: S0.sel, courbe: S0.courbe, vu: S0.vu, key: '' }); selectRobot(S0.r); ecranSet(S0.e); refresh(); }
});
