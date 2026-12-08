"""Troisième volet de la vérification indépendante de auditer_modeles.py (d'après la spécification et les signatures).

Oracles : géométrie analytique, trimesh sur les vrais fichiers, arrêt brutal du processus, cohérence du document
avec les mesures (par assertions, sans en afficher le texte).
VERIF_RAPIDE=1 saute la bibliothèque réelle. VERIF_TRIMESH_MO : taille maximale des fichiers confrontés à trimesh (Mo).
"""
import fnmatch, json, math, os, re, struct, subprocess, sys, unittest
from pathlib import Path
import numpy as np

ICI = Path(__file__).resolve().parent
RACINE = ICI.parents[1]
sys.path.insert(0, str(ICI))
import auditer_modeles as am
import glbio
from test_verif_audit import Temp, cube, glb_cube, tous_les_glb

SANS_BIBLIO = bool(os.environ.get('VERIF_RAPIDE')) or not (RACINE / 'glb/sketchfab').is_dir()
LIMITE_TRIMESH = float(os.environ.get('VERIF_TRIMESH_MO', '1')) * 1e6


def png(l, h):
    return b'\x89PNG\r\n\x1a\n' + struct.pack('>I4sII', 13, b'IHDR', l, h) + b'\x08\x02\0\0\0' + b'\0' * 4


def glb_textures(chemin, materiaux, textures, images, extensions=()):
    P, F = cube()
    j = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}],
         'materials': materiaux, 'textures': textures, 'extensionsUsed': list(extensions)}
    e = glbio.Ecrivain(j)
    prim = {'attributes': {'POSITION': e.ajouter(P, minmax=True)}, 'indices': e.ajouter(F.ravel()), 'material': 0}
    j['meshes'] = [{'primitives': [prim]}]
    j['images'] = []
    for l, h in images:
        # l'image voyage par le même écrivain que la géométrie ; seule sa bufferView sert
        i = e.ajouter(np.frombuffer(png(l, h), np.uint8).copy())
        j['images'].append({'bufferView': j['accessors'][i]['bufferView'], 'mimeType': 'image/png'})
    e.ecrire(str(chemin))


class Densite(Temp):
    """Densité = triangles / surface en m², quelle que soit l'unité du fichier."""
    def mesurer(self, cote, **kw):
        glb_cube(self.t / 'c.glb', cote, noeuds=kw.pop('noeuds', None))
        return am.analyser(str(self.t / 'c.glb'), **kw)

    def test_metres(self):
        r = self.mesurer(0.1)
        self.assertAlmostEqual(r['surface'], 0.06, places=5)
        self.assertAlmostEqual(r['tri_par_m2'], 200, delta=1)

    def test_unite_imposee_millimetres(self):
        r = self.mesurer(100.0, unite=('mm', 0.001))
        self.assertAlmostEqual(r['tri_par_m2'], 200, delta=1)
        np.testing.assert_allclose(r['dims_m'], [0.1] * 3, atol=1e-3)

    def test_unite_devinee_coherente_avec_la_densite(self):
        # La spécification ne fixe pas les seuils : on exige la cohérence avec echelle_probable.
        r = self.mesurer(500.0)
        unite, facteur = am.echelle_probable(500.0)
        self.assertEqual(r['unite'], unite)
        self.assertLess(facteur, 1)
        self.assertAlmostEqual(r['tri_par_m2'], 12 / (6 * (500 * facteur) ** 2), delta=1)

    def test_echelle_non_uniforme_du_noeud(self):
        r = self.mesurer(0.1, noeuds=[{'mesh': 0, 'scale': [2, 3, 4]}])
        self.assertAlmostEqual(r['surface'], 2 * (.2 * .3 + .2 * .4 + .3 * .4), places=5)

    def test_surface_nulle_sans_division_par_zero(self):
        r = self.mesurer(0.0)
        self.assertEqual((r['triangles'], r['surface']), (12, 0))
        self.assertTrue(math.isfinite(r['tri_par_m2'] or 0))


