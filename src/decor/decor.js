// Usine réelle (2026-12-07) : lumière et reflets d'un vrai entrepôt (HDRI), fond photographié projeté sur le sol, matières photo PBR
// (béton, carton ondulé, bois de palette, aluminium brossé, caoutchouc, tôle larmée), modèles d'atelier (Poly Haven CC0, Gazebo Fuel).
// Données : glb_decor/decor.bin (outils/modeles/faire_decor.py), lu par la couche de données (09_donnees.js) : embarqué en base64 dans le
// fichier autonome, à côté de la page dans le site ; son en-tête est recopié dans le sommaire (DONNEES.decor), lu dès la construction.
// Tout arrive en asynchrone (fetch, DecompressionStream, createImageBitmap). La lecture part pendant init3D (decorAvance), dès que les modèles
// sont lus : le décor lu avant la première image est posé tout de suite (une seule compilation des programmes d'ombrage, 09_chauffe.js) ; s'il
// arrive après (site, réseau lent), la scène s'affiche d'abord avec ses textures dessinées, puis passe à la lumière et aux matières photo.
// Sans le pack, ou sur un navigateur trop ancien, rien ne change.
// Deux paquets (2026-12-24) : le léger, celui des deux livraisons, donne la première image ; le net (site), les mêmes images à la définition que l'écran demande, les
// remplace une à une en tâche de fond (decorNet, decorNette).
// Réglages → Décor : « Usine réelle » (fond photo, murs de la halle masqués) ou « Studio clair » (la halle dessinée, le brouillard) ;
// la lumière HDRI et les matières photo restent dans les deux. ?decor=studio force le studio.
// tex : ses textures, { i : rang de leur image dans le paquet, t, doux, vide } ; net : avancement des images nettes ; octets : le paquet, gardé dans le fichier autonome (il ne s'y lit qu'une fois)
const DECOR = { ok: false, photo: true, head: null, mats: {}, wait: [], props: [], models: {}, tex: [], net: null, octets: null, relit: null, uC: { value: null }, uK: { value: 1 } };
{ try { const s = localStorage.getItem('atelier2-decor'); if (s) DECOR.photo = s === 'photo'; } catch (e) {}
  const u = new URLSearchParams(location.search).get('decor'); if (u) DECOR.photo = u !== 'studio'; }
// Réglages de la lumière, à l'œil sur captures (usine réelle) ; le studio garde ceux d'init3D
const DECOR_LUM = { hemi: 0.08, key: 0.95, rim: 0.1, fill: 0.06, expo: 0.92, robots: 1.0, fond: 0.96, fondSombre: 0.42 };

// En-tête du pack (JSON), lu de façon synchrone dans le sommaire des données : les tailles des carreaux servent dès la construction des ateliers
function decorHead() {
  if (DECOR.head !== null) return DECOR.head;
  const d = DONNEES.decor; DECOR.head = d && d.entete && DONNEES.fichiers[d.fichier] ? d.entete : false; DECOR.base = d ? d.base : 0;
  return DECOR.head;
}
const photoTile = k => ((decorHead() || {}).matieres || {})[k]?.taille || 1000;

