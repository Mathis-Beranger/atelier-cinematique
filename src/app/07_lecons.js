// =====================================================================
// 5. Leçons : on prédit, on essaie, on retient
// =====================================================================
// Chaque leçon dit de quels panneaux son geste a besoin (pan) : q Moteurs, x Placer l'outil, c Postures, m Montrer, tr Choisis le mouvement (MoveJ, MoveL, de A à B ; avec cy : le cycle seul), sg Singularité,
// pup pupitre complet (ouvert sur le volet « open »). L'écran Leçons (13_ecran_lecons.js) n'affiche que ceux-là, et seulement pendant l'essai.
// id : nom stable de la leçon dans son robot, sans accent (progression mémorisée, adresse #r2/lecons/mgd) : ne jamais le changer ni le réutiliser. On peut insérer une leçon n'importe où : la
// progression suit les noms (MS_ORDRE).
// tire : valeurs tirées au hasard à l'ouverture de la leçon, tire: () => ({ a: 30, b: 60 }). Tout texte (task, hint, learn, ask.q, ask.why, ask.opts, num.q) et toute valeur attendue (num.f[k].v)
// peut alors être une fonction de ces valeurs : v => `… ${v.a}° …` (msV). check, live, enter et num.then les lisent dans st.tir.
// Une leçon qui a « tire » propose « Autres valeurs » à la fin : nouveau tirage, sans perdre la leçon réussie. La réponse attendue (ask.ok) reste un numéro fixe dans ask.opts.
// Une question ratée (Prédis, ou premier essai d'un calcul) est notée par le nom de la leçon (MSR) et reposée au bilan (REV) : ask.q et ask.why doivent se comprendre seuls, réponses dans n'importe quel ordre.
// labo : clé du labo de physique qui montre la même idée (PHYS_LABS), proposé avec « À retenir ».
// Aide d'un calcul (affichée par 13_lecons_aide.js), dans num :
//   ex : exemple résolu, avec des nombres que « tire » ne donne jamais. v : ses valeurs ; q : son énoncé ; l : ses étapes, [ce qu'on fait, ligne, ligne…] ; r : son résultat, champ par champ.
//        Une ligne se range autour de son premier signe « = » ; « gauche|droite » choisit une autre coupure.
//   piste : premier indice, la démarche en une ou deux phrases, sans nombre ni formule. Le second est hint, la formule avec les nombres de l'élève.
//   fautes : erreurs classiques, reconnues dans ce que l'élève a écrit (msFaute). f(v) : ce que la faute fait trouver, champ par champ, une liste par façon de la faire (null : champ qu'elle laisse juste) ;
//        aucune liste : la faute n'a pas de sens avec ces valeurs. t : ce qui s'est passé et pourquoi, sans la réponse. partout : elle touche forcément tous les champs (calculatrice en radians).
// geste : avec num, le calcul est suivi d'un essai sur le robot. num.then note v.ok = true dans les valeurs tirées : task et hint changent alors de texte ; check attend st.numOk.
// pose : posture que dit l'énoncé, (R, v) => poserQ(…), prise à l'ouverture de la leçon et quand son calcul revient au bilan.
// plaque, levier, parts, centre : ce que la leçon pose et dessine sur la scène (une plaque et son repère, un bras de levier, une colonne de J, une charge ; les parts de chaque segment sur les axes ;
// le centre du poignet) : 13_lecons_scene.js.
// loi : la leçon compare des durées. Elle part de la loi de vitesse d'origine ; celle de l'élève est rendue à la sortie (13_lecons_scene.js).
// pupQ : le pupitre complet est ouvert dès la question, sauf sur téléphone où il n'y a pas la place.
const tick = b => b ? '✓' : '–';
const TGT = '<b class="tg">cible violette</b>';
// Où s'ouvre le pupitre complet : à droite, ou sous la leçon sur téléphone (20_lecons.css montre l'un ou l'autre)
const OU_PUP = '<span class="lc-large">ouvert à droite</span><span class="lc-etroit">ouvert en dessous</span>';
// Question précédée de ses données : les données en texte courant, la question en gras
const msDon = (d, q) => `<span class="lc-don">${d}</span>${q}`;
// Les deux formes de la courbe de vitesse, dessinées dans les réponses
const msForme = (d, t) => `<svg class="lc-forme" aria-hidden="true" width="36" height="18" viewBox="0 0 36 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>${t}`;
const gap = (R, g) => `Distance outil – cible : <b>${frInt(dist(tipOf(R), g))} mm</b>`;
const flip = key => ({
  enter: R => { setMode(R, 'op'); return { v: R.detectCfg(R.q)[key] }; },      // le bras fantôme n'est dessiné qu'en opérationnel
  check: (R, st) => R.mode === 'op' && !R.err && R.cfg[key] !== st.ref.v,
  live: R => R.err ? 'Cette posture dépasse une butée : déplace un peu l’outil.' : 'Choisis l’autre posture, dans la carte Postures.',
});
const fresh = (R, st, k) => R.traces.some(t => t.kind === k && !st.ref.old.includes(t));
const ab = {
  enter: R => ({ old: R.traces.slice() }),
  check: (R, st) => fresh(R, st, 'J') && fresh(R, st, 'L'),
  live: (R, st) => `MoveJ ${tick(fresh(R, st, 'J'))} · MoveL ${tick(fresh(R, st, 'L'))}`,
};
const tryAxes = (ids, thr) => ({
  enter: R => ({ q: R.q.slice() }),
  check: (R, st) => { ids.forEach(i => { if (Math.abs(R.q[i] - st.ref.q[i]) >= (R.joints[i].R ? thr : 40)) st.seen[i] = true; }); return ids.every(i => st.seen[i]); },
  live: (R, st) => 'Moteurs essayés : ' + ids.map(i => `${sub(R.joints[i].label)} ${tick(st.seen[i])}`).join(' · '),
});
// Nombres tirés au hasard, écrits comme au tableau : msP(−150) → « (−150) » (après un signe ou au carré), msS(−60) → « − 60 » (terme suivant d'une somme), msD(250) → « 250 », msD(173,2) → « 173,2 »
const msPioche = L => L[Math.floor(Math.random() * L.length)];
const msD = v => fr(v, 1).replace(/,0$/, ''), msP = v => v < 0 ? `(${msD(v)})` : msD(v), msS = v => (v < 0 ? '− ' : '+ ') + msD(Math.abs(v)), msTriplet = a => `(${a.map(msD).join('\u00a0; ')})`;      // \u00a0 : espace insécable, le nombre reste avec son signe ou son unité
// Tirages possibles des quatre calculs. Chaque liste est réglée pour qu'une faute classique (radians, somme d'angles oubliée, signe, sinus et cosinus échangés) tombe nettement hors de la tolérance,
// et qu'un élève qui arrondit ses cosinus au centième, ou ses angles au degré, reste dedans.
// 2R, MGD : θ₁ et θ₂ de 10° en 10°, jamais égaux, pointe à plus de 10 mm des axes et de la droite y = x
const TIR_MGD = [30, 40, 50, 60, 70].flatMap(a => [30, 40, 50, 60, 70, 80, 90, 100, 110].flatMap(b => [{ a, b }, { a, b: -b }]))
  .filter(v => { const [x, y] = R2.fk([v.a, v.b]).op; return v.a !== v.b && Math.min(Math.abs(x), Math.abs(y), Math.abs(x - y)) > 10; });