class SeuilsAretes(unittest.TestCase):
    """Deux triangles pliés d'un angle donné autour de leur arête commune."""
    def pli(self, degres):
        a = math.radians(degres)
        P = np.array([[0, 0, 0], [1, 0, 0], [.5, 1, 0], [.5, -math.cos(a), math.sin(a)]], float)
        F = np.array([[0, 1, 2], [1, 0, 3]])
        N = np.tile([0.0, 0.0, 1.0], (4, 1))
        return am.aretes(P, F, N)

    def test_plat_ni_vive_ni_courbe(self):
        self.assertEqual(tuple(self.pli(0))[:3], (1, 0, 0))

    def test_courbure_de_20_degres(self):
        self.assertEqual(tuple(self.pli(20))[:3], (1, 0, 1))

    def test_entre_30_et_60_degres_ni_vive_ni_courbe(self):
        self.assertEqual(tuple(self.pli(45))[:3], (1, 0, 0))

    def test_vive_au_dela_de_60_degres(self):
        self.assertEqual((self.pli(59)[1], self.pli(61)[1], self.pli(90)[1]), (0, 1, 1))


class Textures(Temp):
    def mesurer(self, *a, **kw):
        glb_textures(self.t / 'x.glb', *a, **kw)
        return am.analyser(str(self.t / 'x.glb'))

    def test_quatre_cartes_et_plus_grande_image(self):
        t = {'index': 0}
        r = self.mesurer([{'pbrMetallicRoughness': {'baseColorTexture': t, 'metallicRoughnessTexture': {'index': 1},
                                                    'metallicFactor': 0.7, 'roughnessFactor': 0.2},
                           'normalTexture': t, 'occlusionTexture': {'index': 1}}],
                         [{'source': 0}, {'source': 1}], [(16, 8), (64, 32)])
        self.assertEqual([r['textures'][k] for k in ('couleur', 'normale', 'rugosite_metal', 'occlusion')], [1] * 4)
        self.assertEqual((r['images'], r['texture_max_px']), (2, 64))
        self.assertEqual((r['pbr'][0]['metal'], r['pbr'][0]['rugosite']), (0.7, 0.2))

    def test_spec_gloss_compte_la_texture_diffuse(self):
        ext = 'KHR_materials_pbrSpecularGlossiness'
        r = self.mesurer([{'extensions': {ext: {'diffuseTexture': {'index': 0}}}}], [{'source': 0}], [(16, 16)], [ext])
        self.assertEqual(r['textures']['couleur'], 1)
        self.assertEqual(r['spec_gloss'], 1)

    def test_facteurs_pbr_par_defaut_de_la_norme(self):
        r = self.mesurer([{}], [], [])
        self.assertEqual((r['pbr'][0]['metal'], r['pbr'][0]['rugosite']), (1, 1))
        self.assertEqual(sum(r['textures'].values()), 0)


ARRET = r'''
import os, sys
sys.path.insert(0, sys.argv[1])
import auditer_modeles as am
vrai, n = am.analyser, [0]
def analyser(*a, **k):
    n[0] += 1
    if n[0] > int(sys.argv[4]):
        os._exit(7)          # coupure brutale : aucun finally, aucun tampon vidé
    return vrai(*a, **k)
am.analyser = analyser
am.auditer(sys.argv[2], sys.argv[3])
'''


class ArretBrutal(Temp):
    def test_reprend_apres_un_processus_tue(self):
        total, faits = 60, 45
        d = self.t / 'glb' / 'pieces'
        d.mkdir(parents=True)
        for i in range(total):
            glb_cube(d / ('c%02d.glb' % i))
        js = str(self.t / 'glb' / 'audit.json')
        p = subprocess.run([sys.executable, '-B', '-c', ARRET, str(ICI), str(self.t), js, str(faits)], timeout=120)
        self.assertEqual(p.returncode, 7)
        with open(js, encoding='utf-8') as f:
            garde = len(json.load(f)['fichiers'])
        self.assertTrue(0 < garde <= faits, garde)
        res, refaits = am.auditer(str(self.t), js)
        self.assertEqual((len(res), refaits), (total, total - garde))
        self.assertFalse([v for v in res.values() if 'erreur' in v])


