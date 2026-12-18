// =====================================================================
// 5. Leçons : on prédit, on essaie, on retient
// =====================================================================
const tick = b => b ? '✓' : '–';
const TGT = '<b class="tg">cible violette</b>';
const gap = (R, g) => `Distance outil – cible : <b>${frInt(dist(tipOf(R), g))} mm</b>`;
const flip = key => ({
  enter: R => ({ v: R.detectCfg(R.q)[key] }),
  check: (R, st) => R.mode === 'op' && !R.err && R.cfg[key] !== st.ref.v,
  live: R => R.mode !== 'op' ? 'Passe d’abord en mode Opérationnel.' : R.err ? 'Cette posture dépasse une butée : déplace un peu l’outil.' : 'Choisis l’autre posture, dans le panneau.',
});
const fresh = (R, st, k) => R.traces.some(t => t.kind === k && !st.ref.old.includes(t));
const ab = {
  enter: R => ({ old: R.traces.slice() }),
  check: (R, st) => fresh(R, st, 'J') && fresh(R, st, 'L'),
  live: (R, st) => `A ${tick(R.A)} · B ${tick(R.B)} · MoveJ ${tick(fresh(R, st, 'J'))} · MoveL ${tick(fresh(R, st, 'L'))}`,
};
const tryAxes = (ids, thr) => ({
  enter: R => ({ q: R.q.slice() }),
  check: (R, st) => { ids.forEach(i => { if (Math.abs(R.q[i] - st.ref.q[i]) >= (R.joints[i].R ? thr : 40)) st.seen[i] = true; }); return ids.every(i => st.seen[i]); },
  live: (R, st) => 'Axes essayés : ' + ids.map(i => `${sub(R.joints[i].label)} ${tick(st.seen[i])}`).join(' · '),
});
// Leçon de calcul à la main : validée quand toutes les valeurs saisies sont justes
const byHand = { check: (R, st) => !!st.numOk, live: () => 'Calcule sur papier ou à la calculatrice, puis saisis tes résultats.' };
const MISSIONS = {
  r2: [
    { t: 'Pilote les moteurs', view: 'iso', k: 'MGD : des angles donnés fixent une seule position de l’outil.',
      task: 'Tu es en mode <b class="tq">Articulaire</b>. Règle <b>θ₁ = 90°</b> et <b>θ₂ = −90°</b>.',
      ask: { q: 'Avec ces angles, où sera la pointe du stylo ?', opts: ['x = 150, y = 200', 'x = 200, y = 150', 'x = 0, y = 350'], ok: 0, why: 'Le bras (200 mm) part le long de y, puis l’avant-bras (150 mm) tourne à angle droit et part le long de x.' },
      check: R => Math.abs(R.q[0] - 90) < 3 && Math.abs(R.q[1] + 90) < 3,
      live: R => `θ₁ = <b>${fr(R.q[0], 0)}°</b> (vise 90°) · θ₂ = <b>${fr(R.q[1], 0)}°</b> (vise −90°)`,
      hint: 'θ₁ se mesure depuis l’axe X rouge. θ₂ se mesure depuis le prolongement du premier segment : les secteurs bleus le montrent.',
      learn: 'C’est le <b>modèle géométrique direct (MGD)</b> : pour des angles donnés, l’outil ne peut être qu’à un seul endroit.' },
    { t: 'Calcule le MGD à la main', view: 'dessus', k: 'MGD du 2R : x = L₁·cos θ₁ + L₂·cos(θ₁+θ₂), y = L₁·sin θ₁ + L₂·sin(θ₁+θ₂).',
      task: 'Sans toucher au robot. Le bras mesure L₁ = 200 mm, l’avant-bras L₂ = 150 mm. Calcule où sera la pointe pour <b>θ₁ = 30°</b> et <b>θ₂ = 60°</b>.',
      num: { q: 'Position de la pointe, à 2 mm près', f: [{ l: 'x', u: 'mm', v: 173.2, tol: 2, d: 1 }, { l: 'y', u: 'mm', v: 250, tol: 2, d: 1 }],
        then: R => { setMode(R, 'joint'); R.q = [30, 60]; } },
      ...byHand,
      hint: 'x = 200·cos 30° + 150·cos(30° + 60°) et y = 200·sin 30° + 150·sin(30° + 60°). Le second segment est orienté par la <b>somme</b> θ₁ + θ₂, pas par θ₂ seul.',
      learn: 'Chaque segment ajoute sa projection sur x et sur y. L’avant-bras est porté par le bras : son orientation est <b>θ₁ + θ₂</b>. Le volet « Le calcul » du panneau refait ces lignes en direct, avec les valeurs du robot.' },
    { t: 'Vise la cible', view: 'dessus', k: 'Chercher les angles qui mènent à un point, c’est résoudre un MGI.', goal: [-100, 250, 0],
      task: `Amène la pointe sur la ${TGT} en ne touchant qu’aux curseurs θ₁ et θ₂.`,
      check: R => R.mode === 'joint' && dist(tipOf(R), [-100, 250, 0]) < 12,
      live: R => R.mode !== 'joint' ? 'Reviens en mode Articulaire : ici, c’est toi qui cherches les angles.' : gap(R, [-100, 250, 0]),
      hint: 'Oriente d’abord le bras avec θ₁, puis règle la distance en pliant le coude avec θ₂. Affine en alternant.',
      learn: 'Tu viens de chercher à tâtons les angles qui donnent une position voulue. C’est le problème inverse : le <b>modèle géométrique inverse (MGI)</b>.' },
    { t: 'Laisse le robot calculer', view: 'dessus', k: 'En mode opérationnel, tu donnes X et le robot calcule q.', goal: [250, -120, 0],
      task: `Nouvelle ${TGT}. Attrape la <b class="tx">poignée orange</b> au bout du stylo et pose-la sur la cible.`,
      ask: { q: 'Quand tu déplaces l’outil, qui calcule θ₁ et θ₂ ?', opts: ['Le robot, avec le MGI', 'Toi, avec les curseurs', 'Personne'], ok: 0, why: 'Tu imposes x et y ; le robot en déduit ses angles en continu. Regarde les étiquettes bleues changer toutes seules.' },
      check: R => R.mode === 'op' && !R.err && dist(tipOf(R), [250, -120, 0]) < 10,
      live: R => R.mode !== 'op' ? 'Glisse la poignée orange, ou passe en mode Opérationnel.' : gap(R, [250, -120, 0]),
      hint: 'Tu peux aussi cliquer sur « Opérationnel » dans le panneau et régler x = 250, y = −120.',
      learn: 'Tu penses « outil », le robot traduit en angles : c’est le <b>MGI</b>. Ouvre « Le calcul », dans le panneau, pour le suivre ligne par ligne.' },
    { t: 'Deux postures pour un point', view: 'iso', k: 'Le MGI du 2R a deux solutions : coude droit ou coude gauche.',
      task: 'Le bras <b>fantôme</b> montre une autre façon d’atteindre le même point. Fais-y passer le robot avec les boutons <b>Coude</b>.',
      ask: { q: 'Combien de postures amènent l’outil exactement sur ce point ?', opts: ['Une seule', 'Deux', 'Une infinité'], ok: 1, why: 'Coude d’un côté ou de l’autre : θ₂ positif ou négatif.' },
      ...flip('elbow'),
      hint: 'Les boutons Coude sont dans le panneau, sous « Postures possibles », en mode Opérationnel.',
      open: 'qpbox', learn: 'L’outil n’a pas bougé, les angles ont changé : <b>le MGI a plusieurs solutions</b>. Dans le « Plan des angles » du panneau, ce sont deux points différents, de part et d’autre de la ligne θ₂ = 0.' },
    { t: 'Calcule le MGI à la main', view: 'dessus', k: 'MGI du 2R : cos θ₂ par Al-Kashi, puis θ₁ = atan2(y, x) − atan2(L₂·sin θ₂, L₁ + L₂·cos θ₂).',
      task: 'Sans toucher au robot. La pointe doit aller en <b>x = 150 mm</b>, <b>y = 200 mm</b>. Calcule les <b>deux</b> postures qui y mènent (L₁ = 200, L₂ = 150).',
      num: { q: 'Les deux solutions, à 1° près', f: [{ l: 'θ₂ coude droit', u: '°', v: 90, tol: 1 }, { l: 'θ₁ coude droit', u: '°', v: 16.3, tol: 1, d: 1 }, { l: 'θ₂ coude gauche', u: '°', v: -90, tol: 1 }, { l: 'θ₁ coude gauche', u: '°', v: 90, tol: 1 }],
        then: R => { setMode(R, 'op'); R.target = [150, 200]; R.cfg = { elbow: 1 }; solveCurrent(R); } },
      ...byHand,
      hint: 'cos θ₂ = (x² + y² − L₁² − L₂²) / (2·L₁·L₂) = (150² + 200² − 200² − 150²) / 60 000 = 0, donc θ₂ = +90° (coude droit) ou −90° (coude gauche). Ensuite θ₁ = atan2(200, 150) − atan2(150·sin θ₂, 200 + 150·cos θ₂).',
      open: 'qpbox', learn: 'Le ± de l’arccosinus donne les <b>deux solutions du MGI</b> : (16,3° ; 90°) et (90° ; −90°). Tu connais la seconde : c’est la posture de la leçon 1. Le robot est sur la première, le fantôme montre l’autre ; dans le « Plan des angles », ce sont deux points distincts.' },
    { t: 'Trouve la limite', view: 'dessus', k: 'L’espace de travail s’arrête là où le bras est tendu : c’est une singularité.',
      task: 'Affiche la <b>Espace de travail</b>, puis éloigne l’outil de la base jusqu’à ce que le robot ne suive plus.',
      ask: { q: 'Jusqu’où l’outil peut-il aller ?', opts: ['200 mm', '350 mm', '500 mm'], ok: 1, why: 'Bras tendu, les longueurs s’ajoutent : 200 + 150 = 350 mm.' },
      check: R => Math.abs(R.q[1]) < 3 || (R.mode === 'op' && /Trop loin/.test(R.err || '')),
      live: R => `Distance base – outil : <b>${frInt(Math.hypot(...tipOf(R)))} mm</b>`,
      hint: 'Tire la poignée orange bien au-delà de la zone colorée, ou mets θ₂ à 0°.',
      open: 'qpbox', learn: 'La zone colorée est l’<b>espace de travail</b>. Sur son bord extérieur le bras est tendu : les deux postures se confondent, c’est une <b>singularité</b> (la ligne rouge θ₂ = 0 du « Plan des angles »). Au-delà, le MGI n’a aucune solution.' },
    { t: 'MoveJ contre MoveL', view: 'dessus', k: 'MoveJ : les angles vont tout droit. MoveL : l’outil va tout droit.',
      task: 'Clique « Poser A », déplace nettement le robot, clique « Poser B », puis lance <b class="tq">MoveJ</b> et <b class="tx">MoveL</b>.',
      ask: { q: 'Lequel trace une ligne droite de A à B ?', opts: ['MoveJ', 'MoveL', 'Les deux'], ok: 1, why: 'L comme « linéaire ». Avec MoveJ, chaque moteur va droit à son angle final et l’outil décrit une courbe.' },
      ...ab,
      hint: 'Choisis A et B éloignés : la différence saute aux yeux sur les traits laissés par le stylo.',
      open: 'qpbox', learn: '<b>MoveJ</b> : droit dans le « Plan des angles », courbe sur la table. <b>MoveL</b> : droit sur la table, courbe dans le plan des angles, car le robot recalcule le MGI tout au long du trajet.' },
    { t: 'Lis la carte de mobilité', view: 'dessus', k: '|det J| = L₁·L₂·|sin θ₂| : maximal coude à angle droit, nul bras tendu.',
      task: 'Affiche la <b>Espace de travail</b> : plus elle est orange, plus l’outil se déplace facilement. Amène la pointe là où la couleur est la plus vive.',
      ask: { q: 'Dans quelle posture l’outil se déplace-t-il le plus facilement dans toutes les directions ?', opts: ['Bras tendu', 'Coude à angle droit', 'Bras replié à fond'], ok: 1, why: '|det J| = L₁·L₂·|sin θ₂| est maximal pour θ₂ = ±90°, et nul quand le bras est tendu.' },
      check: R => showWS && Math.abs(Math.abs(R.q[1]) - 90) < 4,
      live: R => !showWS ? 'Clique sur « Espace de travail », en haut à droite de la scène.' : `|det J| = <b>${frInt(R.L1 * R.L2 * Math.abs(Math.sin(R.q[1] * DEG)))} mm²</b> (maximum ${frInt(R.L1 * R.L2)}) · θ₂ = ${fr(R.q[1], 0)}°`,
      hint: 'La couleur ne dépend que de θ₂, donc de la distance à la base : vise le milieu de l’anneau, θ₂ = 90° ou −90°.',
      learn: 'La couleur de la zone est <b>|det J|</b>. Au milieu, l’outil répond bien dans toutes les directions ; vers les bords, pâles, il approche d’une <b>singularité</b> et perd une direction de mouvement.' },
    { t: 'Pilote en vitesse', view: 'dessus', k: 'q̇ = J⁻¹·Ẋ : près du bras tendu, J⁻¹ explose.', open: 'jogbox',
      task: 'Dans <b>Pilotage en vitesse</b>, garde <b>J⁻¹ exacte</b> et maintiens <b>Éloigner de la base</b> jusqu’au bras tendu. Recommence ensuite en <b>moindres carrés amortis</b>.',
      ask: { q: 'Pour que l’outil avance à vitesse constante vers le bras tendu, que doivent faire les moteurs ?', opts: ['Ralentir', 'Tourner de plus en plus vite', 'Rien de spécial'], ok: 1, why: 'q̇ = J⁻¹·Ẋ, et J⁻¹ grandit comme 1/sin θ₂ : à l’approche de θ₂ = 0, il faudrait des vitesses de moteur infinies.' },
      enter: () => { JOG.seen = {}; return {}; },
      check: () => !!(JOG.seen.sat && JOG.seen.dls),
      live: () => `J⁻¹ saturée ${tick(JOG.seen.sat)} · moindres carrés amortis près du bras tendu ${tick(JOG.seen.dls)}`,
      hint: 'Les jauges montrent la vitesse que chaque moteur devrait prendre : au-delà du trait (100 %), il sature et tout ralentit. Les moindres carrés amortis se choisissent sous le curseur v.',
      learn: 'Avec <b>J⁻¹</b>, les moteurs saturent : le robot ralentit et l’outil dévie. Les <b>moindres carrés amortis</b>, J♯ = Jᵀ(JJᵀ + λ²I)⁻¹, bornent les vitesses au prix d’un petit écart de direction : c’est ainsi que les contrôleurs traversent le voisinage d’une singularité.' },
    { t: 'Trapèze ou triangle', view: 'dessus', k: 'Profil de vitesse : le trapèze a un palier à V<sub>max</sub>, le triangle n’en a pas.', open: 'lawbox',
      task: 'Pose A et B assez loin l’un de l’autre, puis lance <b class="tq">MoveJ</b> deux fois : avec le profil <b>Trapèze</b>, puis <b>Triangle</b> (sous la scène). Compare les durées T et les courbes v(t) dans l’onglet Vitesse.',
      ask: { q: 'Pour les mêmes V<sub>max</sub> et A, lequel est le plus rapide sur un long trajet ?', opts: ['Trapèze', 'Triangle'], ok: 0, why: 'Le trapèze accélère avec A jusqu’à V<sub>max</sub>, puis roule au palier. Sans palier, le triangle doit accélérer moins fort (A′ = V<sub>max</sub>²/D) pour ne pas dépasser V<sub>max</sub> : il met plus longtemps. Sur un trajet court (D &lt; D<sub>lim</sub>), les deux sont identiques.' },
      enter: R => ({ old: { ...(R.played || {}) } }),
      check: (R, st) => ['trap', 'tri'].every(p => (R.played || {})['J:' + p] > (st.ref.old['J:' + p] || 0)),
      live: (R, st) => ['trap', 'tri'].map(p => `MoveJ ${PROFILES[p]} ${tick((R.played || {})['J:' + p] > (st.ref.old['J:' + p] || 0))}`).join(' · '),
      hint: 'Dans « Courbes », l’abscisse est le temps. Vitesses et accélérations y sont en % du maximum de chaque moteur : l’axe qui touche 100 % fixe la durée.',
      learn: 'Tous les axes suivent la même loi s(t) : ils partent et arrivent <b>ensemble</b>. Le <b>trapèze</b> est le plus court pour des limites données : accélération, palier à V<sub>max</sub>, freinage. Le <b>triangle</b> n’a pas de palier : sur un long trajet, il accélère moins fort et met plus longtemps.' },
  ],
  r3: [
    { t: 'Trois moteurs, deux coordonnées', view: 'iso', k: 'Redondant : plus d’axes (n = 3) que de coordonnées à régler (m = 2).',
      task: 'Bouge un par un θ₁, θ₂ et θ₃ : l’axe commandé s’illumine sur le robot.',
      ask: { q: 'Combien de nombres faut-il pour dire où est la pointe sur la feuille ?', opts: ['2', '3', '6'], ok: 0, why: 'x et y suffisent. Trois moteurs pour deux nombres : il y en a un de trop.' },
      ...tryAxes([0, 1, 2], 10),
      hint: 'Les trois curseurs sont dans le panneau, en mode Articulaire.',
      learn: 'n = 3 axes pour m = 2 coordonnées : le robot est <b>redondant</b>, de degré n − m = 1. Quand la pointe est fixée, il lui reste une liberté.' },
    { t: 'Bouge sans bouger', view: 'dessus', k: 'Mouvement interne : le bras bouge, la pointe reste. C’est l’espace nul de J.',
      task: 'Fais tourner <b>φ</b> d’au moins 60° avec le curseur <b>Mouvement interne</b> du panneau, et regarde la pointe.',
      ask: { q: 'Combien de postures mettent la pointe exactement sur ce point ?', opts: ['Deux', 'Huit', 'Une infinité'], ok: 2, why: 'Une posture pour chaque orientation φ du dernier segment (et chaque coude) : φ varie continûment.' },
      enter: R => ({ phi: R.fk(R.q).op[2], tip: tipOf(R) }),
      check: (R, st) => { if (dist(tipOf(R), st.ref.tip) > 2) st.ref = { phi: R.fk(R.q).op[2], tip: tipOf(R) }; return Math.abs(wrap180(R.fk(R.q).op[2] - st.ref.phi)) >= 60; },
      live: (R, st) => `φ a tourné de <b>${fr(Math.abs(wrap180(R.fk(R.q).op[2] - st.ref.phi)), 0)}°</b> (vise 60°), la pointe n’a pas bougé`,
      hint: 'Seul le curseur φ garde la pointe en place. Si un curseur θ la déplace, le compte repart de la nouvelle position.',
      learn: 'Les vitesses de moteur qui ne bougent pas la pointe forment l’<b>espace nul</b> de J : J·q̇ = 0. Ici il est de dimension 1, et φ le parcourt. En mode Approfondi, « Le calcul » montre le vecteur n qui l’engendre.' },
    { t: 'Éloigne-toi des butées', view: 'dessus', k: 'Tâche secondaire : q̇ = J⁺·Ẋ + (I − J⁺J)·q̇₀.',
      task: 'Amène un axe près de sa butée (marge sous 20°), puis clique <b>Éloigner des butées</b>.',
      ask: { q: 'Pendant ce mouvement, la pointe va-t-elle bouger ?', opts: ['Oui, un peu', 'Non', 'Ça dépend de la vitesse'], ok: 1, why: 'Le mouvement est projeté dans l’espace nul : il ne change que la posture.' },
      enter: R => { R.optimDone = false; return { low: false }; },
      check: (R, st) => { const L = limitsInfo(R, R.q); if (L.marge < 20) { st.ref.low = true; R.optimDone = false; } return st.ref.low && R.optimDone && L.marge >= 30; },
      live: R => { const L = limitsInfo(R, R.q); return `Marge la plus faible : <b>${fr(L.marge, 0)}°</b> (${sub(R.joints[L.axe].label)}) · H = ${fr(L.H, 2)}`; },
      hint: 'Pousse θ₃ vers 140° avec son curseur, puis clique le bouton sous le curseur φ. La pointe reste sur place, le bras se replace.',
      learn: 'Le robot a fait descendre le critère H (écart au milieu des courses, Liégeois 1977) en ne bougeant que dans l’espace nul : la pointe n’a pas bougé. C’est tout l’intérêt de la redondance : une tâche principale, et une tâche secondaire (éviter les butées, un obstacle ou une singularité).' },
    { t: 'Pilote avec l’espace nul', view: 'dessus', k: 'Pseudo-inverse et espace nul : la pointe obéit, le bras s’arrange.', open: 'jogbox',
      task: 'Dans <b>Pilotage en vitesse</b>, coche <b>Espace nul</b> et promène la pointe au moins 3 secondes avec les flèches.',
      enter: () => { JOG.seen = {}; return {}; },
      check: () => (JOG.seen.nul || 0) >= 3,
      live: () => `Pilotage avec l’espace nul : <b>${fr(JOG.seen.nul || 0, 1)} s</b> sur 3`,
      hint: 'Compare avec la case décochée : sans elle, un axe finit en butée et la pointe s’arrête plus tôt.',
      learn: 'q̇ = J⁺·Ẋ donne la plus petite vitesse de moteur qui fait avancer la pointe ; (I − J⁺J)·q̇₀ y ajoute un mouvement invisible pour la pointe, qui garde les axes loin de leurs butées. Les bras à 7 axes font la même chose en 3D.' },
  ],
  scara: [
    { t: 'Repère les quatre axes', view: 'iso', k: 'SCARA = deux rotations, une translation, une rotation.',
      task: 'Bouge un par un les curseurs q₁, q₂, d₃ et q₄ : l’axe commandé s’illumine sur le robot.',
      ask: { q: 'Lequel de ces axes ne tourne pas ?', opts: ['q₂', 'd₃', 'q₄'], ok: 1, why: 'd₃ coulisse : c’est un axe prismatique, mesuré en millimètres.' },
      ...tryAxes([0, 1, 2, 3], 10),
      hint: 'Active « Schéma », en haut de la scène : les quatre axes apparaissent, tous verticaux. Chaque étiquette bleue est accrochée à son axe.',
      learn: 'Tous les axes du SCARA sont verticaux : deux rotations pour se placer, une <b>translation</b> pour descendre, une rotation pour orienter la pince.' },
    { t: 'Descends sans te déplacer', view: 'cote', focus: [3, 4], k: 'Z = Z₀ − d₃ : la hauteur ne dépend que de l’axe 3.',
      task: 'Amène la pince à la hauteur <b>Z = 100 mm</b>.',
      ask: { q: 'Quel axe change seulement la hauteur ?', opts: ['q₁', 'q₁ et q₂', 'd₃'], ok: 2, why: 'Les bras tournent à l’horizontale et ne changent jamais Z.' },
      check: R => Math.abs(R.fk(R.q).op[2] - 100) < 5,
      live: R => `Hauteur : <b>Z = ${fr(R.fk(R.q).op[2], 0)} mm</b> (vise 100)`,
      hint: 'Z = 300 − d₃ : il faut d₃ = 200 mm.',
      learn: 'Position dans le plan et hauteur se règlent séparément : le SCARA est <b>découplé</b>. C’est ce qui le rend si rapide pour prendre et poser.' },
    { t: 'Garde la pièce droite', view: 'dessus', focus: [1, 4], k: 'φ = q₁ + q₂ + q₄ : la pince est emportée par les bras, q₄ compense.',
      task: 'Tourne q₁ d’au moins 40°, puis rattrape avec q₄ pour que la pince retrouve son orientation φ de départ.',
      ask: { q: 'Si q₁ augmente de 30° et que rien d’autre ne bouge, la pince tourne de…', opts: ['0°', '30°', '60°'], ok: 1, why: 'Elle est portée par le bras : φ = q₁ + q₂ + q₄.' },
      enter: R => ({ q1: R.q[0], phi: R.fk(R.q).op[3] }),
      check: (R, st) => Math.abs(R.q[0] - st.ref.q1) >= 40 && Math.abs(wrap180(R.fk(R.q).op[3] - st.ref.phi)) < 3,
      live: (R, st) => `q₁ a tourné de <b>${fr(Math.abs(R.q[0] - st.ref.q1), 0)}°</b> · écart sur φ : <b>${fr(Math.abs(wrap180(R.fk(R.q).op[3] - st.ref.phi)), 0)}°</b>`,
      hint: 'Si q₁ a pris +40°, enlève 40° à q₄.',
      learn: 'Pour garder une pièce droite pendant que les bras tournent, q₄ tourne en sens inverse. En mode Opérationnel, le robot le fait tout seul.' },
    { t: 'Attrape la pièce', view: 'iso', k: 'MGI du SCARA : celui du 2R, plus deux soustractions.', goal: [300, 200, 80], grab: true,
      task: `Une pièce t’attend dans le bac, sur la ${TGT}. Amène la pince dessus en mode <b class="tx">Opérationnel</b> : elle se refermera toute seule.`,
      check: R => R.mode === 'op' && !R.err && dist(tipOf(R), [300, 200, 80]) < 12,
      live: R => R.mode !== 'op' ? 'Glisse la poignée orange, ou passe en mode Opérationnel.' : gap(R, [300, 200, 80]),
      hint: 'X = 300, Y = 200, Z = 80. La pièce est dans le bac, entourée d’un anneau violet.',
      learn: 'X et Y donnent q₁ et q₂ <b>comme pour le 2R</b> ; ensuite d₃ = Z₀ − Z et q₄ = φ − q₁ − q₂. La pince tient la pièce : remonte-la, puis rouvre la pince (bouton « Pince ») pour la reposer.' },
    { t: 'Termine le MGI à la main', view: 'iso', k: 'MGI du SCARA : d₃ = Z₀ − Z et q₄ = φ − q₁ − q₂.',
      task: 'Sans toucher au robot. Le MGI du bras plan a donné <b>q₁ = 10°</b> et <b>q₂ = 50°</b>. La pince doit être à <b>Z = 120 mm</b>, orientée à <b>φ = 0°</b>. Calcule les deux axes restants (Z₀ = 300 mm).',
      num: { q: 'Les deux derniers axes', f: [{ l: 'd₃', u: 'mm', v: 180, tol: 1 }, { l: 'q₄', u: '°', v: -60, tol: 1 }],
        then: R => { setMode(R, 'joint'); R.q = [10, 50, 180, -60]; } },
      ...byHand,
      hint: 'La tige descend depuis Z₀ : d₃ = Z₀ − Z. La pince est emportée par les deux bras : φ = q₁ + q₂ + q₄, donc q₄ = φ − q₁ − q₂.',
      learn: 'd₃ = 300 − 120 = <b>180 mm</b> et q₄ = 0 − 10 − 50 = <b>−60°</b>. Hauteur et orientation se calculent à part, par une simple soustraction : c’est le <b>découplage</b> du SCARA.' },
    { t: 'Bras droit ou bras gauche', view: 'dessus', k: 'Deux postures : on choisit celle qui évite obstacles et butées.',
      task: 'Le bras <b>fantôme</b> montre l’autre posture. Fais-y passer le robot avec les boutons <b>Bras</b>.',
      ask: { q: 'La pince peut-elle rester en place avec le coude de l’autre côté ?', opts: ['Oui', 'Non', 'En changeant Z'], ok: 0, why: 'Comme le 2R : deux postures pour un même point.' },
      ...flip('arm'),
      hint: 'Si le bouton est barré, cette posture dépasse une butée : ramène la pince vers l’avant.',
      learn: 'Les programmeurs appellent ces postures <b>righty</b> et <b>lefty</b>, et indiquent au robot laquelle prendre.' },
    { t: 'Explore le volume de travail', view: 'iso', k: 'Espace de travail du SCARA : un anneau, étiré sur la course de d₃.',
      task: 'Affiche la <b>Espace de travail</b>, puis essaie d’en faire sortir la pince.',
      ask: { q: 'Quelle forme a ce volume ?', opts: ['Une sphère', 'Un cube', 'Un cylindre creux'], ok: 2, why: 'Un anneau dans le plan (bras replié → bras tendu), étiré en hauteur par d₃.' },
      check: R => showWS && R.mode === 'op' && !!R.err,
      live: R => !showWS ? 'Clique sur « Espace de travail », en haut à droite de la scène.' : R.mode !== 'op' ? 'Passe en mode Opérationnel.' : 'La pince est dans le volume : tire-la plus loin.',
      hint: 'Pousse le curseur X à fond.',
      learn: 'Hors du volume, <b>le MGI n’a pas de solution</b>. Le trou central vient du bras qui ne se replie pas complètement.' },
    { t: 'Prends et dépose', view: 'iso', k: 'Prendre, lever, déplacer, poser : le cycle de base d’un SCARA.', goal: [300, -200, 50],
      task: 'Saisis la pièce avec le bouton <b>Pince</b>, lève-la, puis pose-la sur la zone de dépose, marquée par l’anneau <b class="tg">violet</b>.',
      ask: { q: 'Pendant le transport, quels axes déplacent la pièce à l’horizontale ?', opts: ['q₁ et q₂', 'd₃ seul', 'q₄ seul'], ok: 0, why: 'Les deux bras placent la pièce dans le plan. d₃ ne fait que la lever et la poser, q₄ que l’orienter.' },
      enter: () => { if (T.piece && !T.piece.held) resetPiece(); return null; },
      check: () => !!T.piece && !T.piece.held && Math.hypot(T.piece.x - PAD[0], T.piece.y - PAD[1]) < 40 && Math.abs(T.piece.z - 10) < 1,
      live: () => !T.piece ? '' : T.piece.held ? `Pièce en main · distance à la zone de dépose : <b>${frInt(Math.hypot(T.piece.x - PAD[0], T.piece.y - PAD[1]))} mm</b>. Une fois au-dessus, ouvre la pince.`
        : `La pièce est en X = ${fr(T.piece.x, 0)}, Y = ${fr(T.piece.y, 0)} : amène la pince à Z = <b>${fr(T.piece.z + GRASP, 0)} mm</b> au-dessus, puis ferme-la.`,
      hint: 'En mode Opérationnel : X = 300, Y = 200, Z = 80, ferme la pince. Remonte à Z = 200, va en X = 300, Y = −200, redescends à Z = 50 et ouvre la pince.',
      learn: 'Un cycle <b>prendre et déposer</b> enchaîne des poses en mode Opérationnel : le MGI calcule q₁ et q₂ pour le plan, d₃ pour la hauteur, pendant que la pince serre ou relâche.' },
  ],
  r6: [
    { t: 'Six axes, six rôles', view: 'iso', k: 'Un outil libre a 6 degrés de liberté : 3 positions + 3 orientations.',
      task: 'Bouge un par un les six curseurs : l’axe commandé s’illumine sur le robot.',
      ask: { q: 'Combien de moteurs faut-il pour placer et orienter librement un outil ?', opts: ['3', '4', '6'], ok: 2, why: 'Trois pour la position, trois pour l’orientation.' },
      ...tryAxes([0, 1, 2, 3, 4, 5], 10),
      hint: 'Les axes 4 et 6 tournent sur eux-mêmes : surveille le petit repère coloré de la pince.',
      learn: 'Avec <b>6 axes</b>, le robot peut donner à son outil n’importe quelle position et n’importe quelle orientation dans son espace de travail.' },
    { t: 'Le bras place, le poignet oriente', view: 'cote', focus: [4, 5, 6], k: 'Poignet rotulé : les axes 4, 5, 6 se croisent en un point.',
      task: 'Bouge seulement q₄, q₅ et q₆, d’au moins 20° chacun.',
      ask: { q: 'Quel point reste alors parfaitement immobile ?', opts: ['Le bout de la pince', 'Le centre du poignet', 'Aucun'], ok: 1, why: 'Les trois derniers axes se croisent au centre du poignet : la pince pivote autour, comme ta main.' },
      ...tryAxes([3, 4, 5], 20),
      hint: 'Active « Schéma », en haut de la scène : les axes 4, 5 et 6 (traits bleus) se croisent au centre du poignet.',
      learn: 'Les axes 1 à 3 <b>placent</b> le centre du poignet, les axes 4 à 6 <b>orientent</b> l’outil autour de lui. Ce découplage rend le MGI calculable.' },
    { t: 'Trouve le centre du poignet', view: 'cote', k: 'Première ligne du MGI du 6 axes : W = P − D₆·a.',
      task: 'Sans toucher au robot. L’outil doit être en <b>P = (500 ; 0 ; 400) mm</b>, pince pointée <b>vers le bas</b> : son vecteur d’approche est <b>a</b> = (0 ; 0 ; −1). La pince mesure D₆ = 90 mm. Où doit se trouver le centre du poignet W ?',
      num: { q: 'Coordonnées de W', f: [{ l: 'W<sub>x</sub>', u: 'mm', v: 500, tol: 1 }, { l: 'W<sub>y</sub>', u: 'mm', v: 0, tol: 1 }, { l: 'W<sub>z</sub>', u: 'mm', v: 490, tol: 1 }],
        then: R => { setMode(R, 'op'); R.target = [500, 0, 400, 0, 0, 180]; R.cfg = { shoulder: 1, elbow: 1, wrist: 1 }; solveCurrent(R); } },
      ...byHand,
      hint: 'W = P − D₆·<b>a</b> : depuis la pointe, recule de 90 mm à l’opposé de la direction d’approche.',
      learn: 'W = (500 ; 0 ; 400 + 90) = <b>(500 ; 0 ; 490)</b>. Une fois W connu, q₁, q₂, q₃ se calculent comme pour un bras plan, puis q₄, q₅, q₆ règlent l’orientation : c’est le <b>découplage position / orientation</b>.' },
    { t: 'Pivote autour de la pointe', view: 'cote', k: 'Réorienter l’outil sur place fait bouger presque tous les axes.',
      task: 'En mode <b class="tx">Opérationnel</b>, fais varier l’angle <b>B</b> d’au moins 30° sans toucher à X, Y, Z.',
      ask: { q: 'Combien d’axes bougent pour que la pointe reste fixe ?', opts: ['Un seul', 'Les trois du poignet', 'Presque tous'], ok: 2, why: 'Le poignet pivote autour de son centre, pas autour de la pointe : le bras doit compenser.' },
      enter: R => ({ b: R.fk(R.q).op[4] }),
      check: (R, st) => R.mode === 'op' && !R.err && Math.abs(R.target[4] - st.ref.b) >= 30,
      live: (R, st) => R.mode !== 'op' ? 'Passe en mode Opérationnel.' : R.err ? 'Pose inatteignable : reviens un peu en arrière.' : `B a varié de <b>${fr(Math.abs(R.target[4] - st.ref.b), 0)}°</b>`,
      hint: 'Regarde les six étiquettes bleues pendant que tu bouges B.',
      learn: 'Une simple rotation de l’outil demande un mouvement coordonné de tout le bras : c’est le travail du <b>MGI</b>.' },
    { t: 'Huit façons d’y arriver', view: 'iso', k: 'MGI du 6 axes : jusqu’à 2 × 2 × 2 = 8 postures.',
      task: 'Survole les boutons <b>Épaule</b>, <b>Coude</b>, <b>Poignet</b> pour voir les fantômes, et essaie au moins 3 postures.',
      ask: { q: 'Combien de solutions au maximum ?', opts: ['2', '6', '8'], ok: 2, why: 'Deux choix pour l’épaule, deux pour le coude, deux pour le poignet.' },
      check: (R, st) => { if (R.mode === 'op' && !R.err) { const k = JSON.stringify(R.cfg); if (!st.seen.includes(k)) st.seen.push(k); } return st.seen.length >= 3; },
      live: (R, st) => R.mode !== 'op' ? 'Passe en mode Opérationnel.' : `Postures essayées : <b>${st.seen.length} sur 3</b>`,
      hint: 'Un bouton barré = posture au-delà d’une butée. Le poignet se retourne presque toujours.',
      learn: 'L’outil n’a pas bougé, le bras a changé de forme. Les butées éliminent souvent une partie des <b>8 solutions</b>.' },
    { t: 'La singularité du poignet', view: 'iso', focus: [4, 5, 6], k: 'À q₅ = 0, les axes 4 et 6 sont alignés : un degré de liberté disparaît.',
      task: 'En mode <b class="tq">Articulaire</b>, amène <b>q₅ à 0°</b>, puis bouge q₄ et q₆.',
      ask: { q: 'Axes 4 et 6 alignés : quelle conséquence ?', opts: ['Ils font le même mouvement', 'Le robot accélère', 'Aucune'], ok: 0, why: 'Les deux font tourner la pince autour du même axe : il ne reste que 5 mouvements indépendants.' },
      check: R => Math.abs(wrap180(R.q[4])) < 4,
      live: R => `q₅ = <b>${fr(R.q[4], 0)}°</b> (vise 0°)`,
      hint: 'Le curseur q₅ n’existe qu’en mode Articulaire.',
      learn: 'Près de ce point, une trajectoire droite oblige q₄ et q₆ à tourner très vite : les robots réels s’arrêtent en erreur.' },
    { t: 'MoveJ ou MoveL ?', view: 'iso', k: 'MoveJ pour aller vite, MoveL quand le chemin compte.',
      task: 'Pose A, déplace nettement le robot, pose B, puis lance <b class="tq">MoveJ</b> et <b class="tx">MoveL</b>.',
      ask: { q: 'Pour déposer un cordon de colle bien droit ?', opts: ['MoveJ', 'MoveL', 'Peu importe'], ok: 1, why: 'Seul MoveL garantit que l’outil suit le segment AB.' },
      ...ab,
      hint: 'Si MoveL s’interrompt, la ligne droite passe par une singularité ou sort de l’espace de travail.',
      open: 'cvbox', learn: '<b>MoveL</b> peut échouer en route ; <b>MoveJ</b> entre deux poses atteignables aboutit toujours. Compare leurs « Courbes » dans le panneau : les angles sont droits pour MoveJ, la position pour MoveL.' },
    { t: 'Atteindre n’est pas tout', view: 'cote', k: 'Espace de travail ≠ zone de dextérité : au bord, l’outil perd des orientations.',
      task: 'Affiche la <b>Espace de travail</b>, puis amène l’outil dans sa partie <b>orange clair</b> : il faut presque tendre le bras.',
      ask: { q: 'Dans la partie orange clair, que perd le robot ?', opts: ['De la vitesse', 'Des orientations de l’outil', 'De la précision'], ok: 1, why: 'Le poignet est en bout de course : l’outil atteint le point, mais seulement sous certains angles.' },
      check: R => showWS && !!R.ws && R.ws.userData.zone(...tipOf(R)) === 1,
      live: R => !showWS || !R.ws ? 'Clique sur « Espace de travail », en haut à droite de la scène.' : ['L’outil est hors de l’espace de travail.', 'L’outil est dans la partie <b>atteignable seulement</b>.', 'L’outil est dans la zone de <b>dextérité</b> : éloigne-le encore.'][R.ws.userData.zone(...tipOf(R))],
      hint: 'En mode Articulaire, amène q₃ vers −90° (bras tendu), puis incline q₂ : l’outil sort de la zone foncée.',
      learn: 'Dans la zone de <b>dextérité</b>, l’outil peut prendre toutes les orientations. Dans le reste de l’<b>espace de travail</b>, il arrive au point mais plus sous n’importe quel angle : on y place rarement une tâche.' },
  ],
  // Entrée minimale : une seule leçon d'introduction, en attendant le parcours complet du Delta
  delta: [
    { t: 'Trois moteurs, une plateforme', view: 'iso', k: 'Delta : trois bras identiques, à 120° l’un de l’autre, portent une seule plateforme qui reste toujours horizontale.',
      task: 'Bouge un par un les curseurs θ₁, θ₂ et θ₃ : le moteur commandé s’illumine sur le robot. Regarde la plateforme et ses six tiges.',
      ask: { q: 'Quand tu bouges un seul bras, que devient l’orientation de la plateforme ?', opts: ['Elle penche', 'Elle ne change pas', 'Elle tourne autour de Z'], ok: 1, why: 'Chaque avant-bras est un parallélogramme : ses deux tiges restent parallèles. Ensemble, les trois parallélogrammes empêchent la plateforme de s’incliner ou de tourner : elle ne fait que se déplacer.' },
      ...tryAxes([0, 1, 2], 10),
      hint: 'Active « Schéma », en haut de la scène : les trois bras (en vert), les trois avant-bras (en rose) et les axes des moteurs apparaissent.',
      learn: 'Trois moteurs placent la plateforme en <b>trois coordonnées</b> (X, Y, Z). Elle garde son orientation parce que chaque avant-bras est un <b>parallélogramme</b>.' },
    { t: 'Le cycle de référence', view: 'face', k: 'Cycle 25-305-25 : le test de vitesse des robots de prise et dépose.',
      task: 'Lance <b>Cycle 25-305-25</b>, à côté des boutons de trajectoire sous la scène, avec le profil <b>Trapèze</b>, puis avec <b>Triangle</b>.',
      ask: { q: 'Le triangle est-il aussi rapide que le trapèze sur la traversée de 305 mm ?', opts: ['Oui', 'Non'], ok: 1, why: 'Sur 305 mm, le trapèze atteint V<sub>max</sub> et roule au palier. Sans palier, le triangle doit accélérer moins fort pour ne pas dépasser V<sub>max</sub> : il met plus longtemps. Sur les montées de 25 mm, trop courtes pour atteindre V<sub>max</sub>, les deux sont identiques.' },
      enter: R => ({ old: { ...(R.played || {}) } }),
      check: (R, st) => ['trap', 'tri'].every(p => (R.played || {})['C:' + p] > (st.ref.old['C:' + p] || 0)),
      live: (R, st) => ['trap', 'tri'].map(p => `cycle ${PROFILES[p]} ${tick((R.played || {})['C:' + p] > (st.ref.old['C:' + p] || 0))}`).join(' · '),
      hint: 'Monter de 25 mm, traverser 305 mm, redescendre de 25 mm, puis revenir : le temps affiché est celui de l’aller et retour, avec un arrêt à chaque coin.',
      learn: 'Les fiches des robots Delta donnent le temps de ce cycle pour comparer les modèles. Un vrai contrôleur arrondit les coins sans s’arrêter : il fait mieux que cet aller-retour à l’arrêt. Ouvre « Courbes » : les trois moteurs partent et s’arrêtent ensemble à chaque coin.' },
  ],
};
const NEXT = Object.fromEntries(ROBOTS.slice(0, -1).map((R, i) => [R.id, ROBOTS[i + 1].id]));   // robot suivant = ordre de ROBOTS
const MS = {}; let msKey = '', msMin = false, msAll = false;
{ let saved = {}; try { saved = JSON.parse(localStorage.getItem('atelier2-ms')) || {}; } catch (e) {}
  ROBOTS.forEach(R => { MS[R.id] = { i: clamp(saved[R.id] | 0, 0, MISSIONS[R.id].length), done: false, pick: null, help: false, wait: false, ref: null, seen: [], entered: false }; }); }
