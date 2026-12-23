"""Scène du Plan 3R sur le site (étape 7, carénage creux) : le site est reconstruit, servi en local, puis des contrôles évalués dans Chromium.

Le fichier autonome garde les carters pleins de la CAO : ces contrôles ne valent que pour le site (dist/, modèles de glb_site/).
Playwright n'est pas dans outils/.venv : le navigateur est piloté par le Python du système (py -3.12), avec l'outillage commun des tests de scène (outils/pilote_chromium.py).
Les tests sont sautés s'il n'y a pas de Playwright ou pas de glb_site/.
"""
import json, os, sys, unittest

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
sys.path.insert(0, os.path.dirname(ICI))          # outils/ : pilote_chromium, serveur_local
from pilote_chromium import ScenePage
import faire_atelier_glb as F

GROUPES = ('socle', 'coffret', 'plaque_ar', 'bras1', 'capot_j1', 'couvercle_j2', 'bras2', 'capot2', 'capot2_dessus')

# Chaque contrôle est une expression JS évaluée dans la page du site ; elle rend des valeurs vérifiées côté Python. Repère : celui du robot, à q = 0.
CONTROLES = {
    'groupes': "(() => " + json.dumps(list(GROUPES)) + ".map(n => [n, glbGroupe('r3', n).length]))()",
    # Les deux actionneurs creux dans leur carter. FHA-11C (axe 1) : tous ses sommets sous le toit du fût (z < 129), dans le contour intérieur du socle (cercle de rayon 49,5 − 2,4, bossage arrière
    # x de −60 à −10,5, |y| ≤ 39 − 2,4) ; FHA-8C (axe 2), porté par le bras 2 : dans le moyeu de sa cuve (z de 161,5 à 168), cercle intérieur de rayon 46,125 − 2,4 autour de l'axe 2 (x = 170) ;
    # rien sous le toit du bras 1, où sa bride de sortie se visse (bas : le sommet le plus bas).
    # excès : plus grande distance d'un sommet au-delà de la paroi (0 : tout est dedans).
    'actionneurs': """(async () => {
        await robotPret('r3', 1); await new Promise(r => setTimeout(r, 2500));            // site : les organes internes du 3R, lus à la demande
        const R = ROBOTS.find(r => r.id === 'r3'), root = R.body.root, K = R.kit; R.body.set([0, 0, 0]); root.updateMatrixWorld(true);
        const inv = root.matrixWorld.clone().invert(), v = new THREE.Vector3();
        const verts = (o, f) => o.traverse(m => { if (m.isMesh && m.geometry.attributes.position) { const P = m.geometry.attributes.position;
          for (let i = 0; i < P.count; i++) f(v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv)); } });
        const moteur = i => K.motors.find(m => m.i === i).grp, out = { fha11: { n: 0, exces: 0 }, fha8: { n: 0, exces: 0, bas: 1e9 } };
        verts(moteur(0), p => { if (p.z > 129) return; out.fha11.n++;
          const dc = Math.max(Math.hypot(p.x, p.y) - 47.1, 0), db = Math.hypot(Math.max(-57.6 - p.x, p.x + 10.5, 0), Math.max(Math.abs(p.y) - 36.6, 0));
          out.fha11.exces = Math.max(out.fha11.exces, Math.min(dc, db)); });
        verts(moteur(1), p => { out.fha8.bas = Math.min(out.fha8.bas, p.z); if (p.z < 161.5 || p.z > 168) return; out.fha8.n++; out.fha8.exces = Math.max(out.fha8.exces, Math.hypot(p.x - 170, p.y) - 43.725); });
        return out; })()""",
    # Gaine extérieure (gaineSR) du SR-3iA et du 3R, aux butées et entre elles : longueur de sa ligne moyenne (centres des anneaux de la maille), plus petit rayon de courbure en rayons de gaine,
    # et plus petite hauteur de la ligne au-dessus du presse-étoupe du coffret (la gaine ne retombe pas dans le socle).
    'gaine': """(() => {
        const out = {}, V = (P, k, n, c) => { let s = [0, 0, 0]; for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) s[a] += P[3 * (k * c + i) + a] / n; return s; };
        for (const [id, rg, z0, qs] of [['scara', 10, 386, [[0, 0], [142, 145], [-142, -145], [142, -145], [-142, 145], [90, 60], [-70, 120]]], ['r3', 7.5, 127.5, [[0, 0], [170, 150], [-170, -150], [170, -150], [-170, 150], [90, 60], [-70, 120]]]]) {
          const R = ROBOTS.find(r => r.id === id); let T = null; R.body.root.traverse(o => { if (o.name === 'gaine_souple') T = o; });
          const P = T.geometry.attributes.position.array, c = T.userData.m, m = P.length / 3 / c - 1, L = [], ray = [], bas = [];      // c points par anneau (plus sur une machine forte)
          for (const q of qs) { const v = R.q.slice(); v[0] = q[0]; v[1] = q[1]; R.body.set(v);
            const C = Array.from({ length: m + 1 }, (_, k) => V(P, k, c, c)); let l = 0, r = 1e9, b = 1e9;
            for (let k = 0; k <= m; k++) { b = Math.min(b, C[k][2] - z0); if (k) l += Math.hypot(...C[k].map((x, a) => x - C[k - 1][a]));
              const e = Math.round(m / 20); if (k >= e && k <= m - e) { const A = C[k - e], B = C[k], D = C[k + e], u = B.map((x, a) => x - A[a]), w = D.map((x, a) => x - B[a]), h = Math.hypot(...u), i = Math.hypot(...w), co = (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / h / i, an = Math.acos(Math.min(1, co)); if (an > 1e-4) r = Math.min(r, (h + i) / 2 / an); } }
            L.push(l); ray.push(r / rg); bas.push(b); }
          R.body.set(R.q); out[id] = { L, ray, bas }; }
        return out; })()""",
    # Axe 3 du 3R : roulements, joint, écrou et poulie centrés sur l'axe de l'arbre ; platine posée sur ses quatre bossages ; pointe du stylo sur le point piloté.
    'axe3': """(() => {
        const R = ROBOTS.find(r => r.id === 'r3'), root = R.body.root, q0 = R.q.slice(); R.body.set([0, 0, 0]); root.updateMatrixWorld(true);
        const inv = root.matrixWorld.clone().invert(), out = {};
        const boite = o => { const b = new THREE.Box3().setFromObject(o).applyMatrix4(inv); return [b.min.toArray(), b.max.toArray()]; };
        root.traverse(o => { const k = o.userData.fi; if (k && /^(roulement_billes|r3_(joint_levre|ecrou_broche|flasque|entretoises|poulie|vis_platine)|equerre_moteur|stylo|equerre)$/.test(k) && o.parent.userData.fi !== k) (out[k] = out[k] || []).push(boite(o)); });
        const v = R.body.tcp.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv); out.tcp = v.toArray(); R.body.set(q0); return out; })()""",
    # Vis du capot du bras 2 (têtes sous le plancher plat du bras 2) et du couvercle de l'axe 2 (têtes sous le disque de fonderie) : sur leur face. Places des têtes dans le repère du segment
    # (j2 pour les premières, j1 pour les secondes) ; distances de la vue éclatée : les vis partent plus loin que ce qu'elles tiennent.
    'vis': """(() => {
        const R = ROBOTS.find(r => r.id === 'r3'), root = R.body.root, out = { ex: [] }; R.body.set([0, 0, 0]); root.updateMatrixWorld(true);
        const trouve = fi => { let r = null; root.traverse(o => { if (o.userData.fi === fi) r = o; }); return r; };
        const tetes = g => g.children.filter((c, k) => k % 2 === 0);      // une vis : sa tête, puis sa tige (visTige), qui entre dans la pièce
        const boite = g => { const b = new THREE.Box3(); tetes(g).forEach(c => b.expandByObject(c)); return [b.min.z, b.max.z]; };
        // face plane du dessous : la hauteur qui porte le plus d'aire à moins de 0,3 mm du point le plus bas (une peau coulée n'a que quelques grands triangles sur ses plats, et beaucoup de sommets dans ses congés)
        const zmin = (grp, mat) => { const G = glbGroupe('r3', grp).filter(e => e.m.name.replace(/#[0-9]+$/, '') === mat).map(e => [e.g.attributes.position, e.g.index]); let b = Infinity; const n = new Map();
          G.forEach(([P]) => { for (let i = 0; i < P.count; i++) b = Math.min(b, P.getZ(i)); });
          G.forEach(([P, I]) => { for (let i = 0; i < I.count; i += 3) { const [a, c, d] = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(P, I.getX(i + k))), z = (a.z + c.z + d.z) / 3; if (z > b + 0.3) continue;
            const k = Math.round(z * 100); n.set(k, (n.get(k) || 0) + c.sub(a).cross(d.sub(a)).length()); } });
          return [...n].sort((a, c) => c[1] - a[1])[0][0] / 100; };
        const vc = trouve('r3_vis_capot'), v2 = trouve('r3_vis_couvercle_j2');
        out.capot = { tiges: vc.children.length - tetes(vc).length, places: tetes(vc).map(c => [c.position.x, c.position.y]), z: boite(vc), plancher: zmin('bras2', 'jaune_fanuc') };
        out.couvercle = { places: tetes(v2).map(c => [c.position.x, c.position.y]), z: boite(v2), dessous: zmin('couvercle_j2', 'gris_fonte') };
        root.traverse(o => { const x = o.userData.ex; if (x) out.ex.push([x[0][0], x[0][1], x[0][2], x[1]]); });
        return out; })()""",
}