// 2R, MGI : points aux coordonnées rondes dont le cosinus de θ₂ vaut exactement 0,5, 0 ou −0,5 ; x > 0
const TIR_MGI = [[300, 50], [50, 300], [270, 140], [140, 270], [150, 200], [240, 70], [70, 240], [170, 60], [60, 170], [150, 100], [100, 150]].flatMap(([x, y]) => [{ x, y }, { x, y: -y }]);
const solMGI = (v, coude) => R2.ikRaw([v.x, v.y], { elbow: coude }).q;
// SCARA : pince au-dessus de l'établi (Z ≥ 120), q₄ entre 15° et 150°, φ jamais nul, d₃ et q₄ jamais le même nombre
function tirSCARA() {
  for (;;) {
    const v = { q1: msPioche([-50, -40, -30, -20, -10, 10, 20, 30, 40, 50]), q2: msPioche([30, 40, 50, 60, 70, 80, 90, 100]) * msPioche([-1, 1]), phi: msPioche([-90, -60, -45, -30, 30, 45, 60, 90]), z: msPioche([120, 130, 140, 160, 170, 180, 190, 200, 210, 220, 230, 240, 250]) };
    const q4 = v.phi - v.q1 - v.q2; if (Math.abs(q4) >= 15 && Math.abs(q4) <= 150 && Math.abs(v.q1 + v.q2) >= 10 && q4 !== 300 - v.z) return v;
  }
}
// 6 axes : direction d'approche a, et l'orientation Rz, Ry, Rx de l'outil qui la donne. 0,6 et 0,8 : le recul de 90 mm tombe juste (54 et 72 mm)
const DIR_W = [
  { a: [0, 0, -1], o: [0, 0, 180], t: 'pointée <b>vers le bas</b>' }, { a: [1, 0, 0], o: [0, -90, 180], t: 'pointée <b>vers l’avant</b>' },
  { a: [0, 1, 0], o: [0, 0, 270], t: 'pointée <b>de côté</b>, vers +Y' }, { a: [0, -1, 0], o: [0, 0, 90], t: 'pointée <b>de côté</b>, vers −Y' },
  { a: [0.6, 0, -0.8], o: [0, -Math.asin(0.6) / DEG, 180], t: '<b>inclinée</b> vers le bas et l’avant' }, { a: [0.8, 0, -0.6], o: [0, -Math.asin(0.8) / DEG, 180], t: '<b>inclinée</b> vers le bas et l’avant' },
];
const poseW = v => ({ op: [...v.p, ...DIR_W[v.d].o], cfg: { shoulder: 1, elbow: 1, wrist: 1 } });
function tirPoignet() {      // une pose que le robot atteint loin de toute singularité : à la fin, le bras ne se teinte pas d'orange
  for (;;) {
    const d = msPioche([0, 1, 2, 3, 4, 5]), v = { d, p: [msPioche([350, 400, 450]), msPioche([100, 150, 200]) * (DIR_W[d].a[1] || msPioche([-1, 1])), msPioche([300, 350, 400, 450])] };
    const P = poseW(v), r = solveIK(R6, P.op, P.cfg, R6.q0); if (!r.err && singInfo(R6, r.q).cls === 'ok') return v;
  }
}
const centreW = v => v.p.map((x, i) => Math.round(x - R6.D6 * DIR_W[v.d].a[i]));
// Leçon de calcul à la main : validée quand toutes les valeurs saisies sont justes
const byHand = { check: (R, st) => !!st.numOk, live: () => 'Calcule sur papier ou à la calculatrice, puis saisis tes résultats.' };
// Valeurs des leçons à calcul puis essai : tirage, trou de la plaque lu dans la base (mm), chacun des deux moteurs tourné d'au moins 20°
const trouBase = v => { const c = Math.cos(v.a * DEG), s = Math.sin(v.a * DEG); return [v.ox + v.u * c - v.v * s, v.oy + v.u * s + v.v * c]; };
const tourne20 = tryAxes([0, 1], 20);
// Ce que trouve un élève qui se trompe (champ « fautes » des calculs). k : DEG, ou 1 quand la calculatrice prend les degrés pour des radians
const FAUTE_RAD = 'Ta calculatrice est en <b>radians</b>. Ici, les angles sont en degrés : change son mode (DEG), puis refais le calcul.';
const FAUTE_SOMME = 'Tu as orienté l’avant-bras avec θ₂ seul. Il est porté par le bras : son orientation est <b>θ₁ + θ₂</b>.';
const deuxBras = (a, s, k = DEG) => [200 * Math.cos(a * k) + 150 * Math.cos(s * k), 200 * Math.sin(a * k) + 150 * Math.sin(s * k)];      // bras orienté à a, avant-bras à s
const tournePt = (x, y, a, k = DEG) => [x * Math.cos(a * k) - y * Math.sin(a * k), x * Math.sin(a * k) + y * Math.cos(a * k)];
const ligneMGI = v => { const t = solMGI(v, 1)[1], al = Math.atan2(v.y, v.x) / DEG, ec = t => Math.atan2(150 * Math.sin(t * DEG), 200 + 150 * Math.cos(t * DEG)) / DEG; return { t, al, be: ec(t), ti: 180 - t, bi: ec(180 - t) }; };      // al : ligne épaule – pointe ; be : écart du bras ; ti, bi : les mêmes en prenant l'angle du triangle pour θ₂
const angleTri = (a, b, c) => Math.acos((a * a + b * b - c * c) / (2 * a * b)) / DEG;      // Al-Kashi : angle entre les côtés a et b, en face de c
const ptTxt = p => `(${frInt(p[0])} ; ${frInt(p[1])})`;
const NUL_Q = [-25, 110, -70];      // 3R, « Pilote avec l'espace nul » : de là, flèche ←, la pointe s'arrête au bout de 100 mm (θ₂ en butée, à 150°) ; avec l'espace nul, elle continue tout droit sur plus de 300 mm
// ---------- Delta : ce que ses leçons lisent sur le robot ----------
// Entrée : les leçons donnent des cotes en chiffres (200, 50, 300, 650 mm) et X, Y, Z dans la base ; si l'élève a changé les cotes au pupitre ou le repère de Placer l'outil, ils sont remis.
const dlEntre = (f = () => null) => R => {
  if (!R.sameParams(R.getParams(), R.origin)) { R.pDraft = R.pErr = null; applyParams(R, { ...R.origin }); poserQ(R, R.q0); R.msg = null; abDefaut(R, true); }
  if (PD.frame !== 'base') repChoisir(R, 'base');
  return f(R);
};
// Un bras, plateforme au centre (X = Y = 0) à la hauteur z : le moteur est à 200 mm de l'axe, l'attache à 50. D : moteur – attache ; phi : pente de cette ligne, depuis l'horizontale
// vers le bas ; beta : angle entre elle et le bras (Al-Kashi, côtés 300, D, 650) ; dehors, dedans : les deux angles possibles. Degrés et mm.
const dlBras = z => {
  const D = Math.hypot(150, z), phi = 180 - Math.atan(-z / 150) / DEG, beta = Math.acos((300 ** 2 + D * D - 650 ** 2) / (2 * 300 * D)) / DEG;
  return { D, phi, beta, dehors: phi - beta, dedans: phi + beta };
};
// Lu dans A·Ẋ = B·θ̇ (R.jacobians ; ligne i de A : l'avant-bras i). dlTour : degrés dont tourne le moteur le plus sollicité quand la plateforme descend de 1 mm.
// dlPentes : l'inclinaison de chaque avant-bras, en degrés depuis la verticale. dlDet : |det A| / Lb³, celui de la carte Singularité.
const dlJac = f => R => { const J = R.jacobians(R.q); return J.err ? NaN : f(J, R); };      // la posture affichée passe toujours le MGD : NaN n'arrive pas à l'écran
const dlTour = dlJac(J => Math.max(...[0, 1, 2].map(i => Math.abs(J.A[3 * i + 2] / J.B[4 * i]))) / DEG);
const dlPentes = dlJac((J, R) => [0, 1, 2].map(i => Math.acos(Math.min(1, Math.abs(J.A[3 * i + 2]) / R.Lb)) / DEG));
const dlDet = dlJac(J => Math.abs(J.detAn));
// Refus de la plateforme, d'après le message du MGI : butée d'un moteur, bras tendu, pièces qui se touchent. Relevé une fois la commande lâchée, pas au passage.
const DL_REFUS = [['butée', /^Butée/], ['bras tendu', /^Trop loin/], ['contact', /toucherait/]];
// Caméra des leçons où la plateforme descend très bas : visée 230 mm sous celle des vues Iso, Face et Côté, pour que la barre et les messages du bas ne la cachent pas. x, y, z : direction du regard.
const dlVue = (x, y, z) => { const k = 2930 / Math.hypot(x, y, z); return { pos: [x * k, y * k, z * k - 420], target: [0, 0, -420] }; };
const dlLache = () => !T.drag && !(UI.gl && UI.gl.va);
const MISSIONS = {
  r2: [
    { id: 'moteurs', t: 'Pilote les moteurs', view: 'dessus', pan: 'q', k: 'MGD : des angles donnés fixent une seule position de l’outil.',
      task: 'Dans <b class="tq">Moteurs</b>, règle l’épaule à <b>θ₁ = 90°</b> et le coude à <b>θ₂ = −90°</b>.',
      ask: { q: msDon('Ce robot tient un stylo. Son bras mesure 200 mm, son avant-bras 150 mm. À 0°, les deux sont alignés sur l’axe x. θ₁ tourne le bras ; θ₂ tourne l’avant-bras par rapport au bras. Un angle positif va de x vers y.', 'Avec θ₁ = 90° et θ₂ = −90°, où est la pointe du stylo ?'),
        opts: ['x = 150, y = 200', 'x = 200, y = 150', 'x = 0, y = 350'], ok: 0, why: 'Avec θ₁ = 90°, le bras (200 mm) est le long de y. Avec θ₂ = −90°, l’avant-bras (150 mm) revient à angle droit, le long de x.' },
      check: R => Math.abs(R.q[0] - 90) < 3 && Math.abs(R.q[1] + 90) < 3,
      live: R => `θ₁ = <b>${fr(R.q[0], 0)}°</b> (vise 90°) · θ₂ = <b>${fr(R.q[1], 0)}°</b> (vise −90°)`,
      hint: 'θ₁ se mesure depuis l’axe X rouge, θ₂ depuis le prolongement du bras : les secteurs bleus le montrent. Un angle positif va de X vers Y.',
      learn: 'La pointe est en <b>x = 150, y = 200</b>. C’est le <b>modèle géométrique direct (MGD)</b> : pour des angles donnés, l’outil ne peut être qu’à un seul endroit.' },
    { id: 'mgd', t: 'Calcule le MGD à la main', view: 'dessus', parts: true, k: 'MGD du 2R : x = L₁·cos θ₁ + L₂·cos(θ₁+θ₂), y = L₁·sin θ₁ + L₂·sin(θ₁+θ₂).',
      tire: () => msPioche(TIR_MGD),
      task: v => `Sans toucher au robot. Le bras mesure L₁ = 200 mm, l’avant-bras L₂ = 150 mm. Calcule où sera la pointe pour <b>θ₁\u00a0=\u00a0${msD(v.a)}°</b> et <b>θ₂\u00a0=\u00a0${msD(v.b)}°</b>. En bas, <b>Schéma</b> montre ces grandeurs sur le robot.`,
      num: { q: 'Position de la pointe, à 2 mm près', f: [{ l: 'x', u: 'mm', v: v => R2.fk([v.a, v.b]).op[0], tol: 2 }, { l: 'y', u: 'mm', v: v => R2.fk([v.a, v.b]).op[1], tol: 2 }],
        then: (R, v) => { setMode(R, 'joint'); R.q = [v.a, v.b]; },
        ex: { v: { a: 80, b: -20 }, r: [109.7, 326.9], q: 'Autres angles : θ₁ = 80° et θ₂ = −20°.',
          l: [['L’avant-bras est porté par le bras', 'θ₁ + θ₂ = 80° − 20° = 60°'], ['Sur x, un cosinus par segment', 'x = 200·cos 80° + 150·cos 60°', '= 34,7 + 75 = <b class="tx">109,7 mm</b>'], ['Sur y, un sinus par segment', 'y = 200·sin 80° + 150·sin 60°', '= 197 + 129,9 = <b class="tx">326,9 mm</b>']] },
        piste: 'Cherche d’abord l’orientation de l’avant-bras par rapport à l’axe x. Ajoute ensuite la part de chaque segment : cosinus sur x, sinus sur y.',
        fautes: [{ f: v => [deuxBras(v.a, v.b)], t: FAUTE_SOMME },
          { f: v => [deuxBras(v.a, v.a + v.b).reverse()], t: 'Tu as échangé sinus et cosinus. Les angles partent de l’axe x : le <b>cosinus</b> donne la part sur x, le <b>sinus</b> la part sur y.' },
          { f: v => v.b < 0 ? [deuxBras(v.a, v.a - v.b)] : [], t: 'Tu as perdu le signe de θ₂. Il est <b>négatif</b> : l’avant-bras tourne dans l’autre sens, et θ₁ + θ₂ est plus petit que θ₁.' },
          { f: v => v.a + v.b < 0 ? [deuxBras(v.a, -v.a - v.b)] : [], t: 'Tu as perdu le signe de θ₁ + θ₂. Cette somme est <b>négative</b> : l’avant-bras pointe vers les y négatifs, il fait baisser y.' },
          { partout: true, f: v => [deuxBras(v.a, v.a + v.b, 1)], t: FAUTE_RAD }] },
      ...byHand,
      hint: v => `Calculatrice en degrés : x = 200·cos ${v.a}° + 150·cos(${v.a}° ${msS(v.b)}°) et y = 200·sin ${v.a}° + 150·sin(${v.a}° ${msS(v.b)}°). Le second segment est orienté par la <b>somme</b> θ₁ + θ₂, pas par θ₂ seul.`,
      learn: v => `La pointe est en <b>x\u00a0=\u00a0${msD(R2.fk([v.a, v.b]).op[0])}, y\u00a0=\u00a0${msD(R2.fk([v.a, v.b]).op[1])}</b>. Chaque segment ajoute sa part sur x et sur y, tracée sur les axes : en <b class="c1">vert</b> le bras, en <b class="c2">rose</b> l’avant-bras. L’avant-bras est porté par le bras : son orientation est <b>θ₁ + θ₂</b>, ici ${msD(v.a + v.b)}°. La carte « Calcul » de l’écran Piloter refait ces lignes en direct, avec les valeurs du robot.` },
    { id: 'cible', t: 'Vise la cible', view: 'dessus', pan: 'q', k: 'Chercher les angles qui mènent à un point, c’est résoudre un MGI.', goal: [-100, 250, 0],
      task: `Amène la pointe sur la ${TGT} en ne réglant que les deux moteurs, θ₁ et θ₂.`,
      check: R => R.mode === 'joint' && dist(tipOf(R), [-100, 250, 0]) < 12,
      live: R => R.mode !== 'joint' ? 'Règle les moteurs toi-même : ici, c’est toi qui cherches les angles.' : gap(R, [-100, 250, 0]),
      hint: 'Oriente d’abord le bras avec θ₁, puis règle la distance en pliant le coude avec θ₂. Affine en alternant.',
      learn: 'Tu viens de chercher à tâtons les angles qui donnent une position voulue. C’est le problème inverse : le <b>modèle géométrique inverse (MGI)</b>.' },
    { id: 'mgi-auto', t: 'Laisse le robot calculer', view: 'dessus', pan: 'x', k: 'En mode opérationnel, tu donnes X et le robot calcule q.', goal: [250, -120, 0],
      task: `Nouvelle ${TGT}. Glisse le <b class="tx">point orange</b>, au bout du stylo, jusqu’à la cible. Tu peux aussi régler X et Y dans <b class="tx">Placer l’outil</b>.`,
      ask: { q: 'Quand tu déplaces l’outil, qui calcule θ₁ et θ₂ ?', opts: ['Le robot, avec le MGI', 'Toi, en réglant les moteurs', 'Personne'], ok: 0, why: 'Tu imposes x et y ; le robot en déduit ses angles en continu. Regarde les étiquettes bleues changer toutes seules.' },
      check: R => R.mode === 'op' && !R.err && dist(tipOf(R), [250, -120, 0]) < 10,
      live: R => R.mode !== 'op' ? 'Glisse le point orange, ou règle X et Y dans Placer l’outil.' : gap(R, [250, -120, 0]),
      hint: 'Dans Placer l’outil, règle X = 250 et Y = −120 : clique une valeur pour l’écrire.',
      learn: 'Tu penses « outil », le robot traduit en angles : c’est le <b>MGI</b>. La carte « Calcul » de l’écran Piloter le suit ligne par ligne.' },
    { id: 'reperes', t: 'Change de repère', view: 'dessus', pan: 'x rep', geste: true, k: 'Repères : p = o + R·p′, une rotation et un décalage pour passer de la plaque à la base.',
      tire: () => { let v; do v = { ox: msPioche([140, 150, 160, 170, 180]), oy: msPioche([60, 70, 80, 90, 100]), a: msPioche([20, 25, 30, 35, 40]), u: msPioche([50, 60, 70, 80, 90]), v: msPioche([30, 40, 50, 60]) }; while (v.u <= v.v || Math.hypot(...trouBase(v)) > 320); return v; },
      plaque: v => ({ o: [v.ox, v.oy], a: v.a, l: 120, h: 90, t: [v.u, v.v] }), goal: v => [...trouBase(v), 0],
      ask: { q: 'Une plaque percée d’un trou est posée devant le robot. On la fait glisser sur la table. Quelles coordonnées du trou changent ?', opts: ['Celles mesurées depuis la plaque', 'Celles mesurées depuis le robot', 'Les deux'], ok: 1, why: 'Vu de la plaque, le trou reste toujours au même endroit. Vu de la base du robot, il s’est déplacé.' },
      enter: () => { PD.frame = 'base'; return null; }, pose: R => poserQ(R, [-55, 100]),      // bras à l'écart de la plaque ; de là, écrire X puis Y (ou Y puis X) dans la plaque ne sort jamais de portée
      task: v => v.ok ? `Juste. Le robot sait aussi faire ce calcul. Dans <b class="tx">Placer l’outil</b>, choisis <b>Le mien</b> : c’est ici le repère de la plaque. Écris <b>X = ${v.u}</b> et <b>Y = ${v.v}</b>.`
        : `Vue de la base, l’origine de la plaque est en <b>x = ${v.ox}</b>, <b>y = ${v.oy}</b>, et la plaque est tournée de <b>${v.a}°</b>. Vu de la plaque, le trou est en <b>X = ${v.u}</b>, <b>Y = ${v.v}</b> (en mm).`,
      num: { q: 'Le trou vu de la base, à 2 mm près', f: [{ l: 'x', u: 'mm', v: v => trouBase(v)[0], tol: 2, d: 1 }, { l: 'y', u: 'mm', v: v => trouBase(v)[1], tol: 2, d: 1 }], then: (R, v) => { v.ok = true; },
        ex: { v: { ox: 100, oy: 50, a: 60, u: 40, v: 20 }, r: [102.7, 94.6], q: 'Autre plaque : origine en (100\u00a0; 50), tournée de 60°. Trou en X = 40, Y = 20.',
          l: [['Tourne : ce que X et Y donnent sur x', '40·cos 60° − 20·sin 60°', '= 20 − 17,3 = 2,7 mm'], ['Et ce qu’ils donnent sur y', '40·sin 60° + 20·cos 60°', '= 34,6 + 10 = 44,6 mm'], ['Décale : ajoute l’origine de la plaque', 'x = 100 + 2,7 = <b class="tx">102,7 mm</b>', 'y = 50 + 44,6 = <b class="tx">94,6 mm</b>']] },
        piste: 'Tourne d’abord : cherche ce que X et Y de la plaque donnent le long de x, puis de y. Décale ensuite : ajoute la position de son origine.',
        fautes: [{ f: v => [[v.ox + v.u, v.oy + v.v]], t: 'Tu as ajouté X et Y sans les tourner. La plaque est tournée : avancer le long de son X, c’est avancer un peu sur x <b>et</b> un peu sur y.' },
          { f: v => { const [x, y] = tournePt(v.u, v.v, -v.a); return [[v.ox + x, v.oy + y], [v.ox + x, null], [null, v.oy + y]]; }, t: 'Un sinus a le mauvais signe. La plaque est tournée de x vers y : avancer le long de son X fait monter sur y, avancer le long de son Y fait <b>reculer</b> sur x.' },
          { f: v => [tournePt(v.u, v.v, v.a)], t: 'Tu as bien tourné, mais tes valeurs partent de l’origine de la plaque. Le robot mesure depuis <b>sa base</b> : ajoute la position de cette origine.' },
          { f: v => [tournePt(v.ox + v.u, v.oy + v.v, v.a)], t: 'Tu as ajouté l’origine <b>avant</b> de tourner : elle a tourné avec le trou. Elle est déjà mesurée dans la base : tourne seulement X et Y.' },
          { partout: true, f: v => { const [x, y] = tournePt(v.u, v.v, v.a, 1); return [[v.ox + x, v.oy + y]]; }, t: FAUTE_RAD }] },
      check: (R, st) => !!st.numOk && R.mode === 'op' && !R.err && repNom(R) === 'util' && dist(tipOf(R), [...trouBase(st.tir), 0]) < 1.5,
      live: (R, st) => { if (repNom(R) !== 'util') return 'Clique « Le mien », dans Placer l’outil.'; const p = poseDans(R), t = tipOf(R); return `Pointe, vue de…<br>la plaque : <b>${ptTxt(p)}</b><br>la base : <b>${ptTxt(t)}</b>`; },
      hint: v => v.ok ? 'Clique une valeur, écris le nombre, puis Entrée. Les flèches rouge et verte posées sur la plaque montrent son X et son Y.' : `Tourne d’abord (${v.u} ; ${v.v}) de ${v.a}°, puis ajoute l’origine : x = ${v.ox} + ${v.u}·cos ${v.a}° − ${v.v}·sin ${v.a}° et y = ${v.oy} + ${v.u}·sin ${v.a}° + ${v.v}·cos ${v.a}°.`,
      learn: v => `Un seul point, deux lectures : <b>${ptTxt([v.u, v.v])}</b> dans la plaque, <b>${ptTxt(trouBase(v))}</b> dans la base. On passe de l’une à l’autre par une <b>rotation</b> puis un <b>décalage</b>. En atelier, on apprend au robot le repère de la pièce : si elle bouge, on corrige ce repère, pas les points du programme.` },
    { id: 'postures', t: 'Change de posture sur place', view: 'iso', pan: 'c', k: 'Le MGI du 2R a deux solutions : coude droit ou coude gauche.',
      task: 'Le bras <b>fantôme</b> montre une autre façon d’atteindre le même point. Fais-y passer le robot avec les boutons <b>Coude</b> de la carte <b>Postures</b>.',
      ask: { q: 'Combien de postures amènent l’outil exactement sur ce point ?', opts: ['Une seule', 'Deux', 'Une infinité'], ok: 1, why: 'Coude d’un côté ou de l’autre : θ₂ positif (coude droit) ou négatif (coude gauche).' },
      ...flip('elbow'),
      hint: 'Les boutons Coude sont dans la carte Postures, à droite. Un bouton barré : cette posture n’existe pas ici.',
      learn: 'L’outil n’a pas bougé, les angles ont changé : <b>le MGI a plusieurs solutions</b>. D’une posture à l’autre, θ₂ a seulement changé de signe : positif <b>coude droit</b>, négatif <b>coude gauche</b>.' },
    { id: 'mgi', t: 'Calcule le MGI à la main', view: 'dessus', k: 'MGI du 2R : cos θ₂ par Al-Kashi, puis θ₁ = atan2(y, x) − atan2(L₂·sin θ₂, L₁ + L₂·cos θ₂).',
      tire: () => msPioche(TIR_MGI),
      task: v => `Sans toucher au robot. La pointe doit aller en <b>x\u00a0=\u00a0${msD(v.x)}\u00a0mm</b>, <b>y\u00a0=\u00a0${msD(v.y)}\u00a0mm</b>. Calcule les <b>deux</b> postures qui y mènent (L₁ = 200, L₂ = 150). <b>Coude droit</b> : θ₂ positif. <b>Coude gauche</b> : θ₂ négatif.`,
      num: { q: 'Les deux solutions, à 1° près', f: [{ l: 'θ₂ coude droit', u: '°', v: v => solMGI(v, 1)[1], tol: 1 }, { l: 'θ₁ coude droit', u: '°', v: v => solMGI(v, 1)[0], tol: 1 }, { l: 'θ₂ coude gauche', u: '°', v: v => solMGI(v, -1)[1], tol: 1 }, { l: 'θ₁ coude gauche', u: '°', v: v => solMGI(v, -1)[0], tol: 1 }],
        then: (R, v) => { setMode(R, 'op'); R.target = [v.x, v.y]; R.cfg = { elbow: 1 }; solveCurrent(R); },
        ex: { v: { x: 240, y: 230 }, r: [36.9, 28.1, -36.9, 59.5], q: 'Autre point : x = 240 mm, y = 230 mm. r : sa distance à l’épaule ; γ : l’angle du coude.',
          l: [['Al-Kashi : γ, dans le triangle', 'r² = 240² + 230² = 110 500', 'cos γ = (200² + 150² − r²)', '/ (2·200·150) = −0,8', 'γ = 143,1°'], ['θ₂ part du prolongement du bras', 'droit |180° − 143,1° = <b class="tq">36,9°</b>', 'gauche |<b class="tq">−36,9°</b>'],
            ['α vise la pointe, β écarte le bras', 'α = atan(230 / 240) = 43,8°', 'β = atan(150·sin 36,9° /', '(200 + 150·cos 36,9°)) = 15,7°'], ['θ₁ : retire β, ou ajoute β', 'droit |43,8° − 15,7° = <b class="tq">28,1°</b>', 'gauche |43,8° + 15,7° = <b class="tq">59,5°</b>']] },
        piste: 'Dans le triangle épaule, coude, pointe, Al-Kashi donne l’angle du coude ; θ₂, lui, part du prolongement du bras. Pour θ₁, trouve la direction de la pointe, puis l’écart entre le bras et elle.',
        fautes: [{ f: v => { const m = ligneMGI(v); return [[m.ti, null, -m.ti, null], [m.ti, m.al - m.bi, -m.ti, m.al + m.bi]]; }, t: 'Al-Kashi t’a donné l’angle <b>à l’intérieur</b> du triangle. θ₂ se mesure depuis le prolongement du bras : ces deux angles font 180° à eux deux.' },
          { f: v => { const m = ligneMGI(v); return [[-m.t, m.al + m.be, m.t, m.al - m.be]]; }, t: 'Tu as échangé les deux postures. Coude droit : θ₂ <b>positif</b>. Coude gauche : θ₂ <b>négatif</b>.' },
          { f: v => { const m = ligneMGI(v); return [[null, m.al + m.be, null, m.al - m.be]]; }, t: 'Ce θ₁ est celui de l’<b>autre coude</b>. Coude droit, le bras part en retrait de la ligne épaule – pointe : θ₁ est plus petit que l’angle de cette ligne. Coude gauche, il est plus grand.' },
          { f: v => { const m = ligneMGI(v); return [[null, m.al, null, m.al]]; }, t: 'Tu as donné l’angle de la ligne épaule – pointe. Le coude est plié : le bras n’est pas sur cette ligne, il faut encore l’<b>écart</b> entre les deux.' },
          { partout: true, f: v => { const m = ligneMGI(v); return [[m.t * DEG, (m.al - m.be) * DEG, -m.t * DEG, (m.al + m.be) * DEG]]; }, t: 'Tes angles sont en <b>radians</b>. Règle ta calculatrice en degrés (DEG), puis refais le calcul.' }] },
      ...byHand,
      hint: v => `Al-Kashi, avec θ₂ = 180° moins l’angle du triangle : cos θ₂ = (x² + y² − L₁² − L₂²) / (2·L₁·L₂) = (${v.x}² + ${msP(v.y)}² − 200² − 150²) / 60 000 = ${msD((v.x * v.x + v.y * v.y - 62500) / 60000)}. θ₂ est l’arccosinus de ce nombre : positif coude droit, négatif coude gauche. Ensuite θ₁ = atan2(${msD(v.y)}, ${v.x}) − atan2(150·sin θ₂, 200 + 150·cos θ₂). Ici, atan2(b, a) = atan(b / a).`,
      learn: v => `Le ± de l’arccosinus donne les <b>deux solutions du MGI</b> : (θ₁ ; θ₂) = <b>(${solMGI(v, 1).map(x => msD(x) + '°').join('\u00a0;\u00a0')})</b> et <b>(${solMGI(v, -1).map(x => msD(x) + '°').join('\u00a0;\u00a0')})</b>. Pour vérifier, remets-les dans le MGD : tu retombes sur ${msTriplet([v.x, v.y])}. Le robot est sur la première, le fantôme montre l’autre.` },
    { id: 'limite', t: 'Trouve la limite', view: 'dessus', pan: 'm x', k: 'L’espace de travail s’arrête là où le bras est tendu : c’est une singularité.',
      task: 'Affiche l’<b>Espace de travail</b> (panneau Montrer), puis éloigne l’outil de la base jusqu’à ce que le robot ne suive plus.',
      ask: { q: msDon('Le bras mesure 200 mm, l’avant-bras 150 mm.', 'Jusqu’à quelle distance de la base l’outil peut-il aller ?'), opts: ['200 mm', '350 mm', '500 mm'], ok: 1, why: 'Bras tendu, les longueurs s’ajoutent : 200 + 150 = 350 mm.' },
      check: R => showWS && (Math.abs(R.q[1]) < 3 || (R.mode === 'op' && /Trop loin/.test(R.err || ''))),
      live: R => !showWS ? 'Clique « Espace de travail », dans le panneau Montrer.' : `Distance base – outil : <b>${frInt(Math.hypot(...tipOf(R)))} mm</b>`,
      hint: 'Glisse le point orange bien au-delà de la zone colorée, ou pousse X à fond dans Placer l’outil.',
      learn: 'La zone colorée est l’<b>espace de travail</b>. Sur son bord extérieur, le bras est tendu (θ₂ = 0) : coude droit et coude gauche deviennent la même posture. C’est une <b>singularité</b>. Au-delà, le MGI n’a aucune solution.' },
    { id: 'movej-movel', t: 'MoveJ contre MoveL', view: 'dessus', pan: 'tr', k: 'MoveJ : les angles vont tout droit. MoveL : l’outil va tout droit.',
      task: 'Dans <b>Choisis le mouvement</b>, lance <b class="tq">MoveJ</b>, puis <b class="tx">MoveL</b>. Les points A et B se glissent sur la scène.',
      ask: { q: msDon('Le robot doit aller de A à B. Avec <b>MoveJ</b>, chaque moteur tourne d’un trait jusqu’à son angle final. Avec <b>MoveL</b>, le robot recalcule ses angles tout le long du trajet.', 'Avec lequel la pointe trace-t-elle une ligne droite ?'), opts: ['MoveJ', 'MoveL', 'Les deux'], ok: 1,
        why: 'L comme « linéaire ». J vient de « joint », articulation en anglais : chaque moteur va droit à son angle final, et la pointe décrit une courbe.' },
      ...ab,
      hint: 'Écarte A et B : la différence saute aux yeux sur les traits laissés par le stylo. « Jouer les deux » lance les deux mouvements à la suite.',
      learn: '<b>MoveJ</b> : les angles vont tout droit d’une valeur à l’autre, la pointe trace une courbe. <b>MoveL</b> : la pointe va tout droit, car le robot recalcule le MGI tout au long du trajet.' },
    { id: 'jacobienne', t: 'Découvre la jacobienne', view: 'dessus', pan: 'q', geste: true, k: 'Ẋ = J·q̇. Une colonne de J : la vitesse de la pointe quand un seul moteur tourne, à 1 rad/s.',
      tire: () => { let v; do v = { q1: msPioche([10, 20, 30, 40]), q2: msPioche([30, 40, 50, 60, 70, 80]) }; while (v.q1 + v.q2 === 90); return v; },
      ask: { q: 'Le trait bleu va de l’axe 1 à la pointe. Si seul le moteur 1 tourne, dans quelle direction part la pointe ?', opts: ['Le long de l’avant-bras', 'Le long du trait bleu', 'À angle droit du trait bleu'], ok: 2, why: 'La pointe décrit un cercle centré sur l’axe 1. Sa vitesse est à angle droit du rayon, et vaut rayon × vitesse du moteur (en rad/s).' },
      pose: (R, v) => poserQ(R, [v.q1, v.q2]), enter: R => { UI.qi = 0; return { q: R.q.slice() }; },
      levier: (R, st) => { const pas = msStepNow(MISSIONS[R.id][st.i], st); return pas === 'calcul' ? [{ i: 1 }] : pas === 'essai' ? [{ i: UI.qi, col: true }] : pas === 'retiens' ? [{ i: 0, col: true }, { i: 1, col: true }] : [{ i: 0 }]; },
      task: v => v.ok ? 'Juste. Vérifie sur le robot : dans <b class="tq">Moteurs</b>, tourne θ₁ seul, puis θ₂ seul, d’au moins 20° chacun. La flèche orange reste à angle droit du trait bleu.'
        : `Le robot est à <b>θ₁ = ${v.q1}°</b>, <b>θ₂ = ${v.q2}°</b>. Seul le moteur 2 tourne, à <b>1 rad/s</b> : la pointe pivote autour du coude, à L₂ = 150 mm. Trouve sa vitesse le long de x, notée <b>ẋ</b> (« x point »), et le long de y, <b>ẏ</b>.`,
      num: { q: 'Sa vitesse, à 2 mm/s près', f: [{ l: 'ẋ', u: 'mm/s', v: v => -150 * Math.sin((v.q1 + v.q2) * DEG), tol: 2, d: 1 }, { l: 'ẏ', u: 'mm/s', v: v => 150 * Math.cos((v.q1 + v.q2) * DEG), tol: 2, d: 1 }], then: (R, v) => { v.ok = true; },
        ex: { v: { q1: 50, q2: -20 }, r: [-75, 129.9], q: 'Autre posture : θ₁ = 50°, θ₂ = −20°.',
          l: [['Orientation de l’avant-bras', 'θ₁ + θ₂ = 50° − 20° = 30°'], ['À angle droit, dans le sens positif', '30° + 90° = 120°'], ['Vitesse : rayon × vitesse du moteur', '150 mm × 1 rad/s = 150 mm/s'], ['Ses parts sur x et sur y', 'ẋ = 150·cos 120° = <b class="tx">−75 mm/s</b>', 'ẏ = 150·sin 120° = <b class="tx">129,9 mm/s</b>']] },
        piste: 'Cherche d’abord l’orientation de l’avant-bras : la vitesse est à angle droit, du côté où le moteur tourne (de x vers y). Sépare ensuite cette flèche en deux parts, sur x et sur y.',
        fautes: [{ f: v => { const s = (v.q1 + v.q2) * DEG; return [[150 * Math.cos(s), 150 * Math.sin(s)]]; }, t: 'Tu as donné la direction de l’avant-bras. La pointe tourne autour du coude : sa vitesse est <b>à angle droit</b> de l’avant-bras.' },
          { f: v => { const s = (v.q1 + v.q2) * DEG, x = 150 * Math.sin(s), y = -150 * Math.cos(s); return [[x, null], [null, y], [x, y]]; }, t: 'Un signe est à l’envers. Le moteur tourne de x vers y : imagine la pointe qui pivote autour du coude, et regarde de quel côté elle part sur x, puis sur y.' },
          { f: v => [[-150 * Math.sin(v.q2 * DEG), 150 * Math.cos(v.q2 * DEG)]], t: FAUTE_SOMME },
          { f: v => { const [x, y] = deuxBras(v.q1, v.q1 + v.q2); return [[-y, x]]; }, t: 'Tu as pris la distance de l’axe 1 à la pointe. Ici, seul le <b>moteur 2</b> tourne : la pointe pivote autour du coude.' },
          { partout: true, f: v => [[-150 * Math.sin(v.q1 + v.q2), 150 * Math.cos(v.q1 + v.q2)]], t: FAUTE_RAD }] },
      check: (R, st) => !!st.numOk && tourne20.check(R, st),
      live: (R, st) => `θ₁ seul ${tick(st.seen[0])} · θ₂ seul ${tick(st.seen[1])}<br>Colonne ${UI.qi + 1} de J : <b>${ptTxt(colonneJ(R, R.q, UI.qi))}</b> mm/s`,
      hint: v => v.ok ? 'Le trait bleu va de l’axe qui tourne à la pointe : c’est le bras de levier. Plus il est long, plus la pointe va vite.' : `La vitesse vaut 150 × 1 = 150 mm/s, à angle droit de l’avant-bras. Il est orienté à θ₁ + θ₂ = ${v.q1 + v.q2}°, donc ẋ = −150·sin ${v.q1 + v.q2}° et ẏ = 150·cos ${v.q1 + v.q2}°.`,
      learn: '<b>Ẋ = J·q̇</b>. Ẋ est la vitesse de la pointe (ẋ ; ẏ). q regroupe les angles (θ₁ ; θ₂), et q̇ leurs vitesses. La <b>jacobienne J</b> est un tableau de nombres : <b>une colonne par moteur</b>, une ligne par direction (x, y). La colonne 1 est la flèche du moteur 1 : la vitesse de la pointe quand lui seul tourne, à 1 rad/s. Quand les deux tournent, leurs effets s’ajoutent. J change avec la posture.' },
    { id: 'mobilite', t: 'Lis la carte de mobilité', view: 'dessus', pan: 'm q', labo: 'ellipses', k: '|det J| = L₁·L₂·|sin θ₂| : maximal coude à angle droit, nul bras tendu.',
      task: 'Affiche l’<b>Espace de travail</b> (panneau Montrer) : plus il est orange, plus l’outil se déplace facilement. Amène la pointe là où la couleur est la plus vive.',
      ask: { q: msDon('Les deux colonnes de la jacobienne J sont deux flèches : la vitesse de la pointe quand un seul moteur tourne. Elles forment deux côtés d’un parallélogramme. Son aire est le <b>déterminant</b> de J, noté |det J| : grande si les flèches sont longues et écartées.', 'Dans quelle posture cette aire est-elle la plus grande ?'), opts: ['Bras tendu', 'Coude à angle droit', 'Bras replié à fond'], ok: 1,
        why: '|det J| = L₁·L₂·|sin θ₂| : il est maximal pour θ₂ = ±90°. Bras tendu, les deux flèches sont alignées et l’aire est nulle : les deux moteurs poussent la pointe dans la même direction. C’est une <b>singularité</b>.' },
      levier: (R, st) => /predis|verdict/.test(msStepNow(MISSIONS[R.id][st.i], st)) ? [{ i: 0, col: true }, { i: 1, col: true }] : [],
      check: R => showWS && Math.abs(Math.abs(R.q[1]) - 90) < 4,
      live: R => !showWS ? 'Clique « Espace de travail », dans le panneau Montrer.' : `|det J| = <b>${frInt(R.L1 * R.L2 * Math.abs(Math.sin(R.q[1] * DEG)))} mm²</b> (maximum ${frInt(R.L1 * R.L2)}) · θ₂ = ${fr(R.q[1], 0)}°`,
      hint: 'La couleur ne dépend que de θ₂, donc de la distance à la base : vise un peu après le milieu de l’anneau, à 250 mm de la base : θ₂ = 90° ou −90°.',
      learn: 'La couleur de la zone est <b>|det J|</b>, maximal coude à angle droit. L’<b>ellipse de vitesse</b>, dans Montrer, dessine les vitesses que la pointe peut prendre : sa surface est proportionnelle à |det J|. Vers le bord extérieur, pâle, elle s’aplatit : l’outil approche d’une <b>singularité</b> et perd une direction de mouvement.' },
    { id: 'vitesse', labo: 'ellipses', t: 'Pilote en vitesse', view: 'dessus', pan: 'pup', k: 'q̇ = J⁻¹·Ẋ : près du bras tendu, J⁻¹ explose.', open: 'jogbox',
      task: `Dans <b>Pilotage en vitesse</b> (pupitre complet, ${OU_PUP}), va jusqu’au bras tendu de deux façons : avec <b>J⁻¹ exacte</b>, puis avec les <b>moindres carrés amortis</b>. Compare les jauges des moteurs.`,
      ask: { q: 'Pour que l’outil avance à vitesse constante vers le bras tendu, que doivent faire les moteurs ?', opts: ['Ralentir', 'Tourner de plus en plus vite', 'Rien de spécial'], ok: 1, why: 'q̇ = J⁻¹·Ẋ : c’est Ẋ = J·q̇ lu à l’envers, pour trouver la vitesse des moteurs (q̇) à partir de celle de l’outil (Ẋ). J⁻¹ grandit comme 1/sin θ₂ : à l’approche de θ₂ = 0, il faudrait des vitesses de moteur infinies.' },
      enter: R => { Object.assign(JOG, { seen: {}, meth: 'exact', v: 100, lam: 40 }); return { d: 0, p: tipOf(R) }; },
      // d : chemin fait par l'outil en moindres carrés amortis depuis le dernier retour à θ₂ = 45° ; de là au bras tendu (θ₂ < 15°), il avance de 25 mm. Bras déjà tendu, il ne bouge pas : l'essai ne compte pas
      // Bras exactement tendu, aucun des deux calculs ne sait plus le plier : « Rapprocher de la base » repart alors d'un demi-degré, invisible à l'écran
      check: (R, st) => { const N = st.ref, S = st.seen, p = tipOf(R), a = Math.abs(R.q[1]); if (JOG.seen.sat) S[0] = true; if (JOG.dir === 'in' && a < 0.5) R.q[1] = 0.5;
        if (S[0] && a >= 45) { S[1] = true; N.d = 0; } else if (S[1] && JOG.dir && JOG.meth === 'dls') N.d += dist(p, N.p); N.p = p; return !!S[1] && N.d >= 20 && a < 15; },
      live: (R, st) => { const S = st.seen, a = Math.abs(R.q[1]), loin = a < 45 && !(JOG.meth === 'dls' && st.ref.d > 0);
        return !S[0] ? '<b>1.</b> Avec <b>J⁻¹ exacte</b>, maintiens <b>Éloigner de la base</b> jusqu’au bras tendu.'
          : !S[1] || loin ? `<b>2.</b> Reviens en arrière : maintiens <b>Rapprocher de la base</b> jusqu’à θ₂ = 45° (ici ${fr(a, 0)}°).`
          : JOG.meth !== 'dls' ? '<b>3.</b> Choisis <b>Moindres carrés amortis</b>.' : '<b>4.</b> Maintiens de nouveau <b>Éloigner de la base</b>, et regarde les jauges.'; },
      hint: 'Les jauges montrent la vitesse que chaque moteur devrait prendre : au-delà du trait (100 %), il sature et tout ralentit. Les deux façons de calculer se choisissent sous le curseur v.',
      learn: 'Avec <b>J⁻¹</b>, l’outil suit la vitesse demandée jusqu’à ce que les moteurs saturent, puis il s’arrête presque. Les <b>moindres carrés amortis</b> acceptent un compromis : l’outil n’obéit plus tout à fait (il ralentit plus tôt, et peut dévier), mais les moteurs restent loin de leur maximum. C’est ainsi qu’on passe près d’une singularité.' },
    { id: 'profils', labo: 'asserv', t: 'Trapèze ou triangle', view: 'dessus', pan: 'tr pup', loi: true, k: 'Profil de vitesse : le trapèze a un palier à V<sub>max</sub>, le triangle n’en a pas.', open: 'lawbox',
      task: 'Dans <b>Choisis le mouvement</b>, lance <b class="tq">MoveJ</b> deux fois : avec le profil <b>Trapèze</b>, puis <b>Triangle</b>. Le profil se choisit dans le pupitre complet, ' + OU_PUP + '. Compare les durées.',
      ask: { q: msDon('Un moteur peut accélérer, garder une vitesse constante, puis freiner : la courbe de sa vitesse dessine un <b>trapèze</b>. Il peut aussi accélérer puis freiner aussitôt : un <b>triangle</b>. Les limites de vitesse et d’accélération sont les mêmes.', 'Sur un long trajet, avec lequel arrive-t-il le plus tôt ?'),
        opts: [msForme('M2 16L10 3H26L34 16', 'Trapèze'), msForme('M2 16L18 3L34 16', 'Triangle')], ok: 0, why: 'Le trapèze accélère à fond jusqu’à la vitesse maximale V<sub>max</sub>, puis la garde. Sans palier, le triangle doit accélérer moins fort pour ne pas dépasser V<sub>max</sub> : il met plus longtemps. Sur un trajet trop court pour atteindre V<sub>max</sub>, les deux sont identiques.' },
      enter: R => ({ old: { ...(R.played || {}) } }),
      check: (R, st) => ['trap', 'tri'].every(p => (R.played || {})['J:' + p] > (st.ref.old['J:' + p] || 0)),
      live: (R, st) => ['trap', 'tri'].map(p => `MoveJ ${PROFILES[p]} ${tick((R.played || {})['J:' + p] > (st.ref.old['J:' + p] || 0))}`).join(' · '),
      hint: 'Écarte A et B sur la scène : le trajet doit être long. Dans l’écran Courbes, l’abscisse est le temps. Vitesses et accélérations y sont en % du maximum de chaque moteur : l’axe qui touche 100 % fixe la durée.',
      learn: 'Tous les axes suivent la même loi s(t) : ils partent et arrivent <b>ensemble</b>. Le <b>trapèze</b> est le plus court pour des limites données : accélération, palier à V<sub>max</sub>, freinage. Le <b>triangle</b> n’a pas de palier : sur un long trajet, il accélère moins fort et met plus longtemps.' },
    { id: 'dynamique', t: 'Passe à la dynamique', view: 'dessus', pan: 'q', geste: true, labo: 'dyn2r', k: 'Dynamique : τ = M·q̈. Une charge compte pour m·r² dans l’inertie M : le couple dépend de la posture.',
      tire: () => ({ m: msPioche([1, 1.5, 2]), acc: msPioche([8, 10, 12, 15]) }),
      ask: { q: 'L’axe 1 lance le bras et sa charge, toujours avec la même accélération. Dans quelle posture lui faut-il le plus de couple ?', opts: ['Bras tendu', 'Bras replié', 'C’est pareil'], ok: 0, why: 'Bras tendu, la charge est plus loin de l’axe : elle doit aller plus vite, et elle résiste avec un plus grand bras de levier. Sa distance r compte donc deux fois : c’est le r² du calcul.' },
      levier: (R, st) => /essai|retiens/.test(msStepNow(MISSIONS[R.id][st.i], st)) ? [{ i: 0, r: true, m: st.tir.m }] : [],
      task: v => v.ok ? 'Juste. Le coude est à 90° : retrouve ton résultat plus bas. Dans <b class="tq">Moteurs</b>, avec θ₂ seul, <b>tends le bras</b>, puis <b>replie-le</b> à plus de 120°. Regarde le couple.'
        : `Une charge de <b>${fr(v.m, v.m % 1 ? 1 : 0)} kg</b> est au bout du bras (L₁ = 0,20 m, L₂ = 0,15 m). Coude bloqué, l’axe 1 l’accélère à <b>q̈ = ${v.acc} rad/s²</b>. Il lui faut <b>τ = m·r²·q̈</b>, où r est la distance de l’axe 1 à la charge.`,
      num: { q: 'Couple pour la charge, à 0,05 près', f: [{ l: 'bras tendu', u: 'N·m', pos: true, v: v => v.m * 0.35 * 0.35 * v.acc, tol: 0.05, d: 2 }, { l: 'coude à 90°', u: 'N·m', pos: true, v: v => v.m * 0.25 * 0.25 * v.acc, tol: 0.05, d: 2 }],
        then: (R, v) => { v.ok = true; setMode(R, 'joint'); poserQ(R, [25, 90]); UI.qi = 1; },
        ex: { v: { m: 3, acc: 5, L1: 0.4, L2: 0.3 }, r: [7.35, 3.75], q: 'Autre bras : L₁ = 0,40 m, L₂ = 0,30 m. Charge de 3 kg, q̈ = 5 rad/s².',
          l: [['Bras tendu : les longueurs s’ajoutent', 'r = 0,40 + 0,30 = 0,70 m', 'τ = 3 × 0,70² × 5 = <b>7,35 N·m</b>'], ['Coude à 90° : r est l’hypoténuse', 'r² = 0,40² + 0,30² = 0,25 m²', 'τ = 3 × 0,25 × 5 = <b>3,75 N·m</b>']] },
        piste: 'Tout est dans r, la distance en ligne droite de l’axe qui tourne à la charge. Dessine le bras tendu, puis coude à angle droit, et cherche r sur chaque dessin.',
        fautes: [{ f: v => [[v.m * 0.35 * v.acc, v.m * 0.25 * v.acc]], t: 'Tu as pris r au lieu de <b>r²</b>. Loin de l’axe, la charge va plus vite et elle résiste avec un plus grand bras de levier : r compte deux fois.' },
          { f: v => [[v.m * 0.7 * v.acc, v.m * 0.5 * v.acc]], t: 'Tu as doublé r. Au carré, c’est <b>r × r</b>, pas le double de r.' },
          { f: v => [[null, v.m * 0.35 * 0.35 * v.acc]], t: 'Coude plié, la charge est plus près de l’axe : les longueurs ne s’ajoutent plus. Bras et avant-bras font un <b>angle droit</b>, r est le grand côté de ce triangle.' },
          { f: v => [0.2, 0.15].map(r => [null, v.m * r * r * v.acc]), t: 'Tu n’as compté qu’un segment. r va de l’<b>axe 1</b> jusqu’à la <b>charge</b>, en ligne droite.' },
          { f: v => [[v.m * 0.35 * 0.35, v.m * 0.25 * 0.25]], t: 'C’est l’inertie m·r². Pour avoir le couple, il reste à la multiplier par l’<b>accélération</b> q̈.' }] },
      check: (R, st) => { if (!st.numOk) return false; const a = Math.abs(R.q[1]); if (a <= 10) st.seen[0] = true; if (a >= 120) st.seen[1] = true; return !!(st.seen[0] && st.seen[1]); },
      live: (R, st) => { const D = coupleAxe1(R.q, st.tir); return `Couple à l’axe 1 : <b>${fr(D.tau, 2)} N·m</b><br>dont pour la charge : <b>${fr(D.charge, 2)} N·m</b><br>Inertie vue par l’axe : <b>${fr(D.M, 3)} kg·m²</b><br>Bras tendu ${tick(st.seen[0])} · replié ${tick(st.seen[1])}`; },
      hint: v => v.ok ? 'Le reste du couple lance le bras lui-même et le rotor du moteur, qui tourne 30 fois plus vite que l’axe.' : 'Bras tendu : r = 0,20 + 0,15 = 0,35 m. Coude à 90° : r² = 0,20² + 0,15² (Pythagore), donc r = 0,25 m.',
      learn: 'Pour accélérer, il faut un couple : <b>τ = M·q̈</b>. L’<b>inertie M</b> dépend de la posture, car chaque masse y compte pour m·r². Ce robot est posé à plat : son poids est porté par les roulements. Un bras vertical doit en plus se tenir, même à l’arrêt. Les vitesses ajoutent des effets centrifuges et de Coriolis.' },
  ],
  r3: [
    { id: 'redondance', t: 'Un moteur de trop', view: 'iso', pan: 'q', k: 'Redondant : plus d’axes (n = 3) que de coordonnées à régler (m = 2).',
      task: 'Dans <b class="tq">Moteurs</b>, bouge un par un θ₁, θ₂ et θ₃ : le moteur que tu règles s’allume sur le robot.',
      ask: { q: 'Combien de nombres faut-il pour dire où est la pointe sur la feuille ?', opts: ['2', '3', '6'], ok: 0, why: 'x et y suffisent. Trois moteurs pour deux nombres : il y en a un de trop.' },
      ...tryAxes([0, 1, 2], 10),
      hint: 'Glisse sur chaque ligne du panneau Moteurs, ou choisis-la avec Tab et règle-la avec les flèches du clavier.',
      learn: 'n = 3 axes pour m = 2 coordonnées : le robot est <b>redondant</b>, de degré n − m = 1. Quand la pointe est fixée, il lui reste une liberté.' },
    { id: 'mouvement-interne', t: 'Bouge sans bouger', view: 'dessus', pan: 'x', k: 'Mouvement interne : le bras bouge, la pointe reste. C’est l’espace nul de J.',
      task: 'Fais tourner <b>φ</b> d’au moins 60°, avec la dernière ligne de <b class="tx">Placer l’outil</b>, et regarde la pointe.',
      ask: { q: 'Combien de postures mettent la pointe exactement sur ce point ?', opts: ['Deux', 'Huit', 'Une infinité'], ok: 2, why: 'Une posture pour chaque orientation φ du dernier segment (et chaque coude) : φ varie continûment.' },
      enter: R => ({ phi: R.fk(R.q).op[2], tip: tipOf(R) }),
      check: (R, st) => { if (dist(tipOf(R), st.ref.tip) > 2) st.ref = { phi: R.fk(R.q).op[2], tip: tipOf(R) }; return Math.abs(wrap180(R.fk(R.q).op[2] - st.ref.phi)) >= 60; },
      live: (R, st) => `φ a tourné de <b>${fr(Math.abs(wrap180(R.fk(R.q).op[2] - st.ref.phi)), 0)}°</b> (vise 60°), la pointe n’a pas bougé`,
      hint: 'Seule la ligne φ garde la pointe en place. Si X ou Y la déplace, le compte repart de la nouvelle position.',
      learn: 'Les vitesses de moteur qui ne bougent pas la pointe forment l’<b>espace nul</b> de J : J·q̇ = 0. Ici il est de dimension 1, et φ le parcourt. Dans le pupitre complet, « Le calcul » en mode Approfondi montre le vecteur n qui l’engendre.' },
    { id: 'butees', t: 'Éloigne-toi des butées', view: 'dessus', pan: 'pup', open: 'redbox', k: 'Tâche secondaire : q̇ = J⁺·Ẋ + (I − J⁺J)·q̇₀.',
      task: `Dans le pupitre complet, ${OU_PUP} : amène un axe près de sa butée (marge sous 20°), puis clique <b>Éloigner des butées</b>.`,
      ask: { q: 'Le bras s’éloigne de ses butées grâce à son moteur en trop. Pendant ce temps, la pointe va-t-elle bouger ?', opts: ['Oui, un peu', 'Non', 'Ça dépend de la vitesse'], ok: 1, why: 'Le mouvement est projeté dans l’espace nul : il ne change que la posture.' },
      enter: R => { R.optimDone = false; return { low: false }; },
      check: (R, st) => { const L = limitsInfo(R, R.q); if (L.marge < 20) { st.ref.low = true; R.optimDone = false; } return st.ref.low && R.optimDone && L.marge >= 30; },
      live: R => { const L = limitsInfo(R, R.q); return `Marge la plus faible : <b>${fr(L.marge, 0)}°</b> (${sub(R.joints[L.axe].label)}) · H = ${fr(L.H, 2)}`; },
      hint: 'Pousse θ₃ vers 140° avec son curseur, puis clique le bouton sous le curseur φ. La pointe reste sur place, le bras se replace.',
      learn: 'Le robot a fait descendre le critère H (écart au milieu des courses, Liégeois 1977) en ne bougeant que dans l’espace nul : la pointe n’a pas bougé. C’est tout l’intérêt de la redondance : une tâche principale, et une tâche secondaire (éviter les butées, un obstacle ou une singularité).' },
    { id: 'espace-nul', labo: 'derive', t: 'Pilote avec l’espace nul', view: 'dessus', pan: 'pup', pupQ: true, k: 'Pseudo-inverse et espace nul : la pointe obéit, le bras s’arrange.', open: 'jogbox',
      task: `Dans <b>Pilotage en vitesse</b> (pupitre complet, ${OU_PUP}), maintiens la flèche <b>←</b> jusqu’à ce que la pointe s’arrête. Coche ensuite <b>Espace nul</b> et recommence : le robot repart de la même posture.`,
      ask: { q: msDon('Un bras plan a trois moteurs, un de trop. Sa pointe avance tout droit, et un de ses axes est près de sa butée. On ajoute un mouvement du bras que la pointe ne sent pas, et qui éloigne les axes de leurs butées.', 'La pointe ira-t-elle plus loin que sans ce mouvement ?'), opts: ['Oui, plus loin', 'Non, aussi loin', 'Non, moins loin'], ok: 0,
        why: 'Sans ce mouvement, l’axe finit en butée et la pointe s’arrête. Avec lui, le bras se replie autrement pendant que la pointe avance.' },
      enter: () => { Object.assign(JOG, { seen: {}, meth: 'exact', v: 100, nul: false }); return { nul: null, d: 0 }; },
      // Les deux essais partent de NUL_Q : posture reprise au début de l'essai, puis chaque fois que la case change. d : chemin de la pointe vers la gauche (←)
      check: (R, st) => { const N = st.ref, S = st.seen; if (!st.vu) return false;
        if (N.nul !== JOG.nul) { N.nul = JOG.nul; N.d = 0; poserQ(R, NUL_Q); requestAnimationFrame(refresh); return false; }
        N.d = Math.max(N.d, R.fk(NUL_Q).tip[0] - tipOf(R)[0]); if (!JOG.nul && limitsInfo(R, R.q).marge < 0.01 || JOG.nul && N.d >= 200) S[+JOG.nul] = Math.max(S[+JOG.nul] || 0, N.d);
        return S[0] !== undefined && S[1] !== undefined; },
      live: (R, st) => { const S = st.seen, d = frInt(st.ref.d) + ' mm', fait = k => S[k] !== undefined && frInt(S[k]) + ' mm';
        return JOG.nul ? fait(1) ? `Avec l’espace nul : <b>${fait(1)}</b>. Décoche la case et recommence.` : `<b>Avec</b> l’espace nul, maintiens <b>←</b> : <b>${d}</b>${fait(0) ? ` (sans : ${fait(0)})` : ''}`
          : fait(0) ? `Un axe est en butée au bout de <b>${fait(0)}</b>. Coche <b>Espace nul</b> et recommence.` : `<b>Sans</b> l’espace nul, maintiens <b>←</b> : <b>${d}</b>`; },
      hint: 'La case est tout en bas de Pilotage en vitesse. Chaque fois qu’elle change, le robot reprend sa posture de départ. Avec elle, maintiens la flèche ← sur 200 mm au moins.',
      learn: 'Sans l’espace nul, un axe arrive en butée et la pointe s’arrête. Avec lui, elle continue. <b>J⁺·Ẋ</b> : parmi toutes les vitesses de moteurs qui font avancer la pointe comme demandé, celles dont la <b>somme des carrés</b> est la plus petite. <b>(I − J⁺J)·q̇₀</b> y ajoute un mouvement que la pointe ne sent pas, et qui éloigne les axes de leurs butées. Les bras à 7 axes font la même chose en 3D.' },
  ],
  scara: [
    { id: 'axes', t: 'Repère les quatre axes', view: 'iso', pan: 'q', k: 'Un SCARA a quatre axes : deux rotations, une translation, une rotation.',
      task: 'Dans <b class="tq">Moteurs</b>, bouge un par un q₁, q₂, d₃ et q₄ : le moteur que tu règles s’allume sur le robot.',
      ask: { q: 'Lequel de ces axes ne tourne pas ?', opts: ['q₂', 'd₃', 'q₄'], ok: 1, why: 'd₃ coulisse : c’est un axe prismatique, mesuré en millimètres.' },
      ...tryAxes([0, 1, 2, 3], 10),
      hint: 'Active « Schéma », dans la barre du bas : les quatre axes apparaissent, tous verticaux. Chaque étiquette bleue est accrochée à son axe.',
      learn: 'Tous les axes du SCARA sont verticaux : deux rotations pour se placer, une <b>translation</b> pour descendre, une rotation pour orienter la pince. <b>SCARA</b> est un sigle anglais, pour « bras d’assemblage à souplesse sélective » : souple à l’horizontale, raide en hauteur.' },
    { id: 'descente', labo: 'vis', t: 'Descends sans te déplacer', view: 'cote', focus: [3, 4], pan: 'q', k: 'Z = Z₀ − d₃ : la hauteur ne dépend que de l’axe 3.',
      task: 'Amène la pince à la hauteur <b>Z = 100 mm</b>.',
      ask: { q: 'Quel axe change seulement la hauteur ?', opts: ['q₁', 'q₁ et q₂', 'd₃'], ok: 2, why: 'Les bras tournent à l’horizontale et ne changent jamais Z.' },
      check: R => Math.abs(R.fk(R.q).op[2] - 100) < 5,
      live: R => `Hauteur : <b>Z = ${fr(R.fk(R.q).op[2], 0)} mm</b> (vise 100)`,
      hint: 'Z = 300 − d₃ : il faut d₃ = 200 mm.',
      learn: 'Position dans le plan et hauteur se règlent séparément : le SCARA est <b>découplé</b>. C’est ce qui le rend si rapide pour prendre et poser.' },
    { id: 'orientation', t: 'Garde la pièce droite', view: 'dessus', focus: [1, 4], pan: 'q', k: 'φ = q₁ + q₂ + q₄ : la pince est emportée par les bras, q₄ compense.',
      task: 'Tourne q₁ d’au moins 40°, puis rattrape avec q₄ pour que la pince retrouve son orientation φ de départ.',
      ask: { q: 'Si q₁ augmente de 30° et que rien d’autre ne bouge, la pince tourne de…', opts: ['0°', '30°', '60°'], ok: 1, why: 'Elle est portée par le bras : φ = q₁ + q₂ + q₄.' },
      enter: R => ({ q1: R.q[0], phi: R.fk(R.q).op[3] }),
      check: (R, st) => Math.abs(R.q[0] - st.ref.q1) >= 40 && Math.abs(wrap180(R.fk(R.q).op[3] - st.ref.phi)) < 3,
      live: (R, st) => `q₁ a tourné de <b>${fr(Math.abs(R.q[0] - st.ref.q1), 0)}°</b> · écart sur φ : <b>${fr(Math.abs(wrap180(R.fk(R.q).op[3] - st.ref.phi)), 0)}°</b>`,
      hint: 'Si q₁ a pris +40°, enlève 40° à q₄.',
      learn: 'Pour garder une pièce droite pendant que les bras tournent, q₄ tourne en sens inverse. Quand tu places l’outil, le robot le fait tout seul.' },
    { id: 'prise', labo: 'pince', t: 'Attrape la pièce', view: 'iso', k: 'MGI du SCARA : celui du 2R, plus deux soustractions.', goal: [300, 200, 80], grab: true, pan: 'x',
      task: `Une pièce t’attend sur le porte-pièces, à la ${TGT}. Amène la pince dessus avec <b class="tx">Placer l’outil</b>, ou en glissant le point orange : elle se refermera toute seule.`,
      check: R => R.mode === 'op' && !R.err && dist(tipOf(R), [300, 200, 80]) < 12,
      live: R => R.mode !== 'op' ? 'Glisse le point orange, ou règle X, Y et Z dans Placer l’outil.' : gap(R, [300, 200, 80]),
      hint: 'X = 300, Y = 200, Z = 80. La pièce est au milieu du porte-pièces : elle a une bague violette.',
      learn: 'X et Y donnent q₁ et q₂ <b>comme pour le 2R</b> ; ensuite d₃ = Z₀ − Z et q₄ = φ − q₁ − q₂. La pince tient la pièce : la dernière leçon te la fait transporter.' },
    { id: 'mgi', t: 'Termine le MGI à la main', view: 'iso', k: 'MGI du SCARA : d₃ = Z₀ − Z et q₄ = φ − q₁ − q₂.',
      tire: tirSCARA,
      task: v => `Sans toucher au robot. Le MGI du bras plan a donné <b>q₁\u00a0=\u00a0${msD(v.q1)}°</b> et <b>q₂\u00a0=\u00a0${msD(v.q2)}°</b>. La pince doit être à <b>Z\u00a0=\u00a0${v.z}\u00a0mm</b>, orientée à <b>φ\u00a0=\u00a0${msD(v.phi)}°</b>. Calcule les deux axes restants (Z₀ = 300 mm).`,
      num: { q: 'Les deux derniers axes', f: [{ l: 'd₃', u: 'mm', pos: true, v: v => 300 - v.z, tol: 1 }, { l: 'q₄', u: '°', v: v => v.phi - v.q1 - v.q2, tol: 1 }],
        then: (R, v) => { setMode(R, 'joint'); R.q = [v.q1, v.q2, 300 - v.z, v.phi - v.q1 - v.q2]; },
        ex: { v: { q1: -15, q2: 70, phi: 20, z: 100 }, r: [200, -35], q: 'Autres valeurs : q₁ = −15°, q₂ = 70°, Z = 100 mm, φ = 20°.',
          l: [['La tige descend depuis Z₀', 'd₃ = 300 − 100 = <b class="tq">200 mm</b>'], ['Les bras ont déjà tourné la pince', 'q₁ + q₂ = −15° + 70° = 55°'], ['L’axe 4 fait le reste', 'q₄ = 20° − 55° = <b class="tq">−35°</b>']] },
        piste: 'd₃ dit de combien la tige est descendue depuis Z₀. Pour q₄, pars de l’orientation voulue et retire ce que les deux bras ont déjà tourné, avec leur signe.',
        fautes: [{ f: v => [[v.z, null]], t: 'Tu as donné la hauteur de la pince. d₃ est la <b>descente</b> de la tige depuis Z₀ : le chemin qui sépare les deux hauteurs.' },
          { f: v => [[null, v.phi]], t: 'Tu as pris q₄ = φ, comme si les bras ne tournaient pas la pince. Ils l’emportent avec eux : <b>retire</b> ce qu’ils ont déjà tourné.' },
          { f: v => v.q1 < 0 && v.q2 < 0 ? [] : [[null, v.phi + v.q1 + v.q2]], t: 'Tu as ajouté q₁ et q₂. φ est déjà le total des trois rotations : pour trouver la troisième, <b>retire</b> les deux autres.' },
          { f: v => [[-1, 1], [1, -1], [-1, -1]].filter(([a, b]) => (a > 0 || v.q1 < 0) && (b > 0 || v.q2 < 0)).map(([a, b]) => [null, v.phi - a * v.q1 - b * v.q2]), t: 'Un signe s’est perdu. Retirer un angle négatif, c’est l’<b>ajouter</b>.' },
          { f: v => [v.q1, v.q2].map(q => [null, v.phi - q]), t: 'Tu n’as retiré qu’un bras. La pince est emportée par les <b>deux</b> : q₁ et q₂.' }] },
      ...byHand,
      hint: v => `La tige descend depuis Z₀ : d₃ = Z₀ − Z = 300 − ${v.z}. La pince est emportée par les deux bras : φ = q₁ + q₂ + q₄, donc q₄ = φ − q₁ − q₂ = ${msD(v.phi)} − ${msP(v.q1)} − ${msP(v.q2)}.`,
      learn: v => `d₃ = 300 − ${v.z} = <b>${300 - v.z}\u00a0mm</b> et q₄ = ${msD(v.phi)} − ${msP(v.q1)} − ${msP(v.q2)} = <b>${msD(v.phi - v.q1 - v.q2)}°</b>. Hauteur et orientation se calculent à part, par une simple soustraction : c’est le <b>découplage</b> du SCARA.` },
    { id: 'postures', t: 'Bras droit ou bras gauche', view: 'dessus', pan: 'c', k: 'Deux postures : on choisit celle qui évite obstacles et butées.',
      task: 'Le bras <b>fantôme</b> montre l’autre posture. Fais-y passer le robot avec les boutons <b>Bras</b> de la carte <b>Postures</b>.',
      ask: { q: 'La pince peut-elle rester en place avec le coude de l’autre côté ?', opts: ['Oui', 'Non', 'En changeant Z'], ok: 0, why: 'Comme le 2R : deux postures pour un même point.' },
      ...flip('arm'),
      hint: 'Si le bouton est barré, cette posture dépasse une butée : ramène la pince vers l’avant.',
      learn: 'Les programmeurs appellent ces postures <b>righty</b> et <b>lefty</b>, et indiquent au robot laquelle prendre.' },
    { id: 'volume', t: 'Explore le volume de travail', view: 'iso', pan: 'm x', k: 'Espace de travail du SCARA : un anneau ouvert à l’arrière, étiré sur la course de d₃.',
      task: 'Affiche l’<b>Espace de travail</b> (panneau Montrer), puis essaie d’en faire sortir la pince.',
      ask: { q: msDon('Les deux bras d’un SCARA tournent à l’horizontale. Sa pince monte et descend tout droit.', 'Quelle forme a le volume que la pince peut atteindre ?'), opts: ['Une sphère', 'Un cube', 'Un cylindre creux'], ok: 2, why: 'Un anneau dans le plan, du bras replié au bras tendu, étiré en hauteur par d₃. Il manque une part à l’arrière, où les butées arrêtent le bras.' },
      check: R => showWS && R.mode === 'op' && !!R.err,
      live: R => !showWS ? 'Clique « Espace de travail », dans le panneau Montrer.' : R.mode !== 'op' ? 'Place l’outil : glisse le point orange, ou règle X.' : 'La pince est dans le volume : tire-la plus loin.',
      hint: 'Dans Placer l’outil, pousse la ligne X à fond.',
      learn: `Hors du volume, <b>le MGI n’a pas de solution</b>. Le trou central vient du bras qui ne se replie pas complètement. À l’arrière, il manque un secteur : q₁ s’arrête à ±${SCARA.joints[0].max}°.` },
    { id: 'cycle', t: 'Prends et dépose', view: 'iso', pan: 'pup', open: 'pane-pilot', k: 'Prendre, lever, déplacer, poser : le cycle de base d’un SCARA.', goal: [300, -200, 50],
      task: `Dans le pupitre complet, ${OU_PUP} : saisis la pièce avec le bouton <b>Pince</b>, lève-la, puis pose-la sur la zone de dépose, marquée par l’anneau <b class="tg">violet</b>.`,
      ask: { q: 'Pendant le transport, quels axes déplacent la pièce à l’horizontale ?', opts: ['q₁ et q₂', 'd₃ seul', 'q₄ seul'], ok: 0, why: 'Les deux bras placent la pièce dans le plan. d₃ ne fait que la lever et la poser, q₄ que l’orienter.' },
      check: () => !!T.piece && !T.piece.held && Math.hypot(T.piece.x - PAD[0], T.piece.y - PAD[1]) < 40 && Math.abs(T.piece.z - 10) < 1,
      live: () => !T.piece ? '' : T.piece.held ? `Pièce en main · distance à la zone de dépose : <b>${frInt(Math.hypot(T.piece.x - PAD[0], T.piece.y - PAD[1]))} mm</b>. Une fois au-dessus, ouvre la pince.`
        : `La pièce est en X = ${fr(T.piece.x, 0)}, Y = ${fr(T.piece.y, 0)} : amène la pince à Z = <b>${fr(T.piece.z + GRASP, 0)} mm</b> au-dessus, puis ferme-la.`,
      hint: 'En mode Opérationnel : X = 300, Y = 200, Z = 80, ferme la pince. Remonte à Z = 200, va en X = 300, Y = −200, redescends à Z = 50 et ouvre la pince.',
      learn: 'Un cycle <b>prendre et déposer</b> enchaîne des poses de l’outil : le MGI calcule q₁ et q₂ pour le plan, d₃ pour la hauteur, pendant que la pince serre ou relâche.' },
  ],
  r6: [
    { id: 'axes', t: 'Un rôle par axe', view: 'iso', pan: 'q', k: 'Un outil libre a 6 degrés de liberté : 3 positions + 3 orientations.',
      task: 'Dans <b class="tq">Moteurs</b>, bouge un par un les six moteurs : celui que tu règles s’allume sur le robot.',
      ask: { q: 'Combien de moteurs faut-il pour placer et orienter librement un outil ?', opts: ['3', '4', '6'], ok: 2, why: 'Trois pour la position, trois pour l’orientation.' },
      ...tryAxes([0, 1, 2, 3, 4, 5], 10),
      hint: 'Les axes 4 et 6 tournent sur eux-mêmes : surveille le petit repère coloré de la pince.',
      learn: 'Avec <b>6 axes</b>, le robot choisit séparément la position et l’orientation de son outil. Mais pas partout : au bord de l’espace de travail, certaines orientations sont impossibles. La dernière leçon le montre.' },
    { id: 'poignet', labo: 'conique', t: 'Le bras place, le poignet oriente', view: 'cote', focus: [4, 5, 6], pan: 'q', centre: true, k: 'Poignet rotulé : les axes 4, 5, 6 se croisent en un point.',
      task: 'Bouge seulement les moteurs 4, 5 et 6 (q₄, q₅, q₆), d’au moins 20° chacun.',
      ask: { q: 'Tu ne bouges que les moteurs 4, 5 et 6. Quel point reste parfaitement immobile ?', opts: ['Le bout de la pince', 'Le centre du poignet', 'Aucun'], ok: 1, why: 'Les trois derniers axes se croisent au centre du poignet : la pince pivote autour, comme ta main.' },
      ...tryAxes([3, 4, 5], 20),
      hint: 'Active « Schéma », dans la barre du bas : les axes 4, 5 et 6 (traits bleus) se croisent au centre du poignet.',
      learn: 'Les axes 1 à 3 <b>placent</b> le centre du poignet, les axes 4 à 6 <b>orientent</b> l’outil autour de lui. Ce découplage rend le MGI calculable.' },
    { id: 'centre-poignet', t: 'Trouve le centre du poignet', view: 'cote', centre: true, k: 'Première ligne du MGI du 6 axes : W = P − D₆·a.',
      tire: tirPoignet,
      task: v => `Sans toucher au robot. L’outil doit être en <b>P = ${msTriplet(v.p)} mm</b>, pince ${DIR_W[v.d].t} : son vecteur d’approche est <b>a = ${msTriplet(DIR_W[v.d].a)}</b>. La pointe est à D₆ = 90 mm du centre du poignet. Où doit se trouver le centre du poignet W ?`,
      num: { q: 'Coordonnées de W', f: ['x', 'y', 'z'].map((c, i) => ({ l: `W<sub>${c}</sub>`, u: 'mm', v: v => centreW(v)[i], tol: 1 })),
        then: (R, v) => { setMode(R, 'op'); const P = poseW(v); R.target = P.op; R.cfg = P.cfg; solveCurrent(R); },
        ex: { v: { p: [300, 100, 200], a: [0, 0.6, -0.8] }, r: [300, 46, 272], q: 'Autre pose : P = (300\u00a0; 100\u00a0; 200) mm, a = (0\u00a0; 0,6\u00a0; −0,8).',
          l: [['De la pointe au poignet, on recule', 'W = P − 90·<b>a</b>'], ['Une coordonnée à la fois', 'W<sub>x</sub> = 300 − 90 × 0 = <b class="tx">300 mm</b>', 'W<sub>y</sub> = 100 − 90 × 0,6 = <b class="tx">46 mm</b>', 'W<sub>z</sub> = 200 − 90 × (−0,8)', '= 200 + 72 = <b class="tx">272 mm</b>']] },
        piste: 'Pars de la pointe P et recule jusqu’au poignet, à l’opposé de la direction d’approche <b>a</b>. Fais-le une coordonnée à la fois, en gardant les signes.',
        fautes: [{ f: v => [v.p.map((x, i) => x + 90 * DIR_W[v.d].a[i])], t: 'Tu es parti du mauvais côté. <b>a</b> va du poignet vers la pointe : depuis la pointe, il faut <b>reculer</b>.' },
          { f: v => v.d > 3 ? [[null, null, v.p[2] + 90 * DIR_W[v.d].a[2]]] : [], t: 'Un signe s’est perdu sur z. La pince descend, donc cette coordonnée de <b>a</b> est négative : retirer un nombre négatif, c’est <b>ajouter</b>.' },
          { f: v => v.d > 3 ? [90, -90].map(h => [v.p[0] - 90, null, v.p[2] + h]) : [], t: 'Tu as compté 90 mm sur chaque axe. Le recul fait 90 mm <b>en tout</b> : x et z en prennent chacun une part, donnée par <b>a</b>.' },
          { f: v => v.d ? [90, -90].map(h => [v.p[0], v.p[1], v.p[2] + h]) : [], t: 'Tu as reculé à la verticale. Ici, la pince n’est pas verticale : le recul suit la direction <b>a</b>.' },
          { partout: true, f: v => [v.p.slice()], t: 'C’est la position de la pointe. Le centre du poignet est <b>en arrière</b>, à D₆ de là.' }] },
      ...byHand,
      hint: v => { const i = DIR_W[v.d].a.findIndex(x => x); return `W = P − D₆·<b>a</b> : depuis la pointe, recule de 90 mm à l’opposé de la direction d’approche. Une coordonnée à la fois : W<sub>${'xyz'[i]}</sub> = ${msD(v.p[i])} − 90 × ${msP(DIR_W[v.d].a[i])}.`; },
      learn: v => `W = P − 90·<b>a</b> = <b>${msTriplet(centreW(v))}</b>. Une fois W connu, q₁, q₂, q₃ se calculent comme pour un bras plan, puis q₄, q₅, q₆ règlent l’orientation : c’est le <b>découplage position / orientation</b>.` },
    { id: 'pivot', t: 'Pivote autour de la pointe', view: 'cote', pan: 'x', k: 'Réorienter l’outil sur place fait bouger le bras, pas seulement le poignet.',
      task: 'Dans <b class="tx">Placer l’outil</b>, fais varier l’angle <b>Ry</b> d’au moins 30° sans toucher à X, Y, Z.',
      ask: { q: 'Tu inclines l’outil sans déplacer sa pointe. Quels moteurs bougent ?', opts: ['Un seul', 'Seulement ceux du poignet', 'Ceux du bras et du poignet'], ok: 2, why: 'Le poignet pivote autour de son centre, pas autour de la pointe : le bras doit compenser. Ici q₂, q₃ et q₅ suffisent ; si q₄ n’est pas nul, les six axes bougent.' },
      enter: R => ({ b: R.fk(R.q).op[4] }),
      check: (R, st) => R.mode === 'op' && !R.err && Math.abs(R.target[4] - st.ref.b) >= 30,
      live: (R, st) => R.mode !== 'op' ? 'Règle la ligne Ry, dans Placer l’outil.' : R.err ? 'Pose inatteignable : reviens un peu en arrière.' : `Ry a varié de <b>${fr(Math.abs(R.target[4] - st.ref.b), 0)}°</b>`,
      hint: 'Regarde les six étiquettes bleues, sur le robot, pendant que tu règles Ry.',
      learn: 'Une simple rotation de l’outil demande un mouvement coordonné du bras et du poignet : c’est le travail du <b>MGI</b>.' },
    { id: 'postures', t: 'Compte les postures', view: 'iso', pan: 'c', k: 'MGI du 6 axes : jusqu’à 2 × 2 × 2 = 8 postures.',
      task: 'Dans la carte <b>Postures</b>, survole les boutons <b>Épaule</b>, <b>Coude</b>, <b>Poignet</b> pour voir les fantômes, et essaie au moins 3 postures.',
      enter: R => { setMode(R, 'joint'); poserQ(R, R.q0); setMode(R, 'op'); return null; },      // posture de départ : quatre postures possibles (après la leçon précédente, deux seulement)
      ask: { q: 'Ce bras à 6 axes doit tenir son outil en un point donné, sous un angle donné. En combien de postures peut-il le faire, au maximum ?', opts: ['2', '6', '8'], ok: 2, why: 'Deux choix pour l’épaule, deux pour le coude, deux pour le poignet : 2 × 2 × 2 = 8.' },
      check: (R, st) => { if (R.mode === 'op' && !R.err) { const k = JSON.stringify(R.cfg); if (!st.seen.includes(k)) st.seen.push(k); } return st.seen.length >= 3; },
      live: (R, st) => R.mode !== 'op' ? 'Clique une posture, dans la carte Postures.' : `Postures essayées : <b>${st.seen.length} sur 3</b>`,
      hint: 'Un bouton barré = posture au-delà d’une butée. Le poignet se retourne presque toujours.',
      learn: 'L’outil n’a pas bougé, le bras a changé de forme. Les butées éliminent souvent une partie des <b>8 solutions</b>.' },
    { id: 'singularite', t: 'La singularité du poignet', view: 'iso', focus: [4, 5, 6], pan: 'q sg', k: 'À q₅ = 0, les axes 4 et 6 sont alignés : un degré de liberté disparaît.',
      task: 'Dans <b class="tq">Moteurs</b>, amène le poignet à <b>q₅ = 0°</b>, puis bouge q₄ et q₆.',
      ask: { q: 'Axes 4 et 6 alignés : quelle conséquence ?', opts: ['Ils font le même mouvement', 'Le robot accélère', 'Aucune'], ok: 0, why: 'Les deux font tourner la pince autour du même axe : il ne reste que 5 mouvements indépendants.' },
      enter: R => ({ q: R.q.slice() }),
      // q₅ à 0, puis q₄ et q₆ tournés de 10° au moins, poignet aligné : l'élève voit que les deux font le même mouvement
      check: (R, st) => { if (Math.abs(wrap180(R.q[4])) < 4) { if (!st.ref.la) st.ref = { la: true, q: R.q.slice() }; [3, 5].forEach(i => { if (Math.abs(R.q[i] - st.ref.q[i]) >= 10) st.seen[i] = true; }); } return !!(st.seen[3] && st.seen[5]); },
      live: (R, st) => `q₅ = <b>${fr(R.q[4], 0)}°</b> (vise 0°) · puis q₄ ${tick(st.seen[3])} · q₆ ${tick(st.seen[5])}`,
      hint: 'q₅ est le moteur 5, « Poignet ». La carte Singularité suit ton geste.',
      learn: 'Près de ce point, une trajectoire droite oblige q₄ et q₆ à tourner très vite. Selon sa marque et son réglage, un robot réel ralentit, dévie un peu l’outil ou s’arrête en erreur.' },
    { id: 'movej-movel', t: 'MoveJ ou MoveL ?', view: 'iso', pan: 'tr', k: 'MoveJ pour aller vite, MoveL quand le chemin compte.',
      task: 'Dans <b>Choisis le mouvement</b>, lance <b class="tq">MoveJ</b>, puis <b class="tx">MoveL</b>. Les points A et B se glissent sur la scène.',
      ask: { q: 'Pour déposer un cordon de colle bien droit ?', opts: ['MoveJ', 'MoveL', 'Peu importe'], ok: 1, why: 'Seul MoveL garantit que l’outil suit le segment AB.' },
      ...ab,
      hint: 'Si MoveL s’interrompt, la ligne droite passe par une singularité ou sort de l’espace de travail.',
      open: 'cvbox', learn: '<b>MoveL</b> peut échouer en route : singularité ou butée. <b>MoveJ</b>, entre deux poses atteignables, n’est arrêté ni par l’une ni par l’autre. Mais son chemin est courbe : à toi de vérifier qu’il ne heurte aucun obstacle. Dans l’écran Courbes, les angles vont tout droit pour MoveJ, la position pour MoveL.' },
    { id: 'dexterite', t: 'Atteindre n’est pas tout', view: 'cote', pan: 'm q', k: 'Espace de travail ≠ zone de dextérité : au bord, l’outil perd des orientations.',
      task: 'Affiche l’<b>Espace de travail</b> (panneau Montrer), puis amène l’outil dans sa partie <b>orange clair</b> : il faut presque tendre le bras.',
      ask: { q: 'Au bord de l’espace de travail, bras presque tendu, que perd le robot ?', opts: ['Le serrage de la pince', 'Des orientations de l’outil', 'Rien du tout'], ok: 1, why: 'Le bras est presque tendu : pour certains angles de l’outil, le centre du poignet devrait aller trop loin. L’outil atteint le point, mais seulement sous certains angles.' },
      check: R => showWS && !!R.ws && R.ws.userData.zone(...tipOf(R)) === 1,
      live: R => !showWS || !R.ws ? 'Clique « Espace de travail », dans le panneau Montrer.' : ['L’outil est hors de l’espace de travail.', 'L’outil est dans la partie <b>atteignable seulement</b>.', 'L’outil est dans la zone de <b>dextérité</b> : éloigne-le encore.'][R.ws.userData.zone(...tipOf(R))],
      hint: 'Dans Moteurs, amène q₃ vers −90° (bras tendu), puis incline q₂ : l’outil sort de la zone foncée.',
      learn: 'Dans la zone de <b>dextérité</b>, le bras ne limite plus l’orientation de l’outil : seules les butées du poignet en interdisent encore quelques-unes. Dans le reste de l’<b>espace de travail</b>, il arrive au point mais plus sous n’importe quel angle : on y place rarement une tâche.' },
  ],
  // À quoi il ressemble (plateforme), à quoi il sert (cycle, masse), comment il se calcule (mgi, mgi-bras, mgd), ce qui l'arrête (volume, bras-tendu, avant-bras).
  // Nombres de l'ABB IRB 360 (masse, cadence, accélération) : spécification du fabricant (docs/PHYSIQUE.md § 4.3). Les autres sont refaits à part par 13_lecons_delta.js (?test).
  delta: [
    { id: 'plateforme', t: 'Trois bras, une plateforme', view: 'iso', pan: 'q', k: 'Delta : trois bras identiques, à 120° l’un de l’autre, portent une seule plateforme qui reste toujours horizontale.',
      task: 'Dans <b class="tq">Moteurs</b>, bouge un par un θ₁, θ₂ et θ₃ : le moteur que tu règles s’allume sur le robot. Regarde la plateforme et ses six tiges.',
      ask: { q: 'Quand tu bouges un seul bras, que devient l’orientation de la plateforme ?', opts: ['Elle penche', 'Elle ne change pas', 'Elle tourne autour de Z'], ok: 1, why: 'Chaque avant-bras est un parallélogramme : ses deux tiges restent parallèles. Ensemble, les trois parallélogrammes empêchent la plateforme de s’incliner ou de tourner : elle ne fait que se déplacer.' },
      ...tryAxes([0, 1, 2], 10),
      hint: 'Active « Schéma », dans la barre du bas : les trois bras (en vert), les trois avant-bras (en rose) et les axes des moteurs apparaissent.',
      learn: 'Trois moteurs placent la plateforme en <b>trois coordonnées</b> (X, Y, Z). Elle garde son orientation parce que chaque avant-bras est un <b>parallélogramme</b>.' },
    { id: 'cycle', t: 'Le cycle de référence', view: 'face', pan: 'tr cy pup', loi: true, open: 'lawbox', k: 'Cycle 25-305-25 : le test de vitesse des robots de prise et dépose.',
      task: 'Lance <b>Cycle 25-305-25</b>, en bas de <b>Choisis le mouvement</b>, avec le profil <b>Trapèze</b>, puis avec <b>Triangle</b>. Le profil se choisit dans le pupitre complet, ' + OU_PUP + '.',
      ask: { q: msDon('La plateforme monte de 25 mm, traverse 305 mm et redescend de 25 mm. Pour chaque trajet, elle peut accélérer, garder une vitesse constante, puis freiner : profil <b>trapèze</b>. Ou accélérer puis freiner aussitôt : profil <b>triangle</b>. Les limites sont les mêmes.', 'Sur la traversée, le triangle est-il aussi rapide que le trapèze ?'), opts: ['Oui', 'Non'], ok: 1, why: 'Sur 305 mm, le trapèze atteint V<sub>max</sub> et roule au palier. Sans palier, le triangle doit accélérer moins fort pour ne pas dépasser V<sub>max</sub> : il met plus longtemps. Sur les montées de 25 mm, trop courtes pour atteindre V<sub>max</sub>, les deux sont identiques.' },
      enter: R => ({ old: { ...(R.played || {}) } }),
      check: (R, st) => ['trap', 'tri'].every(p => (R.played || {})['C:' + p] > (st.ref.old['C:' + p] || 0)),
      live: (R, st) => ['trap', 'tri'].map(p => `cycle ${PROFILES[p]} ${tick((R.played || {})['C:' + p] > (st.ref.old['C:' + p] || 0))}`).join(' · '),
      hint: 'Monter de 25 mm, traverser 305 mm, redescendre de 25 mm, puis revenir : le temps affiché est celui de l’aller et retour, avec un arrêt à chaque coin.',
      learn: 'Les fiches des robots Delta donnent le temps de ce cycle pour comparer les modèles. Un vrai contrôleur arrondit les coins sans s’arrêter : il fait mieux que cet aller-retour à l’arrêt. Ouvre l’écran Courbes : les trois moteurs partent et s’arrêtent ensemble à chaque coin.' },
    { id: 'masse', t: 'Ce qui bouge, ce qui reste', view: 'iso', pan: 'q', labo: 'dyn2r', k: 'Moteurs fixés sur la base : peu de masse en mouvement, donc de fortes accélérations.',
      task: 'Passe en <b>Écorché</b>, dans la barre du bas. Puis bouge un par un les trois bras dans <b class="tq">Moteurs</b>, et cherche ce qui ne bouge jamais.',
      ask: { q: 'Un vrai Delta fait jusqu’à 200 prises par minute. Où sont ses trois moteurs ?', opts: ['Sur la base, en haut', 'Dans les coudes', 'Dans la plateforme'], ok: 0, why: 'Ils sont vissés sur la base : aucun moteur n’en transporte un autre. Dans un bras en série, le premier moteur doit porter tous les suivants.' },
      enter: dlEntre(R => ({ q: R.q.slice() })),
      check: (R, st) => { if (ecorche) R.q.forEach((v, i) => { if (Math.abs(v - st.ref.q[i]) >= 10) st.seen[i] = true; }); return [0, 1, 2].every(i => st.seen[i]); },
      live: (R, st) => 'En Écorché : ' + [0, 1, 2].map(i => `${sub(R.joints[i].label)} ${tick(st.seen[i])}`).join(' · '),
      hint: 'L’Écorché ouvre le capot : sous lui, les trois moteurs et leurs engrenages. Compare-les aux bras, aux tiges et à la plateforme.',
      learn: 'Seuls bougent trois bras, six tiges et la plateforme : des pièces légères. Les moteurs, lourds, <b>restent sur la base</b>. Un ABB IRB 360 pèse 120 kg, et pourtant sa plateforme accélère jusqu’à 10 g, dix fois la pesanteur.' },
    { id: 'mgi', t: 'Place la plateforme', view: 'face', pan: 'x', k: 'MGI du Delta : chaque bras se calcule seul, d’après la place de la plateforme.',
      task: 'Dans <b class="tx">Placer l’outil</b>, règle <b>Y = 200</b>, puis <b>Y = −200</b>, sans toucher à X ni à Z. Compare les angles des deux côtés.',
      ask: { q: 'Tu choisis X, Y et Z. Pour trouver l’angle θ₁ du bras 1, le robot doit-il connaître θ₂ et θ₃ ?', opts: ['Oui, les trois se calculent ensemble', 'Non, chaque bras se calcule seul'], ok: 1, why: 'La plateforme est posée, donc le bout de chaque avant-bras est connu. Chaque bras n’a plus qu’à se plier pour l’atteindre, sans regarder les deux autres.' },
      enter: dlEntre(R => ({ z: fkSafe(R, R.q).op[2] })),
      check: (R, st) => {
        if (R.mode !== 'op' || R.err) return false; const [x, y, z] = R.target, S = st.seen;
        if (Math.abs(x) < 1 && Math.abs(z - st.ref.z) < 1) [200, -200].forEach((v, k) => { if (Math.abs(y - v) < 0.5) { S[k] = { q: R.q.slice(), x, z }; const o = S[1 - k]; if (o && Math.hypot(o.x - x, o.z - z) > 0.1) S[1 - k] = null; } });
        return !!(S[0] && S[1]);
      },
      live: (R, st) => { const [x, , z] = R.mode === 'op' ? R.target : fkSafe(R, R.q).op; if (Math.abs(x) >= 1 || Math.abs(z - st.ref.z) >= 1) return `Remets X = 0 et Z = ${frInt(st.ref.z)} : ici, seul Y change.`;
        return 'Angles θ₁ · θ₂ · θ₃<br>' + [200, -200].map((v, k) => `Y = ${frInt(v)} : ` + (st.seen[k] ? st.seen[k].q.map((a, i) => i ? fr(a, 1) + '°' : `<b>${fr(a, 1)}°</b>`).join(' · ') : 'à essayer')).join('<br>'); },
      hint: 'Clique la valeur de la ligne Y, écris 200, puis Entrée. Fais pareil avec −200.',
      learn: 'D’un côté à l’autre, θ₂ et θ₃ ont échangé leurs valeurs (13,7° et 55,0°), mais <b>θ₁ est resté à 36,1°</b> : le bras 1 voit la plateforme à la même distance, et rien d’autre ne compte pour lui. Le <b>MGI</b> du Delta, c’est <b>trois petits calculs séparés</b>, un par bras.' },
    { id: 'mgi-bras', t: 'Calcule un bras à la main', view: 'cote', k: 'Un bras du Delta : deux cercles se coupent en deux points ; on garde le coude dehors.',
      tire: () => ({ z: -10 * (65 + Math.floor(Math.random() * 21)) }),
      task: v => `Sans toucher au robot. La plateforme est au centre, à <b>Z = ${frInt(v.z)} mm</b>. Le moteur 1 est à 200 mm de l’axe central, à Z = 0 ; l’attache de son avant-bras est à 50 mm. Bras 300 mm, avant-bras 650 mm : <b>Schéma</b>, en bas, montre ces cotes.`,
      ask: { q: 'Vu de côté, le coude est à 300 mm du moteur et à 650 mm de l’attache sur la plateforme. Combien de places possibles pour lui ?', opts: ['Une seule', 'Deux', 'Une infinité'], ok: 1, why: 'Trace un cercle de 300 mm autour du moteur, un autre de 650 mm autour de l’attache. Ils se coupent en deux points : le coude dehors et le coude dedans.' },
      num: { q: 'Distance D du moteur à l’attache, et les deux θ₁ possibles, depuis l’horizontale vers le bas', f: [{ l: 'D', u: 'mm', pos: true, v: v => dlBras(v.z).D, tol: 2 }, { l: 'θ₁ coude dehors', u: '°', v: v => dlBras(v.z).dehors, tol: 1 }, { l: 'θ₁ coude dedans', u: '°', v: v => dlBras(v.z).dedans, tol: 1 }],
        then: (R, v) => { setMode(R, 'op'); R.target = [0, 0, v.z]; solveCurrent(R); },
        ex: { v: { z: -880 }, r: [892.7, 69.8, 129.6], q: 'Autre hauteur : Z = −880 mm.',
          l: [['Écart horizontal, puis D (Pythagore)', '|200 − 50 = 150 mm', 'D = √(150² + 880²)', '= <b>892,7 mm</b>'], ['Pente φ de la ligne moteur – attache', 'φ = 180° − atan(880 / 150)', '= 180° − 80,3° = 99,7°'], ['Al-Kashi : β, entre elle et le bras', 'cos β = (300² + D² − 650²)', '/ (2·300·D) = 0,867', 'β = 29,9°'], ['θ₁ : retire β, ou ajoute β', 'dehors |99,7° − 29,9° = <b class="tq">69,8°</b>', 'dedans |99,7° + 29,9° = <b class="tq">129,6°</b>']] },
        piste: 'Pythagore donne D ; Al-Kashi, dans le triangle moteur, coude, attache, donne l’angle entre cette ligne et le bras. Trouve aussi la pente de la ligne : le bras est d’un côté, ou de l’autre.',
        fautes: [{ f: v => [200, 250].map(e => { const D = Math.hypot(e, v.z), p = 180 - Math.atan(-v.z / e) / DEG, b = angleTri(300, D, 650); return [D, p - b, p + b]; }), t: 'L’écart horizontal n’est pas le bon. Moteur et attache sont du même côté de l’axe central : leurs distances à cet axe se <b>retranchent</b>.' },
          { f: v => { const b = dlBras(v.z); return [[null, b.dedans, b.dehors]]; }, t: 'Tu as échangé les deux coudes. θ₁ part de l’horizontale, vers l’extérieur du robot : le coude <b>dehors</b> a le plus petit angle.' },
          { f: v => { const b = dlBras(v.z), p = 180 - b.phi; return [[null, p - b.beta, p + b.beta]]; }, t: 'L’arctangente donne la pente de la ligne mesurée depuis l’<b>intérieur</b> du robot. θ₁ se mesure depuis l’extérieur : ces deux angles font 180° à eux deux.' },
          { f: v => { const b = dlBras(v.z); return [angleTri(650, b.D, 300), angleTri(300, 650, b.D)].map(x => [null, b.phi - x, b.phi + x]); }, t: 'Tu as pris un autre angle du triangle. Il faut celui du <b>moteur</b>, en face de l’avant-bras : dans Al-Kashi, c’est la longueur 650 qui porte le signe moins.' },
          { partout: true, f: v => { const b = dlBras(v.z), p = 180 - (180 - b.phi) * DEG, x = b.beta * DEG; return [[null, b.dehors * DEG, b.dedans * DEG], [null, p - x, p + x]]; }, t: 'Tes angles sont en <b>radians</b>. Règle ta calculatrice en degrés (DEG), puis refais le calcul.' }] },
      enter: dlEntre(),
      ...byHand,
      hint: v => `D = √(150² + ${frInt(-v.z)}²), car 200 − 50 = 150. Cette ligne descend à φ = 180° − arctan(${frInt(-v.z)} / 150). Al-Kashi donne l’angle β entre elle et le bras : cos β = (300² + D² − 650²) / (2 · 300 · D). Enfin θ₁ = φ − β dehors, φ + β dedans.`,
      learn: v => { const b = dlBras(v.z); return `D = ${frInt(b.D)} mm, φ = ${fr(b.phi, 1)}° et β = ${fr(b.beta, 1)}°, donc θ₁ = <b>${fr(b.dehors, 1)}°</b> coude dehors ou <b>${fr(b.dedans, 1)}°</b> coude dedans. Un Delta garde toujours les <b>coudes dehors</b> : dedans, les trois bras se croiseraient au centre, et la butée est à 95°. L’atelier ne dessine donc pas cette seconde posture.`; } },
    { id: 'mgd', t: 'Des angles au point', view: 'cote', pan: 'q', k: 'MGD du Delta : trois sphères se coupent en deux points ; on garde celui du dessous.',
      task: 'Dans <b class="tq">Moteurs</b>, tourne seulement <b>θ₁</b>, d’au moins 60°. Regarde le chemin de la plateforme.',
      ask: { q: 'Les trois angles sont donnés, donc les trois coudes aussi. En combien de points, au plus, les trois avant-bras peuvent-ils se rejoindre ?', opts: ['Un seul', 'Deux', 'Une infinité'], ok: 1, why: 'Chaque avant-bras tient la plateforme sur une sphère de 650 mm de rayon. Deux sphères se coupent en un cercle ; la troisième coupe ce cercle en deux points. L’un est au-dessus de la base : on garde celui du dessous.' },
      enter: dlEntre(R => ({ q: R.q.slice() })),
      check: (R, st) => R.mode === 'joint' && [1, 2].every(i => Math.abs(R.q[i] - st.ref.q[i]) < 0.6) && Math.abs(R.q[0] - st.ref.q[0]) >= 60,
      live: (R, st) => { if ([1, 2].some(i => Math.abs(R.q[i] - st.ref.q[i]) >= 0.6)) return 'Remets θ₂ et θ₃ à 30° : ici, seul θ₁ tourne.'; const t = tipOf(R); return `θ₁ a tourné de <b>${fr(Math.abs(R.q[0] - st.ref.q[0]), 0)}°</b> (vise 60°)<br>Plateforme : X = ${frInt(t[0])} · Z = ${frInt(t[2])} mm`; },
      hint: 'Glisse la ligne Bras 1 jusqu’à 90° ou jusqu’à −30°. Vue de côté, la plateforme décrit un arc de cercle.',
      learn: 'Un seul moteur a tourné, et X et Z ont changé ensemble. La plateforme glisse sur le <b>cercle commun aux sphères 2 et 3</b>. Le <b>MGD</b> doit donc résoudre les trois bras <b>ensemble</b> : c’est le calcul difficile. Pour un bras en série, c’est l’inverse : le MGD est le plus simple.' },
    { id: 'volume', t: 'Trouve les limites', view: dlVue(1, -1, 0.26), pan: 'm x', k: 'Espace de travail du Delta : sous la base, fermé par les butées, les bras tendus et les contacts.',
      task: 'Affiche l’<b>Espace de travail</b> (panneau Montrer), puis fais sortir la plateforme de la zone. Trouve <b>deux raisons</b> différentes de refus.',
      ask: { q: 'Un bras en série travaille presque tout autour de sa base. Et le Delta\u00a0?', opts: ['Tout autour aussi', 'Seulement en dessous', 'Seulement au-dessus'], ok: 1, why: 'Ses trois bras partent de la base et se rejoignent plus bas : la plateforme reste dans un volume arrondi, sous les moteurs.' },
      enter: dlEntre(),
      check: (R, st) => { if (showWS && R.mode === 'op' && R.err && dlLache()) DL_REFUS.forEach(([, re], i) => { if (re.test(R.err)) st.seen[i] = true; }); return st.seen.filter(Boolean).length >= 2; },
      live: (R, st) => !showWS ? 'Clique « Espace de travail », dans le panneau Montrer.' : 'Refus trouvés : ' + DL_REFUS.map(([t], i) => `${t} ${tick(st.seen[i])}`).join(' · '),
      hint: 'Dans Placer l’outil : descends Z à fond (bras tendu), ou écris Z = −400 puis X = 200 (butée), ou Z = −400 puis X = −500 (contact entre deux pièces).',
      learn: 'Trois choses ferment l’espace de travail : la <b>butée</b> d’un moteur, un <b>bras tendu</b> avec son avant-bras, ou deux <b>pièces qui se touchent</b> (points rouges). Les fiches des fabricants annoncent souvent un cylindre, plus simple : ici, c’est celui en pointillé.' },
    { id: 'bras-tendu', t: 'Descends la plateforme', view: dlVue(1, 0, 0.1), pan: 'm x sg', labo: 'ellipses', k: 'Singularité série : bras et avant-bras alignés, la plateforme perd une direction.',
      task: 'Affiche l’<b>Ellipse de vitesse</b> (panneau Montrer) : elle est large dans le sens où la plateforme va vite. Puis descends à <b>Z = −932</b> dans <b class="tx">Placer l’outil</b>.',
      ask: { q: 'Tout en bas, chaque bras est presque aligné avec son avant-bras. Dans quel sens la plateforme bouge-t-elle mal ?', opts: ['De haut en bas', 'De côté', 'Dans aucun sens'], ok: 0, why: 'Le moteur déplace alors le coude en travers de l’avant-bras : il ne le pousse presque plus dans sa longueur. La plateforme ne monte et ne descend presque plus.' },
      enter: dlEntre(),
      check: R => ellOn && tipOf(R)[2] < -931.5,
      live: R => !ellOn ? 'Clique « Ellipse de vitesse », dans le panneau Montrer.' : `Z = <b>${frInt(tipOf(R)[2])} mm</b> (vise −932)<br>1 mm plus bas = <b>${fr(dlTour(R), 2)}°</b> par moteur`,
      hint: 'Clique la valeur de la ligne Z, écris −932, puis Entrée. Regarde l’ellipse orange autour de la plateforme.',
      learn: 'L’ellipse s’est aplatie : descendre de 1 mm demande maintenant 0,77° à chaque moteur, contre 0,15° au départ. Bras et avant-bras alignés, c’est la <b>singularité série</b> : la plateforme <b>perd une direction</b>. Ici, la butée de 95° arrête les bras à 6° de l’alignement.' },
    { id: 'avant-bras', t: 'Moteurs bloqués', view: dlVue(0, -1, 0.1), pan: 'q sg', k: 'Singularité parallèle : avant-bras parallèles, la plateforme bouge même moteurs bloqués.',
      task: 'Approche-toi de cette posture : dans <b class="tq">Moteurs</b>, amène les <b>trois bras à 90°</b>, l’un après l’autre. Regarde les avant-bras se redresser.',
      ask: { q: 'Imagine les trois avant-bras verticaux, donc parallèles, et les trois moteurs bloqués. Que peut encore faire la plateforme ?', opts: ['Rien, elle est tenue', 'Glisser de côté', 'Descendre'], ok: 1, why: 'Une tige ne retient que dans sa longueur. Trois tiges verticales empêchent de monter et de descendre, mais rien ne retient la plateforme de côté.' },
      enter: dlEntre(),
      check: R => R.q.every(v => v >= 89.5),
      live: R => `Écart des avant-bras à la verticale :<br><b>${dlPentes(R).map(v => fr(v, 0) + '°').join(' · ')}</b><br>|det| = <b>${fr(dlDet(R), 2)}</b> (0 : singulier)`,
      hint: 'Clique la valeur de chaque ligne, écris 90, puis Entrée. |det| vaut 1 quand les avant-bras sont à angle droit entre eux, et 0 quand ils sont parallèles ou dans un même plan.',
      learn: 'C’est la <b>singularité parallèle</b> : la plateforme <b>gagne un mouvement que les moteurs ne tiennent pas</b>. Un bras tendu, lui, en fait perdre un. En bas, ce Delta s’approche des deux à la fois. Sa butée, à 95°, l’arrête avant : les avant-bras ne seraient verticaux qu’à 120°. L’atelier montre l’approche, pas la plateforme qui flotte.' },
  ],
};
const NEXT = Object.fromEntries(ROBOTS.slice(0, -1).map((R, i) => [R.id, ROBOTS[i + 1].id]));   // robot suivant = ordre de ROBOTS
// Où en est chaque robot : MS (leçon ouverte, étape, réponses) et MSF (leçons réussies). Mémorisé : 'atelier2-ms' (leçon ouverte, comme avant) et
// 'atelier2-ms-fait' (leçons réussies ; absent : toutes celles d'avant la leçon ouverte).
// Ces numéros valent dans l'ordre des leçons du jour où ils ont été écrits, gardé avec eux ('atelier2-ms-ordre' : les noms, par robot ; absent : MS_ORDRE, l'ordre d'avant les noms).
// À la lecture, chaque numéro passe par le nom de sa leçon : une leçon ajoutée ou déplacée ne décale pas la progression.
const MS_ORDRE = {
  r2: 'moteurs mgd cible mgi-auto postures mgi limite movej-movel mobilite vitesse profils',
  r3: 'redondance mouvement-interne butees espace-nul',
  scara: 'axes descente orientation prise mgi postures volume cycle',
  r6: 'axes poignet centre-poignet pivot postures singularite movej-movel dexterite',
  delta: 'plateforme cycle',
};
// MSR : ce que l'élève a répondu à la question de chaque leçon (Prédis, ou le calcul à la main), par le nom de la leçon : 1 juste du premier coup, 0 ratée (à revoir), 2 ratée puis juste.
// Mémorisé : 'atelier2-ms-rep' ({ r2: { mgd: 1, limite: 0 } }). Une leçon sans question, ou faite avant ce relevé, n'y est pas.
// MSN : le calcul à la main de chaque leçon, pour le compte rendu : { v: valeurs tirées, r: ce que l'élève a écrit, champ par champ, n: essais sur ces valeurs, a: aide demandée (0 aucune, 1 la démarche,
// 2 la formule), ok: juste ou non }. Un calcul juste n'est remplacé que par un autre calcul juste. Mémorisé : 'atelier2-ms-calc'.
const MS = {}, MSF = {}, MSR = {}, MSN = {}; let msKey = '';
function msRepLire(rep) { ROBOTS.forEach(R => { const o = rep[R.id]; MSR[R.id] = Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([, v]) => v === 0 || v === 1 || v === 2)); }); }
function msRelire(saved, fait, ordre) {
  ROBOTS.forEach(R => {
    const L = MISSIONS[R.id], n = L.length, av = (typeof ordre[R.id] === 'string' ? ordre[R.id] : MS_ORDRE[R.id]).split(' '), ici = k => L.findIndex(m => m.id === av[k]), i0 = clamp(saved[R.id] | 0, 0, av.length);
    MSF[R.id] = new Set((Array.isArray(fait[R.id]) ? fait[R.id] : [...Array(i0).keys()]).map(ici).filter(k => k >= 0));
    let i = i0 < av.length ? ici(i0) : -1; if (i < 0) { i = L.findIndex((m, k) => !MSF[R.id].has(k)); if (i < 0) i = n; }      // parcours fini, ou leçon retirée : la première qui reste à faire
    MS[R.id] = { i, done: false, pick: null, vu: false, help: false, wait: false, ref: null, seen: [], entered: false, tir: null };
  });
}
{ const lit = k => memLire(k) || {}; msRelire(lit('atelier2-ms'), lit('atelier2-ms-fait'), lit('atelier2-ms-ordre')); msRepLire(memTravail('atelier2-ms-rep', MEM_REPONSES)); memTravail('atelier2-ms-fait', MEM_LECONS); memCale(MEM_LECONS); MEM_CALCULS.pose(memTravail('atelier2-ms-calc', MEM_CALCULS)); memCale(MEM_CALCULS); }
// Valeurs tirées au hasard de la leçon ouverte (tire) : jamais un des dix derniers tirages (jamais le dernier, si la leçon en a peu) ; et texte ou nombre qui en dépend
const MS_TIR = {};
function msTirage(R, m) {
  const k = R.id + '/' + m.id, vus = MS_TIR[k] || (MS_TIR[k] = []); let t, s, n = 0;
  do { t = m.tire(); s = JSON.stringify(t); } while (vus.slice(n < 40 ? -10 : -1).includes(s) && ++n < 80);
  vus.push(s); return t;
}
function msTir(R) { const st = MS[R.id], m = MISSIONS[R.id][st.i]; if (m && m.tire && !st.tir) st.tir = msTirage(R, m); return st.tir; }
const msV = (x, st) => typeof x === 'function' ? x(st.tir) : x;
const msCount = R => MS[R.id].i + (MS[R.id].done ? 1 : 0);
// Les temps d'une leçon, un seul à l'écran : pronostic (predis, puis verdict), ou calcul à la main ; essai sur le robot ; idée à retenir.
function msStepNow(m, st) {
  if (m.ask && st.pick === null) return 'predis'; if (m.ask && !st.vu) return 'verdict';
  if (st.done) return 'retiens'; return m.num && !st.numOk ? 'calcul' : 'essai';
}
function msSave() {
  memSave('atelier2-ms-fait'); memSave('atelier2-ms-rep'); memSave('atelier2-ms-calc');      // les cinq clés, sans effacer ce qu'un autre onglet a enregistré (02_etat.js)
}
function msGoto(R, i) { if (REV && REV.r === R.id) REV = null; Object.assign(MS[R.id], { i, done: false, pick: null, vu: false, help: false, wait: false, ref: null, seen: [], entered: false, grabbed: false, numOk: false, numTry: 0, numBad: null, numVals: null, essai: false, ex: null, tir: null }); msTir(R); msSave(); }
const parseNum = s => parseFloat(String(s).replace(/\s/g, '').replace(',', '.').replace(/[−–]/g, '-'));
function msTarget(R) { if (R.tab === 'wk') return null; const st = MS[R.id], m = MISSIONS[R.id][st.i]; return m && m.goal && !st.done ? msV(m.goal, st) : null; }
// Pronostic (Prédis) : k = numéro de la réponse dans ask.opts. Une réponse fausse n'arrête pas la leçon ; elle est à revoir au bilan.
function msPredit(R, k) {
  const st = MS[R.id], m = MISSIONS[R.id][st.i]; if (!m || !m.ask || st.pick !== null) return;
  st.pick = k; if (!m.num) { MSR[R.id][m.id] = k !== m.ask.ok ? 0 : MSR[R.id][m.id] === undefined ? 1 : MSR[R.id][m.id] || 2; msSave(); }
}
// Réponse au calcul à la main : vals = ce qui a été écrit, champ par champ (msJuge : champs justes à la tolérance près, dans st). Seul le premier essai complet (aucun champ vide) compte pour le bilan ; refaire un calcul réussi ne le fait pas perdre.
function msJuge(u, st, vals) { st.numVals = vals.map(String); st.numBad = u.f.map((f, k) => !(Math.abs(parseNum(st.numVals[k]) - msV(f.v, st)) <= f.tol)); st.numTry = (st.numTry | 0) + 1; return st.numOk = !st.numBad.some(Boolean); }
function msNote(R, m, st) {
  const a = MSN[R.id][m.id]; if (!st.numVals.every(v => v.trim()) || a && a.ok && !st.numOk) return;
  MSN[R.id][m.id] = { v: memCopie(st.tir || {}), r: st.numVals.slice(), n: st.numTry, a: st.help === true ? 2 : st.help | 0, ok: st.numOk }; memSave('atelier2-ms-calc');
}
function msCalcul(R, vals) {
  const st = MS[R.id], m = MISSIONS[R.id][st.i]; if (!m || !m.num || st.numOk || playing) return;
  const ok = msJuge(m.num, st, vals); msNote(R, m, st); const N = MSR[R.id], un = !st.essai && st.numVals.every(v => v.trim()); if (un) st.essai = true;
  if (un && (N[m.id] === undefined || !N[m.id] && ok)) { N[m.id] = N[m.id] === undefined ? +ok : 2; msSave(); }
  if (ok && m.geste) st.help = false;      // l'aide du calcul est notée (msNote) ; le geste qui suit a son propre indice
  if (ok && m.num.then) m.num.then(R, st.tir);
}
// Au bilan, les questions ratées reviennent une par une, réponses dans un autre ordre (calcul : autres valeurs), jusqu'à ce que chacune soit juste. Ratée encore : elle repasse à la fin de la file.
// REV : r robot, file (noms des leçons qui attendent, la première est posée), ordre (dernier ordre des réponses, par leçon), st (réponse en cours, mêmes champs que MS). null : bilan affiché.
let REV = null;
const msRatees = R => MISSIONS[R.id].filter(m => (m.num || m.ask) && MSR[R.id][m.id] === 0);
const revM = () => REV && MISSIONS[REV.r].find(m => m.id === REV.file[0]);
function revOuvre(R) { REV = { r: R.id, file: msRatees(R).map(m => m.id), ordre: {}, st: null }; revPose(R); }
function revPose(R) {
  const m = revM(); if (!m) { REV = null; return; }
  const st = REV.st = { pick: null, ordre: null, help: false, numOk: false, numTry: 0, numBad: null, numVals: null, tir: m.tire ? msTirage(R, m) : null };
  if (m.num) { msScene(R); if (m.pose) m.pose(R, st.tir); if (m.view) goView(m.view); return; }      // un calcul part du robot au repos (ou de la posture que dit l'énoncé, pose) : elle ne donne pas la réponse
  const n = msV(m.ask.opts, st).length, av = REV.ordre[m.id] || [...Array(n).keys()], o = av.slice();
  do { for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } } while (n > 1 && o.indexOf(m.ask.ok) === av.indexOf(m.ask.ok));      // la bonne réponse change toujours de place
  st.ordre = REV.ordre[m.id] = o;
}
const revJuste = m => m.num ? REV.st.numOk : REV.st.pick === m.ask.ok;
function revPredit(R, k) { const m = revM(); if (!m || m.num || REV.st.pick !== null) return; REV.st.pick = k; if (revJuste(m)) { MSR[R.id][m.id] = 2; msSave(); } }
function revCalcul(R, vals) { const m = revM(); if (!m || !m.num || REV.st.numOk) return; const ok = msJuge(m.num, REV.st, vals); msNote(R, m, REV.st); if (ok) { MSR[R.id][m.id] = 2; msSave(); if (m.num.then && !m.geste) m.num.then(R, REV.st.tir); } }      // geste : l'essai qui suit le calcul n'existe pas au bilan
function revSuite(R) { const m = revM(); if (m) { REV.file.shift(); if (!revJuste(m)) REV.file.push(m.id); } revPose(R); }
// Chaque leçon s'ouvre sur la même scène, quoi qu'on ait fait avant : robot à sa posture de départ, moteurs aux commandes, sans erreur ni trace, zone et ellipse cachées,
// A et B à leur place, pièce du SCARA sur son porte-pièces. L'aspect (Robot, Écorché, Schéma) et ce que montre le panneau Montrer restent au choix de l'élève.
function msScene(R) {
  if (playing && playing.R === R) playing = null;
  BD.next = []; essaiCur = null; NULLRUN = null; JOG.dir = null; hot = null; hoverCfg = null; R.estop = false;
  if (R.mode !== 'joint') setMode(R, 'joint');
  poserQ(R, R.q0); R.msg = R.redMsg = R.hitStop = R.gripMsg = null;
  abDefaut(R, true); bdTrClear(R);
  showWS = false; ellSet(false);
  if (R === SCARA) resetPiece();
}
// Première image d'une leçon : sa scène, puis ce qu'elle prépare. Appelé tout au début de refresh(), pour que messages, légende et panneaux soient déjà les siens.
function msEntre(R) {
  lecRepere(R);                                                // la plaque d'une leçon : son repère est « Le mien », celui de l'élève est gardé (13_lecons_scene.js)
  lecLoi(R);                                                   // une leçon qui compare des durées : loi de vitesse d'origine, celle de l'élève est rendue à la sortie
  if (R.tab !== 'ms') return; const st = MS[R.id], m = MISSIONS[R.id][st.i]; if (!m || st.entered) return;
  st.entered = true; msTir(R); msScene(R);
  if (m.pose) m.pose(R, st.tir);
  st.ref = m.enter ? m.enter(R) : null;
  if (m.view) goView(m.view);                                  // chaque leçon propose sa caméra
}
// La leçon ouverte avance : l'atelier vérifie lui-même le geste demandé (check). Appelé à chaque refresh(), seulement quand l'écran Leçons est affiché (R.tab === 'ms').
function msAvance(R) {
  const st = MS[R.id], m = MISSIONS[R.id][st.i]; if (!m) return;
  if (st.done || playing) return;
  const ok = m.check(R, st);
  if (ok && m.grab && !st.grabbed) { st.grabbed = true; R.grip = 1; }            // la pince se referme toute seule sur la pièce
  if (ok && (!m.ask || st.pick !== null)) { st.done = true; MSF[R.id].add(st.i); msSave(); lcDire(`${m.num && !m.geste ? 'Calcul juste' : 'Réussi'}. À retenir : ${lcTexte(m.k)}`); } st.wait = ok && !st.done;
}
// Écran Programme et établi : la fiche du poste (08_pupitre.js). Écran Leçons : la leçon avance, 13_ecran_lecons.js l'affiche.
function updateMission() {
  const R = cur;
  if (R.tab === 'wk') updateWorkshop(R); else msAvance(R);
}
