// ---------- Le moteur en 3D : lecture de moteur.bin (fabriquer.py), matières, vues, repères. Tout suit l'état M du calcul. ----------
// Repère : axe du moteur = z, bout d'arbre vers +z (vers nous dans la vue de face), haut = y, unité = 1 cm. Un angle a de la coupe 2D (sens horaire) devient −a.
// D3 : q, fl, ec = quart enlevé, flasque écarté, éclaté (0 à 1) ; P = formes, M = matières, el = noms affichés, sale = la vue a changé
const D3 = { pret: false, vue: 'ouvert', noms: true, yaw: 0, pit: 0, zoom: 1, w: 0, h: 0, q: 1, fl: 1, ec: 0, main: false, sale: true, P: {}, M: {}, el: [], nq: 0, n: 0, dpr: 0 };
const ROUGE = '#C8322B', PALE = '#F2B3AD', JAUNE = '#FFD43B', V3 = (x, y, z) => new THREE.Vector3(x, y, z), lin = c => new THREE.Color(c).convertSRGBToLinear();
const pol3 = (r, t, z) => V3(r * Math.cos(t), r * Math.sin(t), z), Q1 = 125 * RAD, Q2 = 215 * RAD, ZT = 7;      // quart enlevé ; demi-longueur du paquet de tôles
// Chaque vue : direction du regard (degrés), point visé, demi-hauteur et demi-largeur à cadrer (cm), plan des repères (flèche du champ, aiguille du rotor)
const VUES = {
  ouvert: { yaw: 30, pit: 16, but: [-.6, -.5, 1.8], H: 17.6, L: 21, zr: 15.6, q: 1, fl: 1, ec: 0 },
  face: { yaw: 0, pit: 0, but: [0, 2.1, 7], H: 15.9, L: 13.2, zr: 7.75, q: 0, fl: 1, ec: 0 },
  ferme: { yaw: 40, pit: 19, but: [.4, 0, 1.6], H: 17.6, L: 22.5, zr: 17.9, q: 0, fl: 0, ec: 0 },
  eclate: { yaw: 40, pit: 30, but: [.6, -1.5, 10], H: 25, L: 34, zr: 0, q: 0, fl: 0, ec: 1 },
};
const ECLATE = { flasque: 29, capot: -14, ventilateur: -8, roulement_ar: 14, rotor: 19, roulement_av: 22 };

// ---------- Lecture ----------
async function litModele(b64) {
  const s = atob(b64), z = new Uint8Array(s.length); for (let i = 0; i < z.length; i++) z[i] = s.charCodeAt(i);
  const buf = await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const L = new DataView(buf).getUint32(0, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, L)));
  const B = new Uint8Array(buf), cumul = (o, n) => { const r = new Uint16Array(n); for (let i = 0, v = 0; i < n; i++) r[i] = v = v + B[o + i] + 256 * B[o + n + i] & 65535; return r; };      // écarts → valeurs
  for (const q of J) {
    const n = q.v, o = 4 + L + q.o, P = cumul(o, 3 * n), O = new Int8Array(buf, o + 6 * n, 2 * n), C1 = new Uint8Array(buf, o + 8 * n, n), T1 = cumul(o + 9 * n, 3 * q.t);
    const p = new Float32Array(3 * n), m = new Float32Array(3 * n);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) p[3 * i + k] = q.a[k] + (q.b[k] - q.a[k]) * P[k * n + i] / 65535;
      let x = O[i] / 127, y = O[n + i] / 127; const w = 1 - Math.abs(x) - Math.abs(y); if (w < 0) { const u = (1 - Math.abs(y)) * (x < 0 ? -1 : 1); y = (1 - Math.abs(x)) * (y < 0 ? -1 : 1); x = u; }
      const l = Math.hypot(x, y, w); m[3 * i] = x / l; m[3 * i + 1] = y / l; m[3 * i + 2] = w / l;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m, 3)); g.setAttribute('clarte', new THREE.BufferAttribute(C1, 1, true));
    g.setIndex(new THREE.BufferAttribute(T1, 1)); q.g.forEach(([, a, c], i) => g.addGroup(a, c, i)); g.computeBoundingSphere(); g.computeBoundingBox(); D3.P[q.n] = { g, m: q.g.map(x => x[0]) };
  }
}

