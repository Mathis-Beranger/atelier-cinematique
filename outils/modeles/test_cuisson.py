"""Cartes de détail cuites dans Blender (cuisson.py) : réindexation des prims, et leur présence dans le GLB embarqué.

La réindexation se teste sans Blender ; la partie GLB est à relancer après outils/modeles/faire_atelier_glb.py.
"""
import io
import json
import os
import sys
import tempfile
import unittest

import numpy as np

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(os.path.dirname(ICI))
sys.path.insert(0, ICI)
from cuisson import REGLAGES, a_cuire, encoder, reindexer  # noqa: E402
from glbio import charger, accesseur  # noqa: E402

GLB = os.path.join(RACINE, 'glb_atelier', 'atelier_modeles.glb')


class Reindexer(unittest.TestCase):
    """Deux triangles qui partagent une arête ; le second est dans un autre îlot de l'atlas (couture sur l'arête)."""

    def setUp(self):
        self.pos = np.array([[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0]], np.float32)
        self.nor = np.tile([0, 0, 1], (4, 1)).astype(np.float32)
        self.ix = np.array([0, 1, 2, 2, 1, 3], np.uint16)
        self.uv = np.array([[[0.1, 0.1], [0.2, 0.1], [0.1, 0.2]],
                            [[0.6, 0.7], [0.7, 0.6], [0.7, 0.7]]], np.float32)
        self.prim = (self.pos, self.nor, self.ix, {'name': 'acier'}, {'ao': np.array([1, 0.5, 0.25, 0.75]), 'piece': 'p'})

    def test_couture_dedouble_les_sommets_de_l_arete(self):
        P, N, I, m, ex = reindexer(self.prim, np.array([True, True]), self.uv, 'essai')
        self.assertEqual(len(P), 6)                                   # 4 sommets, dont les 2 de l'arête dédoublés
        self.assertEqual(I.dtype, self.ix.dtype)
        np.testing.assert_allclose(P[I], self.pos[self.ix])          # chaque coin garde sa position
        np.testing.assert_allclose(ex['ao'][I], np.array([1, 0.5, 0.25, 0.75])[self.ix])

    def test_coordonnees_par_coin_et_v_vers_le_bas(self):
        _, _, I, m, ex = reindexer(self.prim, np.array([True, True]), self.uv, 'essai')
        u = self.uv.reshape(-1, 2)
        np.testing.assert_allclose(ex['uv'][I], np.c_[u[:, 0], 1 - u[:, 1]], atol=1e-6)
        self.assertEqual(m['_cuisson'], 'essai')
        self.assertEqual(ex['piece'], 'p')

    def test_triangle_degenere_garde_sa_place(self):
        ix = np.array([0, 1, 2, 1, 1, 3], np.uint16)                 # le second triangle est dégénéré : Blender ne l'a pas vu
        prim = (self.pos, self.nor, ix, {'name': 'acier'}, {})
        P, _, I, _, ex = reindexer(prim, np.array([True, False]), self.uv[:1], 'essai')
        self.assertEqual(len(I), 6)
        np.testing.assert_allclose(P[I], self.pos[ix])


class RayonNul(unittest.TestCase):
    """« rayon_aretes »: 0 au registre : la carte de normales n'est plus un atlas, mais une petite image neutre (pente nulle)."""

    def test_carte_de_normales_neutre(self):
        from PIL import Image
        with tempfile.TemporaryDirectory() as d:
            Image.new('L', (64, 64), 200).save(os.path.join(d, 'occlusion.png'))
            c = encoder(d, {'rayon_normales': 0, 'qualite_occlusion': 88})
        im = Image.open(io.BytesIO(c['normales'])).convert('RGB')
        self.assertLessEqual(max(im.size), 8)
        self.assertEqual(set(im.getdata()), {(128, 128, 255)})
        self.assertEqual(Image.open(io.BytesIO(c['occlusion'])).size, (32, 32))