// ---------- Matières photo répétables ----------
// Un MeshStandardMaterial ordinaire tout de suite (avec la texture dessinée d'avant si on la donne), ses cartes photo arrivent avec le pack.
// userData.tile : taille d'un carreau (mm), lue par rbox → uvWorld ; grain : fil du bois / brossage le long du plus grand côté.
const PHOTO_OF = { wood: 'bois', kraft: 'carton', brushed: 'alu' };
function photoMat(kind, o = {}) {
  const m = new THREE.MeshStandardMaterial({ color: col(o.c || '#FFFFFF'), roughness: o.r ?? 1, metalness: o.m ?? 0, map: o.map || null });
  Object.assign(m.userData, { photo: kind, tile: o.tile || photoTile(kind), grain: !!o.grain });
  if (DECOR.ok) photoApply(m); else DECOR.wait.push(m);
  return m;
}
// Une matière existante (couleur, transparence, thème jour / nuit gardés) reçoit les cartes photo de kind.
// nomap : relief et rugosité seulement (peinture thermolaquée, stratifié : « usure » n'a pas de carte de couleur).
function photoUp(m, kind, o = {}) {
  Object.assign(m.userData, { photo: kind, tile: o.tile || photoTile(kind), grain: !!o.grain, nomap: !!o.nomap });
  if (o.c) m.color.copy(col(o.c)); if (o.r !== undefined) m.roughness = o.r; if (o.m !== undefined) m.metalness = o.m;
  if (DECOR.ok) photoApply(m); else DECOR.wait.push(m);
  return m;
}
function photoApply(m) {
  const S = DECOR.mats[m.userData.photo]; if (!S) return;
  if (!m.userData.nomap) m.map = S.map || null; m.normalMap = S.normal || null; m.roughnessMap = S.arm || null; m.aoMap = S.arm || null; m.aoMapIntensity = 0.85;
  if (S.metal) m.metalnessMap = S.arm;
  m.needsUpdate = true;
}
// Coordonnées de texture « au mètre » : chaque face prend la texture à sa vraie taille (carreau de tile mm), selon l'axe de sa normale.
// off décale la texture d'une pièce à l'autre (deux planches ne montrent pas les mêmes nœuds). uv2 = uv (occlusion).
function uvWorld(g, tile, grain, off = 0) {
  const p = g.attributes.position.array, n = g.attributes.normal.array, N = p.length / 3, uv = new Float32Array(N * 2);
  g.computeBoundingBox(); const B = g.boundingBox, L = [B.max.x - B.min.x, B.max.y - B.min.y, B.max.z - B.min.z], o = (off * 0.000731) % 1;
  for (let i = 0; i < N; i++) {
    const ax = Math.abs(n[3 * i]), ay = Math.abs(n[3 * i + 1]), az = Math.abs(n[3 * i + 2]);
    let a, b; if (az >= ax && az >= ay) { a = 0; b = 1; } else if (ax >= ay) { a = 1; b = 2; } else { a = 0; b = 2; }
    if (grain && L[b] > L[a]) [a, b] = [b, a];
    uv[2 * i] = p[3 * i + a] / tile + o; uv[2 * i + 1] = p[3 * i + b] / tile + o * 1.7;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('uv2', g.attributes.uv);
  return g;
}

// ---------- Lecture du pack ----------
// Une image décodée dans une texture du décor ; adoucie, elle passe par un canevas. rendre : appelée quand la texture n'a plus besoin de l'image (envoyée à la carte graphique)
function decorPoser(e, im, rendre) {
  const b = e.doux ? decorAdoucir(im) : im;
  if (b === im) texPoser(e.t, im, e.vide, rendre); else { texPoser(e.t, b, e.vide, c => { c.width = c.height = 0; }); rendre(im); }
}
const decorImage = (buf, base, [o, l], mime, cote) => decoder('decImage', new Uint8Array(buf, base + o, l).slice(), mime, cote);
async function decorLoad() {
  const J = decorHead(); if (!J || !T.renderer || typeof createImageBitmap === 'undefined') return;
  if (decorTard()) { await chauffeApresVue(); await donLibre(); }
  const buf = await donnee(DONNEES.decor.fichier); if (DONNEES.fichiers[DONNEES.decor.fichier].b64 !== undefined) DECOR.octets = buf;
  const view = i => new Uint8Array(buf, DECOR.base + J.vues[i][0], J.vues[i][1]), aniso = Math.min(8, (T.caps && T.caps.maxAniso) || 1);
  const cote = i => i === J.fond.image ? 0 : texCote();      // machine sans marge : matières réduites, le fond photo jamais (il couvre l'écran)
  const bmp = {}, image = i => bmp[i] || (bmp[i] = decorImage(buf, DECOR.base, J.vues[J.images[i].vue], J.images[i].mime, cote(i)));
  // Une image sert parfois à deux textures : elle est rendue quand la dernière est partie, et jamais avant que tout soit lu
  const prises = []; let fini; const lu = new Promise(f => { fini = f; }), rendre = i => im => { if (--prises[i] === 0) lu.then(() => { if (!prises[i] && im.close) im.close(); }); };
  // Tout se décode hors du fil principal, dans le worker de 09_decodage.js, et part d'un coup (127 images, 54 maillages, la lumière) : les étapes
  // ci-dessous ne s'attendent pas l'une l'autre.
  const P = Object.values(J.modeles).flatMap(M => M.prims), gros = decoder('decDecor', buf, DECOR.base, J.vues, J.env, P, J.mailles); gros.catch(() => {});
  for (let i = 0; i < J.images.length; i++) { image(i).catch(() => {}); if (i % 16 === 15) await souffle(8); }
  const texCache = new Map();
  DECOR.ciel = view(J.env.vue).slice();                      // carte HDR gardée compressée (0,8 Mo) : l'image photographique en tire sa lumière (src/photo/photo.js), et le pack embarqué n'est lu qu'une fois
  const tex = (i, srgb, o = {}) => {
    if (i === undefined || i === null) return Promise.resolve(null);
    const cl = !!o.clamp, nm = !!o.nomip, an = o.aniso ?? aniso;
    const key = `${i}|${srgb ? 1 : 0}|${cl ? 1 : 0}|${nm ? 1 : 0}|${an}|${o.doux ? 1 : 0}`;
    if (texCache.has(key)) return texCache.get(key);
    prises[i] = (prises[i] || 0) + 1;
    const p = image(i).then(im => {
      const t = new THREE.Texture(); t.flipY = false; t.encoding = srgb ? THREE.sRGBEncoding : THREE.LinearEncoding;
      t.wrapS = t.wrapT = cl ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = an;
      if (nm) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
      if (o.relief) Object.assign(t, texCanaux('pentes'));      // relief : deux canaux, le programme refait le troisième (09_scene.js)
      const e = { i, t, doux: !!o.doux, vide: texVide(o.relief ? '#8080ff' : srgb ? '#808080' : '#ffff00') }; DECOR.tex.push(e); decorPoser(e, im, rendre(i)); return t;
    });
    texCache.set(key, p); return p;
  };
  // Lumière : HDRI déjà tournée pour Z en haut (plans R, G, B, E) → PMREM
  { const E = J.env, d = (await gros).env;
    const t = new THREE.DataTexture(d, E.w, E.h, THREE.RGBAFormat, THREE.UnsignedByteType); Object.assign(t, { encoding: THREE.RGBEEncoding, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter, generateMipmaps: false, flipY: false }); t.needsUpdate = true;
    // programmes de la conversion compilés en parallèle d'abord (chauffeReflets, 09_chauffe.js), puis la carte est rendue
    const para = typeof chauffeReflets === 'function' && chauffeOk(); if (para) await chauffeReflets(pm => pm.fromEquirectangular(t));
    const pm = para ? chauffeGenerateur() : new THREE.PMREMGenerator(T.renderer); if (!para) pm.compileEquirectangularShader();
    try { DECOR.env = pm.fromEquirectangular(t).texture; } finally { pm.dispose(); t.dispose(); if (para) chauffeRefletsFin(); } }
  // Matières répétables, grain des ateliers, fond
  await Promise.all(Object.entries(J.matieres).map(async ([k, e]) => { DECOR.mats[k] = { map: await tex(e.map, true), normal: await tex(e.normal, false, { relief: true }), arm: await tex(e.arm), metal: !!e.metal, taille: e.taille }; }));
  if (J.grain !== undefined) { const g = wkGrain(); g.image = await image(J.grain); g.flipY = false; g.needsUpdate = true; }
  DECOR.fondTex = await tex(J.fond.image, false, { clamp: false, nomip: true, aniso: 1 }); DECOR.fond = J.fond;
  // Modèles : un groupe de maillages par modèle (géométries et matières partagées entre les exemplaires)
  await Promise.all(Object.entries(J.modeles).map(async ([nom, M]) => {
    const mats = await Promise.all(M.mats.map(async e => {
      const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(e.c[0], e.c[1], e.c[2]), roughness: e.r, metalness: e.m });   // couleurs glTF : déjà linéaires
      if (DECOR_DOUX.has(nom) && !e.blend) { const g = m.color.r * 0.2126 + m.color.g * 0.7152 + m.color.b * 0.0722; m.color.lerp(new THREE.Color(g, g, g), 1 - DECOR_DOUCEUR); }
      m.map = await tex(e.map, true, { doux: DECOR_DOUX.has(nom) && !e.alphaTest && !e.blend }); m.normalMap = await tex(e.normal, false, { relief: true });
      const arm = await tex(e.arm); if (arm && e.mrOk) { m.roughnessMap = arm; m.metalnessMap = arm; }
      if (e.ao !== undefined) m.aoMap = await tex(e.ao); else if (arm && e.aoOk) m.aoMap = arm;
      if (e.alphaTest) m.alphaTest = e.alphaTest; if (e.blend) { m.transparent = true; m.depthWrite = false; } if (e.double) m.side = THREE.DoubleSide;
      if (e.c[3] < 1) { m.transparent = true; m.opacity = e.c[3]; }
      return m;
    }));
    const parts = await Promise.all(M.prims.map(async p => {
      const d = (await gros).prims[P.indexOf(p)], g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(d.nor, 3, true));
      g.setAttribute('uv', new THREE.BufferAttribute(d.uv, 2)); g.setAttribute('uv2', g.attributes.uv); g.setIndex(new THREE.BufferAttribute(d.ix, 1));
      g.boundingSphere = new THREE.Sphere(V3(...d.sphere.slice(0, 3)), d.sphere[3]);
      return { g, m: mats[p.mat] };
    }));
    DECOR.models[nom] = { parts, dim: M.dim };
  }));
  fini(); TEX_RELIRE.add(() => { DECOR.relit = decorRelire().catch(e => console.warn('Décor non relu :', e)); });
  await DECOR.scene;                                        // la halle est construite (decorStart, à la fin d'init3D)
  // La main est rendue entre les étapes tant que rien ne se voit (tout est construit caché). Puis tout est posé d'un bloc : aucune image ne doit
  // montrer un décor à moitié appliqué.
  const pause = () => typeof souffle === 'function' ? souffle(8) : null;
  await pause(); decorFond(false); await pause(); decorProps(false); await pause();
  // Première image déjà décidée : les programmes du décor sont compilés en tâche de fond avant qu'il s'affiche. Sinon il est posé tout de suite, et
  // la première image est préparée avec lui (chauffeDepart).
  if (typeof chauffer === 'function' && !CHAUFFE.depart && !(typeof INSP !== 'undefined' && INSP.on)) {
    while (T.ok && !(T.renderer.info.programs && T.renderer.info.programs.length)) await new Promise(r => requestAnimationFrame(r));
    if (chauffeOk() && !(typeof INSP !== 'undefined' && INSP.on)) {
      const waitSet = new Set(DECOR.wait), waitClone = new Map();
      const cloneWait = m => { let c = waitClone.get(m); if (!c) { c = m.clone(); photoApply(c); waitClone.set(m, c); } return c; };
      await chauffer(T.scene, T.camera, () => {
        const plus = [], defO = { castShadow: true, receiveShadow: true };
        T.scene.traverse(o => { const m = o.material; if (m && !Array.isArray(m) && waitSet.has(m)) plus.push([cloneWait(m), o]); });
        DECOR.wait.forEach(m => { if (!waitClone.has(m)) plus.push([cloneWait(m), defO]); });
        return chauffeMats(T.scene, plus);
      }, DECOR.env);
      // ses textures partent une à une vers la carte graphique, au lieu d'arriver toutes dans l'image qui le montre
      const L = Object.values(DECOR.mats).flatMap(m => [m.map, m.normal, m.arm]).concat(DECOR.fondTex, T.qs.leger ? [] : Object.values(DECOR.models).flatMap(M => M.parts.flatMap(({ m }) => [m.map, m.normalMap, m.roughnessMap, m.aoMap])));
      await chauffeTextures([...new Set(L.filter(Boolean))].map(t => ({ t })));
    }
  }
  DECOR.ok = true;
  DECOR.wait.forEach(photoApply); DECOR.wait = [];
  decorEnv(); decorUpgrade(); decorMode();
  if (DECOR.propsG) DECOR.propsG.visible = true;
  if (CHAUFFE.depart) await pause();
  if (typeof postesReady === 'function') postesReady();      // modèles réels attendus par les postes (src/postes/stations.js)
}

