// =====================================================================
// 13 quater. Tests intégrés de la solidité : deux onglets, mémoire du navigateur, serveur muet, clavier français, robots cachés, ombres du décor
// =====================================================================
// Chacun joue le défaut dans la page elle-même. Les mêmes cas avec de vrais onglets et un vrai serveur qui se tait : outils/test_solidite_scene.py.
TESTS_ECRAN.push(add => {
  const rendre = memPhoto(), avis = MEM.avis, R = byId.r2, S = { progs: R.progs, ptN: R.ptN, hist: R.prgHist, msg: R.prgMsg, q: R.q.slice(), e: UI.ecran }, lit = k => JSON.parse(localStorage.getItem(k) || '{}');
  const ecrit = (k, v) => localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)), vient = k => window.dispatchEvent(new StorageEvent('storage', { key: k, newValue: localStorage.getItem(k) }));
  const point = (q, i) => ({ k: 'J', q, nom: 'P' + i });
  let ouvert = false; try { ecrit('atelier2-essai', '1'); localStorage.removeItem('atelier2-essai'); ouvert = true; } catch (e) {}
  try {
    if (!ouvert) add('Mémoire du navigateur : refusée ici, l’atelier marche sans', true, '');
    else {
      if (R.wk) wkClose(R); R.progs = {}; R.ptN = {}; R.prgHist = {};
      // 1. Un autre onglet a enregistré entre-temps : ce qu'il a écrit reste, ce que celui-ci ajoute s'y joint
      ecrit('atelier2-prog', {}); vient('atelier2-prog'); ecrit('atelier2-prog', { scara: { libre: { n: 1, l: [point([10, 20, 100, 0], 1)] } }, r2: { colle: { n: 0, l: [{ k: 'G' }] } } });
      prgAdd(R, 'J'); const p = lit('atelier2-prog'), a = !!p.scara && p.scara.libre.l.length === 1 && !!p.r2.colle && p.r2.colle.l.length === 1 && p.r2.libre.l.length === 1;
      ecrit('atelier2-wk', {}); vient('atelier2-wk'); ecrit('atelier2-wk', { r2: ['colle'], delta: ['cms'] }); WK_DONE.r2 = (WK_DONE.r2 || []).concat('presse'); memSave('atelier2-wk'); const w = lit('atelier2-wk'), b = w.r2.join() === 'colle,presse' && !!w.delta && w.delta.join() === 'cms';
      add('Deux onglets : enregistrer un programme ou un poste garde ceux de l’autre', a && b, JSON.stringify(w));
      // 2. Leçons et réponses, par leur nom : l'autre onglet vient d'une version du site qui a une leçon de plus, en tête
      const n6 = MISSIONS.r6.map(m => m.id), ns = MISSIONS.scara.map(m => m.id), vide = Object.fromEntries(ROBOTS.map(o => [o.id, []]));
      ecrit('atelier2-ms-rep', {}); ecrit('atelier2-ms-fait', vide); vient('atelier2-ms-fait'); vient('atelier2-ms-rep');
      ecrit('atelier2-ms-ordre', { ...lit('atelier2-ms-ordre'), scara: ['neuve', ...ns].join(' ') }); ecrit('atelier2-ms-fait', { ...vide, scara: [0, 2] }); ecrit('atelier2-ms-rep', { scara: { [ns[1]]: 0 } });
      MSF.r6.add(1); MSR.r6[n6[1]] = 1; msSave();
      const o = lit('atelier2-ms-ordre'), f = lit('atelier2-ms-fait'), r = lit('atelier2-ms-rep'), noms = id => f[id].map(k => o[id].split(' ')[k]).sort().join();
      add('Deux onglets : une leçon réussie garde celles de l’autre, par leur nom', noms('scara') === [ns[1], 'neuve'].sort().join() && noms('r6') === n6[1] && r.scara[ns[1]] === 0 && r.r6[n6[1]] === 1 && MSF.scara.has(1) && MSR.scara[ns[1]] === 0, noms('scara') + ' ; ' + noms('r6'));
      // 3. L'autre onglet écrit : celui-ci se met à jour, « Annuler » y revient ; pendant un programme en marche, il attend
      const v0 = R.prgVer; ecrit('atelier2-prog', { r2: { libre: { n: 2, l: [point([10, 20], 1), point([30, 40], 2)] } } }); vient('atelier2-prog'); const c = progOf(R).length === 2 && R.prgVer > v0; prgUndo(R); const d = progOf(R).length === 1 && lit('atelier2-prog').r2.libre.l.length === 1;
      playing = { R }; ecrit('atelier2-prog', { r2: {} }); vient('atelier2-prog'); const e = progOf(R).length === 1; playing = null; clearTimeout(MEM.tc); memVientTout();
      add('Deux onglets : le programme changé dans l’un arrive dans l’autre, jamais pendant qu’il tourne', c && d && e && !progOf(R).length, [c, d, e].join(', '));
      // 4. Valeurs abîmées : lues sans exception, ce qui est bon est gardé, et l'enregistrement est réparé
      const casse = { 'atelier2-wk': '{"r2":"colle","scara":["prise",5]}', 'atelier2-prog': '{"r2":5,"scara":{"libre":{"l":[{"k":"G"}]},"x":7}}', 'atelier2-ms-rep': '{"r2":[0,1],"scara":{"axes":2,"mgi":9}}', 'atelier2-uframe': '{"r2":{"o":[0,0]}}' }, bon = { 'atelier2-wk': '{"scara":["prise"]}', 'atelier2-prog': '{"scara":{"libre":{"l":[{"k":"G"}]}}}', 'atelier2-ms-rep': '{"scara":{"axes":2}}', 'atelier2-uframe': '{}' };
      const faux = Object.keys(casse).filter(k => { ecrit(k, casse[k]); return JSON.stringify(MEM.K[k].lire()) !== bon[k] || localStorage.getItem(k) !== bon[k]; });
      ['5', '"x"', '[]', '{', 'null'].forEach(v => { ecrit('atelier2-cards', v); if (JSON.stringify(memLire('atelier2-cards')) !== '{}' || localStorage.getItem('atelier2-cards') !== '{}') faux.push('cards ' + v); });
      add('Mémoire abîmée : lue sans dégât, et réparée', !faux.length, faux.join(', ') || '9 valeurs');
      // 5. Plein ou refusé : une seule phrase, quel que soit le nombre d'écritures perdues
      const pose = Storage.prototype.setItem, delai = window.setTimeout; let n = 0; MEM.avis = '';
      try { Storage.prototype.setItem = () => { throw new DOMException('plein', 'QuotaExceededError'); }; window.setTimeout = () => ++n; prgAdd(R, 'J'); prgAdd(R, 'J'); lawSave(); } finally { Storage.prototype.setItem = pose; window.setTimeout = delai; }
      const el = qsa('#memoire'), une = n + el.length === 1; el.forEach(x => x.querySelector('button').click());
      add('Mémoire pleine : l’élève est prévenu une fois, son programme continue', une && /pleine/.test(MEM.avis) && progOf(R).length === 2, MEM.avis.replace(/<[^>]+>/g, ''));
      // 6. Les tests ne laissent rien : mémoire et enregistrement rendus tels quels
      const av = JSON.stringify([MSR, lit('atelier2-ms-rep')]), rends = memPhoto(); MSR.r2['essai-insere'] = 0; msSave(); ecrit('atelier2-essai', '1'); rends(); add('Tests : ce qui était gardé est rendu tel quel', JSON.stringify([MSR, lit('atelier2-ms-rep')]) === av && localStorage.getItem('atelier2-essai') === null, '');
    }
  } finally { MEM.avis = avis; playing = null; R.progs = S.progs; R.ptN = S.ptN; R.prgHist = S.hist; R.prgMsg = S.msg; R.prgVer++; poserQ(R, S.q); rendre(); ecranSet(S.e); refresh(); }
});
// Lecture d'un fichier : une horloge et un serveur de papier ; un battement = une seconde
TESTS_ECRAN.push(add => {
  const vrai = [window.fetch, window.setInterval, window.clearInterval, DON.signes], H = new Map(); let id = 0, S = null;
  const lire = signal => { S = null; donLireUne('essai', () => {}, signal).catch(() => {}); return S; }, bat = n => { for (let i = 0; i < n; i++) [...H.values()].forEach(f => f()); };
  try {
    window.fetch = (u, o) => { S = o && o.signal; return new Promise(() => {}); }; window.setInterval = f => { H.set(++id, f); return id; }; window.clearInterval = i => { H.delete(i); };
    const a = lire(); bat(DON.silence - 1); const tot = !!a && !a.aborted; bat(1); const muet = tot && a.aborted && !H.size;
    const b = lire(); for (let k = 0; k < 60; k++) { bat(DON.silence - 1); DON.signes++; } const lent = !!b && !b.aborted; H.clear();
    const C = new AbortController(), c = lire(C.signal); C.abort(); const coupe = !!c && c.aborted;
    add('Serveur muet : lecture abandonnée après ' + DON.silence + ' s sans un octet', muet, ''); add('Connexion lente mais vivante : jamais coupée', lent, fr(60 * (DON.silence - 1) / 60, 0) + ' minutes, un signe toutes les ' + (DON.silence - 1) + ' s'); add('Lecture interrompue par la page : tout de suite', coupe, '');
  } finally { [window.fetch, window.setInterval, window.clearInterval, DON.signes] = vrai; }
  const U = Object.values(DONNEES.fichiers); add('Modèles et décor : une empreinte dans chaque adresse du site', U.every(f => f.url ? /\?v=[0-9a-f]{10}$/.test(f.url) : f.b64 !== undefined), U.length + ' fichiers');
});
TESTS_ECRAN.push(add => {
  if (!T.ok) return; const A = T.cam, S = { r: cur.id, on: A.on, p: T.camera.position.clone(), t: T.controls.target.clone(), op: !!T.op }, voile = $('voile'), couvert = !!voile && !voile.classList.contains('fin');
  try {
    if (couvert) voile.classList.add('fin');                  // sous l'écran de chargement (?test), le clavier est retenu : levé le temps du test
    selectRobot('r2'); if (T.op) opExit();
    const touche = (key, code, shiftKey) => { goView('iso', true); A.p1.set(0, 0, 0); document.body.dispatchEvent(new KeyboardEvent('keydown', { key, code, shiftKey, bubbles: true, cancelable: true })); const v = VIEW_KEYS.find(k => dist(viewPose(cur, k).pos, A.p1.toArray()) < 1e-6) || ''; A.on = false; return v; };
    const v = [touche('&', 'Digit1'), touche('é', 'Digit2'), touche('"', 'Digit3'), touche("'", 'Digit4'), touche('3', 'Digit3', true), touche('3', 'Digit3'), touche('3', 'Numpad3'), touche('#', 'Digit3', true), touche('a', 'KeyQ')];
    add('Clavier : touches 1 à 4 en AZERTY, en QWERTY et au pavé numérique', v.join() === 'face,cote,dessus,iso,dessus,dessus,dessus,,', v.join(', '));
    // Robots cachés : aucune de leurs pièces n'est recalculée pendant une image ; montrés, ils le sont
    const P = THREE.Object3D.prototype, u = P.updateMatrixWorld, compte = () => { const L = new Map(ROBOTS.map(R => [R.g3, 0])); P.updateMatrixWorld = function (f) { let o = this; while (o && !L.has(o)) o = o.parent; if (o && o !== this) L.set(o, L.get(o) + 1); u.call(this, f); }; try { atelierRendu(); } finally { P.updateMatrixWorld = u; } return ROBOTS.map(R => L.get(R.g3)); };
    const vus = ['r2', 'r6'].map(id => { selectRobot(id); syncScene(); const n = compte(), i = ROBOTS.indexOf(cur); return { n: n[i], caches: n.reduce((s, x, k) => k === i ? s : s + x, 0) }; });
    const Z = T.scene, fixe = [Z.position, Z.rotation].every(v => !v.x && !v.y && !v.z) && Z.scale.x === 1 && Z.scale.y === 1 && Z.scale.z === 1 && Z.matrixWorld.equals(new THREE.Matrix4());      // la scène n'est plus recalculée : personne ne doit la déplacer
    add('Robots cachés : aucune pièce recalculée à chaque image', fixe && vus.every(x => x.n > 10 && x.caches === 0), vus.map(x => `${x.n} pièces du robot affiché, ${x.caches} des autres`).join(' ; '));
  } finally { if (couvert) voile.classList.remove('fin'); selectRobot(S.r); if (S.op && !T.op) opEnter(); A.on = S.on; T.camera.position.copy(S.p); T.controls.target.copy(S.t); T.controls.update(); }
  // Ombre de contact du décor, sur un navigateur dont les canevas n'ont pas de filtre (Safari)
  const C = CanvasRenderingContext2D.prototype, D = Object.getOwnPropertyDescriptor(C, 'filter'), t0 = DECOR.ctex; let L = [];
  try { Object.defineProperty(C, 'filter', { configurable: true, get: () => 'none', set: () => {} }); DECOR.ctex = null; const t = contactTex(), I = t.image.getContext('2d').getImageData(0, 64, 128, 1).data; L = [0, 13, 26, 40, 64].map(i => I[4 * i + 3]); t.dispose(); }
  finally { if (D) Object.defineProperty(C, 'filter', D); else delete C.filter; DECOR.ctex = t0; }
  add('Ombre au sol du décor : floue sans le filtre des canevas', L[0] < 12 && L[4] > 150 && L.every((x, i) => !i || x > L[i - 1] + 5), 'opacité du bord au centre : ' + L.join(', '));
});
// Toute première image : aucune durée ne s'est encore écoulée (T.dt = 0). Sans cette valeur, les fondus du premier robot affiché devenaient NaN pour toujours : décor jamais effacé, flèches des moteurs absentes
TESTS_ECRAN.push(add => {
  if (!T.ok) return; const nan = ROBOTS.filter(R => R.decor.some(it => !(it.o >= 0)) || (R.kit && R.kit.arrows || []).some(a => a && !(a.o >= 0))).map(R => R.id);
  add('Première image : les fondus du décor et des flèches ont une valeur sur les cinq robots', !nan.length && T.dt >= 0, nan.join(', ') || 'T.dt = ' + fr(T.dt, 1) + ' ms');
});
