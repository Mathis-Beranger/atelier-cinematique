"""Contenu du GLB embarqué (glb_atelier/atelier_modeles.glb) : visserie, plaques, cotes des segments, taille. Site (glb_site/) :
budget, sommaire, niveaux de chargement, cartes à part, organes plus fins que dans le fichier autonome.

À relancer après outils/modeles/faire_atelier_glb.py (et --qualite site).
"""
import os, sys, unittest
import numpy as np

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(os.path.dirname(ICI))
sys.path.insert(0, ICI)
from glbio import charger, accesseur
import faire_atelier_glb as F

GLB = os.path.join(RACINE, 'glb_atelier', 'atelier_modeles.glb')


def modele(j, b, nom):
    """{segment: [(nom de matière, positions)]} d'un robot du GLB."""
    racine = next(n for n in (j['nodes'][i] for i in j['scenes'][0]['nodes']) if n['name'] == nom)
    out = {}
    for c in racine['children']:
        n = j['nodes'][c]
        out[n['name']] = [(j['materials'][p['material']]['name'], accesseur(j, b, p['attributes']['POSITION']))
                          for p in j['meshes'][n['mesh']]['primitives']]
    return out


def verticale(j, b, nom, groupe, mat, x, y):
    """Altitudes z où la droite verticale (x, y) coupe les triangles de matière mat du groupe de robot (repère du groupe) : un trou ou une paroi se lit là."""
    return traversee(j, b, nom, groupe, mat, 2, x, y)


def traversee(j, b, nom, groupe, mat, axe, x, y):
    """Comme verticale, pour une droite parallèle à l'axe donné (0, 1 ou 2) : (x, y) sont les deux autres coordonnées, dans l'ordre (y, z), (z, x) ou (x, y)."""
    racine = next(n for n in (j['nodes'][i] for i in j['scenes'][0]['nodes']) if n['name'] == nom)
    n = next(j['nodes'][c] for c in racine['children'] if j['nodes'][c]['name'] == groupe)
    ordre = [(1, 2, 0), (2, 0, 1), (0, 1, 2)][axe]
    zs = []
    for p in j['meshes'][n['mesh']]['primitives']:
        if j['materials'][p['material']]['name'] != mat:
            continue
        P = accesseur(j, b, p['attributes']['POSITION'])[:, ordre]; T = P[accesseur(j, b, p['indices']).reshape(-1, 3)]
        a, e1, e2 = T[:, 0], T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]
        det = e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]
        ok = np.abs(det) > 1e-12
        d = np.where(ok, det, 1.0)
        u = ((x - a[:, 0]) * e2[:, 1] - (y - a[:, 1]) * e2[:, 0]) / d
        v = (e1[:, 0] * (y - a[:, 1]) - e1[:, 1] * (x - a[:, 0])) / d
        h = ok & (u >= 0) & (v >= 0) & (u + v <= 1)
        zs += list(a[h, 2] + u[h] * e1[h, 2] + v[h] * e2[h, 2])
    return sorted(zs)


