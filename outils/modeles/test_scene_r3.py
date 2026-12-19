"""Scène du Plan 3R sur le site (étape 7, carénage creux) : le site est reconstruit, servi en local, puis des contrôles évalués dans Chromium.

Le fichier autonome garde les carters pleins de la CAO : ces contrôles ne valent que pour le site (dist/, modèles de glb_site/).
Playwright n'est pas dans outils/.venv : le navigateur est piloté par le Python du système (py -3.12), comme test_scene_robots.py, dont on reprend l'outillage.
Les tests sont sautés s'il n'y a pas de Playwright ou pas de glb_site/.
"""
import json, os, subprocess, sys, unittest

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
sys.path.insert(0, os.path.dirname(ICI))          # outils/ : serveur_local
from test_scene_robots import PY, RACINE        # le Python à lancer et la racine du dépôt
import faire_atelier_glb as F

GROUPES = ('socle', 'coffret', 'plaque_ar', 'bras1', 'capot_j1', 'couvercle_j2', 'capot2', 'capot2_dessus')

# Chaque contrôle est une expression JS évaluée dans la page du site ; elle rend des valeurs vérifiées côté Python. Repère : celui du robot, à q = 0.
CONTROLES = {
    'groupes': "(() => " + json.dumps(list(GROUPES)) + ".map(n => [n, glbGroupe('r3', n).length]))()",
    # Les deux actionneurs creux dans leur carter. FHA-11C (axe 1) : tous ses sommets sous le toit du fût (z < 129), dans le contour intérieur du socle (cercle de rayon 49,5 − 2,4, bossage arrière
    # x de −60 à −10,5, |y| ≤ 39 − 2,4) ; FHA-8C (axe 2) : la partie sous le toit du bras 1 (z de 134,4 à 152,1), dans le cercle intérieur de rayon 43,5 − 2,4 autour de l'axe 2 (x = 170).
    # excès : plus grande distance d'un sommet au-delà de la paroi (0 : tout est dedans).
    'actionneurs': """(async () => {
        await robotPret('r3', 1); await new Promise(r => setTimeout(r, 2500));            // site : les organes internes du 3R, lus à la demande
        const R = ROBOTS.find(r => r.id === 'r3'), root = R.body.root, K = R.kit; R.body.set([0, 0, 0]); root.updateMatrixWorld(true);
        const inv = root.matrixWorld.clone().invert(), v = new THREE.Vector3();
        const verts = (o, f) => o.traverse(m => { if (m.isMesh && m.geometry.attributes.position) { const P = m.geometry.attributes.position;
          for (let i = 0; i < P.count; i++) f(v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv)); } });
        const moteur = i => K.motors.find(m => m.i === i).grp, out = { fha11: { n: 0, exces: 0 }, fha8: { n: 0, exces: 0 } };
        verts(moteur(0), p => { if (p.z > 129) return; out.fha11.n++;
          const dc = Math.max(Math.hypot(p.x, p.y) - 47.1, 0), db = Math.hypot(Math.max(-57.6 - p.x, p.x + 10.5, 0), Math.max(Math.abs(p.y) - 36.6, 0));
          out.fha11.exces = Math.max(out.fha11.exces, Math.min(dc, db)); });
        verts(moteur(1), p => { if (p.z < 134.4 || p.z > 152.1) return; out.fha8.n++; out.fha8.exces = Math.max(out.fha8.exces, Math.hypot(p.x - 170, p.y) - 41.1); });
        return out; })()""",
    # Vis du capot du bras 2 (têtes sous le plancher plat du bras 2) et du couvercle de l'axe 2 (têtes sous le disque de fonderie) : sur leur face. Places des têtes dans le repère du segment
    # (j2 pour les premières, j1 pour les secondes) ; distances de la vue éclatée : les vis partent plus loin que ce qu'elles tiennent.
    'vis': """(() => {
        const R = ROBOTS.find(r => r.id === 'r3'), root = R.body.root, out = { ex: [] }; R.body.set([0, 0, 0]); root.updateMatrixWorld(true);
        const trouve = fi => { let r = null; root.traverse(o => { if (o.userData.fi === fi) r = o; }); return r; };
        const boite = g => { const b = new THREE.Box3().setFromObject(g); return [b.min.z, b.max.z]; };
        const zmin = (grp, mat) => Math.min(...glbGroupe('r3', grp).filter(e => e.m.name.replace(/#[0-9]+$/, '') === mat).map(e => { e.g.computeBoundingBox(); return e.g.boundingBox.min.z; }));
        const vc = trouve('r3_vis_capot'), v2 = trouve('r3_vis_couvercle_j2');
        out.capot = { places: vc.children.map(c => [c.position.x, c.position.y]), z: boite(vc), plancher: zmin('seg2', 'jaune_fanuc') };
        out.couvercle = { places: v2.children.map(c => [c.position.x, c.position.y]), z: boite(v2), dessous: zmin('couvercle_j2', 'gris_fonte') };
        root.traverse(o => { const x = o.userData.ex; if (x) out.ex.push([x[0][0], x[0][1], x[0][2], x[1]]); });
        return out; })()""",
}

