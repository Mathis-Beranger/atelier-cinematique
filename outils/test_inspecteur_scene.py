"""Inspecteur dans Chromium : faisceau continu du 6 axes, mécanismes au bon rapport et dans le bon sens, rampes, retour à l'atelier.

La boucle d'affichage est gelée (T.fcap) : le temps n'avance que par les pas demandés ici, les mesures sont rejouables.
Comme test_ecorche_scene.py, le navigateur est piloté par le Python du système (Playwright n'est pas dans outils/.venv).
"""
import json, math, os, shutil, subprocess, unittest

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)
PY = ['py', '-3.12'] if shutil.which('py') else ['python3']

PREPARE = r"""
tourShow(-1); T.fcap = 1e15;
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
window.I = {
  ouvre(id) { if (INSP.on) inspClose(); INSP.R = null; inspOpen(byId[id]); INSP.peelTo = null; },
  // Faisceau : bouts (monde) de chaque élément, lus dans la géométrie réelle ; deux éléments se touchent si deux bouts sont à moins de tol mm
  composantes(tol = 12) {
    INSP.root.updateMatrixWorld(true);
    const E = [];
    INSP.root.traverse(o => {
      if (!o.isMesh || !['faisceau', 'tuyau_air'].includes(o.userData.fi)) return;
      const P = o.geometry.attributes.position, centre = (a, n) => { const c = V(); for (let k = 0; k < n; k++) c.add(V().fromBufferAttribute(P, a + k)); return c.divideScalar(n).applyMatrix4(o.matrixWorld); };
      if (o.geometry.type === 'SphereGeometry') return E.push([o.getWorldPosition(V())]);
      const p = o.geometry.parameters, m = o.userData.m || p.radialSegments + 1, n = o.userData.m ? m : m - 1;
      E.push([centre(0, n), centre(P.count - m, n)]);
    });
    const père = E.map((e, i) => i), racine = i => père[i] === i ? i : (père[i] = racine(père[i]));
    E.forEach((a, i) => E.forEach((b, j) => { if (j > i && a.some(x => b.some(y => x.distanceTo(y) < tol))) père[racine(i)] = racine(j); }));
    return [E.length, new Set(E.map((e, i) => racine(i))).size];
  },
  pose(q, ex = 0) { INSP.ex = ex; INSP.qm = q; inspPose(ex, q); inspSpin(q); },
  // rotation (vecteur monde, degrés) d'un objet par rapport à son parent depuis la pose de repos : angle sur l'axe local, porté par cet axe
  vec(o, axe = 'z') { const a = new THREE.Vector3(axe === 'x' ? 1 : 0, axe === 'y' ? 1 : 0, axe === 'z' ? 1 : 0); if (o.rotation.order === 'ZYX' && axe === 'y') a.applyAxisAngle(new THREE.Vector3(0, 0, 1), o.rotation.z);
    if (o.rotation.order === 'XYZ' && axe === 'z') a.applyEuler(new THREE.Euler(o.rotation.x, o.rotation.y, 0));
    return a.applyQuaternion(o.parent.getWorldQuaternion(Q())).multiplyScalar(o.rotation[axe] / DEG).toArray(); },
  piece: (O, base) => INSP.units.filter(u => u.org === O.oi && u.base === base).map(u => u.meshes[0]),
  spin: nom => INSP.K.spin.find(s => s.nom === nom),
  pas(n, dt = 1 / 60) { const t = []; for (let i = 0; i < n; i++) { inspStepMouvement(dt); t.push(INSP.qm.slice()); } return t; },
};
"""

