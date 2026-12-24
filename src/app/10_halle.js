// =====================================================================
// 6 ter. Halle, lumière de plafond, poste opérateur, plaques et autocollants
// =====================================================================
// La halle est commune aux cinq robots : on la pose sous le robot affiché (son sol est le sol de sa cellule). Murs et plafond ne se voient que de l'intérieur :
// une paroi derrière laquelle passe la caméra disparaît avec ce qui y est accroché (vue en maison de poupée). Ils ne portent pas d'ombre ; le sol les reçoit.
const HALL = { x0: -3600, x1: 4600, y0: -4600, y1: 3600, h: 5200 };
const hallZ = R => R.floorZ ?? -24;                                   // 6 axes : sa dalle de cellule (24 mm) est posée sur le sol de la halle
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const canvasTex = (c, o = {}) => { const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = o.aniso ?? 8; if (o.wrap !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const seeded = s => () => (s = s * 16807 % 2147483647) / 2147483647;          // même halle à chaque chargement
function uvScale(g, su, sv) { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * su, a.getY(i) * sv); a.needsUpdate = true; return g; }
function uvMap(g, u0, v0, u1, v1) { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, u0 + a.getX(i) * (u1 - u0), v0 + a.getY(i) * (v1 - v0)); a.needsUpdate = true; return g; }
const planeY = (w, h) => new THREE.PlaneGeometry(w, h).rotateX(Math.PI / 2).rotateZ(Math.PI);     // plan vertical tourné vers +Y
const decorStripe = () => T.stripeD || (T.stripeD = new THREE.MeshStandardMaterial({ map: T.M.stripe.map, roughness: 0.55, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));

// Ombres douces de plafond (PCSS) : on remplace le filtrage « PCF doux » de three.js r128. Recherche des bloqueurs autour du point, puis filtrage
// sur un rayon proportionnel à leur distance : l'ombre est nette au contact (pied du robot) et s'adoucit avec la hauteur (bras, outil, pièces tenues).
// shadow.radius porte la taille apparente de la source (rayon de filtrage, en UV de la carte d'ombre, par unité de profondeur de la caméra d'ombre).
// shadow.radius = 0 : ombres simples (paliers légers du mode Auto, qualityOmbre) : quatre lectures interpolées sur un texel (pcssSimple) au lieu de vingt-huit.
// C'est un uniforme : passer des unes aux autres ne recompile rien, et pcssShadow est inchangée. WebGL 1 (ni dérivées ni textureLod) : même code, le biais
// de pente y est remplacé par un cône plus large (PCSS_CONE).
const SOFT_K = 0.062;
function softShadows(webgl2) {
  const C = THREE.ShaderChunk, key = '#elif defined( SHADOWMAP_TYPE_PCF_SOFT )', src = C.shadowmap_pars_fragment;
  if (!src || !src.includes(key) || !src.includes('float getShadow(') || !src.includes('shadowCoord.z += shadowBias;') || src.includes('pcssShadow')) return false;
  const fn = `
	#define PCSS_BLK 10
	#define PCSS_PCF 18
	#define PCSS_MAXR 0.0125
	#define PCSS_CONE ${webgl2 ? '0.02' : '0.22'}
	#define PCSS_TEX( m, uv ) ${webgl2 ? 'textureLod( m, uv, 0.0 )' : 'texture2D( m, uv )'}
	vec2 pcssG = vec2( 0.0 );
	${webgl2 ? 'void pcssGrad( vec3 c ) { vec3 sx = dFdx( c ), sy = dFdy( c ); float det = sx.x * sy.y - sx.y * sy.x; pcssG = abs( det ) > 1e-14 ? clamp( vec2( sy.y * sx.z - sx.y * sy.z, sx.x * sy.z - sy.x * sx.z ) / det, -1.5, 1.5 ) : vec2( 0.0 ); }' : ''}
	float pcssNoise( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
	vec2 pcssDisk( float i, float n, float phi ) { float r = sqrt( ( i + 0.5 ) / n ), t = i * 2.39996323 + phi; return r * vec2( cos( t ), sin( t ) ); }
	float pcssShadow( sampler2D map, vec2 mapSize, float k, vec4 c ) {
		float zR = c.z, phi = 6.2831853 * pcssNoise( gl_FragCoord.xy );
		vec2 g = pcssG;
		float search = clamp( zR * k, 2.0 / mapSize.x, PCSS_MAXR ), sum = 0.0, n = 0.0;
		for ( int i = 0; i < PCSS_BLK; i ++ ) {
			vec2 o = pcssDisk( float( i ), float( PCSS_BLK ), phi ) * search;
			float d = unpackRGBAToDepth( PCSS_TEX( map, c.xy + o ) );
			if ( d < zR + dot( g, o ) - length( o ) * PCSS_CONE ) { sum += d; n += 1.0; }
		}
		if ( n < 0.5 ) return 1.0;
		float r = clamp( ( zR - sum / n ) * k, 1.5 / mapSize.x, PCSS_MAXR ), lit = 0.0;
		for ( int i = 0; i < PCSS_PCF; i ++ ) {
			vec2 o = pcssDisk( float( i ), float( PCSS_PCF ), phi ) * r;
			lit += step( zR + dot( g, o ) - length( o ) * PCSS_CONE, unpackRGBAToDepth( PCSS_TEX( map, c.xy + o ) ) );
		}
		return lit / float( PCSS_PCF );
	}
	float pcssSimple( sampler2D map, vec2 mapSize, vec4 c ) {
		vec2 g = pcssG, uv = c.xy * mapSize - 0.5, f = fract( uv ), b = ( floor( uv ) + 0.5 ) / mapSize - c.xy, e = vec2( 1.0 / mapSize.x, 0.0 );
		vec4 s = step( vec4( c.z - 1.5 * PCSS_CONE / mapSize.x ) + vec4( dot( g, b ), dot( g, b + e.xy ), dot( g, b + e.yx ), dot( g, b + e.xx ) ), vec4(
			unpackRGBAToDepth( PCSS_TEX( map, c.xy + b ) ), unpackRGBAToDepth( PCSS_TEX( map, c.xy + b + e.xy ) ),
			unpackRGBAToDepth( PCSS_TEX( map, c.xy + b + e.yx ) ), unpackRGBAToDepth( PCSS_TEX( map, c.xy + b + e.xx ) ) ) );
		return mix( mix( s.x, s.y, f.x ), mix( s.z, s.w, f.x ), f.y );
	}
`;
  C.shadowmap_pars_fragment = src.replace('float getShadow(', fn + '\tfloat getShadow(')
    .replace('shadowCoord.z += shadowBias;', 'shadowCoord.z += shadowBias;' + (webgl2 ? '\n\t\tpcssGrad( shadowCoord.xyz );' : ''))
    .replace(key, key + '\n\t\t\tif ( shadowRadius < 1e-5 ) shadow = pcssSimple( shadowMap, shadowMapSize, shadowCoord );\n\t\t\telse shadow = pcssShadow( shadowMap, shadowMapSize, shadowRadius, shadowCoord );\n\t\t#elif defined( PCSS_UNUSED )');
  return true;
}

// Sans carte graphique (decorLeger, decor.js) : un reflet est lu dans un seul niveau de flou au lieu d'être interpolé entre deux (quatre lectures de texture au lieu de huit :
// 5 à 10 % de l'image, mesuré). Le niveau est tiré au pixel, au prorata (trame de Jimenez 2014) : pris au plus proche, il dessinait des plaques sur les tôles et les plastiques. Un sommet
// (SOL_SOMMETS, decor.js) n'a pas de pixel : niveau le plus proche. Appelé avant toute compilation ; si three.js change, le remplacement ne se fait pas et rien ne casse.
function refletsSimples() {
  const C = THREE.ShaderChunk, src = C.cube_uv_reflection_fragment || '', neuf = src.replace(/float mipF = fract\( mip \);\s*float mipInt = floor\( mip \);/, `float mipF = 0.0;
#ifdef SOL_SOMMETS
		float mipInt = floor( mip + 0.5 );
#else
		float mipInt = floor( mip + fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) );
#endif`);
  C.cube_uv_reflection_fragment = neuf; return neuf !== src;
}
// Un groupe caché n'est pas parcouru à chaque image : les matrices des quatre robots qu'on ne voit pas (trois quarts des nœuds de la scène) restent en l'état. three.js
// les recalcule dès que le groupe se montre (la scène, au-dessus, ne force rien : scene.matrixAutoUpdate, init3D) ; updateMatrixWorld(true) les met à jour même caché (essais du MGD, construction).
function parcoursVisible(g) { g.updateMatrixWorld = function (force) { if (force || this.visible) THREE.Object3D.prototype.updateMatrixWorld.call(this, force); }; return g; }

// ---------- Textures dessinées une fois : béton lissé, bardage, parpaings, bac acier, fenêtres, porte sectionnelle, signalisation ----------
function concreteTex() {
  const S = 1024, [c, x] = mkCanvas(S, S), r = seeded(7);
  x.fillStyle = '#B2B4B6'; x.fillRect(0, 0, S, S);
  const wrap = (cx, cy, rad, f) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { const X = cx + dx, Y = cy + dy; if (X + rad > 0 && X - rad < S && Y + rad > 0 && Y - rad < S) f(X, Y); } };
  for (let i = 0; i < 90; i++) {
    const cx = r() * S, cy = r() * S, rad = 60 + r() * 240, a = 0.025 + r() * 0.05, k = r() < 0.5 ? '255,255,255' : '64,66,70';
    wrap(cx, cy, rad, (X, Y) => { const g = x.createRadialGradient(X, Y, 0, X, Y, rad); g.addColorStop(0, `rgba(${k},${a})`); g.addColorStop(1, `rgba(${k},0)`); x.fillStyle = g; x.fillRect(X - rad, Y - rad, 2 * rad, 2 * rad); });
  }
  for (let i = 0; i < 16000; i++) { const s = 0.6 + r() * 1.6; x.fillStyle = r() < 0.5 ? `rgba(58,60,64,${0.07 + r() * 0.14})` : `rgba(250,250,248,${0.05 + r() * 0.12})`; x.fillRect(r() * S, r() * S, s, s); }
  for (let i = 0; i < 480; i++) { const w = 1.5 + r() * 3.5; x.fillStyle = `rgba(${118 + r() * 60 | 0},${112 + r() * 55 | 0},${104 + r() * 50 | 0},${0.16 + r() * 0.2})`; x.beginPath(); x.ellipse(r() * S, r() * S, w, w * (0.5 + r() * 0.5), r() * 3, 0, 7); x.fill(); }
  x.lineWidth = 1.2; for (let i = 0; i < 30; i++) { x.strokeStyle = `rgba(255,255,255,${0.02 + r() * 0.03})`; x.beginPath(); x.arc(r() * S, r() * S, 80 + r() * 220, r() * 6, r() * 6 + 1 + r() * 2); x.stroke(); }
  x.fillStyle = 'rgba(48,51,56,0.7)'; x.fillRect(0, 0, S, 3); x.fillRect(0, 0, 3, S);                     // joint de sciage : une dalle de 3 m par répétition
  x.fillStyle = 'rgba(255,255,255,0.22)'; x.fillRect(0, 3, S, 1); x.fillRect(3, 0, 1, S);
  return canvasTex(c, { aniso: 16 });
}
function panelTex() {
  const [c, x] = mkCanvas(256, 512), r = seeded(11);
  x.fillStyle = '#E3E6E9'; x.fillRect(0, 0, 256, 512);
  for (let u = 16; u < 256; u += 32) { x.fillStyle = 'rgba(255,255,255,0.55)'; x.fillRect(u, 0, 2, 512); x.fillStyle = 'rgba(112,120,130,0.13)'; x.fillRect(u + 2, 0, 2, 512); }
  for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(105,112,122,${r() * 0.05})`; x.fillRect(r() * 256, r() * 512, 1, 1 + r() * 3); }
  x.fillStyle = 'rgba(68,74,82,0.55)'; x.fillRect(0, 0, 3, 512); x.fillStyle = 'rgba(255,255,255,0.7)'; x.fillRect(3, 0, 1, 512);
  return canvasTex(c);
}
function blockTex() {
  const [c, x] = mkCanvas(512, 256), r = seeded(23);
  x.fillStyle = '#B4BAC1'; x.fillRect(0, 0, 512, 256);
  for (let row = 0; row < 4; row++) for (let k = -1; k < 4; k++) { const v = (r() - 0.5) * 10 | 0; x.fillStyle = `rgb(${203 + v},${208 + v},${214 + v})`; x.fillRect(k * 128 + (row % 2 ? 64 : 0) + 2, row * 64 + 2, 124, 60); }
  for (let i = 0; i < 7000; i++) { x.fillStyle = `rgba(86,92,100,${r() * 0.08})`; x.fillRect(r() * 512, r() * 256, 1.3, 1.3); }
  return canvasTex(c);
}
function deckTex() {
  const [c, x] = mkCanvas(256, 32), g = x.createLinearGradient(0, 0, 256, 0);
  [[0, '#C4C9CF'], [0.16, '#E4E7EA'], [0.32, '#EFF1F3'], [0.48, '#D6DADF'], [0.6, '#BFC4CA'], [0.8, '#DADEE2'], [1, '#C4C9CF']].forEach(([o, k]) => g.addColorStop(o, k));
  x.fillStyle = g; x.fillRect(0, 0, 256, 32); return canvasTex(c);
}
function windowTex() {
  const [c, x] = mkCanvas(512, 256), g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#C7D9EC'); g.addColorStop(0.6, '#E2EBF5'); g.addColorStop(1, '#F3F6FA'); x.fillStyle = g; x.fillRect(0, 0, 512, 256);
  x.fillStyle = 'rgba(255,255,255,0.32)'; [[50, 40], [250, 24], [370, 52]].forEach(([u, w]) => { x.beginPath(); x.moveTo(u, 256); x.lineTo(u + w, 256); x.lineTo(u + w + 90, 0); x.lineTo(u + 90, 0); x.fill(); });
  x.fillStyle = '#7B838C'; x.fillRect(0, 0, 512, 10); x.fillRect(0, 246, 512, 10); [0, 167, 335, 502].forEach(u => x.fillRect(u, 0, 10, 256)); x.fillRect(0, 123, 512, 6);
  return canvasTex(c, { wrap: false });
}
function rollupTex() {
  const [c, x] = mkCanvas(256, 512);
  for (let v = 0; v < 512; v += 22) { const g = x.createLinearGradient(0, v, 0, v + 22); g.addColorStop(0, '#D8DDE2'); g.addColorStop(0.55, '#C3C9CF'); g.addColorStop(1, '#A6ADB5'); x.fillStyle = g; x.fillRect(0, v, 256, 22); }
  x.fillStyle = '#93A0AC'; for (let k = 0; k < 4; k++) x.fillRect(20 + k * 60, 160, 44, 16);
  x.fillStyle = '#25292E'; x.fillRect(0, 496, 256, 16);
  return canvasTex(c, { wrap: false });
}
function stripeTex() {
  const [c, x] = mkCanvas(128, 128); x.fillStyle = '#1B1E22'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#F2C200';
  for (let k = -2; k < 3; k++) { const o = k * 64; x.beginPath(); x.moveTo(o, 0); x.lineTo(o + 32, 0); x.lineTo(o + 160, 128); x.lineTo(o + 128, 128); x.closePath(); x.fill(); }
  return canvasTex(c);
}
// Signalisation : danger général (!), danger électrique, extincteur, sortie, zone robot. Le triangle a un fond transparent (alphaTest).
const SIGN_TEX = {};
function signTex(kind) {
  if (SIGN_TEX[kind]) return SIGN_TEX[kind];
  const wide = kind === 'exit' || kind === 'robot', k = kind === 'robot' ? 4 : 1, [c, x] = mkCanvas(256 * k, (wide ? 128 : 256) * k); x.scale(k, k);      // « Zone robot » se lit de près : dessiné quatre fois plus fin
  const tri = (cx, cy, s, fill) => { x.beginPath(); for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + k * 2 * Math.PI / 3; x[k ? 'lineTo' : 'moveTo'](cx + s * Math.cos(a), cy + s * Math.sin(a)); } x.closePath(); x.fillStyle = fill; x.fill(); };
  const warn = (cx, cy, s, glyph) => {
    x.lineJoin = 'round'; x.lineWidth = s * 0.16; x.strokeStyle = '#1B1E22'; tri(cx, cy, s, '#1B1E22'); x.stroke(); tri(cx, cy, s * 0.74, '#F2C200'); x.fillStyle = '#1B1E22';
    if (glyph === '!') { x.beginPath(); x.moveTo(cx - s * 0.07, cy - s * 0.33); x.lineTo(cx + s * 0.07, cy - s * 0.33); x.lineTo(cx + s * 0.035, cy + s * 0.12); x.lineTo(cx - s * 0.035, cy + s * 0.12); x.closePath(); x.fill(); x.beginPath(); x.arc(cx, cy + s * 0.24, s * 0.065, 0, 7); x.fill(); }
    else { x.beginPath(); [[0.06, -0.32], [-0.13, 0.05], [0, 0.05], [-0.08, 0.32], [0.14, -0.06], [0.01, -0.06], [0.1, -0.32]].forEach(([a, b], k) => x[k ? 'lineTo' : 'moveTo'](cx + a * s, cy + b * s)); x.closePath(); x.fill(); }
  };
  const rr = (a, b, w, h, r) => { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); };
  const F = 'Inter, system-ui, sans-serif';
  if (kind === 'warn' || kind === 'elec') warn(128, 140, 112, kind === 'warn' ? '!' : 'z');
  else if (kind === 'ext') {
    x.fillStyle = '#C8202A'; rr(6, 6, 244, 244, 18); x.fill(); x.fillStyle = '#fff';
    rr(108, 84, 46, 134, 16); x.fill(); x.fillRect(120, 60, 22, 26); x.fillRect(110, 54, 46, 9);
    x.lineWidth = 9; x.strokeStyle = '#fff'; x.beginPath(); x.moveTo(144, 64); x.quadraticCurveTo(200, 72, 188, 150); x.stroke();
    x.beginPath(); x.moveTo(58, 216); x.quadraticCurveTo(38, 172, 68, 142); x.quadraticCurveTo(68, 170, 82, 176); x.quadraticCurveTo(88, 150, 78, 128); x.quadraticCurveTo(110, 160, 96, 216); x.closePath(); x.fill();
  } else if (kind === 'exit') {
    x.fillStyle = '#1C8A4A'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#fff'; x.font = `800 40px ${F}`; x.textBaseline = 'middle'; x.fillText('SORTIE', 18, 66);
    x.beginPath(); x.moveTo(196, 44); x.lineTo(240, 64); x.lineTo(196, 84); x.closePath(); x.fill(); x.fillRect(176, 58, 24, 12);
  } else if (kind === 'robot') {
    x.fillStyle = '#FAFAF7'; x.fillRect(0, 0, 256, 128); x.strokeStyle = '#1B1E22'; x.lineWidth = 6; x.strokeRect(3, 3, 250, 122);
    warn(56, 70, 42, '!'); x.fillStyle = '#1B1E22'; x.textBaseline = 'middle'; x.font = `800 27px ${F}`; x.fillText('ZONE', 108, 42); x.fillText('ROBOT', 108, 72); x.font = `600 12.5px ${F}`; x.fillText('Accès interdit en cycle', 106, 104);
  }
  return SIGN_TEX[kind] = canvasTex(c, { wrap: false });
}
// Plaques constructeur (marque fictive), dessinées en 512 × 256 par dessinPlaque ; une texture par plaque (plateTex) : en photo, chacune a toute une couche de l'atlas des étiquettes
const PLATES = {
  r2: ['AC-2R/350', '2R-26-0412', '0,5 kg', '7 kg', '230 V~ 50 Hz'], r3: ['AC-3R/380', '3R-26-0238', '0,5 kg', '9 kg', '230 V~ 50 Hz'],
  scara: ['RH-216', 'RH-26-1187', 'FANUC SR-3iA', '216 mm', 'Acier'], r6: ['LR Mate 200iD', '', '', '', ''], delta: ['AC-D3/1100', 'D3-26-0093', '1 kg', '46 kg', '400 V 3~ 50 Hz'],
};
// SCARA : la plaque est sur la rehausse, pièce de l'intégrateur ; elle décrit la rehausse et dit quel robot elle porte. 6 axes : son étiquette est celle du manuel (plaqueLR, 09_scene.js)
const PLATE_TXT = { scara: ['Rehausse', 'N° de série', 'Année', 'Robot porté', 'Hauteur', 'Matière'] };
const PLATE_I = { r2: 0, r3: 1, scara: 2, r6: 3, delta: 4 };
function plateTex(id) {
  const [c, x] = mkCanvas(512, 256), dessin = y => dessinPlaque(y, id); dessin(x);
  return Object.assign(canvasTex(c, { wrap: false }), { dessin: [512, 256, dessin] });           // dessin : redessinée plus grande pour la photo (phmNettes)
}
function dessinPlaque(x, id) {
  const W = 512, H = 256, F = 'Inter, system-ui, sans-serif', i = PLATE_I[id] || 0, d = Object.values(PLATES)[i], r = seeded(5); for (let n = 0; n < 1000 * i; n++) r();      // chacune ses rayures
  const g = x.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#D5D9DE'); g.addColorStop(0.5, '#BEC4CB'); g.addColorStop(1, '#D0D4D9'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (let k = 0; k < 500; k++) { x.fillStyle = `rgba(255,255,255,${r() * 0.18})`; x.fillRect(0, r() * H, W, 1); }
  x.strokeStyle = '#3A3F46'; x.lineWidth = 6; x.strokeRect(10, 10, W - 20, H - 20);
  [[22, 22], [W - 22, 22], [22, H - 22], [W - 22, H - 22]].forEach(([a, b]) => { x.fillStyle = '#8E959D'; x.beginPath(); x.arc(a, b, 7, 0, 7); x.fill(); x.fillStyle = '#E9ECEF'; x.beginPath(); x.arc(a - 2, b - 2, 3, 0, 7); x.fill(); });
  x.fillStyle = '#1E2126'; x.fillRect(34, 20, W - 68, 52); x.textBaseline = 'middle'; x.fillStyle = '#F2F3F5';
  x.font = `800 31px ${F}`; x.fillText('AC ROBOTIQUE', 50, 47); x.textAlign = 'right'; x.font = `700 34px ${F}`; x.fillText('CE', W - 50, 47); x.textAlign = 'left';
  const T = PLATE_TXT[id] || ['Type', 'N° de série', 'Année', 'Charge max.', 'Masse', 'Alimentation'];
  [d[0], d[1], '2026', d[2], d[3], d[4]].map((v, j) => [T[j], v]).forEach(([k, v], j) => {
    const X = 40 + (j % 2) * 236, Y = 98 + (j >> 1) * 48;
    x.font = `600 15px ${F}`; x.fillStyle = '#2C3137'; x.fillText(k, X, Y); x.font = `700 21px ${F}`; x.fillStyle = '#16191D'; x.fillText(v, X, Y + 21);
  });
}
// Bande de convoyeur en PVC noir mat : empreinte de toile, traces d'usage dans le sens de marche (u) ; un carreau fait 160 mm. dessin : rejoué plus grand sur une machine forte (phmNettes)
function beltTex() {
  const [c, x] = mkCanvas(256, 256), dessin = x => {
    const r = seeded(31); x.fillStyle = '#26282B'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 128; i++) for (let j = 0; j < 128; j++) { const v = (i + j) % 2; x.fillStyle = v ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.025)'; x.fillRect(i * 2, j * 2, 2, 2); }
    for (let i = 0; i < 90; i++) { x.fillStyle = r() < 0.6 ? `rgba(150,152,155,${0.015 + r() * 0.035})` : `rgba(0,0,0,${r() * 0.12})`; const l = 30 + r() * 180; x.fillRect(r() * 256 - 40, r() * 256, l, 0.4 + r() * 1.6); }
    for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(176,172,164,${r() * 0.14})`; const d = 0.4 + r() * 0.9; x.fillRect(r() * 256, r() * 256, d, d); }
  };
  dessin(x); return Object.assign(canvasTex(c), { dessin: [256, 256, dessin] });
}
function rollTex() { const [c, x] = mkCanvas(64, 8); x.fillStyle = '#C9CFD6'; x.fillRect(0, 0, 64, 8); x.fillStyle = '#8D959E'; x.fillRect(0, 0, 6, 8); x.fillRect(32, 0, 6, 8); return canvasTex(c); }
function keysTex() {
  const [c, x] = mkCanvas(256, 96); x.fillStyle = '#1C1F23'; x.fillRect(0, 0, 256, 96); x.fillStyle = '#3B4047';
  for (let row = 0; row < 5; row++) for (let k = 0; k < 14; k++) { if (row === 4 && k > 3 && k < 10) continue; x.fillRect(5 + k * 17.6 + (row % 2) * 4, 5 + row * 18, 15, 15); }
  x.fillRect(5 + 4 * 17.6, 77, 6 * 17.6 - 2.6, 15); x.fillStyle = '#5B636D'; for (let k = 0; k < 14; k++) x.fillRect(7 + k * 17.6, 7, 11, 2);
  return canvasTex(c, { wrap: false });
}
function pendantTex() {
  const [c, x] = mkCanvas(128, 96); x.fillStyle = '#0F1A22'; x.fillRect(0, 0, 128, 96); x.fillStyle = '#2D5F73'; x.fillRect(0, 0, 128, 14);
  x.fillStyle = '#C9D6E2'; for (let k = 0; k < 5; k++) x.fillRect(8, 22 + k * 13, 60 + (k * 37) % 50, 6); x.fillStyle = '#12A06A'; x.fillRect(96, 70, 24, 16);
  return canvasTex(c, { wrap: false });
}

