// studio.js : rendu « photo de studio » pour three.js r128 (variable globale THREE).
// Partagé par propositions.html et banc_rendu.html ; pensé pour être recopié tel quel dans l'atelier (r128 aussi).
// Besoin : three.min.js, et pour les ombres de contact examples/js/shaders/HorizontalBlurShader.js + VerticalBlurShader.js.
//
// Ce qui fait le réalisme, dans l'ordre d'importance :
//  1. l'environnement : une pièce sombre avec des boîtes à lumière (softbox), filtrée en PMREM.
//     Ce sont leurs reflets nets sur la peinture vernie et le métal qui « vendent » l'objet ;
//  2. des normales lissées avec arêtes vives (faites hors ligne par outils/realiser_glb.py) ;
//  3. de vrais matériaux PBR (peinture vernie, alu usiné, noir moteur) ;
//  4. une lumière principale franche (ambiance volontairement faible : c'est elle qui modèle les volumes),
//     avec ombre douce, + une ombre de contact floutée au sol (pièces à moins de ~15 cm du sol).
'use strict';
(function () {
  const S = {};

  S.reglerRendu = function (R) {
    R.outputEncoding = THREE.sRGBEncoding;
    R.toneMapping = THREE.ACESFilmicToneMapping;
    R.toneMappingExposure = 1.0;
    R.shadowMap.enabled = true;
    R.shadowMap.type = THREE.PCFSoftShadowMap;
    R.physicallyCorrectLights = false;
    return R;
  };

  // ----- Environnement : pièce sombre + boîtes à lumière -----
  S.environnement = function (R, o = {}) {
    const sc = new THREE.Scene();
    const lin = (r, g, b, k) => new THREE.Color(r * k, g * k, b * k);
    const mur = new THREE.Mesh(new THREE.BoxGeometry(14, 9, 14), new THREE.MeshBasicMaterial({ color: lin(1, 1, 1, o.murs ?? 0.025), side: THREE.BackSide }));
    mur.position.y = 2.5; sc.add(mur);
    // sol de studio un peu plus clair : renvoie de la lumière vers le dessous des pièces
    const sol = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshBasicMaterial({ color: lin(1, 1, 1, o.sol ?? 0.11) }));
    sol.rotation.x = -Math.PI / 2; sol.position.y = -1.2; sc.add(sol);
    const boite = (w, h, pos, couleur, k) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: lin(...couleur, k), side: THREE.DoubleSide }));
      m.position.set(...pos); m.lookAt(0, 0, 0); sc.add(m); return m;
    };
    boite(4.5, 3.2, [-3.6, 4.2, 3.4], [1, 0.97, 0.93], o.cle ?? 5.5);        // principale, haut gauche avant, chaude
    boite(7, 1.1, [0.4, 4.4, -0.6], [1, 1, 1], o.plafond ?? 3.2);          // bande de plafond
    boite(3.2, 3.6, [4.6, 1.4, 1.6], [0.93, 0.97, 1], o.remplissage ?? 0.7); // remplissage droite, froide
    boite(0.9, 5.5, [-3.4, 1.8, -4.6], [0.92, 0.96, 1], o.contre ?? 5);      // deux bandes de contre-jour
    boite(0.9, 5.5, [3.6, 1.8, -4.4], [0.92, 0.96, 1], o.contre ?? 5);
    boite(2.4, 1.6, [0.5, 1.0, 5.4], [1, 1, 1], o.face ?? 0.6);             // petite face, pour les zones tournées vers l'appareil
    const pm = new THREE.PMREMGenerator(R);
    const t = pm.fromScene(sc, o.flou ?? 0.01).texture;
    pm.dispose();
    return t;
  };

  // ----- Matériaux (couleurs sRGB) pour les pièces dessinées en primitives -----
  S.materiaux = function () {
    const P = (c, m, r, x = {}) => new THREE.MeshPhysicalMaterial(Object.assign({ color: new THREE.Color(c).convertSRGBToLinear(), metalness: m, roughness: r }, x));
    return {
      alu: P(0xCDD1D6, 0.6, 0.34),              // alu satiné (profilés, plats)
      aluSombre: P(0x2E3136, 0.7, 0.42),          // alu anodisé noir
      acier: P(0xC4C8CC, 0.85, 0.22),
      carbone: P(0x18191B, 0.2, 0.3, { clearcoat: 0.9, clearcoatRoughness: 0.08 }),
      bleu: P(0x2B5FD0, 0.0, 0.35, { clearcoat: 0.6, clearcoatRoughness: 0.12 }),
      caoutchouc: P(0x1E1F21, 0.0, 0.85),
      papier: P(0xF7F6F2, 0.0, 0.95),
      plateau: P(0x3A3D42, 0.0, 0.7),            // plastique antistatique gris foncé
      piece: P(0xC8792E, 0.0, 0.5, { clearcoat: 0.3, clearcoatRoughness: 0.3 }),
      verre: new THREE.MeshPhysicalMaterial({ color: 0xE6EEF7, metalness: 0, roughness: 0.06, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide, clearcoat: 1, clearcoatRoughness: 0.03 }),
    };
  };

  // Réglages communs à un modèle GLB chargé : ombres, intensité des reflets
  S.preparer = function (racine, o = {}) {
    racine.traverse(m => {
      if (!m.isMesh) return;
      m.castShadow = !(m.material && m.material.transparent);
      m.receiveShadow = o.recevoir ?? true;
      const ms = Array.isArray(m.material) ? m.material : [m.material];
      for (const mat of ms) { if (mat && 'envMapIntensity' in mat) mat.envMapIntensity = o.reflets ?? 0.85; }
    });
    return racine;
  };

  // ----- Ombre de contact : profondeur vue du dessous, floutée deux fois (d'après l'exemple three.js) -----
  S.OmbreContact = class {
    constructor(scene, o = {}) {
      const L = o.taille || 1.6, res = o.resolution || 512, H = o.hauteur || 0.5;
      this.scene = scene; this.flou = o.flou ?? 3.2; this.obscurite = o.obscurite ?? 1.6;
      this.groupe = new THREE.Group(); this.groupe.position.set(o.cx || 0, 0.0008, o.cz || 0); scene.add(this.groupe);
      const rt = () => { const t = new THREE.WebGLRenderTarget(res, res); t.texture.generateMipmaps = false; return t; };
      this.rt = rt(); this.rtFlou = rt();
      const g = new THREE.PlaneGeometry(L, L).rotateX(Math.PI / 2);
      this.plan = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: this.rt.texture, opacity: o.opacite ?? 0.75, transparent: true, depthWrite: false, toneMapped: false }));
      this.plan.renderOrder = 1; this.plan.scale.y = -1; this.groupe.add(this.plan);
      this.planFlou = new THREE.Mesh(g); this.planFlou.visible = false; this.groupe.add(this.planFlou);
      this.cam = new THREE.OrthographicCamera(-L / 2, L / 2, L / 2, -L / 2, 0, H); this.cam.rotation.x = Math.PI / 2; this.groupe.add(this.cam);
      const dm = new THREE.MeshDepthMaterial(); const ob = { value: this.obscurite };
      dm.onBeforeCompile = sh => {
        sh.uniforms.obscurite = ob;
        sh.fragmentShader = 'uniform float obscurite;\n' + sh.fragmentShader.replace('gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );', 'gl_FragColor = vec4( vec3( 0.0 ), ( 1.0 - fragCoordZ ) * obscurite );');
      };
      dm.depthTest = false; dm.depthWrite = false; this.dm = dm;
      this.hFlou = new THREE.ShaderMaterial(THREE.HorizontalBlurShader); this.hFlou.depthTest = false;
      this.vFlou = new THREE.ShaderMaterial(THREE.VerticalBlurShader); this.vFlou.depthTest = false;
      this.masquer = [];   // objets à cacher pendant le calcul (sol, quadrillage…)
    }
    _flouter(R, k) {
      const p = this.planFlou; p.visible = true;
      p.material = this.hFlou; this.hFlou.uniforms.tDiffuse.value = this.rt.texture; this.hFlou.uniforms.h.value = k / 256;
      R.setRenderTarget(this.rtFlou); R.render(p, this.cam);
      p.material = this.vFlou; this.vFlou.uniforms.tDiffuse.value = this.rtFlou.texture; this.vFlou.uniforms.v.value = k / 256;
      R.setRenderTarget(this.rt); R.render(p, this.cam);
      p.visible = false;
    }
    maj(R) {
      const sc = this.scene, fond = sc.background, cc = R.getClearColor(new THREE.Color()), ca = R.getClearAlpha();
      sc.background = null; this.plan.visible = false; const vis = this.masquer.map(o => o.visible); this.masquer.forEach(o => o.visible = false);
      sc.overrideMaterial = this.dm; R.setClearColor(0x000000, 0);
      R.setRenderTarget(this.rt); R.clear(); R.render(sc, this.cam);
      sc.overrideMaterial = null;
      this._flouter(R, this.flou); this._flouter(R, this.flou * 0.4);
      R.setRenderTarget(null); R.setClearColor(cc, ca);
      sc.background = fond; this.plan.visible = true; this.masquer.forEach((o, i) => o.visible = vis[i]);
    }
  };

  // ----- Plateau de studio : lumière principale avec ombre douce, sol qui ne reçoit que l'ombre, ombre de contact -----
  // o.span : demi-largeur couverte par l'ombre (m) ; o.cx, o.cz : centre ; o.sol : taille du sol
  S.plateau = function (env, o = {}) {
    const s = new THREE.Scene(); s.environment = env;
    const k = new THREE.DirectionalLight(0xFFF6EC, o.cle ?? 2.6);
    const span = o.span || 0.8, cx = o.cx || 0, cz = o.cz || 0;
    k.position.set(cx - 1.4, 3.4, cz + 1.5);
    k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.bias = -0.0002; k.shadow.normalBias = 0.004; k.shadow.radius = 6;
    Object.assign(k.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 0.5, far: 8 });
    k.target.position.set(cx, 0, cz); s.add(k, k.target);
    const taille = (o.sol || 0.6) * 2;
    const sol = new THREE.Mesh(new THREE.PlaneGeometry(taille * 2, taille * 2), new THREE.ShadowMaterial({ opacity: o.ombre ?? 0.22 }));
    sol.rotation.x = -Math.PI / 2; sol.position.set(cx, 0.0004, cz); sol.receiveShadow = true; s.add(sol);
    const oc = new S.OmbreContact(s, { taille: taille * 1.2, cx, cz, hauteur: o.hauteurContact || Math.max(0.12, span * 0.22), opacite: o.contact ?? 0.8 });
    oc.masquer.push(sol);
    s.userData.ombreContact = oc; s.userData.sol = sol; s.userData.cle = k;
    return s;
  };

  window.STUDIO = S;
})();
