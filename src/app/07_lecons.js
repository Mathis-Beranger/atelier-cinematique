// =====================================================================
// 5. Leçons : on prédit, on essaie, on retient
// =====================================================================
// Chaque leçon dit de quels panneaux son geste a besoin (pan) : q Moteurs, x Placer l'outil, c Postures, m Montrer, tr Choisis le mouvement (MoveJ, MoveL, de A à B ; avec cy : le cycle seul), sg Singularité,
// pup pupitre complet (ouvert sur le volet « open »). L'écran Leçons (13_ecran_lecons.js) n'affiche que ceux-là, et seulement pendant l'essai.
// id : nom stable de la leçon dans son robot, sans accent (progression mémorisée, adresse #r2/lecons/mgd) : ne jamais le changer ni le réutiliser. On peut insérer une leçon n'importe où : la
// progression suit les noms (MS_ORDRE).
// tire : valeurs tirées au hasard à l'ouverture de la leçon, tire: () => ({ a: 30, b: 60 }). Tout texte (task, hint, learn, ask.q, ask.why, ask.opts, num.q) et toute valeur attendue (num.f[k].v)
// peut alors être une fonction de ces valeurs : v => `… ${v.a}° …` (msV). check, live, enter et num.then les lisent dans st.tir.
// labo : clé du labo de physique qui montre la même idée (PHYS_LABS), proposé avec « À retenir ».
const tick = b => b ? '✓' : '–';
const TGT = '<b class="tg">cible violette</b>';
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
// Leçon de calcul à la main : validée quand toutes les valeurs saisies sont justes
const byHand = { check: (R, st) => !!st.numOk, live: () => 'Calcule sur papier ou à la calculatrice, puis saisis tes résultats.' };
const MISSIONS = {
  r2: [
    { id: 'moteurs', t: 'Pilote les moteurs', view: 'iso', pan: 'q', k: 'MGD : des angles donnés fixent une seule position de l’outil.',
      task: 'Dans <b class="tq">Moteurs</b>, règle l’épaule à <b>θ₁ = 90°</b> et le coude à <b>θ₂ = −90°</b>.',
      ask: { q: 'Épaule à θ₁ = 90°, coude à θ₂ = −90° : où sera la pointe du stylo ?', opts: ['x = 150, y = 200', 'x = 200, y = 150', 'x = 0, y = 350'], ok: 0, why: 'Le bras (200 mm) part le long de y, puis l’avant-bras (150 mm) tourne à angle droit et part le long de x.' },
      check: R => Math.abs(R.q[0] - 90) < 3 && Math.abs(R.q[1] + 90) < 3,
      live: R => `θ₁ = <b>${fr(R.q[0], 0)}°</b> (vise 90°) · θ₂ = <b>${fr(R.q[1], 0)}°</b> (vise −90°)`,
      hint: 'θ₁ se mesure depuis l’axe X rouge. θ₂ se mesure depuis le prolongement du premier segment : les secteurs bleus le montrent.',
      learn: 'La pointe est en <b>x = 150, y = 200</b>. C’est le <b>modèle géométrique direct (MGD)</b> : pour des angles donnés, l’outil ne peut être qu’à un seul endroit.' },
    { id: 'mgd', t: 'Calcule le MGD à la main', view: 'dessus', k: 'MGD du 2R : x = L₁·cos θ₁ + L₂·cos(θ₁+θ₂), y = L₁·sin θ₁ + L₂·sin(θ₁+θ₂).',
      task: 'Sans toucher au robot. Le bras mesure L₁ = 200 mm, l’avant-bras L₂ = 150 mm. Calcule où sera la pointe pour <b>θ₁ = 30°</b> et <b>θ₂ = 60°</b>.',
      num: { q: 'Position de la pointe, à 2 mm près', f: [{ l: 'x', u: 'mm', v: 173.2, tol: 2, d: 1 }, { l: 'y', u: 'mm', v: 250, tol: 2, d: 1 }],
        then: R => { setMode(R, 'joint'); R.q = [30, 60]; } },
      ...byHand,
      hint: 'x = 200·cos 30° + 150·cos(30° + 60°) et y = 200·sin 30° + 150·sin(30° + 60°). Le second segment est orienté par la <b>somme</b> θ₁ + θ₂, pas par θ₂ seul.',
      learn: 'Chaque segment ajoute sa projection sur x et sur y. L’avant-bras est porté par le bras : son orientation est <b>θ₁ + θ₂</b>. La carte « Calcul » de l’écran Piloter refait ces lignes en direct, avec les valeurs du robot.' },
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
    { id: 'postures', t: 'Change de posture sur place', view: 'iso', pan: 'c', k: 'Le MGI du 2R a deux solutions : coude droit ou coude gauche.',
      task: 'Le bras <b>fantôme</b> montre une autre façon d’atteindre le même point. Fais-y passer le robot avec les boutons <b>Coude</b> de la carte <b>Postures</b>.',
      ask: { q: 'Combien de postures amènent l’outil exactement sur ce point ?', opts: ['Une seule', 'Deux', 'Une infinité'], ok: 1, why: 'Coude d’un côté ou de l’autre : θ₂ positif ou négatif.' },
      ...flip('elbow'),
      hint: 'Les boutons Coude sont dans la carte Postures, à droite. Un bouton barré : cette posture n’existe pas ici.',
      open: 'qpbox', learn: 'L’outil n’a pas bougé, les angles ont changé : <b>le MGI a plusieurs solutions</b>. Dans le « Plan des angles » (Plus › Pupitre complet › Analyser), ce sont deux points différents, de part et d’autre de la ligne θ₂ = 0.' },
    { id: 'mgi', t: 'Calcule le MGI à la main', view: 'dessus', k: 'MGI du 2R : cos θ₂ par Al-Kashi, puis θ₁ = atan2(y, x) − atan2(L₂·sin θ₂, L₁ + L₂·cos θ₂).',
      task: 'Sans toucher au robot. La pointe doit aller en <b>x = 150 mm</b>, <b>y = 200 mm</b>. Calcule les <b>deux</b> postures qui y mènent (L₁ = 200, L₂ = 150).',
      num: { q: 'Les deux solutions, à 1° près', f: [{ l: 'θ₂ coude droit', u: '°', v: 90, tol: 1 }, { l: 'θ₁ coude droit', u: '°', v: 16.3, tol: 1, d: 1 }, { l: 'θ₂ coude gauche', u: '°', v: -90, tol: 1 }, { l: 'θ₁ coude gauche', u: '°', v: 90, tol: 1 }],
        then: R => { setMode(R, 'op'); R.target = [150, 200]; R.cfg = { elbow: 1 }; solveCurrent(R); } },
      ...byHand,
      hint: 'cos θ₂ = (x² + y² − L₁² − L₂²) / (2·L₁·L₂) = (150² + 200² − 200² − 150²) / 60 000 = 0, donc θ₂ = +90° (coude droit) ou −90° (coude gauche). Ensuite θ₁ = atan2(200, 150) − atan2(150·sin θ₂, 200 + 150·cos θ₂).',
      open: 'qpbox', learn: 'Le ± de l’arccosinus donne les <b>deux solutions du MGI</b> : (16,3° ; 90°) et (90° ; −90°). Tu connais la seconde : c’est la posture de la leçon 1. Le robot est sur la première, le fantôme montre l’autre ; dans le « Plan des angles » (Plus › Pupitre complet › Analyser), ce sont deux points distincts.' },
    { id: 'limite', t: 'Trouve la limite', view: 'dessus', pan: 'm x', k: 'L’espace de travail s’arrête là où le bras est tendu : c’est une singularité.',
      task: 'Affiche l’<b>Espace de travail</b> (panneau Montrer), puis éloigne l’outil de la base jusqu’à ce que le robot ne suive plus.',
      ask: { q: 'Jusqu’où l’outil peut-il aller ?', opts: ['200 mm', '350 mm', '500 mm'], ok: 1, why: 'Bras tendu, les longueurs s’ajoutent : 200 + 150 = 350 mm.' },
      check: R => Math.abs(R.q[1]) < 3 || (R.mode === 'op' && /Trop loin/.test(R.err || '')),
      live: R => `Distance base – outil : <b>${frInt(Math.hypot(...tipOf(R)))} mm</b>`,
      hint: 'Glisse le point orange bien au-delà de la zone colorée, ou pousse X à fond dans Placer l’outil.',
      open: 'qpbox', learn: 'La zone colorée est l’<b>espace de travail</b>. Sur son bord extérieur le bras est tendu : les deux postures se confondent, c’est une <b>singularité</b> (la ligne rouge θ₂ = 0 du « Plan des angles », dans le pupitre complet). Au-delà, le MGI n’a aucune solution.' },
    { id: 'movej-movel', t: 'MoveJ contre MoveL', view: 'dessus', pan: 'tr', k: 'MoveJ : les angles vont tout droit. MoveL : l’outil va tout droit.',
      task: 'Dans <b>Choisis le mouvement</b>, lance <b class="tq">MoveJ</b>, puis <b class="tx">MoveL</b>. Les points A et B se glissent sur la scène.',
      ask: { q: 'Lequel trace une ligne droite de A à B ?', opts: ['MoveJ', 'MoveL', 'Les deux'], ok: 1, why: 'L comme « linéaire ». Avec MoveJ, chaque moteur va droit à son angle final et l’outil décrit une courbe.' },
      ...ab,
      hint: 'Écarte A et B : la différence saute aux yeux sur les traits laissés par le stylo. « Jouer les deux » lance les deux mouvements à la suite.',
      open: 'qpbox', learn: '<b>MoveJ</b> : droit dans le « Plan des angles » (pupitre complet), courbe sur la table. <b>MoveL</b> : droit sur la table, courbe dans le plan des angles, car le robot recalcule le MGI tout au long du trajet.' },
    { id: 'mobilite', labo: 'ellipses', t: 'Lis la carte de mobilité', view: 'dessus', pan: 'm q', k: '|det J| = L₁·L₂·|sin θ₂| : maximal coude à angle droit, nul bras tendu.',
      task: 'Affiche l’<b>Espace de travail</b> (panneau Montrer) : plus il est orange, plus l’outil se déplace facilement. Amène la pointe là où la couleur est la plus vive.',
      ask: { q: 'Dans quelle posture |det J| est-il le plus grand, donc le robot le plus loin d’une singularité ?', opts: ['Bras tendu', 'Coude à angle droit', 'Bras replié à fond'], ok: 1, why: '|det J| = L₁·L₂·|sin θ₂| est maximal pour θ₂ = ±90°, et nul quand le bras est tendu.' },
      check: R => showWS && Math.abs(Math.abs(R.q[1]) - 90) < 4,
      live: R => !showWS ? 'Clique « Espace de travail », dans le panneau Montrer.' : `|det J| = <b>${frInt(R.L1 * R.L2 * Math.abs(Math.sin(R.q[1] * DEG)))} mm²</b> (maximum ${frInt(R.L1 * R.L2)}) · θ₂ = ${fr(R.q[1], 0)}°`,
      hint: 'La couleur ne dépend que de θ₂, donc de la distance à la base : vise un peu après le milieu de l’anneau, à 250 mm de la base : θ₂ = 90° ou −90°.',
      learn: 'La couleur de la zone est <b>|det J|</b> : la surface de l’ellipse de vitesse. Elle est maximale coude à angle droit ; vers le bord extérieur, pâle, l’outil approche d’une <b>singularité</b> et perd une direction de mouvement.' },
    { id: 'vitesse', labo: 'ellipses', t: 'Pilote en vitesse', view: 'dessus', pan: 'pup', k: 'q̇ = J⁻¹·Ẋ : près du bras tendu, J⁻¹ explose.', open: 'jogbox',
      task: 'Dans <b>Pilotage en vitesse</b> (pupitre complet, ouvert à droite), garde <b>J⁻¹ exacte</b> et maintiens <b>Éloigner de la base</b> jusqu’au bras tendu. Recommence ensuite en <b>moindres carrés amortis</b>.',
      ask: { q: 'Pour que l’outil avance à vitesse constante vers le bras tendu, que doivent faire les moteurs ?', opts: ['Ralentir', 'Tourner de plus en plus vite', 'Rien de spécial'], ok: 1, why: 'q̇ = J⁻¹·Ẋ, et J⁻¹ grandit comme 1/sin θ₂ : à l’approche de θ₂ = 0, il faudrait des vitesses de moteur infinies.' },
      enter: () => { JOG.seen = {}; return {}; },
      check: () => !!(JOG.seen.sat && JOG.seen.dls),
      live: () => `J⁻¹ saturée ${tick(JOG.seen.sat)} · moindres carrés amortis près du bras tendu ${tick(JOG.seen.dls)}`,
      hint: 'Les jauges montrent la vitesse que chaque moteur devrait prendre : au-delà du trait (100 %), il sature et tout ralentit. Les moindres carrés amortis se choisissent sous le curseur v.',
      learn: 'Avec <b>J⁻¹</b>, les moteurs saturent : l’outil garde sa direction, mais ralentit presque jusqu’à l’arrêt. Les <b>moindres carrés amortis</b>, J♯ = Jᵀ(JJᵀ + λ²I)⁻¹, bornent les vitesses ; en échange, l’outil quitte un peu ou beaucoup la direction demandée. C’est ainsi qu’on traverse le voisinage d’une singularité.' },
    { id: 'profils', labo: 'asserv', t: 'Trapèze ou triangle', view: 'dessus', pan: 'tr pup', k: 'Profil de vitesse : le trapèze a un palier à V<sub>max</sub>, le triangle n’en a pas.', open: 'lawbox',
      task: 'Dans <b>Choisis le mouvement</b>, lance <b class="tq">MoveJ</b> deux fois : avec le profil <b>Trapèze</b>, puis <b>Triangle</b>. Le profil se choisit dans le pupitre complet, ouvert à droite. Compare les durées.',
      ask: { q: 'Pour les mêmes V<sub>max</sub> et A, lequel est le plus rapide sur un long trajet ?', opts: ['Trapèze', 'Triangle'], ok: 0, why: 'Le trapèze accélère avec A jusqu’à V<sub>max</sub>, puis roule au palier. Sans palier, le triangle doit accélérer moins fort (A′ = V<sub>max</sub>²/D) pour ne pas dépasser V<sub>max</sub> : il met plus longtemps. Sur un trajet court (D &lt; D<sub>lim</sub>), les deux sont identiques.' },
      enter: R => ({ old: { ...(R.played || {}) } }),
      check: (R, st) => ['trap', 'tri'].every(p => (R.played || {})['J:' + p] > (st.ref.old['J:' + p] || 0)),
      live: (R, st) => ['trap', 'tri'].map(p => `MoveJ ${PROFILES[p]} ${tick((R.played || {})['J:' + p] > (st.ref.old['J:' + p] || 0))}`).join(' · '),
      hint: 'Écarte A et B sur la scène : le trajet doit être long. Dans l’écran Courbes, l’abscisse est le temps. Vitesses et accélérations y sont en % du maximum de chaque moteur : l’axe qui touche 100 % fixe la durée.',
      learn: 'Tous les axes suivent la même loi s(t) : ils partent et arrivent <b>ensemble</b>. Le <b>trapèze</b> est le plus court pour des limites données : accélération, palier à V<sub>max</sub>, freinage. Le <b>triangle</b> n’a pas de palier : sur un long trajet, il accélère moins fort et met plus longtemps.' },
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
      task: 'Dans le pupitre complet, ouvert à droite : amène un axe près de sa butée (marge sous 20°), puis clique <b>Éloigner des butées</b>.',
      ask: { q: 'Le bras s’éloigne de ses butées grâce à son moteur en trop. Pendant ce temps, la pointe va-t-elle bouger ?', opts: ['Oui, un peu', 'Non', 'Ça dépend de la vitesse'], ok: 1, why: 'Le mouvement est projeté dans l’espace nul : il ne change que la posture.' },
      enter: R => { R.optimDone = false; return { low: false }; },
      check: (R, st) => { const L = limitsInfo(R, R.q); if (L.marge < 20) { st.ref.low = true; R.optimDone = false; } return st.ref.low && R.optimDone && L.marge >= 30; },
      live: R => { const L = limitsInfo(R, R.q); return `Marge la plus faible : <b>${fr(L.marge, 0)}°</b> (${sub(R.joints[L.axe].label)}) · H = ${fr(L.H, 2)}`; },
      hint: 'Pousse θ₃ vers 140° avec son curseur, puis clique le bouton sous le curseur φ. La pointe reste sur place, le bras se replace.',
      learn: 'Le robot a fait descendre le critère H (écart au milieu des courses, Liégeois 1977) en ne bougeant que dans l’espace nul : la pointe n’a pas bougé. C’est tout l’intérêt de la redondance : une tâche principale, et une tâche secondaire (éviter les butées, un obstacle ou une singularité).' },
    { id: 'espace-nul', labo: 'derive', t: 'Pilote avec l’espace nul', view: 'dessus', pan: 'pup', k: 'Pseudo-inverse et espace nul : la pointe obéit, le bras s’arrange.', open: 'jogbox',
      task: 'Dans <b>Pilotage en vitesse</b> (pupitre complet, ouvert à droite), coche <b>Espace nul</b> et promène la pointe au moins 3 secondes avec les flèches.',
      enter: () => { JOG.seen = {}; return {}; },
      check: () => (JOG.seen.nul || 0) >= 3,
      live: () => `Pilotage avec l’espace nul : <b>${fr(JOG.seen.nul || 0, 1)} s</b> sur 3`,
      hint: 'Compare avec la case décochée : sans elle, un axe finit en butée et la pointe s’arrête plus tôt.',
      learn: 'q̇ = J⁺·Ẋ donne la plus petite vitesse de moteur qui fait avancer la pointe ; (I − J⁺J)·q̇₀ y ajoute un mouvement invisible pour la pointe, qui garde les axes loin de leurs butées. Les bras à 7 axes font la même chose en 3D.' },
  ],
  scara: [
    { id: 'axes', t: 'Repère les quatre axes', view: 'iso', pan: 'q', k: 'SCARA = deux rotations, une translation, une rotation.',
      task: 'Dans <b class="tq">Moteurs</b>, bouge un par un q₁, q₂, d₃ et q₄ : le moteur que tu règles s’allume sur le robot.',
      ask: { q: 'Lequel de ces axes ne tourne pas ?', opts: ['q₂', 'd₃', 'q₄'], ok: 1, why: 'd₃ coulisse : c’est un axe prismatique, mesuré en millimètres.' },
      ...tryAxes([0, 1, 2, 3], 10),
      hint: 'Active « Schéma », dans la barre du bas : les quatre axes apparaissent, tous verticaux. Chaque étiquette bleue est accrochée à son axe.',
      learn: 'Tous les axes du SCARA sont verticaux : deux rotations pour se placer, une <b>translation</b> pour descendre, une rotation pour orienter la pince.' },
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
      task: 'Sans toucher au robot. Le MGI du bras plan a donné <b>q₁ = 10°</b> et <b>q₂ = 50°</b>. La pince doit être à <b>Z = 120 mm</b>, orientée à <b>φ = 0°</b>. Calcule les deux axes restants (Z₀ = 300 mm).',
      num: { q: 'Les deux derniers axes', f: [{ l: 'd₃', u: 'mm', v: 180, tol: 1 }, { l: 'q₄', u: '°', v: -60, tol: 1 }],
        then: R => { setMode(R, 'joint'); R.q = [10, 50, 180, -60]; } },
      ...byHand,
      hint: 'La tige descend depuis Z₀ : d₃ = Z₀ − Z. La pince est emportée par les deux bras : φ = q₁ + q₂ + q₄, donc q₄ = φ − q₁ − q₂.',
      learn: 'd₃ = 300 − 120 = <b>180 mm</b> et q₄ = 0 − 10 − 50 = <b>−60°</b>. Hauteur et orientation se calculent à part, par une simple soustraction : c’est le <b>découplage</b> du SCARA.' },
    { id: 'postures', t: 'Bras droit ou bras gauche', view: 'dessus', pan: 'c', k: 'Deux postures : on choisit celle qui évite obstacles et butées.',
      task: 'Le bras <b>fantôme</b> montre l’autre posture. Fais-y passer le robot avec les boutons <b>Bras</b> de la carte <b>Postures</b>.',
      ask: { q: 'La pince peut-elle rester en place avec le coude de l’autre côté ?', opts: ['Oui', 'Non', 'En changeant Z'], ok: 0, why: 'Comme le 2R : deux postures pour un même point.' },
      ...flip('arm'),
      hint: 'Si le bouton est barré, cette posture dépasse une butée : ramène la pince vers l’avant.',
      learn: 'Les programmeurs appellent ces postures <b>righty</b> et <b>lefty</b>, et indiquent au robot laquelle prendre.' },
    { id: 'volume', t: 'Explore le volume de travail', view: 'iso', pan: 'm x', k: 'Espace de travail du SCARA : un anneau, étiré sur la course de d₃.',
      task: 'Affiche l’<b>Espace de travail</b> (panneau Montrer), puis essaie d’en faire sortir la pince.',
      ask: { q: 'Quelle forme a ce volume ?', opts: ['Une sphère', 'Un cube', 'Un cylindre creux'], ok: 2, why: 'Un anneau dans le plan (bras replié → bras tendu), étiré en hauteur par d₃.' },
      check: R => showWS && R.mode === 'op' && !!R.err,
      live: R => !showWS ? 'Clique « Espace de travail », dans le panneau Montrer.' : R.mode !== 'op' ? 'Place l’outil : glisse le point orange, ou règle X.' : 'La pince est dans le volume : tire-la plus loin.',
      hint: 'Dans Placer l’outil, pousse la ligne X à fond.',
      learn: 'Hors du volume, <b>le MGI n’a pas de solution</b>. Le trou central vient du bras qui ne se replie pas complètement.' },
    { id: 'cycle', t: 'Prends et dépose', view: 'iso', pan: 'pup', open: 'pane-pilot', k: 'Prendre, lever, déplacer, poser : le cycle de base d’un SCARA.', goal: [300, -200, 50],
      task: 'Dans le pupitre complet, ouvert à droite : saisis la pièce avec le bouton <b>Pince</b>, lève-la, puis pose-la sur la zone de dépose, marquée par l’anneau <b class="tg">violet</b>.',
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
      learn: 'Avec <b>6 axes</b>, le robot peut donner à son outil n’importe quelle position et n’importe quelle orientation dans son espace de travail.' },
    { id: 'poignet', labo: 'conique', t: 'Le bras place, le poignet oriente', view: 'cote', focus: [4, 5, 6], pan: 'q', k: 'Poignet rotulé : les axes 4, 5, 6 se croisent en un point.',
      task: 'Bouge seulement les moteurs 4, 5 et 6 (q₄, q₅, q₆), d’au moins 20° chacun.',
      ask: { q: 'Tu ne bouges que les moteurs 4, 5 et 6. Quel point reste parfaitement immobile ?', opts: ['Le bout de la pince', 'Le centre du poignet', 'Aucun'], ok: 1, why: 'Les trois derniers axes se croisent au centre du poignet : la pince pivote autour, comme ta main.' },
      ...tryAxes([3, 4, 5], 20),
      hint: 'Active « Schéma », dans la barre du bas : les axes 4, 5 et 6 (traits bleus) se croisent au centre du poignet.',
      learn: 'Les axes 1 à 3 <b>placent</b> le centre du poignet, les axes 4 à 6 <b>orientent</b> l’outil autour de lui. Ce découplage rend le MGI calculable.' },
    { id: 'centre-poignet', t: 'Trouve le centre du poignet', view: 'cote', k: 'Première ligne du MGI du 6 axes : W = P − D₆·a.',
      task: 'Sans toucher au robot. L’outil doit être en <b>P = (500 ; 0 ; 400) mm</b>, pince pointée <b>vers le bas</b> : son vecteur d’approche est <b>a</b> = (0 ; 0 ; −1). La pointe est à D₆ = 90 mm du centre du poignet. Où doit se trouver le centre du poignet W ?',
      num: { q: 'Coordonnées de W', f: [{ l: 'W<sub>x</sub>', u: 'mm', v: 500, tol: 1 }, { l: 'W<sub>y</sub>', u: 'mm', v: 0, tol: 1 }, { l: 'W<sub>z</sub>', u: 'mm', v: 490, tol: 1 }],
        then: R => { setMode(R, 'op'); R.target = [500, 0, 400, 0, 0, 180]; R.cfg = { shoulder: 1, elbow: 1, wrist: 1 }; solveCurrent(R); } },
      ...byHand,
      hint: 'W = P − D₆·<b>a</b> : depuis la pointe, recule de 90 mm à l’opposé de la direction d’approche.',
      learn: 'W = (500 ; 0 ; 400 + 90) = <b>(500 ; 0 ; 490)</b>. Une fois W connu, q₁, q₂, q₃ se calculent comme pour un bras plan, puis q₄, q₅, q₆ règlent l’orientation : c’est le <b>découplage position / orientation</b>.' },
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
      ask: { q: 'Combien de solutions au maximum ?', opts: ['2', '6', '8'], ok: 2, why: 'Deux choix pour l’épaule, deux pour le coude, deux pour le poignet.' },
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
      learn: 'Près de ce point, une trajectoire droite oblige q₄ et q₆ à tourner très vite : les robots réels s’arrêtent en erreur.' },
    { id: 'movej-movel', t: 'MoveJ ou MoveL ?', view: 'iso', pan: 'tr', k: 'MoveJ pour aller vite, MoveL quand le chemin compte.',
      task: 'Dans <b>Choisis le mouvement</b>, lance <b class="tq">MoveJ</b>, puis <b class="tx">MoveL</b>. Les points A et B se glissent sur la scène.',
      ask: { q: 'Pour déposer un cordon de colle bien droit ?', opts: ['MoveJ', 'MoveL', 'Peu importe'], ok: 1, why: 'Seul MoveL garantit que l’outil suit le segment AB.' },
      ...ab,
      hint: 'Si MoveL s’interrompt, la ligne droite passe par une singularité ou sort de l’espace de travail.',
      open: 'cvbox', learn: '<b>MoveL</b> peut échouer en route ; <b>MoveJ</b> entre deux poses atteignables aboutit toujours. Compare-les dans l’écran Courbes : les angles sont droits pour MoveJ, la position pour MoveL.' },
    { id: 'dexterite', t: 'Atteindre n’est pas tout', view: 'cote', pan: 'm q', k: 'Espace de travail ≠ zone de dextérité : au bord, l’outil perd des orientations.',
      task: 'Affiche l’<b>Espace de travail</b> (panneau Montrer), puis amène l’outil dans sa partie <b>orange clair</b> : il faut presque tendre le bras.',
      ask: { q: 'Au bord de l’espace de travail, bras presque tendu, que perd le robot ?', opts: ['De la vitesse', 'Des orientations de l’outil', 'De la précision'], ok: 1, why: 'Le bras est presque tendu : pour certains angles de l’outil, le centre du poignet devrait aller trop loin. L’outil atteint le point, mais seulement sous certains angles.' },
      check: R => showWS && !!R.ws && R.ws.userData.zone(...tipOf(R)) === 1,
      live: R => !showWS || !R.ws ? 'Clique « Espace de travail », dans le panneau Montrer.' : ['L’outil est hors de l’espace de travail.', 'L’outil est dans la partie <b>atteignable seulement</b>.', 'L’outil est dans la zone de <b>dextérité</b> : éloigne-le encore.'][R.ws.userData.zone(...tipOf(R))],
      hint: 'Dans Moteurs, amène q₃ vers −90° (bras tendu), puis incline q₂ : l’outil sort de la zone foncée.',
      learn: 'Dans la zone de <b>dextérité</b>, le bras ne limite plus l’orientation de l’outil : seules les butées du poignet en interdisent encore quelques-unes. Dans le reste de l’<b>espace de travail</b>, il arrive au point mais plus sous n’importe quel angle : on y place rarement une tâche.' },
  ],
  // Entrée minimale : une seule leçon d'introduction, en attendant le parcours complet du Delta
  delta: [
    { id: 'plateforme', t: 'Trois moteurs, une plateforme', view: 'iso', pan: 'q', k: 'Delta : trois bras identiques, à 120° l’un de l’autre, portent une seule plateforme qui reste toujours horizontale.',
      task: 'Dans <b class="tq">Moteurs</b>, bouge un par un θ₁, θ₂ et θ₃ : le moteur que tu règles s’allume sur le robot. Regarde la plateforme et ses six tiges.',
      ask: { q: 'Quand tu bouges un seul bras, que devient l’orientation de la plateforme ?', opts: ['Elle penche', 'Elle ne change pas', 'Elle tourne autour de Z'], ok: 1, why: 'Chaque avant-bras est un parallélogramme : ses deux tiges restent parallèles. Ensemble, les trois parallélogrammes empêchent la plateforme de s’incliner ou de tourner : elle ne fait que se déplacer.' },
      ...tryAxes([0, 1, 2], 10),
      hint: 'Active « Schéma », dans la barre du bas : les trois bras (en vert), les trois avant-bras (en rose) et les axes des moteurs apparaissent.',
      learn: 'Trois moteurs placent la plateforme en <b>trois coordonnées</b> (X, Y, Z). Elle garde son orientation parce que chaque avant-bras est un <b>parallélogramme</b>.' },
    { id: 'cycle', t: 'Le cycle de référence', view: 'face', pan: 'tr cy pup', open: 'lawbox', k: 'Cycle 25-305-25 : le test de vitesse des robots de prise et dépose.',
      task: 'Lance <b>Cycle 25-305-25</b>, en bas de <b>Choisis le mouvement</b>, avec le profil <b>Trapèze</b>, puis avec <b>Triangle</b>. Le profil se choisit dans le pupitre complet, ouvert à droite.',
      ask: { q: 'Le triangle est-il aussi rapide que le trapèze sur la traversée de 305 mm ?', opts: ['Oui', 'Non'], ok: 1, why: 'Sur 305 mm, le trapèze atteint V<sub>max</sub> et roule au palier. Sans palier, le triangle doit accélérer moins fort pour ne pas dépasser V<sub>max</sub> : il met plus longtemps. Sur les montées de 25 mm, trop courtes pour atteindre V<sub>max</sub>, les deux sont identiques.' },
      enter: R => ({ old: { ...(R.played || {}) } }),
      check: (R, st) => ['trap', 'tri'].every(p => (R.played || {})['C:' + p] > (st.ref.old['C:' + p] || 0)),
      live: (R, st) => ['trap', 'tri'].map(p => `cycle ${PROFILES[p]} ${tick((R.played || {})['C:' + p] > (st.ref.old['C:' + p] || 0))}`).join(' · '),
      hint: 'Monter de 25 mm, traverser 305 mm, redescendre de 25 mm, puis revenir : le temps affiché est celui de l’aller et retour, avec un arrêt à chaque coin.',
      learn: 'Les fiches des robots Delta donnent le temps de ce cycle pour comparer les modèles. Un vrai contrôleur arrondit les coins sans s’arrêter : il fait mieux que cet aller-retour à l’arrêt. Ouvre l’écran Courbes : les trois moteurs partent et s’arrêtent ensemble à chaque coin.' },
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
const MS = {}, MSF = {}; let msKey = '';
function msRelire(saved, fait, ordre) {
  ROBOTS.forEach(R => {
    const L = MISSIONS[R.id], n = L.length, av = (typeof ordre[R.id] === 'string' ? ordre[R.id] : MS_ORDRE[R.id]).split(' '), ici = k => L.findIndex(m => m.id === av[k]), i0 = clamp(saved[R.id] | 0, 0, av.length);
    MSF[R.id] = new Set((Array.isArray(fait[R.id]) ? fait[R.id] : [...Array(i0).keys()]).map(ici).filter(k => k >= 0));
    let i = i0 < av.length ? ici(i0) : -1; if (i < 0) { i = L.findIndex((m, k) => !MSF[R.id].has(k)); if (i < 0) i = n; }      // parcours fini, ou leçon retirée : la première qui reste à faire
    MS[R.id] = { i, done: false, pick: null, vu: false, help: false, wait: false, ref: null, seen: [], entered: false, tir: null };
  });
}
{ const lit = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }; msRelire(lit('atelier2-ms'), lit('atelier2-ms-fait'), lit('atelier2-ms-ordre')); }
// Valeurs tirées au hasard de la leçon ouverte (tire), et texte ou nombre qui en dépend
function msTir(R) { const st = MS[R.id], m = MISSIONS[R.id][st.i]; if (m && m.tire && !st.tir) st.tir = m.tire(); return st.tir; }
const msV = (x, st) => typeof x === 'function' ? x(st.tir) : x;
const msCount = R => MS[R.id].i + (MS[R.id].done ? 1 : 0);
// Les temps d'une leçon, un seul à l'écran : pronostic (predis, puis verdict), ou calcul à la main ; essai sur le robot ; idée à retenir.
function msStepNow(m, st) {
  if (m.ask && st.pick === null) return 'predis'; if (m.ask && !st.vu) return 'verdict';
  if (st.done) return 'retiens'; return m.num && !st.numOk ? 'calcul' : 'essai';
}
function msSave() {
  memoriser('atelier2-ms', JSON.stringify(Object.fromEntries(ROBOTS.map(R => [R.id, msCount(R)]))));
  memoriser('atelier2-ms-fait', JSON.stringify(Object.fromEntries(ROBOTS.map(R => [R.id, [...MSF[R.id]].sort((a, b) => a - b)]))));
  memoriser('atelier2-ms-ordre', JSON.stringify(Object.fromEntries(ROBOTS.map(R => [R.id, MISSIONS[R.id].map(m => m.id).join(' ')]))));
}
function msGoto(R, i) { Object.assign(MS[R.id], { i, done: false, pick: null, vu: false, help: false, wait: false, ref: null, seen: [], entered: false, grabbed: false, numOk: false, numTry: 0, numBad: null, numVals: null, tir: null }); msTir(R); msSave(); }
const parseNum = s => parseFloat(String(s).replace(/\s/g, '').replace(',', '.').replace(/[−–]/g, '-'));
function msTarget(R) { if (R.tab === 'wk') return null; const st = MS[R.id], m = MISSIONS[R.id][st.i]; return m && m.goal && !st.done ? msV(m.goal, st) : null; }
// Réponse au calcul à la main : vals = ce qui a été écrit, champ par champ
function msCalcul(R, vals) {
  const st = MS[R.id], m = MISSIONS[R.id][st.i]; if (!m || !m.num || st.numOk || playing) return;
  st.numVals = vals.map(String); st.numBad = m.num.f.map((f, k) => !(Math.abs(parseNum(st.numVals[k]) - msV(f.v, st)) <= f.tol)); st.numTry = (st.numTry | 0) + 1;
  if (!st.numBad.some(Boolean)) { st.numOk = true; if (m.num.then) m.num.then(R, st.tir); }
}
// Chaque leçon s'ouvre sur la même scène, quoi qu'on ait fait avant : robot à sa posture de départ, moteurs aux commandes, sans erreur ni trace, zone et ellipse cachées,
// A et B à leur place, pièce du SCARA sur son porte-pièces. L'aspect (Robot, Écorché, Schéma) et ce que montre le panneau Montrer restent au choix de l'élève.
function msScene(R) {
  if (playing && playing.R === R) playing = null;
  BD.next = []; essaiCur = null; NULLRUN = null; JOG.dir = null; hot = null; hoverCfg = null;
  if (R.mode !== 'joint') setMode(R, 'joint');
  poserQ(R, R.q0); R.msg = R.redMsg = R.hitStop = R.gripMsg = null;
  abDefaut(R, true); bdTrClear(R);
  showWS = false; ellSet(false);
  if (R === SCARA) resetPiece();
}
// Première image d'une leçon : sa scène, puis ce qu'elle prépare. Appelé tout au début de refresh(), pour que messages, légende et panneaux soient déjà les siens.
function msEntre(R) {
  if (R.tab !== 'ms') return; const st = MS[R.id], m = MISSIONS[R.id][st.i]; if (!m || st.entered) return;
  st.entered = true; msTir(R); msScene(R);
  st.ref = m.enter ? m.enter(R) : null;
  if (m.view) goView(m.view);                                  // chaque leçon propose sa caméra
}
// La leçon ouverte avance : l'atelier vérifie lui-même le geste demandé (check). Appelé à chaque refresh(), seulement quand l'écran Leçons est affiché (R.tab === 'ms').
function msAvance(R) {
  const st = MS[R.id], m = MISSIONS[R.id][st.i]; if (!m) return;
  if (st.done || playing) return;
  const ok = m.check(R, st);
  if (ok && m.grab && !st.grabbed) { st.grabbed = true; R.grip = 1; }            // la pince se referme toute seule sur la pièce
  if (ok && (!m.ask || st.pick !== null)) { st.done = true; MSF[R.id].add(st.i); msSave(); } st.wait = ok && !st.done;
}
// Écran Programme et établi : la fiche du poste (08_pupitre.js). Écran Leçons : la leçon avance, 13_ecran_lecons.js l'affiche.
function updateMission() {
  const R = cur;
  if (R.tab === 'wk') updateWorkshop(R); else msAvance(R);
}
