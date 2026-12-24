// ----- Préchauffage des programmes d'ombrage -----
// La première fois qu'une matière est dessinée, le pilote graphique compile son programme : environ 200 ms chacun sous Windows (ANGLE / Direct3D),
// pendant lesquelles la page est figée. Douze matières neuves d'un coup (premier écorché, inspecteur) : deux à quatre secondes de gel.
// Avec l'extension KHR_parallel_shader_compile, le pilote compile en parallèle tant qu'on ne lui demande pas le résultat ; three.js r128 le demande
// aussitôt. On fait donc une passe « à blanc » : chaque matière est posée sur un triangle témoin (calque 31, seul vu par la caméra pendant la passe),
// rien n'est dessiné, et aux programmes nés pendant la passe on répond « ni uniforme, ni attribut » au lieu d'interroger le pilote. Les compilations
// partent toutes, en tâche de fond. Le programme de three.js relit ensuite ses vrais uniformes et attributs à sa première utilisation réelle :
// tout de suite s'il est prêt, en attendant le pilote sinon (le comportement d'avant). Aucun programme n'est détruit ni recréé.
// Sans l'extension (rendu logiciel) : les programmes compilent l'un après l'autre dans le processus graphique, mais la page n'attend pas davantage ; un
// jalon (fenceSync, WebGL2) posé derrière eux dit quand il les a passés (chauffeFini). Sans l'un ni l'autre, ou si three.js n'a pas la forme
// attendue, rien n'est fait.
// Première image (chauffeDepart) : la même passe, sous l'écran de chargement, pour ce qui est affiché ; le reste suit en tâche de fond (chauffeAtelier).
// CHAUFFE.depart : vrai jusqu'à ce que la première image soit décidée (le décor réel qui arrive avant est posé sans attendre) ; CHAUFFE.vue : elle est dessinée.
const CHAUFFE = { ok: undefined, ext: null, WU: null, geo: null, file: Promise.resolve(), vus: new WeakMap(), faits: new WeakMap(), aspects: new WeakMap(), vol: new Set(), volP: new Set(), blanc: false, jalons: new WeakMap(), rendre: null, reflets: new Set(), refl: 0, depart: true, vue: false, vues: [], apres: false, robots: 0, bilan: [], NOP: ['clear', 'drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'] };
// La forme de three.js se lit sur un programme : un programme existant ou, avant tout rendu, un programme témoin minuscule lancé sans attendre le
// pilote (on lui répond « ni uniforme, ni attribut » : il ne sert jamais à dessiner). Aucun rendu n'est nécessaire : la première image, et même
// la carte d'environnement d'init3D, peuvent donc être préparées en parallèle.
function chauffeOk(R = T.renderer) {
  if (CHAUFFE.ok !== undefined) return CHAUFFE.ok;
  if (!R || !R.info.programs) return false;
  const gl = R.getContext(), ext = gl.getExtension('KHR_parallel_shader_compile'); if (!ext && !gl.fenceSync) return CHAUFFE.ok = false;
  if (!R.info.programs[0]) {
    const err = R.debug.checkShaderErrors, own = Object.prototype.hasOwnProperty.call(gl, 'getProgramParameter'), vrai = gl.getProgramParameter;
    try {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
      const m = new THREE.ShaderMaterial({ vertexShader: 'void main() { gl_Position = vec4( position, 1.0 ); /* témoin du préchauffage */ }', fragmentShader: 'void main() { gl_FragColor = vec4( 0.0 ); }' });
      R.debug.checkShaderErrors = false; gl.getProgramParameter = (p, e) => e === gl.LINK_STATUS ? true : 0;
      R.compile(CHAUFFE.temoin = new THREE.Mesh(g, m), new THREE.Camera()); const p = R.info.programs[0]; if (p) { p.getUniforms(); p.getAttributes(); }
    } catch (e) { CHAUFFE.ok = false; }
    finally { R.debug.checkShaderErrors = err; if (own) gl.getProgramParameter = vrai; else delete gl.getProgramParameter; }
    if (CHAUFFE.ok === false) return false;
  }
  const p = R.info.programs[0]; if (!p) return CHAUFFE.ok = false;
  const U = p.getUniforms(), A = p.getAttributes(), WU = U && U.constructor;
  CHAUFFE.ok = !!(WU && typeof WU.seqWithValue === 'function' && Array.isArray(U.seq) && Object.values(A).every(v => typeof v === 'number') && Object.prototype.hasOwnProperty.call(p, 'getUniforms'));
  if (CHAUFFE.ok) {
    const geo = k => { const g = new THREE.BufferGeometry(); [['position', 3], ['normal', 3], ['uv', 2]].concat(k ? [['color', 4]] : []).forEach(([n, d]) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(3 * d), d))); return g; };
    Object.assign(CHAUFFE, { ext, WU, geo: [geo(0), geo(1)] });
  }
  return CHAUFFE.ok;
}
// Ce programme est-il compilé ? Jamais d'attente du pilote. Sans l'extension : le jalon de sa passe (chauffeBlanc) est-il franchi ?
function chauffeFini(gl, p) {
  if (CHAUFFE.ext) return gl.getProgramParameter(p, CHAUFFE.ext.COMPLETION_STATUS_KHR);
  const s = CHAUFFE.jalons.get(p); return !s || gl.getSyncParameter(s, gl.SYNC_STATUS) === gl.SIGNALED;
}
// Matières à préparer : celles des objets sous « racine », cachés ou non, et les couples [matière, objet] de « plus » (matières posées à la demande).
// Une entrée par matière et par ce qui, dans l'objet, change le programme : instances, ombres, couleurs de sommets à quatre composantes.
// visibles : seulement les objets affichés (première image) ; les objets cachés attendront la passe de fond.
function chauffeMats(racine, plus = [], visibles = false) {
  const vus = new Map();
  const voir = (m, o) => {
    const c = o.geometry && o.geometry.attributes && o.geometry.attributes.color, e = { m, inst: !!o.isInstancedMesh, ic: !!o.instanceColor, cs: !!o.castShadow, rs: !!o.receiveShadow, a: !!(c && c.itemSize === 4) };
    vus.set(m.uuid + [e.inst, e.ic, e.cs, e.rs, e.a].map(Number).join(''), e);
  };
  racine[visibles ? 'traverseVisible' : 'traverse'](o => { const m = o.material; if (m && !o.isLight) (Array.isArray(m) ? m : [m]).forEach(x => voir(x, o)); });
  plus.forEach(([m, o]) => voir(m, o));
  return [...vus.values()];
}
const chauffeAttrs = (gl, p) => { const A = {}, n = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); for (let i = 0; i < n; i++) { const nom = gl.getActiveAttrib(p, i).name; A[nom] = gl.getAttribLocation(p, nom); } return A; };
// Exécute « faire » (un rendu de three.js, quel qu'il soit) à blanc : rien n'est dessiné, et aux programmes nés pendant ce temps on répond « ni uniforme,
// ni attribut » au lieu d'interroger le pilote. Rend les programmes lancés : ils compilent en parallèle (chauffeFin dit quand ils sont prêts).
function chauffeBlanc(faire, R = T.renderer) {
  const gl = R.getContext(), WU = CHAUFFE.WU, neufs = new Set(), listes = [], vrai = {}, own = {}, err = R.debug.checkShaderErrors, seq0 = WU.seqWithValue;
  const pose = (k, f) => { own[k] = Object.prototype.hasOwnProperty.call(gl, k); vrai[k] = gl[k]; gl[k] = f; };
  pose('linkProgram', p => { neufs.add(p); vrai.linkProgram.call(gl, p); });
  pose('getProgramParameter', (p, e) => neufs.has(p) ? (e === gl.LINK_STATUS ? true : 0) : vrai.getProgramParameter.call(gl, p, e));
  pose('useProgram', p => { if (!neufs.has(p) && !CHAUFFE.volP.has(p)) vrai.useProgram.call(gl, p); });      // un programme encore en compilation n'est jamais activé à blanc : le pilote ferait attendre
  CHAUFFE.NOP.forEach(k => { if (gl[k]) pose(k, () => {}); });
  WU.seqWithValue = (seq, valeurs) => { const liste = seq0(seq, valeurs); listes.push({ seq, valeurs, liste }); return liste; };
  R.debug.checkShaderErrors = false; CHAUFFE.blanc = true;
  try {
    faire();
    // Programmes nés à blanc : leurs vrais uniformes et attributs seront lus à la première demande, et les listes d'uniformes des matières complétées sur place.
    // Tant qu'il n'a pas été relu, un tel programme répond encore « rien » pendant les passes à blanc suivantes (CHAUFFE.vol, volP) : elles ne l'attendent pas non plus.
    R.info.programs.filter(p => neufs.has(p.program)).forEach(p => {
      const v = { faux: p.getUniforms(), L: [] }; let U = null, A = null;
      p.getUniforms = () => { if (U) return U; if (CHAUFFE.blanc) return v.faux; U = new WU(gl, p.program); v.L.forEach(e => e.liste.push(...seq0(U.seq, e.valeurs))); v.L.length = 0; CHAUFFE.vol.delete(v); CHAUFFE.volP.delete(p.program); return U; };
      p.getAttributes = () => A || (CHAUFFE.blanc ? {} : (A = chauffeAttrs(gl, p.program)));
      CHAUFFE.vol.add(v); CHAUFFE.volP.add(p.program);
    });
    CHAUFFE.vol.forEach(v => { v.L.push(...listes.filter(e => e.seq === v.faux.seq)); });
  } finally {
    CHAUFFE.blanc = false; WU.seqWithValue = seq0; R.debug.checkShaderErrors = err;
    Object.keys(vrai).forEach(k => { if (own[k]) gl[k] = vrai[k]; else delete gl[k]; });
    if (R.resetState) R.resetState(); else R.state.reset();
  }
  if (!CHAUFFE.ext && neufs.size) {
    neufs.forEach(p => gl.validateProgram(p));                // fait finir l'édition de liens dans le processus graphique, sans réponse attendue
    const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); neufs.forEach(p => CHAUFFE.jalons.set(p, s));
  }
  return neufs;
}
// Promesse tenue quand ces programmes sont compilés, ou au bout de « delai » ms. Attente hors des images (un onglet caché n'en dessine pas) :
// toutes les 8 ms, sans jamais demander au pilote autre chose que « as-tu fini ? »
function chauffeFin(neufs, delai = 6000, R = T.renderer) {
  return new Promise(fin => {
    const gl = R.getContext(), t0 = performance.now();
    const voir = () => {
      const vifs = new Set(R.info.programs.map(q => q.program));      // un programme libéré entre-temps (three.js l'a remplacé) n'est plus attendu, ni interrogé
      if (performance.now() - t0 > delai || [...neufs].every(p => !vifs.has(p) || chauffeFini(gl, p))) fin(neufs.size); else setTimeout(voir, 8);
    };
    voir();
  });
}
// Cartes d'environnement (PMREM) sans attendre le pilote. chauffeReflets : « faire(générateur) » est exécuté à blanc sur un générateur qui ne sert qu'à
// cela (T.pmrem, gardé pour que ses programmes restent en vie) ; la promesse est tenue quand ces programmes sont compilés.
// chauffeGenerateur : le générateur du vrai rendu ; son programme de construction, inutile (three.js le remplace au premier rendu), naît à blanc lui aussi.
// chauffeRefletsFin : à appeler une fois la vraie carte rendue. T.pmrem est libéré quand plus aucune carte n'est attendue et que la première image est
// dessinée (jusque-là ses programmes servent aussi aux reflets des robots, robotEnv).
// Une géométrie passée à blanc est libérée (dispose) avant tout vrai rendu : three.js a noté ses attributs « posés » pour un programme qui, à blanc,
// n'en déclarait aucun, et ne les poserait plus. C'est le cas des plans du générateur, communs à tous les générateurs (sans cela : carte noire).
function chauffeReflets(faire, R = T.renderer) {
  const G = new Set(), rendre = R.render;
  R.render = function (o) { o.traverse(x => { if (x.geometry) G.add(x.geometry); }); return rendre.apply(this, arguments); };
  try { chauffeBlanc(() => { if (!T.pmrem) T.pmrem = new THREE.PMREMGenerator(R); faire(T.pmrem).dispose(); }, R).forEach(p => CHAUFFE.reflets.add(p)); }
  finally { R.render = rendre; G.forEach(g => g.dispose()); }
  CHAUFFE.refl++; return chauffeFin(CHAUFFE.reflets, 6000, R);
}
function chauffeRefletsFin(rendue = true) {
  if (rendue) CHAUFFE.refl = Math.max(0, CHAUFFE.refl - 1);
  if (CHAUFFE.vue && !CHAUFFE.refl && T.pmrem) { T.pmrem.dispose(); T.pmrem = null; CHAUFFE.reflets.clear(); }
}
function chauffeGenerateur(R = T.renderer) {
  let pm; if (T.pmrem && CHAUFFE.ok) chauffeBlanc(() => { pm = new THREE.PMREMGenerator(R); }, R); else pm = new THREE.PMREMGenerator(R);
  return pm;
}
// Passe à blanc : les matières de « mats » sont rendues dans la scène (ses lampes, son brouillard, son environnement) sans rien dessiner. Rend les programmes lancés.
function chauffePasse(scene, camera, mats, env) {
  const R = T.renderer, lum = [], inst = [], g = new THREE.Group(), masque = camera.layers.mask, omb = R.shadowMap.needsUpdate, env0 = scene.environment, maj = scene.autoUpdate;
  mats.forEach(e => {
    const o = e.inst ? new THREE.InstancedMesh(CHAUFFE.geo[+e.a], e.m, 1) : new THREE.Mesh(CHAUFFE.geo[+e.a], e.m);
    if (e.inst) { inst.push(o); if (e.ic) o.setColorAt(0, new THREE.Color()); }
    if (e.m.isSpriteMaterial) o.center = new THREE.Vector2(0.5, 0.5);        // three.js lit le centre de l'objet pour une matière de sprite
    o.frustumCulled = false; o.castShadow = e.cs; o.receiveShadow = e.rs; o.layers.set(31); g.add(o);
  });
  scene.traverse(o => { if (o.isLight) { o.layers.enable(31); lum.push(o); } });
  R.shadowMap.needsUpdate = true; if (env !== undefined) scene.environment = env; camera.layers.set(31); scene.add(g);
  scene.autoUpdate = false;                                                  // rien n'est dessiné : inutile de recalculer les matrices de toute la scène à chaque passe
  try { return chauffeBlanc(() => R.render(scene, camera)); }
  finally {
    scene.autoUpdate = maj; scene.remove(g); if (env !== undefined) scene.environment = env0; camera.layers.mask = masque; lum.forEach(o => o.layers.disable(31)); inst.forEach(o => o.dispose());
    R.shadowMap.needsUpdate = omb || R.shadowMap.needsUpdate;
  }
}
// Matières pas encore passées dans cette scène. Une matière déjà passée dans le même état (sa version, ses plans de coupe ; le brouillard,
// l'environnement et les lampes de la scène ; les ombres et le rendu des tons du moteur) a déjà son programme : chauffer et chauffeAtelier peuvent
// être rappelés autant de fois qu'on veut, seul le neuf est passé. Un réglage qui change les programmes (ombres coupées…) fait tout repasser.
function chauffeNeufs(scene, M, env) {
  const F = CHAUFFE.faits.get(scene), e = env !== undefined ? env : scene.environment, R = T.renderer; let lum = '';
  scene.traverseVisible(o => { if (o.isLight) lum += o.type[0] + (o.castShadow ? 1 : 0); });
  const etat = (scene.fog ? 'b' : '') + (e ? e.mapping + '.' + e.encoding : '') + '|' + lum + '|' + [+R.shadowMap.enabled, R.shadowMap.type, R.toneMapping, R.outputEncoding, +R.physicallyCorrectLights].join('.');
  const cle = x => x.m.uuid + '|' + x.m.version + '|' + (x.m.clippingPlanes ? x.m.clippingPlanes.length : 0) + [x.inst, x.ic, x.cs, x.rs, x.a].map(Number).join('') + etat;
  M.forEach(x => { x.cle = cle(x); });
  const P = R.properties, vivant = m => { const q = P.get(m); return !!(q.program || q.currentProgram); };      // matière libérée depuis (dispose) : à repasser
  return F ? M.filter(x => !(F.has(x.cle) && vivant(x.m))) : M;
}
// Préchauffe ces matières dans la scène ; la promesse est tenue quand leurs programmes sont prêts, ou au bout de 6 s. Elle rend le nombre de
// programmes lancés (0 : rien de neuf, aucune passe). Les passes se suivent (CHAUFFE.file), mais aucune n'attend la compilation des précédentes :
// les programmes compilent tous en même temps. Les matières passent par lots, la main rendue entre deux : chaque passe tient en quelques dizaines
// de millisecondes. doux : en tâche de fond pendant que l'atelier est affiché (petits lots, une image de répit entre deux).
function chauffer(scene, camera, mats, env, doux = false) {
  const lance = CHAUFFE.file = CHAUFFE.file.then(async () => {
    const neufs = new Set(); if (!chauffeOk()) return neufs;
    try {
      const M = chauffeNeufs(scene, typeof mats === 'function' ? mats() : mats, env); if (!M.length) return neufs;
      const F = CHAUFFE.faits.get(scene) || new Set(), b = { t: Math.round(performance.now()), mats: M.length, prog: 0 }; CHAUFFE.faits.set(scene, F);
      CHAUFFE.bilan.push(b);                                                   // bilan : lu par outils/mesurer_acoups.py
      for (let i = 0, n = doux ? 32 : 96; i < M.length; i += n) {
        if (i || doux) await new Promise(f => setTimeout(f, doux ? 16 : 0));      // doux : la liste des matières (écorché en coupe à préparer) a déjà pris sa tâche
        const L = M.slice(i, i + n); chauffePasse(scene, camera, L, env).forEach(p => neufs.add(p)); L.forEach(x => F.add(x.cle)); b.prog = neufs.size;
      }
    } catch (e) { console.error('Préchauffage abandonné', e); CHAUFFE.ok = false; neufs.clear(); }
    return neufs;
  });
  return lance.then(neufs => neufs.size ? chauffeFin(neufs) : 0);
}
// Rendre la main au navigateur quand la tâche en cours dure depuis plus de « ms » : l'écran de chargement reste animé, la page n'est jamais figée
// longtemps. init3D et le démarrage s'en servent entre deux étapes (await souffle()). Canal de messages : immédiat, même dans un onglet caché.
const SOUFFLE = { t: performance.now(), f: [], c: typeof MessageChannel !== 'undefined' ? new MessageChannel() : null };
if (SOUFFLE.c) SOUFFLE.c.port1.onmessage = () => { SOUFFLE.t = performance.now(); SOUFFLE.f.splice(0).forEach(f => f()); };
function souffle(ms = 20) {
  if (performance.now() - SOUFFLE.t < ms) return null;
  return new Promise(f => { if (SOUFFLE.c) { SOUFFLE.f.push(f); SOUFFLE.c.port2.postMessage(0); } else setTimeout(() => { SOUFFLE.t = performance.now(); f(); }); });
}
// Promesse tenue quand la première image est dessinée
const chauffeApresVue = () => CHAUFFE.vue ? Promise.resolve() : new Promise(f => CHAUFFE.vues.push(f));
const jalon = nom => { try { performance.mark('atelier : ' + nom); } catch (e) {} };      // relevé du démarrage : performance.getEntriesByType('mark') (outils de mesure, onglet Performances)
// Textures des matières « mats » pas encore envoyées à la carte graphique : une par une, en rendant la main (quelques millisecondes chacune,
// des dizaines d'un coup sinon, au premier rendu). Les cartes cuites des modèles (glbTex) sont décodées en tâche de fond : on les attend, « delai » ms au plus.
async function chauffeTextures(mats, delai = 1200) {
  const R = T.renderer, P = R.properties, t0 = performance.now(), vues = new Set();
  const voir = t => { if (t && t.isTexture && !t.isCubeTexture && t.image && t.mapping === THREE.UVMapping) vues.add(t); };
  mats.forEach(m => { for (const k in m) voir(m[k]); if (m.uniforms) for (const k in m.uniforms) voir(m.uniforms[k] && m.uniforms[k].value); const u = typeof GLB_US !== 'undefined' && GLB_US.get(m); if (u) voir(u.t); });
  const cuites = typeof GLB_TEX !== 'undefined' ? new Set(GLB_TEX.values()) : new Set(), attente = t => cuites.has(t) && t.image.width === 1 && typeof createImageBitmap !== 'undefined';
  const envoyer = async () => { for (const t of vues) { const i = t.image; if (attente(t) || t.version === 0 || P.get(t).__version === t.version || i.complete === false || !(i.width || i.data)) continue; R.initTexture(t); await souffle(8); } };
  await envoyer();
  while ([...vues].some(attente) && performance.now() - t0 < delai) await new Promise(f => setTimeout(f, 8));
  await envoyer();
}
// Dès que le robot de départ est construit (init3D) : ses programmes, les plus lourds, compilent pendant que la halle, les postes et le décor sont
// construits. Les lampes sont déjà celles de la première image ; le brouillard du studio ne viendra que si le décor réel n'est pas attendu.
function chauffeTot() {
  const R = robotDepart(); if (!R || !R.g3 || !R.body || !chauffeOk() || !(typeof decorHead === 'function' && decorHead() && DECOR.photo)) return;
  chauffer(T.scene, T.camera, () => { const v = R.g3.visible; R.g3.visible = true; try { return chauffeMats(R.g3, [], true); } finally { R.g3.visible = v; } });
}
// La halle et le poste, construits pendant la lecture des modèles : leurs programmes compilent pendant ce temps. Sans les matières qui attendent leurs
// cartes photo, si le décor réel doit être posé dès la première image.
function chauffeHalle() {
  if (!chauffeOk() || !(typeof decorHead === 'function' && decorHead() && DECOR.photo)) return;
  chauffer(T.scene, T.camera, () => { const sauf = new Set(decorTard() ? [] : DECOR.wait); return chauffeMats(T.hall, [], true).filter(e => !sauf.has(e.m)); });
}
// Première image de l'atelier, sous l'écran de chargement. Le décor réel est posé d'abord s'il est lu ou près de l'être (decorProche : toujours dans le
// fichier autonome) : une seule compilation, et pas de décor qui change sous les yeux. Puis les programmes de ce qui est affiché sont compilés en parallèle,
// et les textures envoyées une à une. La promesse est tenue quand la première image peut être dessinée sans gel ; sans l'extension, tout de suite.
async function chauffeDepart() {
  if (!T.ok) return;
  const t0 = performance.now(), etat = () => { try { syncScene(); gizmoSync(); } catch (e) { console.error(e); } }, vis = () => chauffeMats(T.scene, [], true);
  const decor = () => typeof decorProche === 'function' && decorProche() && performance.now() - t0 < 3000;
  etat();
  for (let n = 0; n < 6 && chauffeOk(); n++) {
    if (decor()) {
      // en attendant le décor : ce qu'il ne changera pas (tout, sauf les matières qui attendent leurs cartes photo) part déjà en compilation
      const sauf = new Set(DECOR.wait); chauffer(T.scene, T.camera, () => vis().filter(e => !sauf.has(e.m)));
      await Promise.race([DECOR.fini, new Promise(f => setTimeout(f, 3000))]); jalon('décor'); etat();
    }
    if (!decor() && !chauffeNeufs(T.scene, vis()).length) break;
    await chauffer(T.scene, T.camera, vis);
  }
  if (chauffeOk()) await chauffeFin(CHAUFFE.volP);      // tous les programmes lancés à blanc (robot de départ, passes d'attente du décor), pas seulement ceux de la dernière passe
  CHAUFFE.depart = false; jalon('programmes');      // un décor qui arrive maintenant passera par sa propre passe (decorLoad), après la première image
  // site : les cartes cuites arrivent par le réseau, derrière le modèle ; la première image ne les attend que 0,2 s (1 s de gagnée sur connexion lente), elles se posent ensuite
  await chauffeTextures(vis().map(e => e.m), DONNEES.livraison === 'site' ? 200 : undefined); jalon('textures');
  if (chauffeOk() && !CHAUFFE.ext) await chauffeRelire();
}
// Rendu logiciel : lire les uniformes d'un programme attend que le processus graphique ait fini tout ce qu'on lui a envoyé avant. Fait programme par
// programme, la main rendue entre deux et sans attendre bloqué (un jalon d'abord), au lieu de tout d'un coup dans la première image.
async function chauffeRelire() {
  const R = T.renderer, gl = R.getContext(), t0 = performance.now();
  for (const p of [null, ...R.info.programs]) {
    if (p) { if (!CHAUFFE.volP.has(p.program)) continue; p.getUniforms(); p.getAttributes(); }
    const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); if (!s) break;      // contexte perdu
    do await new Promise(f => setTimeout(f, 0)); while (gl.getSyncParameter(s, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() - t0 < 4000);
    gl.deleteSync(s);
  }
  jalon('uniformes');
}
// Après la première image : ce qui attendait (chauffeAtelier appelé trop tôt) part en tâche de fond
function chauffeVue() {
  CHAUFFE.depart = false; CHAUFFE.vue = true; chauffeRefletsFin(false); CHAUFFE.vues.splice(0).forEach(f => f());
  donTravail(1); pageLue().then(() => setTimeout(() => { labosLire(); donTravail(-1); }, 0));      // le code des labos de physique, dans une tâche à lui
  if (CHAUFFE.rendre) { setTimeout(CHAUFFE.rendre, 3000); CHAUFFE.rendre = null; }      // premier moteur d'essai (qualityRenderer, rendu logiciel)
  if (cur && cur.construit) { cur.chaud = cur.own; CHAUFFE.aspects.set(cur.own, new Set([T.look])); }      // le robot de la première image vient d'être dessiné : rien à attendre pour lui (chauffeRobot)
  if (CHAUFFE.apres) { CHAUFFE.apres = false; setTimeout(chauffeAtelier, 300); }      // une fois l'écran de chargement fondu : pas dans la tâche de la première image
}
// Libère des matières (dispose). Celles dont le programme d'ombrage compile encore (lancé à blanc, pas encore prêt) attendent qu'il ait fini, 30 s au plus (6 s ne suffisaient pas, machine chargée) :
// le navigateur suit chaque compilation lancée, et un programme détruit en route lui fait écrire un avertissement par programme dans la console
// (« glGetProgramiv: Program object expected »). Cas réel : l'écorché ouvert, ses matières en coupe partent en compilation, les organes arrivent
// 0,2 s après et le robot est reconstruit (releaseBody, 09_scene.js).
function chauffeJeter(mats) {
  const R = T.renderer, gl = R && chauffeOk() ? R.getContext() : null;
  const cours = m => { const q = R.properties.get(m), p = q.program || q.currentProgram; return !!(p && p.program && !chauffeFini(gl, p.program)); };
  const tard = gl ? mats.filter(cours) : [], t0 = performance.now();
  mats.forEach(m => { if (!tard.includes(m)) m.dispose(); });
  const voir = () => { if (performance.now() - t0 > 30000 || !tard.some(cours)) tard.forEach(m => m.dispose()); else setTimeout(voir, 50); };
  if (tard.length) setTimeout(voir, 50);
}
// Robot affiché alors que ses programmes ne sont pas compilés (choisi avant que la tâche de fond l'ait préchauffé, ou reconstruit à l'arrivée de ses
// modèles ou de ses organes) : ils compilent en parallèle et l'image précédente reste à l'écran quelques dixièmes de seconde, au lieu d'une page figée
// près d'une seconde. frame ne dessine pas tant que c'est faux ; les étiquettes de la scène sont cachées pendant ce temps (body.rchauffe).
// R.own change à chaque construction (assembleBody). Rien de neuf à compiler : la promesse est tenue dans l'instant, une image au plus est sautée.
// De même pour un aspect montré pour la première fois sur cette construction (T.look : Écorché, Schéma, niveau), qui pose des matières neuves : le
// premier écorché d'un robot dont la coupe n'a pas été préparée (site : organes pas encore lus, ou clic dans les premières secondes) figeait la
// page 2 à 3 s. CHAUFFE.aspects : construction → aspects déjà dessinés ; R.chaud === R.own : cette construction a été dessinée au moins une fois.
// Sans l'extension de compilation parallèle, ou avant la première image : rendu direct, comme avant.
function chauffeRobot(R) {
  if (!CHAUFFE.vue || !chauffeOk()) return true;
  const o = R.own, l = T.look; let A = CHAUFFE.aspects.get(o); if (!A) CHAUFFE.aspects.set(o, A = new Set());
  if (A.has(l)) return true;
  if (R.chauffe !== o || R.chauffeL !== l) {
    R.chauffe = o; R.chauffeL = l; let vu = null;
    const fin = () => { if (vu !== null) A.add(vu); if (vu !== l && R.chauffe === o) R.chauffe = null; if (R.own === o) R.chaud = o; donPasses(1).then(() => donTravail(-1)); if (!--CHAUFFE.robots) document.body.classList.remove('rchauffe'); };
    donTravail(1); CHAUFFE.robots++; document.body.classList.add('rchauffe');      // atelierCalme : les captures attendent le robot dessiné (donPasses : l'image qui suit la compilation)
    // vu : l'aspect réellement passé (la passe attend son tour dans CHAUFFE.file : l'aspect ou le robot affiché ont pu changer entre-temps ; l'aspect
    // demandé sera alors repassé la prochaine fois qu'on le montrera)
    chauffer(T.scene, T.camera, () => { vu = cur === R && R.own === o ? T.look : null; return chauffeMats(T.scene, [], true); }).then(fin, fin);
  }
  return false;
}
// Scène à n'afficher que prête (inspecteur, labos) : faux tant que ses programmes compilent. « cle » change quand la scène est reconstruite.
function chauffePrete(scene, camera, cle = 0) {
  const v = CHAUFFE.vus.get(scene); if (v && v.cle === cle) return v.ok;
  const e = { cle, ok: false }; CHAUFFE.vus.set(scene, e); chauffer(scene, camera, () => chauffeMats(scene)).then(() => { e.ok = true; }); return false;
}
// Atelier : au calme après la première image, les matières des robots non affichés, des doubles atténués des leçons et de l'écorché en coupe.
// Peut être rappelé après chaque construction tardive (robot, organes internes) : seules les matières nouvelles sont passées (chauffeNeufs).
// Un robot après l'autre (la préparation de son écorché en coupe prend quelques dizaines de millisecondes), puis le reste de la scène.
function chauffeAtelier() {
  if (!T.ok) return;
  if (!CHAUFFE.vue) { CHAUFFE.apres = true; return; }      // pas encore de première image : elle d'abord (chauffeDepart), le reste ensuite (chauffeVue)
  if (!chauffeOk()) return;
  ROBOTS.forEach(R => chauffer(T.scene, T.camera, () => {
    if (!R.kit || !R.parts || !R.g3) return [];                 // robot pas encore construit
    const plus = [];
    if (COUPE[R.id] && !R.incomplet) coupePrep(R);        // site : organes de ce robot pas encore lus, son écorché en coupe sera préparé à leur arrivée (donChauffe, 09_donnees.js)
    R.parts.forEach(p => { if (p.m1) plus.push([p.m1, p.o]); if (p.c0) plus.push([p.c0, p.o]); });
    if (R.kit.coupe) R.kit.coupe.extra.forEach(e => plus.push([e.c0, e.o]));
    return chauffeMats(R.g3, plus);
  }, undefined, true));
  chauffer(T.scene, T.camera, () => chauffeMats(T.scene, [[T.ghostMat, {}]]), undefined, true);      // et celle du fantôme, qui n'est construit qu'à son premier affichage (robotFantome)
}