// ---------- Images nettes (site) ----------
// Le paquet léger montre des images de 128 à 1024 points : agrandies, cartons, fûts et chariot élévateur sont flous. Leurs images nettes (decor_net.bin, faire_decor.py)
// sont lues en dernier par la tâche de fond (donFondSuite), donc après tout ce qui sert à travailler, et posées une à une, une par image dessinée. Pas sur une machine sans
// marge (texCote), ni en rendu allégé, ni sur un téléphone (elles ne s'y verraient pas), ni si le navigateur économise les données. Puce intégrée : 1024 points au plus, sa mémoire est
// celle de l'ordinateur. Rend le nom du fichier s'il reste des images à poser.
function decorNet() {
  const N = DONNEES.decor && DONNEES.decor.net, c = navigator.connection;
  return N && DECOR.ok && !(DECOR.net && DECOR.net.fait) && !texCote() && !(T.qs && T.qs.leger) && !T.machine.mobile && !(c && c.saveData) ? N.fichier : null;
}
async function decorNette() {
  const N = DONNEES.decor.net, D = DECOR.net || (DECOR.net = { n: 0, fait: false, av: null }), buf = DON.images.get(N.fichier), cote = T.machine.classe === 'forte' ? 0 : 1024;
  if (T.perdu) { await new Promise(f => setTimeout(f, 500)); return; }
  await DECOR.relit;
  // La prochaine image plus nette que celle en place : { L : ses textures, p : l'image, en cours de décodage }
  const suivante = () => {
    for (let e; (e = N.images[D.n]); ) {
      D.n++; const L = DECOR.tex.filter(x => x.i === e.i && x.t.cote < Math.min(e.cote, cote || e.cote));
      if (L.length) { const p = decorImage(buf, N.base, N.vues[e.vue], e.mime, cote); p.catch(() => {}); return { L, p }; }
    }
    return null;
  };
  const S = D.av || suivante(); if (!S) { D.fait = true; DON.images.delete(N.fichier); return; }
  D.av = suivante(); const im = await S.p; let n = S.L.length;
  await donPasses(1);                                       // une par image dessinée : l'envoi d'une image de 2048 points prend quelques millisecondes
  S.L.forEach(x => { decorPoser(x, im, () => { if (--n === 0 && im.close) im.close(); }); if (!T.perdu) T.renderer.initTexture(x.t); });
  if (T.reg) T.reg.ign = Math.max(T.reg.ign, 2); REPOS.t = performance.now();
}
// Carte graphique perdue puis rendue : les images rendues sont relues dans le paquet (embarqué, ou gardé par le cache du navigateur), puis les nettes reprennent
async function decorRelire() {
  const J = DECOR.head, buf = DECOR.octets || await donnee(DONNEES.decor.fichier), R = new Map(); DECOR.tex.forEach(e => { if (!R.has(e.i)) R.set(e.i, []); R.get(e.i).push(e); });
  for (const [i, L] of R) {
    const im = await decorImage(buf, DECOR.base, J.vues[J.images[i].vue], J.images[i].mime, i === J.fond.image ? 0 : texCote()); let n = L.length;
    L.forEach(e => decorPoser(e, im, () => { if (--n === 0 && im.close) im.close(); }));
  }
  REPOS.t = performance.now();
  if (DECOR.net) { if (DECOR.net.fait) delete DON.F[DONNEES.decor.net.fichier]; DECOR.net = null; donneesFond(); }
}

