// ===== Données binaires : modèles 3D et décor (2026-12-09) =====
// Une seule couche d'accès aux octets, asynchrone, pour les deux livraisons construites depuis src/ par outils/construire.py :
//  - fichier autonome (atelier_autonome.html, s'ouvre en double-clic) : les octets sont embarqués en base64 dans des blocs inertes à la fin de
//    la page (<script type="application/octet-stream" id="don-…">, directive @octets de construire.py), décodés une fois la page lue ;
//  - site (dist/index.html, GitHub Pages ou python -m http.server) : fichiers à côté de la page (modeles/…, decor/…), en pleine
//    qualité, lus par fetch et gardés par le cache du navigateur.
// Sommaire window.DONNEES (écrit par construire.py) :
//   { livraison: 'autonome' | 'site',
//     fichiers: { nom: { niveau, genre: 'glb' | 'image' | 'decor', octets, url? (site), b64? (autonome), groupes?: ['modèle/groupe', …] } },
//     decor: { fichier: nom, entete: { … }, base } }        // en-tête du pack DCR1 du décor, lu dès la construction des ateliers
// Niveaux : « atelier » (robots, organes de l'atelier) et « interieur » (pièces que seuls l'écorché et l'inspecteur montrent). Le fichier
// autonome n'a qu'un GLB, lu avant de construire la scène. Site, robot par robot (2026-12-18) :
//  - au départ, seuls les modèles que le robot affiché montre (DON_VISIBLES) sont lus, puis la scène est construite avec ce seul robot ;
//  - après la première image, en tâche de fond : les modèles des autres robots, un fichier à la fois, chaque robot construit dans un
//    moment libre (donneesFond), puis le reste du niveau « atelier » ; les cartes cuites (normales, occlusion) suivent leur modèle ;
//  - un robot choisi avant son tour passe devant (robotMontrer, robotPret) : il apparaît dès que ses fichiers sont lus ;
//  - l'écorché et l'inspecteur lisent tout le reste, dont le niveau « interieur » (donneesInterieur), puis les robots construits sans
//    ces pièces sont reconstruits (rebuildBody).
// Signaux pour les outils (outils/captures/ouvrir.py) : window.atelierPret (le robot de départ est affiché), robotPret(id) (promesse :
// ce robot est construit et complet) et window.atelierCalme (plus rien n'est en cours de lecture ni de construction).
// À savoir : tant qu'un robot n'est pas construit, son R.kit et ses R.parts sont vides (robotAttente, 09_scene.js). Le robot affiché
// l'est toujours ; un outil ou un test qui lit ceux d'un autre robot attend d'abord robotPret(id) ou atelierCalme.
const DONNEES = window.DONNEES || { livraison: 'autonome', fichiers: {}, decor: null };
const DON = { niv: {}, pret: {}, tampons: [], images: new Map(), recu: {}, suivi: null, att: null, F: {}, file: [], pompe: false, cours: null, vites: 0, travaux: 0, batis: 0, urls: null, tout: false, fond: false };
const donUrl = nom => new URL(DONNEES.fichiers[nom].url, location.href).href;
// Octets d'un fichier du sommaire (ArrayBuffer). Autonome : la chaîne base64 est libérée une fois décodée (elle n'est lue qu'une fois).
function donnee(nom, signal) {
  const f = DONNEES.fichiers[nom];
  if (!f) return Promise.reject(new Error('donnée absente du sommaire : ' + nom));
  const B = window.DONNEES_B64 || {};
  if (f.b64 !== undefined) {
    // Bloc inerte <script type="application/octet-stream" id="don-…"> à la fin de la page (construire.py, directive @octets) : le navigateur ne
    // l'analyse pas, et le script démarre avant qu'il soit lu. On attend donc la fin de la page. Décodage direct (Uint8Array.fromBase64 : quelques
    // millisecondes pour 35 Mo) ou, sur un navigateur plus ancien, par une URL data:. Le bloc est retiré une fois lu.
    const page = document.readyState === 'loading' ? new Promise(r => document.addEventListener('DOMContentLoaded', r, { once: true })) : Promise.resolve();
    return page.then(() => {
      const el = document.getElementById('don-' + f.b64), s = el ? el.textContent : B[f.b64];
      if (s === undefined) throw new Error('données embarquées absentes : ' + nom);
      if (el) el.remove(); else delete B[f.b64];
      return typeof Uint8Array.fromBase64 === 'function' ? Uint8Array.fromBase64(s).buffer : fetch('data:application/octet-stream;base64,' + s).then(r => r.arrayBuffer());
    }).then(b => { DON.recu[nom] = b.byteLength; donSuivi(); return b; });
  }
  return donLire(donUrl(nom), n => { DON.recu[nom] = n; donSuivi(); }, signal);
}
// fetch avec avancement (octets reçus, après décompression du transport : comparables aux octets du sommaire) ; signal : pour l'interrompre
async function donLire(url, prog, signal) {
  const r = await fetch(url, signal ? { signal } : undefined);
  if (!r.ok) throw new Error(`${url} : HTTP ${r.status}`);
  if (!r.body || !r.body.getReader) { const b = await r.arrayBuffer(); prog(b.byteLength); return b; }
  const rd = r.body.getReader(), L = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; L.push(value); n += value.length; prog(n); }
  const u8 = new Uint8Array(n); let o = 0; L.forEach(m => { u8.set(m, o); o += m.length; });
  return u8.buffer;
}
const donNoms = niv => Object.keys(DONNEES.fichiers).filter(k => DONNEES.fichiers[k].niveau === niv);
// window.atelierCalme : faux tant qu'une lecture, un décodage ou une construction différée est en cours
function donTravail(d) { DON.travaux += d; window.atelierCalme = DON.travaux === 0; }
const donLu = k => !!DON.F[k] && DON.F[k].etat === 2;
// Un fichier du sommaire, lu une seule fois ; rend la promesse de son arrivée. quand : 'vite' (tout de suite), 'devant' ou 'fond' (à son tour
// dans la file de la tâche de fond, en tête ou en queue : un seul fichier de la file à la fois). Les GLB attendent dans DON.tampons que glbInit
// les lise (il faut T.caps, posé par init3D), les cartes cuites sont gardées en octets (glbTex les décode quand un matériau les demande).
// Une lecture pressée a tout le débit : la file attend qu'elle soit finie, et le fichier de la file en cours de lecture (DON.cours) est
// interrompu s'il n'en est pas à la moitié (il reprendra en tête de file) ; s'il est lui-même demandé, il continue.
function donFichier(k, quand = 'vite') {
  let E = DON.F[k];
  if (!E) { E = DON.F[k] = { etat: 0 }; E.p = new Promise((ok, ko) => { E.ok = ok; E.ko = ko; }); E.p.catch(() => {}); }
  const c = DON.cours;
  if (E.etat) { if (quand === 'vite' && c && c.k === k) c.garde = true; return E.p; }
  const i = DON.file.indexOf(k);
  if (quand === 'vite') {
    if (i >= 0) DON.file.splice(i, 1);
    if (c && c.ctl && !c.garde && (DON.recu[c.k] || 0) < 0.5 * (DONNEES.fichiers[c.k].octets || 0)) c.ctl.abort();
    donLancer(k, E); return E.p;
  }
  if (quand === 'devant') { if (i >= 0) DON.file.splice(i, 1); DON.file.unshift(k); } else if (i < 0) DON.file.push(k);
  donPomper(); return E.p;
}
// Une lecture ; fond : celle de la file. Rend une promesse tenue quand la tentative est finie (lue, échouée ou interrompue).
function donLancer(k, E, fond) {
  const c = fond ? DON.cours = { k, ctl: window.AbortController ? new AbortController() : null, garde: false } : null;
  E.etat = 1; donTravail(1); if (!fond) DON.vites++;
  return donnee(k, c && c.ctl ? c.ctl.signal : undefined).then(b => {
    const f = DONNEES.fichiers[k];
    if (f.genre === 'glb') DON.tampons.push({ b, f, nom: k }); else if (f.genre === 'image') DON.images.set(f.url ? donUrl(k) : k, b);
    E.etat = 2; DON.att = null; E.ok();
  }, e => {
    if (c && c.ctl && c.ctl.signal.aborted) { E.etat = 0; DON.recu[k] = 0; if (c.garde) donLancer(k, E); else DON.file.unshift(k); }      // interrompue : la promesse du fichier reste en attente
    else { delete DON.F[k]; E.ko(e); }                                  // échec : oublié, la prochaine demande réessaiera
  }).finally(() => { if (fond) { if (DON.cours === c) DON.cours = null; } else DON.vites--; donTravail(-1); });
}
async function donPomper() {
  if (DON.pompe) return; DON.pompe = true; donTravail(1);
  try {
    while (DON.file.length) {
      while (DON.vites) await new Promise(r => setTimeout(r, 40));
      const k = DON.file.shift(), E = DON.F[k]; if (E && !E.etat) await donLancer(k, E, true);
    }
  } finally { DON.pompe = false; donTravail(-1); }
}
// Tous les fichiers d'un niveau. Une seule lecture par niveau.
function donneesNiveau(niv) {
  if (DON.niv[niv]) return DON.niv[niv];
  return DON.niv[niv] = Promise.all(donNoms(niv).map(k => donFichier(k))).then(() => { DON.pret[niv] = true; }, e => { DON.niv[niv] = null; throw e; });
}
// Un groupe de modèle (« hd/detail ») absent pour l'instant mais promis par un fichier pas encore lu : rend le nom de ce fichier. La pièce
// sera là quand il sera lu (le robot qui l'a demandée est alors reconstruit).
function donAttendu(cle) {
  if (!DON.att) {
    DON.att = new Map();
    Object.entries(DONNEES.fichiers).forEach(([k, f]) => { if (f.genre === 'glb' && !donLu(k) && f.groupes) f.groupes.forEach(g => DON.att.set(g, k)); });
  }
  return DON.att.get(cle);
}
// Octets d'une carte cuite rangée à côté de son GLB (site) : lue avec son niveau, sinon demandée en tête de la tâche de fond (le modèle
// s'affiche d'abord, ses arêtes arrondies et son usure arrivent ensuite)
function donImage(url) {
  if (!DON.urls) { DON.urls = new Map(); Object.keys(DONNEES.fichiers).forEach(k => { if (DONNEES.fichiers[k].url) DON.urls.set(donUrl(k), k); }); }
  const k = DON.urls.get(url);
  if (!k) return fetch(url).then(r => { if (!r.ok) throw new Error(url + ' : HTTP ' + r.status); return r.arrayBuffer(); });
  return donFichier(k, 'devant').then(() => { const b = DON.images.get(url); DON.images.delete(url); return b; });
}