// ---------- Matières : finitions et grains de l'atelier (ORG_FINI, L3_FINI, grainer), réécrits en court ----------
// F : réflectance d'un métal (linéaire) ; c : couleur d'une peinture ; r : rugosité ; g : grain ('toles' : une raie par tôle ; 'fil' : brins ; 'tour' : bandes de tournage ; 'peau' : fonderie peinte)
const FINI = {
  peinture: { c: '#59626B', r: .46, m: 0, e: 1.1, g: 'peau' }, fonte: { c: '#8F969C', r: .6, m: .3, e: .9, g: 'peau' }, section: { F: [.84, .845, .85], r: .36, m: 1, e: 1, g: 'fraise' },
  alu: { F: [.68, .685, .695], r: .34, m: 1, e: 1, g: 'tour' }, acier: { F: [.56, .555, .55], r: .24, m: 1, e: 1, g: 'tour' }, vis: { F: [.6, .62, .65], r: .32, m: 1, e: 1 }, laiton: { F: [.86, .74, .42], r: .3, m: 1, e: 1 },
  plastique: { c: '#2E3338', r: .5, m: 0, e: 1.3 }, toles: { F: [.27, .28, .3], r: .46, m: 1, e: 1, g: 'toles' }, toles_s: { F: [.4, .41, .43], r: .44, m: 1, e: 1, g: 'toles' },
  cuivre: { F: [.76, .36, .19], r: .33, m: 1, e: 1, g: 'tour' }, barre: { F: [.76, .36, .19], r: .3, m: 1, e: 1 }, isolant: { c: '#EDE6D6', r: .75, m: 0, e: .8 }, frette: { c: '#F1EEE6', r: .8, m: 0, e: .7 },
};
const PHASE3 = { U: '#1668F5', V: '#E8590C', W: '#0E9F6E' };
const GRAINS = {
  toles: 'float u = p.z / .11, k = 1. - smoothstep(.35, .9, fwidth(u)); float t = bruit(vec3(floor(u) * 7.3, 3.5, .5)) * k + bruit(vec3(floor(p.z / .55) * 5.1, 8.5, .5)) * .55; diffuseColor.rgb *= .82 + .34 * t; relief = k * .012 * (1. - pow(abs(fract(u) * 2. - 1.), 8.));',
  fil: 'float t0 = smoothstep(7.5, 7.95, abs(p.z)) * smoothstep(7.05, 7.3, r); float u = mix(r * atan(p.y, p.x) * nr - r * nt, r * n.z - p.z * nr + .1 * r * atan(p.y, p.x), step(.5, t0)) / .17; float k = 1. - smoothstep(.3, .8, fwidth(u)); float d = abs(fract(u) * 2. - 1.); diffuseColor.rgb *= mix(1., .62 + .5 * sqrt(1. - d * d * .96), k) * (1. + .16 * (bruit(vec3(floor(u) * 3.7, 1.5, .5)) - .5)); relief = k * .035 * (1. - d * d);',
  fils: 'float bout = step(.7, abs(n.z)) + step(7.45, abs(p.z)); vec2 q = (abs(n.z) > .7 ? p.xy : vec2(r, p.z * min(bout, 1.))) / .2; float lisse = clamp(fwidth(q.x) + fwidth(q.y), .02, .8) * .5; q.y /= .866; vec2 c = vec2(fract(q.x + .5 * mod(floor(q.y), 2.)) - .5, (fract(q.y) - .5) * .866); if (bout < .5) c.y = 0.; float d = 1. - smoothstep(.34 - lisse, .36 + lisse, length(c)); diffuseColor.rgb = mix(diffuseColor.rgb * .7, mix(diffuseColor.rgb, vec3(.8, .42, .25), .28), d);',
  tour: 'float u = r * n.z - p.z * nr; float k = 1. - smoothstep(.2, .6, fwidth(u) / .06); float t = (bruit(vec3(u / .09, .5, .5)) - .5) * .5 + (bruit(vec3(u / .03, 7.5, 1.5)) - .5) * .5 * k; diffuseColor.rgb *= 1. + .1 * t; roughnessFactor = clamp(roughnessFactor + .12 * t, .05, 1.);',
  fraise: 'float u = length(vec2(r, p.z) - vec2(9., 30.)); float k = 1. - smoothstep(.2, .6, fwidth(u) / .12); diffuseColor.rgb *= 1. + .1 * k * (bruit(vec3(u / .1, .5, .5)) - .5); roughnessFactor += .1 * (bruit(vec3(u / .3, 2.5, .5)) - .5);',
  peau: 'float k = 1. - smoothstep(.25, .8, length(fwidth(p)) / .06); diffuseColor.rgb *= 1. + .05 * (bruit(p / 1.7) - .5); roughnessFactor = clamp(roughnessFactor + .06 * (bruit(p / .5) - .5), .05, 1.); relief = .006 * k * bruit(p / .06);',
};
function matiere3(nom) {
  if (D3.M[nom]) return D3.M[nom];
  const ph = PHASE3[nom[0]] && nom.length < 3, f = ph ? { c: PHASE3[nom[0]], r: nom[1] ? .5 : .38, m: 0, e: 1, g: nom[1] ? 'fils' : 'fil' } : FINI[nom], m = new THREE.MeshStandardMaterial({ metalness: f.m, roughness: f.r, envMapIntensity: f.e });
  if (f.F) m.color.setRGB(...f.F); else m.color.copy(lin(f.c)); if (ph) { m.emissive = lin(f.c); m.emissiveIntensity = 0; m.color.multiplyScalar(.8); }
  if (nom === 'fonte' || nom === 'peinture') m.side = THREE.DoubleSide;
  const barre3 = nom === 'barre', gr = GRAINS[f.g];
  m.onBeforeCompile = sh => {
    if (barre3) sh.uniforms.uB = D3.uB;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float clarte; varying float vC; varying vec3 vP, vNo;' + (barre3 ? 'uniform float uB[28]; attribute float num; varying float vB;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvC = clarte; vP = position; vNo = normal;' + (barre3 ? 'vB = uB[int(num + .5)];' : ''));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying float vC; varying vec3 vP, vNo; float relief = 0.; ${barre3 ? 'varying float vB;' : ''}
      float hac(vec3 p) { p = fract(p * .1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      float bruit(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(hac(i), hac(i + vec3(1, 0, 0)), f.x), mix(hac(i + vec3(0, 1, 0)), hac(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hac(i + vec3(0, 0, 1)), hac(i + vec3(1, 0, 1)), f.x), mix(hac(i + vec3(0, 1, 1)), hac(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      vec3 penche(vec3 n, float h) { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), a = cross(sy, n), b = cross(n, sx); float d = dot(sx, a); return normalize(abs(d) * n - sign(d) * (dFdx(h) * a + dFdy(h) * b)); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      { vec3 p = vP, n = normalize(vNo); float r = max(length(p.xy), 1e-3), nr = dot(n.xy, p.xy) / r, nt = (n.y * p.x - n.x * p.y) / r; ${gr || ''} }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (gr && /relief =/.test(gr) ? 'normal = penche(normal, relief);' : ''))
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (barre3 ? 'totalEmissiveRadiance += vec3(1., .42, .06) * vB * vB * 1.5;' : ''))
      .replace('#include <aomap_fragment>', `float ciel = .12 + .88 * vC; reflectedLight.indirectDiffuse *= ciel; reflectedLight.directDiffuse *= .55 + .45 * vC;
      reflectedLight.indirectSpecular *= clamp(pow(saturate(dot(geometry.normal, geometry.viewDir)) + ciel, exp2(-16. * material.specularRoughness - 1.)) - 1. + ciel, 0., 1.);`);
  };
  m.customProgramCacheKey = () => 'mo|' + (barre3 ? 'barre' : f.g || '');
  return (D3.M[nom] = m);
}
// Studio de l'atelier (inspStudio) : ciel en dégradé et grandes boîtes à lumière, tourné vers notre vue 3/4
function studio(R) {
  const pm = new THREE.PMREMGenerator(R), es = new THREE.Scene(), C1 = [[-1, .36], [-.35, .36], [-.08, .2], [.04, .1], [.3, .42], [.9, .74], [1, .74]], g = new THREE.SphereGeometry(10, 64, 48), P = g.attributes.position.array, K = new Float32Array(P.length);
  for (let i = 0; i < P.length; i += 3) { const h = P[i + 1] / 10, k = Math.max(1, C1.findIndex(c => c[0] >= h)), [h1, l1] = C1[k], [h0, l0] = C1[k - 1], l = l0 + (l1 - l0) * borne((h - h0) / (h1 - h0), 0, 1); K[i] = l * .97; K[i + 1] = l * .985; K[i + 2] = l; }
  g.setAttribute('color', new THREE.BufferAttribute(K, 3)); es.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  [[[.12, .78, .62], [.7, .5], 6], [[-.9, .25, .36], [.42, .7], 1.8], [[.52, .46, -.72], [.16, 1], 5], [[.6, .42, -.66], [1.1, .5], 1.2], [[.52, -.5, .66], [1.2, .6], 2.4], [[-.6, -.5, -.62], [.8, .5], .9]].forEach(([d, [w, h], k]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 9, h * 9), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: THREE.DoubleSide })); m.position.set(...d).multiplyScalar(9); m.lookAt(0, 0, 0); es.add(m); });
  const t = pm.fromScene(es, .015).texture; pm.dispose(); es.traverse(x => { if (x.geometry) x.geometry.dispose(); if (x.material) x.material.dispose(); }); return t;
}