// ---------- Lumière : la HDRI de l'entrepôt pour tout (décor par scene.environment, robots par leur envMap) ----------
function decorEnv() {
  const e = DECOR.env; if (!e) return;
  T.scene.environment = e;
  const mats = [...GLB.mats, ...GLB.mats.map(m => GLB.dim.get(m)), ...Object.values(T.M || {}), ...Object.values(T.MD || {})];
  mats.forEach(m => { if (!m || !('envMap' in m)) return; m.envMap = e; if (m.userData.envK === undefined) m.userData.envK = m.envMapIntensity ?? 1; m.envMapIntensity = m.userData.envK * DECOR_LUM.robots; m.needsUpdate = true; });
  T.envR = e; T.envRK = DECOR_LUM.robots;                 // une matière créée plus tard (robot ou organe lu à la demande : robotEnvMat) prend la même intensité
}

// ---------- Fond : la photo de l'entrepôt sur un dôme dont le bas est aplati en sol (projection depuis le point de prise de vue) ----------
const DECOR_GLSL = `
	vec3 decorFond( vec3 w ) {
		vec3 d = normalize( w - fC ); float az = atan( d.y, d.x ) + fLacet, el = asin( clamp( d.z, -1.0, 1.0 ) );
		return texture2D( fMap, vec2( fract( 0.5 - az * 0.15915494 ), 0.5 + el * 0.31830989 ) ).rgb * fK;
	}`;