// ---------- Robot par robot ----------
// Modèles (nœuds des GLB) que chaque robot montre hors de l'écorché : sur le site, leurs fichiers du niveau « atelier » sont lus avant de
// l'afficher, le reste suit en tâche de fond. Cette table ne fait que dire quoi lire d'avance. Ce qui fait foi est ce que le robot demande
// quand on le construit (glbGroupe note les pièces visibles : R.vus, R.manque) : s'il lui manque un fichier, il est lu, le robot est
// reconstruit et la console avertit (robotPret) ; outils/verifier.py compare la table aux demandes réelles (donControle) et échoue au
// moindre écart, en donnant la table juste.
const DON_VISIBLES = { r2: ['hd8xh', 'servo40'], r3: ['r3'], scara: ['scara', 'piles4c'], r6: ['r6'], delta: ['bloc_abb'] };
const donGlb = (k, niv) => { const f = DONNEES.fichiers[k]; return f.genre === 'glb' && (!niv || f.niveau === niv); };
const donRobot = id => Object.keys(DONNEES.fichiers).filter(k => donGlb(k, 'atelier') && (DONNEES.fichiers[k].groupes || []).some(g => (DON_VISIBLES[id] || []).includes(g.split('/')[0])));
// Fichiers à lire avant de construire la scène : ceux du robot de départ, et les GLB dont le sommaire ne dit pas le contenu (fichier autonome : un seul, tout y est)
const donDepart = id => Object.keys(DONNEES.fichiers).filter(k => donGlb(k, 'atelier') && !DONNEES.fichiers[k].groupes).concat(donRobot(id));
// Robot affiché au départ : l'ancre de l'URL (#r6), sinon le dernier affiché, sinon le 2R (demarrer et le préchauffage de départ s'en servent)
function robotDepart() {
  let id = 'r2'; const h = location.hash.slice(1);
  if (byId[h]) id = h; else { try { const s = localStorage.getItem('atelier2-tab'); if (byId[s]) id = s; } catch (e) {} }
  return byId[id];
}
// Promesse : le robot est construit et montre tout ce qu'il doit montrer hors de l'écorché. Ses fichiers passent devant les autres ; fond : ils
// attendent leur tour, et le robot est construit dans un moment libre. Si la construction demande un fichier que DON_VISIBLES n'annonce pas,
// il est lu et le robot reconstruit. C'est ce qu'attendent les outils après selectRobot (outils/captures/ouvrir.py).
// fond : les organes du niveau « atelier » que seul l'écorché montre (R.caches, connus une fois le robot construit) sont lus ensuite et le
// robot reconstruit avec eux : la tâche de fond finie, chaque robot est aussi complet qu'il l'était quand tout était lu d'avance.
async function robotPret(id, fond) {
  const R = byId[id], reste = () => R.manque.length + (fond ? R.caches.length : 0);
  for (;;) {
    const noms = [...new Set(donRobot(id).concat(R.manque, fond ? R.caches : []))].filter(k => !donLu(k));
    if (noms.length) await Promise.all(noms.map(k => donFichier(k, fond ? 'fond' : 'vite')));
    if (!T.ok) return R;
    if (fond) await donLibre();
    if (!R.construit) { robotConstruire(R); DON.batis++; } else if (reste()) { rebuildBody(R); DON.batis++; }
    if (!reste()) return R;
    if (R.manque.length) console.warn(`DON_VISIBLES.${id} (09_donnees.js) est périmée : le robot montre aussi ${R.manque.join(', ')}`);
  }
}
// Le robot qu'on va afficher : construit tout de suite s'il ne l'est pas (selectRobot en a besoin dans l'instant). Site, fichiers pas encore
// lus : il est construit sans ses modèles et reste voilé (assembleBody), la pastille de chargement s'affiche, il apparaît à leur arrivée.
function robotMontrer(R) {
  if (!T.ok) return;
  robotConstruire(R);
  const noms = [...new Set(donRobot(R.id).concat(R.manque))].filter(k => !donLu(k)); if (!noms.length) return;
  const s = donMontrer('Chargement du robot ' + R.name, false, noms);
  donTravail(1);
  robotPret(R.id).then(donChauffe, e => { console.error('Modèles du robot illisibles', e); if (R.manque.length) robotVoile(R, false); })      // illisibles : montré avec ses formes de repli, comme si le fichier manquait
    .finally(() => { donCacher(s); donTravail(-1); });
}
const donLibre = () => new Promise(r => { if (window.requestIdleCallback) requestIdleCallback(() => r(), { timeout: 1500 }); else setTimeout(r, 80); });
// Le décor réel est dans son état final (decor.js : usine affichée, sa lumière posée sur les matières des robots), ou il n'y en a pas,
// ou il ne s'est pas lu (au bout d'une minute)
const donDecorPret = () => typeof DECOR === 'undefined' || DECOR.head === false || DECOR.ok || performance.now() > 60000;
// Préchauffage des programmes d'ombrage de ce qui vient d'être construit (09_chauffe.js) ; inspecteur ouvert : remis à sa fermeture.
// Jamais avant l'état final du décor réel (qui lance alors lui-même le préchauffage) : chauffeAtelier prépare les matières de l'écorché
// en coupe, des clones qui garderaient les reflets du studio au lieu de ceux de l'usine.
// Plusieurs robots construits coup sur coup : une seule passe, 0,4 s après le dernier.
function donChauffe(maintenant) {
  clearTimeout(DON.tc);
  if (maintenant !== true) DON.tc = setTimeout(donChauffe, 400, true);
  else if (!donDecorPret() || (typeof INSP !== 'undefined' && INSP.on)) DON.tc = setTimeout(donChauffe, 1000, true); else chauffeAtelier();
}
// Tâche de fond, lancée par init3D : après la première image et le décor réel, les organes de l'écorché du robot affiché, puis les autres robots dans l'ordre
// des leçons à partir de lui (lus un fichier à la fois, construits un par un dans un moment libre, organes de l'écorché compris), puis
// ce qui reste du niveau « atelier », lu d'avance comme avant. Rien n'est fait pour les tests (DON.tout : tout est déjà là).
async function donneesFond() {
  if (DON.fond || DON.tout || !T.ok) return;
  DON.fond = true; donTravail(1);
  try {
    while (!CHAUFFE.vue) await new Promise(r => setTimeout(r, 50));      // la première image est dessinée (chauffeVue, 09_chauffe.js) : jusque-là, ni débit ni temps de calcul pour autre chose
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    while (!donDecorPret()) await new Promise(r => setTimeout(r, 100));      // l'usine autour du robot affiché d'abord : tout le débit pour elle, puis le fil d'exécution
    const i = ROBOTS.indexOf(cur);
    for (const R of ROBOTS.slice(i).concat(ROBOTS.slice(0, i))) {
      const n = DON.batis;
      try { await robotPret(R.id, true); if (DON.batis > n) donChauffe(); } catch (e) { console.error('Modèles du robot illisibles', e); }
    }
    for (const k of donNoms('atelier')) {
      if (!donGlb(k) || donLu(k)) continue;
      try { await donFichier(k, 'fond'); await donLibre(); glbInit(); } catch (e) { console.error('Modèle illisible', e); }
    }
    while (DON.pompe) await new Promise(r => setTimeout(r, 50));      // les dernières cartes cuites
    DON.pret.atelier = donNoms('atelier').every(k => !donGlb(k) || donLu(k));
  } finally { donTravail(-1); }
}
// Contrôle de DON_VISIBLES (outils/verifier.py, site) : pour chaque robot construit, les modèles du niveau « atelier » dont il a demandé une
// pièce visible (vus), ce que dit la table (dit), et leur accord
function donControle() {
  const mod = {}; Object.keys(DONNEES.fichiers).forEach(k => { if (donGlb(k, 'atelier')) (DONNEES.fichiers[k].groupes || []).forEach(g => { mod[g] = g.split('/')[0]; }); });
  return ROBOTS.filter(R => R.construit).map(R => {
    const vus = [...new Set(R.vus.map(g => mod[g]).filter(Boolean))].sort(), dit = (DON_VISIBLES[R.id] || []).slice().sort();
    return { id: R.id, vus, dit, ok: vus.join() === dit.join() };
  });
}