// ---------- Construction de la scène ----------
const couleur3 = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: lin(c).multiplyScalar(.34), emissive: lin(c), emissiveIntensity: .4, roughness: .5, metalness: 0, envMapIntensity: .5, toneMapped: false }, o));
function extrude(P, e, z, b = .06) { const s = new THREE.Shape(P.map(p => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth: e - 2 * b, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 8 }); g.translate(0, 0, z + b); return g; }
function pastille(txt, fond, encre) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); rond(x, 64, 64, 60, '#FFFFFF'); rond(x, 64, 64, 53, fond); texte(x, txt, 64, 68, { al: 'center', t: 76, g: 700, c: encre });
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, toneMapped: false });
}
function plaque3() {      // plaque signalétique : les valeurs du catalogue qui servent au calcul
  const c = document.createElement('canvas'); c.width = 1024; c.height = 640; const x = c.getContext('2d'), n = '#22272C'; x.fillStyle = '#C9CDD1'; x.fillRect(0, 0, 1024, 640); boite(x, 22, 22, 980, 596, 26, null, n, 7);
  texte(x, 'MOTEUR ASYNCHRONE  3 ~', 512, 92, { al: 'center', t: 62, g: 700, c: n }); [['50 Hz', '3 kW'], ['1450 tr/min', '19,5 N·m'], ['4 pôles', 'cage d’écureuil']].forEach(([a, b], i) => { const y = 160 + i * 142; [[a, 52], [b, 522]].forEach(([t, u]) => { boite(x, u, y, 450, 118, 10, null, n, 5); texte(x, t, u + 225, y + 62, { al: 'center', t: 66, g: 600, c: n }); }); });
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, metalness: .5, roughness: .42 });
}
const GLSL_CHAMP = `uniform float phi, p, a0, f; uniform vec3 cN, cS; varying vec3 vQ; void main() { float b = f * cos(-p * (atan(vQ.y, vQ.x) + a0) - phi); gl_FragColor = vec4(b < 0. ? cN : cS, OP * smoothstep(.04, .9, abs(b))); }`;
const VERT_CHAMP = 'varying vec3 vQ; void main() { vQ = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const VERT_SENS = 'attribute vec4 pose; varying vec2 vU; varying float vI; uniform float uI[NI]; void main() { vU = uv * 2. - 1.; vI = uI[int(pose.w + .5)] * sign(pose.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy * TT + pose.xy, ZZ, 1.); }';
const FRAG_SENS = 'varying vec2 vU; varying float vI; uniform vec3 enc; void main() { float t = sqrt(clamp(abs(vI), 0., 1.)), w = fwidth(vU.x) * 1.2, d; if (t < .12) discard; if (vI > 0.) d = length(vU) - .5 * t; else { vec2 q = abs(vU); d = max(abs(q.x - q.y) * .707 - .17 * sqrt(t), max(q.x, q.y) - .72 * t); } float a = 1. - smoothstep(-w, w, d); if (a < .01) discard; gl_FragColor = vec4(enc, a); }';
function marques(L, z, t, enc, n) {      // ⊙ (vers nous) ou ⊗ (vers le fond) sur des sections : L = [x, y, signe, numéro du courant]
  const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); g.instanceCount = L.length; g.setAttribute('pose', new THREE.InstancedBufferAttribute(new Float32Array(L.flat()), 4));
  const u = { uI: { value: new Array(n).fill(0) }, enc: { value: new THREE.Color(enc) } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, extensions: { derivatives: true }, vertexShader: VERT_SENS.replace('NI', n).replace('TT', t.toFixed(3)).replace('ZZ', z.toFixed(3)), fragmentShader: FRAG_SENS }));
  m.frustumCulled = false; m.renderOrder = 3; return m;
}
// Ombre portée au sol, effacée loin du moteur : pas de bord visible sur la carte
function ombreAuSol() {
  const m = new THREE.ShadowMaterial({ opacity: .26 }); m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = position.xy;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vS;').replace('opacity * (', 'opacity * (1. - smoothstep(9., 21., length(vS * vec2(1., .72)))) * ('); }; return m;
}
const attends = () => new Promise(r => setTimeout(r));
async function prepare3D() {
  if (!window.THREE || !window.DecompressionStream) return false;
  let R; try { R = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { return false; }
  if (!R.capabilities.isWebGL2) { R.dispose(); return false; }
  D3.R = R; await litModele(MODELE); await attends();
  Object.assign(R, { outputEncoding: THREE.sRGBEncoding, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: .82 }); R.setClearColor(0, 0); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false;
  const sc = D3.sc = new THREE.Scene(), cam = D3.camera = new THREE.PerspectiveCamera(24, 1, 20, 500); sc.environment = studio(R);
  sc.add(new THREE.HemisphereLight(0xffffff, 0x8d8a84, .22));
  const cle = D3.lampe = new THREE.DirectionalLight(0xfff6ea, 1.9); cle.position.set(-46, 62, 58); cle.castShadow = true; cle.shadow.mapSize.set(2048, 2048); cle.shadow.bias = -.0006; cle.shadow.normalBias = .06; cle.shadow.radius = 3.2; Object.assign(cle.shadow.camera, { left: -34, right: 34, top: 30, bottom: -30, near: 20, far: 170 }); sc.add(cle, cle.target);
  const contre = new THREE.DirectionalLight(0xdfe9ff, .7); contre.position.set(40, 24, -30); sc.add(contre);
  const mo = D3.mo = new THREE.Group(), sta = D3.sta = new THREE.Group(), car = D3.car = new THREE.Group(), rot = D3.rot = new THREE.Group(), ch = D3.ch = new THREE.Group(); sc.add(mo); mo.add(sta, car, rot, ch);
  D3.uB = { value: new Float32Array(BARRES) };
  const pose = (nom, par, o = {}) => { const { g, m } = D3.P[nom], x = new THREE.Mesh(g, m.map(matiere3)); x.name = nom; x.castShadow = x.receiveShadow = true; x.userData = Object.assign({ quart: nom.endsWith('.quart') }, o); par.add(x); return x; };
  ['carcasse.ouvert', 'carcasse.quart', 'boite'].forEach(n => pose(n, car)); ['capot.ouvert', 'capot.quart'].forEach(n => pose(n, car, { ec: ECLATE.capot })); D3.flasque = pose('flasque', car, { ec: ECLATE.flasque });
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 4.2), plaque3()); pl.rotation.set(-Math.PI / 2, 0, -Math.PI / 2); pl.position.set(0, 10.79, -8); car.add(pl); const pb = new THREE.Mesh(new THREE.BoxGeometry(4.4, .14, 6.8), matiere3('alu')); pb.geometry.setAttribute('clarte', new THREE.BufferAttribute(new Float32Array(24).fill(1), 1)); pb.position.set(0, 10.71, -8); car.add(pb);
  for (const n in D3.P) if (/^(p\d|toles\d)/.test(n)) { const x = pose(n, sta), c = n.startsWith('p') ? [+n[1]] : { 24: [1, 2], 36: [3], 48: [4] }[n.slice(5, 7)]; Object.assign(x.userData, { p: c, av: n.includes('.av.') }); }
  ['arbre', 'toles_rotor', 'cage_av', 'cage_ar'].forEach(n => { D3[n] = pose(n, rot, { ec: ECLATE.rotor }); }); ['roulement_av', 'roulement_ar', 'ventilateur'].forEach(n => { D3[n] = pose(n, rot, { ec: ECLATE[n] }); });
  D3.balaye = Object.entries(BALAYE).map(([de, [a, b, c, d]]) => { const x = new THREE.Mesh(new THREE.LatheGeometry([[a, c], [b, c], [b, d], [a, d], [a, c]].map(q => new THREE.Vector2(...q)), 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); x.name = de + '_balaye'; x.visible = false; x.userData = { de, ec: de === 'ventilateur' ? ECLATE.ventilateur : ECLATE.rotor }; rot.add(x); return x; });
  // 28 barres : une seule forme, posée 28 fois ; la première est peinte en jaune, c'est le repère du rotor
  const bg = new THREE.InstancedBufferGeometry().copy(D3.P.barre.g), num = new Float32Array(BARRES - 1).map((_, i) => i + 1); bg.setAttribute('num', new THREE.InstancedBufferAttribute(num, 1));
  const ba = D3.barres = new THREE.InstancedMesh(bg, matiere3('barre'), BARRES - 1), Mt = new THREE.Matrix4(); for (let i = 1; i < BARRES; i++) ba.setMatrixAt(i - 1, Mt.makeRotationZ(-i * TAU / BARRES)); ba.name = 'barres'; ba.frustumCulled = false; ba.receiveShadow = true; ba.userData = { ec: ECLATE.rotor }; rot.add(ba);
  const b0 = new THREE.Mesh(D3.P.barre.g, couleur3(JAUNE)); b0.name = 'barre0'; b0.receiveShadow = true; b0.scale.set(1.002, 1.02, 1); b0.userData = { ec: ECLATE.rotor }; rot.add(b0);
  // Le champ : une bande dans l'entrefer, rouge au pôle N, rouge pâle au pôle S ; une grande flèche ; les lettres
  D3.uC = { phi: { value: 0 }, p: { value: 2 }, a0: { value: 0 }, f: { value: 1 }, cN: { value: new THREE.Color(ROUGE) }, cS: { value: new THREE.Color('#F6A59D') } };
  const nap = (g, op, o) => { const x = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: D3.uC, vertexShader: VERT_CHAMP, fragmentShader: GLSL_CHAMP.replace('OP', op), transparent: true, depthWrite: false, side: THREE.DoubleSide })); x.renderOrder = o; mo.add(x); return x; };
  D3.nappe = nap(new THREE.CylinderGeometry(6.38, 6.38, 2 * ZT, 144, 1, true).rotateX(Math.PI / 2), '.5', 2); D3.bord = nap(new THREE.RingGeometry(6.26, 6.62, 144, 1).translate(0, 0, ZT + .06), '1.', 2);
  const fl = D3.fleche = new THREE.Mesh(extrude([[1.75, -.6], [6.3, -.6], [6.3, -1.6], [9.7, 0], [6.3, 1.6], [6.3, .6], [1.75, .6]], .6, 0, .12), couleur3(ROUGE, { emissiveIntensity: .5 })); fl.castShadow = true; ch.add(fl);
  D3.lettres = [...Array(8)].map((_, k) => { const s = new THREE.Sprite(k % 2 ? (D3.sN = D3.sN || pastille('N', ROUGE, '#FFFFFF')) : (D3.sS = D3.sS || pastille('S', PALE, '#12161C'))); s.scale.setScalar(2.3); s.renderOrder = 7; ch.add(s); return s; });
  // Aiguille du rotor (jaune, elle tourne avec l'arbre, devant la flèche) ; entre les deux, le secteur et l'arc du retard
  const ai = D3.aiguille = new THREE.Mesh(extrude([[1.55, -.5], [7.3, -.5], [8.1, 0], [7.3, .5], [1.55, .5]], .5, 0, .1), couleur3(JAUNE, { emissiveIntensity: .5 })); ai.castShadow = true; rot.add(ai);
  const arc = (r1, r2, c, o, op = 1) => { const g = new THREE.BufferGeometry(), ix = []; for (let i = 0; i < 64; i++) ix.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(65 * 6), 3)); g.setIndex(ix);
    const x = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(c), side: THREE.DoubleSide, toneMapped: false, transparent: true, opacity: op, depthWrite: false })); x.userData = { r1, r2 }; x.frustumCulled = false; x.renderOrder = o; mo.add(x); return x; };
  D3.arcs = [arc(1.75, 6, JAUNE, 4, .5), arc(5.75, 6.25, '#12161C', 5), arc(5.88, 6.12, '#FFFFFF', 6)];
  // Section de face : sens des courants dans les encoches et dans les barres ; forces sur les barres
  D3.sens = {}; for (const p of [1, 2, 3, 4]) { const Z = encoches(p), q = Z / (6 * p), L = []; for (let e = 0; e < Z; e++) { const a = Math.PI + (e + .5 - q / 2) * TAU / Z, [f, s] = ORDRE[Math.floor(e / q) % 6]; L.push([7.52 * Math.cos(a), -7.52 * Math.sin(a), s, f]); } sta.add(D3.sens[p] = marques(L, ZT + .05, Z > 40 ? .62 : .86, '#FFFFFF', 3)); }
  rot.add(D3.sensB = marques([...Array(BARRES)].map((_, i) => [5.76 * Math.cos(i * TAU / BARRES), -5.76 * Math.sin(i * TAU / BARRES), 1, i]), ZT + .06, .5, '#12161C', BARRES));
  D3.forces = new THREE.InstancedMesh(extrude([[-.5, -.09], [.12, -.09], [.12, -.26], [.5, 0], [.12, .26], [.12, .09], [-.5, .09]], .14, 0, .02), couleur3('#171B20', { emissiveIntensity: 0, roughness: .6 }), BARRES); D3.forces.frustumCulled = false; mo.add(D3.forces);
  // Sol : seulement l'ombre
  const so = D3.sol = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), ombreAuSol()); so.rotation.x = -Math.PI / 2; so.position.y = -13.03; so.receiveShadow = true; sc.add(so);
  const hc = document.createElement('canvas'); hc.width = hc.height = 128; const hx = hc.getContext('2d'); hx.filter = 'blur(11px)'; hx.fillStyle = '#000'; hx.fillRect(40, 38, 48, 52);
  const ha = D3.halo = new THREE.Mesh(new THREE.PlaneGeometry(48, 66), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(hc), transparent: true, opacity: .42, depthWrite: false, toneMapped: false })); ha.rotation.x = -Math.PI / 2; ha.position.set(0, -13.05, -2); sc.add(ha);
  [sta, car, rot].forEach(g => g.traverse(o => { if (o.isMesh) o.matrixAutoUpdate = true; }));
  $('gl').addEventListener('webglcontextlost', e => { e.preventDefault(); D3.pret = false; sans3D('La carte graphique a coupé la 3D. Recharge la page pour la retrouver.'); });
  D3.pret = true; commandes3D(); vue3D(D3.vue, true); await attends(); taille3D(); R.compile(sc, cam); await attends(); dessine3D(); return true;
}