const msCount = R => MS[R.id].i + (MS[R.id].done ? 1 : 0);
let _progKey = '';
function progUI() {
  let n = 0, t = 0, k = '';
  const cs = ROBOTS.map(o => { const c = wkCount(o), l = WORKS[o.id].length; n += c; t += l; k += c + ','; return [o.id, c, l]; });
  if (_progKey === k) return; _progKey = k;
  cs.forEach(([id, c, l]) => { const el = $('prog-' + id), b = $('bar-' + id); if (el) el.textContent = `${c}/${l}`; if (b) b.style.width = (l ? c / l * 100 : 0) + '%'; });
  const a = $('prog-all'); if (a) a.textContent = `${n}/${t}`;
}
// Les trois temps d'une leçon : pronostic (ou calcul), essai, idée à retenir. On n'affiche que l'étape en cours.
function msStepNow(m, st) { if (st.done) return 'À retenir'; if (m.ask && st.pick === null) return 'Pronostic'; if (m.num && !st.numOk) return 'Calcul'; return 'Essai'; }
function msSteps(m, st) {
  const s = [];
  if (m.ask) s.push(['Pronostic', st.pick !== null]);
  if (m.num) s.push(['Calcul', !!st.numOk]);
  s.push(['Essai', st.done || st.wait], ['À retenir', st.done]);
  const on = s.findIndex(x => !x[1]), c = on < 0 ? s.length - 1 : on;
  return `<div class="ms-steps" aria-label="Étapes de la leçon">${s.map(([t, ok], k) => `${k ? '<i></i>' : ''}<span class="${k === c ? 'on' : ok ? 'ok' : ''}"><b>${ok && k !== c ? '✓' : k + 1}</b>${t}</span>`).join('')}</div>`;
}
function msSave() { try { localStorage.setItem('atelier2-ms', JSON.stringify(Object.fromEntries(ROBOTS.map(R => [R.id, msCount(R)])))); } catch (e) {} }
function msGoto(R, i) { Object.assign(MS[R.id], { i, done: false, pick: null, help: false, wait: false, ref: null, seen: [], entered: false, grabbed: false, numOk: false, numTry: 0, numBad: null, numVals: null }); msSave(); }
const parseNum = s => parseFloat(String(s).replace(/\s/g, '').replace(',', '.').replace(/[−–]/g, '-'));
function msTarget(R) { if (R.tab === 'wk') return null; const st = MS[R.id], m = MISSIONS[R.id][st.i]; return m && m.goal && !st.done ? m.goal : null; }
function missionHTML(R, st, list, m) {
  const nd = msCount(R), row = (x, k) => `<li class="ms-row ${k < nd ? 'done' : ''}"><span class="n">${k + 1}</span><span>${x.t}</span><span class="s" aria-label="${k < nd ? 'faite' : 'à faire'}">${k < nd ? '✓' : '○'}</span></li>`;
  const wrap = body => `<ol class="ms-path">${msAll ? list.slice(0, st.i).map(row).join('') : ''}<li class="ms-cur" aria-current="step">${body}</li>${msAll ? list.slice(st.i + 1).map((x, k) => row(x, st.i + 1 + k)).join('') : ''}</ol><button type="button" class="ms-all" id="ms-all" aria-expanded="${msAll}">${msAll ? 'Masquer les autres leçons' : `Voir les ${list.length} leçons`}</button>`;
  if (!m) return `<ol class="ms-path">${list.map(row).join('')}</ol><div class="ms-cur"><h2>Parcours ${R.name} terminé</h2><ul class="ms-list">${list.map(x => `<li>${x.k}</li>`).join('')}</ul><div class="ms-foot">${NEXT[R.id] ? `<button type="button" class="ms-next" id="ms-go" data-go="${NEXT[R.id]}">Passer au ${byId[NEXT[R.id]].name} →</button>` : ''}<button type="button" class="ms-help" id="ms-reset">Recommencer</button></div></div>`;
  let h = `<div class="ms-meta"><span>Leçon ${st.i + 1}/${list.length}</span><span class="bar" aria-hidden="true"><i style="width:${(nd / list.length * 100).toFixed(1)}%"></i></span><b>${msStepNow(m, st)}</b></div><h2>${m.t}</h2><p class="ms-task">${m.task}</p>`;
  if (m.ask) {
    const a = m.ask, picked = st.pick !== null;
    h += `<div class="ms-ask"><small>${picked ? 'Ton pronostic' : 'D’abord, ton pronostic'}</small><span>${a.q}</span><div class="ms-opts">`
      + a.opts.map((o, k) => `<button type="button" class="ms-opt ${picked ? (k === a.ok ? 'good' : k === st.pick ? 'wrong' : '') : ''}" data-opt="${k}" ${picked ? 'disabled' : ''}>${o}</button>`).join('') + '</div>'
      + (picked ? `<p class="ms-why"><b>${st.pick === a.ok ? 'Exact.' : 'Pas tout à fait.'}</b> ${a.why}</p>` : '') + '</div>';
  }
  if (m.num) {
    const u = m.num, ok = !!st.numOk, tried = st.numTry > 0;
    h += `<form class="ms-ask ms-num" id="ms-num" novalidate><small>À toi de calculer</small><span>${u.q}</span><div class="ms-fields">`
      + u.f.map((f, k) => `<label><span>${f.l} =</span><input type="text" inputmode="decimal" autocomplete="off" name="f${k}" aria-label="${f.l.replace(/<[^>]+>/g, '')}" class="${ok ? 'good' : tried ? (st.numBad[k] ? 'wrong' : 'good') : ''}" value="${ok ? fr(f.v, f.d || 0) : tried ? st.numVals[k].replace(/"/g, '') : ''}" ${ok ? 'disabled' : ''}> ${f.u}</label>`).join('') + '</div>'
      + (ok ? '' : '<button type="submit" class="ms-help">Vérifier</button>')
      + (ok ? '<p class="ms-why"><b>Exact.</b> Le robot se place sur cette posture pour que tu vérifies.</p>' : tried ? `<p class="ms-why"><b>${st.numBad.filter(b => !b).length} sur ${u.f.length}.</b> Reprends les valeurs encadrées en rouge${st.numTry >= 2 ? ' : l’indice donne la formule' : ''}.</p>` : '') + '</form>';
  }
  if (st.done) return wrap(h + `<div class="ms-learn"><strong>À retenir</strong>${m.learn}</div><div class="ms-foot"><button type="button" class="ms-next" id="ms-next">${st.i + 1 < list.length ? 'Leçon suivante →' : 'Voir le bilan →'}</button></div>`);
  if (st.help) h += `<p class="ms-hint">${m.hint}</p>`;
  return wrap(h + `<div class="ms-foot"><p class="ms-live" id="ms-live" aria-live="off"></p>${st.help ? '' : '<button type="button" class="ms-help" id="ms-help">Indice</button>'}<button type="button" class="link" id="ms-skip">Passer</button></div>`);
}
function updateMission() {
  if (cur.tab === 'wk') { updateWorkshop(cur); return; }
  const R = cur, st = MS[R.id], list = MISSIONS[R.id], m = list[st.i];
  if (m && !st.entered) {
    st.entered = true; if (m.grab) resetPiece();
    st.ref = m.enter ? m.enter(R) : null; const d = m.open && $(m.open); if (d && !d.open) d.open = true; const pn = d && d.closest('[data-pane]'); if (pn && pn.dataset.pane !== ptab) setPane(pn.dataset.pane, true);
    if (m.view) goView(m.view);                                // chaque leçon propose sa caméra
  }
  if (m && !st.done && !playing) {
    const ok = m.check(R, st);
    if (ok && m.grab && !st.grabbed) { st.grabbed = true; R.grip = 1; }            // la pince se referme toute seule sur la pièce
    if (ok && (!m.ask || st.pick !== null)) { st.done = true; msSave(); } st.wait = ok && !st.done;
  }
  const key = [R.id, st.i, st.done, st.pick, st.help, msMin, !!st.numOk, st.numTry | 0].join('|');
  if (key !== msKey) { msKey = key; $('mission').innerHTML = tabsHTML(R) + missionHTML(R, st, list, m); $('mission').classList.toggle('min', msMin); }
  progUI();
  const live = $('ms-live');
  if (live) { const h = st.wait ? 'Objectif atteint : donne ton pronostic pour valider.' : m.live ? m.live(R, st) : ''; if (live.innerHTML !== h) live.innerHTML = h; live.classList.toggle('wait', st.wait); }
}
$('mission').addEventListener('submit', e => {
  e.preventDefault();
  const R = cur, st = MS[R.id], m = MISSIONS[R.id][st.i]; if (!m || !m.num || st.numOk || playing) return;
  st.numVals = m.num.f.map((f, k) => e.target.elements['f' + k].value);
  st.numBad = m.num.f.map((f, k) => !(Math.abs(parseNum(st.numVals[k]) - f.v) <= f.tol));
  st.numTry = (st.numTry | 0) + 1;
  if (!st.numBad.some(Boolean)) { st.numOk = true; if (m.num.then) m.num.then(R); }
  refresh();
  const f = $('ms-next') || $('mission').querySelector('input.wrong'); if (f) f.focus({ preventScroll: true });
});
$('mission').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const R = cur, st = MS[R.id];
  if (b.dataset.opt !== undefined) { if (st.pick === null) st.pick = +b.dataset.opt; }
  else if (b.id === 'ms-help') st.help = true;
  else if (b.id === 'ms-min') msMin = !msMin;
  else if (b.id === 'ms-all') { msAll = !msAll; msKey = ''; }
  else if (b.id === 'ms-next' || b.id === 'ms-skip') msGoto(R, st.i + 1);
  else if (b.id === 'ms-reset') msGoto(R, 0);
  else if (b.id === 'ms-go') { selectRobot(b.dataset.go); return; }
  else return;
  refresh();
  const f = $('ms-next') || $('ms-go'); if (f) f.focus({ preventScroll: true });
});
