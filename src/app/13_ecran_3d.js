// =====================================================================
// 6 sexies. Retours 3D de l'écran principal
// =====================================================================
// Teinte du bras (orange près d'une singularité, rouge en butée ou hors de portée, 150 ms de fondu), vecteur vitesse de l'outil Ẋ,
// ellipse de vitesse (2R, 3R, SCARA : dans le plan de travail ; 6 axes, Delta : ellipsoïde), anneau qui pulse sur l'outil tant qu'on
// ne l'a jamais attrapé, points A et B qu'on déplace à la souris, une trace par geste fait à la main (bleu : moteurs, orange : outil).
// Tout est créé à la première image (fbInit) et mis à jour par fbSync, appelé à la fin de syncScene.
const FB = { handT: -1e9, handK: 'q', ok: false, k: 0, want: null, skin: [], body: null, v: [0, 0, 0], vt: -1e9, vShow: false, tip: [0, 0, 0], hasTip: false, vd: [0, 0, 0], hasVd: false, rid: null, g: null, gp: null, gT: 0, ab: -1, abBad: false, singK: '', singCls: 'ok', ellK: '', abK: '' };
const FB_V = { min: 8, k: 0.2, lo: 30, hi: 150 };                // Ẋ : visible au-delà de 8 mm/s ; longueur |Ẋ| × 0,2 px bornée à 30…150 px à l'écran
const FB_TINT = { x: 0.3, bad: 0.38 };                            // opacité du voile posé sur le bras : près d'une singularité, en butée / hors de portée
const FB_ELL = { r2: 0.35, r3: 0.35, scara: 0.4, r6: 0.45, delta: 0.4 };   // demi-axes de l'ellipse : √λ (mm/rad) × k → mm dans la scène (≈ 30 % de la portée)
const FB_GEST = 12;                                               // traces de gestes gardées
// Un geste fait à la main (bandeau, outil tiré, télécommande, pupitre) : seul ce qui suit de près est tracé, pas un programme ni un essai
function fbHand(k) { FB.handT = performance.now(); FB.handK = k; }
function fbInit() {
  if (FB.ok || !T.ok) return; FB.ok = true;
  const scene = T.scene, xr = () => new THREE.MeshBasicMaterial({ depthTest: false, transparent: true, toneMapped: false });
  // Voile du bras : les pièces mobiles redessinées par-dessus elles-mêmes, en couleur unie translucide (les matières du robot ne changent pas)
  FB.tMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4, toneMapped: false });
  // Vecteur Ẋ : tige et pointe, en encre orange, par-dessus tout (cylindre et cône unitaires, mis à l'échelle en pixels à chaque image)
  FB.vMat = xr(); FB.vArrow = new THREE.Group();
  FB.vShaft = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 10), FB.vMat); FB.vHead = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 16), FB.vMat);
  [FB.vShaft, FB.vHead].forEach(m => { m.renderOrder = 23; FB.vArrow.add(m); }); FB.vArrow.visible = false; scene.add(FB.vArrow);
  FB.vTip = new THREE.Object3D(); scene.add(FB.vTip); FB.vLab = label('vx', '', FB.vTip, null); FB.vLab.off = true;
  // Ellipse de vitesse plane : contour pointillé (le disque plein est T.ell) ; ellipsoïde : volume léger et ses trois ellipses principales
  FB.eLineMat = new THREE.LineDashedMaterial({ dashSize: 7, gapSize: 5.5, transparent: true, depthTest: false, toneMapped: false });
  FB.eLine = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 72 }, () => V3())), FB.eLineMat); FB.eLine.frustumCulled = false; FB.eLine.renderOrder = 19; FB.eLine.visible = false; scene.add(FB.eLine);
  FB.e3Mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.12, depthWrite: false, toneMapped: false });
  FB.e3 = new THREE.Group(); FB.e3.add(new THREE.Mesh(new THREE.SphereGeometry(1, 36, 18), FB.e3Mat));
  FB.e3LineMat = new THREE.LineDashedMaterial({ dashSize: 0.1, gapSize: 0.07, transparent: true, depthTest: false, toneMapped: false });
  [[0, 1], [1, 2], [2, 0]].forEach(([a, b]) => { const pts = Array.from({ length: 73 }, (_, i) => { const t = i / 72 * Math.PI * 2, p = [0, 0, 0]; p[a] = Math.cos(t); p[b] = Math.sin(t); return V3(...p); }); const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), FB.e3LineMat); l.computeLineDistances(); l.renderOrder = 19; FB.e3.add(l); });
  FB.e3.visible = false; scene.add(FB.e3);
  // A → B : pointillé gris entre les deux points de la trajectoire
  FB.abMat = new THREE.LineDashedMaterial({ dashSize: 6, gapSize: 6, transparent: true, opacity: 0.85, toneMapped: false });
  FB.abLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(), V3()]), FB.abMat); FB.abLine.frustumCulled = false; FB.abLine.visible = false; scene.add(FB.abLine);
  // Outil : liseré blanc autour du disque orange, anneau qui pulse tant qu'on ne l'a pas attrapé
  const wb = new THREE.Mesh(new THREE.SphereGeometry(14, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, toneMapped: false })); wb.renderOrder = 20; T.handle.add(wb);
  { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.strokeStyle = '#fff'; x.lineWidth = 7; x.beginPath(); x.arc(64, 64, 56, 0, Math.PI * 2); x.stroke();
    FB.pulse = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true, toneMapped: false })); FB.pulse.renderOrder = 20; T.handle.add(FB.pulse); }
  ROBOTS.forEach(R => { R.gest = []; R.gestG = new THREE.Group(); R.g3.add(R.gestG); });
  fbTheme();
}
function fbTheme() {
  if (!FB.ok) return;
  const x = col(tok('--x')), xi = col(tok('--x-ink'));
  FB.vMat.color.copy(xi); FB.abMat.color.copy(col(tok('--mute'))); FB.eLineMat.color.copy(x); FB.e3Mat.color.copy(x); FB.e3LineMat.color.copy(x); FB.pulse.material.color.copy(x);
  FB.colX = x; FB.colBad = col(tok('--bad'));
}
// ---------- Teinte du bras : un voile sur les pièces mobiles (segments 1 et suivants ; le socle et la base restent tels quels) ----------
// Pas sur ce qui est collé ou imprimé dessus (décalques, étiquettes, encres) : la pièce qui le porte a déjà son voile, un second dessinait un rectangle plus foncé autour de « FANUC »
const fbMarque = o => !!o.userData.decal || /^(decal\||noir_marquage|etiquette|encre|serigraphie|tm\|lab-)/.test(o.material.name || '');
function fbSkin(R) {
  if (FB.body === R.body) return FB.skin;
  FB.body = R.body; FB.k = 0; FB.want = null;
  if (R.body._fbSkin) return FB.skin = R.body._fbSkin;
  const lit = m => m && !Array.isArray(m) && (m.isMeshStandardMaterial || m.isMeshPhongMaterial || m.isMeshLambertMaterial);
  const mobile = o => { for (let p = o; p; p = p.parent) if (p.userData.seg !== undefined) return p.userData.seg >= 1; return false; };
  const L = []; R.body.root.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o.userData.fbSkin && lit(o.material) && !fbMarque(o) && mobile(o)) L.push(o); });
  return FB.skin = R.body._fbSkin = L.map(o => { const s = new THREE.Mesh(o.geometry, FB.tMat); s.userData.fbSkin = true; s.raycast = () => {}; s.visible = false; s.renderOrder = 2; o.add(s); return s; });
}
function fbTint(R, q, dt) {
  const skin = fbSkin(R), show = v => { if (skin.length && skin[0].visible !== v) skin.forEach(s => { s.visible = v; }); };
  if (R.hitOn || T.op || schema || ecorche) { FB.k = 0; show(false); return; }   // choc : hitFx a la main ; vue opérateur, Schéma, Écorché : robot tel quel
  const lim = R.joints.some((J, i) => q[i] <= J.min + 0.25 || q[i] >= J.max - 0.25);
  let want = (R.mode === 'op' && R.err) || lim ? 'bad' : null;
  if (!want) {
    const sk = R.id + '|' + q.join(',');
    if (FB.singK !== sk) { FB.singK = sk; FB.singCls = singInfo(R, q).cls; }
    if (FB.singCls !== 'ok') want = 'x';      // mêmes seuils que la jauge
  }
  if (want) FB.want = want;
  FB.k = clamp(FB.k + (want ? 1 : -1) * (CALM.matches ? 1 : dt / 0.15), 0, 1);
  if (!FB.k) { FB.want = null; show(false); return; }
  FB.tMat.color.copy(FB.want === 'bad' ? FB.colBad : FB.colX); FB.tMat.opacity = FB.k * FB_TINT[FB.want]; show(true);
  if (FB.k < 1) T.busy = true;
}
// ---------- Jacobienne de position (mm/rad, mm/mm pour un axe prismatique), valeurs propres ----------
function fbJac(R, q) {
  const h = 1e-3, J = [[], [], []];
  for (let c = 0; c < q.length; c++) {
    const a = q.slice(), b = q.slice(); a[c] += h; b[c] -= h; const fa = fkOK(R, a), fb = fkOK(R, b); if (fa.err || fb.err) return null;
    const s = R.joints[c].unit === '°' ? 2 * h * DEG : 2 * h; for (let r = 0; r < 3; r++) J[r].push((fa.tip[r] - fb.tip[r]) / s);
  }
  return J;
}
// Matrice symétrique 3 × 3 : valeurs propres et vecteurs propres (méthode de Jacobi)
function eig3(A) {
  const a = A.map(r => r.slice()), V = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let it = 0; it < 40; it++) {
    let p = 0, q = 1, m = Math.abs(a[0][1]); if (Math.abs(a[0][2]) > m) { q = 2; m = Math.abs(a[0][2]); } if (Math.abs(a[1][2]) > m) { p = 1; q = 2; m = Math.abs(a[1][2]); }
    if (m < 1e-10 * (Math.abs(a[0][0]) + Math.abs(a[1][1]) + Math.abs(a[2][2]) + 1e-12)) break;
    const th = 0.5 * Math.atan2(2 * a[p][q], a[q][q] - a[p][p]), c = Math.cos(th), s = Math.sin(th);
    for (let k = 0; k < 3; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c * x - s * y; a[k][q] = s * x + c * y; }
    for (let k = 0; k < 3; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c * x - s * y; a[q][k] = s * x + c * y; }
    for (let k = 0; k < 3; k++) { const x = V[k][p], y = V[k][q]; V[k][p] = c * x - s * y; V[k][q] = s * x + c * y; }
  }
  return { l: [a[0][0], a[1][1], a[2][2]], v: [0, 1, 2].map(j => [V[0][j], V[1][j], V[2][j]]) };
}
const _fbM = { m: null };
function fbEllipse(R, q, tip) {
  const plan = R.id === 'r2' || R.id === 'r3' || R.id === 'scara', on = ellOn && !playing;
  if (!on) { FB.eLine.visible = false; FB.e3.visible = false; FB.ellK = ''; return; }
  const ek = R.id + '|' + q.join(',') + '|' + tip.join(',');
  if (FB.ellK === ek && !(plan && calcOpen && level === 'sup')) {
    if (plan) { T.ell.visible = true; FB.eLine.visible = true; FB.e3.visible = false; }
    else { FB.eLine.visible = false; FB.e3.visible = true; }
    return;
  }
  FB.eLine.visible = false; FB.e3.visible = false;
  const J = fbJac(R, q); if (!J) { FB.ellK = ''; return; }
  FB.ellK = ek;
  const dot = (u, v) => u.reduce((s, x, i) => s + x * v[i], 0);
  if (plan) {
    const M00 = dot(J[0], J[0]), M01 = dot(J[0], J[1]), M11 = dot(J[1], J[1]), tr = M00 + M11, d = Math.sqrt(Math.max(0, tr * tr / 4 - (M00 * M11 - M01 * M01)));
    const k = FB_ELL[R.id] || 0.3, a = Math.max(1.5, Math.sqrt(tr / 2 + d) * k), b = Math.max(1.5, Math.sqrt(Math.max(0, tr / 2 - d)) * k), th = 0.5 * Math.atan2(2 * M01, M00 - M11), z = tip[2] + (R.floorTool ? 4 : 2);
    T.ell.visible = true; T.ellMat.opacity = 0.1; T.ell.position.set(tip[0], tip[1], z); T.ell.rotation.set(0, 0, th); T.ell.scale.set(a, b, 1);
    const P = FB.eLine.geometry.attributes.position, c = Math.cos(th), s = Math.sin(th);
    for (let i = 0; i < 72; i++) { const t = i / 72 * Math.PI * 2, u = a * Math.cos(t), v = b * Math.sin(t); P.setXYZ(i, tip[0] + c * u - s * v, tip[1] + s * u + c * v, z); }
    P.needsUpdate = true; FB.eLine.computeLineDistances(); FB.eLine.visible = true;
  } else {
    const M = [0, 1, 2].map(i => [0, 1, 2].map(j => dot(J[i], J[j]))), E = eig3(M), ax = E.l.map(l => Math.max(1.5, Math.sqrt(Math.max(0, l)) * (FB_ELL[R.id] || 0.3)));
    const v = E.v, w = [v[0][1] * v[1][2] - v[0][2] * v[1][1], v[0][2] * v[1][0] - v[0][0] * v[1][2], v[0][0] * v[1][1] - v[0][1] * v[1][0]];      // repère direct
    const m = _fbM.m || (_fbM.m = new THREE.Matrix4()); m.makeBasis(V3(...v[0]), V3(...v[1]), V3(...w));
    FB.e3.position.set(tip[0], tip[1], tip[2]); FB.e3.quaternion.setFromRotationMatrix(m); FB.e3.scale.set(ax[0], ax[1], ax[2]); FB.e3.visible = true;
  }
}
// ---------- Vecteur vitesse de l'outil Ẋ (dérivée lissée de la pose affichée), dessiné en pixels d'écran ----------
const _fbY = { a: null, b: null, c: null, d: null };
function fbVelocity(R, tip, dt, now) {
  if (FB.rid !== R.id) { FB.rid = R.id; FB.hasTip = false; FB.hasVd = false; FB.v[0] = FB.v[1] = FB.v[2] = 0; FB.g = null; FB.gp = null; FB.vt = -1e9; }
  if (FB.hasTip && dt > 0) {
    for (let i = 0; i < 3; i++) FB.v[i] = ((tip[i] - FB.tip[i]) / dt) * 0.6 + FB.v[i] * 0.4;
  }
  FB.tip[0] = tip[0]; FB.tip[1] = tip[1]; FB.tip[2] = tip[2]; FB.hasTip = true;
  const sp = Math.hypot(FB.v[0], FB.v[1], FB.v[2]);
  if (sp > FB_V.min) { FB.vt = now; FB.vs = sp; FB.vd[0] = FB.v[0] / sp; FB.vd[1] = FB.v[1] / sp; FB.vd[2] = FB.v[2] / sp; FB.hasVd = true; }
  const show = FB.vShow = now - FB.vt < 180 && FB.hasVd && !T.op;
  FB.vArrow.visible = show; FB.vLab.off = !show;
  if (!show) return;
  const cam = T.camera, y = _fbY.a || (_fbY.a = V3(0, 1, 0)), dv = _fbY.b || (_fbY.b = V3()), pa = _fbY.c || (_fbY.c = V3()), pb = _fbY.d || (_fbY.d = V3());
  const z0 = tip[2] + (R.floorTool ? 4 : 0), d = FB.vd;
  pa.set(tip[0], tip[1], z0); const px = 2 * pa.distanceTo(cam.position) * Math.tan(cam.fov * DEG / 2) / (T.vh || T.h || 1);      // mm par pixel à la hauteur de l'outil
  const Lp = clamp(FB.vs * FB_V.k, FB_V.lo, FB_V.hi), L = Lp * px, hl = 13 * px, hr = 6 * px, r = 2 * px;
  dv.set(d[0], d[1], d[2]); FB.vArrow.position.copy(pa); FB.vArrow.quaternion.setFromUnitVectors(y, dv);
  FB.vShaft.scale.set(r, Math.max(px, L - hl), r); FB.vShaft.position.set(0, (L - hl) / 2, 0); FB.vHead.scale.set(hr, hl, hr); FB.vHead.position.set(0, L - hl / 2, 0);
  FB.vTip.position.set(tip[0] + d[0] * L, tip[1] + d[1] * L, z0 + d[2] * L);
  const h = `Ẋ ${frInt(FB.vs)} mm/s`; if (FB.vLab.html !== h) { FB.vLab.html = h; FB.vLab.el.textContent = h; }
  // pastille posée au-delà de la pointe, dans la direction de la flèche à l'écran
  pb.copy(FB.vTip.position).project(cam); pa.project(cam);
  let ux = (pb.x - pa.x) * T.w / 2, uy = -(pb.y - pa.y) * T.h / 2; const n = Math.hypot(ux, uy) || 1; ux /= n; uy /= n;
  const k = Math.abs(ux) * (h.length * 3.6 + 9) + Math.abs(uy) * 11 + 8; FB.vLab.dx = ux * k; FB.vLab.dy = -uy * k;
  T.busy = true;
}
// ---------- Étiquette de l'outil : « Outil · glisse-moi » jusqu'au premier geste, la position pendant qu'on le tire, « hors de portée » ----------
// Après le premier geste, elle s'efface : l'étiquette « Outil » du repère outil suffit (elle est masquée tant que la nôtre est là).
function fbToolLab(R) {
  const L = T.toolLab, bad = R.mode === 'op' && !!R.err, t = bad ? 'hors de l’espace de travail' : T.drag ? fbDragTxt(R) : T.dragged || UI.ecran === 'courbes' ? '' : 'Outil · glisse-moi';
  if (t && L.html !== t) { L.html = t; L.el.textContent = t; }
  L.el.classList.toggle('bad', bad); L.off = !t || (FB.vShow && !bad);
  const F = R.frmTool || (R.frmTool = T.frm.find(f => f.rid === R.id && f.html === 'Outil'));
  if (F) F.off = !!t && !L.off;
}
// Texte de l'étiquette de l'outil pendant qu'on le tire
function fbDragTxt(R) { const t = fkSafe(R, R.q).tip; return R.floorTool || R.planar ? `x ${frInt(t[0])} · y ${frInt(t[1])} mm` : `x ${frInt(t[0])} · y ${frInt(t[1])} · z ${frInt(t[2])} mm`; }
// ---------- Traces des gestes faits à la main ----------
function gestMesh(R, g) {
  if (g.mesh) { R.gestG.remove(g.mesh); g.mesh.geometry.dispose(); g.mesh = null; }
  g.dirty = false; if (g.pts.length < 2) return;
  const curve = new THREE.CatmullRomCurve3(g.pts.map(p => V3(p[0], p[1], p[2])), false, 'centripetal');
  g.mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.min(600, g.pts.length * 2), 2.5, 6, false), T.trMat[g.type === 'q' ? 'J' : 'L']); R.gestG.add(g.mesh);
}
function gestEnd(R) { const g = FB.g; if (g && g.dirty) gestMesh(R, g); FB.g = null; }
function gestClear(R) { if (!R || !R.gest) return; R.gest.forEach(g => { if (g.mesh) { R.gestG.remove(g.mesh); g.mesh.geometry.dispose(); } }); R.gest = []; FB.g = null; }
function gestStep(R, tip, now) {
  const p = [tip[0], tip[1], tip[2] + (R.floorTool ? 2.5 : 0)], prev = FB.gp; FB.gp = p;
  if (playing || !prev || now - FB.handT > 700) { gestEnd(R); return; }
  if (dist(p, prev) < 0.3) { if (FB.g && now - FB.gT > 250) gestEnd(R); return; }
  FB.gT = now;
  const type = FB.handK;
  if (!FB.g || FB.g.type !== type) {
    gestEnd(R); FB.g = { type, pts: [prev], mesh: null, dirty: true, bt: 0 }; R.gest.push(FB.g);
    while (R.gest.length > FB_GEST) { const o = R.gest.shift(); if (o.mesh) { R.gestG.remove(o.mesh); o.mesh.geometry.dispose(); } }
  }
  const g = FB.g; if (dist(p, g.pts[g.pts.length - 1]) > 2) { g.pts.push(p); g.dirty = true; }
  if (g.dirty && now - g.bt > 90) { g.bt = now; gestMesh(R, g); }
}
// A et B servent à comparer MoveJ et MoveL : montrés dans Courbes, dans les leçons qui en parlent (panneau « tr »), et dès qu'un mouvement les joue.
// Ailleurs (Piloter, choix d'un poste), deux points sans explication gênaient la lecture.
function abVu(R) {
  if (UI.ecran === 'courbes' || playing || FB.ab != null && FB.ab >= 0) return true;
  if (UI.ecran === 'lecons') { const st = MS[R.id], m = st && MISSIONS[R.id][st.i]; return !!m && (/\btr\b/.test(m.pan || '') || /MoveJ|MoveL|\bA et B\b|de A à B/.test([m.t, m.title, m.task, m.hint, m.ask && m.ask.q].join(' '))); }
  return R.traces.some(t => t.kind !== 'P');
}
// ---------- Points A et B : on les attrape et on les déplace (MGI de chacun, refusé hors de portée) ----------
function abNear(cv, e) {
  const R = cur, r = cv.getBoundingClientRect(), v = V3(); let best = -1, bd = 22;
  if (abVu(R)) R.poses.slice(0, 2).forEach((p, k) => { v.set(p.tip[0], p.tip[1], p.tip[2]).project(T.camera); if (v.z > 1) return; const d = Math.hypot((v.x + 1) / 2 * r.width - (e.clientX - r.left), (1 - v.y) / 2 * r.height - (e.clientY - r.top)); if (d < bd) { bd = d; best = k; } });
  return { k: best, d: bd };
}
function abMove(R, k, hit) {
  const p = R.poses[k]; if (!p) return;
  const op = p.op.slice(), n = R.floorTool ? 2 : 3;
  for (let i = 0; i < n; i++) op[i] = Math.round(clamp(hit[i], R.ops[i].min, R.ops[i].max));
  const r = solveIK(R, op, p.cfg, p.q); FB.abBad = !r.q; if (!r.q) return;
  const np = mkPose(R, r.q); if (!np) return; np.name = p.name; R.poses[k] = np;
  R.traces = R.traces.filter(t => t.kind === 'P'); rebuildTraces(R); R.msg = null;
}
function fbMarks(R) {
  const A = R.poses[0], B = R.poses[1], on = !!(A && B) && !T.op && UI.ecran !== 'courbes' && abVu(R); FB.abLine.visible = on;      // écran Courbes : le chemin MoveL est cette droite
  if (on) {
    const z = R.floorTool ? 1.5 : 0, ak = `${R.id}|${A.tip[0]}|${A.tip[1]}|${A.tip[2]}|${B.tip[0]}|${B.tip[1]}|${B.tip[2]}|${z}`;
    if (FB.abK !== ak) {
      FB.abK = ak;
      const P = FB.abLine.geometry.attributes.position;
      P.setXYZ(0, A.tip[0], A.tip[1], A.tip[2] + z); P.setXYZ(1, B.tip[0], B.tip[1], B.tip[2] + z); P.needsUpdate = true;
      FB.abMat.dashSize = FB.abMat.gapSize = R.id === 'r6' || R.id === 'delta' ? 12 : 6; FB.abLine.computeLineDistances();
    }
  }
  R.mks.forEach((m, i) => { const L = m.userData.lab || (m.userData.lab = T.labels.find(l => l.obj === m)); if (L) { L.el.classList.toggle('drag', FB.ab === i); L.el.classList.toggle('bad', FB.ab === i && FB.abBad); } });
}
// ---------- Appelé à la fin de syncScene ----------
function fbSync(R, F) {
  fbInit(); if (!FB.ok) return;
  const now = performance.now(), dt = T.dt > 0 ? T.dt / 1000 : 0, q = R.qv || R.q;
  fbTint(R, q, dt);
  fbVelocity(R, F.tip, dt, now);
  fbToolLab(R);
  fbEllipse(R, q, F.tip);
  gestStep(R, F.tip, now);
  T.ink.visible = false;                                         // les traces de gestes remplacent l'encre du stylo
  const pulse = !T.dragged && !CALM.matches && !playing && !T.op; FB.pulse.visible = pulse;
  if (pulse) { const u = (now % 1400) / 1400, s = 0.7 + 1.7 * u; FB.pulse.scale.set(46 * s, 46 * s, 1); FB.pulse.material.opacity = 0.9 * (1 - u); }
  fbMarks(R);
  vueDessin(R, F);                                              // traits de l'écran Piloter : 13_vue_3d.js
  cbScene(R);                                                   // chemins de l'écran Courbes : 13_ecran_courbes.js
  lecScene(R, F);                                               // plaque, bras de levier, colonnes de J des leçons : 13_lecons_scene.js
}
// Tests de la scène (joués par selfTestEcran, 11_navigation.js) : f(add, attend) ; attend(R) affiche le robot à sa posture de départ, hors atelier. L'aspect, le robot et la caméra sont rendus après
const essai3D = f => TESTS_ECRAN.push(add => {
  if (!T.ok) return; const S = { r: cur.id, sc: schema, ec: ecorche, dt: T.dt, p: T.camera.position.clone() };
  try { schema = ecorche = false; f(add, R => { selectRobot(R.id); if (R.wk) wkClose(R); poserQ(R, R.q0); }); }
  finally { schema = S.sc; ecorche = S.ec; T.camera.position.copy(S.p); T.camera.updateMatrixWorld(); selectRobot(S.r); selfTestImage(16); T.dt = S.dt; }
});
// Voile du bras : pas de second voile sur les décalques et les étiquettes
essai3D((add, attend) => {
  const V = ROBOTS.map(R => { attend(R); selfTestImage(16); const L = fbSkin(R).map(s => s.parent), M = []; R.body.root.traverse(o => { if (o.isMesh && !o.userData.fbSkin && !Array.isArray(o.material) && (o.userData.decal || /^decal\||^noir_marquage|^etiquette/.test(o.material.name || ''))) M.push(o); }); return { id: R.id, n: L.length, m: M.length, faux: M.filter(o => L.includes(o)).length }; });
  add('Voile du bras : ni décalque ni étiquette', V.every(v => v.n > 10 && !v.faux) && V.reduce((t, v) => t + v.m, 0) > 4, V.map(v => `${v.id} ${v.n} pièces, ${v.m} marquages${v.faux ? ', ' + v.faux + ' voilés' : ''}`).join(' ; '));
});
// Schéma : toute pièce éclairée du robot est aussi pâle que le reste, tracés du schéma exceptés ; en sortant, chacune retrouve sa matière, celle qu'elle partage avec les ateliers
essai3D((add, attend) => {
  const pleines = [], rendues = [];
  ROBOTS.forEach(R => {
    attend(R); schema = false; selfTestImage(16); const K = R.kit, aide = new Set([...K.sk, ...K.triads, ...K.arcs.map(a => a && a.g), ...K.arrows.map(a => a && a.g), ...K.motors.map(m => m.grp)]), P = [];
    const voir = o => { if (!o.visible || aide.has(o) || o.userData.fbSkin) return; if (o.isMesh && !Array.isArray(o.material) && !o.material.isMeshBasicMaterial && !K.rings.includes(o.material)) P.push([o, o.material]); o.children.forEach(voir); }; voir(R.body.root);
    schema = true; selfTestImage(16); P.forEach(([o]) => { if (!(o.material.transparent && o.material.opacity <= 0.17)) pleines.push(R.id + ' ' + (o.material.userData.px || o.material.name || '?')); });
    schema = false; selfTestImage(16); P.forEach(([o, m]) => { if (o.material !== m || SCHEMA_MAT.has(m) && m.opacity < 0.5) rendues.push(R.id); });
  });
  add('Schéma : aucune pièce du robot ne reste pleine', !pleines.length && SCHEMA_MAT.size > 5, pleines.length ? [...new Set(pleines)].join(', ') : SCHEMA_MAT.size + ' matières des postes doublées');
  add('Schéma : en sortant, chaque pièce retrouve sa matière', !rendues.length, [...new Set(rendues)].join(', '));
});
// Portique du Delta : caméra derrière un montant ; tout ce qui est vissé dessus s'efface avec lui, l'autre côté reste plein
essai3D((add, attend) => {
  attend(DELTA); const R = DELTA, monts = R.decor.filter(it => it.box.max.y - it.box.min.y < 100), op = monts.map(() => []), b = new THREE.Box3(), c = V3();
  monts.forEach((it, i) => {
    const d = it.box.getCenter(V3()); T.camera.position.set(2.1 * d.x, 2.1 * d.y, R.view.target[2] + 60); T.camera.updateMatrixWorld(); for (let k = 0; k < 4; k++) selfTestImage(2000);
    R.env.traverse(o => {      // boîte des seuls triangles dessinés : deux mailles partagent leurs sommets
      if (!o.isMesh || !o.material.isMeshStandardMaterial) return; const P = o.geometry.attributes.position, I = o.geometry.index, n = Math.min(o.geometry.drawRange.count, I ? I.count : P.count); b.makeEmpty(); for (let k = 0; k < n; k++) b.expandByPoint(c.fromBufferAttribute(P, I ? I.getX(k) : k).applyMatrix4(o.matrixWorld)); b.getCenter(c);
      const j = b.max.y - b.min.y < 200 && b.max.x < -600 && b.min.x > -750 && b.min.z > R.floorZ + 320 && c.z < 305 ? monts.findIndex(m => c.y * m.box.min.y > 0 && Math.abs(c.y) > 555) : -1; if (j >= 0) op[i].push([j === i, o.material.opacity]); });
  });
  const bon = op.map(L => L.filter(e => e[0]).length > 5 && L.every(([sien, o]) => sien ? o < 0.2 : o > 0.95));
  add('Delta : les équerres du portique s’effacent avec leur montant', monts.length === 2 && bon.every(Boolean), op.map(L => `${L.filter(e => e[0]).length} pièces, opacité ${fr(Math.max(0, ...L.filter(e => e[0]).map(e => e[1])), 2)} ; en face ${fr(Math.min(1, ...L.filter(e => !e[0]).map(e => e[1])), 2)}`).join(' | '));
});
// Écorché du Delta : le câble de la baie arrive dans une prise entière, que le plan de coupe ne touche pas
essai3D((add, attend) => {
  attend(DELTA); const R = DELTA, c = V3(); ecorche = true; selfTestImage(16); const prise = []; R.body.root.traverse(o => { if (o.isMesh && o.userData.coupe === 'entier') prise.push(o); }); const B = prise[0] && new THREE.Box3().setFromObject(prise[0]), ab = [];
  if (B) R.parts.forEach(({ o, m0 }) => { if (m0 !== T.M.cable) return; const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i++) if (B.containsPoint(c.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld))) { ab.push(o); return; } });
  add('Delta, écorché : le câble de la baie finit dans sa prise', prise.length === 1 && prise[0].visible && !(prise[0].material.clippingPlanes || []).length && ab.length >= 2, `${prise.length} prise entière, ${ab.length} câbles y entrent`);
});
