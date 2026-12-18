"""Tests de auditer_modeles.py sur des GLB fabriqués à la volée (aucun fichier de la bibliothèque n'est nécessaire).
Usage : outils/.venv/Scripts/python.exe outils/modeles/test_auditer_modeles.py"""
import json, os, struct, sys, tempfile, unittest
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import auditer_modeles as A
from glbio import Ecrivain

# cube unité : 8 sommets partagés, 12 triangles tournés vers l'extérieur
CUBE_P = np.array([[x, y, z] for x in (0, 1) for y in (0, 1) for z in (0, 1)], np.float32)
CUBE_F = np.array([[0, 1, 3], [0, 3, 2], [4, 6, 7], [4, 7, 5], [0, 4, 5], [0, 5, 1],
                   [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3]], np.uint16)


def ecrire_glb(chemin, maillages, materiaux=None, noeuds=None, racines=None, extra=None):
    """maillages : [(positions, indices ou None, normales ou None, matériau ou None, mode)]"""
    j = {'asset': {'version': '2.0'}, 'meshes': [], 'materials': materiaux or []}
    E = Ecrivain(j)
    for P, F, N, mat, mode in maillages:
        prim = {'attributes': {'POSITION': E.ajouter(P, minmax=True)}, 'mode': mode}
        if F is not None:
            prim['indices'] = E.ajouter(F.reshape(-1))
        if N is not None:
            prim['attributes']['NORMAL'] = E.ajouter(N)
        if mat is not None:
            prim['material'] = mat
        j['meshes'].append({'primitives': [prim]})
    j['nodes'] = noeuds or [{'mesh': i} for i in range(len(maillages))]
    j['scenes'] = [{'nodes': racines if racines is not None else list(range(len(j['nodes'])))}]
    j.update(extra or {})
    E.ecrire(chemin)
    return chemin


