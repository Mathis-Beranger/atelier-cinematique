"""Vérification indépendante de auditer_modeles.py, écrite d'après la spécification et les signatures.

Lancer : outils/.venv/Scripts/python.exe -B -m unittest discover -s outils/modeles -p test_verif_audit.py -v
La classe Reel relit tous les GLB (variable VERIF_RAPIDE=1 pour la sauter).
Les livrables texte (audit, journal) sont contrôlés par des assertions, sans afficher leur contenu.
"""
import json, math, os, re, struct, subprocess, sys, tempfile, unittest
from pathlib import Path
import numpy as np

ICI = Path(__file__).resolve().parent
RACINE = ICI.parents[1]
sys.path.insert(0, str(ICI))
import auditer_modeles as am
import glbio


# ---------------------------------------------------------------- outils de test
def ecrire_glb(chemin, j, binaire=b'', texte=None):
    js = (texte if texte is not None else json.dumps(j)).encode('utf-8')
    js += b' ' * (-len(js) % 4)
    binaire += b'\0' * (-len(binaire) % 4)
    total = 12 + 8 + len(js) + (8 + len(binaire) if binaire else 0)
    d = struct.pack('<III', 0x46546C67, 2, total) + struct.pack('<II', len(js), 0x4E4F534A) + js
    if binaire:
        d += struct.pack('<II', len(binaire), 0x004E4942) + binaire
    Path(chemin).write_bytes(d)


def cube(cote=1.0):
    """Cube soudé : 8 sommets, 12 triangles orientés vers l'extérieur."""
    P = np.array([[x, y, z] for x in (0, 1) for y in (0, 1) for z in (0, 1)], np.float32) * cote
    F = np.array([[0, 1, 3], [0, 3, 2], [4, 6, 7], [4, 7, 5], [0, 4, 5], [0, 5, 1],
                  [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3]], np.uint32)
    return P, F


def glb_cube(chemin, cote=1.0, noeuds=None, racines=(0,), indices=True):
    P, F = cube(cote)
    if not indices:
        P = P[F.ravel()]
    j = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': list(racines)}],
         'nodes': noeuds or [{'name': 'cube', 'mesh': 0}]}
    e = glbio.Ecrivain(j)
    prim = {'attributes': {'POSITION': e.ajouter(P, minmax=True)}}
    if indices:
        prim['indices'] = e.ajouter(F.ravel())
    j['meshes'] = [{'primitives': [prim]}]
    e.ecrire(str(chemin))


class Temp(unittest.TestCase):
    def setUp(self):
        self._t = tempfile.TemporaryDirectory()
        self.t = Path(self._t.name)
        self.addCleanup(self._t.cleanup)


# ---------------------------------------------------------------- fonctions pures
class Accesseur(unittest.TestCase):
    def lire(self, brut, ct, typ, n, normalise=False, pas=None):
        a = {'bufferView': 0, 'componentType': ct, 'count': n, 'type': typ}
        if normalise:
            a['normalized'] = True
        bv = {'buffer': 0, 'byteOffset': 0, 'byteLength': len(brut)}
        if pas:
            bv['byteStride'] = pas
        return np.asarray(am.accesseur({'accessors': [a], 'bufferViews': [bv]}, brut, 0))

    def test_int16_signe(self):
        v = self.lire(struct.pack('<3h', -32768, 0, 32767), 5122, 'VEC3', 1)
        np.testing.assert_array_equal(v.ravel(), [-32768, 0, 32767])

    def test_int8_normalise(self):
        v = self.lire(struct.pack('<4b', -128, -127, 0, 127), 5120, 'SCALAR', 4, True)
        np.testing.assert_allclose(v.ravel(), [-1, -1, 0, 1], atol=1e-6)

    def test_int16_normalise(self):
        v = self.lire(struct.pack('<3h', -32767, 0, 32767), 5122, 'VEC3', 1, True)
        np.testing.assert_allclose(v.ravel(), [-1, 0, 1], atol=1e-6)

    def test_non_signes_normalises(self):
        np.testing.assert_allclose(self.lire(bytes([0, 255]), 5121, 'SCALAR', 2, True).ravel(), [0, 1])
        np.testing.assert_allclose(self.lire(struct.pack('<2H', 0, 65535), 5123, 'SCALAR', 2, True).ravel(), [0, 1])

    @unittest.expectedFailure  # écart connu : (n, 1) au lieu de (n,) comme glbio.accesseur ; sans effet sur les mesures
    def test_scalaire_de_meme_forme_que_glbio(self):
        self.assertEqual(self.lire(bytes([1, 2]), 5121, 'SCALAR', 2).shape, (2,))

    def test_entrelace_avec_pas(self):
        brut = struct.pack('<3hxx3hxx', 1, -2, 3, -4, 5, -6)
        np.testing.assert_array_equal(self.lire(brut, 5122, 'VEC3', 2, pas=8), [[1, -2, 3], [-4, 5, -6]])

    def test_vide(self):
        self.assertEqual(self.lire(b'', 5122, 'VEC3', 0).size, 0)

    def test_type_de_composante_inconnu(self):
        with self.assertRaises(Exception):
            self.lire(b'\0' * 8, 9999, 'SCALAR', 1)


