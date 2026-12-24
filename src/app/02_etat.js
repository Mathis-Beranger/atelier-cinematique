// =====================================================================
// 2. État de l'atelier
// =====================================================================
const $ = id => document.getElementById(id);
const _tokC = Object.create(null);
const tok = n => _tokC[n] ?? (_tokC[n] = getComputedStyle(document.documentElement).getPropertyValue(n).trim());
function tokClear() { for (const k in _tokC) delete _tokC[k]; }
// ---------- Ce que le navigateur garde (localStorage, clés « atelier2-… ») ----------
// memoriser(clé, texte) : un réglage, le dernier choix gagne. Rend faux si rien n'est écrit (stockage refusé ou plein) : l'atelier marche quand même, et l'élève en est prévenu une fois (memAvis).
// memLire(clé, net) : un objet enregistré, ou null. net rend ce qu'il a d'utilisable ; abîmé, il est remplacé aussitôt par ce qu'il a de bon : il ne gêne ni ce démarrage, ni les suivants.
// memTravail(clé, K) : le travail de l'élève (programmes, postes réussis, leçons, réponses, repère), que plusieurs onglets peuvent écrire. memSave(clé) relit ce qui est enregistré et n'y
// remplace que ce que cet onglet a changé (memFusion) ; l'événement « storage » lui apporte ce qu'un autre onglet vient d'écrire (memVient).
//   K : n, profondeur où l'on compare (1 : par robot ; 2 : par robot, puis par poste ou par leçon) ; net, comme pour memLire ; lit(), ce que cet onglet a ; pose(v), le lui donner ;
//   lire() et ecrire(v), si ce qui est enregistré n'est pas cet objet tel quel ; base, ce que cet onglet avait à sa dernière lecture ou écriture.
// Nouvel élève (13_compte_rendu.js) : chaque élève a un numéro (ELEVE.n). Un onglet resté au numéro d'avant oublie son travail au lieu de l'enregistrer (memAutre) : il ne ramène jamais celui du précédent.
const MEM = { K: {}, avis: '', tc: 0 };
const memCopie = v => JSON.parse(JSON.stringify(v)), memPareil = (a, b) => JSON.stringify(a) === JSON.stringify(b), memObjet = v => !!v && typeof v === 'object' && !Array.isArray(v);
const memGarde = (o, f) => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, f(x, k)]).filter(e => e[1] !== undefined));      // f rend undefined : l'entrée est laissée
function memoriser(cle, v) { try { localStorage.setItem(cle, v); return true; } catch (e) { memAvis(e); return false; } }
function memLire(cle, net = v => v) {
  let s = null, v = null; try { s = localStorage.getItem(cle); } catch (e) {} if (s === null) return null;
  try { v = JSON.parse(s); } catch (e) {}
  const bon = memObjet(v) ? net(v) : {}; if (!memPareil(v, bon)) memoriser(cle, JSON.stringify(bon)); return bon;
}
// Fusion à trois : base, ce que cet onglet avait lu ; mien, ce qu'il a ; autre, ce qui est enregistré. Une liste de noms (leçons, postes réussis) se fusionne nom par nom.
function memFusion(base, mien, autre, n) {
  if (n > 0) { const [b, m, a] = [base, mien, autre].map(v => memObjet(v) ? v : {}); return memGarde({ ...a, ...m }, (x, k) => memFusion(b[k], m[k], a[k], n - 1)); }
  if (Array.isArray(mien) || Array.isArray(base)) { const [b, m, a] = [base, mien, autre].map(v => Array.isArray(v) ? v : []); return [...new Set([...a.filter(x => m.includes(x) || !b.includes(x)), ...m.filter(x => !b.includes(x))])]; }
  return memPareil(base, mien) ? autre : mien;
}
function memTravail(cle, K) { K.lire = K.lire || (() => memLire(cle, K.net)); K.ecrire = K.ecrire || (v => memoriser(cle, JSON.stringify(v))); MEM.K[cle] = K; const v = K.lire() || {}; K.base = memCopie(v); return v; }
const memCale = K => { K.base = memCopie(K.lit()); };
function memSave(cle) {
  if (memAutre()) return; const K = MEM.K[cle], mien = memCopie(K.lit()), autre = K.lire(), v = autre ? memFusion(K.base, mien, autre, K.n) : mien;      // plus rien d'enregistré (effacé à la main) : tout ce que cet onglet a
  if (!K.ecrire(v)) return;                                    // pas écrit : la prochaine fois, tout ce qui manque partira avec
  if (K.pose && !memPareil(v, mien)) K.pose(v); memCale(K);
}
function memVient(cle) {
  if (memAutre()) return; clearTimeout(MEM.tc); if (playing) { MEM.tc = setTimeout(memVientTout, 400); return; }      // jamais sous un programme en marche
  const K = MEM.K[cle], autre = K.lire(); if (!autre) return;
  if (memPareil(K.base, K.lit())) { K.pose(autre); memCale(K); } else memSave(cle);
  if (window.atelierPret && !qsa('.lc-champs input').some(x => x.value)) refresh();      // un calcul en cours de saisie n'est pas redessiné : il garderait sa place, pas ses chiffres
}
function memVientTout() { Object.keys(MEM.K).forEach(memVient); }
window.addEventListener('storage', e => { if (e.newValue !== null && MEM.K[e.key]) memVient(e.key); });      // un nouvel élève (memAutre) : tout de suite, même sous un programme en marche
// L'élève enregistré n'est plus celui de cet onglet : tout est oublié ici, rien n'est écrit. Relu à chaque enregistrement : un onglet mis en veille par le navigateur n'a pas reçu l'événement.
function memAutre() { const v = memLire('atelier2-eleve', MEM_ELEVE.net); if (!v || !v.n || v.n === ELEVE.n) return false; MEM_ELEVE.pose(v); memCale(MEM_ELEVE); eleveOublie(true); return true; }
// Photo de ce qui est gardé et du travail en mémoire ; rend la fonction qui le remet (tests intégrés : ils ne laissent rien dans la progression de l'élève)
function memPhoto() {
  const cles = () => Object.keys(localStorage).filter(k => k.startsWith('atelier2-')), W = Object.values(MEM.K).map(K => [K, memCopie(K.lit())]); let S = null; try { S = Object.fromEntries(cles().map(k => [k, localStorage.getItem(k)])); } catch (e) {}
  return () => {
    W.forEach(([K, v]) => { if (!memPareil(v, K.lit())) K.pose(v); });
    if (S) try { cles().forEach(k => { if (!(k in S)) localStorage.removeItem(k); }); Object.entries(S).forEach(([k, v]) => localStorage.setItem(k, v)); } catch (e) {}
    W.forEach(([K]) => memCale(K));
  };
}
// Phrase posée en haut de la scène, avec ses boutons [[nom, geste], …] : la place et le style du message de panne (donPanne, 16_chargement.css)
function memPhrase(id, texte, boutons) {
  const el = document.createElement('div'); el.id = id; el.className = 'charge panne'; el.setAttribute('role', 'status'); document.body.appendChild(el); document.body.classList.add('avis');
  el.innerHTML = `<span>${texte}</span>`; boutons.forEach(([nom, f]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = nom; b.addEventListener('click', () => { el.remove(); document.body.classList.remove('avis'); f(); }); el.appendChild(b); });
}
// Rien ne peut être gardé : l'élève le sait dès que l'atelier est affiché, une seule fois par visite
function memAvis(e) {
  if (MEM.avis) return; let n = 0; try { n = localStorage.length; } catch (x) {}
  MEM.avis = n && e && /quota/i.test(e.name) ? '<b>La mémoire du navigateur est pleine.</b> Ce que tu fais maintenant ne sera pas gardé.' : '<b>Ton navigateur ne garde rien ici.</b> Tes programmes et tes leçons seront perdus à la fermeture de la page.';
  (function montrer() { if (!MEM.avis) return; if (window.atelierPret && !$('voile')) memPhrase('memoire', MEM.avis, [['Compris', () => {}]]); else setTimeout(montrer, 300); })();
}
// Démarrage impossible (14_demarrage.js) : ce qui est gardé peut en être la cause. Rien n'est effacé sans un clic
function memSecours() {
  if ($('secours')) return; const effacer = () => { try { Object.keys(localStorage).filter(k => k.startsWith('atelier2-')).forEach(k => localStorage.removeItem(k)); } catch (e) {} location.reload(); };
  memPhrase('secours', '<b>L’atelier n’a pas pu démarrer.</b> Recharge la page. Si ça ne suffit pas, efface ce qui est gardé : réglages, programmes et leçons.', [['Recharger', () => location.reload()], ['Tout effacer', effacer]]);
}
// Le travail de l'élève, clé par clé. Les tables (WK_DONE, WK_COMMENT, PRG_MEM, MSF, MSR, MSN, R.uframe) sont dans les fichiers qui s'en servent ; rien n'est lu ici avant elles.
const MEM_POSTES = { n: 1, net: v => memGarde(v, l => Array.isArray(l) ? l.filter(x => typeof x === 'string') : undefined), lit: () => WK_DONE, pose: v => { Object.keys(WK_DONE).forEach(k => delete WK_DONE[k]); Object.assign(WK_DONE, memCopie(v)); } };
// Comment chaque poste a été réussi (WK_COMMENT, 08_pupitre.js), à part : la liste des postes réussis garde sa forme. Un poste réussi avant ce relevé n'y est pas : il reste « Réussi »
const MEM_COMMENT = {
  n: 2, lit: () => WK_COMMENT, pose: v => { Object.keys(WK_COMMENT).forEach(k => delete WK_COMMENT[k]); Object.assign(WK_COMMENT, memCopie(v)); },
  net: v => memGarde(v, o => memObjet(o) ? memGarde(o, x => {
    if (!memObjet(x) || x.e !== 0 && x.e !== 1) return undefined; const l = Array.isArray(x.l) ? x.l.filter(L => memObjet(L) && (/^[GO]$/.test(L.k) || /^[JL]$/.test(L.k) && /^P\d{1,4}$/.test(L.nom) && Array.isArray(L.x) && L.x.every(Number.isFinite))) : null;
    return { e: x.e, ...(x.m ? { m: 1 } : {}), ...(x.T > 0 && Number.isFinite(x.T) ? { T: x.T } : {}), ...(l && l.length && l.length === x.l.length ? { l } : {}) };      // une ligne illisible : plutôt pas de programme qu'un programme à trous
  }) : undefined),
};
// L'élève : n, son numéro (vide tant que personne n'a choisi « Nouvel élève ») ; nom, ce qu'il a écrit en tête de son compte rendu
const ELEVE = { n: '', nom: '' };
const MEM_ELEVE = { n: 1, net: v => memGarde(v, (x, k) => (k === 'n' || k === 'nom') && typeof x === 'string' ? x.slice(0, 60) : undefined), lit: () => ({ ...ELEVE }), pose: v => { ELEVE.n = v.n || ''; ELEVE.nom = v.nom || ''; } };
MEM_ELEVE.pose(memTravail('atelier2-eleve', MEM_ELEVE)); memCale(MEM_ELEVE);
const MEM_PROGS = {
  n: 2, net: v => memGarde(v, P => memObjet(P) ? memGarde(P, M => memObjet(M) && Array.isArray(M.l) ? M : undefined) : undefined), lit: () => PRG_MEM,
  // Programmes changés ailleurs : relus à leur prochain affichage (prgLire) ; « Annuler » revient à ce que cet onglet montrait
  pose: v => ROBOTS.forEach(R => {
    const a = PRG_MEM[R.id] || {}, b = memCopie(v[R.id] || {}); if (memPareil(a, b)) return; PRG_MEM[R.id] = b;
    Object.keys({ ...a, ...b }).forEach(k => {
      if (memPareil(a[k], b[k]) || !R.progs[k]) return;
      const H = R.prgHist[k] = R.prgHist[k] || []; H.push({ l: R.progs[k], n: R.ptN[k] || 0 }); if (H.length > 20) H.shift(); delete R.progs[k]; R.prgVer++;
      if (k === pkey(R)) { R.prgBad = -1; R.prgMsg = { text: 'Programme mis à jour : tu l’as modifié dans un autre onglet.' }; R.traces = R.traces.filter(t => t.kind !== 'P'); rebuildTraces(R); }
    });
  }),
};
const MEM_REPONSES = { n: 2, net: v => memGarde(v, o => memObjet(o) ? memGarde(o, x => x === 0 || x === 1 || x === 2 ? x : undefined) : undefined), lit: () => MSR, pose: v => msRepLire(v) };
// Calculs à la main (MSN, 07_lecons.js) : le dernier de chaque leçon, avec ses valeurs, ce que l'élève a écrit, ses essais et l'aide demandée
const MEM_CALCULS = {
  n: 2, net: v => memGarde(v, o => memObjet(o) ? memGarde(o, x => memObjet(x) && Array.isArray(x.r) && x.r.every(s => typeof s === 'string') && x.n > 0 ? x : undefined) : undefined), lit: () => MSN,
  pose: v => ROBOTS.forEach(R => { MSN[R.id] = memCopie(v[R.id] || {}); }),
};
// Leçons : o, le nom de la leçon ouverte par robot (chaque onglet garde la sienne : pose n'y touche pas) ; f, les noms des leçons réussies. Enregistrées par numéros, avec l'ordre où ils valent
// (msRelire, 07_lecons.js) : la fusion se fait par les noms, deux onglets ouverts avant et après une mise à jour du site n'ont pas les mêmes numéros. L'ordre est écrit en premier, les leçons
// réussies en dernier : c'est leur événement que l'autre onglet attend. Une leçon que cette page ne connaît pas garde sa place, au bout.
const MEM_LECONS = {
  n: 2,
  lire() {
    const [ms, fait, ordre] = ['atelier2-ms', 'atelier2-ms-fait', 'atelier2-ms-ordre'].map(k => memLire(k)), o = {}, f = {}; if (!ms && !fait) return null;
    ROBOTS.forEach(R => { const id = R.id, av = (ordre && typeof ordre[id] === 'string' ? ordre[id] : MS_ORDRE[id]).split(' '), i = clamp(ms ? ms[id] | 0 : 0, 0, av.length), F = fait && fait[id]; o[id] = av[i] || ''; f[id] = Array.isArray(F) ? av.filter((x, k) => F.includes(k)) : av.slice(0, i); });
    return { o, f };
  },
  ecrire({ o, f }) {
    const ordre = {}, ms = {}, fait = {};
    ROBOTS.forEach(({ id }) => { const L = [...new Set([...MISSIONS[id].map(m => m.id), ...f[id], o[id]])].filter(Boolean), i = L.indexOf(o[id]); ordre[id] = L.join(' '); ms[id] = i < 0 ? L.length : i; fait[id] = f[id].map(x => L.indexOf(x)).sort((a, b) => a - b); });
    return memoriser('atelier2-ms-ordre', JSON.stringify(ordre)) && memoriser('atelier2-ms', JSON.stringify(ms)) && memoriser('atelier2-ms-fait', JSON.stringify(fait));
  },
  lit: () => { const nom = R => k => (MISSIONS[R.id][k] || {}).id || ''; return { o: Object.fromEntries(ROBOTS.map(R => [R.id, nom(R)(MS[R.id].i + (MS[R.id].done ? 1 : 0))])), f: Object.fromEntries(ROBOTS.map(R => [R.id, [...MSF[R.id]].sort((a, b) => a - b).map(nom(R)).filter(Boolean)])) }; },
  pose: v => ROBOTS.forEach(R => { MSF[R.id] = new Set(v.f[R.id].map(x => MISSIONS[R.id].findIndex(m => m.id === x)).filter(k => k >= 0)); }),
};
// « Le mien » : pendant une leçon à plaque, celui de l'élève attend dans PD.lecon (lecRepere, 13_lecons_scene.js)
const MEM_REPERES = {
  n: 1, net: v => memGarde(v, u => { const t = a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite); return u && t(u.o) && Array.isArray(u.ax) && u.ax.length === 3 && u.ax.every(t) ? u : undefined; }),
  lit: () => Object.fromEntries(ROBOTS.map(R => [R.id, PD.lecon && PD.lecon.R === R ? PD.lecon.uf : R.uframe]).filter(e => e[1])),
  pose: v => ROBOTS.forEach(R => { const u = v[R.id] ? memCopie(v[R.id]) : null; if (PD.lecon && PD.lecon.R === R) PD.lecon.uf = u; else R.uframe = u; }),
};
const ROBOTS = [R2, R3, SCARA, R6, DELTA], byId = Object.fromEntries(ROBOTS.map(R => [R.id, R]));
// Contrôle des contacts du Delta (poseErr, 01_cinematique.js) : bien plus long que le MGD, et un programme redemande souvent les mêmes postures (plan, lois, trace).
// Le message ne dépend que des quatre cotes et des trois angles : il est gardé par posture exacte. Le calcul lui-même ne change pas.
{
  const exact = DELTA.poseErr, vues = new Map();
  DELTA.poseErr = function (q, F) {
    const k = [this.Rb, this.Rp, this.La, this.Lb, ...q].join(); let e = vues.get(k);
    if (e === undefined) { e = exact.call(this, q, F); if (vues.size > 20000) vues.clear(); vues.set(k, e); }
    return e;
  };
}
ROBOTS.forEach(R => Object.assign(R, DYN[R.id])); DELTA.cycle = true; R2.jog = true;          // vitesses et accélérations maximales des axes (profils de vitesse) ; cycle 25-305-25 du Delta
ROBOTS.forEach(R => Object.assign(R, { q: R.q0.slice(), mode: 'joint', cfg: R.detectCfg(R.q0), target: (R.fk(R.q0).op || []).slice(), err: null, A: null, B: null, traces: [], msg: null, ghostQ: null, rec: [] }));
// Loi de vitesse réglable (section « Loi de vitesse » du pupitre). MoveJ : % du maximum de chaque moteur (100 % d'origine).
// MoveL : vitesse (mm/s) et accélération (mm/s²) de l'outil, [min, max, pas, valeur d'origine] : des ordres de grandeur d'usage courant pour ces robots.
const LAWB = {
  r2: { v: [10, 1000, 10, 250], a: [50, 10000, 50, 1000] }, r3: { v: [10, 1000, 10, 250], a: [50, 10000, 50, 1000] },
  scara: { v: [50, 4000, 50, 1000], a: [250, 40000, 250, 5000] }, r6: { v: [20, 2000, 20, 500], a: [100, 20000, 100, 2500] },
  delta: { v: [100, 8000, 100, 2000], a: [1000, 100000, 1000, 20000] },
};
const lawBound = (R, k) => k === 'vJ' || k === 'aJ' ? [5, 100, 5, 100] : LAWB[R.id][k === 'vL' ? 'v' : 'a'];
// Un seul réglage pour les cinq robots, gardé au rechargement (localStorage). Une valeur jamais touchée reste celle d'origine de chaque robot ;
// une valeur réglée vaut pour tous, ramenée dans les bornes de chacun (500 mm/s réglés sur le Delta donnent 500 mm/s au 6 axes, 1 000 au 2R au plus).
const LAWS = memLire('atelier2-law') || {};
function applyLaw() { ROBOTS.forEach(R => { R.law = R.law || {}; ['vJ', 'aJ', 'vL', 'aL'].forEach(k => { const [lo, hi, , d] = lawBound(R, k), v = LAWS[k]; R.law[k] = Number.isFinite(v) ? clamp(Math.round(v), lo, hi) : d; }); }); }
function lawSave() { applyLaw(); memoriser('atelier2-law', JSON.stringify(LAWS)); }
applyLaw();
// Points de trajectoire : autant qu'on veut, nommés A, B, C… dans l'ordre (renommés si on en supprime un). R.A et R.B désignent le segment
// affiché dans l'onglet Vitesse (R.seg) : le calcul et les courbes de la loi restent ceux d'un mouvement d'un point à l'autre.
const posName = i => i < 26 ? String.fromCharCode(65 + i) : 'P' + (i + 1);
const posNames = R => R.poses.forEach((p, i) => { p.name = posName(i); });
const segOf = R => clamp(R.seg || 0, 0, Math.max(0, R.poses.length - 2));
ROBOTS.forEach(R => {
  R.poses = []; R.seg = 0;
  const clr = function (v) { if (!v) { this.poses = []; this.seg = 0; } };
  Object.defineProperty(R, 'A', { configurable: true, get() { return this.poses[segOf(this)] || null; }, set: clr });
  Object.defineProperty(R, 'B', { configurable: true, get() { return this.poses.length > 1 ? this.poses[segOf(this) + 1] : null; }, set: clr });
});
let cur = R2, playing = null, hot = null, hoverCfg = null, showWS = false, calcOpen = false, schema = false, ecorche = false, curvesOpen = false, qpOpen = false, chartMode = 'live', qpDrag = false;
R6.cut = 400; DELTA.cut = -650;                                      // hauteur du plan de coupe horizontal de l’espace de travail (mm)
SCARA.grip = 0; SCARA.gripV = 0;                                   // pince du SCARA : 0 = ouverte, 1 = fermée (consigne et valeur animée)
checkRobots(false);                                                 // contrat des robots, une seule fois (jamais dans la boucle de rendu)
function checkRobots(avecDecor) {
  const err = ROBOTS.flatMap(R => robotContractErrors(R, avecDecor));
  if (err.length) throw new Error(err.join('\n'));
}
// Thème : le choix enregistré, sinon la préférence du système
let theme = 'light'; try { const t = localStorage.getItem('atelier2-theme'); theme = t === 'dark' || t === 'light' ? t : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; } catch (e) {}
document.documentElement.dataset.theme = theme;
const CALM = matchMedia('(prefers-reduced-motion: reduce)');
// Mouvement AFFICHÉ hors trajectoire : R.qv (et sa vitesse R.qvd) rejoint la consigne R.q ; R.q, le MGD et les tests ne sont jamais touchés.
// Par axe : second ordre à amortissement critique, vitesse bornée à SUIVI.v × vmax et accélération à SUIVI.a × amax. Loin du but, la vitesse
// visée suit la parabole de freinage √(2·aFrein·e) : arrivée sans dépassement, puis accrochage exact. (Bloc testé seul : outils/test_mouvement.py.)
// @mouvement
const SUIVI = { v: 0.8, a: 0.8, frein: 0.5, w: 18, h: 0.004 };     // fractions de vmax / amax ; part de l'accélération au freinage ; pulsation (1/s) ; sous-pas (s)
const GRIP_T = 0.25;                                              // course de la pince, ouverte ↔ fermée (s) : ordre de grandeur d'une pince pneumatique
// Une image de dt secondes. Rend vrai tant que l'affichage n'a pas rejoint la consigne. Saut direct : mouvement réduit (calme), posture
// effacée (R.qv = null), robot qui contrôle ses contacts (R.poseErr, le Delta : seules les postures contrôlées sont affichées).
function suivre(R, dt, calme) {
  if (calme || R.poseErr || !R.qv || !R.qvd || !R.qv.every(Number.isFinite)) { R.qv = R.q.slice(); R.qvd = R.q.map(() => 0); return false; }
  const n = dt > 0 ? Math.ceil(Math.min(dt, 0.1) / SUIVI.h) : 0, h = n ? Math.min(dt, 0.1) / n : 0; let bouge = false;
  R.q.forEach((but, i) => {
    const vm = R.vmax[i] * SUIVI.v, am = R.amax[i] * SUIVI.a, J = R.joints[i]; let x = R.qv[i], v = R.qvd[i];
    for (let k = 0; k < n && (x !== but || v); k++) {
      const e = but - x, d = Math.abs(e), vise = Math.sign(e) * Math.min(vm, SUIVI.w * d / 2, Math.sqrt(2 * SUIVI.frein * am * d));
      v = clamp(v + clamp(2 * SUIVI.w * (vise - v), -am, am) * h, -vm, vm); x += v * h;
      const reste = but - x;
      if (Math.abs(v) <= am * h / 4 && (Math.abs(reste) <= am * h * h / 4 || reste * e < 0)) { x = but; v = 0; }      // accrochage assez fin pour ne pas être un à-coup
      const c = clamp(x, Math.min(J.min, but), Math.max(J.max, but)); if (c !== x) { x = c; v = 0; }      // consigne inversée en plein élan : jamais au-delà d'une butée
    }
    R.qv[i] = x; R.qvd[i] = v; if (x !== but || v) bouge = true;
  });
  return bouge;
}
// Loi de la course : degré 5 (vitesse et accélération nulles aux deux bouts), u de 0 à 1
const pinceLoi = (de, a, u) => u >= 1 - 1e-9 ? a : u <= 0 ? de : de + (a - de) * u * u * u * (10 - 15 * u + 6 * u * u);
// Pince hors programme : R.gripV va vers R.grip en GRIP_T. Une valeur imposée ailleurs (atelier ouvert, remis) relance la course depuis elle.
function pinceSuivre(R, dt, calme) {
  if (calme || R.gripV === R.grip) { R.gripV = R.grip; R.gripA = null; return false; }
  let A = R.gripA; if (!A || A.a !== R.grip || A.v !== R.gripV) A = R.gripA = { de: R.gripV, a: R.grip, t: 0, v: R.gripV };
  if (dt > 0) A.t += Math.min(dt, 0.1);
  R.gripV = A.v = pinceLoi(A.de, A.a, A.t / GRIP_T);
  return R.gripV !== R.grip;
}
// @fin-mouvement
const LEVELS = [['decouverte', 'Sans formules'], ['lycee', 'Avec formules'], ['sup', 'Approfondi']];
let level = 'lycee'; try { const l = localStorage.getItem('atelier2-level'); if (LEVELS.some(x => x[0] === l)) level = l; } catch (e) {}
function fr(v, d = 1) { if (Math.abs(v) < Math.pow(10, -d) / 2) v = 0; return v.toFixed(d).replace('.', ',').replace('-', '−'); }
const frInt = v => (v < -0.5 ? '−' : '') + Math.round(Math.abs(v)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const sub = l => l.replace(/^(\D+)(\d+)$/, '$1<sub>$2</sub>');
const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
// MGD qui ne lève jamais d'exception et ne rend jamais undefined : si fk échoue (Delta aux paramètres extrêmes), on rend la dernière pose valide
// (R.lastF). Pour R2, SCARA et R6, fk ne rend jamais d'erreur : c'est exactement R.fk(q).
function fkSafe(R, q) {
  const f = fkOK(R, q);
  if (!f.err) { R.lastF = f; return f; }
  return R.lastF || { op: R.ops.map(() => 0), tip: [0, 0, 0] };
}
// Déplace un ou plusieurs angles (edit modifie R.q) : refusé si le MGD échoue sur la nouvelle posture. Dans ce cas q retrouve sa dernière valeur valide
// et le message du MGD va dans R.err, affiché comme un refus du MGI en mode opérationnel. Rend vrai si le déplacement est accepté.
function tryQ(R, edit) {
  const keep = R.q.slice(); edit(R.q);
  const f = fkOK(R, R.q); if (!f.err) { R.err = null; return true; }
  for (let k = 0; k < keep.length; k++) R.q[k] = keep[k];
  R.err = f.err; return false;
}
// Posture changée directement : en mode opérationnel, la cible et la configuration la suivent
function cibleSuit(R) { if (R.mode === 'op') { R.target = fkSafe(R, R.q).op.slice(); R.cfg = R.detectCfg(R.q); } }
// Place le robot sur la posture q (copiée)
function poserQ(R, q) { R.q = q.slice(); R.err = null; cibleSuit(R); }
const tipOf = R => fkSafe(R, R.q).tip;
const allCfgs = R => R.cfgDefs.reduce((l, d) => l.flatMap(c => d.options.map(o => ({ ...c, [d.key]: o.v }))), [{}]);
const sameCfg = (a, b) => Object.keys(a).every(k => a[k] === b[k]);
const validCfgs = (R, target) => allCfgs(R).filter(c => solveIK(R, target, c, R.q).q);
function solveCurrent(R) { const res = solveIK(R, R.target, R.cfg, R.q); if (res.q) { R.q = res.q; R.err = null; } else R.err = res.err; }
function setMode(R, m) {
  if (R.mode === m) return;
  if (m === 'op') { const f = fkOK(R, R.q); if (f.err) { R.err = f.err; return; } }   // posture impossible : on reste en articulaire, avec le message
  R.mode = m; R.err = null; R.msg = null; hot = null; hoverCfg = null;
  cibleSuit(R);
  if (R === cur) buildPanel(R);
}
