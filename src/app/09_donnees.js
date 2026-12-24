// ===== Données binaires : modèles 3D et décor (2026-12-09) =====
// Une seule couche d'accès aux octets, asynchrone, pour les deux livraisons construites depuis src/ par outils/construire.py :
//  - fichier autonome (atelier_autonome.html, s'ouvre en double-clic) : les octets sont embarqués en base64 dans des blocs inertes à la fin de
//    la page (<script type="application/octet-stream" id="don-…">, directive @octets de construire.py), décodés une fois la page lue ;
//  - site (dist/index.html, GitHub Pages ou python -m http.server) : fichiers à côté de la page (modeles/…, decor/…), en pleine
//    qualité, lus par fetch et gardés par le cache du navigateur. Les GLB sont « compacts » (outils/modeles/glbio.py, quatre à cinq fois plus
//    légers, déjà comprimés : la compression du serveur n'y gagne plus rien) ; un worker les déplie, eux et les images (09_decodage.js).
// Sommaire window.DONNEES (écrit par construire.py) :
//   { livraison: 'autonome' | 'site',
//     fichiers: { nom: { niveau, genre: 'glb' | 'image' | 'decor' | 'nettes', octets, url? (site), b64? (autonome),
//                        groupes?: ['modèle/groupe', …] } },
//     decor: { fichier: nom, entete: { … }, base,           // en-tête du pack DCR1 du décor, lu dès la construction des ateliers
//              net?: { fichier: nom, images, vues, base } } }      // site : ses images nettes, lues en tâche de fond (decorNet, src/decor/decor.js)
// Niveaux : « atelier » (robots, organes de l'atelier) et « interieur » (pièces que seuls l'écorché et l'inspecteur montrent). Le fichier
// autonome n'a qu'un GLB, lu avant de construire la scène. Site, robot par robot (2026-12-18) :
//  - au départ, seuls les modèles que le robot affiché montre (DON_VISIBLES) sont lus, puis la scène est construite avec ce seul robot ;
//  - après la première image, en tâche de fond (donneesFond, donFondSuite), un fichier à la fois : les organes internes du robot affiché
//    (pour que son écorché s'ouvre sans attente), puis les modèles des autres robots, chacun construit dans un moment libre, puis le reste
//    du niveau « atelier » ; les cartes cuites (normales, occlusion) suivent leur modèle ;
//  - un robot choisi avant son tour passe devant (robotMontrer, robotPret) : il apparaît dès que ses fichiers sont lus ; la tâche de fond
//    lit alors ses organes internes à lui ;
//  - l'écorché et l'inspecteur ne lisent que les organes du robot ouvert (donneesInterieur), devant la tâche de fond, et lui seul est
//    reconstruit (rebuildBody) ; les organes des robots qu'on n'a jamais affichés ne sont jamais lus (le niveau « interieur » pèse 26 Mo).
// Signaux pour les outils (outils/captures/ouvrir.py) : window.atelierPret (le robot de départ est affiché), robotPret(id) (promesse :
// ce robot est construit et complet ; robotPret(id, 1) : son écorché aussi) et window.atelierCalme (plus rien n'est en cours de lecture ni
// de construction, et ce qui a été construit est dessiné).
// À savoir : tant qu'un robot n'est pas construit, son R.kit et ses R.parts sont vides (robotAttente, 09_scene.js). Le robot affiché
// l'est toujours ; un outil ou un test qui lit ceux d'un autre robot attend d'abord robotPret(id) ou atelierCalme.
const DONNEES = window.DONNEES || { livraison: 'autonome', fichiers: {}, decor: null };
const DON = { niv: {}, pret: {}, tampons: [], images: new Map(), recu: {}, suivi: null, att: null, F: {}, file: [], pompe: false, cours: null, vites: 0, travaux: 0, batis: 0, urls: null, de: null, rates: new Set(), tout: false, fond: false, panne: null, essais: 0, silence: 20, signes: 0, tu: null };
// Classe de la machine connue (qualityRenderer, tout au début du démarrage) : elle décide de la finesse des modèles (decGlb) ; sans WebGL, on n'attend pas plus de deux secondes
DON.classe = new Promise(ok => { DON.classer = ok; setTimeout(ok, 2000); });
// La page arrive par morceaux, et l'atelier démarre dès le premier script. SUITE.lue : l'inspecteur (second script, dont la construction des robots se
// sert aussi) est là ; pageLue : toute la page est lue. Les labos de physique, eux, sont un bloc inerte (<script type="text/plain" id="labos">), pour que
// leur code ne soit pas analysé avant la première image : labosLire l'exécute juste après (chauffeVue), ou à l'ouverture de l'inspecteur si elle vient
// avant. Les lignes vides mises devant gardent les numéros de ligne de la page dans les messages d'erreur. Rend faux si la page n'est pas encore lue.
const SUITE = {}; SUITE.lue = new Promise(ok => { SUITE.ok = ok; });
const pageLue = () => document.readyState === 'loading' ? new Promise(ok => document.addEventListener('DOMContentLoaded', () => ok(), { once: true })) : Promise.resolve();
function labosLire() {
  if (document.readyState === 'loading') return false;
  const el = document.getElementById('labos'); if (!el) return true;
  const s = document.createElement('script'); s.textContent = '\n'.repeat(el.dataset.ligne - 1) + el.textContent;
  el.remove(); document.head.appendChild(s); s.remove(); return true;
}
// Lue avant qu'ils soient là (recherche ouverte sous l'écran de chargement), la table des labos les fait exécuter ; leur « const PHYS_LABS » prend ensuite la place
Object.defineProperty(window, 'PHYS_LABS', { configurable: true, get() { delete window.PHYS_LABS; return labosLire() ? PHYS_LABS : {}; } });
const donUrl = nom => new URL(DONNEES.fichiers[nom].url, location.href).href;
// Octets d'un fichier du sommaire (ArrayBuffer). Autonome : la chaîne base64 est libérée une fois décodée (elle n'est lue qu'une fois).
function donnee(nom, signal) {
  const f = DONNEES.fichiers[nom];
  if (!f) return Promise.reject(new Error('donnée absente du sommaire : ' + nom));
  const B = window.DONNEES_B64 || {};
  if (f.b64 !== undefined) {
    // Bloc inerte <script type="application/octet-stream" id="don-…"> à la fin de la page (construire.py, directive @octets) : le navigateur ne
    // l'analyse pas, et le script démarre avant qu'il soit lu. On attend donc la fin de la page. Décodage direct (Uint8Array.fromBase64 : quelques
    // millisecondes pour 28 Mo) ou, sur un navigateur plus ancien, par une URL data:. Le bloc est retiré une fois lu.
    return pageLue().then(() => {
      const el = document.getElementById('don-' + f.b64), s = el ? el.textContent : B[f.b64];
      if (s === undefined) throw new Error('données embarquées absentes : ' + nom);
      if (el) el.remove(); else delete B[f.b64];
      return typeof Uint8Array.fromBase64 === 'function' ? Uint8Array.fromBase64(s).buffer : fetch('data:application/octet-stream;base64,' + s).then(r => r.arrayBuffer());
    }).then(b => { DON.recu[nom] = b.byteLength; donSuivi(); return b; });
  }
  return donLire(donUrl(nom), n => { DON.recu[nom] = n; donSuivi(); }, signal);
}
// Une lecture ; connexion refusée ou coupée : deux nouveaux essais, après 0,4 puis 1,2 s (sans eux, une seule demande perdue privait le robot de
// ses organes et l'inspecteur ne s'ouvrait pas) ; serveur qui se tait (donGarde) : un seul. Une réponse du serveur (404…) ou une lecture interrompue par la page n'est pas retentée.
async function donLire(url, prog, signal) {
  for (let essai = 0; ; essai++) {
    try { return await donLireUne(url, prog, signal); }
    catch (e) { if (essai > (e.muet ? 0 : 1) || e.http || (signal && signal.aborted)) throw e; }
    await new Promise(f => setTimeout(f, essai ? 1200 : 400));
  }
}
// Serveur qui se tait : la connexion reste ouverte et plus rien n'arrive (Wi-Fi saturé) ; fetch attendrait sans fin. Une lecture est abandonnée après DON.silence secondes sans un octet
// d'aucun fichier (DON.signes : une demande peut attendre son tour derrière les autres). Il n'y a pas de durée totale : une connexion lente n'est jamais coupée tant qu'elle avance. Les secondes
// sont des battements comptés, pas l'heure : une page endormie, ou figée par un calcul, n'abandonne rien à son réveil. Rend de quoi arrêter la garde.
function donGarde(taire) {
  let vu = DON.signes, n = 0; const h = setInterval(() => { if (DON.signes !== vu) { vu = DON.signes; n = 0; } else if (++n >= DON.silence) { clearInterval(h); taire(); } }, 1000);
  return () => clearInterval(h);
}
// fetch avec avancement (octets reçus, après décompression du transport : comparables aux octets du sommaire) ; signal : pour l'interrompre
async function donLireUne(url, prog, signal) {
  const ctl = new AbortController(), suivre = () => ctl.abort(); let muet = false; if (signal) { if (signal.aborted) suivre(); signal.addEventListener('abort', suivre); }
  const fin = donGarde(() => { muet = true; ctl.abort(); });
  try {
    const r = await fetch(url, { signal: ctl.signal }); DON.signes++;
    if (!r.ok) throw Object.assign(new Error(`${url} : HTTP ${r.status}`), { http: r.status });
    if (!r.body || !r.body.getReader) { fin(); const b = await r.arrayBuffer(); prog(b.byteLength); return b; }
    const rd = r.body.getReader(), L = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); DON.signes++; if (done) break; L.push(value); n += value.length; prog(n); }
    const u8 = new Uint8Array(n); let o = 0; L.forEach(m => { u8.set(m, o); o += m.length; });
    return u8.buffer;
  } catch (e) { throw muet ? Object.assign(new Error(`${url} : plus rien reçu depuis ${DON.silence} s`), { muet: true }) : e; }
  finally { fin(); if (signal) signal.removeEventListener('abort', suivre); }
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
    if (f.genre === 'image') DON.images.set(f.url ? donUrl(k) : k, b); else if (f.genre === 'nettes') DON.images.set(k, b);
    if (c && DON.cours === c) DON.cours = null;                        // arrivé : plus rien à interrompre pendant qu'il est déplié
    return f.genre === 'glb' ? DON.classe.then(() => decoder('decGlb', b, !!T.machine && T.machine.classe === 'forte')).then(d => { DON.tampons.push({ d, f, nom: k }); }) : null;
  }).then(() => { E.etat = 2; DON.att = null; E.ok(); }, e => {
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
  if (!DON.urls) { DON.urls = new Map(); Object.keys(DONNEES.fichiers).forEach(k => { if (DONNEES.fichiers[k].url) DON.urls.set(donUrl(k).split('?')[0], k); }); }      // le GLB nomme sa carte sans l'empreinte (« ?v= », construire.py)
  const k = DON.urls.get(url);
  if (!k) return donLire(url, () => {});
  return donFichier(k, 'devant').then(() => { const u = donUrl(k), b = DON.images.get(u); DON.images.delete(u); return b || donLire(u, () => {}); });      // déjà prise (carte redemandée en pleine taille, glbTexPleines) : relue dans le cache du navigateur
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
// Robot affiché au départ : celui de l'adresse (#r6, #r6/lecons/axes : adrComprend, 13_adresse.js), sinon le dernier affiché, sinon le 2R (demarrer et le préchauffage de départ s'en servent)
function robotDepart() {
  let id = 'r2'; const h = adrComprend(location.hash).r;
  if (h) id = h; else { try { const s = localStorage.getItem('atelier2-tab'); if (byId[s]) id = s; } catch (e) {} }
  return byId[id];
}
// Organes internes (écorché, inspecteur), robot par robot. Pas de table ici : un robot construit a dit tout ce qu'il demande (glbGroupe note
// chaque groupe : R.dem, 09_scene.js), et le sommaire dit quel fichier porte quel groupe.
//  - écorché : les fichiers des groupes demandés (donEcorche) ; ceux qui n'étaient pas lus quand le robot a été construit sont dans R.organes ;
//  - inspecteur : tous les fichiers des mêmes modèles (donInspecteur). Il reconstruit le robot pièce par pièce et demande en plus leurs groupes
//    de détail (« hd/detail » : billes, cage… rangés dans un fichier à part). Si sa construction demande malgré tout un fichier que cette règle
//    n'a pas prévu, il est lu, l'inspecteur est reconstruit et la console avertit (donOublis) : outils/verifier.py échoue.
// Rien de tout cela dans le fichier autonome : son seul GLB contient tout, aucun robot n'y est jamais incomplet.
function donDe(cle) {
  if (!DON.de) { DON.de = new Map(); Object.entries(DONNEES.fichiers).forEach(([k, f]) => { if (f.genre === 'glb' && f.groupes) f.groupes.forEach(g => DON.de.set(g, k)); }); }
  return DON.de.get(cle);
}
const donEcorche = R => [...new Set(R.dem.map(donDe).filter(Boolean))];
function donInspecteur(R) {
  const N = new Set(R.dem.map(g => g.split('/')[0]));
  return Object.keys(DONNEES.fichiers).filter(k => donGlb(k) && (DONNEES.fichiers[k].groupes || []).some(g => N.has(g.split('/')[0])));
}
// Plus rien à lire ni à reconstruire pour l'écorché de ce robot (niv 1) ou pour son inspecteur (niv 2). Un robot pas encore construit n'a
// rien demandé : il n'est complet que là où il n'y a rien à lire à la demande (fichier autonome).
const robotComplet = (R, niv = 1) => R.construit ? !R.incomplet && (niv < 2 || donInspecteur(R).every(donLu)) : !Object.values(DONNEES.fichiers).some(f => f.groupes);
// Promesse : le robot est construit et montre tout ce qu'il doit montrer hors de l'écorché ; organes = 1 : son écorché est complet aussi ;
// 2 : et tout ce que son inspecteur demande est lu. Ses fichiers passent devant la tâche de fond (donFichier, « vite »). Si la construction
// demande un fichier que DON_VISIBLES n'annonce pas, il est lu et le robot reconstruit. C'est ce qu'attendent les outils après selectRobot
// (outils/captures/ouvrir.py). Les GLB arrivés sont décodés un par un, la main rendue entre deux (donDecoder) : la construction qui suit n'a
// plus qu'à assembler.
async function robotPret(id, organes = 0) {
  const R = byId[id], attend = () => R.manque.concat(organes ? R.organes : []), plus = () => organes > 1 && R.construit ? donInspecteur(R) : [];
  for (;;) {
    const noms = [...new Set(donRobot(id).concat(attend(), plus()))].filter(k => !donLu(k)), c = DON.cours && DON.cours.k;
    if (noms.includes(c)) donFichier(c);              // le fichier que la tâche de fond est en train de lire est gardé avant toute autre demande (sinon elle l'interromprait)
    if (noms.length) await Promise.all(noms.map(k => donFichier(k)));
    if (!T.ok) return R;
    await donDecoder();
    if (!R.construit || attend().length) await robotAvance(R);
    if (!R.construit) { robotConstruire(R); DON.batis++; } else if (attend().length) { rebuildBody(R); DON.batis++; }
    if (!attend().length && plus().every(donLu)) return R;
    if (R.manque.length) console.warn(`DON_VISIBLES.${id} (09_donnees.js) est périmée : le robot montre aussi ${R.manque.join(', ')}`);
  }
}
// Le robot qu'on va afficher : construit tout de suite s'il ne l'est pas (selectRobot en a besoin dans l'instant). Site, fichiers pas encore
// lus : il est construit sans ses modèles et reste voilé (assembleBody), la pastille de chargement s'affiche, il apparaît à leur arrivée.
// La tâche de fond, si elle avait fini, repart pour lui : ses organes internes sont lus d'avance (donneesFond).
function robotMontrer(R) {
  if (!T.ok) return;
  donPanneOter();
  robotConstruire(R);
  donneesFond();
  const noms = [...new Set(donRobot(R.id).concat(R.manque))].filter(k => !donLu(k)); if (!noms.length) return;
  const s = donMontrer('Chargement du robot ' + R.name, false, noms), tu = DON.tu; DON.tu = null;
  donTravail(1);
  (tu ? Promise.reject(tu) : robotPret(R.id)).then(donChauffe, e => { console.error('Modèles du robot illisibles', e); if (cur === R) donPanne('Le modèle 3D de ce robot n’a pas pu être chargé.', () => { if (cur === R) robotMontrer(R); }); })      // le robot reste voilé : quelques vis et câbles sans carters passeraient pour un défaut du modèle
    .finally(() => { donCacher(s); donPasses().then(() => donTravail(-1)); });
}
const donLibre = () => new Promise(r => { if (window.requestIdleCallback) requestIdleCallback(() => r(), { timeout: 1500 }); else setTimeout(r, 80); });
// Promesse tenue quand la boucle d'images (frame, 14_demarrage.js) est passée n fois, ou au bout d'une seconde (onglet caché : aucune image).
// Ce qui vient d'être construit a alors été vu par syncScene, puis dessiné, ou retenu par chauffeRobot qui tient à son tour atelierCalme à
// faux : entre la fin d'une lecture et l'image qui la montre, atelierCalme ne passe jamais à vrai (captures, tests, mesures).
function donPasses(n = 2) {
  return new Promise(f => { const t0 = performance.now(); let v = T.fcap; const voir = () => { if (T.fcap !== v) { v = T.fcap; n--; } if (n <= 0 || performance.now() - t0 > 1000) f(); else setTimeout(voir, 8); }; voir(); });
}
// Décode les GLB arrivés (glbInit, 09_scene.js) un par un, la main rendue entre deux ; doux : chacun dans un moment libre
async function donDecoder(doux) { while (DON.tampons.length) { if (doux) await donLibre(); glbInit(1); await souffle(8); } }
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
// Ce que la tâche de fond a de mieux à faire maintenant : { k } un fichier à lire, { R } un robot à construire ou à reconstruire (ses fichiers
// sont lus), ou rien. Dans l'ordre :
//  1. le robot affiché : ses organes internes (R.organes, les deux niveaux), pour que son écorché s'ouvre sans attente ;
//  2. les autres robots dans l'ordre des leçons à partir de lui : leurs modèles, puis les organes du niveau « atelier » que leur écorché
//     montre (R.caches, connus une fois le robot construit) ;
//  3. ce qui reste du niveau « atelier » ;
//  4. les fichiers de détail que seul l'inspecteur du robot affiché demande ;
//  5. les images nettes du décor (decorNet) : leur fichier, puis { net } : les poser, une à la fois.
// Relu après chaque fichier : si le robot affiché change, c'est le nouveau qui est servi, et les organes des autres ne sont pas lus pour rien
// (le niveau « interieur » pèse 26 Mo : on ne lit que celui des robots qu'on regarde). Un fichier illisible (DON.rates) est laissé, et le
// robot qui l'attend avec : ils seront redemandés si on choisit ce robot ou si on ouvre son écorché.
function donFondSuite() {
  const i = ROBOTS.indexOf(cur), reste = k => !donLu(k) && !DON.rates.has(k);
  for (const R of ROBOTS.slice(i).concat(ROBOTS.slice(0, i))) {
    if (DON.rates.has(R)) continue;
    const plus = R === cur ? R.organes : R.caches, L = donRobot(R.id).concat(R.manque, plus), k = L.find(reste);
    if (k) return { k };
    if (L.every(donLu) && (!R.construit || R.manque.length || plus.length)) return { R };
  }
  const n = decorNet(), k = donNoms('atelier').find(k => donGlb(k) && reste(k)) || donInspecteur(cur).find(reste) || (n && reste(n) ? n : null);
  return k ? { k } : n && donLu(n) ? { net: true } : null;
}
// Tâche de fond, lancée par init3D, puis relancée à chaque robot choisi (robotMontrer) : après la première image et le décor réel, elle fait
// ce que dit donFondSuite, un fichier à la fois (les lectures pressées passent devant : donFichier), chaque robot construit ou reconstruit
// dans un moment libre, ses GLB décodés un par un avant. Rien n'est fait pour les tests (DON.tout : tout est déjà là).
async function donneesFond() {
  if (DON.fond || DON.tout || !T.ok) return;
  DON.fond = true; donTravail(1);
  try {
    while (!CHAUFFE.vue) await new Promise(r => setTimeout(r, 50));      // la première image est dessinée (chauffeVue, 09_chauffe.js) : jusque-là, ni débit ni temps de calcul pour autre chose
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    while (!donDecorPret()) await new Promise(r => setTimeout(r, 100));      // l'usine autour du robot affiché d'abord : tout le débit pour elle, puis le fil d'exécution
    for (let S; (S = donFondSuite());) {
      try {
        if (S.k) { await donFichier(S.k, 'fond'); continue; }
        if (S.net) { await decorNette(); continue; }
        await donDecoder(true); await donLibre(); await robotAvance(S.R, 40); await donLibre();
        const R = S.R, S2 = donFondSuite(); if (!S2 || S2.R !== R) continue;      // entre-temps : robot choisi et servi (robotPret), ou un autre robot affiché
        if (!R.construit) robotConstruire(R); else rebuildBody(R);
        DON.batis++; donChauffe();
        if (R.manque.length && donRobot(R.id).every(donLu)) console.warn(`DON_VISIBLES.${R.id} (09_donnees.js) est périmée : le robot montre aussi ${R.manque.join(', ')}`);
      } catch (e) { console.error(S.k ? 'Fichier illisible : ' + S.k : S.net ? 'Image nette du décor illisible' : 'Robot impossible à construire', e); if (!S.net) DON.rates.add(S.k || S.R); }
    }
    await donDecoder(true);                                              // fichiers lus d'avance sans construction derrière : décodés au calme
    while (DON.pompe) await new Promise(r => setTimeout(r, 50));      // les dernières cartes cuites
    DON.pret.atelier = donNoms('atelier').every(k => !donGlb(k) || donLu(k));
  } finally { DON.fond = false; donTravail(-1); }
  if (DON.pret.atelier && !DON.tout && donFondSuite()) donneesFond();      // le robot affiché a changé pendant les dernières cartes
}
// Contrôle (outils/verifier.py, site), pour chaque robot construit : les modèles du niveau « atelier » dont il a demandé une pièce visible
// (vus), ce que dit DON_VISIBLES (dit) et leur accord ; les fichiers de son écorché et de son inspecteur, d'après ses demandes ; s'il est complet
function donControle() {
  const mod = {}; Object.keys(DONNEES.fichiers).forEach(k => { if (donGlb(k, 'atelier')) (DONNEES.fichiers[k].groupes || []).forEach(g => { mod[g] = g.split('/')[0]; }); });
  return ROBOTS.filter(R => R.construit).map(R => {
    const vus = [...new Set(R.vus.map(g => mod[g]).filter(Boolean))].sort(), dit = (DON_VISIBLES[R.id] || []).slice().sort();
    return { id: R.id, vus, dit, ok: vus.join() === dit.join(), ecorche: donEcorche(R), inspecteur: donInspecteur(R), incomplet: !!R.incomplet };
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
  document.getElementById('charge-t').textContent = texte; el.classList.toggle('depart', !!depart); document.body.classList.toggle('telecharge', !!depart); document.body.classList.toggle('pastille', !depart); el.hidden = false; donSuivi(true);
  return s;
}
function donCacher(s) { if (s && DON.suivi !== s) return; DON.suivi = null; const el = document.getElementById('charge'); if (el) { el.hidden = true; document.body.classList.remove('telecharge', 'pastille'); } }

// Fichier illisible malgré les nouveaux essais de donLire (réseau coupé, serveur muet) : un message et « Réessayer », au lieu d'un robot absent sans explication.
// Reprise d'elle-même au retour du réseau, et toutes les 20 s tant que le message est affiché (dix fois au plus : un fichier absent du serveur ne reviendra pas).
function donPanne(texte, refaire) {
  let el = document.getElementById('panne');
  if (!el) {
    el = document.createElement('div'); el.id = 'panne'; el.className = 'charge panne'; el.setAttribute('role', 'alert');
    el.innerHTML = '<span></span><button type="button">Réessayer</button>'; el.lastChild.addEventListener('click', donReessayer); document.body.appendChild(el);
  }
  if (!DON.panne) DON.panne = { L: [], tc: 0 };
  DON.panne.L.push(refaire); el.firstChild.innerHTML = `<b>${texte}</b> Vérifie ta connexion.`; el.hidden = false; document.body.classList.add('en-panne');
  clearTimeout(DON.panne.tc); if (DON.essais < 10) DON.panne.tc = setTimeout(() => { DON.essais++; donReessayer(); }, 20000);
}
function donPanneOter() { const p = DON.panne; if (!p) return null; clearTimeout(p.tc); DON.panne = null; document.getElementById('panne').hidden = true; document.body.classList.remove('en-panne'); return p; }
function donReessayer() { const p = donPanneOter(); DON.rates.clear(); if (p) p.L.forEach(f => f()); donneesFond(); }
window.addEventListener('online', () => { DON.essais = 0; donReessayer(); });
// Démarrage : ce qu'il faut au robot de départ. Tests intégrés et ?debug : ils parcourent les 5 robots (et, pour les tests, l'écorché et
// l'inspecteur), tout est donc lu d'abord, et init3D construit tout (DON.tout).
function donneesDemarrer() {
  const p = new URLSearchParams(location.search), tests = p.has('test'); DON.tout = tests || p.has('debug');
  const niv = ['atelier'].concat(tests ? ['interieur'] : []), noms = DON.tout ? niv.flatMap(donNoms) : donDepart(robotDepart().id);
  if (noms.some(k => DONNEES.fichiers[k].url)) donMontrer('Chargement des modèles 3D', true, noms);
  donTravail(1); decOuvrier();                              // le worker démarre pendant que les premiers octets arrivent
  return (DON.tout ? Promise.all(niv.map(donneesNiveau)) : Promise.all(noms.map(k => donFichier(k)))).catch(e => { if (e.muet) DON.tu = e; throw e; })      // le serveur vient de se taire : robotMontrer le dit tout de suite, sans attendre une fois de plus
    .finally(() => { donCacher(); donTravail(-1); });
}
// Organes internes d'un robot, à la demande : son écorché, ou son inspecteur (tous les fichiers de ses organes, détail compris). Ce qu'il lui
// manque est lu tout de suite, devant la tâche de fond (robotPret), sous la pastille de chargement qui en annonce le total ; puis lui seul
// est reconstruit. Les cartes cuites de ces modèles suivent (donImage) : les organes s'affichent d'abord. fait : rappelé quand tout est
// prêt (tout de suite si c'est déjà le cas ; si la lecture échoue : après « Réessayer » ou le retour du réseau, donPanne).
// Une seule lecture en cours par robot (R.lect) ; l'inspecteur ouvert pendant celle de l'écorché lance la sienne, plus large.
function donneesInterieur(R, fait, inspecteur) {
  const niv = inspecteur ? 2 : 1;
  if (robotComplet(R, niv)) { if (fait) fait(); return; }
  let L = R.lect;
  if (!L || L.niv < niv) {
    const noms = [...new Set(donRobot(R.id).concat(R.manque, R.organes, niv > 1 && R.construit ? donInspecteur(R) : []))].filter(k => !donLu(k));
    const s = noms.length ? donMontrer('Chargement des organes internes', false, noms) : null;
    donTravail(1);
    L = R.lect = { niv, p: robotPret(R.id, niv) };
    L.p.then(donChauffe, e => console.error('Organes internes illisibles', e))      // organes lus : leurs programmes d'ombrage partent en compilation parallèle (09_chauffe.js)
      .finally(() => { if (s) donCacher(s); if (R.lect === L) R.lect = null; donPasses().then(() => donTravail(-1)); });
  }
  L.p.then(fait || (() => {}), () => { if (inspecteur || cur === R) donPanne('Les pièces internes de ce robot n’ont pas pu être chargées.', () => { if (inspecteur || cur === R) donneesInterieur(R, fait, inspecteur); }); });
}
// Filet de l'inspecteur : sa construction a demandé des pièces à des fichiers pas encore lus, que donInspecteur n'avait pas prévus. Ils sont
// lus, puis « refaire » reconstruit l'inspecteur ; la console avertit, et outils/verifier.py échoue.
function donOublis(R, noms, refaire) {
  console.warn(`donInspecteur (09_donnees.js) n'a pas prévu ${noms.join(', ')} pour l'inspecteur du robot ${R.name}`);
  const s = donMontrer('Chargement des organes internes', false, noms);
  donTravail(1);
  Promise.all(noms.map(k => donFichier(k))).then(refaire, e => { console.error('Organes internes illisibles', e); donPanne('Les pièces internes de ce robot n’ont pas pu être chargées.', () => donOublis(R, noms, refaire)); }).finally(() => { donCacher(s); donPasses().then(() => donTravail(-1)); });
}