class SceneR3(ScenePage, unittest.TestCase):
    CONTROLES, SITE, PRET, CALME, DELAI = CONTROLES, True, 120000, True, 300       # le 3R n'est pas le robot de départ : ses modèles arrivent en tâche de fond

    def test_carenage_creux_present(self):
        g = dict(self.val('groupes'))
        self.assertEqual(sorted(g), sorted(GROUPES))
        for n, k in g.items():
            self.assertGreater(k, 0, n)

    def test_actionneurs_dans_leur_carter(self):
        # sans la rotation de 120° du FHA-11C, la boîte de ses câbles traverse la paroi du socle de 10,6 mm
        a = self.val('actionneurs')
        self.assertGreater(a['fha11']['n'], 10000)
        self.assertGreater(a['fha8']['n'], 1000)
        self.assertLess(a['fha11']['exces'], 0.05)
        self.assertLess(a['fha8']['exces'], 0.05)
        self.assertGreater(a['fha8']['bas'], 146.0)               # bride de sortie à z 148,5, sur le toit du bras 1 (centrage compris)

    def test_gaine_exterieure_de_longueur_constante(self):
        # la gaine se tord et s'incline sans s'allonger, ne se plie pas (rayon de courbure d'au moins trois fois son rayon, même aux deux butées à la fois) et ne descend pas sous son presse-étoupe
        for robot, g in self.val('gaine').items():
            with self.subTest(robot):
                self.assertLess(max(g['L']) / min(g['L']), 1.02)
                self.assertGreater(min(g['ray']), 3.0)
                self.assertGreater(min(g['bas']), 0.0)

    def test_chaine_de_l_axe_3(self):
        a = self.val('axe3')
        axe = (300.0, 0.0)                                        # L1 + L2 = 170 + 130
        for k in ('roulement_billes', 'r3_joint_levre', 'r3_ecrou_broche', 'r3_entretoises'):
            (x0, y0, _), (x1, y1, _) = a[k][0]
            self.assertAlmostEqual((x0 + x1) / 2, axe[0], delta=0.05, msg=k)
            self.assertAlmostEqual((y0 + y1) / 2, axe[1], delta=0.05, msg=k)
        z = lambda k, i=0: (a[k][i][0][2], a[k][i][1][2])
        rb, zr, zh = F.BRAS2_3R['nez']['z']
        self.assertAlmostEqual(z('roulement_billes')[0], zr, delta=0.05)                 # le roulement du bas sur l'épaulement du boîtier
        self.assertLessEqual(z('roulement_billes')[1], zh)                                # celui du haut sous le flasque
        self.assertAlmostEqual(z('equerre_moteur')[0], F.BRAS2_3R['bossages'][0][2], delta=0.05)      # colonnettes sur leurs bossages
        self.assertEqual(len(a['r3_poulie']), 2)
        self.assertAlmostEqual(z('r3_poulie', 0)[1], z('r3_poulie', 1)[1], delta=0.3)     # les deux poulies dans le même plan
        self.assertLess(z('r3_ecrou_broche')[1], F.ARBRE_3R[-1][1])                       # l'arbre dépasse de l'écrou : filet entier
        (x0, y0, z0), (x1, y1, _) = a['stylo'][0]
        self.assertAlmostEqual(z0, a['tcp'][2], delta=0.05)
        self.assertAlmostEqual((x0 + x1) / 2, a['tcp'][0], delta=0.05)
        self.assertAlmostEqual((y0 + y1) / 2, a['tcp'][1], delta=0.05)

    def test_vis_sur_leurs_faces(self):
        v = self.val('vis')
        # vis du capot du bras 2 : mêmes places que les bossages du capot (capot_3r), têtes sous le plancher plat du bras (z 168), enfoncées de 0,2 mm dedans
        attendu = sorted(F.capot_3r()['vis'])                    # 32,925 (43,9 × 0,75) : la scène arrondit à 32,9
        places = sorted(v['capot']['places'])
        self.assertEqual((len(places), v['capot']['tiges']), (4, 4))
        for (x, y), (xa, ya) in zip(places, attendu):
            self.assertAlmostEqual(x, xa, delta=0.05)
            self.assertAlmostEqual(y, ya, delta=0.05)
        self.assertAlmostEqual(v['capot']['z'][1], v['capot']['plancher'] + 0.2, delta=0.02)
        # vis du couvercle de l'axe 2 : sur un cercle de 30 autour de l'axe 2 (x = 170), dans le disque du couvercle (r 41,25), têtes sous sa face basse (z 122,25)
        for x, y in v['couvercle']['places']:
            self.assertAlmostEqual(((x - 170) ** 2 + y ** 2) ** 0.5, 30.0, delta=0.01)
        self.assertEqual(len(v['couvercle']['places']), 4)
        self.assertAlmostEqual(v['couvercle']['z'][1], v['couvercle']['dessous'] + 0.2, delta=0.02)          # 0,01 mm : la grille de la coulée
        # vue éclatée : capot du bras 2 qui monte (172,5) et ses vis qui descendent ; couvercle de l'axe 2 (82,5) après ses vis (127,5) ; plaque arrière (127,5) avec ses vis (faites avec elle)
        ex = [tuple(e) for e in v['ex']]
        for e in ((0, 0, -1, 127.5), (0, 0, -1, 82.5), (0, 0, 1, 172.5), (0, 0, 1, 97.5), (-1, 0, 0, 127.5)):
            self.assertIn(e, ex)
        self.assertNotIn((-1, 0, 0, 60), ex)                      # le site n'a plus de vis de plaque à part : elles partent avec la plaque


if __name__ == '__main__':
    unittest.main()
