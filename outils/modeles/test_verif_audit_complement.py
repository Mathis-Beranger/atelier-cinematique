"""Compléments de vérification indépendante de auditer_modeles.py (d'après la spécification seule).

Lancer : outils/.venv/Scripts/python.exe -B -m unittest discover -s outils/modeles -p test_verif_audit_complement.py -v
Les classes Reel et Memoire lisent la bibliothèque locale (VERIF_RAPIDE=1 ou bibliothèque absente : sautées).
"""
import json, os, re, subprocess, sys, tempfile, unittest
from pathlib import Path
import numpy as np

ICI = Path(__file__).resolve().parent
RACINE = ICI.parents[1]
sys.path.insert(0, str(ICI))
import auditer_modeles as am
import glbio
from test_verif_audit import Temp, cube, ecrire_glb, glb_cube

SANS_BIBLIO = bool(os.environ.get('VERIF_RAPIDE')) or not (RACINE / 'glb_realiste').is_dir()


def fabriquer(chemin, prims, noeud=None):
    """prims : liste de (attributs {nom: tableau}, indices ou None, mode)."""
    j = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [dict(noeud or {}, mesh=0)]}
    e = glbio.Ecrivain(j)
    liste = []
    for attrs, indices, mode in prims:
        p = {'attributes': {k: e.ajouter(v, minmax=k == 'POSITION') for k, v in attrs.items()}, 'mode': mode}
        if indices is not None:
            p['indices'] = e.ajouter(np.asarray(indices, np.uint32))
        liste.append(p)
    j['meshes'] = [{'primitives': liste}]
    e.ecrire(str(chemin))


class Analyse(Temp):
    def analyser(self, prims, noeud=None, **k):
        fabriquer(self.t / 'a.glb', prims, noeud)
        return am.analyser(str(self.t / 'a.glb'), **k)

    def prim(self, normales=False, uv=False):
        P, F = cube()
        a = {'POSITION': P}
        if normales:
            a['NORMAL'] = np.tile(np.array([0, 0, 1], np.float32), (len(P), 1))
        if uv:
            a['TEXCOORD_0'] = np.zeros((len(P), 2), np.float32)
        return a, F.ravel(), 4

    def test_normales_et_uv_distinguent_aucune_partielle_toutes(self):
        for cle, arg in (('normales', 'normales'), ('uv', 'uv')):
            aucune = self.analyser([self.prim()])[cle]
            toutes = self.analyser([self.prim(**{arg: True})])[cle]
            partie = self.analyser([self.prim(**{arg: True}), self.prim()])[cle]
            with self.subTest(cle):
                self.assertEqual(len({aucune, toutes, partie}), 3, (aucune, partie, toutes))
                self.assertEqual(aucune, 'aucune')

    def test_aretes_vives_du_cube(self):
        self.assertAlmostEqual(self.analyser([self.prim()])['aretes_vives_pct'], 100 * 12 / 18, delta=0.1)

    def test_bande_et_eventail(self):
        P = np.array([[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 2, 0]], np.float32)
        for mode in (5, 6):
            with self.subTest(mode=mode):
                self.assertEqual(self.analyser([({'POSITION': P}, None, mode)])['triangles'], 3)

    def test_lignes_et_points_ne_comptent_pas(self):
        P, F = cube()
        r = self.analyser([({'POSITION': P}, F.ravel(), 4), ({'POSITION': P}, None, 1), ({'POSITION': P}, None, 0)])
        self.assertEqual((r['triangles'], r['primitives_non_triangles']), (12, 2))

    def test_positions_quantifiees_normalisees_avec_echelle(self):
        """KHR_mesh_quantization : int16 normalisé, mis à l'échelle par le nœud."""
        P, F = cube()
        q = (P * 2 - 1).astype(np.float32) * 32767
        j = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}],
             'nodes': [{'mesh': 0, 'scale': [500, 500, 500]}],
             'accessors': [{'bufferView': 0, 'componentType': 5122, 'count': 8, 'type': 'VEC3', 'normalized': True},
                           {'bufferView': 1, 'componentType': 5125, 'count': 36, 'type': 'SCALAR'}],
             'bufferViews': [{'buffer': 0, 'byteOffset': 0, 'byteLength': 64, 'byteStride': 8},
                             {'buffer': 0, 'byteOffset': 64, 'byteLength': 144}],
             'meshes': [{'primitives': [{'attributes': {'POSITION': 0}, 'indices': 1}]}],
             'buffers': [{'byteLength': 208}]}
        entrelace = np.zeros((8, 4), '<i2')
        entrelace[:, :3] = q.astype('<i2')
        ecrire_glb(self.t / 'q.glb', j, entrelace.tobytes() + F.astype('<u4').tobytes())
        r = am.analyser(str(self.t / 'q.glb'), unite=('mm', 0.001))
        np.testing.assert_allclose(r['dims_m'], [1, 1, 1], atol=1e-3)
        self.assertEqual(r['triangles'], 12)

    def test_echelle_miroir_garde_surface_et_dimensions(self):
        r = self.analyser([self.prim()], {'scale': [-1, 1, 1]})
        self.assertAlmostEqual(r['surface'], 6, places=4)
        np.testing.assert_allclose(r['dims_m'], [1, 1, 1])

    def test_texte_utf8(self):
        p = self.t / 'a.txt'
        p.write_bytes('éàç ≥'.encode('utf-8'))
        self.assertEqual(am.texte(str(p)), 'éàç ≥')
        with self.assertRaises(OSError):
            am.texte(str(self.t / 'absent'))