def oracle_trimesh(chemin):
    """(triangles, surface, dimensions) instanciés d'après trimesh."""
    import trimesh
    s = trimesh.load(str(chemin), force='scene', process=False)
    tri, aire, bas, haut = 0, 0.0, np.full(3, np.inf), np.full(3, -np.inf)
    for noeud in s.graph.nodes_geometry:
        T, nom = s.graph[noeud]
        g = s.geometry[nom]
        if not isinstance(g, trimesh.Trimesh) or not len(g.faces):
            continue
        C = trimesh.transform_points(g.vertices, T)[g.faces]
        tri += len(g.faces)
        aire += 0.5 * np.linalg.norm(np.cross(C[:, 1] - C[:, 0], C[:, 2] - C[:, 0]), axis=1).sum()
        bas, haut = np.minimum(bas, C.reshape(-1, 3).min(0)), np.maximum(haut, C.reshape(-1, 3).max(0))
    return tri, aire, haut - bas


@unittest.skipIf(SANS_BIBLIO, 'bibliothèque locale non demandée ou absente')
class ContreTrimesh(unittest.TestCase):
    def test_triangles_surface_dimensions_et_densite(self):
        choisis = [r for r in tous_les_glb() if not r.startswith('glb_atelier/')
                   and (RACINE / r).stat().st_size <= LIMITE_TRIMESH]
        self.assertGreater(len(choisis), 20)
        ecarts = []
        for rel in choisis:
            r = am.analyser(str(RACINE / rel))
            tri, aire, dims = oracle_trimesh(RACINE / rel)
            if tri != r['triangles']:
                ecarts.append((rel, 'triangles', tri, r['triangles']))
            if not math.isclose(aire, r['surface'], rel_tol=0.005, abs_tol=2e-6):
                ecarts.append((rel, 'surface', aire, r['surface']))
            if not np.allclose(dims, r['dims'], rtol=0.005, atol=2e-4):
                ecarts.append((rel, 'dims', dims.round(4).tolist(), r['dims']))
            facteur = {'m': 1, 'cm': .01, 'mm': .001}.get(r['unite'].split()[0])
            if facteur and aire * facteur ** 2 > 1e-2:
                attendu = tri / (aire * facteur ** 2)
                if not math.isclose(r['tri_par_m2'], attendu, rel_tol=0.02, abs_tol=1):
                    ecarts.append((rel, 'densité', attendu, r['tri_par_m2']))
        print('\n[trimesh] %d fichiers confrontés, %d écarts %s' % (len(choisis), len(ecarts), ecarts[:8]))
        self.assertEqual(len(ecarts), 0)

    def test_cartes_des_modeles_spec_gloss(self):
        vus = 0
        for rel in tous_les_glb():
            with open(RACINE / rel, 'rb') as f:
                t = f.read(20)
                j = json.loads(f.read(struct.unpack('<I', t[12:16])[0]))
            cle = 'KHR_materials_pbrSpecularGlossiness'
            if cle not in j.get('extensionsUsed', []):
                continue
            vus += 1
            attendu = sum('diffuseTexture' in m.get('extensions', {}).get(cle, {})
                          or 'baseColorTexture' in m.get('pbrMetallicRoughness', {}) for m in j['materials'])
            self.assertEqual(am.analyser(str(RACINE / rel))['textures']['couleur'], attendu, rel)
        self.assertGreater(vus, 0)

    def test_champs_demandes_par_la_specification(self):
        r = am.analyser(str(RACINE / next(x for x in tous_les_glb() if x.startswith('glb/pieces/'))))
        voulus = {'triangles', 'sommets', 'noeuds', 'materiaux', 'normales', 'uv', 'textures', 'pbr', 'dims', 'unite',
                  'tri_par_m2', 'aretes_vives_pct', 'courbes_non_lissees_pct'}
        self.assertEqual(sorted(voulus - set(r)), [])
        self.assertLessEqual({'couleur', 'normale', 'rugosite_metal', 'occlusion'}, set(r['textures']))