class Geometrie(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.TemporaryDirectory()
        self.f = os.path.join(self.d.name, 'm.glb')

    def tearDown(self):
        self.d.cleanup()

    def test_CompteTrianglesSommetsEtSurface_QuandCube(self):
        r = A.analyser(ecrire_glb(self.f, [(CUBE_P, CUBE_F, None, None, 4)]))
        self.assertEqual((r['triangles'], r['sommets'], r['noeuds']), (12, 8, 1))
        self.assertAlmostEqual(r['surface'], 6.0, places=5)
        self.assertEqual(r['dims'], [1.0, 1.0, 1.0])

    def test_AretesVives_QuandCubeSansChanfrein(self):
        r = A.analyser(ecrire_glb(self.f, [(CUBE_P, CUBE_F, None, None, 4)]))
        # 18 arêtes : 12 à 90° (vives), 6 diagonales à 0°
        self.assertAlmostEqual(r['aretes_vives_pct'], 100 * 12 / 18, places=1)
        self.assertEqual(r['normales'], 'aucune')

    def test_AppliqueEchelleEtInstances_QuandNoeudsRepetes(self):
        noeuds = [{'mesh': 0, 'scale': [2, 2, 2]}, {'mesh': 0, 'translation': [10, 0, 0]}]
        r = A.analyser(ecrire_glb(self.f, [(CUBE_P, CUBE_F, None, None, 4)], noeuds=noeuds))
        self.assertEqual(r['triangles'], 24)
        self.assertAlmostEqual(r['surface'], 30.0, places=4)
        self.assertEqual(r['dims'], [11.0, 2.0, 2.0])

    def test_CourbeNonLissee_QuandNormalesDedoublees(self):
        a = np.radians(15)
        P = np.array([[0, 0, 0], [0, 1, 0], [-1, 0, 0], [np.cos(a), 0, np.sin(a)]], np.float32)
        F = np.array([[0, 1, 2], [0, 3, 1]], np.uint16)
        lisse = A.analyser(ecrire_glb(self.f, [(P, F, np.tile([0, 0, 1], (4, 1)).astype(np.float32), None, 4)]))
        self.assertEqual(lisse['courbes_non_lissees_pct'], 0.0)
        plat_P = P[F.reshape(-1)]
        n = np.cross(plat_P[1::3] - plat_P[0::3], plat_P[2::3] - plat_P[0::3])
        n = np.repeat(n / np.linalg.norm(n, axis=1, keepdims=True), 3, axis=0).astype(np.float32)
        plat = A.analyser(ecrire_glb(self.f, [(plat_P, None, n, None, 4)]))
        self.assertEqual(plat['courbes_non_lissees_pct'], 100.0)

    def test_IgnoreLesLignes_QuandMode1(self):
        r = A.analyser(ecrire_glb(self.f, [(CUBE_P, CUBE_F, None, None, 1)]))
        self.assertEqual((r['triangles'], r['primitives_non_triangles'], r['dims']), (0, 1, [0.0, 0.0, 0.0]))

    def test_CompteEtOrienteLaBande_QuandMode5(self):
        P = np.array([[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 2, 0]], np.float32)
        r = A.analyser(ecrire_glb(self.f, [(P, None, None, None, 5)]))
        # 3 triangles coplanaires : si l'ordre des triangles impairs n'était pas inversé, leurs normales s'opposeraient
        self.assertEqual((r['triangles'], r['primitives_non_triangles'], r['aretes_vives_pct']), (3, 0, 0.0))
        self.assertAlmostEqual(r['surface'], 1.5, places=5)

    def test_CompteLaBandeIndexee_QuandMode5AvecIndices(self):
        r = A.analyser(ecrire_glb(self.f, [(CUBE_P, np.array([0, 1, 2, 3, 6, 7], np.uint16), None, None, 5)]))
        self.assertEqual(r['triangles'], 4)

    def test_CompteEtOrienteLEventail_QuandMode6(self):
        P = np.array([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [-1, 1, 0]], np.float32)
        r = A.analyser(ecrire_glb(self.f, [(P, None, None, None, 6)]))
        self.assertEqual((r['triangles'], r['aretes_vives_pct']), (3, 0.0))
        self.assertAlmostEqual(r['surface'], 1.5, places=5)

    def test_AucunTriangle_QuandBandeOuEventailDeDeuxSommets(self):
        for mode in (5, 6):
            with self.subTest(mode=mode):
                r = A.analyser(ecrire_glb(self.f, [(CUBE_P[:2], None, None, None, mode)]))
                self.assertEqual(r['triangles'], 0)

    def test_LeveUneErreur_QuandCycleIndirectDeNoeuds(self):
        noeuds = [{'children': [1]}, {'mesh': 0, 'children': [0]}]
        with self.assertRaisesRegex(ValueError, 'cyclique'):
            A.analyser(ecrire_glb(self.f, [(CUBE_P, CUBE_F, None, None, 4)], noeuds=noeuds, racines=[0]))

    def test_CompteDeuxFois_QuandEnfantPartageSansCycle(self):
        # deux parents pour un même nœud : hors norme glTF mais pas un cycle, mesuré comme deux instances
        noeuds = [{'children': [2]}, {'children': [2]}, {'mesh': 0}]
        r = A.analyser(ecrire_glb(self.f, [(CUBE_P, CUBE_F, None, None, 4)], noeuds=noeuds, racines=[0, 1]))
        self.assertEqual(r['triangles'], 24)

    def test_DetailleParRacine_QuandPlusieursModeles(self):
        noeuds = [{'name': 'r6', 'children': [1]}, {'mesh': 0}, {'name': 'hd', 'mesh': 0}]
        r = A.analyser(ecrire_glb(self.f, [(CUBE_P, CUBE_F, None, None, 4)], noeuds=noeuds, racines=[0, 2]), par_racine=True)
        self.assertEqual({k: v['triangles'] for k, v in r['racines'].items()}, {'r6': 12, 'hd': 12})


class Conformite(unittest.TestCase):
    """Non-régression : ycb_025-mug.glb (NaN dans son JSON) passait pour sain alors que les navigateurs le refusent."""

    def setUp(self):
        self.d = tempfile.TemporaryDirectory()
        self.f = os.path.join(self.d.name, 'm.glb')

    def tearDown(self):
        self.d.cleanup()

    def test_SignaleUnJsonNonConforme_QuandIlContientNaN(self):
        r = A.analyser(ecrire_glb(self.f, [(CUBE_P, CUBE_F, None, None, 4)], extra={'extras': {'max': [float('nan')]}}))
        self.assertIn('NaN', r['alerte'])
        self.assertEqual(r['triangles'], 12)                           # les mesures restent disponibles

    def test_AucuneAlerte_QuandJsonConforme(self):
        # le mot « NaN » dans un nom n'est pas une valeur : pas d'alerte
        r = A.analyser(ecrire_glb(self.f, [(CUBE_P, CUBE_F, None, None, 4)], noeuds=[{'mesh': 0, 'name': 'NaN'}]))
        self.assertNotIn('alerte', r)


class Matieres(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.TemporaryDirectory()
        self.f = os.path.join(self.d.name, 'm.glb')

    def tearDown(self):
        self.d.cleanup()

    def test_ReleveTexturesEtFacteurs(self):
        mats = [{'pbrMetallicRoughness': {'metallicFactor': 0.2, 'roughnessFactor': 0.4, 'baseColorTexture': {'index': 0}},
                 'normalTexture': {'index': 0}, 'extensions': {'KHR_materials_clearcoat': {}}}, {}]
        r = A.analyser(ecrire_glb(self.f, [(CUBE_P, CUBE_F, None, 0, 4)], materiaux=mats))
        self.assertEqual(r['materiaux'], 2)
        self.assertEqual(r['textures'], {'couleur': 1, 'normale': 1, 'rugosite_metal': 0, 'occlusion': 0, 'emission': 0})
        self.assertEqual(r['pbr'][0], {'metal': 0.2, 'rugosite': 0.4, 'couleur': [1, 1, 1, 1]})
        self.assertEqual(r['pbr'][1]['metal'], 1)                    # valeurs par défaut de la norme glTF
        self.assertEqual(r['vernis'], 1)

    def test_TailleImage_PngEtJpegEtInconnu(self):
        png = b'\x89PNG\r\n\x1a\n' + struct.pack('>I', 13) + b'IHDR' + struct.pack('>II', 2048, 1024)
        jpg = b'\xff\xd8\xff\xe0' + struct.pack('>H', 4) + b'\0\0' + b'\xff\xc0' + struct.pack('>HBHH', 17, 8, 512, 256)
        self.assertEqual(A.taille_image(png), (2048, 1024))
        self.assertEqual(A.taille_image(jpg), (256, 512))
        self.assertIsNone(A.taille_image(b'abc'))
        self.assertIsNone(A.taille_image(b''))


class Echelle(unittest.TestCase):
    def test_DevineLUniteDapresLaPlusGrandeDimension(self):
        self.assertEqual(A.echelle_probable(0.9), ('m', 1.0))
        self.assertEqual(A.echelle_probable(150.0), ('cm ?', 0.01))
        self.assertEqual(A.echelle_probable(3000.0), ('mm ?', 0.001))
        self.assertEqual(A.echelle_probable(0.0), ('vide', 1.0))


class Licences(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.TemporaryDirectory()
        self.r = self.d.name

    def tearDown(self):
        self.d.cleanup()

    def poser(self, rel, texte):
        p = os.path.join(self.r, rel)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, 'w', encoding='utf-8') as h:
            h.write(texte)

    def test_CataloguePuisDossierPuisCredits(self):
        self.poser('glb/catalogue.json', json.dumps([{'fichier': 'a/x.glb', 'licence': 'CC0-1.0'}]))
        self.poser('glb/b/_licences/y.licenses.json', json.dumps({'s/1': {'spdx': 'MIT'}, 's/2': {'spdx': 'MIT'}}))
        self.poser('glb/sketchfab/t/CREDITS.md', '- **z.glb** : « Z » par Jean Dupont (https://x), licence CC BY 4.0, copie.\n')
        L = A.Licences(self.r)
        self.assertEqual(L.de('glb/a/x.glb'), 'CC0-1.0')
        self.assertEqual(L.de('glb/b/y.glb'), 'MIT')
        self.assertEqual(L.de('glb/sketchfab/t/z.glb'), 'CC BY 4.0 (Jean Dupont)')
        self.assertEqual(L.de('glb_realiste/a/x.glb'), 'CC0-1.0')     # hérite du modèle d'origine
        self.assertEqual(L.de('glb/c/inconnu.glb'), '?')


class Parcours(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.TemporaryDirectory()
        self.r = self.d.name
        os.makedirs(os.path.join(self.r, 'glb', 'pieces'))
        ecrire_glb(os.path.join(self.r, 'glb', 'pieces', 'bon.glb'), [(CUBE_P, CUBE_F, None, None, 4)])
        with open(os.path.join(self.r, 'glb', 'pieces', 'casse.glb'), 'wb') as h:
            h.write(b'pas un glb')
        self.js = os.path.join(self.r, 'glb', 'audit.json')

    def tearDown(self):
        self.d.cleanup()

    def test_ListeLeFichierIllisibleSansSArreter(self):
        res, n = A.auditer(self.r, self.js)
        self.assertEqual(n, 2)
        self.assertIn('erreur', res['glb/pieces/casse.glb'])
        self.assertEqual(res['glb/pieces/bon.glb']['triangles'], 12)
        with open(self.js, encoding='utf-8') as h:
            self.assertEqual(json.load(h)['fichiers'].keys(), res.keys())

    def test_ReprendSansRecalculer_MaisRefaitSiLeFichierChange(self):
        A.auditer(self.r, self.js)
        self.assertEqual(A.auditer(self.r, self.js)[1], 1)            # seul le fichier en erreur est réessayé
        ecrire_glb(os.path.join(self.r, 'glb', 'pieces', 'bon.glb'), [(CUBE_P, CUBE_F, None, None, 4)] * 2)
        res, n = A.auditer(self.r, self.js)
        self.assertEqual((n, res['glb/pieces/bon.glb']['triangles']), (2, 24))

    def test_RepartDeZero_QuandJsonCorrompu(self):
        with open(self.js, 'w', encoding='utf-8') as h:
            h.write('{coupé')
        self.assertEqual(A.auditer(self.r, self.js)[1], 2)

    def test_RemplaceSeulementLAnnexe_EtEcritEnLF(self):
        res, _ = A.auditer(self.r, self.js)
        doc = os.path.join(self.r, 'doc.md')
        with open(doc, 'w', encoding='utf-8', newline='\n') as h:
            h.write(f'avant\n{A.DEBUT}\nvieux\n{A.FIN}\naprès\n')
        A.ecrire_annexe(res, doc)
        with open(doc, 'rb') as h:
            brut = h.read()
        t = brut.decode('utf-8')
        self.assertNotIn(b'\r', brut)
        self.assertTrue(t.startswith('avant\n') and t.endswith('après\n'))
        self.assertNotIn('vieux', t)
        self.assertIn('bon.glb', t)
        self.assertIn('casse.glb', t)


if __name__ == '__main__':
    unittest.main()