class Robustesse(Temp):
    def test_fichiers_pathologiques_listes_ou_mesures_sans_arreter(self):
        d = self.t / 'glb' / 'pieces'
        d.mkdir(parents=True)
        base = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}]}
        casses = {
            'accesseur_absent': dict(base, meshes=[{'primitives': [{'attributes': {'POSITION': 7}}]}]),
            'maillage_absent': dict(base, meshes=[]),
            'noeud_absent': dict(base, scenes=[{'nodes': [9]}]),
            'liste_au_lieu_d_objet': [1, 2],
        }
        for nom, j in casses.items():
            ecrire_glb(d / (nom + '.glb'), j)
        ecrire_glb(d / 'json_casse.glb', None, texte='{"asset":')
        (d / 'vide.glb').write_bytes(b'')
        glb_cube(d / 'zz_bon.glb')
        code = ('import sys,json; sys.path.insert(0,sys.argv[1]); import auditer_modeles as am;'
                'r,n=am.auditer(sys.argv[2],sys.argv[3]); am.annexe(r); print(json.dumps(r))')
        p = subprocess.run([sys.executable, '-B', '-c', code, str(ICI), str(self.t), str(self.t / 'a.json')],
                           capture_output=True, text=True, timeout=60)
        self.assertEqual(p.returncode, 0, p.stderr[-1500:])
        r = json.loads(p.stdout.strip().splitlines()[-1])
        self.assertEqual(len(r), len(casses) + 3)
        self.assertEqual(r['glb/pieces/zz_bon.glb']['triangles'], 12)
        for nom in ('accesseur_absent', 'json_casse', 'vide', 'liste_au_lieu_d_objet'):
            with self.subTest(nom):
                self.assertIn('erreur', r['glb/pieces/%s.glb' % nom])

    def test_cycle_de_noeuds_liste_en_erreur_sans_bloquer(self):
        d = self.t / 'glb' / 'pieces'
        d.mkdir(parents=True)
        ecrire_glb(d / 'cycle.glb', {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}],
                                     'nodes': [{'children': [0]}]})
        code = ('import sys; sys.path.insert(0,sys.argv[1]); import auditer_modeles as am;'
                'r=am.auditer(sys.argv[2],sys.argv[3])[0]; sys.exit(0 if "erreur" in r["glb/pieces/cycle.glb"] else 3)')
        try:
            p = subprocess.run([sys.executable, '-B', '-c', code, str(ICI), str(self.t), str(self.t / 'a.json')],
                               capture_output=True, timeout=15)
        except subprocess.TimeoutExpired:
            self.fail('auditer() ne rend pas la main (> 15 s) sur un graphe de nœuds cyclique')
        self.assertEqual(p.returncode, 0, p.stderr[-1500:])

    def test_extension_en_majuscules_couverte(self):
        d = self.t / 'glb' / 'pieces'
        d.mkdir(parents=True)
        glb_cube(d / 'A.GLB')
        self.assertEqual(list(am.lister(str(self.t))), ['glb/pieces/A.GLB'])

    def test_fichier_supprime_disparait_du_resultat(self):
        d = self.t / 'glb' / 'pieces'
        d.mkdir(parents=True)
        glb_cube(d / 'a.glb')
        glb_cube(d / 'b.glb')
        am.auditer(str(self.t), str(self.t / 'a.json'))
        (d / 'b.glb').unlink()
        self.assertEqual(list(am.auditer(str(self.t), str(self.t / 'a.json'))[0]), ['glb/pieces/a.glb'])