CONTROLES = {
    'faisceau': """(() => { I.ouvre('r6'); const q0 = INSP.q0, out = { repos: I.composantes() };
      for (const [nom, q] of Object.entries({ q1p: [170, 15, 5, 0, 55, 0], q1m: [-170, 15, 5, 0, 55, 0], q2: [0, 100, -60, 0, 0, 0], q3: [0, -60, -200, 0, 40, 0], q456: [40, 30, -30, 180, -110, 300] })) { I.pose(q); out[nom] = I.composantes(); }
      for (let k = 1; k <= 8; k++) { I.pose(q0.map((v, i) => v + 16 * Math.sin(k * 0.9 + i * 1.3))); out['anim' + k] = I.composantes(); }
      for (const ex of [0.2, 0.5, 1]) { I.pose([60, 30, -20, 90, 40, 0], ex); out['eclate' + ex] = I.composantes(); }
      I.pose(q0); out.remonte = I.composantes(); return out; })()""",
    # chaque articulation seule, de 1 (degré ou mm) : rapport et sens de chaque réducteur, accouplement des moteurs
    'reducteurs': """(() => { const out = []; for (const id of ['r2', 'r3', 'scara', 'r6', 'delta']) { I.ouvre(id);
        const segs = i => { const l = []; INSP.root.traverse(o => { if (o.userData.seg === i + 1 && !o.isMesh) l.push(o); }); return l; };
        INSP.meca.filter(O => O.key === 'hd' || O.key === 'rv' || O.key === 'bloc').forEach(O => {
          const flasque = I.piece(O, { hd: 'bride_sortie', rv: 'plateau_sortie', bloc: 'arbre_sortie' }[O.key])[0], objs = [O.g, flasque, ...segs(O.i)];
          I.pose(INSP.q0); const av = objs.map(o => o.getWorldQuaternion(new THREE.Quaternion()));
          const q = INSP.q0.slice(); q[O.i] += 1; I.pose(q);
          const d = objs.map((o, k) => { const r = o.getWorldQuaternion(new THREE.Quaternion()).multiply(av[k].invert()); if (r.w < 0) r.set(-r.x, -r.y, -r.z, -r.w); return [r.x, r.y, r.z].map(v => 2 * v / DEG); });
          const entree = O.key === 'hd' ? O.rot : I.piece(O, O.key === 'bloc' ? 'arbre_moteur' : 'arbre_entree')[0], enfant = d.slice(2).sort((a, b) => Math.hypot(...b) - Math.hypot(...a))[0];
          const S = INSP.meca.find(S => S.key === 'servo' && S.pair === O);
          out.push({ id, axe: O.i, cle: O.key, renvoi: O.renvoi, monture: d[0], flasque: d[1], enfant, entree: I.vec(entree), moteur: S && S.rot ? I.vec(S.rot) : null, train: !!(S && S.oi.train) });
        }); } return out; })()""",
    'roulements': """(() => { const out = []; for (const id of ['r6', 'scara', 'delta']) { I.ouvre(id); const q = INSP.q0.map(v => v + 3); I.pose(q);
        INSP.meca.filter(O => O.key === 'servo').forEach(O => out.push({ id, axe: O.i, rotor: O.rot.rotation.z, billes: I.piece(O, 'roulement_avant_billes')[0].rotation.z, bague: I.piece(O, 'roulement_avant_bague_int')[0].rotation.z }));
        INSP.meca.filter(O => O.key === 'vis').forEach(O => out.push({ id, vis: true, rotor: I.spin('vis.ecrou').o.rotation.z, billes: I.piece(O, 'roulement_ecrou_vis_billes')[0].rotation.z, bague: I.piece(O, 'roulement_ecrou_vis_bague_int')[0].rotation.z })); } return out; })()""",
    # réducteur harmonique de l'axe 2 du 6 axes, axe tourné de 1° : billes, peigne et bague extérieure du roulement souple, loi de l'anneau
    'souple': """(() => { I.ouvre('r6'); const O = INSP.meca.find(o => o.key === 'hd' && o.i === 1), it = k => O.items.find(t => t.k === k);
        const centres = () => { const F = it('balls').f, P = it('balls').m.geometry.attributes.position.array, S = Array.from({ length: F.rho.length }, () => [0, 0, 0]);
          F.ix.forEach((i, j) => { const s = S[F.kb[j]]; s[0] += P[i * 3]; s[1] += P[i * 3 + 1]; s[2]++; }); return S.map(([x, y, c]) => [x / c, y / c]); };
        I.pose(INSP.q0); const a = centres(); const q = INSP.q0.slice(); q[1] += 1; I.pose(q); const b = centres();
        const inn = O.tin, out = O.tout, tz = O.rot.rotation.z, ang = (p, r) => Math.atan2(p[1], p[0]) + r;
        const dA = b.map((p, k) => { const d = ang(p, tz) - ang(a[k], 0); return Math.atan2(Math.sin(d), Math.cos(d)); });
        const rayon = b.map(p => [Math.hypot(...p), ang(p, tz)]);
        // fibre neutre de la flexspline : allongement local avec la loi de l'anneau inextensible (mecaOnde) et avec l'ancienne loi purement radiale
        const rn = MECA.hd.rn.flexspline_dents, d = MECA.hd.d, h = 1e-4, pt = t => { const [w, s] = mecaOnde(d, rn, rn, t); return [(rn + w) * Math.cos(t) - s * Math.sin(t), (rn + w) * Math.sin(t) + s * Math.cos(t)]; };
        const rad = t => [(rn + d * Math.cos(2 * t)) * Math.cos(t), (rn + d * Math.cos(2 * t)) * Math.sin(t)], ds = (f, t) => { const A = f(t), B = f(t + h); return Math.hypot(B[0] - A[0], B[1] - A[1]) / (rn * h) - 1; };
        let eps = 0, epsR = 0; for (let k = 0; k < 720; k++) { const t = k * Math.PI / 360; eps = Math.max(eps, Math.abs(ds(pt, t))); epsR = Math.max(epsR, Math.abs(ds(rad, t))); }
        return { inn, out, cage: mecaCage(inn, out), dA, rayon, ring: it('ring').f.last, cageF: it('cage').f.last, balls: it('balls').f.last, eps, epsR, rb: MECA.hd.rb, d }; })()""",
    'train6': """(() => { I.ouvre('r6'); const q = INSP.q0.slice(); q[5] += 2; I.pose(q);
        const lire = () => { const O = INSP.meca.find(o => o.key === 'hd' && o.i === 5), S = INSP.meca.find(o => o.key === 'servo' && o.i === 5);
          return { onde: I.vec(O.rot), moteur: I.vec(S.rot), motrice: I.vec(I.spin('courroie6.motrice').o, 'y'), menee: I.vec(I.spin('courroie6.menee').o, 'y'),
            pignon: I.spin('conique6.roue') && I.vec(I.spin('conique6.roue').o, 'y'), sortie: I.spin('conique.sortie') && I.vec(I.spin('conique.sortie').o, 'y'), roue: I.spin('conique.roue') && I.spin('conique.roue').o.rotation.y / DEG }; };
        const a6 = lire(); const q5 = INSP.q0.slice(); q5[4] += 2; I.pose(q5); const a5 = lire();
        const c = INSP.K.courroies.map(c => { const m = new THREE.Matrix4(); c.marques.getMatrixAt(0, m); return m.elements.slice(12, 15); }); I.pose(INSP.q0.map((v, i) => i === 5 ? v + 1 : v));      // position du premier cran (les courroies du poignet sont dans des plans y = constante)
        return { a6, a5, courroies: INSP.K.courroies.length, bouge: INSP.K.courroies.some((c0, k) => { const m = new THREE.Matrix4(); c0.marques.getMatrixAt(0, m); return [12, 13, 14].some(j => Math.abs(m.elements[j] - c[k][j - 12]) > 1e-3); }) }; })()""",
    'vis': """(() => { I.ouvre('scara'); const q = [0, 0, 100, 30]; I.pose(q); const a = n => I.spin('vis.' + n).o.rotation.z / DEG;
        return { cannelure: a('cannelure'), ecrou: a('ecrou') }; })()""",
    # arrêt progressif : vitesse (norme) à chaque image après « Arrêter »
    'arret': """(() => { I.ouvre('r6'); inspAnimSet(true); const t = I.pas(150); inspAnimSet(false); let n = 0; const s = [t[t.length - 1]];
        while (INSP.an && n < 120) { inspStepMouvement(1 / 60); s.push(INSP.qm.slice()); n++; }
        const v = s.slice(1).map((q, k) => Math.max(...q.map((x, i) => Math.abs(x - s[k][i]) * 60)));
        const depart = t.slice(1, 12).map((q, k) => Math.max(...q.map((x, i) => Math.abs(x - t[k][i]) * 60)));
        const apres = I.pas(30); return { n, v, depart, fin: s[s.length - 1], qc: INSP.qc, qj: INSP.qj, apres: apres[apres.length - 1] }; })()""",
    'jog': """(() => { I.ouvre('r6'); const x0 = INSP.q0[0]; INSP.qj[0] = x0 + 60; const t = [x0, ...I.pas(260).map(q => q[0])];
        return { x0, cible: x0 + 60, t }; })()""",
    'jog_pendant_anim': """(() => { I.ouvre('r6'); inspAnimSet(true); const t = I.pas(120).map(q => q[0]); 
        inspJogCurseur(0, 90); const s = I.pas(400).map(q => q[0]); return { anim: INSP.anim, t: t.concat(s), fin: s[s.length - 1] }; })()""",
    # axe linéaire du SCARA parti d'une butée : il va et vient sans la dépasser, robot entier puis ensemble ouvert
    'butees': """(() => { const out = {}; for (const [nom, d3] of [['basse', 0], ['haute', 250]]) { for (const foc of [false, true]) { I.ouvre('scara');
        INSP.qc[2] = INSP.qj[2] = d3; I.pose(INSP.qc.slice()); if (foc) inspFocus(INSP.units.find(u => u.org && u.org.key === 'vis').org);
        inspAnimSet(true); const t = I.pas(900, 1 / 30).map(q => q[2]); inspAnimSet(false); I.pas(60);
        out[nom + (foc ? '_ensemble' : '')] = { min: Math.min(...t), max: Math.max(...t), saut: Math.max(...t.slice(1).map((v, k) => Math.abs(v - t[k]))) }; } } return out; })()""",
    # ensemble ouvert : après l'arrêt puis un coup de curseur, le mécanisme repart d'où il était (pas de retour en arrière brutal)
    'ensemble': """(() => { I.ouvre('r6'); inspFocus(INSP.meca.find(o => o.key === 'hd' && o.i === 0).oi); inspAnimSet(true); I.pas(400); inspAnimSet(false); I.pas(60);
        const a = INSP.qm[0]; inspJogCurseur(0, INSP.qj[0] + 5); const t = I.pas(1).map(q => q[0]); I.pas(200); const b = INSP.qm[0]; inspFocus(null);
        return { a, premier: t[0], b, qc: INSP.qc[0], q0: INSP.q0[0], robot: INSP.body.root.children.length > 0 }; })()""",
    # ensemble ouvert, refermé, puis autre robot, l'animation restant en marche : chaque reprise part de la posture en cours
    'bascule': """(() => { I.ouvre('r6'); inspAnimSet(true); I.pas(100); const a = INSP.qm.slice(); inspFocus(INSP.meca.find(o => o.key === 'hd' && o.i === 1).oi);
        const ecart = q => Math.max(...q.map((v, i) => Math.abs(v - a[i]))), entree = ecart(I.pas(1)[0]); I.pas(100); inspFocus(null); const sortie = ecart(INSP.qc);
        I.pas(2); inspBuild(byId.scara); const t = I.pas(60); return { entree, sortie, anim: INSP.anim, axes: t[59].length, bouge: Math.abs(t[59][0] - t[0][0]) }; })()""",
    # labo ouvert puis fermé pendant l'animation, puis inspecteur fermé : plus rien ne tourne
    'fermeture': """(() => { I.ouvre('r6'); inspAnimSet(true); I.pas(90); const a = INSP.qm.slice();
        physOpen('hd', inspPhysCtx(null)); inspFrame(performance.now() + 5000); physClose(); inspStepMouvement(1 / 60);
        const saut = Math.max(...INSP.qm.map((v, i) => Math.abs(v - a[i])));
        INSP.exTo = { from: 0, to: 1, t0: performance.now(), dur: 2000 }; inspClose();
        const etat = { saut, anim: INSP.anim, an: !!INSP.an, exTo: !!INSP.exTo, peelTo: !!INSP.peelTo, cam: !!INSP.cam, ecart: Math.max(...INSP.qc.map((v, i) => Math.abs(v - INSP.qj[i]))), bouton: $('inspAnim').getAttribute('aria-pressed'), phys: PHYS.on };
        T.busy = false; T.qDone = true; auRepos(1e7); etat.repos = auRepos(1e7 + 3000);
        inspOpen(byId.r6); const b = INSP.qc.slice(); I.pas(60); etat.reouvert = Math.max(...INSP.qc.map((v, i) => Math.abs(v - b[i]))); return etat; })()""",
    'calme': """(() => { I.ouvre('r6'); const out = { calme: CALM.matches }; INSP.qj[0] = 70; out.jog = I.pas(1)[0][0];
        inspAnimSet(true); I.pas(30); inspAnimSet(false); I.pas(1); out.arret = !INSP.an;
        const t = performance.now(); INSP.exTo = { from: 0, to: 1, t0: t, dur: 2000 }; INSP.cam = null; inspFrameTo(inspB1(), 1); inspFrame(t + 20);
        out.eclate = INSP.ex; out.fini = !INSP.exTo && !INSP.cam; return out; })()""",
}