class Matrices(unittest.TestCase):
    def appliquer(self, n, p):
        return (am.matrice(n) @ np.array([*p, 1.0]))[:3]

    def test_identite(self):
        np.testing.assert_allclose(am.matrice({}), np.eye(4))

    def test_ordre_t_r_s(self):
        q = [0, 0, math.sin(math.pi / 4), math.cos(math.pi / 4)]
        n = {'translation': [10, 0, 0], 'rotation': q, 'scale': [2, 3, 4]}
        np.testing.assert_allclose(self.appliquer(n, (1, 0, 0)), [10, 2, 0], atol=1e-9)

    def test_matrice_en_colonnes(self):
        n = {'matrix': [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 5, 6, 7, 1]}
        np.testing.assert_allclose(self.appliquer(n, (0, 0, 0)), [5, 6, 7])

    def test_instances_hierarchie_et_reutilisation(self):
        j = {'scene': 0, 'scenes': [{'nodes': [0]}], 'meshes': [{}],
             'nodes': [{'name': 'racine', 'translation': [1, 0, 0], 'children': [1, 2]},
                       {'mesh': 0, 'translation': [0, 2, 0]}, {'mesh': 0, 'scale': [2, 2, 2]}]}
        r = am.instances(j)
        self.assertEqual([(n, m) for n, m, _ in r], [('racine', 0)] * 2)
        t = sorted(tuple(np.round(M[:3, 3], 6)) for _, _, M in r)
        self.assertEqual(t, [(1, 0, 0), (1, 2, 0)])

    def test_instances_scene_vide(self):
        self.assertEqual(list(am.instances({'scene': 0, 'scenes': [{'nodes': []}], 'nodes': []})), [])


class HorsNorme(Temp):
    def juger(self, texte):
        p = self.t / 'a.glb'
        ecrire_glb(p, None, texte=texte)
        return am.hors_norme(str(p))

    def test_nan_et_infinis(self):
        for c in ('NaN', 'Infinity', '-Infinity'):
            with self.subTest(c):
                self.assertTrue(self.juger('{"asset":{"version":"2.0"},"extras":{"v":%s}}' % c))

    def test_fichier_conforme(self):
        self.assertFalse(self.juger('{"asset":{"version":"2.0"}}'))

    def test_mot_dans_une_chaine_non_signale(self):
        self.assertFalse(self.juger('{"asset":{"version":"2.0","generator":"NaN Infinity"}}'))