// ---------- Avancement : écran de chargement (site), puis pastille discrète pour les lectures à la demande ----------
function donSuivi(force) {
  const s = DON.suivi; if (!s) return;
  const now = performance.now();
  if (!force && now - s.t < 50) return;
  s.t = now;
  const tot = s.tot, n = s.noms.reduce((t, k) => t + (DON.recu[k] || 0), 0);
  const f = tot ? Math.min(1, n / tot) : 0, el = document.getElementById('charge');
  if (!el || el.hidden) return;
  document.getElementById('charge-u').style.width = (100 * f).toFixed(1) + '%';
  document.getElementById('charge-n').textContent = `${(n / 1e6).toFixed(1).replace('.', ',')} / ${(tot / 1e6).toFixed(1).replace('.', ',')} Mo`;
}
// Rend le suivi affiché : donCacher(s) ne retire la pastille que si c'est encore le sien (une lecture plus récente a pu la reprendre)
function donMontrer(texte, depart, noms) {
  const tot = noms.reduce((t, k) => t + (DONNEES.fichiers[k].octets || 0), 0), s = DON.suivi = { noms, tot, t: -1e9 };
  const el = document.getElementById('charge'); if (!el) return s;
  document.getElementById('charge-t').textContent = texte; el.classList.toggle('depart', !!depart); el.hidden = false; donSuivi(true);
  return s;
}
function donCacher(s) { if (s && DON.suivi !== s) return; DON.suivi = null; const el = document.getElementById('charge'); if (el) el.hidden = true; }