def entete(chemin):
    with open(chemin, 'rb') as f:
        tete = f.read(20)
        j = json.loads(f.read(int.from_bytes(tete[12:16], 'little')))
    return glbio.charger(str(chemin))[0] if glbio.COMPACT in j.get('extensionsRequired', ()) else j       # GLB de l'atelier : son glTF est dans le bloc comprimé


@unittest.skipIf(SANS_BIBLIO, 'bibliothèque locale non demandée ou absente')
class Reel(unittest.TestCase):
    """glb/audit.json (sortie du script) confronté à des oracles indépendants."""
    @classmethod
    def setUpClass(cls):
        cls.t = tempfile.TemporaryDirectory()
        cls.addClassCleanup(cls.t.cleanup)
        cls.res = am.auditer(str(RACINE), os.path.join(cls.t.name, 'a.json'))[0]
        c = json.loads((RACINE / 'glb/catalogue.json').read_text(encoding='utf-8'))
        cls.cat = {'glb/' + e['fichier']: e for e in c}

    def test_catalogue_entierement_couvert(self):
        self.assertEqual(sorted(set(self.cat) - set(self.res)), [])

    def test_licences_egales_au_catalogue(self):
        norme = lambda x: re.sub(r'[^a-z0-9.]', '', str(x).lower().split('(')[0])  # « CC BY 4.0 (auteur) » = CC-BY-4.0
        ecarts = [(k, e['licence'], self.res[k].get('licence')) for k, e in self.cat.items()
                  if e.get('licence') and norme(e['licence']) not in norme(self.res.get(k, {}).get('licence'))]
        self.assertEqual(ecarts, [])

    def test_triangles_egaux_au_catalogue(self):
        ecarts = [(k, e['triangles'], self.res[k].get('triangles')) for k, e in self.cat.items()
                  if k in self.res and e['triangles'] != self.res[k].get('triangles')
                  # catalogue périmé pour les organes régénérés (comptés sur le GLB par test_verif_audit)
                  and not k.startswith('glb/interieurs/proceduraux/')]
        self.assertEqual(ecarts, [], '%d écarts' % len(ecarts))

    def test_dimensions_proches_du_catalogue(self):
        ecarts = []
        for k, e in self.cat.items():
            if k not in self.res or 'erreur' in self.res[k]:
                continue
            a, b = sorted(e['dims_m']), sorted(self.res[k]['dims'])  # dims : unités du fichier
            if not np.allclose(a, b, rtol=0.01, atol=0.002):
                ecarts.append((k, a, b))
        self.assertEqual(ecarts, [], '%d écarts' % len(ecarts))

    def test_normales_uv_et_textures_egales_au_json_des_glb(self):
        ecarts = []
        champs = {'couleur': ('pbrMetallicRoughness', 'baseColorTexture'),
                  'rugosite_metal': ('pbrMetallicRoughness', 'metallicRoughnessTexture'),
                  'normale': (None, 'normalTexture'), 'occlusion': (None, 'occlusionTexture')}
        for rel, r in self.res.items():
            if 'erreur' in r:
                continue
            j = entete(RACINE / rel)
            prims = [p for m in j.get('meshes', []) for p in m['primitives'] if p.get('mode', 4) >= 4]
            for cle, attribut in (('normales', 'NORMAL'), ('uv', 'TEXCOORD_0')):
                n = sum(attribut in p['attributes'] for p in prims)
                if (n == 0) != (r[cle] == 'aucune'):
                    ecarts.append((rel, cle, n, len(prims), r[cle]))
            for cle, (bloc, nom) in champs.items():
                autre = {'couleur': 'diffuseTexture', 'rugosite_metal': 'specularGlossinessTexture'}.get(cle)
                n = sum(nom in (m.get(bloc, {}) if bloc else m)
                        or autre in m.get('extensions', {}).get('KHR_materials_pbrSpecularGlossiness', {})
                        for m in j.get('materials', []))
                if n != r['textures'][cle]:
                    ecarts.append((rel, cle, n, r['textures'][cle]))
        self.assertEqual(ecarts[:10], [], '%d écarts' % len(ecarts))

    def test_sous_dossiers_demandes_presents(self):
        for d in ('robots_articules', 'robots_urdf', 'outils', 'postes', 'pieces', 'cellule', 'sketchfab', 'interieurs'):
            with self.subTest(d):
                self.assertTrue(any(k.startswith('glb/%s/' % d) for k in self.res))
        self.assertIn('glb_atelier/atelier_modeles.glb', self.res)