class AtelierGlb(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.j, cls.b = charger(GLB)

    def noms(self, robot, seg):
        return [m for m, _ in modele(self.j, self.b, robot)[seg]]

    def test_vis_dans_les_carters_du_6_axes(self):
        for seg in ('seg0', 'seg2'):
            self.assertIn('vis_acier', self.noms('r6', seg), seg)

    def test_vis_dans_l_encombrement_du_segment(self):
        for seg in ('seg0', 'seg2'):
            prims = modele(self.j, self.b, 'r6')[seg]
            peint = np.concatenate([p for m, p in prims if m in ('jaune_fanuc', 'acier')])            # acier : les prises du dos de l'embase (finitions_lrmate)
            vis = np.concatenate([p for m, p in prims if m == 'vis_acier'])
            self.assertTrue((vis.min(0) >= peint.min(0) - 0.1).all() and (vis.max(0) <= peint.max(0) + 0.1).all(), seg)

    def test_plaques_et_triangles_de_danger(self):
        for robot, seg, texte in (('r6', 'seg0', '@plaque:r6'),
                                  ('r3', 'seg0', '@plaque:r3'), ('r3', 'seg0', '@danger')):
            with self.subTest(robot=robot, texte=texte):
                self.assertTrue(any(m.startswith(f'decal|{texte}|') for m in self.noms(robot, seg)))
        self.assertLessEqual({'etiquette', 'noir_marquage'}, {n.split('#')[0] for n in self.noms('r6', 'seg1')})      # étiquette de transport du LR Mate (fonderie_etiquettes.py)

    def test_gorge_de_la_tige_pas_noire(self):
        # non-régression : l'occlusion cuite noircissait la gorge de la vis à billes (filets « peints » en noir)
        j, b = self.j, self.b
        for robot, seg, rmax in (('scara', 'seg4', 25.0), ('r3', 'seg3', 9.3)):
            racine = next(n for n in (j['nodes'][i] for i in j['scenes'][0]['nodes']) if n['name'] == robot)
            n = next(j['nodes'][c] for c in racine['children'] if j['nodes'][c]['name'] == seg)
            p = next(p for p in j['meshes'][n['mesh']]['primitives'] if j['materials'][p['material']]['name'].split('#')[0] == 'acier')
            P = accesseur(j, b, p['attributes']['POSITION'])
            vue = j['bufferViews'][j['accessors'][p['attributes']['_AO']]['bufferView']]      # quatrième entier des normales (int16)
            ao = np.frombuffer(b, np.int16, 4 * len(P), vue.get('byteOffset', 0))[3::4] / 32767
            tige = np.hypot(P[:, 0], P[:, 1]) < rmax
            with self.subTest(robot):
                self.assertGreater(tige.sum(), 500)
                self.assertGreaterEqual(float(ao[tige].min()), 0.8)

    def test_taille(self):
        self.assertLess(os.path.getsize(GLB), 14e6)         # GLB compact (glbio.compacter) : 10,5 Mo le 2026-12-21, HTML ≈ 31 Mo (objectif 44 Mo, plafond 50 Mo)


# ---------- Site (faire_atelier_glb.py --qualite site → glb_site/, lu par construire.py --site) ----------
SITE = os.path.join(RACINE, 'glb_site')
DECOR = os.path.join(RACINE, 'glb_decor', 'decor.bin')
SITE_FICHIER_MAX = 25e6          # un fichier du site (GitHub avertit à 50 Mo, refuse à 100 Mo)
SITE_MODELES_MAX = 60e6          # tous les modèles du site (glb_site/, versionné) ; le décor (5,6 Mo, et 9,6 Mo d'images nettes : test_decor.py) en plus. Ramené de 110 à 60 Mo le 2026-12-21 :
                                 # GLB compacts (glbio.compacter), 106,0 → 43,4 Mo. Avant eux, relevé de 60 à 75 Mo (2026-12-09) pour les organes du site seul (βiS □40, CSF-14 / 11 / 8 : ≈ 4 à 6 Mo chacun, niveau
                                 # « interieur », lus à la première ouverture de l'écorché), puis à 85 Mo pour la vis BNS 2020 (9,8 Mo)
                                 # et les FHA du 3R, puis à 95 Mo pour le 2R (CSF-8-50-2XH-F, en finesse 1 : 4,9 Mo), l'axe 3 du 3R
                                 # (CSF-5-30-2XH-F, micromoteur FAULHABER) et le boîtier à piles du SR-3iA, puis à 100 Mo (2026-12-10)
                                 # pour le frein de l'axe J3 du SR-3iA (1,1 Mo, atlas plafonné à 2048 px par « atlas_site » : 95,17 Mo), puis à 110 Mo (2026-12-10)
                                 # pour les coques creuses du LR Mate et du Plan 3R
SITE_DEPART_MAX = 35e6           # niveau « atelier » + décor : ce que le site lit avant d'être utilisable. Ramené de 50 à 35 Mo le 2026-12-21
                                 # (GLB compacts : 27,9 Mo). Avant eux, relevé de 40 à 45 Mo (2026-12-09) : le 2R n'a pas de carter, son CSF-8-50-2XH-F et son β0.2iS se voient dès le départ (9 Mo). Relevé de 45 à 50 Mo
                                 # (2026-12-10) : les coques sont dans les fichiers des robots, lus au départ


def racines(j):
    return {j['nodes'][i]['name']: j['nodes'][i] for i in j['scenes'][0]['nodes']}


def triangles(j, nom):
    r = racines(j)[nom]
    return sum(j['accessors'][p['indices']]['count'] // 3 for c in r['children'] for p in j['meshes'][j['nodes'][c]['mesh']]['primitives'])


@unittest.skipUnless(os.path.isfile(os.path.join(SITE, 'sommaire.json')), 'glb_site/ absent : faire_atelier_glb.py --qualite site')
class SiteGlb(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import json
        with open(os.path.join(SITE, 'sommaire.json'), encoding='utf-8') as f:
            cls.S = json.load(f)
        cls.F = cls.S['fichiers']
        cls.taille = {f['chemin']: os.path.getsize(os.path.join(SITE, *f['chemin'].split('/'))) for f in cls.F}
        cls.glb = {f['chemin']: charger(os.path.join(SITE, *f['chemin'].split('/'))) for f in cls.F if f['genre'] == 'glb'}

    def test_budget(self):
        for c, t in self.taille.items():
            self.assertLess(t, SITE_FICHIER_MAX, c)
        self.assertLess(sum(self.taille.values()), SITE_MODELES_MAX)
        depart = sum(t for f in self.F for c, t in [(f['chemin'], self.taille[f['chemin']])] if f['niveau'] == 'atelier')
        self.assertLess(depart + os.path.getsize(DECOR), SITE_DEPART_MAX)

    def test_listes_presents_et_seuls(self):
        sur_disque = {os.path.relpath(os.path.join(r, f), SITE).replace(os.sep, '/') for r, _, fs in os.walk(SITE) for f in fs}
        sur_disque = {f for f in sur_disque if not f.startswith('matieres/')}      # cartes des matières photo : leur sommaire est à elles (test_matieres_photo.py)
        self.assertEqual(sur_disque - {'sommaire.json'}, set(self.taille))
        self.assertTrue(all(f['niveau'] in ('atelier', 'interieur') and f['genre'] in ('glb', 'image') for f in self.F))

    def test_memes_modeles_et_groupes_que_le_fichier_autonome(self):
        # Mêmes modèles et mêmes groupes, sauf les organes du site seul (registre : « qualites »: ["site"]) : le fichier autonome, plafonné,
        # ne les embarque pas et pose à leur place leur repli, le nœud d'un organe qu'il a déjà (alias de taille, src/app/09_scene.js).
        j, _ = charger(GLB)
        # et sauf les organes du fichier autonome seul (« qualites »: ["autonome"]) : un repli que le site n'emploie pas (ancienne vis du SCARA)
        aut = {k for k, e in F.REG.items() if 'site' not in e.get('qualites', F.QUALITES)}
        self.assertTrue(aut <= set(racines(j)), aut)
        # et sauf les segments de la CAO que le site vide : tout leur contenu est dans les groupes de GROUPES_SITE (carters creux, capots, cuve du bras 2)
        vides = {f'{m}/{s}' for m in ('scara', 'r3') for s in ('seg1', 'seg2')}
        autonome = sorted(f'{m}/{j["nodes"][c]["name"]}' for m, r in racines(j).items() if m not in aut for c in r['children'] if f'{m}/{j["nodes"][c]["name"]}' not in vides)
        # et sauf les groupes de robot du site seul (capot creux du bras 2 du SCARA : faire_atelier_glb.GROUPES_SITE)
        site_seul = {f'{m}/{g}' for m, L in F.GROUPES_SITE.items() for g in L}
        site = sorted(g for f in self.F if f['genre'] == 'glb' for g in f['groupes'])
        self.assertTrue(site_seul <= set(site), site_seul)
        site = [g for g in site if g not in site_seul]
        seuls = {k for k, e in F.REG.items() if 'autonome' not in e.get('qualites', F.QUALITES)}
        self.assertEqual([g for g in site if g.split('/')[0] not in seuls], autonome)     # chaque groupe une seule fois, aucun ne manque
        self.assertEqual({g.split('/')[0] for g in site} & seuls, seuls)                   # le site a chaque organe du site seul
        with open(F.REGISTRE, encoding='utf-8') as fh:
            alias = F.registre.__globals__['json'].load(fh).get('alias', {})
        for k in seuls - {k for k in seuls if 'repli' not in F.REG[k]}:      # sans repli : l'axe garde son organe type (FHA du 3R)
            n = F.REG[k]['repli']['n']
            self.assertIn(alias.get(n, {}).get('n', n), racines(j), k)                     # et le fichier autonome son repli (nœud d'un alias : hd20 → hd)
        for c, (js, _) in self.glb.items():                          # le sommaire dit vrai
            f = next(f for f in self.F if f['chemin'] == c)
            self.assertEqual(sorted(f'{m}/{js["nodes"][k]["name"]}' for m, r in racines(js).items() for k in r['children']), sorted(f['groupes']))

    def test_niveaux(self):
        niv = {g: f['niveau'] for f in self.F if f['genre'] == 'glb' for g in f['groupes']}
        for g, n in niv.items():
            m, grp = g.split('/')
            attendu = 'interieur' if F.REG.get(m, {}).get('niveau') == 'interieur' or grp.startswith('detail') else 'atelier'
            self.assertEqual(n, attendu, g)
        for m in ('servo60f/fixe', 'hd/fixe', 'bloc_abb/fixe', 'r6/seg0', 'scara/seg0', 'r3/seg0'):
            self.assertEqual(niv[m], 'atelier', m)

    def test_cartes_a_part_et_au_niveau_de_leur_premier_lecteur(self):
        images = {f['chemin']: f['niveau'] for f in self.F if f['genre'] == 'image'}
        for c, (js, _) in self.glb.items():
            dossier, niveau = c.rsplit('/', 1)[0], next(f['niveau'] for f in self.F if f['chemin'] == c)
            for im in js.get('images', []):
                self.assertNotIn('bufferView', im, c)
                self.assertIn(dossier + '/' + im['uri'], images, c)
                self.assertLessEqual(('atelier', 'interieur').index(images[dossier + '/' + im['uri']]), ('atelier', 'interieur').index(niveau), c)

    def test_organes_plus_fins_robots_identiques(self):
        j, _ = charger(GLB)
        par_modele = {}
        for c, (js, _) in self.glb.items():
            for m in racines(js):
                par_modele[m] = par_modele.get(m, 0) + triangles(js, m)
        self.assertGreater(par_modele['r3'], triangles(j, 'r3'))              # carénage creux du 3R (GROUPES_SITE)
        self.assertGreater(par_modele['r6'], triangles(j, 'r6'))              # embase en coque, couvercle des piles, panneau (GROUPES_SITE)
        self.assertGreater(par_modele['scara'], triangles(j, 'scara'))        # capot du bras 2 creux (GROUPES_SITE)
        self.assertGreater(par_modele['hd'], 1.5 * triangles(j, 'hd'))     # réducteur harmonique : finesse 2 (faire_organes_blender.py --site)

    def test_coques_de_fonderie_du_scara(self):
        # Socle, coffret, plaque arrière, bras 1, capot de l'axe 1 et couvercle J2 (socle_bras1_sr3ia) : groupes à part, creux, leur intérieur en
        # fonte brute dans l'enveloppe de leur peau extérieure ; les carters pleins de la CAO ont quitté les segments 0 et 1.
        js, b = self.glb['robots/scara.glb']
        g = modele(js, b, 'scara')
        for n in ('socle', 'coffret', 'plaque_ar', 'bras1', 'capot_j1', 'couvercle_j2'):
            self.assertIn(n, g)
        for n in ('socle', 'coffret', 'bras1', 'couvercle_j2'):
            ext = np.concatenate([P for m, P in g[n] if not m.startswith('fonte_brute')])
            dedans = np.concatenate([P for m, P in g[n] if m.startswith('fonte_brute')])
            bas = np.array([0.5, 0.5, 0.5 + (F.BRAS1_MOYEU[1] if n == 'bras1' else 0.0)])      # le moyeu du bras 1 descend dans le fût
            self.assertTrue((dedans.min(0) >= ext.min(0) - bas).all() and (dedans.max(0) <= ext.max(0) + 0.5).all(), n)
        # chaîne de l'axe 1 : le moyeu du bras 1 descend à la bride de sortie du réducteur (rayon de cette bride), la portée du fût est sous la bride d'adaptation,
        # et le fût s'arrête sous le bras 1 (z 392 : le plan du bras)
        rb, hb = F.BRAS1_MOYEU[:2]
        Pb = np.concatenate([P for m, P in g['bras1'] if m.startswith('fonte_brute')])
        sous = Pb[Pb[:, 2] < -0.01]
        self.assertAlmostEqual(float(sous[:, 2].min()), -hb, places=3)
        self.assertAlmostEqual(float(np.hypot(sous[:, 0], sous[:, 1]).max()), rb, places=3)
        r0, r1, za, zb = F.SOCLE_PORTEE
        Ps = np.concatenate([P for m, P in g['socle'] if m.startswith('fonte_brute')])
        haut = Ps[np.abs(Ps[:, 2] - zb) < 1e-3]
        self.assertAlmostEqual(float(np.hypot(haut[:, 0], haut[:, 1]).min()), r0, places=3)
        Pe = np.concatenate([P for m, P in g['socle'] if not m.startswith('fonte_brute')])
        self.assertLess(float(Pe[:, 2].max()), 392.0 - 0.5)
        # segment 1 vidé ; segment 0 : la semelle seule (z 216 à 228). La gaine, ses raccords et les presse-étoupes de la CAO sont refaits par la scène (gaineSR, dosSocleSR), et les quatre
        # têtes de vis de la semelle sont retirées avant l'occlusion (sans quoi la cuisson grave leurs disques sombres dans l'atlas)
        self.assertNotIn('seg1', g)
        self.assertEqual({m.split('#')[0] for m, _ in g['seg0']}, {'jaune_fanuc', 'fonte_brute'})          # fonte brute : le fond du fût, au plan où la semelle se sépare du socle
        self.assertLess(max(float(P[:, 2].max()) for _, P in g['seg0']), 229.0)
        # appuis (à 0,05 mm : la grille de la coulée) : le coffret s'arrête à la face arrière du fût, le capot de l'axe 1 se pose sur le toit du bras 1 (la CAO les enfonce de 4 et de 2 mm)
        self.assertLessEqual(max(float(P[:, 0].max()) for m, P in g['coffret'] if m.startswith('gris_fonte')), F.SOCLE_SR3IA['fut']['boite'][0] + 0.05)
        toit = max(float(P[:, 2].max()) for m, P in g['bras1'] if m.startswith('jaune_fanuc'))
        self.assertAlmostEqual(min(float(P[:, 2].min()) for m, P in g['capot_j1'] if m.startswith('noir_mat')), toit, delta=0.05)

    def test_cuve_du_bras2_du_scara(self):
        # Corps du bras 2 (bras2_sr3ia) : groupe à part, le segment 2 de la CAO est vidé ; siège du moteur J2 et centrage sur la couronne du réducteur aux cotes
        # de BRAS2_SR3IA, logement du roulement de l'écrou de vis alésé au nez, palier de l'écrou de cannelure
        js, b = self.glb['robots/scara.glb']
        g = modele(js, b, 'scara')
        self.assertIn('bras2', g)
        self.assertFalse({m.split('#')[0] for m, _ in g.get('seg2', [])} & {'jaune_fanuc', 'acier', 'noir_mat'})
        p = F.BRAS2_SR3IA
        Pf = np.concatenate([P for m, P in g['bras2'] if m.startswith('fonte_brute')])
        r = np.hypot(Pf[:, 0], Pf[:, 1])
        J = p['j2']
        siege = Pf[(np.abs(Pf[:, 2] - J['fond']) < 1e-3) & (r < J['r'])]
        self.assertAlmostEqual(float(np.hypot(siege[:, 0], siege[:, 1]).min()), J['centrage'][0], places=3)
        self.assertAlmostEqual(float(r[np.abs(Pf[:, 2] - (J['fond'] - J['centrage'][1])) < 1e-3].min()), J['alesage'], places=3)
        Pa = np.concatenate([P for m, P in g['bras2'] if m.split('#')[0] == 'acier'])
        ra = np.hypot(Pa[:, 0], Pa[:, 1])
        self.assertAlmostEqual(float(ra[np.abs(Pa[:, 2] - J['portee'][1]) < 1e-3].max()), J['portee'][0], places=3)
        N = p['nez']
        rn = np.hypot(Pf[:, 0] - N['c'][0], Pf[:, 1] - N['c'][1])
        self.assertAlmostEqual(float(rn[np.abs(Pf[:, 2] - N['portee'][1]) < 1e-3].min()), N['alesage'], places=3)
        self.assertAlmostEqual(float(Pf[rn < N['r'], 2].min()), N['z_bas'], places=3)
        c, r0, r1, z0, z1 = p['palier']
        self.assertAlmostEqual(float(Pf[:, 2].max()), z1, places=3)
        self.assertAlmostEqual(float(rn[np.abs(Pf[:, 2] - z1) < 1e-3].min()), r0, places=3)

    def test_coques_de_fonderie_du_r3(self):
        # Le 3R : le carénage du SR-3iA × 0,75, mêmes fonctions (socle_bras1_sr3ia, capot_sr3ia) avec les cotes de socle_3r et capot_3r. Mêmes groupes, creux, intérieur en fonte brute
        # (en résine pour le capot du bras 2) dans l'enveloppe de leur peau ; les carters pleins de la CAO ont quitté les segments 0, 1 et 2.
        js, b = self.glb['robots/r3.glb']
        g = modele(js, b, 'r3')
        for n in F.GROUPES_SITE['r3']:
            self.assertIn(n, g)
        for n, interieur in (('socle', 'fonte_brute'), ('coffret', 'fonte_brute'), ('bras1', 'fonte_brute'), ('couvercle_j2', 'fonte_brute'), ('capot2', 'resine_brute')):
            ext = np.concatenate([P for m, P in g[n] if not m.startswith(interieur)])
            dedans = np.concatenate([P for m, P in g[n] if m.startswith(interieur)])
            bas = np.array([0.5, 0.5, 0.5 + (F.socle_3r()['moyeu'][1] if n == 'bras1' else 0.0)])                # le moyeu du bras 1 descend à la bride de sortie de l'actionneur
            self.assertTrue((dedans.min(0) >= ext.min(0) - bas).all() and (dedans.max(0) <= ext.max(0) + 0.5).all(), n)
        self.assertNotIn('seg1', g)                                          # segments 1 et 2 vidés ; segment 0 : la semelle seule (z 0 à 9), comme au SR-3iA
        self.assertNotIn('seg2', g)
        self.assertEqual({m.split('#')[0] for m, _ in g['seg0']}, {'jaune_fanuc', 'fonte_brute'})
        self.assertLess(max(float(P[:, 2].max()) for _, P in g['seg0']), 9.4)
        Z2 = np.concatenate([P[:, 2] for m, P in g['bras2'] if m == 'jaune_fanuc'])
        self.assertAlmostEqual(float(Z2.max()), 187.9, delta=1.5)           # la cuve du bras 2 ; le capot (coque de 2,25 mm) part de z 190,1 (0,75 × (206 + 47,5))
        Zc = np.concatenate([P[:, 2] for m, P in g['capot2'] if m == 'jaune_fanuc'])
        self.assertAlmostEqual(float(Zc.min()), 190.125, delta=0.2)
        # le fût du socle a la forme extérieure de la CAO : rayon 49,5 (66 × 0,75), bossage arrière jusqu'à x −60
        ext = np.concatenate([P for m, P in g['socle'] if m == 'jaune_fanuc'])
        self.assertAlmostEqual(float(ext[ext[:, 2] > 15.0, 1].max()), 49.5, delta=0.05)          # au-dessus du congé du pied (fonderie_sr3ia.CONGE_PIED)
        self.assertAlmostEqual(float(ext[:, 0].min()), -60.0, delta=0.05)
        # vis de la plaque arrière : têtes M3 (φ 5,5) sur la face arrière de la plaque (x −99), tiges M3 × 10 vers le coffret
        vis = np.concatenate([P for m, P in g['plaque_ar'] if m.split('#')[0] == 'vis_acier'])
        self.assertAlmostEqual(float(vis[:, 0].min()), -102.0, delta=0.05)
        self.assertAlmostEqual(float(vis[:, 0].max()), -88.7, delta=0.05)

    def test_cuve_du_bras2_et_arbre_du_r3(self):
        # Corps du bras 2 du 3R (bras2_3r) : siège de l'actionneur FHA-8C, boîtier de broche alésé aux roulements 61902 (φ 28, ISO 15), bossages de la platine du moteur ; arbre de l'axe 3 (ARBRE_3R) :
        # portées φ 15 des roulements, φ 18 au nu, bride φ 38 percée de quatre passages de M4
        js, b = self.glb['robots/r3.glb']
        g = modele(js, b, 'r3')
        p, N = F.BRAS2_3R, F.BRAS2_3R['nez']
        Pf = np.concatenate([P for m, P in g['bras2'] if m.startswith('fonte_brute')])
        r = np.hypot(Pf[:, 0], Pf[:, 1])
        siege = Pf[(np.abs(Pf[:, 2] - p['j2']['siege']) < 1e-3) & (r < 40)]
        self.assertAlmostEqual(float(np.hypot(siege[:, 0], siege[:, 1]).min()), p['j2']['alesage'], places=3)
        rn = np.hypot(Pf[:, 0] - N['c'][0], Pf[:, 1] - N['c'][1])
        self.assertEqual(N['alesage'], 14.0)
        self.assertAlmostEqual(float(rn[np.abs(Pf[:, 2] - N['z'][2]) < 1e-3].min()), N['alesage'], places=3)
        for (x, y), rb, zt, rt in p['bossages']:
            d = np.hypot(Pf[:, 0] - x, Pf[:, 1] - y)
            self.assertAlmostEqual(float(d[(np.abs(Pf[:, 2] - zt) < 1e-3) & (d > 0.01)].min()), rt, delta=0.05)      # seize pans circonscrits
        A = np.concatenate([P for m, P in g['seg3']])
        ra = np.hypot(A[:, 0], A[:, 1])
        self.assertAlmostEqual(float(ra[(A[:, 2] > 147.4) & (A[:, 2] < 194.5)].min()), 7.5, places=2)
        self.assertAlmostEqual(float(ra[(A[:, 2] > 80) & (A[:, 2] < 147.1)].max()), 9.0, places=3)
        self.assertAlmostEqual(float(ra.max()), 19.0, places=3)

    def test_plaque_du_scara_ouverte_pour_le_boitier_a_piles(self):
        # Plaque arrière du SR-3iA (site) : fenêtre à la taille du corps du boîtier à piles (F.PLAQUE_PILES = corps de la fiche + 0,3 mm de jeu de chaque côté), que la bride et
        # le capuchon de l'organe piles4c recouvrent sans toucher les vis de la plaque ni les raccords d'air ; le couvercle noir de la CAO a quitté la plaque. Le 3R garde sa plaque pleine.
        import trimesh
        from shapely.geometry import Point, box
        sys.path.insert(0, os.path.join(ICI, 'blender'))
        import spec_composant as sc
        C = sc.charger(os.path.join(RACINE, 'outils', 'modeles', 'specs', 'boitier_piles_4c_fanuc.json')).cotes
        ouv = F.PLAQUE_PILES

        def gris(nom):
            js, b = self.glb[f'robots/{nom}.glb']
            racine = next(n for n in (js['nodes'][i] for i in js['scenes'][0]['nodes']) if n['name'] == nom)
            n = next(js['nodes'][c] for c in racine['children'] if js['nodes'][c]['name'] == 'plaque_ar')
            mats, P, T = set(), [], []
            for p in js['meshes'][n['mesh']]['primitives']:
                m = js['materials'][p['material']]['name'].split('#')[0]
                mats.add(m)
                if m == 'gris_fonte':
                    P.append(accesseur(js, b, p['attributes']['POSITION'])); T.append(accesseur(js, b, p['indices']).reshape(-1, 3))
            return mats, trimesh.Trimesh(P[0], T[0], process=True)

        self.assertAlmostEqual(ouv['cote'], C['a_r'] + 0.6, delta=0.3)                   # corps + 0,3 mm de jeu de chaque côté
        h = ouv['cote'] / 2
        self.assertGreater(min(C['W_b'], C['H_b']) / 2 - h, 2.0)                          # la bride recouvre la fenêtre de plus de 2 mm tout autour
        mats, tm = gris('scara')
        self.assertNotIn('noir_mat', mats)
        # Fenêtre percée proprement : normales cohérentes et surface fermée. Le maillage cuit garde de petites fissures en T (le découpage des grandes faces pour l'occlusion,
        # déjà au haut de la plaque avant la fenêtre) : « étanche » au sens des arêtes est trop strict ; une surface fermée a une somme des vecteurs-aires nulle.
        self.assertTrue(tm.is_winding_consistent)
        self.assertLess(float(np.abs((tm.area_faces[:, None] * tm.face_normals).sum(0)).max()), 1e-6 * tm.area)
        self.assertGreater(tm.volume, 0.0)
        for dy, dz in ((0, 0), (h - 2, h - 2), (-(h - 2), h - 2), (h - 2, -(h - 2)), (-(h - 2), -(h - 2))):      # rien dans la fenêtre : un rayon selon x ne touche pas la plaque
            loc, _, _ = tm.ray.intersects_location([[-200.0, ouv['y'] + dy, ouv['z'] + dz]], [[1.0, 0.0, 0.0]])
            self.assertEqual(len(loc), 0, (dy, dz))
        loc, _, _ = tm.ray.intersects_location([[-200.0, ouv['y'], ouv['z'] + h + 2.0]], [[1.0, 0.0, 0.0]])
        self.assertEqual(len(loc), 2)                                                     # 2 mm au-dessus : la plaque est là (faces arrière et avant)
        self.assertAlmostEqual(float(tm.vertices[:, 0].min()), -132.0, delta=0.01)        # plaque non déplacée
        bride = box(ouv['y'] - C['W_b'] / 2, ouv['z'] - C['H_b'] / 2, ouv['y'] + C['W_b'] / 2, ouv['z'] + C['H_b'] / 2)
        self.assertGreater(ouv['z'] - C['H_b'] / 2, 223.3)                                # la bride reste sur la partie plane de la face arrière (z 223,3 à 382,7)
        for y, z in F.PLAQUE_VIS:
            self.assertGreater(bride.distance(Point(y, z)), 3.5 + 1.0)                    # tête de vis (r 3,5) à plus de 1 mm de la bride
        for y, z, phi in ((-22, 358, 6), (-22, 335, 4), (-22, 316, 4)):                    # raccords AIR1 à AIR3 (dosSocleSR, 09_scene.js)
            self.assertGreater(bride.distance(Point(y, z)), phi / 2 + 3.2 + 1.0)          # embase du raccord d'air à plus de 1 mm de la bride
        mats3, _ = gris('r3')
        self.assertIn('noir_mat', mats3)                                                  # 3R : pas de boîtier à piles, couvercle noir de la CAO gardé

    def test_boitier_a_piles_visible_des_le_depart(self):
        # piles4c (site seul) : bride et capuchon sont sur la plaque arrière en vue normale (niveau « atelier ») ; le corps ouvert, les piles, la tige et les bornes ne se
        # montrent qu'à la première ouverture de l'écorché (groupe « detail », niveau « interieur », que la scène monte avec o.detail)
        niv = {g: f['niveau'] for f in self.F if f['genre'] == 'glb' for g in f['groupes']}
        self.assertEqual(niv['piles4c/fixe'], 'atelier')
        self.assertEqual(niv['piles4c/detail'], 'interieur')
        e = F.REG['piles4c']
        self.assertEqual(e['niveau'], 'atelier')
        dedans = ['^' + n for n in ('couvercle_boitier', 'tige_extraction', 'plateau_extraction', 'piles', 'bornier', 'vis_bornier')]
        self.assertLessEqual(set(dedans), set(e['retires']))
        for n in set(e['retires']) - set(dedans):                                # pièces de détail : ce qui touche aux borniers et aux piles, filets des vis
            self.assertRegex(n, r'^\^(bornier_|piles_|vis_\w+_filets?$)')
        self.assertEqual(e['qualites'], ['site'])

    def test_embase_en_coque_du_lrmate(self):
        # Embase du LR Mate (embase_lrmate) : fût en coque, intérieur en fonte brute dans l'enveloppe de sa peau ; couvercle des piles (+y) et panneau de
        # connecteurs (arrière) en groupes à part ; seg0 ne garde que la semelle du pied (z ≤ 15,5), pour que la liste des groupes reste celle de l'autonome.
        js, b = self.glb['robots/r6.glb']
        g = modele(js, b, 'r6')
        for n in ('embase', 'couv_piles', 'panneau_conn', 'seg0'):
            self.assertIn(n, g)
        ext = np.concatenate([P for m, P in g['embase'] if not m.startswith('fonte_brute')])
        dedans = np.concatenate([P for m, P in g['embase'] if m.startswith('fonte_brute')])
        self.assertTrue((dedans.min(0) >= ext.min(0) - 0.5).all() and (dedans.max(0) <= ext.max(0) + 0.5).all())
        Z = np.concatenate([P[:, 2] for m, P in g['seg0']])
        self.assertLess(Z.max(), 15.6)
        self.assertGreater(ext[:, 2].max(), 160.0)                           # le fût monte jusqu'au plan de joint de la tourelle
        cov = np.concatenate([P for m, P in g['couv_piles'] if m == 'jaune_fanuc'])                # (la plaque signalétique est un décalque, 0,4 mm au-dessus)
        self.assertTrue((cov[:, 1] > 87.9).all() and (cov[:, 1] < 94.2).all())          # plaque de 4 mm sur la face +y (y 88 à 92) et son bossage de 2 mm (couvercle_piles)
        self.assertGreater(cov[:, 1].max(), 93.8)
        pan = np.concatenate([P for m, P in g['panneau_conn']])
        self.assertLess(pan[:, 0].min(), -105.0)                              # le connecteur dépasse la plaque (x −103,2)
        self.assertEqual(sorted({m for m, _ in g['panneau_conn']}), ['acier', 'jaune_fanuc', 'vis_acier'])


    def test_carter_j3_en_coque_du_lrmate(self):
        # Carter de l'axe 3 (carter_j3_lrmate) : corps et couvercle en coque, à 0,35 mm de part et d'autre du plan de joint incliné de 10° (x' = x cos 10° − z sin 10° = −41,67 ; LR_J3_FENTE) ;
        # le segment ne garde que le joint torique, posé dans ce plan ; les trois ouvertures (flanc +y, face avant, fond) ne laissent aucun sommet de la peau sur leur passage.
        js, b = self.glb['robots/r6.glb']
        g = modele(js, b, 'r6')
        for n in ('carter_j3', 'couvercle_j3', 'seg3'):
            self.assertIn(n, g)
        self.assertEqual(sorted({m for m, _ in g['seg3']}), ['caoutchouc'])
        c, s = np.cos(np.radians(10.0)), np.sin(np.radians(10.0))
        xp = lambda P: c * P[:, 0] - s * P[:, 2]
        joint, demi = 41.67, 0.35
        corps, couv = (np.concatenate([P for m, P in g[n]]) for n in ('carter_j3', 'couvercle_j3'))         # (moyeu de l'axe 3 compris : r 41,5, il ne touche pas le couvercle)
        self.assertTrue((xp(corps) > -joint - 0.01).all())                       # le corps est en avant du plan de joint, le couvercle derrière
        self.assertTrue((xp(couv) < -joint + 0.01).all())
        levre = corps[(corps[:, 1] > -60.0) | (np.hypot(corps[:, 0], corps[:, 2]) > 42.5)]                    # sans le moyeu mené
        self.assertAlmostEqual(xp(levre).min(), demi - joint, delta=0.01)       # et chacun a son chant au bord de la fente
        self.assertAlmostEqual(xp(couv).max(), -demi - joint, delta=0.01)
        jo = np.concatenate([P for m, P in g['seg3']])
        self.assertTrue((np.abs(xp(jo) + joint) < 1.3).all())                    # joint torique de φ 2,4 centré dans le plan de joint
        for n in ('carter_j3', 'couvercle_j3'):
            ext = np.concatenate([P for m, P in g[n] if not m.startswith('fonte_brute')])
            dedans = np.concatenate([P for m, P in g[n] if m.startswith('fonte_brute')])
            dedans = dedans[(dedans[:, 1] > -60.0) | (np.hypot(dedans[:, 0], dedans[:, 2]) > 42.5)]      # sans le moyeu mené de l'axe 3, qui entre dans la joue du bras 1
            self.assertTrue((dedans.min(0) >= ext.min(0) - 0.5).all() and (dedans.max(0) <= ext.max(0) + 0.5).all())
        ext = np.concatenate([P for m, P in g['carter_j3'] if m == 'jaune_fanuc'])
        av = ext[(ext[:, 0] > 85.0) & (np.abs(ext[:, 1] - 0.4) < 3.0) & (np.abs(ext[:, 2] - 2.1) < 3.0)]
        self.assertEqual(len(av), 0)                                              # face avant : passage du faisceau
        r3, flanc = np.hypot(ext[:, 0], ext[:, 2]), ext[:, 1] > 64.0
        self.assertEqual(int((flanc & (r3 < 12.9)).sum()), 0)                     # flanc +y : passe-câble du faisceau, sur l'axe 3
        self.assertTrue(any(abs(v - 67.0) < 0.1 for v in traversee(js, b, 'r6', 'carter_j3', 'jaune_fanuc', 1, 20.0, 0.0)))     # …dans un flanc qui reste (plus de fente en biais)


    def test_avant_bras_en_coque_du_lrmate(self):
        # Avant-bras (avant_bras_lrmate) : coque de 3,2 mm coupée à x = −41,95, percée de trois passages (pas de fente au toit : les amorces des moteurs J5 et J6 restent dessous) ; elle porte la prise EE et les bouchons (acier) avec leurs joints (caoutchouc) ; le segment ne garde que la visserie.
        js, b = self.glb['robots/r6.glb']
        g = modele(js, b, 'r6')
        self.assertIn('avant_bras', g)
        self.assertEqual(sorted({m for m, _ in g['seg4']}), ['vis_acier'])                   # vis des douze encoches
        self.assertLessEqual({'acier', 'caoutchouc'}, {m for m, _ in g['avant_bras']})       # prise EE, bouchons, leurs joints
        ext = np.concatenate([P for m, P in g['avant_bras'] if m == 'jaune_fanuc'])
        dedans = np.concatenate([P for m, P in g['avant_bras'] if m.startswith('fonte_brute')])
        self.assertTrue((dedans.min(0) >= ext.min(0) - 0.5).all() and (dedans.max(0) <= ext.max(0) + 0.5).all())
        self.assertAlmostEqual(ext[:, 0].min(), -41.95, delta=0.02)               # face arrière : le défaut de la CAO est coupé
        dans = lambda m: len(ext[m])
        self.assertEqual(dans((ext[:, 0] < -40.0) & (np.abs(ext[:, 1]) < 8.0) & (np.abs(ext[:, 2]) < 8.0)), 0)                    # arrière : faisceau
        for x in (-15.0, 10.0, 36.0):                                              # dessus : plus de fente (les câbles restent dedans), la paroi est là sur toute la longueur
            z = verticale(js, b, 'r6', 'avant_bras', 'jaune_fanuc', x, 21.0)
            self.assertTrue(any(abs(q - 49.5) < 1.0 for q in z), (x, z))
        self.assertEqual(dans(((ext[:, 0] - 165.0) ** 2 + ext[:, 2] ** 2 < 14.0 ** 2) & (ext[:, 1] < -28.0) & (ext[:, 1] > -36.0)), 0)   # joue −y : réducteur de l'axe 5
        for y in (-20.0, 10.0, 20.0):                                              # fond de la chape fermé : les courroies du poignet longent les joues
            x = traversee(js, b, 'r6', 'avant_bras', 'jaune_fanuc', 0, y, 0.0)
            self.assertTrue(any(abs(q - 111.6) < 1.0 for q in x), (y, x))
        y = traversee(js, b, 'r6', 'avant_bras', 'jaune_fanuc', 1, 0.0, 165.0)    # sur l'axe 5 : paroi intérieure percée de chaque côté (CSF-8 de l'axe 5, roulement 61803),
        self.assertFalse(any(-33.0 < q < -29.0 or 30.0 < q < 34.0 for q in y), y)  # paroi extérieure entière, côté −y et côté +y
        self.assertTrue(any(q < -45.0 for q in y) and any(q > 53.0 for q in y), y)

    def test_poignet_en_coque_du_lrmate(self):
        # Poignet (poignet_lrmate, repère de j5) : coque de 3,2 mm rognée aux plans y = ±29,95 (dégagement de la joue +y de l'avant-bras), percée face −y (CSF-8 de l'axe 5),
        # face +y (arbre de l'axe 6) et au fond du nez (sortie du CSF-8 de l'axe 6) ; dedans, la cuvette du CSF-8 de l'axe 5 et le moyeu du roulement 61803 ; le segment garde l'acier du nez.
        js, b = self.glb['robots/r6.glb']
        g = modele(js, b, 'r6')
        self.assertIn('poignet', g)
        self.assertEqual(sorted({m for m, _ in g['seg5']}), ['acier'])
        ext = np.concatenate([P for m, P in g['poignet'] if m == 'jaune_fanuc'])
        dedans = np.concatenate([P for m, P in g['poignet'] if m.startswith('fonte_brute')])
        self.assertAlmostEqual(ext[:, 1].max(), 29.95, delta=0.01)
        self.assertAlmostEqual(ext[:, 1].min(), -29.95, delta=0.01)
        self.assertTrue((dedans.min(0) >= ext.min(0) - 0.5).all() and (dedans.max(0)[[0, 2]] <= ext.max(0)[[0, 2]] + 0.5).all())
        self.assertAlmostEqual(dedans[:, 1].max(), 35.6, delta=0.01)                # le moyeu du roulement sort de la face +y, dans la joue
        ray = lambda mat, axe, u, v: traversee(js, b, 'r6', 'poignet', mat, axe, u, v)
        self.assertEqual(ray('jaune_fanuc', 1, 0.0, 0.0), [])                       # axe 5 : percé des deux côtés
        self.assertFalse(any(q < 0 for q in ray('jaune_fanuc', 1, 10.0, 0.0)))     # face −y ouverte sur r 16,5, face +y sur r 4,5 seulement
        self.assertTrue(any(abs(q - 29.95) < 0.05 for q in ray('jaune_fanuc', 1, 10.0, 0.0)))
        self.assertFalse(any(q > 0 for q in ray('jaune_fanuc', 0, 0.0, 0.0)))      # axe 6 : fond du nez percé
        r6 = np.hypot(ext[:, 1], ext[:, 2])                                          # lamage de la bride de sortie (r 20,4, tournante) : 0,5 mm de jeu radial et axial
        self.assertEqual(int(((ext[:, 0] > 42.4) & (ext[:, 0] < 45.85) & (r6 > 16.6) & (r6 < 20.0)).sum()), 0)
        pres = np.hypot(np.maximum(42.8 - ext[:, 0], 0), np.maximum(r6 - 20.4, 0))                 # au fond du lamage, le congé de la pièce coulée garde 0,2 mm à l'arête de la bride
        self.assertGreater(pres[(ext[:, 0] > 41.0) & (r6 > 16.6) & (r6 < 22.0)].min(), 0.2)
        self.assertTrue((np.abs(ext[:, 0] - 42.3) < 0.01).any())
        fonte = ray('fonte_brute', 1, 0.0, 6.5)
        for q in (-10.7, -9.1, 26.6, 35.6):                                          # fond de la cuvette (y −10,7 à −9,1), moyeu (y 26,6 à 35,6)
            self.assertTrue(any(abs(v - q) < 0.05 for v in fonte), (q, fonte))

    def test_carters_coules_du_lrmate(self):
        # Peaux extérieures coulées (fonderie_lrmate.py) : hors des joints voulus (plans de joint des couvercles, faces coupées, trous), aucune arête vive de plus de 5 mm sur la peinture.
        from carters import souder
        js, b = self.glb['robots/r6.glb']
        plans = {'seg0': [(2, 15.48)], 'tourelle': [(1, -97.7), (2, 170.0), (1, -97.0), (1, -85.0), (1, 102.0), (1, 90.0)], 'bras1': [(1, -92.5), (1, 92.5)], 'embase': [(2, 15.48)], 'carter_j3': [], 'couvercle_j3': [],
                 'avant_bras': [(1, -39.7), (1, 46.7), (0, -41.95), (2, 50.0), (2, 48.8), (1, -46.5), (1, 53.5), (1, -40.5), (1, 47.5)], 'poignet': [(1, 29.95), (1, -29.95)], 'couv_piles': [(1, 88.0)]}
        racine = next(js['nodes'][i] for i in js['scenes'][0]['nodes'])
        for n in (js['nodes'][c] for c in racine['children']):
            if n['name'] not in plans:
                continue
            for p in js['meshes'][n['mesh']]['primitives']:
                if js['materials'][p['material']]['name'] != 'jaune_fanuc':
                    continue
                P, N = accesseur(js, b, p['attributes']['POSITION']).astype(float), accesseur(js, b, p['attributes']['NORMAL']).astype(float)
                Fa = accesseur(js, b, p['indices']).astype(np.int64).reshape(-1, 3)
                c = np.cross(P[Fa[:, 1]] - P[Fa[:, 0]], P[Fa[:, 2]] - P[Fa[:, 0]]); a = np.linalg.norm(c, axis=1); Fa, c = Fa[a > 1e-6], (c / (a[:, None] + 1e-30))[a > 1e-6]
                W = souder(P, 2e-3); E = np.concatenate([Fa[:, [0, 1]], Fa[:, [1, 2]], Fa[:, [2, 0]]]); t = np.tile(np.arange(len(Fa)), 3); w = np.sort(W[E], axis=1)
                o = np.lexsort((w[:, 1], w[:, 0])); q = np.flatnonzero((w[o[1:]] == w[o[:-1]]).all(1)); i, k = o[q], o[q + 1]
                nk = np.where((W[E[k, 0]] == W[E[i, 0]])[:, None], N[E[k, 0]], N[E[k, 1]])
                vive = ((N[E[i, 0]] * nk).sum(1) < 0.985) & ((c[t[i]] * c[t[k]]).sum(1) < np.cos(np.radians(35.0)))
                T = P[E[i[vive]]]                                                                 # (arêtes, 2 bouts, 3)
                voulue = np.zeros(len(T), bool)
                for axe, v in plans[n['name']]:
                    voulue |= (np.abs(T[:, :, axe] - v) < 0.35).all(1)
                L = np.linalg.norm(T[:, 1] - T[:, 0], axis=1)[~voulue]
                with self.subTest(n['name']):
                    self.assertLess(L.sum(), 5.0, np.round(T[~voulue][:3], 1))

    def test_atlas_du_lrmate_a_trois_pixels_par_mm(self):
        from PIL import Image
        js, b = self.glb['robots/r6.glb']
        with Image.open(os.path.join(SITE, 'robots', 'r6_normales.webp')) as im:
            px = im.width
        D, A = [], []
        for m in js['meshes']:
            for p in m['primitives']:
                if js['materials'][p['material']]['name'] == 'jaune_fanuc':
                    P, U = accesseur(js, b, p['attributes']['POSITION']).astype(float), accesseur(js, b, p['attributes']['TEXCOORD_0']).astype(float)
                    U = U / 65535 if U.max() > 1.5 else U
                    Fa = accesseur(js, b, p['indices']).astype(np.int64).reshape(-1, 3); T, V = P[Fa], U[Fa] * px
                    a = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1); e, f = V[:, 1] - V[:, 0], V[:, 2] - V[:, 0]; k = a > 1e-6
                    D.append(np.sqrt(np.abs(e[:, 0] * f[:, 1] - e[:, 1] * f[:, 0])[k] / a[k])); A.append(a[k])
        D, A = np.concatenate(D), np.concatenate(A); o = np.argsort(D); c = np.cumsum(A[o])
        self.assertGreaterEqual(round(float(D[o][np.searchsorted(c, c[-1] / 2)]), 2), 3.0)

    def test_tourelle_en_coque_du_lrmate(self):
        # Tourelle (tourelle_lrmate) : CAO réparée (orienter, reparer_trous), coque de 3,2 mm ouverte sous le plan de joint z = 170, percée du
        # passe-câble du faisceau sur l'axe 2 (paroi intérieure de l'oreille +y) ; le toit reste fermé.
        js, b = self.glb['robots/r6.glb']
        g = modele(js, b, 'r6')
        self.assertIn('tourelle', g)
        self.assertNotIn('jaune_fanuc', {m for m, _ in g['seg1']})
        ext = np.concatenate([P for m, P in g['tourelle'] if m == 'jaune_fanuc'])
        dedans = np.concatenate([P for m, P in g['tourelle'] if m.startswith('fonte_brute')])
        moyeu = np.hypot(dedans[:, 0], dedans[:, 1]) < 45.0                          # moyeu mené de l'axe 1 : son fût descend sous le plan de joint, vers la sortie du CSF-20
        paroi = dedans[~moyeu]
        self.assertTrue((paroi.min(0) >= ext.min(0) - 0.01).all() and (paroi.max(0) <= ext.max(0) + 0.01).all())         # la fonte ne perce pas la peau (_sous_peau)
        self.assertAlmostEqual(ext[:, 2].min(), 170.0, delta=0.05)                # le plan de joint avec l'embase
        self.assertAlmostEqual(paroi[:, 2].min(), 170.0, delta=0.3)               # la peau intérieure s'arrête sur lui
        self.assertAlmostEqual(dedans[moyeu][:, 2].min(), 168.0, delta=0.05)
        dans = lambda m: len(ext[m])
        self.assertEqual(dans((ext[:, 2] < 175.0) & (np.abs(ext[:, 0]) < 40.0) & (np.abs(ext[:, 1]) < 40.0)), 0)                    # dessous ouvert : le moyeu du réducteur de l'axe 1 se voit
        r2 = np.hypot(ext[:, 0], ext[:, 2] - 330.0)
        self.assertEqual(dans((ext[:, 1] > 77.5) & (ext[:, 1] < 81.5) & (r2 < 12.9)), 0)                                               # passe-câble (rayon 13) sur l'axe 2…
        ray = lambda axe, u, v: traversee(js, b, 'r6', 'tourelle', 'jaune_fanuc', axe, u, v)
        self.assertFalse(any(abs(v - 78.0) < 0.05 for v in ray(1, 330.0, 0.0)))
        self.assertTrue(any(abs(v - 78.0) < 0.05 for v in ray(1, 330.0, 20.0)))                                                       # …dans une paroi qui reste
        self.assertTrue(any(240.0 < v < 250.0 for v in ray(2, -58.0, -14.0)))                                                         # toit fermé (l'ancienne fente)

    def test_ecrire_site_epargne_les_matieres(self):
        # glb_site/matieres/ (cartes des matières photo) appartient à matieres_photo.py : une écriture complète du site retire ses propres fichiers périmés, pas ceux-là.
        import contextlib, io, tempfile
        prim = (np.array([[0, 0, 0], [1, 0, 0], [0, 1, 0]], float), np.tile([0.0, 0.0, 1.0], (3, 1)), np.array([0, 1, 2]), {'name': 'acier', 'pbrMetallicRoughness': {}})
        with tempfile.TemporaryDirectory() as d:
            for f in ('matieres/bille.webp', 'matieres/_autonome/bille.webp', 'robots/perime.glb'):
                os.makedirs(os.path.dirname(os.path.join(d, f)), exist_ok=True)
                open(os.path.join(d, f), 'wb').close()
            with contextlib.redirect_stdout(io.StringIO()):
                F.ecrire_site([('r6', {'seg0': [prim]})], {}, dossier=d)
            self.assertTrue(os.path.exists(os.path.join(d, 'matieres', 'bille.webp')) and os.path.exists(os.path.join(d, 'matieres', '_autonome', 'bille.webp')))
            self.assertFalse(os.path.exists(os.path.join(d, 'robots', 'perime.glb')))
            self.assertTrue(os.path.exists(os.path.join(d, 'robots', 'r6.glb')))

    def test_peau_interieure_sans_face_dehors(self):
        # _sous_peau : dans un pavé de 40 × 40 × 10, une face intérieure posée dedans reste ; une face dont un coin sort de 0,5 mm (languette trop mince) est retirée
        P = np.array([[x, y, z] for x in (0, 40) for y in (0, 40) for z in (0, 10)], float)
        T = np.array([[0, 1, 3], [0, 3, 2], [4, 6, 7], [4, 7, 5], [0, 4, 5], [0, 5, 1], [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3]])
        Pi = np.array([[5, 5, 3], [30, 5, 3], [5, 30, 3], [5, 5, 6], [30, 5, 6], [5, 30, 10.5]], float)
        N = np.tile([0.0, 0.0, 1.0], (6, 1))
        peau = F._sous_peau((Pi, N, np.array([[0, 1, 2], [3, 4, 5]])), (P, T))
        self.assertEqual(peau[2].tolist(), [[0, 1, 2]])

    def test_bras1_en_coque_du_lrmate(self):
        # Bras 1 (bras1_lrmate) : coque fermée de 3,2 mm, percée de quatre passages (passe-câble du faisceau sur l'axe 2 au flanc +y du moyeu, passe-câble sur l'axe 3 à la face intérieure de la joue +y,
        # bossage du carter J3 à la face intérieure de la joue −y, bride du moteur de l'axe 2 sur la face −y du moyeu) ; la courroie de l'axe 3 est toute dans la joue −y ; le segment 2 n'a plus de peau jaune.
        js, b = self.glb['robots/r6.glb']
        g = modele(js, b, 'r6')
        self.assertIn('bras1', g)
        self.assertNotIn('jaune_fanuc', {m for m, _ in g['seg2']})
        ext = np.concatenate([P for m, P in g['bras1'] if m == 'jaune_fanuc'])
        dedans = np.concatenate([P for m, P in g['bras1'] if m.startswith('fonte_brute')])
        self.assertTrue((dedans.min(0) >= ext.min(0) - 0.5).all() and (dedans.max(0) <= ext.max(0) + 0.5).all())
        dans = lambda m: len(ext[m])
        self.assertTrue(any(abs(v - 189.2) < 0.3 for v in verticale(js, b, 'r6', 'bras1', 'jaune_fanuc', 0.0, -53.5)))                                       # l'ancienne lumière de la courroie est refermée
        r2 = np.hypot(ext[:, 0], ext[:, 2])
        self.assertEqual(dans((ext[:, 1] > 76.0) & (ext[:, 1] < 77.5) & (r2 < 12.9)), 0)                                               # flanc +y du moyeu : passe-câble
        r3 = np.hypot(ext[:, 0], ext[:, 2] - 300.0)
        self.assertEqual(dans((ext[:, 1] > 67.5) & (ext[:, 1] < 69.0) & (r3 < 12.9)), 0)                                               # joue +y : passe-câble de l'axe 3
        ray = lambda axe, u, v: traversee(js, b, 'r6', 'bras1', 'jaune_fanuc', axe, u, v)
        y = ray(1, 300.0, 0.0)
        self.assertFalse(any(abs(v - 68.0) < 0.05 for v in y))
        self.assertFalse(any(abs(v + 64.0) < 0.05 for v in ray(1, 300.0, 41.0)))                                                       # joue −y : bossage du carter J3 (r 42,5)…
        self.assertTrue(any(abs(v + 64.0) < 0.05 for v in ray(1, 300.0, 44.0)) and any(abs(v + 113.5) < 0.05 for v in y))              # …dans une paroi qui reste ; dehors, la joue est fermée
        self.assertTrue(any(abs(v - 68.0) < 0.05 for v in ray(1, 300.0, 20.0)))
        self.assertTrue(any(abs(v - 76.9) < 0.1 for v in ray(1, 85.0, -30.0)))                                                       # l'ancienne lumière du flanc +y est refermée
        r2 = np.hypot(ext[:, 0], ext[:, 2])
        self.assertEqual(dans((ext[:, 1] < -84.0) & (ext[:, 1] > -87.5) & (r2 < 49.4)), 0)                                              # moteur de l'axe 2 et ses câbles : rond sur l'axe 2
        self.assertGreater(dans((ext[:, 1] < -86.0) & (r2 > 50.0) & (r2 < 56.0)), 0)                                                     # …mais la face −y du moyeu reste là, en couronne


if __name__ == '__main__':
    unittest.main()
