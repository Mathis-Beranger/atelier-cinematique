"""Contenu du GLB embarqué (glb_atelier/atelier_modeles.glb) : visserie, plaques, cotes des segments, taille.

À relancer après outils/modeles/faire_atelier_glb.py.
"""
import os, sys, unittest
import numpy as np

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(os.path.dirname(ICI))
sys.path.insert(0, ICI)
from glbio import charger, accesseur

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
            peint = np.concatenate([p for m, p in prims if m == 'jaune_fanuc'])
            vis = np.concatenate([p for m, p in prims if m == 'vis_acier'])
            self.assertTrue((vis.min(0) >= peint.min(0) - 0.1).all() and (vis.max(0) <= peint.max(0) + 0.1).all(), seg)

    def test_plaques_et_triangles_de_danger(self):
        for robot, seg, texte in (('r6', 'seg0', '@plaque:r6'), ('r6', 'seg1', '@danger'),
                                  ('r3', 'seg0', '@plaque:r3'), ('r3', 'seg0', '@danger')):
            with self.subTest(robot=robot, texte=texte):
                self.assertTrue(any(m.startswith(f'decal|{texte}|') for m in self.noms(robot, seg)))

    def test_gorge_de_la_tige_pas_noire(self):
        # non-régression : l'occlusion cuite noircissait la gorge de la vis à billes (filets « peints » en noir)
        j, b = self.j, self.b
        for robot, seg, rmax in (('scara', 'seg4', 11.0), ('r3', 'seg3', 8.3)):
            racine = next(n for n in (j['nodes'][i] for i in j['scenes'][0]['nodes']) if n['name'] == robot)
            n = next(j['nodes'][c] for c in racine['children'] if j['nodes'][c]['name'] == seg)
            p = next(p for p in j['meshes'][n['mesh']]['primitives'] if j['materials'][p['material']]['name'].split('#')[0] == 'acier')
            P = accesseur(j, b, p['attributes']['POSITION'])
            vue = j['bufferViews'][j['accessors'][p['attributes']['_AO']]['bufferView']]      # 4e octet des normales (int8)
            ao = np.frombuffer(b, np.int8, 4 * len(P), vue.get('byteOffset', 0))[3::4] / 127
            tige = np.hypot(P[:, 0], P[:, 1]) < rmax
            with self.subTest(robot):
                self.assertGreater(tige.sum(), 500)
                self.assertGreaterEqual(float(ao[tige].min()), 0.8)

    def test_taille(self):
        self.assertLess(os.path.getsize(GLB), 24.5e6)       # cartes cuites ≈ 5,6 Mo + coordonnées : HTML ≈ 48 Mo, plafond 50 Mo


if __name__ == '__main__':
    unittest.main()