def classe_licence(texte):
    """Familles de licences nommées dans un texte (« CC0 », « Apache-2.0 », « CC BY 4.0 », « BSD-3 »…)."""
    t = re.sub(r'[\s_-]+', ' ', str(texte).lower())
    motifs = {'CC0': r'cc ?0', 'CC BY-SA': r'cc by sa', 'CC BY-NC': r'cc by nc', 'CC BY': r'cc by(?! (sa|nc|nd))',
              'MIT': r'\bmit\b', 'Apache': r'apache', 'BSD': r'\bbsd', 'projet': r'libre|projet|maison|procédural'}
    return {k for k, m in motifs.items() if re.search(m, t)}


class Document(unittest.TestCase):
    """Les candidats sont nommés entre accents graves, sans extension ; « x_* » désigne une série."""
    @classmethod
    def setUpClass(cls):
        md = (RACINE / 'docs/AUDIT_MODELES_3D.md').read_text(encoding='utf-8')
        cls.corps = md.split('<!-- annexe:debut')[0]
        cls.fichiers = [] if SANS_BIBLIO else tous_les_glb()

    def tableaux(self):
        """[(titres englobants, [lignes du tableau])]"""
        titres, bloc, sortie = [], [], []
        for l in self.corps.splitlines() + ['']:
            if l.lstrip().startswith('|'):
                bloc.append(l.strip())
                continue
            if bloc:
                sortie.append((' / '.join(t for _, t in titres), bloc))
                bloc = []
            m = re.match(r'(#+)\s+(.*)', l)
            if m:
                titres = [x for x in titres if x[0] < len(m[1])] + [(len(m[1]), m[2].lower())]
        return sortie

    def colonnes(self, *mots):
        """Pour chaque ligne des tableaux ayant ces en-têtes : les cellules dans l'ordre des mots."""
        for _, bloc in self.tableaux():
            entetes = [c.strip().lower() for c in bloc[0].strip('|').split('|')]
            idx = [next((i for i, c in enumerate(entetes) if m in c), None) for m in mots]
            if None in idx:
                continue
            for l in bloc[2:]:
                c = l.strip('|').split('|')
                yield [c[i] for i in idx]

    def fichiers_nommes(self, jeton):
        j = jeton[:-4] if jeton.endswith('.glb') else jeton
        trouver = lambda m: [r for r in self.fichiers
                             if fnmatch.fnmatchcase(r[:-4], m) or fnmatch.fnmatchcase(r[:-4], '*/' + m)]
        # à défaut du nom exact : abréviation par préfixe, si elle ne désigne qu'un fichier
        abrege = trouver(j + '_*') if re.fullmatch(r'[\w.-]{8,}', j) else []
        return trouver(j) or (abrege if len(abrege) == 1 else [])

    def test_un_tableau_par_famille_avec_licence(self):
        for famille in ('robot', 'organe', 'effecteur', 'poste', 'pièce', 'décor'):
            with self.subTest(famille):
                t = [b for titres, b in self.tableaux() if famille in titres.split(' / ')[-1]]
                self.assertTrue(t, 'aucun tableau sous un titre de cette famille')
                self.assertTrue(any('licence' in b[0].lower() for b in t), 'pas de colonne Licence')

    @unittest.skipIf(SANS_BIBLIO, 'bibliothèque absente')
    def test_licence_de_chaque_candidat_ecrite_et_exacte(self):
        lic = am.Licences(str(RACINE))
        verifies, ecarts = 0, []
        for candidat, licence in self.colonnes('candidat', 'licence'):
            for jeton in re.findall(r'`([^`]+)`', candidat):
                for r in self.fichiers_nommes(jeton):
                    verifies += 1
                    if not classe_licence(lic.de(r)) <= classe_licence(licence):
                        ecarts.append((r, 'écrit', sorted(classe_licence(licence)), 'mesuré', lic.de(r)))
        print('\n[document] %d licences de candidats vérifiées, %d écarts %s' % (verifies, len(ecarts), ecarts))
        self.assertGreaterEqual(verifies, 15)
        self.assertEqual(len(ecarts), 0)

    @unittest.skipIf(SANS_BIBLIO, 'bibliothèque absente')
    def test_triangles_des_candidats_egaux_aux_mesures(self):
        verifies, ecarts, inconnus = 0, [], []
        for candidat, in self.colonnes('candidat'):
            for jeton, nombre in re.findall(r'`([^`*]+)`\s*\([^()\d`]*?(\d+(?:,\d+)?)\s*k\b', candidat):
                fichiers = self.fichiers_nommes(jeton)
                if not fichiers:
                    inconnus.append(jeton)
                    continue
                mesures = [am.analyser(str(RACINE / r))['triangles'] for r in fichiers]
                verifies += 1
                pas = 1000 * 10 ** -len(nombre.partition(',')[2])      # une unité du dernier chiffre écrit
                if not any(abs(float(nombre.replace(',', '.')) * 1000 - m) <= pas for m in mesures):
                    ecarts.append((jeton, 'écrit', nombre + ' k', 'mesuré', mesures))
        print('\n[document] %d triangles de candidats vérifiés, écarts %s, noms inconnus %s'
              % (verifies, ecarts, inconnus))
        self.assertGreaterEqual(verifies, 8)
        self.assertEqual((len(ecarts), len(inconnus)), (0, 0))

    @unittest.skipIf(SANS_BIBLIO, 'bibliothèque absente')
    def test_triangles_embarques_egaux_aux_mesures(self):
        racines = am.analyser(str(RACINE / 'glb_atelier/atelier_modeles.glb'), par_racine=True,
                              unite=('mm', 0.001))['racines']
        verifies, ecarts = 0, []
        for embarque, in self.colonnes('embarqué'):
            for nom, nombre in re.findall(r'`(\w+)`[^`]*?(\d+(?:,\d+)?)\s*k\b', embarque):
                if nom not in racines:
                    continue
                verifies += 1
                if abs(float(nombre.replace(',', '.')) * 1000 - racines[nom]['triangles']) > 1000:
                    ecarts.append((nom, 'écrit', nombre + ' k', 'mesuré', racines[nom]['triangles']))
        print('\n[document] %d triangles embarqués vérifiés, écarts %s' % (verifies, ecarts))
        self.assertGreaterEqual(verifies, 4)
        self.assertEqual(len(ecarts), 0)

    @unittest.skipIf(SANS_BIBLIO, 'bibliothèque absente')
    def test_modeles_proposes_a_l_embarquement_sous_licence_compatible(self):
        """Tableau « Modèle » des améliorations par embarquement : ni partage à l'identique ni non commercial."""
        lic = am.Licences(str(RACINE))
        lignes, verifies, mauvais = 0, 0, []
        for modele, _ in self.colonnes('modèle', 'gain'):
            lignes += 1
            if classe_licence(modele) & {'CC BY-SA', 'CC BY-NC'}:
                mauvais.append(('licence écrite', sorted(classe_licence(modele))))
            for jeton in re.findall(r'`([^`]+)`', modele):
                for r in self.fichiers_nommes(jeton):
                    verifies += 1
                    c = classe_licence(lic.de(r))
                    if not c or c & {'CC BY-SA', 'CC BY-NC'}:
                        mauvais.append((r, lic.de(r)))
        print('\n[document] %d propositions d’embarquement, %d fichiers vérifiés, refusés %s'
              % (lignes, verifies, mauvais))
        self.assertGreater(verifies, 0)
        self.assertEqual(len(mauvais), 0)


class Depot(unittest.TestCase):
    def test_json_intermediaire_non_versionne(self):
        self.assertEqual(subprocess.run(['git', 'check-ignore', '-q', 'glb/audit.json'], cwd=RACINE).returncode, 0)


if __name__ == '__main__':
    unittest.main()