function decorUniforms() { return { fMap: { value: DECOR.fondTex }, fC: DECOR.uC, fK: DECOR.uK, fLacet: { value: DECOR.fond.lacet } }; }
// Sans carte graphique (classe « logiciel »), le sol remplit l'écran et coûtait à lui seul un tiers de l'image. Il est plat : ciel, reflets diffus et lampes y sont les mêmes
// partout, calculés une fois par sommet ; il ne reste par pixel que la couleur du béton, l'ombre et la photo (au-delà de 7,5 m, la photo seule). Choisi avant la
// première image (reflet rasant du béton : 0,026 + 0,18 (1 − cos θ)⁵, ajusté sur la matière complète, écart moyen sous 4/255 dans toutes les vues), et pas si l'on a demandé « haute » ou « ultra » : aucun programme d'ombrage recompilé en changeant de palier.
const decorLeger = () => !!T.machine && T.machine.classe === 'logiciel' && T.quality !== 'haute' && T.quality !== 'ultra';
function decorSolSimple() {
  const c = col('#E9E7E3'), U = THREE.UniformsUtils.merge([THREE.UniformsLib.lights]);
  Object.assign(U, decorUniforms(), { fR: { value: new THREE.Vector2(3200, 7500) }, sCol: { value: c }, sMap: { value: DECOR.mats.beton.map }, sEnv: { value: DECOR.env } });
  const m = new THREE.ShaderMaterial({ uniforms: U, lights: true, fog: false,
    vertexShader: `#define ENVMAP_TYPE_CUBE_UV
#define SOL_SOMMETS
#include <common>
#include <encodings_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_vertex>
vec4 envMapTexelToLinear( vec4 v ) { return RGBEToLinear( v ); }
#include <cube_uv_reflection_fragment>
uniform sampler2D sEnv; varying vec3 vFw, vA, vK; varying vec2 vS;
void main() {
	#include <beginnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	vec3 n = normalize( transformedNormal ); vFw = worldPosition.xyz; vS = uv; vK = vec3( 0.0 );
	vA = textureCubeUV( sEnv, vec3( 0.0, 0.0, 1.0 ), 1.0 ).rgb;
	#if NUM_HEMI_LIGHTS > 0
	vA += mix( hemisphereLights[ 0 ].groundColor, hemisphereLights[ 0 ].skyColor, 0.5 + 0.5 * dot( n, hemisphereLights[ 0 ].direction ) );
	#endif
	#if NUM_DIR_LIGHTS > 0
	vK = directionalLights[ 0 ].color * saturate( dot( n, directionalLights[ 0 ].direction ) );
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) { vA += directionalLights[ i ].color * saturate( dot( n, directionalLights[ i ].direction ) ); }
	#pragma unroll_loop_end
	vA -= vK;
	#endif
}`,
    fragmentShader: `#include <common>
#include <packing>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
uniform sampler2D fMap, sMap; uniform vec3 fC, sCol; uniform float fK, fLacet; uniform vec2 fR; varying vec3 vFw, vA, vK; varying vec2 vS;` + DECOR_GLSL + `
void main() {
	float f = smoothstep( fR.x, fR.y, length( vFw.xy - fC.xy ) );
	vec3 b = sRGBToLinear( texture2D( sMap, vS ) ).rgb * sCol; float r = 1.0 - ( cameraPosition.z - vFw.z ) / distance( cameraPosition, vFw ), r2 = r * r;
	gl_FragColor = vec4( f < 1.0 ? ( b + 0.026 + 0.18 * r2 * r2 * r ) * ( vA + vK * getShadowMask() ) : vec3( 0.0 ), 1.0 );
	#include <tonemapping_fragment>
	#include <encodings_fragment>
	if ( f > 0.0 ) gl_FragColor.rgb = mix( gl_FragColor.rgb, decorFond( vFw ), f );
}` });
  m.color = c; return m;
}
function decorFond(vis = true) {
  const F = DECOR.fond, h = F.hauteur, R = F.rayon, g = new THREE.SphereGeometry(R, 128, 64).rotateX(Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getZ(i) < -h) p.setZ(i, -h - 4);                     // sous l'horizon de l'appareil : le sol de l'entrepôt, à plat
  DECOR.uC.value = new THREE.Vector3(0, 0, h);
  const m = new THREE.ShaderMaterial({ uniforms: decorUniforms(), side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vW;\nvoid main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform sampler2D fMap; uniform vec3 fC; uniform float fK, fLacet; varying vec3 vW;' + DECOR_GLSL + '\nvoid main() { gl_FragColor = vec4( decorFond( vW ), 1.0 ); }' });
  const dome = at(new THREE.Mesh(g, m), 0, 0, h); dome.frustumCulled = false; dome.renderOrder = -10; dome.visible = vis; T.hall.add(dome); DECOR.dome = dome;
  // Sol en béton photo autour des cellules, qui se fond dans le sol de la photo entre 3,2 et 7,5 m du robot
  const simple = decorLeger(), sm = simple ? decorSolSimple() : photoMat('beton', { c: '#E9E7E3' }), sol = new THREE.Mesh(uvWorld(new THREE.CircleGeometry(R * 0.6, 96), photoTile('beton')), sm);
  if (!simple && !DECOR.ok && DECOR.mats.beton) { photoApply(sm); const idx = DECOR.wait.indexOf(sm); if (idx >= 0) DECOR.wait.splice(idx, 1); }
  if (!simple) sm.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, decorUniforms(), { fR: { value: new THREE.Vector2(3200, 7500) } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFw;').replace('#include <project_vertex>', '#include <project_vertex>\n\tvFw = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFw; uniform sampler2D fMap; uniform vec3 fC; uniform float fK, fLacet; uniform vec2 fR;' + DECOR_GLSL)
      .replace('#include <encodings_fragment>', '#include <encodings_fragment>\n\tgl_FragColor.rgb = mix( gl_FragColor.rgb, decorFond( vFw ), smoothstep( fR.x, fR.y, length( vFw.xy - fC.xy ) ) );');
  };
  if (!simple) sm.customProgramCacheKey = () => 'decor-sol';
  sol.receiveShadow = true; sol.position.z = -0.6; sol.visible = vis; T.hall.add(sol); DECOR.sol = sol;
  (T.surf = T.surf || []).push({ m: sm, day: sm.color.clone(), night: col('#6A6C70') });
}

// ---------- Accessoires d'atelier autour des cellules (repère de la halle : robot à l'origine, sol en z = 0) ----------
// Les vues par défaut regardent depuis (+x, −y) : le fond est vers (−x, +y). Rien à moins de 2 m de l'origine (cellules, pupitres, armoires).
// [modèle, x, y, rotation autour de Z (°), z, options] ; options : k, échelle (un nombre, ou [x, y, z]) ; c, teinte ; plat, couché sur le flanc, l'axe z du modèle vers −y et relevé de tant de
// degrés du côté du manche (outils à main : modélisés debout). Aucune emprise n'en coupe une autre ; hauteurs mesurées : palette 145, plateau de la desserte 901.
const DECOR_PLACES = [
  ['rack_palettes', -3400, 1300, 90], ['palette', -3400, 1240, 90], ['carton', -3590, 880, 4, 145, { k: 1.12, c: '#F2E6D6' }], ['carton', -3158, 930, 93, 145, { k: [1, 0.8, 0.78], c: '#D9CBB8' }],
  ['carton', -3578, 1500, 182, 145, { k: [1.05, 1.1, 0.9] }], ['carton', -3140, 1480, 87, 145, { k: [1.1, 0.82, 1.05], c: '#E6D4BC' }], ['carton', -3550, 940, 97, 526, { k: [0.8, 0.9, 0.7], c: '#EFE3D2' }],
  ['etagere', 430, 3650, 180], ['bac', -120, 3560, 180, 0], ['etagere_etroite', 1960, 4050, 180],
  ['chariot_elevateur', -1960, 3560, -163], ['fut_bleu', -3800, 3060, 0], ['fut_bleu', -3170, 3000, 40], ['fut', -3490, 3520, 0],
  ['palette', 2700, 2950, 5], ['palette', 2700, 2950, 2, 145], ['carton', 2440, 2700, 3, 290, { k: 1.1, c: '#EADBC6' }], ['carton', 2950, 2690, 92, 290, { k: [1.05, 1.02, 0.86], c: '#D8C8B2' }],
  ['carton', 2450, 3230, 181, 290, { k: [1.02, 0.9, 1] }], ['carton', 2930, 3200, 268, 290, { k: [1.15, 1, 0.94], c: '#F0E4D4' }], ['carton', 2470, 2730, 186, 664, { k: [0.82, 0.86, 0.72], c: '#E0D0BA' }],
  ['transpalette', 1500, 2560, 20], ['diable', 3650, 2250, -30],
  ['servante', 2450, 1500, -90], ['chariot_outils', -2700, -790, 90], ['multimetre', -2820, -1120, 72, 901], ['visseuse', -2850, -620, 205, 901], ['burette', -2880, -410, 25, 901], ['metre', -2560, -870, 118, 901],
  ['cle', -2570, -690, 62, 901, { plat: 0.4 }], ['tournevis', -2490, -540, 101, 901, { plat: 2.9 }], ['pince', -2600, -430, 140, 901, { plat: 0.4 }],
  ['armoire_elec', 3700, 3750, 215], ['coffret', -3460, -1950, 90], ['rack_use', -3350, -2800, 90], ['poste_soudure', -2300, -2150, 50],
  ['extincteur', -1500, -2450, 30], ['panneau_sol', 3000, 600, -60], ['chariot', 300, -3300, 0],
];
// Accessoires aux couleurs vives (chariot orange, fûts rouges, bacs) : ils attiraient l'œil autant que le robot. Leur image est adoucie une fois, à la
// lecture (saturation DECOR_DOUCEUR) ; elle sert ainsi à la scène et à l'image photographique. Sans filtre de canevas (Safari), l'image reste telle quelle.
const DECOR_DOUX = new Set(['chariot_elevateur', 'fut', 'fut_bleu', 'bac', 'extincteur', 'etagere', 'etagere_etroite', 'rack_palettes', 'chariot_outils', 'transpalette']), DECOR_DOUCEUR = 0.42;
function decorAdoucir(im) {
  try {
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); if (!x || !('filter' in x)) return im;
    x.filter = 'saturate(' + DECOR_DOUCEUR + ') brightness(0.94)'; x.drawImage(im, 0, 0); return c;
  } catch (e) { return im; }
}
// Ombre de contact : un carré flou (écart type 14 points), calculé et non dessiné avec le filtre des canevas, que Safari n'active pas. Le flou d'un carré est le produit de deux dégradés,
// un par axe : f[i], la part de la gaussienne centrée en i qui tombe dans le carré.
function contactTex() {
  if (DECOR.ctex) return DECOR.ctex;
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), im = x.createImageData(S, S), f = new Float64Array(S);
  for (let i = 0; i < S; i++) for (let j = 26; j < S - 26; j++) f[i] += Math.exp(-0.5 * ((i - j) / 14) ** 2) / (14 * Math.sqrt(2 * Math.PI));
  for (let k = 0; k < S * S; k++) im.data.set([16, 18, 20, Math.round(255 * 0.62 * f[k % S] * f[k / S | 0])], 4 * k);
  x.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); return DECOR.ctex = t;
}
function decorProps(vis = true) {
  const G = parcoursVisible(new THREE.Group()); G.visible = vis; T.hall.add(G); DECOR.propsG = G;
  const cm = new THREE.MeshBasicMaterial({ map: contactTex(), transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const cgeo = new THREE.PlaneGeometry(1, 1), teintes = new Map(), teinte = (m, c) => { const k = m.uuid + c; if (!teintes.has(k)) { const t = m.clone(); t.color.multiply(col(c)); teintes.set(k, t); } return teintes.get(k); };      // mêmes images, même programme d'ombrage
  DECOR_PLACES.forEach(([nom, x, y, rz, z = 0, o = {}]) => {
    const M = DECOR.models[nom]; if (!M) return;
    const g = new THREE.Group(), corps = new THREE.Group(); g.add(corps); M.parts.forEach(({ g: geo, m }) => { const me = new THREE.Mesh(geo, o.c ? teinte(m, o.c) : m); me.castShadow = me.receiveShadow = true; corps.add(me); });
    if (o.k) corps.scale.set(...(Array.isArray(o.k) ? o.k : [o.k, o.k, o.k]));
    if (o.plat) {                                                                                // couché : posé sur son point le plus bas, centré sur sa longueur
      const a = (90 + o.plat) * DEG, s = Math.sin(a), c = Math.cos(a); let bas = Infinity;
      M.parts.forEach(({ g: geo }) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) bas = Math.min(bas, p.getY(i) * s + p.getZ(i) * c); });
      corps.rotation.x = a; corps.position.set(0, M.dim[2] / 2, -bas);
    }
    if (!z) { const [a, b] = M.dim, s = at(new THREE.Mesh(cgeo, cm), 0, 0, 0.9); s.scale.set(a * 1.5 + 160, b * 1.5 + 160, 1); s.renderOrder = 1; g.add(s); }   // ombre de contact
    g.position.set(x, y, z); g.rotation.z = rz * DEG; G.add(g); g.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(g); box.translate(V3(0, 0, -T.hall.position.z));   // boîte dans le repère de la halle
    g.traverse(o => { o.updateMatrix(); o.matrixAutoUpdate = false; });                          // rien n'y bouge
    // pile : ce qui est posé sur un autre accessoire (z > 0) disparaît et revient avec lui (decorVis)
    const bas = z ? DECOR.props.filter(p => x > p.box.min.x && x < p.box.max.x && y > p.box.min.y && y < p.box.max.y && p.box.max.z > z - 40).pop() : null, p = { g, box, pile: bas ? bas.pile : [] };
    p.pile.push(p); DECOR.props.push(p);
  });
}
// Maillages à matière photo construits sans coordonnées « au mètre » (plateaux extrudés, boîtes du décor, pupitres…) : on les leur donne
// (copie de la géométrie : celles du cache restent intactes). Appelé à l'arrivée du pack et à chaque atelier construit (wkScene).
function decorUpgrade() {
  if (!DECOR.ok) return;
  T.scene.traverse(o => {
    if (!o.isMesh || o.userData.uvw) return;
    const m = o.material; if (!m || Array.isArray(m) || !m.userData.photo) return;
    o.userData.uvw = true;
    if (!o.geometry.attributes.uv2 && o.geometry.attributes.normal) o.geometry = uvWorld(o.geometry.clone(), m.userData.tile, m.userData.grain, o.position.x + 0.37 * o.position.y + 0.61 * o.position.z);
  });
}