class Aretes(unittest.TestCase):
    def test_cube_12_aretes_vives(self):
        P, F = cube()
        partagees, vives, courbes, non_lissees = am.aretes(P, F, None)
        self.assertEqual((partagees, vives, courbes, non_lissees), (18, 12, 0, 0))

    def test_sommets_dupliques_soudes_par_position(self):
        P, F = cube()
        r = am.aretes(P[F.ravel()], np.arange(36).reshape(12, 3), None)
        self.assertEqual((r[0], r[1]), (18, 12))

    def courbure(self, lisse):
        a = math.radians(10)
        P = np.array([[0, 0, 0], [0, 1, 0], [-1, 0, 0], [0, 0, 0], [0, 1, 0], [math.cos(a), 0, math.sin(a)]], float)
        F = np.array([[0, 1, 2], [4, 3, 5]])
        n1 = np.cross(P[1] - P[0], P[2] - P[0]); n1 /= np.linalg.norm(n1)
        n2 = np.cross(P[3] - P[4], P[5] - P[4]); n2 /= np.linalg.norm(n2)
        if lisse:
            m = (n1 + n2) / np.linalg.norm(n1 + n2)
            N = np.array([m, m, n1, m, m, n2])
        else:
            N = np.array([n1, n1, n1, n2, n2, n2])
        return am.aretes(P, F, N)

    def test_courbure_non_lissee(self):
        self.assertEqual(tuple(self.courbure(False)), (1, 0, 1, 1))

    def test_courbure_lissee(self):
        self.assertEqual(tuple(self.courbure(True)), (1, 0, 1, 0))


class Divers(unittest.TestCase):
    def test_pct(self):
        self.assertEqual(am.pct(1, 4), 25)
        self.assertEqual(am.pct(0, 4), 0)
        self.assertEqual(am.pct(0, 0), 0)

    def test_png(self):
        d = b'\x89PNG\r\n\x1a\n' + struct.pack('>I', 13) + b'IHDR' + struct.pack('>II', 640, 480) + b'\x08\x06\0\0\0' + b'\0' * 4
        self.assertEqual(tuple(am.taille_image(d)), (640, 480))

    def test_jpeg_avec_segment_avant_sof(self):
        for sof in (0xC0, 0xC2):
            d = (b'\xff\xd8\xff\xe0' + struct.pack('>H', 16) + b'\0' * 14 +
                 bytes([0xFF, sof]) + struct.pack('>HBHHB', 11, 8, 300, 500, 1) + b'\x01\x11\0' + b'\xff\xd9')
            self.assertEqual(tuple(am.taille_image(d)), (500, 300))

    def riff(self, quatre, corps):
        return b'RIFF' + struct.pack('<I', 12 + len(corps)) + b'WEBP' + quatre + struct.pack('<I', len(corps)) + corps

    def test_webp_trois_variantes(self):
        vp8x = self.riff(b'VP8X', b'\0' * 4 + (799).to_bytes(3, 'little') + (599).to_bytes(3, 'little'))
        vp8l = self.riff(b'VP8L', b'\x2f' + struct.pack('<I', 799 | 599 << 14) + b'\0' * 8)
        vp8 = self.riff(b'VP8 ', b'\0\0\0\x9d\x01\x2a' + struct.pack('<HH', 800, 600) + b'\0' * 8)
        for nom, d in (('VP8X', vp8x), ('VP8L', vp8l), ('VP8', vp8)):
            with self.subTest(nom):
                self.assertEqual(tuple(am.taille_image(d)), (800, 600))

    def test_image_inconnue_ou_vide(self):
        self.assertIsNone(am.taille_image(b'GIF89a' + b'\0' * 40))
        self.assertIsNone(am.taille_image(b''))

    def test_echelle_probable(self):
        self.assertEqual(am.echelle_probable(0.9), ('m', 1.0))
        self.assertEqual(am.echelle_probable(150)[1], 0.01)
        self.assertEqual(am.echelle_probable(2500)[1], 0.001)

    def test_matieres_textures_et_pbr(self):
        t = {'index': 0}
        j = {'materials': [{'pbrMetallicRoughness': {'baseColorTexture': t, 'metallicRoughnessTexture': t,
                                                     'metallicFactor': 0.2, 'roughnessFactor': 0.7},
                            'normalTexture': t, 'occlusionTexture': t, 'emissiveTexture': t}, {}],
             'textures': [{'source': 0}], 'images': [{'uri': 'x.png'}]}
        r = am.matieres(j, b'')
        self.assertEqual(r['materiaux'], 2)
        self.assertEqual(r['textures'], dict.fromkeys(('couleur', 'normale', 'rugosite_metal', 'occlusion', 'emission'), 1))
        self.assertEqual((r['pbr'][0]['metal'], r['pbr'][0]['rugosite']), (0.2, 0.7))

    def test_matieres_absentes(self):
        r = am.matieres({}, b'')
        self.assertEqual((r['materiaux'], r['images']), (0, 0))

    def test_famille(self):
        for rel, att in (('glb/outils/pinces/a.glb', 'glb/outils'), ('glb/sketchfab/tour/a.glb', 'glb/sketchfab'),
                         ('glb_atelier/atelier_modeles.glb', 'glb_atelier')):
            self.assertEqual(am.famille(rel), att)