// ---------- Vues et caméra ----------
function vue3D(nom, net) {
  const v = M.cam === 'champ' ? Object.assign({}, VUES.face, { but: [0, 0, ZT], H: 10.9, L: 11.2 }) : VUES[nom], d = { q: v.q, fl: v.fl, ec: v.ec, yaw: v.yaw, pit: v.pit, zoom: 1, H: v.H, L: v.L, zr: v.zr, bx: v.but[0], by: v.but[1], bz: v.but[2] };
  if (Math.abs(D3.yaw - d.yaw) > 180) D3.yaw -= 360 * Math.round((D3.yaw - d.yaw) / 360);
  D3.vue = nom; D3.fin = d; D3.t0 = performance.now(); D3.dep = Object.fromEntries(Object.keys(d).map(k => [k, D3[k] ?? d[k]])); D3.court = net || !matchMedia('(prefers-reduced-motion: no-preference)').matches; D3.anime = true; D3.sale = true;
}
function avance3D() {      // passage d'une vue à l'autre en 0,7 s ; immédiat si le système demande moins d'animations
  if (!D3.anime) return; const u = D3.court ? 1 : borne((performance.now() - D3.t0) / 700, 0, 1), e = u * u * (3 - 2 * u);
  for (const k in D3.fin) if (!(D3.main && 'yawpitzoom'.includes(k))) D3[k] = D3.dep[k] + (D3.fin[k] - D3.dep[k]) * e;
  if (u >= 1) D3.anime = false; else rafraichir(); D3.sale = true;
}
function place3D() {      // qui est visible, et où
  const f = D3.vue === 'face', champ = M.cam === 'champ', loin = V3(Math.cos(170 * RAD), Math.sin(170 * RAD), 0).multiplyScalar(26 * D3.q);
  D3.car.visible = !(champ && f); D3.sol.visible = D3.halo.visible = !champ && !f; D3.halo.material.opacity = .42 * (1 - .6 * D3.ec);
  D3.mo.traverse(o => { const d = o.userData; if (d.ec) o.position.z = d.ec * D3.ec; if (d.quart) { o.visible = D3.q < .995; o.position.x = loin.x; o.position.y = loin.y; } if (d.p) o.visible = d.p.includes(M.p) && !(d.av && f) && (!d.quart || D3.q < .995); });
  D3.flasque.visible = D3.fl < .995; D3.flasque.position.z = ECLATE.flasque * Math.max(D3.ec, D3.fl);
  D3.rot.children.forEach(o => { if (o.name === 'cage_av' || o.name === 'roulement_av') o.visible = !f; });
  for (const p in D3.sens) D3.sens[p].visible = f && +p === M.p; D3.sensB.visible = D3.bord.visible = f; D3.forces.visible = D3.ec < .01 && (f || D3.q > .5);
  const rep = D3.ec < .01; D3.nappe.visible = rep; D3.ch.visible = D3.aiguille.visible = rep; D3.arcs.forEach(a => { a.visible = rep; }); D3.ch.position.z = D3.zr; D3.fleche.scale.set(f ? .9 : 1, f ? .9 : 1, 1); D3.aiguille.scale.copy(D3.fleche.scale); D3.aiguille.position.z = D3.zr + .72;
  D3.lettres.forEach((s, k) => { const t = -k * Math.PI / M.p, r = f ? 9.66 : 10.7; s.visible = k < 2 * M.p; s.position.set(r * Math.cos(t), r * Math.sin(t), f ? .1 : D3.vue === 'ouvert' ? -2.4 : .6); s.scale.setScalar(f ? 1.7 : 2.3); });
  D3.lampe.position.set(...(f ? [-40, 58, 80] : [-46, 62, 58])); D3.lampe.intensity = f ? 1.5 : 1.9;      // de face : lampe adoucie, et la carcasse ne fait pas d'ombre sur la section du fond
  D3.car.children.forEach(o => { if (o.name) o.castShadow = !f; }); D3.fleche.castShadow = D3.aiguille.castShadow = D3.arbre.castShadow = !f;
  D3.R.shadowMap.needsUpdate = true;
}
function camera3D() {
  const c = D3.camera, y = D3.yaw * RAD, t = D3.pit * RAD, a = D3.w / Math.max(1, D3.h), d = Math.max(D3.H, D3.L / a) / Math.tan(c.fov / 2 * RAD) / D3.zoom; c.aspect = a;
  c.position.set(D3.bx - Math.sin(y) * Math.cos(t) * d, D3.by + Math.sin(t) * d, D3.bz + Math.cos(y) * Math.cos(t) * d); c.lookAt(D3.bx, D3.by, D3.bz); c.near = Math.max(1, d - 60); c.far = d + 120; c.updateProjectionMatrix(); c.updateMatrixWorld();
}
function taille3D() {
  const r = $('gl').getBoundingClientRect(); if (!r.width || !D3.R) return; const dpr = D3.dpr || (D3.dpr = Math.min(2, window.devicePixelRatio || 1)); D3.w = r.width; D3.h = r.height; D3.R.setPixelRatio(dpr); D3.R.setSize(r.width, r.height, false); D3.sale = true; rafraichir();
}
// Souris : glisser tourne le moteur, molette rapproche. Doigt : un glissement de côté tourne, de haut en bas la page défile ; deux doigts : rapprocher, incliner. Clavier : flèches, + et −.
function commandes3D() {
  const c = $('gl'), D = new Map(); let ec0 = 0;
  const bouge = (dx, dy) => { D3.main = true; D3.yaw += dx; D3.pit = borne(D3.pit + dy, -35, 80); D3.sale = true; rafraichir(); }, zoom = k => { D3.main = true; D3.zoom = borne(D3.zoom * k, .6, 4); D3.sale = true; rafraichir(); };
  c.addEventListener('pointerdown', e => { D.set(e.pointerId, [e.clientX, e.clientY]); ec0 = 0; c.setPointerCapture(e.pointerId); c.classList.add('tient'); });
  c.addEventListener('pointermove', e => {
    const a = D.get(e.pointerId); if (!a) return; const dx = e.clientX - a[0], dy = e.clientY - a[1]; D.set(e.pointerId, [e.clientX, e.clientY]);
    if (D.size === 1) bouge(dx * .45, e.pointerType === 'touch' ? 0 : dy * .35);
    else { const [p, q] = [...D.values()], ec = Math.hypot(p[0] - q[0], p[1] - q[1]); if (ec0) zoom(ec / ec0); ec0 = ec; bouge(dx * .2, dy * .2); }
  });
  ['pointerup', 'pointercancel'].forEach(n => c.addEventListener(n, e => { D.delete(e.pointerId); ec0 = 0; if (!D.size) c.classList.remove('tient'); }));
  c.addEventListener('wheel', e => { if (!e.ctrlKey && document.documentElement.scrollHeight > innerHeight + 1) return; e.preventDefault(); zoom(Math.exp(-e.deltaY * .0012)); }, { passive: false });
  c.addEventListener('dblclick', () => { D3.main = false; vue3D(D3.vue); rafraichir(); });
  c.addEventListener('keydown', e => { const k = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] }[e.key]; if (k) bouge(...k); else if (e.key === '+' || e.key === '=') zoom(1.15); else if (e.key === '-') zoom(1 / 1.15); else if (e.key === 'Home') { D3.main = false; vue3D(D3.vue); rafraichir(); } else return; e.preventDefault(); });
  new ResizeObserver(taille3D).observe(c);
}