PILOTE = r"""
import json, sys
from playwright.sync_api import sync_playwright
controles = json.loads(sys.stdin.read())
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] if sys.platform == 'win32' else [])
    pg = b.new_page(viewport={'width': 1200, 'height': 800})
    erreurs = []
    pg.on('pageerror', lambda e: erreurs.append(str(e)))
    pg.on('console', lambda m: erreurs.append(m.text[:300]) if m.type == 'error' else None)
    pg.goto(sys.argv[1]); pg.wait_for_function('() => window.atelierPret === true', timeout=120000)
    pg.wait_for_function('() => window.atelierCalme !== false', timeout=120000)      # le 3R n'est pas le robot de départ : ses modèles arrivent en tâche de fond
    out = {}
    for nom, js in controles.items():
        try:
            out[nom] = pg.evaluate(js)
        except Exception as e:
            out[nom] = {'erreur': str(e)[:400]}
    out['erreurs_console'] = erreurs
    b.close()
print('@@' + json.dumps(out))
"""


class SceneR3(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if not os.path.isfile(os.path.join(RACINE, 'glb_site', 'sommaire.json')):
            raise unittest.SkipTest('glb_site/ absent : faire_atelier_glb.py --qualite site')
        if subprocess.run(PY + ['-c', 'import playwright'], capture_output=True).returncode:
            raise unittest.SkipTest('pas de Playwright sur ce poste')
        subprocess.run(PY + [os.path.join(RACINE, 'outils', 'construire.py'), '--site'], check=True, capture_output=True)
        from serveur_local import servir
        with servir(os.path.join(RACINE, 'dist')) as base:
            r = subprocess.run(PY + ['-X', 'utf8', '-c', PILOTE, base + 'index.html'], input=json.dumps(CONTROLES), capture_output=True,
                               text=True, encoding='utf-8', timeout=300)
        ligne = next((l for l in r.stdout.splitlines() if l.startswith('@@')), None)
        if ligne is None:
            raise RuntimeError(r.stderr[-1500:])
        cls.res = json.loads(ligne[2:])

    def val(self, nom):
        v = self.res[nom]
        if isinstance(v, dict) and 'erreur' in v:
            self.fail(v['erreur'])
        return v

    def test_aucune_erreur_console(self):
        self.assertEqual(self.res['erreurs_console'], [])

    def test_carenage_creux_present(self):
        g = dict(self.val('groupes'))
        self.assertEqual(sorted(g), sorted(GROUPES))
        for n, k in g.items():
            self.assertGreater(k, 0, n)

    def test_actionneurs_dans_leur_carter(self):
        # sans la rotation de 110° du FHA-11C, la boîte de ses câbles traverse la paroi du socle de 10,6 mm
        a = self.val('actionneurs')
        self.assertGreater(a['fha11']['n'], 10000)
        self.assertGreater(a['fha8']['n'], 1000)
        self.assertLess(a['fha11']['exces'], 0.05)
        self.assertLess(a['fha8']['exces'], 0.05)

    def test_vis_sur_leurs_faces(self):
        v = self.val('vis')
        # vis du capot du bras 2 : mêmes places que les bossages du capot (capot_3r), têtes sous le plancher plat du bras (z 168), enfoncées de 0,2 mm dedans
        attendu = sorted(F.capot_3r()['vis'])                    # 32,925 (43,9 × 0,75) : la scène arrondit à 32,9
        places = sorted(v['capot']['places'])
        self.assertEqual(len(places), 4)
        for (x, y), (xa, ya) in zip(places, attendu):
            self.assertAlmostEqual(x, xa, delta=0.05)
            self.assertAlmostEqual(y, ya, delta=0.05)
        self.assertAlmostEqual(v['capot']['z'][1], v['capot']['plancher'] + 0.2, delta=0.01)
        # vis du couvercle de l'axe 2 : sur un cercle de 30 autour de l'axe 2 (x = 170), dans le disque du couvercle (r 41,25), têtes sous sa face basse (z 122,25)
        for x, y in v['couvercle']['places']:
            self.assertAlmostEqual(((x - 170) ** 2 + y ** 2) ** 0.5, 30.0, delta=0.01)
        self.assertEqual(len(v['couvercle']['places']), 4)
        self.assertAlmostEqual(v['couvercle']['z'][1], v['couvercle']['dessous'] + 0.2, delta=0.01)
        # vue éclatée : capot du bras 2 qui monte (172,5) et ses vis qui descendent ; couvercle de l'axe 2 (82,5) après ses vis (127,5) ; plaque arrière (127,5) avec ses vis (faites avec elle)
        ex = [tuple(e) for e in v['ex']]
        for e in ((0, 0, -1, 127.5), (0, 0, -1, 82.5), (0, 0, 1, 172.5), (0, 0, 1, 97.5), (-1, 0, 0, 127.5)):
            self.assertIn(e, ex)
        self.assertNotIn((-1, 0, 0, 60), ex)                      # le site n'a plus de vis de plaque à part : elles partent avec la plaque


if __name__ == '__main__':
    unittest.main()