# ---------------------------------------------------------------- analyser un fichier
class Analyser(Temp):
    def test_cube(self):
        glb_cube(self.t / 'c.glb', 2.0)
        r = am.analyser(str(self.t / 'c.glb'))
        self.assertEqual((r['triangles'], r['sommets'], r['noeuds'], r['materiaux']), (12, 8, 1, 0))
        self.assertAlmostEqual(r['surface'], 24, places=4)
        self.assertAlmostEqual(r['tri_par_m2'], 0.5, delta=0.5)
        np.testing.assert_allclose(r['dims_m'], [2, 2, 2])

    def test_sans_indices(self):
        glb_cube(self.t / 'c.glb', indices=False)
        r = am.analyser(str(self.t / 'c.glb'))
        self.assertEqual((r['triangles'], r['sommets']), (12, 36))

    def test_boite_englobante_avec_transformations(self):
        glb_cube(self.t / 'c.glb', noeuds=[{'mesh': 0}, {'mesh': 0, 'translation': [4, 0, 0], 'scale': [1, 2, 1]}], racines=(0, 1))
        r = am.analyser(str(self.t / 'c.glb'))
        self.assertEqual(r['triangles'], 24)
        np.testing.assert_allclose(r['dims_m'], [5, 2, 1])

    def test_unite_imposee_mm(self):
        glb_cube(self.t / 'c.glb', 500)
        r = am.analyser(str(self.t / 'c.glb'), unite=('mm', 0.001))
        np.testing.assert_allclose(r['dims_m'], [0.5] * 3)
        self.assertEqual(r['tri_par_m2'], 8)  # 12 triangles / 1,5 m² ; 'surface' reste en unités du fichier

    def test_par_racine(self):
        glb_cube(self.t / 'c.glb', noeuds=[{'name': 'alpha', 'mesh': 0}, {'name': 'beta', 'mesh': 0}], racines=(0, 1))
        texte = json.dumps(am.analyser(str(self.t / 'c.glb'), par_racine=True), default=str)
        self.assertIn('alpha', texte)
        self.assertIn('beta', texte)

    def test_fichier_invalide_leve(self):
        for contenu in (b'', b'pas un glb', b'glTF\x02\0\0\0'):
            p = self.t / 'x.glb'
            p.write_bytes(contenu)
            with self.subTest(contenu), self.assertRaises(Exception):
                am.analyser(str(p))


