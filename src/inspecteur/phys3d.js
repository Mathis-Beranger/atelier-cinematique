// ----- Labo du servomoteur : le même moteur en 3D, avec tout ce que dessine la coupe -----
// Mêmes cotes que la coupe 2D (rayon extérieur du stator = 1), axe du moteur = z, longueur 1,4. Stator feuilleté (12 dents teintées nord / sud
// par le courant), 12 bobines concentriques (phases U V W, plus vives quand le courant est fort), flèches qui font le tour de chaque bobine dans le
// sens du courant, rotor à 8 aimants, arbre et clavette, lignes de champ des aimants, champ des dents, forces sur le rotor, couple sur l'arbre.
// Trois coupes : « au milieu » (la moitié avant enlevée : la face coupée est la coupe 2D, avec ⊙ / ⊗, lignes de champ et flèches posées dessus),
// « quart enlevé » (x > 0 et y > 0 : on voit les bobines entourer les dents), « entier ». Les sections sont des faces arrière peintes à plat.
// Rendu par le moteur de rendu de l'atelier (T.renderer) : son canevas passe dans le labo tant que la vue 3D y est ouverte, puis revient à l'inspecteur.
const PM_G = { out: 1, sb: 0.86, tt: 0.665, bore: 0.62, rot: 0.598, mag: 0.52, sh: 0.16, hw: 0.075, shoe: 0.21, h: 0.7, c: 0.075, a0: Math.PI / 2, D30: Math.PI / 6 };
PM_G.r1 = PM_G.tt + 0.018; PM_G.r2 = PM_G.sb - 0.02; PM_G.T0 = PM_G.hw + 0.014;
const PM3 = {
  planes: [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0), new THREE.Plane(new THREE.Vector3(0, 0, -1), 0)],     // pièces
  planesS: [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.35), new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.35)], // arbre : un bout dépasse de la coupe au milieu
  planesQ: [new THREE.Plane(new THREE.Vector3(-1, 0, 0), 1e6), new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e6)], // lettres et repères : seulement le quart
  uM: { value: new Array(12).fill(0) }, uTint: { value: 1 }, uMid: { value: 1 }, uHatch: { value: 0.3 }, uQ: { value: 0 }, uBg: { value: new THREE.Vector3(1, 1, 1) }, tex: {},
};
// Lignes de champ des aimants à θ = 0 (rayon, angle), dans le sens du flux : d'un nord, par l'entrefer, les dents et la culasse du stator,
// vers le sud voisin, retour par la culasse du rotor. Les mêmes boucles servent à la coupe 2D et au modèle 3D.
function pmLoops() {
  if (PM3.loops) return PM3.loops;
  const p = PM.p, D = Math.PI / p, L = [];
  for (let k = 0; k < 2 * p; k++) {
    const a = PM_G.a0 + k * D;
    [[0.17, 0.62, 0.93], [0.3, 0.5, 0.8]].forEach(([o1, o2, rr]) => {
      const pts = [[0.565, a + o1 * D], [0.75, a + (o1 + 0.03) * D], [rr, a + (o1 + 0.16) * D], [rr, a + (o2 + 0.01) * D], [0.75, a + (o2 + 0.14) * D], [0.565, a + (o2 + 0.17) * D], [0.43, a + (o2 + 0.1) * D], [0.43, a + (o1 + 0.06) * D]];
      L.push(k % 2 === 0 ? pts : pts.reverse());
    });
  }
  return (PM3.loops = L);
}
const pmLin = hex => new THREE.Color(hex).convertSRGBToLinear();
function pmTex(txt, col, bg) {
  const k = txt + col + (bg || ''); if (PM3.tex[k]) return PM3.tex[k];
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  if (bg) { x.fillStyle = bg; x.beginPath(); x.arc(64, 64, 60, 0, 2 * Math.PI); x.fill(); }
  if (txt === '⊙' || txt === '⊗') {   // sens du courant, dessiné comme dans la coupe 2D
    x.fillStyle = '#fff'; x.strokeStyle = col; x.lineWidth = 9; x.beginPath(); x.arc(64, 64, 52, 0, 2 * Math.PI); x.fill(); x.stroke();
    if (txt === '⊙') { x.fillStyle = col; x.beginPath(); x.arc(64, 64, 17, 0, 2 * Math.PI); x.fill(); }
    else { x.lineCap = 'round'; x.beginPath(); x.moveTo(34, 34); x.lineTo(94, 94); x.moveTo(94, 34); x.lineTo(34, 94); x.stroke(); }
  } else { x.fillStyle = col; x.font = '800 86px Inter, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 64, 70); }
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return (PM3.tex[k] = t);
}
// Matériau des pièces : coupé par PM3.planes ; une face arrière vue par la coupe est la section, peinte à plat de la couleur de la pièce
// (hachurée nettement dans le quart enlevé, à peine au milieu). X : code en plus (k clé, d déclarations, f faces avant, c sections, u uniformes).
function pmMat(hex, o = {}, X = {}, planes = PM3.planes) {
  const m = new THREE.MeshStandardMaterial(Object.assign({ color: pmLin(hex), metalness: 0.3, roughness: 0.5, side: THREE.DoubleSide }, o));
  m.clippingPlanes = planes; m.clipIntersection = true; m.clipShadows = true;      // la partie coupée ne porte pas d'ombre
  const cc = new THREE.Color(hex), cap = m.userData.cap = { value: new THREE.Vector3(cc.r, cc.g, cc.b) }, mix = m.userData.mix = { value: 0.15 };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { capCol: cap, capMix: mix, uHatch: PM3.uHatch, uBg: PM3.uBg }, X.u || {});
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;\nuniform vec3 capCol, uBg;\nuniform float capMix, uHatch;\n' + (X.d || ''))
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
      if ( !gl_FrontFacing ) { vec3 b = mix( capCol, uBg, capMix ); ${X.c || ''}
        float hh = step( 0.6, fract( ( gl_FragCoord.x + gl_FragCoord.y ) / 7.0 ) ); gl_FragColor = vec4( b * ( 1.0 - 0.42 * hh * uHatch ), 1.0 ); }
      ${X.f ? 'else { ' + X.f + ' }' : ''}
      #if __VERSION__ >= 300
      gl_FragDepth = gl_FragCoord.z - ( gl_FrontFacing ? 0.0 : 2e-6 );   // la section passe d'un cheveu devant la pièce collée derrière elle (sinon elles clignotent)
      #endif`);
  };
  m.customProgramCacheKey = () => 'pm3' + (X.k || '');
  return m;
}
const pmCap = (m, hex) => { const c = new THREE.Color(hex); m.userData.cap.value.set(c.r, c.g, c.b); };
// Stator : tôles (fines lignes tous les 1/28 de longueur), dents teintées selon le pôle que le courant y crée (bleu : sud vers le rotor), sur les
// faces et, en coupe au milieu, sur la section (point de la face coupée retrouvé en prolongeant le rayon de vue jusqu'au plan z = 0)
const PM3_STATOR = {
  k: 'st', d: `uniform float uM[12]; uniform float uTint, uMid;
  vec3 pmTint( vec3 c, vec2 q ) {
    if ( length( q ) < 0.866 && uTint > 0.0 ) {
      float jf = mod( floor( ( atan( q.y, q.x ) - 1.5707963 ) / 0.5235988 + 0.5 ), 12.0 ), mm = 0.0;
      for ( int i = 0; i < 12; i ++ ) { if ( abs( float( i ) - jf ) < 0.5 ) mm = uM[ i ]; }
      c = mix( c, mm > 0.0 ? vec3( 0.098, 0.443, 0.761 ) : vec3( 0.878, 0.192, 0.192 ), min( 0.72, abs( mm ) * 0.85 ) * uTint );
    }
    return c;
  }`,
  f: 'gl_FragColor.rgb = pmTint( gl_FragColor.rgb * ( 1.0 - 0.2 * step( 0.88, fract( vLP.z * 28.0 + 0.5 ) ) ), vLP.xy );',
  c: 'if ( uMid > 0.5 ) { vec3 rd = vLP - cameraPosition; b = pmTint( b, cameraPosition.xy + rd.xy * ( -cameraPosition.z / rd.z ) ); }',
};
PM3_STATOR.u = { uM: PM3.uM, uTint: PM3.uTint, uMid: PM3.uMid };
// Profil du stator : couronne extérieure, 12 dents à épanouissement polaire, fonds d'encoche (même tracé que la coupe 2D)
function pm3Stator() {
  const g = PM_G, s = new THREE.Shape(), V = (x, y) => new THREE.Vector2(x, y);
  const P = (r, a) => V(r * Math.cos(a), r * Math.sin(a)), pt = (rho, a, off) => V(rho * Math.cos(a) - off * Math.sin(a), rho * Math.sin(a) + off * Math.cos(a)), rho = r => Math.sqrt(r * r - g.hw * g.hw);
  s.absarc(0, 0, g.out, 0, 2 * Math.PI, false);
  const pts = [];
  for (let j = 0; j < 12; j++) {
    const a = g.a0 + j * g.D30, an = a + g.D30, b1 = a + Math.asin(g.hw / g.sb), b2 = an - Math.asin(g.hw / g.sb);
    for (let q = 0; q <= 8; q++) pts.push(P(g.bore, a - g.shoe + 2 * g.shoe * q / 8));
    pts.push(P(g.tt, a + g.shoe), pt(rho(g.tt), a, g.hw), pt(rho(g.sb), a, g.hw));
    for (let q = 1; q < 6; q++) pts.push(P(g.sb, b1 + (b2 - b1) * q / 6));
    pts.push(pt(rho(g.sb), an, -g.hw), pt(rho(g.tt), an, -g.hw), P(g.tt, an - g.shoe));
  }
  s.holes.push(new THREE.Path(pts)); return s;
}
const pmRR = (s, x, y, w, h, r) => { s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
// Bobine concentrique : un cadre à coins arrondis autour de la dent (demi-largeur T0, demi-longueur h), épais de c, sur la hauteur radiale de l'encoche
function pm3Coil() {
  const g = PM_G, Z0 = g.h + 0.01, o = pmRR(new THREE.Shape(), -(g.T0 + g.c), -(Z0 + g.c), 2 * (g.T0 + g.c), 2 * (Z0 + g.c), g.c * 0.95);
  o.holes.push(pmRR(new THREE.Path(), -g.T0, -Z0, 2 * g.T0, 2 * Z0, 0.012));
  return new THREE.ExtrudeGeometry(o, { depth: g.r2 - g.r1, bevelEnabled: false, curveSegments: 8 });
}
// Flèche 3D le long de +x, centrée ; set(longueur) garde une pointe de taille fixe
function pm3Arrow(mat, G, rad = 0.016) {
  if (!G.arrGeo) { const s = new THREE.CylinderGeometry(1, 1, 1, 10), c = new THREE.ConeGeometry(1, 1, 16); s.rotateZ(-Math.PI / 2); s.translate(0.5, 0, 0); c.rotateZ(-Math.PI / 2); c.translate(-0.5, 0, 0); G.arrGeo = [s, c]; }
  const a = new THREE.Group(), sh = new THREE.Mesh(G.arrGeo[0], mat), hd = new THREE.Mesh(G.arrGeo[1], mat); a.add(sh, hd);
  a.userData.set = len => { const hl = Math.min(rad * 4.6, len * 0.5); sh.position.x = -len / 2; sh.scale.set(Math.max(1e-3, len - hl), rad, rad); hd.position.x = len / 2; hd.scale.set(hl, rad * 2.4, rad * 2.4); };
  a.userData.set(0.2); return a;
}
// Flèche courbe autour de l'axe z (couple, sens de rotation) : arc de rayon r, ouverture variable, pointe au bout
function pm3Curl(mat, r, tube) {
  const N = 64, R = 8, tg = new THREE.TorusGeometry(r, tube, R, N, Math.PI * 2), idx = tg.index.array, re = new Uint16Array(idx.length);
  let p = 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const o = (j * N + i) * 6; for (let k = 0; k < 6; k++) re[p++] = idx[o + k]; }
  tg.setIndex(new THREE.BufferAttribute(re, 1)); tg.setDrawRange(0, 0);
  const g = new THREE.Group(), arcM = new THREE.Mesh(tg, mat), tip = new THREE.Mesh(new THREE.ConeGeometry(tube * 2.4, tube * 7, 16), mat);
  g.add(arcM, tip); g.userData.arc = -1;
  g.userData.set = arc => {
    if (Math.abs(arc - g.userData.arc) < 0.02) return; g.userData.arc = arc;
    const seg = clamp(Math.round(arc / (Math.PI * 2) * N), 1, N), a = seg / N * Math.PI * 2;
    tg.setDrawRange(0, seg * R * 6);
    tip.position.set(r * Math.cos(a), r * Math.sin(a), 0); tip.quaternion.setFromUnitVectors(_pm.Y, _pm.d.set(-Math.sin(a), Math.cos(a), 0));
  };
  return g;
}
const PM3_NC = 16;   // flèches de courant par bobine
function pm3Build() {
  const g = PM_G, sc = new THREE.Scene(), G = { sc, F: [0, 0, 0], face: [], cut: null }, Z = V3(0, 0, 1);
  sc.environment = (INSP.scene && INSP.scene.environment) || (T.scene && T.scene.environment) || null;
  l3Studio(sc, 1.6, [0, 0, 0], [1.6, 1.4, 3.4]);                             // même studio que les autres labos (labos3d.js)
  G.cam = new THREE.PerspectiveCamera(30, 1, 0.05, 60);
  // face(objet, z si on coupe au milieu, z sinon) : les repères se posent sur la face coupée ou sur la face avant
  const face = (o, zm, zq) => { G.face.push([o, zm, zq]); return o; };
  const lettre = (map, s) => { const mt = new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, depthWrite: false }); mt.clippingPlanes = PM3.planesQ; mt.clipIntersection = true;
    const m = new THREE.Mesh(G.plane || (G.plane = new THREE.PlaneGeometry(1, 1)), mt); m.scale.setScalar(s); return m; };
  // Stator feuilleté
  const st = new THREE.ExtrudeGeometry(pm3Stator(), { depth: 2 * g.h, bevelEnabled: false, curveSegments: 72 }); st.translate(0, 0, -g.h);
  sc.add(new THREE.Mesh(st, pmMat('#A7AFB8', { metalness: 0.55, roughness: 0.42 }, PM3_STATOR)));
  // Bobines : U, V, W, U… autour des 12 dents ; cuivre teinté de la couleur de sa phase, qui s'allume avec le courant
  G.coilM = PM_PH.map(n => pmMat('#' + new THREE.Color('#B87333').lerp(new THREE.Color(PM_COL[n]), 0.6).getHexString(), { metalness: 0.45, roughness: 0.36, emissive: pmLin(PM_COL[n]), emissiveIntensity: 0 }));
  G.coilM.forEach((m, k) => pmCap(m, PM_COL[PM_PH[k]]));
  const cg = pm3Coil(); G.basis = []; G.toothL = []; G.sym = [];
  for (let j = 0; j < 12; j++) {
    const a = g.a0 + j * g.D30, R = V3(Math.cos(a), Math.sin(a), 0), T = V3(-Math.sin(a), Math.cos(a), 0), n = PM_PH[j % 3];
    const m = new THREE.Mesh(cg, G.coilM[j % 3]); m.matrixAutoUpdate = false; m.matrix.makeBasis(T, Z, R).setPosition(R.clone().multiplyScalar(g.r1)); sc.add(m);
    G.basis.push({ R, T, a });
    const lp = face(lettre(pmTex(n, PM_COL[n], '#FFFFFF'), 0.1), 0.004, g.h + 0.004); lp.position.set(0.935 * R.x, 0.935 * R.y, 0); sc.add(lp);   // phase, sur la culasse
    const lt = face(lettre(pmTex('N', '#FFFFFF'), 0.065), 0.004, g.h + 0.004); lt.position.set(0.641 * R.x, 0.641 * R.y, 0); sc.add(lt); G.toothL.push(lt);   // pôle de la dent
    [1, -1].forEach(sd => {   // ⊙ / ⊗ sur la section des deux côtés de la bobine (coupe au milieu)
      const sy = lettre(pmTex('⊙', '#14171A'), 0.064); sy.position.copy(R).multiplyScalar((g.r1 + g.r2) / 2).addScaledVector(T, sd * (g.T0 + g.c / 2)); sy.position.z = 0.006; sy.userData = { j, sd }; sc.add(sy); G.sym.push(sy);
    });
  }
  // Courant : des flèches qui font le tour de chaque bobine dans le sens du courant (montent d'un côté de la dent, passent devant, redescendent de l'autre)
  G.cones = new THREE.InstancedMesh(new THREE.ConeGeometry(0.019, 0.058, 12), pmMat('#FFFFFF', { emissive: pmLin('#FFFFFF'), emissiveIntensity: 0.4, metalness: 0, roughness: 0.4 }), 12 * PM3_NC);
  G.cones.instanceMatrix.setUsage(THREE.DynamicDrawUsage); G.cones.frustumCulled = false; sc.add(G.cones);
  // Champ créé par chaque dent : une flèche radiale le long de la dent
  G.white = new THREE.MeshStandardMaterial({ color: pmLin('#FFFFFF'), emissive: pmLin('#FFFFFF'), emissiveIntensity: 0.5, roughness: 0.4 });
  G.white.clippingPlanes = PM3.planesQ; G.white.clipIntersection = true;   // repères : enlevés avec le quart
  G.bArr = G.basis.map(() => { const A = face(pm3Arrow(G.white, G), 0.03, g.h + 0.16); sc.add(A); return A; });
  // Rotor : culasse, 8 aimants N / S, arbre, clavette ; lettres des aimants, forces, lignes de champ : tout tourne avec lui
  const ro = G.rotor = new THREE.Group(); sc.add(ro);
  const core = new THREE.Shape(); core.absarc(0, 0, g.mag, 0, 2 * Math.PI, false); const hole = new THREE.Path(); hole.absarc(0, 0, g.sh, 0, 2 * Math.PI, true); core.holes.push(hole);
  const cgeo = new THREE.ExtrudeGeometry(core, { depth: 2 * g.h, bevelEnabled: false, curveSegments: 64 }); cgeo.translate(0, 0, -g.h);
  ro.add(new THREE.Mesh(cgeo, pmMat('#737B85', { metalness: 0.6, roughness: 0.45 })));
  const hp = Math.PI / (2 * PM.p) - 0.035, ms = new THREE.Shape(); ms.absarc(0, 0, g.rot, -hp, hp, false); ms.absarc(0, 0, g.mag + 0.002, hp, -hp, true);
  const mgeo = new THREE.ExtrudeGeometry(ms, { depth: 2 * g.h - 0.02, bevelEnabled: false, curveSegments: 16 }); mgeo.translate(0, 0, -g.h + 0.01);
  G.magM = [pmMat(PM_COL.N, { metalness: 0.25, roughness: 0.38 }), pmMat(PM_COL.S, { metalness: 0.25, roughness: 0.38 })]; G.magM.forEach(m => { m.userData.mix.value = 0; });
  G.magL = []; G.fArr = [];
  for (let k = 0; k < 2 * PM.p; k++) {
    const a = g.a0 + k * Math.PI / PM.p, mg = new THREE.Mesh(mgeo, G.magM[k % 2]); mg.rotation.z = a; ro.add(mg);
    const l = face(lettre(pmTex(k % 2 ? 'S' : 'N', '#FFFFFF'), 0.085), 0.004, g.h - 0.006); l.position.set(0.559 * Math.cos(a), 0.559 * Math.sin(a), 0); ro.add(l); G.magL.push(l);
    const f = face(pm3Arrow(G.white, G, 0.015), 0.03, g.h + 0.05); f.position.set(0.44 * Math.cos(a), 0.44 * Math.sin(a), 0); f.userData.a = a; ro.add(f); G.fArr.push(f);
  }
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(g.sh, g.sh, 2 * g.h + 0.85, 48), pmMat('#C9CED4', { metalness: 0.85, roughness: 0.28 }, {}, PM3.planesS)); shaft.rotation.x = Math.PI / 2; shaft.position.z = 0.025; ro.add(shaft);
  const keyM = pmMat('#7E8690', { metalness: 0.7, roughness: 0.35 }, {}, PM3.planesS);
  const kb = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.24), keyM); kb.position.set(0, g.sh + 0.012, g.h + 0.28); ro.add(kb);                     // clavette
  const mk = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.012), keyM); mk.position.set(0, 0.07, g.h + 0.456); ro.add(mk);                           // repère en bout d'arbre
  // Lignes de champ des aimants : tubes fins dont les tirets avancent dans le sens du flux, posés sur la face
  G.lines = face(new THREE.Group(), 0.008, g.h + 0.006); ro.add(G.lines); G.lineU = { col: { value: new THREE.Color('#14171A') }, op: { value: 0.6 }, t: { value: 0 } };
  pmLoops().forEach(L => {
    const Q = L.map(([r, a]) => [r * Math.cos(a), r * Math.sin(a)]), n = Q.length, mid = (u, v) => [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2], P = [];
    for (let i = 0; i < n; i++) {
      const m0 = mid(Q[(i + n - 1) % n], Q[i]), m1 = mid(Q[i], Q[(i + 1) % n]);
      for (let s = 0; s < 6; s++) { const t = s / 6, u = 1 - t; P.push(V3(u * u * m0[0] + 2 * u * t * Q[i][0] + t * t * m1[0], u * u * m0[1] + 2 * u * t * Q[i][1] + t * t * m1[1], 0)); }
    }
    const cur = new THREE.CatmullRomCurve3(P, true, 'centripetal'), len = cur.getLength();
    const mat = new THREE.ShaderMaterial({ uniforms: Object.assign({ n: { value: Math.round(len / 0.075) }, uQ: PM3.uQ }, G.lineU), transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 vUv; varying vec3 vW; void main() { vUv = uv; vec4 w = modelMatrix * vec4( position, 1.0 ); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform vec3 col; uniform float op, n, t, uQ; varying vec2 vUv; varying vec3 vW; void main() { if ( fract( vUv.x * n - t ) > 0.55 || ( uQ > 0.5 && vW.x > 0.0 && vW.y > 0.0 ) ) discard; gl_FragColor = vec4( col, op ); }' });
    G.lines.add(new THREE.Mesh(new THREE.TubeGeometry(cur, 160, 0.0068, 5, true), mat));
  });
  // Couple (flèche jaune autour de l'arbre) et sens de rotation (flèche grise autour du stator)
  G.tq = face(pm3Curl(new THREE.MeshStandardMaterial({ color: pmLin('#F2B807'), emissive: pmLin('#F2B807'), emissiveIntensity: 0.4, roughness: 0.4, side: THREE.DoubleSide }), 0.27, 0.022), 0.2, g.h + 0.3);
  G.tq.rotation.z = g.a0 + 0.35; sc.add(G.tq);
  G.rotA = face(pm3Curl(new THREE.MeshStandardMaterial({ color: pmLin('#8A919A'), roughness: 0.6, side: THREE.DoubleSide }), 1.1, 0.013), 0, g.h); G.rotA.rotation.z = g.a0 + 2.3; G.rotA.userData.set(0.55); sc.add(G.rotA);
  // Plan de la coupe 2D : cercle pointillé au milieu de la longueur
  const ring = []; for (let i = 0; i <= 120; i++) { const a = i / 120 * 2 * Math.PI; ring.push(V3(1.06 * Math.cos(a), 1.06 * Math.sin(a), 0)); }
  const rl = new THREE.Line(new THREE.BufferGeometry().setFromPoints(ring), new THREE.LineDashedMaterial({ color: 0x8a919a, dashSize: 0.05, gapSize: 0.04 })); rl.computeLineDistances(); sc.add(rl);
  l3Shadows(G);
  return G;
}
// Coupe : 'mid' (moitié avant enlevée), 'quart' (x > 0 et y > 0), 'non'
function pm3Cut(G, cut) {
  G.cut = cut; const far = 1e6, q = cut === 'quart' ? 0 : far;
  const set = (L, mid, c) => { if (mid) L.forEach(P => { P.normal.set(0, 0, -1); P.constant = c; }); else { L[0].normal.set(-1, 0, 0); L[1].normal.set(0, -1, 0); L[0].constant = L[1].constant = c; } };
  if (cut === 'mid') { set(PM3.planes, true, 0); set(PM3.planesS, true, 0.35); set(PM3.planesQ, false, far); }
  else { set(PM3.planes, false, q); set(PM3.planesS, false, q); set(PM3.planesQ, false, q); }
  PM3.uMid.value = cut === 'mid' ? 1 : 0; PM3.uQ.value = cut === 'quart' ? 1 : 0; PM3.uHatch.value = cut === 'mid' ? 0.3 : 0.55;
  G.face.forEach(([o, zm, zq]) => { o.position.z = cut === 'mid' ? zm : zq; });
}
const _pm = { m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), d: new THREE.Vector3(), s: new THREE.Vector3(), Y: new THREE.Vector3(0, 1, 0), cN: new THREE.Color(PM_COL.N), cS: new THREE.Color(PM_COL.S), cG: new THREE.Color('#9AA0A8'), cT: new THREE.Color() };
// Une image : tout suit l'état du labo (angle du rotor, courants, couple), comme la coupe 2D
function pm3Update(G, S, K, dt, C) {
  const g = PM_G, sh = S.show, the = PM.p * S.th, Tn = K.T / K.Tmax, ik = [0, 1, 2].map(k => pmI(S, the, k) / PM.Imax), mid = S.cut === 'mid';
  if (G.cut !== S.cut) pm3Cut(G, S.cut);
  PM3.uBg.value.set(...(C && C.dark ? [0.16, 0.18, 0.2] : [1, 1, 1]));
  G.rotor.rotation.z = S.th;
  G.coilM.forEach((m, k) => { m.emissiveIntensity = 0.04 + 0.7 * Math.abs(ik[k]); m.userData.mix.value = 0.78 * (1 - Math.abs(ik[k])); });
  for (let j = 0; j < 12; j++) PM3.uM.value[j] = ik[j % 3];
  PM3.uTint.value = sh.bob ? 1 : 0;
  // Dents : flèche du champ (vers l'extérieur si le courant est positif : la dent est un pôle sud vue du rotor) et lettre du pôle
  G.basis.forEach(({ R, a }, j) => {
    const m = ik[j % 3], A = G.bArr[j], L = G.toothL[j];
    A.visible = sh.bob && Math.abs(m) > 0.06;
    if (A.visible) { A.position.set(0.76 * R.x, 0.76 * R.y, A.position.z); A.rotation.z = m > 0 ? a : a + Math.PI; A.userData.set(0.05 + 0.15 * Math.abs(m)); }
    L.visible = sh.bob && Math.abs(m) > 0.2; if (L.visible) { L.material.map = pmTex(m > 0 ? 'S' : 'N', '#FFFFFF'); L.material.opacity = Math.min(1, Math.abs(m) * 1.4); }
  });
  // ⊙ du côté trigonométrique de la dent quand le courant est positif (comme la coupe 2D), sur la face coupée au milieu
  G.sym.forEach(sy => {
    const i = ik[sy.userData.j % 3]; sy.visible = mid && sh.cour && Math.abs(i) > 0.04;
    if (sy.visible) { sy.material.map = pmTex((i > 0) === (sy.userData.sd > 0) ? '⊙' : '⊗', '#14171A'); sy.material.opacity = Math.min(1, 0.35 + Math.abs(i)); }
  });
  // Courant qui circule : chaque phase avance de i / Imax × 0,4 tour de bobine par seconde, dans le sens du courant
  G.cones.visible = !!sh.cour;
  if (sh.cour) {
    const A = g.T0 + g.c + 0.022, B = g.h + 0.01 + g.c + 0.022, Lp = 4 * (A + B), rr = 0.775, { m: M4, q: Q, p: P, d: D, s: Sc, Y } = _pm;
    for (let k = 0; k < 3; k++) G.F[k] = ((G.F[k] + dt * 0.4 * ik[k] * (2.6 / Lp)) % 1 + 1) % 1;
    const ck = `${ik[0].toFixed(3)}|${ik[1].toFixed(3)}|${ik[2].toFixed(3)}|${G.F[0].toFixed(4)}|${G.F[1].toFixed(4)}|${G.F[2].toFixed(4)}`;
    if (G._ck !== ck) {
      G._ck = ck;
      G.basis.forEach(({ R, T }, j) => {
        const i = ik[j % 3], on = Math.abs(i) > 0.04, sg = i < 0 ? -1 : 1, k = on ? 0.75 + 0.5 * Math.abs(i) : 0;
        for (let c = 0; c < PM3_NC; c++) {
          const s = ((c / PM3_NC + G.F[j % 3]) % 1) * Lp; let t, z;
          if (s < 2 * B) { t = A; z = -B + s; D.set(0, 0, 1); }
          else if (s < 2 * B + 2 * A) { t = A - (s - 2 * B); z = B; D.copy(T).negate(); }
          else if (s < 4 * B + 2 * A) { t = -A; z = B - (s - 2 * B - 2 * A); D.set(0, 0, -1); }
          else { t = -A + (s - 4 * B - 2 * A); z = -B; D.copy(T); }
          P.copy(R).multiplyScalar(rr).addScaledVector(T, t).setZ(z); D.multiplyScalar(sg); Q.setFromUnitVectors(Y, D);
          Sc.set(k, k, k); M4.compose(P, Q, Sc); G.cones.setMatrixAt(j * PM3_NC + c, M4);
        }
      });
      G.cones.instanceMatrix.needsUpdate = true;
    }
  }
  // Aimants : lettres toujours droites ; ternes si on masque les aimants (comme la coupe)
  G.magL.forEach(l => { l.rotation.z = -S.th; });
  if (G._aim !== !!sh.aim) {
    G._aim = !!sh.aim;
    G.magM.forEach((m, k) => { const c = _pm.cT.copy(k ? _pm.cS : _pm.cN); if (!sh.aim) c.lerp(_pm.cG, 0.65); m.color.copy(c).convertSRGBToLinear(); m.userData.cap.value.set(c.r, c.g, c.b); });
  }
  // Forces sur les aimants (tangentes) et couple sur l'arbre
  const fOn = sh.f && Math.abs(Tn) > 0.01;
  G.fArr.forEach(f => { f.visible = fOn; if (fOn) { f.rotation.z = f.userData.a + Math.sign(Tn) * Math.PI / 2; f.userData.set(0.07 + 0.3 * Math.abs(Tn)); } });
  G.tq.visible = fOn; if (fOn) { G.tq.userData.set(0.6 + 1.9 * Math.abs(Tn)); G.tq.scale.y = Math.sign(Tn); }
  G.rotA.visible = Math.abs(S.n) > 0; G.rotA.scale.y = S.n < 0 ? -1 : 1;
  // Lignes de champ : tirets qui avancent ; couleur du thème
  G.lines.visible = !!sh.lig; const U = G.lineU; U.t.value = (U.t.value + dt * 1.3) % 1000;
  U.col.value.set(C && C.dark ? '#E8ECF1' : '#14171A'); U.op.value = C && C.dark ? 0.72 : 0.62;
}

// ----- Vue 3D dans le labo : caméra, commandes, noms des pièces -----
const PM3V = { G: null, host: null, ctl: null, w: 0, h: 0, user: false, cut: null, cc: new THREE.Color(), sz: new THREE.Vector2(), noms: [] };
const PM3_DIR = { mid: new THREE.Vector3(1.35, 1.55, 3.6).normalize(), quart: new THREE.Vector3(2.6, 1.9, 2.9).normalize() }, PM3_TGT = new THREE.Vector3(0, 0, 0.1);
// Noms : où les accrocher selon la coupe (point, normale : le nom se cache quand on voit la face de dos)
function pm3Noms(cut) {
  const g = PM_G, zf = cut === 'mid' ? 0 : g.h, P = (r, deg, z) => V3(r * Math.cos(deg * DEG), r * Math.sin(deg * DEG), z), Zn = V3(0, 0, 1);
  const bo = cut === 'mid' ? P(0.76, 210, 0).addScaledVector(V3(-Math.sin(210 * DEG), Math.cos(210 * DEG), 0), g.T0 + g.c / 2) : P(0.76, 210, g.h + 0.085);
  return [['Culasse du stator (tôles)', P(0.93, 140, zf), Zn], ['Dent', P(0.645, 270, zf), Zn], ['Bobine', bo, Zn], ['Aimants (rotor)', P(0.56, 105, zf), Zn],
    ['Entrefer', P(0.609, 300, zf), Zn], ['Arbre', P(0.162, -30, cut === 'mid' ? 0.3 : g.h + 0.25), V3(0.87, -0.5, 0)], ['Plan de la coupe 2D', P(1.06, 45, 0), V3(0.71, 0.71, 0)]];
}
function pm3Fit() {
  const G = PM3V.G; if (!G) return;
  const a = PM3V.w / Math.max(1, PM3V.h), d = 1.3 / Math.tan(15 * DEG) / Math.min(1, a * 0.95);
  G.cam.position.copy(PM3_DIR[G.cut === 'mid' ? 'mid' : 'quart']).multiplyScalar(d).add(PM3_TGT); G.cam.lookAt(PM3_TGT);
  if (PM3V.ctl) { PM3V.ctl.target.copy(PM3_TGT); PM3V.ctl.update(); } PM3V.user = false;
}
function pm3Attach(host, noms) {
  const G = PM3V.G || (PM3V.G = pm3Build());
  host.prepend(T.renderer.domElement); PM3V.host = host; PM3V.w = PM3V.h = 0;
  if (PM3V.ctl) PM3V.ctl.dispose();
  const c = PM3V.ctl = new THREE.OrbitControls(G.cam, host); c.enableDamping = true; c.dampingFactor = 0.12; c.enablePan = false; c.minDistance = 2.4; c.maxDistance = 11; c.rotateSpeed = 0.8;
  c.addEventListener('start', () => { PM3V.user = true; });
  host.addEventListener('dblclick', pm3Fit);
  const NM = pm3Noms('mid'); noms.innerHTML = `<svg>${NM.map(() => '<line/><circle r="3.2"/>').join('')}</svg>` + NM.map(n => `<span class="pm-nom">${n[0]}</span>`).join('');
  PM3V.noms = [...noms.querySelectorAll('.pm-nom')]; PM3V.lead = [...noms.querySelectorAll('line')]; PM3V.dots = [...noms.querySelectorAll('circle')]; PM3V.nomW = [];
}
function pm3Detach() {
  if (PM3V.G) PM3V.G.sc.traverse(o => { if (o.isLight && o.shadow && o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; } });
  if (PM3V.ctl) { PM3V.ctl.dispose(); PM3V.ctl = null; }
  const cv = T.renderer.domElement, gl = $('inspGl');
  if (PM3V.host && cv.parentNode === PM3V.host && gl) { gl.appendChild(cv); inspResize(); }
  PM3V.host = null; PM3V.nomK = '';
}
function pm3Render(L, K, dt) {
  const G = PM3V.G, host = PM3V.host; if (!G || !host) return;
  const w = host.clientWidth, h = host.clientHeight, R = T.renderer; if (w < 4 || h < 4) return;
  pm3Update(G, L.S, K, dt, L.C);
  if (w !== PM3V.w || h !== PM3V.h || PM3V.cut !== G.cut) { const nc = PM3V.cut !== G.cut; PM3V.w = w; PM3V.h = h; PM3V.cut = G.cut; G.cam.aspect = w / h; G.cam.updateProjectionMatrix(); if (nc || !PM3V.user) pm3Fit(); }
  R.getSize(PM3V.sz); if (PM3V.sz.x !== w || PM3V.sz.y !== h) R.setSize(w, h, false);   // l'atelier ou l'inspecteur ont pu le redimensionner
  PM3V.ctl.update();
  if (G.sc.userData.cle) qualityOmbre(G.sc.userData.cle, 2048);
  if (!chauffePrete(G.sc, G.cam)) return;
  R.getClearColor(PM3V.cc); const ca = R.getClearAlpha(); R.setClearColor(0x000000, 0);
  R.render(G.sc, G.cam); R.setClearColor(PM3V.cc, ca);
  pm3NomsPlace(L, G, w, h);
}
// Noms autour du moteur : au-dessus ou au-dessous de sa silhouette, rangés par rangées sans se chevaucher, reliés à leur point par un trait
function pm3NomsPlace(L, G, w, h) {
  const cam = G.cam, cp = cam.position, cq = cam.quaternion, on = !!L.S.show.noms;
  const nk = `${G.cut}|${on ? 1 : 0}|${L.S.view}|${w}|${h}|${cp.x.toFixed(3)},${cp.y.toFixed(3)},${cp.z.toFixed(3)}|${cq.x.toFixed(4)},${cq.y.toFixed(4)},${cq.z.toFixed(4)},${cq.w.toFixed(4)}`;
  if (PM3V.nomK === nk) return; PM3V.nomK = nk;
  const v = _pm.p, NM = pm3Noms(G.cut), sx = () => (v.x + 1) / 2 * w, sy = () => (1 - v.y) / 2 * h;
  let top = Infinity, bot = -Infinity;
  for (const z of [-PM_G.h, PM_G.h]) for (let k = 0; k < 24; k++) { const a = k / 24 * 2 * Math.PI; v.set(Math.cos(a), Math.sin(a), z).project(cam); top = Math.min(top, sy()); bot = Math.max(bot, sy()); }
  const mid = (top + bot) / 2, it = [], vec = L.S.view === '3d' && L.vc ? { r: 10 + L.vc.w + 8, b: 10 + L.vc.h + 4 } : null;
  NM.forEach(([, Pt, N], i) => {
    const el = PM3V.noms[i]; let vis = on && _pm.d.copy(cam.position).sub(Pt).dot(N) > 0;
    if (vis) { v.copy(Pt).project(cam); vis = v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1; }
    if (el.hidden === vis) el.hidden = !vis;
    PM3V.lead[i].style.display = PM3V.dots[i].style.display = vis ? '' : 'none';
    if (vis) { if (!PM3V.nomW[i]) PM3V.nomW[i] = el.offsetWidth; it.push({ i, el, ax: sx(), ay: sy(), wl: PM3V.nomW[i] || 90 }); }
  });
  [true, false].forEach(up => {
    const rows = [], L = it.filter(o => (o.ay < mid) === up).sort((a, b) => a.ax - b.ax);
    L.forEach(o => {   // 1) rangée et abscisse : la première rangée où le nom ne chevauche pas le précédent
      let x = clamp(o.ax - o.wl / 2, 6, w - o.wl - 6), r = 0;
      while (r < 3 && rows[r] !== undefined && x < rows[r] + 8) r++;
      if (r === 3) { r = 0; x = Math.min(w - o.wl - 6, rows[0] + 8); }
      o.r = r; o.x = x; rows[r] = x + o.wl;
    });
    // 2) ordonnées : juste au-dessus (au-dessous) de la silhouette ; si la place manque, toute la pile glisse pour rester dans le cadre
    const nR = rows.length, y0 = up ? top - 34 : bot + 12, st = up ? -26 : 26, last = y0 + st * (nR - 1);
    const sh = up ? Math.max(0, 4 - last) : Math.min(0, h - 24 - last);
    L.forEach(o => {
      const y = clamp(y0 + st * o.r + sh, 4, h - 24); let x = o.x;
      if (vec && y < vec.b && x < vec.r) x = vec.r;
      o.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      const ln = PM3V.lead[o.i], ex = clamp(o.ax, x + 8, x + o.wl - 8), ey = up ? y + 20 : y;
      ln.setAttribute('x1', o.ax.toFixed(1)); ln.setAttribute('y1', o.ay.toFixed(1)); ln.setAttribute('x2', ex.toFixed(1)); ln.setAttribute('y2', ey.toFixed(1));
      PM3V.dots[o.i].setAttribute('cx', o.ax.toFixed(1)); PM3V.dots[o.i].setAttribute('cy', o.ay.toFixed(1));
    });
  });
}