class FamilleRobotSite(unittest.TestCase):
    """Atlas des robots du site : la peau peinte seule, îlots serrés, 4096 px au plus."""

    def test_interieur_hors_de_l_atlas(self):
        sans = REGLAGES['robot_site']['sans']
        self.assertTrue(a_cuire({'name': 'jaune_fanuc'}, sans))
        self.assertFalse(a_cuire({'name': 'fonte_brute'}, sans))
        self.assertTrue(a_cuire({'name': 'fonte_brute'}))                  # la famille « robot » du fichier autonome n'écarte rien
        self.assertFalse(a_cuire({'name': 'decal|FANUC|#111111'}, sans))

    def test_marge_en_pixels(self):
        R = REGLAGES['robot_site']
        self.assertEqual(R['res_max'], 4096)
        self.assertLess(R['marge_ilots'] * R['res_max'], 4.0)               # 3 px par îlot (12 avec les marges communes)


@unittest.skipUnless(os.path.exists(GLB), 'GLB absent')
class CartesDansLeGlb(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.j, cls.b = charger(GLB)

    def prims(self, modele):
        r = next(self.j['nodes'][i] for i in self.j['scenes'][0]['nodes'] if self.j['nodes'][i]['name'] == modele)
        for c in r['children']:
            yield from self.j['meshes'][self.j['nodes'][c]['mesh']]['primitives']

    def test_robots_et_organes_ont_leurs_cartes(self):
        with open(os.path.join(ICI, 'organes_atelier.json'), encoding='utf-8') as f:
            registre = json.load(f)
        for modele in ('r6', 'scara', 'r3', 'servo60f', 'servo60', 'hd', 'vis', 'bloc_abb'):
            cuites = 0
            for p in self.prims(modele):
                m = self.j['materials'][p['material']]
                if m['name'].startswith('decal|'):
                    self.assertNotIn('normalTexture', m)
                    continue
                if m['name'] == 'caoutchouc' or m['name'].split('#')[0] == 'noir_marquage' or modele in ('r6', 'scara') and m['name'].split('#')[0] == 'etiquette':                        # joints des carters (CAOUTCHOUC de faire_atelier_glb.py, « sans_atlas ») : occlusion par sommet ; étiquettes et marquages en géométrie
                    self.assertNotIn('occlusionTexture', m)
                    continue
                sans = tuple(registre.get('organes', registre).get(modele, {}).get('sans_atlas') or ())
                if 'normalTexture' not in m and sans:                # pièces dispensées d'atlas (« sans_atlas » du registre)
                    self.assertEqual([n for n, *_ in p['extras']['pieces'] if not n.startswith(sans)], [], (modele, m['name']))
                    continue
                self.assertIn('normalTexture', m, (modele, m['name']))
                self.assertIn('occlusionTexture', m, (modele, m['name']))
                uv = accesseur(self.j, self.b, p['attributes']['TEXCOORD_0'])
                self.assertEqual(len(uv), len(accesseur(self.j, self.b, p['attributes']['POSITION'])))
                cuites += 1
            self.assertGreater(cuites, 0, modele)

    def test_cartes_en_webp_et_carte_de_normales_plate_en_moyenne(self):
        from PIL import Image
        self.assertIn('EXT_texture_webp', self.j['extensionsUsed'])
        for t in self.j['textures']:
            im = self.j['images'][t['extensions']['EXT_texture_webp']['source']]
            self.assertEqual(im['mimeType'], 'image/webp')
        m = next(m for m in self.j['materials'] if m['name'] == 'jaune_fanuc')
        t = self.j['textures'][m['normalTexture']['index']]
        v = self.j['bufferViews'][self.j['images'][t['extensions']['EXT_texture_webp']['source']]['bufferView']]
        a = np.asarray(Image.open(io.BytesIO(self.b[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])).convert('RGB'), float)
        moy = a.reshape(-1, 3).mean(0)                               # pente (x / z, y / z) nulle en moyenne, B constant à 1
        self.assertLess(abs(moy[0] - 128), 6); self.assertLess(abs(moy[1] - 128), 6); self.assertEqual(a[..., 2].min(), 255)

    def test_une_seule_matiere_par_jeu_de_reglages(self):
        noms = [m['name'] for m in self.j['materials']]
        self.assertLess(noms.count('acier') + sum(n.startswith('acier#') for n in noms), 12)    # avant : plus de 80 doublons


if __name__ == '__main__':
    unittest.main()