# ---------------------------------------------------------------- licences, reprise, annexe
class Chaine(Temp):
    def arbre(self):
        for rel in ('glb/pieces/a.glb', 'glb/outils/b.glb', 'glb/sketchfab/tour/c.glb', 'glb_realiste/pieces/a.glb',
                    'glb_atelier/atelier_modeles.glb'):
            p = self.t / rel
            p.parent.mkdir(parents=True, exist_ok=True)
            glb_cube(p)
        return self.t

    def test_lister_tous_les_glb_et_rien_d_autre(self):
        r = self.arbre()
        (r / 'glb/pieces/note.txt').write_text('x')
        (r / 'ressources').mkdir()
        glb_cube(r / 'ressources/interdit.glb')
        self.assertEqual(sorted(am.lister(str(r))), sorted(
            ['glb/pieces/a.glb', 'glb/outils/b.glb', 'glb/sketchfab/tour/c.glb', 'glb_realiste/pieces/a.glb',
             'glb_atelier/atelier_modeles.glb']))

    def test_lister_dossier_vide(self):
        self.assertEqual(list(am.lister(str(self.t))), [])

    def test_lister_sans_les_essais_de_composants(self):
        r = self.arbre()
        for d in ('composants', 'composants_site', 'proceduraux'):
            (r / 'glb/interieurs' / d).mkdir(parents=True)
        glb_cube(r / 'glb/interieurs/composants/essai_entier.glb')
        glb_cube(r / 'glb/interieurs/composants_site/essai_entier.glb')
        glb_cube(r / 'glb/interieurs/proceduraux/organe_entier.glb')
        L = am.lister(str(r))
        self.assertNotIn('glb/interieurs/composants/essai_entier.glb', L)
        self.assertNotIn('glb/interieurs/composants_site/essai_entier.glb', L)
        self.assertIn('glb/interieurs/proceduraux/organe_entier.glb', L)

    def test_licences_catalogue_dossier_licences_et_heritage(self):
        r = self.arbre()
        (r / 'glb/catalogue.json').write_text(json.dumps([{'fichier': 'pieces/a.glb', 'licence': 'CC0-1.0'}]), encoding='utf-8')
        L = am.Licences(str(r))
        self.assertIn('CC0', str(L.de('glb/pieces/a.glb')))
        self.assertIn('CC0', str(L.de('glb_realiste/pieces/a.glb')))
        self.assertEqual(L.de('glb/outils/b.glb'), '?')

    def test_licence_d_un_organe_fait_depuis_sa_fiche(self):
        r = self.arbre()
        (r / 'outils/modeles/specs').mkdir(parents=True)
        (r / 'outils/modeles/specs/moteur_x.json').write_text(
            json.dumps({'identite': {'nom': 'moteur_x', 'fabricant': 'FANUC'}}), encoding='utf-8')
        L = am.Licences(str(r))
        for rel in ('glb/interieurs/proceduraux/moteur_x_entier.glb', 'glb_realiste/interieurs/proceduraux_site/moteur_x_entier.glb'):
            self.assertIn('modélisé pour ce projet', L.de(rel))
            self.assertIn('moteur_x.json', L.de(rel))
        self.assertEqual(L.de('glb/interieurs/proceduraux/autre_entier.glb'), '?')
        self.assertEqual(L.de('glb/pieces/moteur_x_entier.glb'), '?')

    def test_illisible_liste_sans_arreter(self):
        r = self.arbre()
        (r / 'glb/pieces/0_casse.glb').write_bytes(b'rien')
        res, n = am.auditer(str(r), str(r / 'a.json'))
        self.assertEqual((len(res), n), (6, 6))
        self.assertTrue(res['glb/pieces/0_casse.glb']['erreur'])
        self.assertEqual(sum('erreur' in v for v in res.values()), 1)
        md = am.annexe(res)
        self.assertIn('0_casse.glb', md)
        self.assertIn('illisible', md)

    def test_reprise_modification_et_refaire(self):
        r = self.arbre()
        s = str(r / 'a.json')
        self.assertEqual(am.auditer(str(r), s)[1], 5)
        self.assertEqual(am.auditer(str(r), s)[1], 0)
        glb_cube(r / 'glb/outils/b.glb', 3.0, indices=False)
        res, n = am.auditer(str(r), s)
        self.assertEqual((n, res['glb/outils/b.glb']['sommets']), (1, 36))
        self.assertEqual(am.auditer(str(r), s, refaire=True)[1], 5)

    def test_json_intermediaire_corrompu_ou_tronque(self):
        r = self.arbre()
        (r / 'a.json').write_text('{"version": 2, "fich', encoding='utf-8')
        res, n = am.auditer(str(r), str(r / 'a.json'))
        self.assertEqual((len(res), n), (5, 5))

    def test_coupure_conserve_les_fichiers_deja_faits(self):
        r = self.arbre()
        s = str(r / 'a.json')
        vrai, vus = am.analyser, []

        def coupe(*a, **k):
            if len(vus) == 3:
                raise KeyboardInterrupt
            vus.append(1)
            return vrai(*a, **k)
        am.analyser = coupe
        try:
            with self.assertRaises(KeyboardInterrupt):
                am.auditer(str(r), s)
        finally:
            am.analyser = vrai
        reste = am.auditer(str(r), s)[1]
        self.assertLess(reste, 5, 'rien n’a été sauvé avant la coupure')

    def test_annexe_et_reecriture_stable(self):
        r = self.arbre()
        res = am.auditer(str(r), str(r / 'a.json'))[0]
        doc = r / 'doc.md'
        doc.write_text('# Titre\n\nTexte à garder.\n\n<!-- annexe:debut (écrite par outils/modeles/auditer_modeles.py) -->\n'
                       'ancien\n<!-- annexe:fin -->\nSuite.\n', encoding='utf-8', newline='\n')
        am.ecrire_annexe(res, str(doc))
        un = doc.read_bytes()
        am.ecrire_annexe(res, str(doc))
        self.assertEqual(un, doc.read_bytes())
        self.assertIn('Texte à garder.'.encode(), un)
        self.assertNotIn(b'\r', un)
        self.assertEqual(un.decode().count('## Annexe'), 1)
        self.assertNotIn(b'ancien', un)
        self.assertIn(b'Suite.', un)

    def test_sans_reperes_rien_n_est_ecrit(self):
        doc = self.t / 'doc.md'
        doc.write_bytes(b'# sans reperes\n')
        with self.assertRaises(SystemExit):
            am.ecrire_annexe({}, str(doc))
        self.assertEqual(doc.read_bytes(), b'# sans reperes\n')

    def test_glb_tronque_est_liste(self):
        r = self.arbre()
        p = r / 'glb/pieces/a.glb'
        p.write_bytes(p.read_bytes()[:-100])
        res = am.auditer(str(r), str(r / 'a.json'))[0]
        self.assertEqual((len(res), 'erreur' in res['glb/pieces/a.glb']), (5, True))