// ---------- Une image ----------
const _q = { m: null, v: null };
// Carte graphique lente : la définition baisse par paliers tant que cela rend l'image plus fluide ; si cela n'y change rien (écran à 30 Hz), elle remonte et n'y touche plus
function regleDefinition() {
  const t = performance.now(), d = t - (D3.tAv || t); D3.tAv = t; if (!T.marche || D3.anime || d <= 0 || d > 1000 || t - (D3.tV || 0) < 60 || D3.fige) return;
  D3.moy = (D3.moy || 16) * .93 + Math.min(d, 500) * .07; if (D3.moy > 170 && !D3.lent) return tropLent(); D3.tq = (D3.tq || 0) + d; if (++D3.nq < 90 && (D3.nq < 25 || D3.tq < 3000)) return; D3.nq = D3.tq = 0;
  if (D3.dprAv && D3.moy > .88 * D3.moyAv) { D3.dpr = D3.dprAv; D3.fige = true; taille3D(); return; }
  if (D3.moy > 25 && D3.dpr > .75) { D3.dprAv = D3.dpr; D3.moyAv = D3.moy; D3.dpr = Math.max(.75, D3.dpr * .75); taille3D(); } else D3.dprAv = 0;
}
function dessine3D() {
  if (!D3.pret || !D3.w) return; regleDefinition(); const p = M.p, a0 = depart(p), ns = M.sens * vitesseChamp(M.f, p), dn = ns - M.n, f = D3.vue === 'face', cle = [p, M.cam, D3.vue].join();
  avance3D(); if (D3.cle !== cle) { D3.cle = cle; D3.sale = true; } const neuf = D3.sale; if (neuf) { place3D(); camera3D(); D3.sale = false; }
  const ac = a0 + M.phi / p; D3.mo.rotation.z = M.cam === 'champ' ? M.phi / p : 0; D3.rot.rotation.z = -M.ar; D3.ch.rotation.z = -ac;
  D3.uC.phi.value = M.phi % TAU; D3.uC.p.value = p; D3.uC.a0.value = a0; D3.uC.f.value = flux(M.f);
  const i3 = [0, 1, 2].map(k => Math.cos(M.phi - k * TAU / 3)); ['U', 'V', 'W'].forEach((n, k) => { const e = Math.abs(i3[k]); matiere3(n).emissiveIntensity = .55 * e * e; matiere3(n + 's').emissiveIntensity = .55 * e * e; }); D3.sens[p].material.uniforms.uI.value = i3;
  const m = _q.m || (_q.m = new THREE.Matrix4()), r = f ? 4.72 : 6.86, Fmax = echelle(dn, p, M.f);
  for (let i = 0; i < BARRES; i++) {
    const a = M.ar + i * TAU / BARRES, s = p * (a - a0) - M.phi, I = barre(s, dn, p, M.f), F = force(s, dn, p, M.f), t = -a, L = borne(F / Fmax, -1, 1) * 1.25, th = ((t % TAU) + TAU) % TAU, vu = Math.abs(L) > .12 && (f || (th > Q1 + .1 && th < Q2 - .1));
    D3.uB.value[i] = borne(Math.abs(I) / 3.2, 0, 1); D3.sensB.material.uniforms.uI.value[i] = borne(I / 2.6, -1, 1);
    const g = Math.sign(L) || 1, k = vu ? Math.abs(L) : 0; m.makeBasis(V3(-Math.sin(a) * g * k, -Math.cos(a) * g * k, 0), (f ? V3(Math.cos(a) * g, -Math.sin(a) * g, 0) : V3(0, 0, g)).multiplyScalar(k ? 1 : 0), (f ? V3(0, 0, 1) : V3(Math.cos(a), -Math.sin(a), 0)).multiplyScalar(k ? 1 : 0));      // flèche nulle : rien, pas une lame
    m.setPosition(r * Math.cos(t), r * Math.sin(t), f ? ZT + .05 : .5); D3.forces.setMatrixAt(i, m);
  }
  D3.forces.instanceMatrix.needsUpdate = true;
  const ret = retard(); D3.arcs.forEach(x => { const P = x.geometry.attributes.position, { r1, r2 } = x.userData; for (let j = 0; j <= 64; j++) { const t = -(M.ar + M.sens * ret * j / 64); P.setXYZ(2 * j, r1 * Math.cos(t), r1 * Math.sin(t), D3.zr + .68); P.setXYZ(2 * j + 1, r2 * Math.cos(t), r2 * Math.sin(t), D3.zr + .68); } P.needsUpdate = true; });
  D3.R.render(D3.sc, D3.camera); noms3D(neuf, ret); D3.n++;
}