// ---------- Autocollants et plaques : plans minces collés à une face, ou bandes sur un cylindre d'axe Z ----------
function decal(w, h, mat, uv, rz = 0) { const g = new THREE.PlaneGeometry(w, h); if (uv) uvMap(g, ...uv); const m = new THREE.Mesh(g, mat); m.rotation.z = rz; m.userData.decal = true; return m; }
function decalV(w, h, mat, uv, nx, ny) { const g = new THREE.PlaneGeometry(w, h); if (uv) uvMap(g, ...uv); g.rotateX(Math.PI / 2).rotateZ(Math.atan2(ny, nx) + Math.PI / 2); const m = new THREE.Mesh(g, mat); m.userData.decal = true; return m; }

// ---------- Halle : sol en béton lissé, murs (soubassement en parpaings peints, bardage), fenêtres hautes, poteaux, plafond en bac acier, rampes LED ----------
// Taches d'huile sur le béton : brillantes, au bord net et avec leurs gouttes (floues, elles passaient pour l'ombre d'un objet en l'air), hors des cellules et loin des objets posés
function oilTex() { const [c, x] = mkCanvas(256, 256), r = seeded(41); for (let i = 0; i < 9; i++) { const cx = 70 + r() * 116, cy = 70 + r() * 116, rad = 20 + r() * 60, g = x.createRadialGradient(cx, cy, 0, cx, cy, rad); g.addColorStop(0, `rgba(28,24,20,${0.35 + r() * 0.25})`); g.addColorStop(0.9, `rgba(34,30,26,${0.15 + r() * 0.1})`); g.addColorStop(1, 'rgba(34,30,26,0)'); x.fillStyle = g; x.beginPath(); x.ellipse(cx, cy, rad, rad * (0.6 + r() * 0.4), r() * 3, 0, 7); x.fill(); } x.fillStyle = 'rgba(30,26,22,0.4)'; for (let i = 0; i < 26; i++) { const a = r() * 6.3, d = 60 + r() * 62; x.beginPath(); x.arc(128 + d * Math.cos(a), 128 + d * Math.sin(a), 0.8 + r() * r() * 4, 0, 7); x.fill(); } return canvasTex(c, { wrap: false }); }
// Arrêt d'urgence du pupitre (cliquable) : le robot s'arrête sur place, la colonne lumineuse et l'écran passent au rouge ; un second clic, ou « Réarmer » dans l'alerte, le réarme.
// Enclenché, il passe avant tout le reste : R.estop bloque les programmes, les trajectoires, et aussi tous les gestes à la main (télécommande, curseurs, poignée, pilotage en vitesse, outil).
const AU_TXT = '<b>Arrêt d’urgence enclenché.</b> Le robot ne bouge plus, ni à la main ni par programme.';
function estopToggle(R) {
  R.estop = !R.estop;
  // Le réarmement permet la remise en marche, il ne la provoque pas : arc, colle, peinture et visseuse sont coupés. Pince et ventouse tiennent leur pièce.
  if (R.estop && (TRACE[toolOf(R)] || toolOf(R) === 'screw')) R.grip = 0;
  if (R.estop) { if (playing && playing.R === R) { if (playing.prog) prgPince(R, playing, Infinity); playing = null; R.prgCur = -1; if (R.mode === 'op') { cibleSuit(R); R.err = null; } } JOG.dir = null; R.prgMsg = { bad: true, text: '<b>Arrêt d’urgence</b> : le cycle est coupé, le robot reste où il est. Programmes et trajectoires sont bloqués jusqu’au réarmement : clique « Réarmer », ou de nouveau le bouton rouge.' }; }
  else R.prgMsg = { text: 'Arrêt d’urgence réarmé : tu peux relancer le programme.' };
  refresh();
}
// Textures dessinées de la halle, faites d'avance par init3D (quelques dizaines de millisecondes chacune)
const HALLE_TEX = [concreteTex, blockTex, panelTex], HALLE_FAITES = new Map();
const halleTex = f => { let t = HALLE_FAITES.get(f); if (!t) HALLE_FAITES.set(f, t = f()); return t; };
function buildHall() {
  const H = HALL, g = new THREE.Group(), Wd = H.x1 - H.x0, Dp = H.y1 - H.y0, cx = (H.x0 + H.x1) / 2, cy = (H.y0 + H.y1) / 2, walls = [], DADO = 1200;
  const reg = (m, night) => { (T.surf = T.surf || []).push({ m, day: m.color.clone(), night: col(night) }); return m; };
  const std = (c, o, night) => reg(new THREE.MeshStandardMaterial(Object.assign({ color: col(c), roughness: 0.85, metalness: 0 }, o)), night);
  const ft = halleTex(concreteTex); ft.repeat.set(Wd / 3000, Dp / 3000);
  const floor = at(new THREE.Mesh(new THREE.PlaneGeometry(Wd, Dp), std('#F1E9DA', { map: ft, roughness: 0.55, envMapIntensity: 0.5 }, '#5D626A')), cx, cy, 0); floor.receiveShadow = true; g.add(floor);
  const m = { up: std('#FFFFFF', { map: halleTex(panelTex) }, '#4A4F57'), lo: std('#FFFFFF', { map: halleTex(blockTex), roughness: 0.92 }, '#3E434A'), skirt: std('#596068', { roughness: 0.7 }, '#2A2E33'),
    trim: std('#AAB1B9', { roughness: 0.5, metalness: 0.3 }, '#40454C'), steel: std('#7B8490', { roughness: 0.55, metalness: 0.5 }, '#394049'), door: std('#FFFFFF', { map: rollupTex(), roughness: 0.6, metalness: 0.3 }, '#43484F'),
    pdoor: std('#646C76', { roughness: 0.55, metalness: 0.3 }, '#2D3137'), red: std('#C8202A', { roughness: 0.4 }, '#5A1013'), cab: std('#CDD1CE', { roughness: 0.55, metalness: 0.15 }, '#4A4E53'),
    win: reg(new THREE.MeshBasicMaterial({ map: windowTex() }), '#36404C'), lum: new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), stripe: decorStripe() };
  const sign = k => std('#FFFFFF', { map: signTex(k), roughness: 0.5, transparent: k === 'elec', alphaTest: k === 'elec' ? 0.5 : 0 }, '#5A5F66');
  // Un mur : groupe dont x court le long de la paroi (de gauche à droite vu de l'intérieur), la paroi en y = 0, l'intérieur vers −y
  const wall = (ox, oy, rot, len, n, wins, deco) => {
    const w = at(new THREE.Group(), ox, oy, 0); w.rotation.z = rot; g.add(w);
    const plane = (pw, ph, mat, u, d, z, su = 1, sv = 1) => { const me = at(new THREE.Mesh(uvScale(new THREE.PlaneGeometry(pw, ph).rotateX(Math.PI / 2), su, sv), mat), u, -d, z); w.add(me); return me; };
    const blk = (lx, ly, lz, mat, u, d, z) => { const me = box(lx, ly, lz, mat, u, -d, z); w.add(me); return me; };
    plane(len, DADO, m.lo, len / 2, 0, DADO / 2, len / 1600, DADO / 800); plane(len, H.h - DADO, m.up, len / 2, 0, DADO + (H.h - DADO) / 2, len / 1000, (H.h - DADO) / 2000);
    blk(len, 14, 90, m.skirt, len / 2, 7, 45); blk(len, 24, 30, m.trim, len / 2, 12, DADO);
    if (wins) [len / 2 - 2200, len / 2 + 2200].forEach(u => { plane(2400, 950, m.win, u, 3, 3900); blk(2460, 80, 26, m.trim, u, 40, 3412); });
    blk(320, 300, H.h, m.steel, len / 2, 150, H.h / 2); w.add(at(new THREE.Mesh(uvScale(new THREE.BoxGeometry(330, 310, 1000), 330 / 90, 1000 / 90), m.stripe), len / 2, -150, 500));
    const ext = u => { blk(50, 20, 120, m.steel, u, 10, 860); w.add(at(cyl('z', 75, 480, m.red, { f: 14 }), u, -100, 330), at(cyl('z', 26, 70, m.skirt, { f: 4 }), u, -100, 810)); plane(300, 300, sign('ext'), u, 4, 1380); };
    const exitDoor = u => { plane(1000, 2150, m.pdoor, u, 4, 1075); blk(1100, 40, 60, m.trim, u, 20, 2180); [-1, 1].forEach(s => blk(50, 40, 2150, m.trim, u + s * 525, 20, 1075)); blk(140, 30, 20, m.trim, u + 380, 22, 1050); plane(420, 210, sign('exit'), u, 6, 2420); };
    if (deco) deco({ plane, blk, ext, exitDoor, len });
    walls.push({ g: w, p: [ox, oy], n });
  };
  // Fond à droite (nord) : porte sectionnelle, bornes de protection, extincteur, porte de sortie
  wall(H.x0, H.y1, 0, Wd, [0, -1], true, ({ plane, blk, ext, exitDoor }) => {
    plane(2800, 3000, m.door, 1700, 4, 1500); [-1, 1].forEach(s => blk(90, 120, 3060, m.steel, 1700 + s * 1445, 60, 1530)); blk(3000, 380, 380, m.steel, 1700, 190, 3200);
    [100, 3300].forEach(u => g.add(at(cyl('z', 60, 1000, m.stripe, { f: 8 }), H.x0 + u, H.y1 - 420, 0)));
    ext(5600); exitDoor(6800);
  });
  // Fond à gauche (ouest) : tableau électrique, chemin de câbles, extincteur
  wall(H.x0, H.y0, Math.PI / 2, Dp, [1, 0], true, ({ plane, blk, ext }) => {
    blk(1100, 280, 1500, m.cab, 2600, 140, 1650); blk(4, 4, 1400, m.trim, 2600, 282, 1650); blk(24, 30, 160, m.skirt, 2680, 292, 1650); plane(220, 220, sign('elec'), 2330, 284, 2180);
    blk(300, 120, 800, m.steel, 2600, 60, 2800); blk(3200, 300, 90, m.steel, 2200, 160, 3250); ext(5400);
  });
  wall(H.x1, H.y0, Math.PI, Wd, [0, 1], true, ({ ext, exitDoor }) => { exitDoor(2000); ext(3000); });
  wall(H.x1, H.y1, -Math.PI / 2, Dp, [-1, 0], false, null);
  // Plafond : bac acier nervuré, poutres, rampes LED suspendues (boîtier clair, diffuseur lumineux, deux suspentes)
  const ceil = new THREE.Group(); g.add(ceil);
  ceil.add(at(new THREE.Mesh(uvScale(new THREE.PlaneGeometry(Wd, Dp).rotateX(Math.PI), Wd / 250, Dp / 1000), std('#FFFFFF', { map: deckTex(), roughness: 0.7, metalness: 0.2 }, '#2E3238')), cx, cy, H.h));
  [-2400, 0, 2400].forEach(x => ceil.add(box(240, Dp, 420, m.steel, x, cy, H.h - 210)));
  const LX = [-1300, 600, 2500], LY = [-2600, -500, 1600], N = LX.length * LY.length, mx = new THREE.Matrix4(), zl = H.h - 1100;
  const hous = new THREE.InstancedMesh(new THREE.BoxGeometry(1400, 210, 80), std('#DCDFE3', { roughness: 0.5, metalness: 0.3 }, '#4A4F56'), N), diff = new THREE.InstancedMesh(new THREE.PlaneGeometry(1340, 160).rotateX(Math.PI), m.lum, N);
  const wire = new THREE.InstancedMesh(new THREE.CylinderGeometry(2.5, 2.5, 1040, 6).rotateX(Math.PI / 2), m.steel, N * 2); let k = 0, kw = 0;
  LX.forEach(x => LY.forEach(y => { mx.makeTranslation(x, y, zl); hous.setMatrixAt(k, mx); mx.makeTranslation(x, y, zl - 41); diff.setMatrixAt(k++, mx); [-560, 560].forEach(d => { mx.makeTranslation(x + d, y, zl + 560); wire.setMatrixAt(kw++, mx); }); }));
  [hous, diff, wire].forEach(o => { o.frustumCulled = false; ceil.add(o); });
  const om = new THREE.MeshStandardMaterial({ map: oilTex(), transparent: true, depthWrite: false, roughness: 0.18, metalness: 0, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  [[-2100, 2300, 1, 0.4], [-1200, 3050, 0.8, 2.1], [3100, -3200, 1.1, 1.2], [-2800, -1400, 0.9, 2.8], [3500, 1350, 0.6, 0.9], [-600, -3300, 1, 1.7]].forEach(([x, y, s, a]) => { const o = at(new THREE.Mesh(new THREE.PlaneGeometry(900 * s, 900 * s), om), x, y, 0.8); o.rotation.z = a; o.receiveShadow = true; g.add(o); });
  return { g, walls, ceil, floor };
}
// Pose la halle sous le robot affiché, et la lumière de plafond sur sa cellule (la caméra d'ombre suit : ±1,7 m autour de la cellule)
function hallPlace(R) {
  const z = hallZ(R), k = T.key, s = k.shadow.camera, c = [150, 150];
  T.hallFor = R; T.hall.position.set(0, 0, z);
  k.target.position.set(c[0], c[1], z); k.position.set(c[0] + 520, c[1] - 380, z + 3600); k.target.updateMatrixWorld();
  Object.assign(s, { left: -1700, right: 1700, top: 1700, bottom: -1700, near: 300, far: 4960 }); s.updateProjectionMatrix();
}
function hallVis() {
  const H = T.hallG; if (!H) return; const c = T.camera.position;
  H.walls.forEach(w => { w.g.visible = !!T.op && (c.x - w.p[0]) * w.n[0] + (c.y - w.p[1]) * w.n[1] > 30; });   // établi : murs et plafond seulement dans la vue opérateur
  H.ceil.visible = !!T.op && c.z - T.hall.position.z < HALL.h - 30;
  decorVis();
}

// ---------- Poste opérateur : pupitre (écran, clavier, arrêt d'urgence, boutons), boîtier de programmation, tapis, marquage au sol, barrière ----------
// Tous côté +Y, à droite des vues par défaut. guard : [x0, x1, y, z0, z1], écran de protection propre au poste ; wkHide : la cellule d'un atelier a déjà le sien au même endroit.
const STATION = {
  r2: { x: 120, y: 1000, guard: [-380, 560, 445, 0, 520] }, r3: { x: 120, y: 1000, guard: [-380, 560, 445, 0, 520] },
  scara: { x: 500, y: 1290, eye: 900, guard: [-480, 760, 600, 0, 760], wkHide: true }, r6: { x: 350, y: 1560, guard: null },
  delta: { x: 600, y: 1270, eye: 900, guard: [-520, 560, 520, -1000, 500], wkHide: true },
};
function stationMats() {
  if (T.stM) return T.stM;
  const s = (c, r = 0.6, m = 0.1, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: col(c), roughness: r, metalness: m }, o));
  return T.stM = { body: photoUp(s('#CDD1CE', 0.55, 0.15), 'usure', { nomap: true }), dark: photoUp(s('#33383F', 0.6, 0.3), 'usure', { nomap: true }), black: s('#16181B', 0.9, 0), red: s('#D3242B', 0.35, 0, { emissive: col('#5A0A0C'), emissiveIntensity: 0.25 }), yellow: s('#F2C200', 0.45),
    green: s('#14A35F', 0.35, 0.1, { emissive: col('#14A35F'), emissiveIntensity: 0 }), white: s('#ECEEF0', 0.4, 0.1, { emissive: col('#ECEEF0'), emissiveIntensity: 0 }), alu: s('#C3C9CF', 0.35, 0.8), keys: new THREE.MeshStandardMaterial({ map: keysTex(), roughness: 0.6 }),
    screen: new THREE.MeshBasicMaterial({ map: T.hmi.tex, toneMapped: false }), pend: new THREE.MeshBasicMaterial({ map: pendantTex(), toneMapped: false }),
    poly: new THREE.MeshStandardMaterial({ color: col('#DCE7EE'), roughness: 0.06, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
    line: s('#E8B500', 0.6, 0, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), robot: new THREE.MeshStandardMaterial({ map: signTex('robot'), roughness: 0.5 }), stripe: decorStripe() };
}
function buildGuard([x0, x1, y, z0, z1]) {
  const m = stationMats(), g = new THREE.Group(), n = Math.max(1, Math.ceil((x1 - x0) / 1000)), st = (x1 - x0) / n, add = pxAdd(g);
  pxGarde(add, m, x0, x1, y, z0, z1, n, st);
  for (let k = 0; k < n; k++) { const p = at(new THREE.Mesh(new THREE.PlaneGeometry(st - 40, z1 - z0 - 70).rotateX(Math.PI / 2), m.poly), x0 + (k + 0.5) * st, y, (z0 + z1) / 2 - 5); p.renderOrder = 2; g.add(p); }
  g.add(at(new THREE.Mesh(planeY(240, 120), m.robot), x0 + 260, y + 21, z0 + (z1 - z0) * 0.6));   // près d'un montant, hors de la ligne de vue
  return g;
}
function buildStation(R) {
  const S = STATION[R.id]; if (!S) return null;
  const m = stationMats(), g = at(new THREE.Group(), S.x, S.y, hallZ(R)), add = (o, cast = true) => { o.castShadow = cast; o.receiveShadow = true; g.add(o); return o; };
  pxPupitre(add, m);
  const desk = at(new THREE.Group(), 0, 0, 862); desk.rotation.x = -14 * DEG; g.add(desk);
  const dk = (o, cast = false) => { o.castShadow = cast; o.receiveShadow = true; desk.add(o); return o; };
  dk(pxBox(620, 480, 34, m.body, 0, 0, 0, 9), true); dk(pxBox(626, 486, 12, m.dark, 0, 0, -13, 4)); dk(box(390, 140, 16, m.dark, -50, 80, 25)); dk(at(new THREE.Mesh(new THREE.PlaneGeometry(380, 130), m.keys), -50, 80, 33.3));
  dk(at(cyl('z', 42, 4, m.yellow, { f: 1 }), 230, -120, 17)); dk(at(cyl('z', 17, 18, m.black, { f: 2 }), 230, -120, 21));     // arrêt d'urgence en haut du pupitre : bien visible depuis le poste
  const mush = new THREE.Mesh(geo('estop', () => new THREE.SphereGeometry(28, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2)), m.red); mush.scale.set(1, 1, 0.55); dk(at(mush, 230, -120, 38), true);
  [[175, 80, m.green], [225, 80, m.white], [275, 80, m.black]].forEach(([x, y, mt]) => { dk(at(cyl('z', 15, 6, m.alu, { f: 1 }), x, y, 17)); dk(at(cyl('z', 11, 10, mt, { f: 2 }), x, y, 22)); });
  dk(at(cyl('z', 14, 12, m.alu, { f: 2 }), 110, -125, 17)); dk(box(20, 5, 10, m.black, 110, -125, 33));
  // Écran sur un bras, tourné vers l'opérateur : il affiche l'état du cycle et le programme (hmiSync)
  const tv = R.view.target, mx = tv[0] - S.x < 0 ? 450 : -450;      // écran du côté opposé à la cible (face à −Y, la droite est −X) : il ne cache pas le robot
  add(at(cyl('z', 16, 1040, m.alu, { f: 2 }), mx, -60, 0)); add(at(cyl('z', 150, 12, m.dark, { f: 3 }), mx, -60, 0));
  const mon = at(new THREE.Group(), mx, -60, 1170); mon.rotation.z = -Math.atan2(-mx, 700); g.add(mon); const scr = new THREE.Group(); scr.rotation.x = 0.16; mon.add(scr);
  [pxBox(470, 34, 290, m.black, 0, 3, 0, 8), pxBox(440, 12, 250, m.dark, 0, -19, 0, 5), pxBox(110, 56, 80, m.dark, 0, -36, -130, 6)].forEach(o => { o.castShadow = o.receiveShadow = true; scr.add(o); });
  scr.add(at(new THREE.Mesh(planeY(440, 255), m.screen), 0, 20.5, 4));
  // Boîtier de programmation accroché devant le pupitre, câble spiralé
  add(box(40, 40, 20, m.dark, 200, 225, 760)); const pd = at(new THREE.Group(), 200, 246, 590); g.add(pd);
  [pxBox(210, 50, 290, m.dark, 0, 0, 0, 14), pxBox(40, 34, 190, m.black, -104, -6, -30, 12), pxBox(40, 34, 190, m.black, 104, -6, -30, 12), at(cyl('y', 16, 14, m.yellow, { c: 1, f: 1 }), 72, 26, 112)].forEach(o => { o.castShadow = true; pd.add(o); });
  pd.add(at(new THREE.Mesh(planeY(160, 120), m.pend), -12, 25.5, 30));
  const pm = new THREE.Mesh(geo('pmush', () => new THREE.SphereGeometry(14, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)), m.red); pm.scale.set(1, 0.55, 1); pd.add(at(pm, 72, 33, 112));
  add(at(helix(10, 380, 14, 2.5, m.black), 150, 250, 65), false);
  add(pxTuyau([[160, 251, 65.4], [160, 238, 60], [160, 222, 55.5], [160, 203, 54]], 2.5, m.black), false); pxPresseEtoupe(add, [160, 205, 54], [0, 1, 0], 2.5);      // sa dernière spire entre dans le socle
  // Tapis antifatigue, marquage jaune de la zone opérateur, goulotte de câbles vers la cellule
  const my = (S.eye || 640) - 640; add(box(900, 620, 12, m.black, 0, 520 + my, 6), false); [224, 816].forEach(y => add(box(900, 28, 1.2, m.yellow, 0, y + my, 12.7), false));
  [[-560, 560, -330, -270], [-560, 560, 900 + my, 960 + my], [-560, -500, -270, 900 + my], [500, 560, -270, 900 + my]].forEach(([a, b, c, d]) => add(box(b - a, d - c, 1.2, m.line, (a + b) / 2, (c + d) / 2, 0.7), false));
  add(box(170, 520, 24, m.dark, 40, -480, 12), false); add(at(new THREE.Mesh(uvScale(new THREE.PlaneGeometry(170, 520), 170 / 60, 520 / 60), m.stripe), 40, -480, 24.4), false);
  R.env.add(g); let guard = null; if (S.guard) { guard = buildGuard(S.guard); R.env.add(guard); }
  return { g, guard, estop: mush };
}
// Écran du pupitre : une texture partagée, redessinée seulement quand l'état change (robot, atelier, cycle, ligne en cours)
function hmiInit() { const [c, x] = mkCanvas(640, 400); T.hmi = { c, x, tex: canvasTex(c, { wrap: false, aniso: 4 }), key: '' }; }
function hmiSync(R) {
  const S = T.hmi; if (!S) return;
  const W = R.wk, H = R.hitStop || R.hit, st = R.estop ? 'stop' : H ? 'bad' : playing && playing.R === R ? 'run' : 'idle', P = progOf(R);
  // Voyants du pupitre : vert en cycle, blanc « prêt » ; le champignon rouge s'éclaire à l'arrêt d'urgence
  if (T.stM) { T.stM.green.emissiveIntensity = st === 'run' ? 0.7 : 0; T.stM.white.emissiveIntensity = st === 'idle' ? 0.35 : 0; T.stM.red.emissiveIntensity = R.estop ? 1.4 : 0.25; }
  const key = [R.id, W ? W.def.id : '-', st, R.prgCur, R.prgVer, P.length, R.wkRan ? R.wkRan.T : '', R.law.vJ, R.law.vL].join('|'); if (key === S.key) return; S.key = key;
  const x = S.x, w = 640, F = 'Inter, system-ui, sans-serif', fit = (t, mw) => { if (x.measureText(t).width <= mw) return t; while (t.length > 1 && x.measureText(t + '…').width > mw) t = t.slice(0, -1); return t + '…'; };
  x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = '#0D1115'; x.fillRect(0, 0, w, 400); x.fillStyle = '#1B222A'; x.fillRect(0, 0, w, 48);
  x.fillStyle = '#E9EDF0'; x.font = `700 20px ${F}`; x.fillText('AC ROBOTIQUE · RC-5', 18, 25);
  x.textAlign = 'right'; x.fillStyle = '#93A0AD'; x.font = `600 17px ${F}`; x.fillText(`${R.name} · ${R.id === 'scara' ? PLATES.scara[2] : PLATES[R.id][0]}`, w - 18, 25); x.textAlign = 'left';
  const [lab, bg] = st === 'stop' ? ['ARRÊT D’URGENCE', '#D93B40'] : st === 'run' ? ['EN CYCLE', '#12A06A'] : st === 'bad' ? ['ARRÊT · COLLISION', '#D93B40'] : ['PRÊT', '#C98A1E'];
  x.font = `800 18px ${F}`; const pw = x.measureText(lab).width + 36, r = 18; x.fillStyle = bg; x.beginPath(); x.moveTo(18 + r, 62); x.arc(18 + pw - r, 80, r, -Math.PI / 2, Math.PI / 2); x.arc(18 + r, 80, r, Math.PI / 2, Math.PI * 1.5); x.closePath(); x.fill();
  x.fillStyle = '#fff'; x.fillText(lab, 36, 81); x.font = `700 21px ${F}`; x.fillStyle = '#E9EDF0'; x.fillText(fit(W ? W.def.title : 'Leçons · mode manuel', w - pw - 64), pw + 36, 81);
  x.fillStyle = '#131A21'; x.fillRect(18, 112, w - 36, 236);
  const n = 7, cur = R.prgCur, s0 = P.length <= n ? 0 : clamp(cur - 3, 0, P.length - n);
  x.font = '600 18px ui-monospace, Menlo, Consolas, monospace';
  if (!P.length) { x.fillStyle = '#6E7B88'; x.fillText('Aucun programme chargé', 36, 140); }
  for (let i = s0; i < Math.min(P.length, s0 + n); i++) {
    const y = 130 + (i - s0) * 33, on = i === cur; if (on) { x.fillStyle = '#F5A524'; x.fillRect(18, y - 15, w - 36, 30); }
    x.fillStyle = on ? '#111' : '#7F8C99'; x.fillText(String(i + 1).padStart(2, '0'), 32, y); x.fillStyle = on ? '#111' : '#D5DCE2'; x.fillText(fit(lineText(R, P[i]), w - 130), 76, y);
  }
  x.font = `600 16px ${F}`; x.fillStyle = '#93A0AD'; x.fillText(fit(st === 'run' ? `Mode AUTO · MoveJ ${R.law.vJ} % · MoveL ${frInt(R.law.vL)} mm/s` : `Mode MANUEL · ${JOG_VMAX} mm/s au plus${R.wkRan ? ` · dernier cycle ${fr(R.wkRan.T, 2)} s` : ''}`, w - 36), 18, 374);
  S.tex.needsUpdate = true;
}

// ---------- Vue opérateur : debout au pupitre, derrière la barrière ; on tourne la tête (glisser), on règle le champ (molette) ----------
const OP_FOV = 54;
function opPose(R) {
  const S = STATION[R.id], D = R.wk && R.wk.def, v = D && D.view && typeof D.view === 'object' ? D.view.target : R.view.target;
  const eye = V3(S.x, S.y + (S.eye || 640), hallZ(R) + 1650), dx = v[0] - eye.x, dy = v[1] - eye.y, dz = v[2] - eye.z;
  // Cadrage : le haut du robot sous la barre des vues (≤ 0,6 en coordonnées normalisées), l'arrêt d'urgence du pupitre dans l'image (≥ −0,8).
  // On prend l'inclinaison la plus proche de la cible qui tient les deux, en élargissant le champ si besoin (jusqu'à 64°) ; à défaut, le robot l'emporte.
  const yaw = Math.atan2(dy, dx), p0 = Math.atan2(dz, Math.hypot(dx, dy)), e = R.station.estop, cam = T.camera.clone(), rc = T.renderer.domElement.getBoundingClientRect(), d = V3(0, 0, 0), q = V3(0, 0, 0), top = [];
  e.updateWorldMatrix(true, false); const pe = e.getWorldPosition(V3(0, 0, 0)), shown = o => { for (; o && o !== R.body.root; o = o.parent) if (!o.visible) return false; return true; };
  R.body.root.updateWorldMatrix(true, true); R.body.root.traverse(o => { if (!o.isMesh || !shown(o)) return; const b = new THREE.Box3().setFromObject(o); if (!b.isEmpty()) top.push(V3((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, b.max.z)); });
  cam.aspect = rc.width / Math.max(1, rc.height); cam.position.copy(eye);
  const fit = pi => { d.set(Math.cos(pi) * Math.cos(yaw), Math.cos(pi) * Math.sin(yaw), Math.sin(pi)).add(eye); cam.lookAt(d); cam.updateMatrixWorld(); let hi = -9; for (const p of top) hi = Math.max(hi, q.copy(p).project(cam).y); return [hi, q.copy(pe).project(cam).y]; };
  for (let fov = OP_FOV; fov <= 64; fov += 2) { cam.fov = fov; cam.updateProjectionMatrix();
    for (let k = 0; k <= 30; k++) for (const s of k ? [-1, 1] : [1]) { const pi = p0 + s * k * 0.02, [hi, lo] = fit(pi); if (hi <= 0.6 && lo >= -0.8) return { eye, yaw, pitch: pi, fov }; } }
  let pi = p0; for (let k = 0; k < 30 && fit(pi)[0] > 0.6; k++) pi += 0.02;
  return { eye, yaw, pitch: pi, fov: 64 };
}
function opEnter() {
  if (!T.ok) return;
  const P = opPose(cur), c = T.camera; T.cam.on = false;
  T.op = { eye: P.eye, yaw: P.yaw, pitch: P.pitch, yaw0: P.yaw, fov: P.fov, t0: performance.now(), p0: c.position.clone(), q0: c.quaternion.clone(), dir: V3(1, 0, 0), drag: null };
  T.controls.enabled = false; $('opbtn').setAttribute('aria-pressed', 'true'); $('ophint').hidden = false; clearTimeout(T.opHint); T.opHint = setTimeout(() => { $('ophint').hidden = true; }, 6000);
}
function opExit() {
  const O = T.op; if (!O) return; T.op = null;
  T.controls.target.copy(T.camera.position).addScaledVector(O.dir, 1600); T.fovTo = 32; T.controls.enabled = true;
  $('opbtn').setAttribute('aria-pressed', 'false'); $('ophint').hidden = true;
}
const _opM = new THREE.Matrix4(), _opQ = new THREE.Quaternion(), _opV = new THREE.Vector3();
function opStep(now) {
  const O = T.op, c = T.camera, p = CALM.matches ? 1 : Math.min(1, (now - O.t0) / 700), e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  O.dir.set(Math.cos(O.pitch) * Math.cos(O.yaw), Math.cos(O.pitch) * Math.sin(O.yaw), Math.sin(O.pitch));
  _opM.lookAt(O.eye, _opV.copy(O.eye).add(O.dir), c.up); _opQ.setFromRotationMatrix(_opM);
  if (p < 1) { c.position.lerpVectors(O.p0, O.eye, e); c.quaternion.copy(O.q0).slerp(_opQ, e); } else { c.position.copy(O.eye); c.quaternion.copy(_opQ); }
  T.fovTo = O.fov;
}

// ---------- Ateliers : machines qui bougent pendant le cycle ----------
// Convoyeurs : à l'ouverture de l'atelier (et quand on remet les pièces), la bande amène les produits à leur poste (ils glissent avec elle), puis s'arrête tant
// qu'un produit attend au poste de prise (cellule photoélectrique) ; vide, elle tourne en continu pendant le programme. Presse : le coulisseau descend sur le flan posé quand le robot a fini le mouvement qui le fait sortir (son signal « sorti ») ; le rideau lumineux ne lance rien, il arrête la course si quelque chose le coupe.
// Tour : porte fermée et broche en rotation quand la pièce brute est serrée et le bras sorti ; la porte se rouvre à la fin de l'usinage ou si le bras revient.
// Arrêt d'urgence : tout se fige (la broche finit de tourner). Mouvement réduit : pas de défilement ni de course, les états changent d'un coup.
function wkAnim(R, W, q) {
  const A = W.g && W.g.userData; if (!A || !(A.belts || A.press || A.lathe || A.torche)) return null;
  const dt = Math.min(0.1, T.dt / 1000) || 0, calme = CALM.matches, arret = !!R.estop, dtm = arret ? 0 : dt, run = !!(playing && playing.R === R && playing.prog); let gl = null;
  if (A.torche) pxFaisceau(R, A.torche, q);
  if (A.belts) {
    if (A.arrivee !== W.objs) { A.arrivee = W.objs; A.glide = calme ? null : { t: 0, dur: 0.9 }; A.belts.forEach(B => { B.ge = 0; }); }      // pièces neuves : elles arrivent
    const p = A.glide ? Math.min(1, A.glide.t / A.glide.dur) : 1;
    A.belts.forEach(B => {
      const on = []; W.objs.forEach((o, i) => { if (!o.held && Math.abs(o.z - B.zt) < 1 && o.x > B.x0 && o.x < B.x1 && o.y > B.y0 && o.y < B.y1) on.push(i); });
      let ds = 0;
      if (A.glide && on.length) {
        const D = Math.min(150, ...on.map(i => B.along ? W.objs[i].x - B.x0 - 40 : W.objs[i].y - B.y0 - 30));
        if (D > 30) { const e = 1 - Math.pow(1 - p, 3), off = -D * (1 - e); ds = D * e - B.ge; B.ge = D * e; if (p < 1) gl = { dx: B.along ? off : 0, dy: B.along ? 0 : off, set: new Set(on) }; }
      }
      B.v = arret || calme ? 0 : rampe(B.v, run && !on.length ? 1 : 0, dt, 0.4, 0.4); ds += B.v * 160 * dt; B.s += ds;
      if (ds) T.busy = true;
      B.tex.offset.x = -((B.s / 160) % 1); B.rolls.forEach(m => { const a = B.s / m.userData.r; if (B.along) m.rotation.y = a; else m.rotation.x = -a; });
    });
    if (A.glide) { if (p >= 1) A.glide = null; else if (!arret) { A.glide.t += dt; T.busy = true; } }
  }
  if (A.press) {
    const P = A.press, b = W.objs.find(o => o.kind === 'blank'), onDie = !!b && !b.held && b.z === 12 && Math.hypot(b.x - PRESS.die[0], b.y - PRESS.die[1]) < 30;
    const clear = armSegs(R, q).every(s => segRect(s.a[0], s.a[1], s.b[0], s.b[1], [236, 424, -64, 174]) > s.r + 4), key = onDie ? b.x.toFixed(1) + ',' + b.y.toFixed(1) : null;
    if (!onDie) P.key = null;
    if (!onDie || !clear) P.sort = null; else if (!P.sort) P.sort = { l: R.prgCur };                // ligne pendant laquelle le bras est sorti : le robot signale « sorti » quand elle est finie
    const sorti = !!P.sort && (!run || R.prgCur !== P.sort.l);
    if (A.rideau) A.rideau.color.copy(A.rideau.emissive.copy(clear ? T.colLibre || (T.colLibre = col('#3BE37A')) : T.colBad));
    if (!P.ph && onDie && sorti && key !== P.key && !arret && !calme) { P.ph = 1; P.t = 0; P.key = key; }
    if (P.ph && !arret) { P.t += dt; if (!clear) { if (P.ph === 1) P.key = null; P.ph = 3; } T.busy = true; }       // interrompue avant d'avoir frappé : elle recommencera
    if (P.ph === 1) { P.u = Math.min(1, (P.t / 0.55) ** 2); if (P.t >= 0.55) { P.ph = 2; P.t = 0; } }
    else if (P.ph === 2) { P.u = 1; if (P.t >= 0.25) P.ph = 3; }
    else if (P.ph === 3) { P.u = Math.max(0, P.u - dtm / 0.6); if (!P.u) P.ph = 0; }
    P.ram.position.z = -P.travel * P.u; P.rod.position.z = P.top - P.travel * P.u; P.rod.scale.z = 410 - P.rod.position.z;
  }
  if (A.lathe) {
    const L = A.lathe, fin = W.objs[0], raw = W.objs[1], Tp = toolPose(R, q), Fr = R.frames(q);
    const out = !!Tp && Tp.p[1] < 320 && Fr.wr[1] < 300 && Fr.el[1] < 300 && !W.objs.some(o => o.held), ready = raw.holder === 'le mandrin' && fin.holder !== 'le mandrin';
    if (!ready) L.done = false;
    const close = ready && out && !L.done, s0 = L.s; L.s = arret ? L.s : calme ? +close : rampe(L.s, +close, dt, 0.9, 0.9); L.t = close && L.s >= 1 ? L.t + dtm : 0;
    const cut = !arret && L.t > 0.25 && L.t < 3.6; if (L.t >= 3.6) L.done = true;
    L.w = calme ? 0 : rampe(L.w, +cut, dt, 0.8, 1.2); L.spin.rotation.y += L.w * dt * 24;          // 24 rad/s : au-delà, le mandrin à trois mors semblerait reculer
    if (L.s !== s0 || L.w > 0 || (!arret && L.t > 0 && L.t < 3.6)) T.busy = true;
    L.door.position.x = 246 * L.s * L.s * (3 - 2 * L.s); L.lamp.emissiveIntensity = cut ? 1.6 : 0.05;
  }
  return gl;
}