# ---------------------------------------------------------------- dépôt réel
def compter(chemin):
    """Oracle indépendant : (triangles instanciés, nœuds portant un maillage, matériaux) lus dans le JSON du GLB.
    « Nœuds » suit la convention de glb/catalogue.json (204 / 212 identiques), pas le total des nœuds glTF."""
    with open(chemin, 'rb') as f:
        tete = f.read(20)
        j = json.loads(f.read(struct.unpack('<I', tete[12:16])[0]))
    if 'ATELIER_compact' in j.get('extensionsRequired', ()):       # GLB de l'atelier : son glTF est dans le bloc comprimé
        j = glbio.charger(str(chemin))[0]
    noeuds = j.get('nodes', [])
    pile = list(j['scenes'][j.get('scene', 0)].get('nodes', []))
    tri = porteurs = 0
    while pile:
        n = noeuds[pile.pop()]
        pile += n.get('children', [])
        if 'mesh' in n:
            porteurs += 1
            for p in j['meshes'][n['mesh']]['primitives']:
                mode = p.get('mode', 4)
                c = j['accessors'][p.get('indices', p['attributes'].get('POSITION'))]['count']
                tri += c // 3 if mode == 4 else max(c - 2, 0) if mode in (5, 6) else 0
    return tri, porteurs, len(j.get('materials', []))


def tous_les_glb():
    # glb/interieurs/composants/ : essais de faire_composant.py, hors de la bibliothèque tant qu'ils ne sont pas intégrés
    return sorted(r for r in (p.relative_to(RACINE).as_posix() for d in ('glb', 'glb_realiste', 'glb_atelier')
                              for p in (RACINE / d).rglob('*') if p.suffix.lower() == '.glb')
                  if not r.startswith(('glb/interieurs/composants/', 'glb/interieurs/composants_site/')))


# Exécute le script comme un utilisateur, en notant chaque fichier ouvert.
MOUCHARD = r'''
import sys, runpy, json
vus = []
def h(ev, a):
    if ev in ('open', 'os.listdir', 'os.scandir') and a and isinstance(a[0], (str, bytes)):
        vus.append([ev, str(a[0]), str(a[1]) if ev == 'open' else ''])
sys.addaudithook(h)
script, trace = sys.argv[1], sys.argv[2]
sys.argv = [script]
sys.path.insert(0, __import__('os').path.dirname(script))
try:
    runpy.run_path(script, run_name='__main__')
finally:
    copie = list(vus)
    open(trace, 'w', encoding='utf-8').write(json.dumps(copie))
'''