PILOTE = r"""
import json, sys
from playwright.sync_api import sync_playwright
data = json.loads(sys.stdin.read())
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] if sys.platform == 'win32' else [])
    pg = b.new_page(viewport={'width': 1200, 'height': 800})
    erreurs = []
    pg.on('pageerror', lambda e: erreurs.append(str(e)))
    pg.on('console', lambda m: erreurs.append(m.text[:300]) if m.type == 'error' else None)
    pg.goto(sys.argv[1]); pg.wait_for_function('() => typeof T !== "undefined" && T.ok', timeout=60000)
    pg.evaluate('() => {' + data['prepare'] + '}')
    out = {}
    for nom, js in data['controles'].items():
        if nom == 'calme':
            pg.emulate_media(reduced_motion='reduce')
        try:
            out[nom] = pg.evaluate(js)
        except Exception as e:
            out[nom] = {'erreur': str(e)[:600]}
    out['erreurs_console'] = erreurs
    b.close()
print('@@' + json.dumps(out))
"""


def norme(v):
    return sum(x * x for x in v) ** 0.5


class InspecteurScene(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if subprocess.run(PY + ['-c', 'import playwright'], capture_output=True).returncode:
            raise unittest.SkipTest('pas de Playwright sur ce poste')
        subprocess.run(PY + [os.path.join(RACINE, 'outils', 'construire.py')], check=True, capture_output=True)
        url = 'file:///' + os.path.join(RACINE, 'atelier_autonome.html').replace(os.sep, '/').lstrip('/')
        r = subprocess.run(PY + ['-X', 'utf8', '-c', PILOTE, url], input=json.dumps({'prepare': PREPARE, 'controles': CONTROLES}),
                           capture_output=True, text=True, encoding='utf-8', timeout=300)
        ligne = next((l for l in r.stdout.splitlines() if l.startswith('@@')), None)
        if ligne is None:
            raise AssertionError('pas de résultat du navigateur :\n' + r.stdout[-2000:] + r.stderr[-2000:])
        cls.out = json.loads(ligne[2:])

    def val(self, nom):
        v = self.out[nom]
        if isinstance(v, dict) and 'erreur' in v:
            self.fail(v['erreur'])
        return v

    def memes(self, a, b, tol=1e-6, msg=None):
        self.assertLess(norme([x - y for x, y in zip(a, b)]), tol, msg or (a, b))

    def test_AucuneErreurConsole(self):
        self.assertEqual(self.out['erreurs_console'], [])

    def test_Faisceau_UneSeulePieceDansToutesLesPoses(self):
        v = self.val('faisceau')
        coupes = {pose: c for pose, (n, c) in v.items() if c != 1}
        self.assertEqual(coupes, {}, 'nombre de morceaux disjoints par pose')
        self.assertGreater(v['repos'][0], 20)

    def test_Reducteurs_SensDeLaSortieEtRapport(self):
        v = self.val('reducteurs')
        self.assertEqual(len(v), 2 + 3 + 2 + 6 + 3)
        for r in v:
            nom = (r['id'], r['axe'], r['cle'])
            n = {'hd': 30, 'rv': 1 + 30 / 34 * 40, 'bloc': 90 / 16 * 66 / 13}[r['cle']]          # bloc ABB du Delta : deux étages droits 16/90 et 13/66
            self.assertAlmostEqual(norme(r['entree']), n, 4, nom)
            if r['renvoi']:
                continue
            # la bride de sortie et la monture : l'une suit le segment mené, l'autre reste immobile
            fixe, mobile = sorted((r['monture'], r['flasque']), key=norme)
            self.assertLess(norme(fixe), 1e-3, nom)
            self.memes(mobile, r['enfant'], 2e-3, (nom, mobile, r['enfant']))
            # entrée : sens inverse de la sortie (harmonique), même sens (RV, bloc à deux engrènements extérieurs), par rapport à la monture
            sortie = [f - m for f, m in zip(r['flasque'], r['monture'])]
            signe = -1 if r['cle'] == 'hd' else 1
            self.memes(r['entree'], [signe * n * x / norme(sortie) for x in sortie], 0.05, (nom, r['entree'], sortie))

    def test_Moteurs_MemeArbreQueLEntreeDuReducteur(self):
        for r in self.val('reducteurs'):
            nom = (r['id'], r['axe'])
            if r['cle'] == 'bloc':                 # le moteur est dans le bloc : son arbre est l'entrée elle-même
                continue
            self.assertIsNotNone(r['moteur'], nom)
            if not r['train']:
                self.memes(r['moteur'], r['entree'], 1e-6, (nom, r['moteur'], r['entree']))

    def test_Roulements_BagueSuitLArbreEtBillesAMiVitesse(self):
        v = self.val('roulements')
        self.assertEqual(len(v), 6 + 2 + 1)                 # servomoteurs du 6 axes et du SCARA, vis du SCARA (le Delta : blocs ABB)
        for r in v:
            self.assertNotEqual(r['rotor'], 0, r)
            self.assertAlmostEqual(r['bague'], r['rotor'], 9, r)
            self.assertAlmostEqual(r['billes'], r['rotor'] / 2, 9, r)

    def test_Harmonique_RoulementSoupleEtAnneauInextensible(self):
        v = self.val('souple')
        inn, out, cage = v['inn'], v['out'], v['cage']
        self.assertAlmostEqual(inn, -30 * out, 9)
        # vitesse de cage : ½[(1 − γ)·entrée + (1 + γ)·sortie], γ = Dw / dm = 4 / 39,68 : 0,43 fois l'entrée
        self.assertAlmostEqual(cage / inn, 0.5 * (1 - 4 / 39.68) - 0.5 * (1 + 4 / 39.68) / 30, 6)
        # les billes ont avancé, en moyenne, de l'angle du peigne ; chaque centre est sur l'ellipse
        self.assertAlmostEqual(sum(v['dA']) / len(v['dA']), cage, 3)
        for r, t in v['rayon']:
            self.assertAlmostEqual(r, v['rb'] + v['d'] * math.cos(2 * (t - inn)), delta=0.05)
        # repère des pièces portées par le générateur d'onde (tourné de l'entrée) : matière et grand axe
        for nom, mat in (('ring', out), ('cageF', cage), ('balls', cage)):
            self.assertAlmostEqual(v[nom][0], mat - inn, 9, nom)
            self.assertAlmostEqual(v[nom][1], 0, 9, nom)
        # fibre neutre : allongée de ± 3,5 % par l'ancienne loi radiale, de moins de 0,3 % par celle de l'anneau inextensible (2e ordre)
        self.assertGreater(v['epsR'], 0.03)
        self.assertLess(v['eps'], 0.003)

    def test_Axe6_TrainCompletEnPrise(self):
        v = self.val('train6')
        for nom, a in (('axe 6', v['a6']), ('axe 5', v['a5'])):
            for p in ('pignon', 'sortie', 'roue'):
                self.assertIsNotNone(a[p], (nom, p, 'fixe'))
            # renvoi conique 1:1 : la roue (axe y) tourne de l'angle du moteur ; même arbre que la poulie motrice ; courroie 16/35
            self.assertAlmostEqual(norme(a['pignon']), norme(a['moteur']), 6, (nom, 'renvoi 1:1', a))
            self.memes(a['pignon'], a['motrice'], 1e-6, (nom, 'même arbre', a))
            self.memes(a['menee'], [x * 16 / 35 for x in a['motrice']], 1e-6, (nom, 'courroie 16/35', a))
        # axe 6 seul : le pignon de sortie est sur l'entrée du réducteur, au rapport 30 ; le moteur tourne 30 × 35/16 × 13/28 ≈ 30,5 fois plus que l'articulation
        self.memes(v['a6']['sortie'], v['a6']['onde'], 1e-6)
        self.assertAlmostEqual(norme(v['a6']['moteur']), 2 * 30 * 35 * 13 / (16 * 28), 6)
        # axe 5 seul : la bride reste immobile sur le poignet, le moteur 6 compense
        self.assertAlmostEqual(norme(v['a5']['sortie']), 0, 6)
        self.assertGreater(norme(v['a5']['moteur']), 1)
        self.assertEqual(v['courroies'], 4)                    # axe 6 : crans et repères ; axe 5 : crans (joues de la chape) ; axe 3 : crans (moteur dans le bras J2)
        self.assertTrue(v['bouge'])

    def test_VisScara_EcrouxAuPasDe20mm(self):
        v = self.val('vis')                                     # THK BNS 2020 : pas de 20 mm
        self.assertAlmostEqual(v['cannelure'], 30, 9)
        self.assertAlmostEqual(v['ecrou'], 30 + 100 * 360 / 20, 6)

    def test_ArretAnimation_RalentitEnMoinsDe600ms(self):
        v = self.val('arret')
        self.assertTrue(10 <= v['n'] <= 36, v['n'])
        self.assertGreater(v['v'][0], 1)
        self.assertLess(v['v'][-1], v['v'][0] / 8)
        self.assertTrue(all(b <= a * 1.02 + 0.05 for a, b in zip(v['v'], v['v'][1:])), v['v'])
        self.assertLess(v['depart'][0], 0.5)
        self.memes(v['qc'], v['fin'], 1e-9)
        self.memes(v['qj'], v['fin'], 1e-9)
        self.memes(v['apres'], v['fin'], 1e-9)

    def test_Jog_AccelereEtFreine(self):
        v = self.val('jog')
        t = v['t']
        vit = [(b - a) * 60 for a, b in zip(t, t[1:])]
        self.assertAlmostEqual(t[-1], v['cible'], 9)
        self.assertLessEqual(max(t), v['cible'] + 1e-9)
        self.assertLess(vit[0], 3)
        self.assertLessEqual(max(vit), 25 + 1e-6)
        self.assertGreater(max(vit), 24)
        self.assertLess(max(abs(b - a) for a, b in zip(vit, vit[1:])) * 60, 100 * 1.05)

    def test_CurseurPendantAnimation_SansSaut(self):
        v = self.val('jog_pendant_anim')
        self.assertFalse(v['anim'])
        self.assertAlmostEqual(v['fin'], 90, 9)
        self.assertLess(max(abs(b - a) for a, b in zip(v['t'], v['t'][1:])), 25 / 60 + 1e-6)

    def test_AxeLineaire_VaEtVientDansSesButees(self):
        for nom, r in self.val('butees').items():
            self.assertGreaterEqual(r['min'], -1e-9, (nom, r))
            self.assertLessEqual(r['max'], 250 + 1e-9, (nom, r))
            self.assertGreater(r['max'] - r['min'], 30, (nom, r))
            self.assertLess(r['saut'], 60 / 30, (nom, r))      # jamais plus vite que le curseur de l'axe linéaire (60 mm/s)

    def test_EnsembleOuvert_ArretPuisCurseurSansSaut(self):
        v = self.val('ensemble')
        self.assertGreater(v['a'] - v['q0'], 20)
        self.assertLess(abs(v['premier'] - v['a']), 0.1)
        self.assertAlmostEqual(v['b'] - v['a'], 5, 6)
        self.assertLess(abs(v['qc'] - v['q0'] - 5), 1e-6)

    def test_LaboPuisFermeture_AucuneAnimationRestante(self):
        v = self.val('fermeture')
        self.assertLess(v['saut'], 0.5, 'reprise après le labo')
        self.assertEqual((v['anim'], v['an'], v['exTo'], v['peelTo'], v['cam'], v['phys'], v['bouton']), (False, False, False, False, False, False, 'false'))
        self.assertEqual(v['ecart'], 0)
        self.assertTrue(v['repos'], 'auRepos doit revenir à 30 images/s')
        self.assertEqual(v['reouvert'], 0)

    def test_EnsemblePuisRobot_AnimationEnMarche_SansSaut(self):
        v = self.val('bascule')
        self.assertLess(v['entree'], 0.5)
        self.assertLess(v['sortie'], 1e-9, 'le robot ne bouge pas pendant que seul l’ensemble tourne')
        self.assertTrue(v['anim'])
        self.assertEqual(v['axes'], 4)
        self.assertGreater(v['bouge'], 0)

    def test_MouvementReduit_SansRampeNiTransition(self):
        v = self.val('calme')
        self.assertEqual((v['calme'], v['jog'], v['arret'], v['eclate'], v['fini']), (True, 70, True, 1, True))


if __name__ == '__main__':
    unittest.main()