MEMOIRE = r'''
import sys, os, ctypes
from ctypes import wintypes
sys.path.insert(0, sys.argv[1]); import auditer_modeles as am
am.auditer(sys.argv[2], sys.argv[3], refaire=True)
class C(ctypes.Structure):
    _fields_ = [('cb', wintypes.DWORD), ('f', wintypes.DWORD)] + [(n, ctypes.c_size_t) for n in
                ('pic', 'ws', 'a', 'b', 'c', 'd', 'e', 'g')]
c = C(); c.cb = ctypes.sizeof(c)
k = ctypes.windll.kernel32; k.GetCurrentProcess.restype = wintypes.HANDLE
f = ctypes.windll.psapi.GetProcessMemoryInfo; f.argtypes = [wintypes.HANDLE, ctypes.c_void_p, wintypes.DWORD]
assert f(k.GetCurrentProcess(), ctypes.byref(c), c.cb)
print(c.pic)
'''


@unittest.skipIf(SANS_BIBLIO or sys.platform != 'win32', 'bibliothèque absente ou hors Windows')
class Memoire(unittest.TestCase):
    def test_pic_memoire_bien_sous_la_taille_de_la_bibliotheque(self):
        """Un fichier à la fois : pic < moitié du volume total des GLB."""
        total = sum((RACINE / r).stat().st_size for r in am.lister(str(RACINE)))
        with tempfile.TemporaryDirectory() as t:
            p = subprocess.run([sys.executable, '-B', '-c', MEMOIRE, str(ICI), str(RACINE), os.path.join(t, 'a.json')],
                               capture_output=True, text=True, timeout=600)
        self.assertEqual(p.returncode, 0, p.stderr[-1500:])
        pic = int(p.stdout.split()[-1])
        print('\n[mémoire] pic %.0f Mo pour %.0f Mo de GLB' % (pic / 1e6, total / 1e6))
        self.assertLess(pic, total / 2)


class Document(unittest.TestCase):
    """Contrôles du livrable par assertions, sans en afficher le texte."""
    @classmethod
    def setUpClass(cls):
        cls.md = (RACINE / 'docs/AUDIT_MODELES_3D.md').read_text(encoding='utf-8')
        cls.corps = cls.md.split('<!-- annexe:debut')[0]

    @unittest.skipIf(SANS_BIBLIO, 'bibliothèque absente')
    def test_candidats_cites_existent(self):
        noms = {p.name for d in ('glb', 'glb_realiste', 'glb_atelier') for p in (RACINE / d).rglob('*.glb')}
        cites = set(re.findall(r'([\w.+-]+\.glb)\b', self.corps))
        self.assertTrue(cites)
        self.assertEqual(sorted(cites - noms), [])

    def test_ameliorations_separees_en_trois_voies_avec_gain_et_cout(self):
        titres = ' | '.join(re.findall(r'^#+\s+(.*)$', self.corps, re.M)).lower()
        for motif in (r'procédural|faire_atelier_glb', r'embarqu', r'impossible|attend', r'amélior'):
            with self.subTest(motif):
                self.assertRegex(titres, motif)
        for mot in ('gain', 'coût'):
            self.assertIn(mot, self.corps.lower())

    def test_references_a_l_embarque(self):
        for mot in ('lrmate', 'sr3ia', 'faire_atelier_glb.py', 'interieurs_proceduraux.py', 'src/postes', 'decor.json'):
            with self.subTest(mot):
                self.assertIn(mot, self.corps)


if __name__ == '__main__':
    unittest.main()