// ---------- Usine réelle / studio clair ----------
function decorMode() {
  if (!T.ok) return;
  const ph = DECOR.ok && DECOR.photo, L0 = T.decorL0, H = T.hallG;
  if (DECOR.dome) DECOR.dome.visible = ph; if (DECOR.sol) DECOR.sol.visible = ph;
  if (H && H.floor) H.floor.visible = !ph; if (T.horizon) T.horizon.visible = !ph;
  T.scene.fog = ph ? null : L0.fog;
  T.hemi.intensity = ph ? DECOR_LUM.hemi : L0.hemi; T.key.intensity = ph ? DECOR_LUM.key : L0.key;
  T.rim.intensity = ph ? DECOR_LUM.rim : L0.rim; T.fill.intensity = ph ? DECOR_LUM.fill : L0.fill;
  T.renderer.toneMappingExposure = ph ? DECOR_LUM.expo : L0.expo;
  if (DECOR.ink !== ph) { DECOR.ink = ph; ROBOTS.forEach(R => { if (R.gridMat.map) R.gridMat.map.dispose(); R.gridMat.map = gridTexture(CELL[R.id]); R.gridMat.needsUpdate = true; }); }
  decorTheme();
  const b = document.getElementById('decorbtn'); if (b) { b.setAttribute('aria-pressed', DECOR.photo ? 'true' : 'false'); b.textContent = DECOR.photo ? 'Usine réelle' : 'Studio clair'; }
}
// Encre du quadrillage : sur l'inox, le béton ou le stratifié photo, celle du studio (22 % d'opacité) ne se lit plus
function decorInk() { return DECOR.ok && DECOR.photo ? (theme === 'dark' ? 'rgba(255,255,255,.45)' : 'rgba(16,18,21,.55)') : tok('--grid'); }
function decorTheme() { DECOR.uK.value = theme === 'dark' ? DECOR_LUM.fondSombre : DECOR_LUM.fond; }
// À chaque image (hallVis) : murs de la halle masqués devant la photo, centre de projection du fond, accessoires entre la caméra et le robot masqués
const _dc = new THREE.Vector3(), _dt = new THREE.Vector3(), _dv = { ok: false, x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, hz: 0, ph: false };
function decorVis() {
  if (!DECOR.ok) return;
  const H = T.hallG, z = T.hall.position.z, cp = T.camera.position, ct = T.controls.target;
  if (DECOR.photo && H) { H.walls.forEach(w => { w.g.visible = false; }); H.ceil.visible = false; }
  if (_dv.ok && _dv.x === cp.x && _dv.y === cp.y && _dv.z === cp.z && _dv.tx === ct.x && _dv.ty === ct.y && _dv.tz === ct.z && _dv.hz === z && _dv.ph === DECOR.photo) return;
  _dv.ok = true; _dv.x = cp.x; _dv.y = cp.y; _dv.z = cp.z; _dv.tx = ct.x; _dv.ty = ct.y; _dv.tz = ct.z; _dv.hz = z; _dv.ph = DECOR.photo;
  if (DECOR.uC.value) DECOR.uC.value.set(0, 0, z + DECOR.fond.hauteur);
  _dc.copy(cp); _dc.z -= z; _dt.copy(ct); _dt.z -= z;
  const devant = p => p.box.containsPoint(_dc) || segBox(_dc, _dt.x, _dt.y, _dt.z, p.box);
  DECOR.props.forEach(p => { if (p.pile[0] !== p) return; const v = !p.pile.some(devant); p.pile.forEach(q => { q.g.visible = v; }); });
}
// Lecture du pack lancée par init3D dès que les modèles sont lus, pendant la construction des robots (sans la scène : decorLoad l'attend pour poser le décor)
// Machine lente (rendu logiciel, petite carte graphique) : le décor réel (5,6 Mo, 127 images) n'est lu, décodé et posé qu'après la première image. La
// halle dessinée en code est là en attendant, comme sur un réseau lent.
const decorTard = () => !!T.machine && (T.machine.classe === 'logiciel' || T.machine.classe === 'faible');
function decorAvance() {
  if (DECOR.fini || !decorHead()) return;
  DECOR.scene = new Promise(f => { DECOR.pose = f; });
  DECOR.fini = decorLoad().catch(e => console.error('Décor réaliste illisible', e)).then(() => { DECOR.fait = true; });
}
// Le décor est-il lu, ou sur le point de l'être ? Fichier autonome : il est dans la page. Site : quand tous ses octets sont arrivés (sur un réseau
// lent, la première image ne l'attend pas).
function decorProche() {
  if (decorTard()) return false;
  const d = DONNEES.decor, f = d && DONNEES.fichiers[d.fichier];
  return !!(DECOR.fini && !DECOR.fait && f && (f.b64 !== undefined || (DON.recu[d.fichier] || 0) >= f.octets));
}
function decorStart() {
  if (!T.ok) return;
  T.decorL0 = { hemi: T.hemi.intensity, key: T.key.intensity, rim: T.rim.intensity, fill: T.fill.intensity, expo: T.renderer.toneMappingExposure, fog: T.scene.fog };
  const b = document.getElementById('decorbtn');
  if (b) b.addEventListener('click', () => { DECOR.photo = !DECOR.photo; memoriser('atelier2-decor', DECOR.photo ? 'photo' : 'studio'); decorMode(); });
  const fin = () => setTimeout(chauffeAtelier, 400);         // scène dans son état final : programmes d'ombrage des autres robots et de l'écorché, en tâche de fond (09_chauffe.js)
  if (!decorHead()) { if (b) b.disabled = true; fin(); return; }
  // Usine réelle attendue : pas de brouillard dès la première image. Sinon chaque programme d'ombrage est compilé deux fois de suite,
  // avec le brouillard du studio puis sans (≈ 3 s de gel au chargement) ; il revient si le décor ne se lit pas.
  if (DECOR.photo) T.scene.fog = null;
  decorAvance(); DECOR.pose();
  DECOR.fini.then(() => { if (!DECOR.ok) T.scene.fog = T.decorL0.fog; fin(); });
}
