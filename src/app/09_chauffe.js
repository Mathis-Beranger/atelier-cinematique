// ----- Préchauffage des programmes d'ombrage -----
// La première fois qu'une matière est dessinée, le pilote graphique compile son programme : environ 200 ms chacun sous Windows (ANGLE / Direct3D),
// pendant lesquelles la page est figée. Douze matières neuves d'un coup (premier écorché, inspecteur) : deux à quatre secondes de gel.
// Avec l'extension KHR_parallel_shader_compile, le pilote compile en parallèle tant qu'on ne lui demande pas le résultat ; three.js r128 le demande
// aussitôt. On fait donc une passe « à blanc » : chaque matière est posée sur un triangle témoin (calque 31, seul vu par la caméra pendant la passe),
// rien n'est dessiné, et aux programmes nés pendant la passe on répond « ni uniforme, ni attribut » au lieu d'interroger le pilote. Les compilations
// partent toutes, en tâche de fond. Le programme de three.js relit ensuite ses vrais uniformes et attributs à sa première utilisation réelle :
// tout de suite s'il est prêt, en attendant le pilote sinon (le comportement d'avant). Aucun programme n'est détruit ni recréé.
// Sans l'extension, ou si three.js n'a pas la forme attendue, rien n'est fait.
const CHAUFFE = { ok: undefined, ext: null, WU: null, geo: null, file: Promise.resolve(), vus: new WeakMap(), bilan: [], NOP: ['clear', 'drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'] };
function chauffeOk() {
  if (CHAUFFE.ok !== undefined) return CHAUFFE.ok;
  const p = T.ok && T.renderer.info.programs && T.renderer.info.programs[0]; if (!p) return false;      // pas encore de rendu : on reposera la question
  const ext = T.renderer.getContext().getExtension('KHR_parallel_shader_compile'), U = p.getUniforms(), A = p.getAttributes(), WU = U && U.constructor;
  CHAUFFE.ok = !!(ext && WU && typeof WU.seqWithValue === 'function' && Array.isArray(U.seq) && Object.values(A).every(v => typeof v === 'number') && Object.prototype.hasOwnProperty.call(p, 'getUniforms'));
  if (CHAUFFE.ok) {
    const geo = k => { const g = new THREE.BufferGeometry(); [['position', 3], ['normal', 3], ['uv', 2]].concat(k ? [['color', 4]] : []).forEach(([n, d]) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(3 * d), d))); return g; };
    Object.assign(CHAUFFE, { ext, WU, geo: [geo(0), geo(1)] });
  }
  return CHAUFFE.ok;
}
// Matières à préparer : celles des objets sous « racine », cachés ou non, et les couples [matière, objet] de « plus » (matières posées à la demande).
// Une entrée par matière et par ce qui, dans l'objet, change le programme : instances, ombres, couleurs de sommets à quatre composantes.
function chauffeMats(racine, plus = []) {
  const vus = new Map();
  const voir = (m, o) => {
    const c = o.geometry && o.geometry.attributes && o.geometry.attributes.color, e = { m, inst: !!o.isInstancedMesh, ic: !!o.instanceColor, cs: !!o.castShadow, rs: !!o.receiveShadow, a: !!(c && c.itemSize === 4) };
    vus.set(m.uuid + [e.inst, e.ic, e.cs, e.rs, e.a].map(Number).join(''), e);
  };
  racine.traverse(o => { const m = o.material; if (m && !o.isLight) (Array.isArray(m) ? m : [m]).forEach(x => voir(x, o)); });
  plus.forEach(([m, o]) => voir(m, o));
  return [...vus.values()];
}
const chauffeAttrs = (gl, p) => { const A = {}, n = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); for (let i = 0; i < n; i++) { const nom = gl.getActiveAttrib(p, i).name; A[nom] = gl.getAttribLocation(p, nom); } return A; };
// Passe à blanc : les matières de « mats » sont rendues dans la scène (ses lampes, son brouillard, son environnement) sans rien dessiner. Rend les programmes lancés.
function chauffePasse(scene, camera, mats, env) {
  const R = T.renderer, gl = R.getContext(), WU = CHAUFFE.WU, neufs = new Set(), listes = [], vrai = {}, own = {}, lum = [], inst = [], g = new THREE.Group();
  const err = R.debug.checkShaderErrors, masque = camera.layers.mask, seq0 = WU.seqWithValue, omb = R.shadowMap.needsUpdate, env0 = scene.environment;
  const pose = (k, f) => { own[k] = Object.prototype.hasOwnProperty.call(gl, k); vrai[k] = gl[k]; gl[k] = f; };
  mats.forEach(e => {
    const o = e.inst ? new THREE.InstancedMesh(CHAUFFE.geo[+e.a], e.m, 1) : new THREE.Mesh(CHAUFFE.geo[+e.a], e.m);
    if (e.inst) { inst.push(o); if (e.ic) o.setColorAt(0, new THREE.Color()); }
    if (e.m.isSpriteMaterial) o.center = new THREE.Vector2(0.5, 0.5);        // three.js lit le centre de l'objet pour une matière de sprite
    o.frustumCulled = false; o.castShadow = e.cs; o.receiveShadow = e.rs; o.layers.set(31); g.add(o);
  });
  scene.traverse(o => { if (o.isLight) { o.layers.enable(31); lum.push(o); } });
  pose('linkProgram', p => { neufs.add(p); vrai.linkProgram.call(gl, p); });
  pose('getProgramParameter', (p, e) => neufs.has(p) ? (e === gl.LINK_STATUS ? true : 0) : vrai.getProgramParameter.call(gl, p, e));
  pose('useProgram', p => { if (!neufs.has(p)) vrai.useProgram.call(gl, p); });
  CHAUFFE.NOP.forEach(k => { if (gl[k]) pose(k, () => {}); });
  WU.seqWithValue = (seq, valeurs) => { const liste = seq0(seq, valeurs); listes.push({ seq, valeurs, liste }); return liste; };
  R.debug.checkShaderErrors = false; R.shadowMap.needsUpdate = true; if (env !== undefined) scene.environment = env; camera.layers.set(31); scene.add(g);
  try {
    R.render(scene, camera);
    // Programmes nés à blanc : leurs vrais uniformes et attributs seront lus à la première demande, et les listes d'uniformes des matières complétées sur place
    R.info.programs.filter(p => neufs.has(p.program)).forEach(p => {
      const faux = p.getUniforms(), L = listes.filter(e => e.seq === faux.seq); let U = null, A = null;
      p.getUniforms = () => { if (!U) { U = new WU(gl, p.program); L.forEach(e => e.liste.push(...seq0(U.seq, e.valeurs))); L.length = 0; } return U; };
      p.getAttributes = () => A || (A = chauffeAttrs(gl, p.program));
    });
  } finally {
    scene.remove(g); if (env !== undefined) scene.environment = env0; camera.layers.mask = masque; lum.forEach(o => o.layers.disable(31)); inst.forEach(o => o.dispose());
    WU.seqWithValue = seq0; R.debug.checkShaderErrors = err; R.shadowMap.needsUpdate = omb || R.shadowMap.needsUpdate;
    Object.keys(vrai).forEach(k => { if (own[k]) gl[k] = vrai[k]; else delete gl[k]; });
    if (R.resetState) R.resetState(); else R.state.reset();
  }
  return neufs;
}
// Préchauffe ces matières dans la scène (une passe à la fois) ; la promesse est tenue quand leurs programmes sont prêts, ou au bout de 6 s
function chauffer(scene, camera, mats, env) {
  return CHAUFFE.file = CHAUFFE.file.then(() => new Promise(fin => {
    if (!chauffeOk()) return fin();
    let neufs; try { const M = typeof mats === 'function' ? mats() : mats; neufs = chauffePasse(scene, camera, M, env); CHAUFFE.bilan.push({ t: Math.round(performance.now()), mats: M.length, prog: neufs.size }); }      // bilan : lu par outils/mesurer_perf.py
    catch (e) { console.error('Préchauffage abandonné', e); CHAUFFE.ok = false; return fin(); }
    const gl = T.renderer.getContext(), t0 = performance.now();
    const voir = () => { if (performance.now() - t0 > 6000 || [...neufs].every(p => gl.getProgramParameter(p, CHAUFFE.ext.COMPLETION_STATUS_KHR))) fin(); else requestAnimationFrame(voir); };
    voir();
  }));
}
// Scène à n'afficher que prête (inspecteur, labos) : faux tant que ses programmes compilent. « cle » change quand la scène est reconstruite.
function chauffePrete(scene, camera, cle = 0) {
  const v = CHAUFFE.vus.get(scene); if (v && v.cle === cle) return v.ok;
  const e = { cle, ok: false }; CHAUFFE.vus.set(scene, e); chauffer(scene, camera, () => chauffeMats(scene)).then(() => { e.ok = true; }); return false;
}
// Atelier : au calme après le chargement, les matières des robots non affichés, des doubles atténués des leçons et de l'écorché en coupe
function chauffeAtelier() {
  if (!T.ok) return;
  if (!T.renderer.info.programs.length) { setTimeout(chauffeAtelier, 300); return; }      // pas encore de première image
  if (!chauffeOk()) return;
  chauffer(T.scene, T.camera, () => {
    const plus = [], organes = DON.pret.interieur || !donNoms('interieur').length;
    ROBOTS.forEach(R => {
      if (organes && COUPE[R.id] && !R.incomplet) coupePrep(R);      // site : organes pas encore lus, l'écorché en coupe sera compilé à sa première ouverture
      R.parts.forEach(p => { if (p.m1) plus.push([p.m1, p.o]); if (p.c0) plus.push([p.c0, p.o]); });
      if (R.kit.coupe) R.kit.coupe.extra.forEach(e => plus.push([e.c0, e.o]));
    });
    return chauffeMats(T.scene, plus);
  });
}