// Démarrage : ce qu'il faut au robot de départ. Tests intégrés et ?debug : ils parcourent les 5 robots (et, pour les tests, l'écorché et
// l'inspecteur), tout est donc lu d'abord, et init3D construit tout (DON.tout).
function donneesDemarrer() {
  const p = new URLSearchParams(location.search), tests = p.has('test'); DON.tout = tests || p.has('debug');
  const niv = ['atelier'].concat(tests ? ['interieur'] : []), noms = DON.tout ? niv.flatMap(donNoms) : donDepart(robotDepart().id);
  if (noms.some(k => DONNEES.fichiers[k].url)) donMontrer('Chargement des modèles 3D', true, noms);
  donTravail(1);
  return (DON.tout ? Promise.all(niv.map(donneesNiveau)) : Promise.all(noms.map(k => donFichier(k)))).finally(() => { donCacher(); donTravail(-1); });
}
// Tout le reste, à la demande (écorché, inspecteur) : le niveau « interieur », et ce que la tâche de fond n'a pas encore lu du niveau
// « atelier ». Une fois lus, les robots construits sans ces pièces sont reconstruits. fait : rappelé quand tout est prêt (tout de suite
// si c'est déjà le cas).
function donneesInterieur(fait) {
  const noms = DON.pret.interieur ? [] : donNoms('atelier').concat(donNoms('interieur')).filter(k => !donLu(k));
  if (!noms.length) { DON.pret.interieur = true; if (fait) fait(); return; }
  const premier = !DON.niv.tout; let s;
  if (premier) { s = donMontrer('Chargement des organes internes', false, noms); donTravail(1); DON.niv.tout = Promise.all(noms.map(k => donFichier(k))); }
  DON.niv.tout.then(() => {
    if (premier) try { DON.pret.atelier = DON.pret.interieur = true; donCacher(s); glbInit(); if (T.ok) ROBOTS.forEach(R => { if (R.construit && R.incomplet) rebuildBody(R); }); chauffeAtelier(); }      // organes lus : leurs programmes d'ombrage partent en compilation parallèle (09_chauffe.js)
      finally { donTravail(-1); }
    if (fait) fait();
  }, e => { if (premier) { donCacher(s); donTravail(-1); DON.niv.tout = null; } console.error('Organes internes illisibles', e); });
}