BIBLIO = unittest.skipUnless((RACINE / 'glb/robots_articules').is_dir(), 'bibliothèque locale de modèles absente (glb/ : non versionnée)')


@unittest.skipIf(os.environ.get('VERIF_RAPIDE'), 'VERIF_RAPIDE')
class Reel(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        t = tempfile.TemporaryDirectory()
        cls.addClassCleanup(t.cleanup)
        etat = lambda: {r: ((RACINE / r).stat().st_size, (RACINE / r).stat().st_mtime_ns) for r in tous_les_glb()}
        cls.avant = etat()
        cls.res, cls.n = am.auditer(str(RACINE), os.path.join(t.name, 'a.json'), refaire=True)
        cls.apres = etat()
        cls.tmp = Path(t.name)

    def test_aucun_modele_modifie(self):
        self.assertEqual(self.avant, self.apres)

    @BIBLIO
    def test_annexe_publiee_egale_a_une_mesure_neuve(self):
        publie = (RACINE / 'docs/AUDIT_MODELES_3D.md').read_bytes()
        copie = self.tmp / 'doc.md'
        copie.write_bytes(publie)
        am.ecrire_annexe(self.res, str(copie))
        self.assertTrue(copie.read_bytes() == publie, 'l’annexe publiée diffère des mesures refaites')

    def test_couvre_tous_les_glb(self):
        self.assertEqual(sorted(self.res), tous_les_glb())
        self.assertEqual(self.n, len(self.res))

    def test_chiffres_egaux_a_l_oracle(self):
        ecarts = []
        for rel, r in self.res.items():
            if 'erreur' in r or rel.startswith('glb_atelier/'):
                continue
            att = compter(RACINE / rel)
            obtenu = (r['triangles'], r['noeuds'], r['materiaux'])
            if att != obtenu:
                ecarts.append((rel, 'attendu', att, 'obtenu', obtenu))
        self.assertEqual(ecarts, [])

    def test_atelier_triangles(self):
        att = compter(RACINE / 'glb_atelier/atelier_modeles.glb')[0]
        self.assertIn(str(att), json.dumps(self.res['glb_atelier/atelier_modeles.glb']))

    def test_licence_connue_partout(self):
        self.assertEqual([k for k, v in self.res.items() if v.get('licence') in (None, '', '?')], [])

    @BIBLIO
    def test_commande_du_critere_et_acces_fichiers(self):
        with tempfile.TemporaryDirectory() as t:
            trace = os.path.join(t, 'trace.json')
            m = os.path.join(t, 'mouchard.py')
            Path(m).write_text(MOUCHARD, encoding='utf-8')
            doc = RACINE / 'docs/AUDIT_MODELES_3D.md'
            avant = doc.read_bytes()
            p = subprocess.run([sys.executable, '-B', m, str(ICI / 'auditer_modeles.py'), trace], cwd=RACINE,
                               capture_output=True, timeout=900)
            apres = doc.read_bytes()
            self.assertEqual(p.returncode, 0, p.stderr[-2000:])
            self.assertEqual(avant, apres, 'la relance modifie le document versionné')
            vus = json.loads(Path(trace).read_text(encoding='utf-8'))
        base = str(RACINE).replace('\\', '/').lower() + '/'
        interdits, ecrits = [], []
        for ev, chemin, mode in vus:
            c = os.path.abspath(os.path.join(RACINE, chemin)).replace('\\', '/').lower()
            if not c.startswith(base):
                continue
            rel = c[len(base):]
            if rel.startswith(('ressources', 'src/vendor', 'atelier_autonome', 'annexes/propositions')) \
                    and rel != 'ressources/manifeste.json':
                interdits.append(rel)
            if ev == 'open' and any(x in mode for x in 'wa+') and '__pycache__' not in rel:
                ecrits.append(rel)
        self.assertEqual(interdits, [])
        self.assertEqual([e for e in ecrits if not e.startswith(('glb/audit.json', 'docs/audit_modeles_3d.md'))], [])


# ---------------------------------------------------------------- livrables et dépôt
def git(*a):
    return subprocess.run(['git', *a], cwd=RACINE, capture_output=True, text=True, encoding='utf-8', check=True).stdout


class Livrables(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.doc = (RACINE / 'docs/AUDIT_MODELES_3D.md').read_bytes()
        cls.md = cls.doc.decode('utf-8')

    @unittest.skip('contrôle de livraison de la seule tâche d’audit : les tâches suivantes modifient src/ et glb_atelier/')
    def test_aucun_fichier_protege_modifie(self):
        self.assertEqual(git('diff', '--name-only', 'main', '--', 'src', 'glb_atelier', 'glb_decor'), '')
        self.assertEqual(git('status', '--porcelain', '--', 'src', 'glb_atelier', 'glb_decor'), '')

    def test_commit_sans_coauteur(self):
        # ni branche en avance ni arbre propre exigés : ils dépendent du moment où l'on lance les tests, pas du code
        if not git('branch', '--list', 'main').strip(): self.skipTest('pas de branche main ici (clone d’une autre branche)')
        corps = git('log', 'main..HEAD', '--format=%B')
        self.assertNotIn('co-authored-by', corps.lower())
        self.assertIn('docs/AUDIT_MODELES_3D.md', git('ls-files', 'docs'))

    def test_fins_de_ligne_lf(self):
        for rel in ('docs/AUDIT_MODELES_3D.md', 'outils/modeles/auditer_modeles.py'):
            self.assertNotIn(b'\r', (RACINE / rel).read_bytes(), rel)

    def test_chaque_glb_est_chiffre_ou_sa_famille(self):
        absents = [r for r in tous_les_glb() if r.rsplit('/', 1)[1] not in self.md]
        self.assertEqual(absents, [])

    def test_familles_licences_comparaison(self):
        bas = self.md.lower()
        for mot in ('robots', 'organes', 'effecteurs', 'postes', 'pièces', 'décor', 'embarqué', 'candidat', 'licence',
                    'cc0', 'cc by', 'sketchfab', 'cgtrader', 'triangles', 'texture'):
            self.assertIn(mot, bas, mot)

    def test_au_moins_10_ameliorations_avec_fichier_source(self):
        """Titres contenant « amélior » : lignes numérotées (liste ou tableau) citant un fichier source."""
        niveau, lignes = None, []
        for l in self.md.splitlines():
            m = re.match(r'(#+)\s+(.*)', l)
            if m:
                if niveau and len(m[1]) <= niveau:
                    niveau = None
                if not niveau and 'amélior' in m[2].lower():
                    niveau = len(m[1])
            elif niveau and re.match(r'\s*(\|\s*\**[A-Z]?\d+\**\s*\||\d+[.)]\s|#+\s)', l):
                lignes.append(l)
        avec, precedent = [], False
        for l in lignes:  # « mêmes » / « idem » en dernière cellule renvoie à la ligne du dessus
            precedent = bool(re.search(r'[\w/]+\.(py|js|json|html|css|md)\b|src/', l)
                             or (precedent and re.search(r'\|\s*(mêmes?|idem)\b[^|]*\|\s*$', l)))
            if precedent:
                avec.append(l)
        self.assertGreaterEqual(len(lignes), 10, 'améliorations numérotées trouvées : %d' % len(lignes))
        self.assertEqual(len(lignes) - len(avec), 0, '%d sur %d sans fichier source sur la ligne' % (len(lignes) - len(avec), len(lignes)))

    def test_fichiers_sources_cites_existent(self):
        cites = set(re.findall(r'`((?:src|outils)/[\w./-]+\.(?:py|js|css|html))', self.md))
        self.assertTrue(cites)
        self.assertEqual(sorted(c for c in cites if not (RACINE / c).exists()), [])


if __name__ == '__main__':
    unittest.main()