// ---------- Noms des pièces, reliés par un trait ----------
// Chaque nom vise un point de sa pièce que rien ne cache. Pour le trouver : une petite image où chaque pièce a sa couleur (un numéro), refaite quand la vue change ;
// si le point visé n'est plus sur sa pièce (vérifié par un rayon), on prend le pixel de la pièce le plus proche du point préféré ; si la pièce est cachée, son nom s'efface.
const rayon = P => Math.hypot(P.x, P.y), MOYEU = P => { const z = P.z - ECLATE.ventilateur * D3.ec; return rayon(P) < 2.75 && z > -17.15 && z < -13.75; }, ANNEAU = P => Math.abs(P.z) < 7.5 && rayon(P) > 6.1, BOUT = P => P.z > 15.6 && (Math.abs(P.z - 20.3) > 1.8 || rayon(P) < 1.04);      // bout d'arbre, hors de la rainure
const NOMS3 = {      // [texte, pièces admises (nom du maillage), point préféré, colonne (0 : gauche, 1 : droite), gardé sur un petit écran, pièces admises quand ça tourne, zone de la pièce qui ne change pas en tournant]
  // Vue ouverte : tournée pour qu'on voie les aiguilles, la carcasse y cache le moyeu du ventilateur ; il est nommé dans la vue éclatée
  ouvert: () => [['Stator (tôles)', /^toles\d/, pol3(8.7, Q2, 3), 0, 1], ['Entrefer', null, pol3(6.38, Q2, 6.2), 0], ['Barres de la cage', /^barre/, pol3(6.25, 168 * RAD, 1.5), 0, 1, /^(barre|toles_rotor)/], ['Anneau de la cage', /^cage/, pol3(6.27, 178 * RAD, 7.3), 0, 0, null, ANNEAU],
    ['Bobine U', /^p\d\.U/, pol3(7.5, -65 * RAD, 9), 1, 1], ['Bobine V', /^p\d\.V/, pol3(8.4, 65 * RAD, 10), 1], ['Bobine W', /^p\d\.W/, pol3(8.4, 30 * RAD, 10.5), 1], ['Arbre', /^arbre/, V3(1, 1.2, 17.4), 1, 1, null, BOUT]],
  face: () => [['Stator (tôles)', /^toles\d/, pol3(8.7, 160 * RAD, ZT), 0, 1], ['Entrefer', null, pol3(6.38, 192 * RAD, ZT), 0], ['Barres de la cage', /^barre/, pol3(5.8, 215 * RAD, ZT), 0, 1, /^(barre|toles_rotor)/], ['Bobine U', /^p\d\.U/, pol3(7.5, 20 * RAD, ZT), 1, 1], ['Bobine V', /^p\d\.V/, pol3(7.5, -5 * RAD, ZT), 1], ['Bobine W', /^p\d\.W/, pol3(7.5, -30 * RAD, ZT), 1], ['Arbre', /^arbre/, pol3(1, -50 * RAD, 22), 1, 1, null, BOUT]],
  ferme: () => [['Boîte à bornes', /^boite/, V3(-4.9, 14, 9), 0, 1], ['Capot du ventilateur', /^capot/, pol3(11, 150 * RAD, -15), 0], ['Carcasse à ailettes', /^carcasse/, pol3(11, 175 * RAD, 0), 0, 1], ['Flasque avant', /^flasque/, pol3(8.8, 60 * RAD, 15), 1], ['Arbre', /^arbre/, V3(1, 1.2, 17.6), 1, 1, null, BOUT]],
  eclate: () => [['Capot', /^capot/, V3(2, 9, -30), 0], ['Ventilateur', /^ventilateur/, V3(-2, 1.8, -22), 0, 1, null, MOYEU], ['Carcasse et stator', /^carcasse/, pol3(11, 160 * RAD, 0), 0, 1], ['Rotor à cage', /^(barre|toles_rotor)/, V3(-3, 5, 20), 1, 1], ['Roulement', /^roulement_av/, V3(-1, 3.2, 37), 1, 0, null, P => rayon(P) > 2.96], ['Flasque avant', /^flasque/, V3(8, -6, 46), 1, 1]],
};
const visibles3 = () => { const L = []; D3.mo.traverseVisible(o => { if (o.isMesh && (D3.P[o.name] || /^barre/.test(o.name))) L.push(o); }); return L; };
// Ce que balaient les pales et les ailettes en tournant : un nom de pièce fixe ne vise jamais un point qu'elles viennent cacher
const BALAYE = { ventilateur: [.6, 8.35, -18.2, -13.6], cage_av: [4.1, 6.35, 7.55, 9.3], cage_ar: [4.1, 6.35, -9.3, -7.55] };
function numeros3D() {      // la petite image : un numéro de pièce par pixel de 2 points d'écran
  const R = D3.R, W = D3.nW = Math.max(8, Math.ceil(D3.w / 2)), Ht = D3.nH = Math.max(8, Math.ceil(D3.h / 2)), bal = D3.balaye.filter(o => D3[o.userData.de].visible), L = [...visibles3(), ...bal], moi = new Map(), sf = R.shadowMap.needsUpdate;
  if (!D3.cible) D3.cible = new THREE.WebGLRenderTarget(W, Ht, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); D3.cible.setSize(W, Ht); const cachees = []; bal.forEach(o => { o.visible = true; }); D3.sc.traverse(o => { if ((o.isMesh || o.isSprite) && o.visible && !L.includes(o)) { cachees.push(o); o.visible = false; } });
  L.forEach((o, i) => { moi.set(o, o.material); const n = i + 1; o.material = (D3.idM = D3.idM || [])[n] || (D3.idM[n] = new THREE.MeshBasicMaterial({ color: new THREE.Color(n / 255, 0, 0), toneMapped: false, side: THREE.DoubleSide })); });
  const tm = R.toneMapping; R.toneMapping = THREE.NoToneMapping; R.shadowMap.needsUpdate = false; R.setRenderTarget(D3.cible); R.clear(); R.render(D3.sc, D3.camera); const px = new Uint8Array(4 * W * Ht); R.readRenderTargetPixels(D3.cible, 0, 0, W, Ht, px); R.setRenderTarget(null); R.toneMapping = tm; R.shadowMap.needsUpdate = sf;
  L.forEach(o => { o.material = moi.get(o); }); cachees.forEach(o => { o.visible = true; }); bal.forEach(o => { o.visible = false; });
  D3.num = (x, y) => { const i = Math.floor(x / D3.w * W), j = Ht - 1 - Math.floor(y / D3.h * Ht); return i < 0 || j < 0 || i >= W || j >= Ht ? null : L[px[4 * (j * W + i)] - 1] || null; }; D3.numL = L; D3.numP = px;
}
const ecran3 = P => { const v = (D3.v1 = D3.v1 || V3(0, 0, 0)).copy(P).applyMatrix4(D3.mo.matrixWorld).project(D3.camera); return [(v.x + 1) / 2 * D3.w, (1 - v.y) / 2 * D3.h]; };
function touche3D(x, y, L) {      // première pièce sur la ligne de visée du point (x, y) de l'écran, et le point touché
  const rc = D3.rc || (D3.rc = new THREE.Raycaster()); rc.setFromCamera({ x: 2 * x / D3.w - 1, y: 1 - 2 * y / D3.h }, D3.camera); return rc.intersectObjects(L || visibles3(), false)[0] || null;
}
// L'entrefer est un vide : son nom reste si aucune pièce ne passe devant le point visé
const libre3D = (P, i = 0, j = 0) => { const [x, y] = ecran3(P), h = touche3D(x + i, y + j); return !h || h.distance > D3.camera.position.distanceTo(D3.mo.localToWorld(P.clone())) - .4; };
function vise3D() {      // place chaque nom sur sa pièce, ou l'efface
  D3.mo.updateMatrixWorld(true); numeros3D(); const { nW: W, nH: Ht, numL: L, numP: px } = D3;
  const touche = (S, x, y, zone) => { const h = touche3D(x, y, L.filter(o => !o.userData.de || !S.test(o.name))); return h && S.test(h.object.name) && (!zone || zone(D3.mo.worldToLocal(h.point.clone()))) ? h : null; };
  for (const e of D3.el) {
    if (!e.pieces) { e.vu = libre3D(e.P); continue; }
    const S = (T.marche && e.large) || e.pieces;      // la cage tourne : son nom vise la surface du rotor ; en pause, une barre
    if (e.P) { const [x, y] = ecran3(e.P), m = e.marge, dans = (i, j) => { const o = D3.num(x + i, y + j); return !!o && S.test(o.name); }; e.vu = dans(0, 0) && dans(-m, 0) && dans(m, 0) && dans(0, -m) && dans(0, m) && !!touche(S, x, y); if (e.vu) continue; }
    const ok = L.map(o => S.test(o.name)), [gx, gy] = ecran3(e.pref), est = (i, j) => { const n = px[4 * (j * W + i)]; return n > 0 && ok[n - 1]; }; let h = null;
    for (const m of [4, 2, 1]) {      // d'abord loin du bord de la pièce
      if (h) break; const F = []; for (let j = m; j < Ht - m; j++) for (let i = m; i < W - m; i++) if (est(i, j) && est(i - m, j) && est(i + m, j) && est(i, j - m) && est(i, j + m)) { const x = (i + .5) / W * D3.w, y = (Ht - j - .5) / Ht * D3.h; F.push([Math.hypot(x - gx, y - gy), x, y]); }
      F.sort((a, b) => a[0] - b[0]); for (let k = 0; k < 26 && !h; k++) { const c = F[k < 8 ? k : 8 + 3 * (k - 8)]; if (!c) break; h = touche(S, c[1], c[2], e.zone); }      // les 8 plus proches du point préféré, puis un sur trois un peu plus loin
      e.marge = Math.min(4, 2 * m);
    }
    e.vu = !!h; if (h) e.P = D3.mo.worldToLocal(h.point.clone());
  }
}
function noms3D(neuf, ret) {
  const B = $('noms'), petit = D3.w < 480, on = D3.noms && !D3.anime && M.cam !== 'champ', k = [D3.vue, on, petit, M.p].join();
  if (k !== D3.kn) {
    D3.kn = k; const L = on ? NOMS3[D3.vue]().filter(l => !petit || l[4]) : [];
    B.innerHTML = `<svg>${L.map(() => '<line/><circle r="3"/>').join('')}</svg>` + L.map(l => `<span>${l[0]}</span>`).join('') + '<b class="a-champ">champ</b><b class="a-rotor">rotor</b><b class="a-retard">retard</b>'; const l = B.querySelectorAll('line'), c = B.querySelectorAll('circle');
    D3.el = [...B.querySelectorAll('span')].map((e, i) => ({ e, l: l[i], c: c[i], w: e.offsetWidth, nom: L[i][0], pieces: L[i][1], pref: L[i][2], P: L[i][1] ? null : L[i][2], d: L[i][3], large: L[i][5], zone: L[i][6], vu: false })); D3.tags = ['a-champ', 'a-rotor', 'a-retard'].map(n => B.querySelector('.' + n)); neuf = true;
  }
  // « champ » et « rotor » suivent leur aiguille, chacun de son côté de l'écart ; « retard » s'écrit entre les deux quand il y a la place
  const vus = D3.ch.visible && !D3.anime, ac = depart(M.p) + M.phi / M.p, r = D3.vue === 'face' ? 5.4 : 6.6, ec = (petit ? .62 : .46) * M.sens * (ret < 0 ? -1 : 1);
  [[ac + ec, r, vus], [M.ar - ec * 1.05, r - .6, vus], [ac - M.sens * ret / 2, r - 1.6, vus && ret > 1.15]].forEach(([a, q, v], i) => { const e = D3.tags[i]; if (e.hidden === v) e.hidden = !v; if (v) { const [x, y] = ecran3(pol3(q, -a, D3.zr + .6)); e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; } });
  if (!D3.el.length) return;
  const t = performance.now(), pause = !T.marche; if (neuf || pause !== D3.pauseAv) D3.aViser = true; D3.pauseAv = pause;
  if (D3.aViser && t - (D3.tV || 0) > 140) { D3.aViser = false; D3.tV = t; vise3D(); neuf = true; } else if (D3.aViser) rafraichir();
  if (!neuf) return;
  const it = D3.el.map(o => { const [x, y] = o.P ? ecran3(o.P) : [0, 0]; return Object.assign(o, { x, y, vu: o.vu }); }); it.forEach(o => { o.e.hidden = !o.vu; o.l.style.display = o.c.style.display = o.vu ? '' : 'none'; });
  [0, 1].forEach(d => { const L = it.filter(o => o.vu && o.d === d).sort((a, b) => a.y - b.y), pas = 27; let y = 4; L.forEach(o => { o.Y = Math.max(y, o.y - 12); y = o.Y + pas; }); let bas = D3.h - 26; for (let i = L.length - 1; i >= 0; i--) { L[i].Y = Math.min(L[i].Y, bas); bas = L[i].Y - pas; }
    L.forEach(o => { const X = d ? D3.w - o.w - 2 : 2, ex = d ? X : X + o.w; o.e.style.transform = `translate(${X}px,${o.Y.toFixed(1)}px)`; for (const [n, w] of [['x1', o.x], ['y1', o.y], ['x2', ex], ['y2', o.Y + 12]]) o.l.setAttribute(n, w.toFixed(1)); o.c.setAttribute('cx', o.x.toFixed(1)); o.c.setAttribute('cy', o.y.toFixed(1)); }); });
}
