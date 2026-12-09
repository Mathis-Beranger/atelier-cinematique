"""Tests des contrôles d'un composant (controler_composant.py) sur de petits GLB écrits à la main (sans Blender).

    outils/.venv/Scripts/python.exe -B -m unittest discover -s outils/modeles -p "test_composant*.py"
"""
import json
import os
import struct
import sys
import tempfile
import unittest

import numpy as np

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
sys.path.insert(0, os.path.join(ICI, 'blender'))
import controler_composant as cc  # noqa: E402
import spec_composant as sc  # noqa: E402

MATS = {'acier', 'polyamide'}
RACINE = [0.001, 0, 0, 0, 0, 0, -0.001, 0, 0, 0.001, 0, 0, 0, 0, 0, 1]       # colonnes : mm -> m, z en haut -> y en haut


def boite(x0, x1, y0, y1, z0, z1):
    """Pavé fermé, faces tournées vers l'extérieur."""
    V = np.array([[x, y, z] for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)], float)
    F = np.array([[0, 2, 1], [1, 2, 3], [4, 5, 6], [5, 7, 6], [0, 1, 4], [1, 5, 4],
                  [2, 6, 3], [3, 6, 7], [0, 4, 2], [2, 4, 6], [1, 3, 5], [3, 7, 5]], np.int64)
    return V, F


def fusion(*parts):
    V, F, o = [], [], 0
    for v, f in parts:
        V.append(v)
        F.append(f + o)
        o += len(v)
    return np.concatenate(V), np.concatenate(F)


def ecrire_glb(chemin, pieces, groupe='essai', racine=RACINE):
    """pieces : [(nom, V (mm, z en haut), F, matière)] sous un groupe, lui-même sous le nœud « racine »."""
    binaire = bytearray()
    j = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'buffers': [], 'bufferViews': [], 'accessors': [],
         'meshes': [], 'materials': [], 'nodes': [{'name': 'racine', 'matrix': racine, 'children': [1]},
                                                   {'name': groupe, 'children': []}]}
    mats = []

    def vue(data, cible, comp, typ, n, mn=None, mx=None):
        while len(binaire) % 4:
            binaire.append(0)
        j['bufferViews'].append({'buffer': 0, 'byteOffset': len(binaire), 'byteLength': len(data), 'target': cible})
        binaire.extend(data)
        a = {'bufferView': len(j['bufferViews']) - 1, 'componentType': comp, 'type': typ, 'count': n}
        if mn is not None:
            a['min'], a['max'] = mn, mx
        j['accessors'].append(a)
        return len(j['accessors']) - 1

    for nom, V, F, mat in pieces:
        if mat not in mats:
            mats.append(mat)
            j['materials'].append({'name': mat})
        V32 = np.asarray(V, np.float32)
        ip = vue(V32.tobytes(), 34962, 5126, 'VEC3', len(V32), V32.min(0).tolist(), V32.max(0).tolist())
        ii = vue(np.asarray(F, np.uint32).reshape(-1).tobytes(), 34963, 5125, 'SCALAR', int(np.size(F)))
        j['meshes'].append({'name': nom, 'primitives': [{'attributes': {'POSITION': ip}, 'indices': ii, 'material': mats.index(mat)}]})
        j['nodes'].append({'name': nom, 'mesh': len(j['meshes']) - 1})
        j['nodes'][1]['children'].append(len(j['nodes']) - 1)
    while len(binaire) % 4:
        binaire.append(0)
    j['buffers'].append({'byteLength': len(binaire)})
    js = json.dumps(j).encode()
    js += b' ' * (-len(js) % 4)
    with open(chemin, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(binaire)))
        f.write(struct.pack('<II', len(js), 0x4E4F534A) + js)
        f.write(struct.pack('<II', len(binaire), 0x004E4942) + bytes(binaire))


def fiche_blocs(**controle):
    """Fiche de deux pavés posés l'un sur l'autre : bloc 20 × 10 × 5, cale 4 × 4 × 2 dessus."""
    cote = lambda v: {'valeur': v, 'unite': 'mm', 'source': 'S1', 'ou': 'p. 1'}  # noqa: E731
    return sc.Fiche({
        'format': 'fiche-composant/1',
        'identite': {'cle': 'blocs', 'nom': 'essai_blocs', 'titre': 'Blocs', 'fabricant': 'Essai', 'reference': 'B', 'type': 'essai'},
        'sources': [{'id': 'S1', 'titre': 'Plan', 'editeur': 'Essai', 'nature': 'fabricant', 'url': 'https://exemple.org/p.pdf'}],
        'cotes': {'L': cote(20), 'W': cote(10), 'H': cote(5), 'c': cote(4), 'e': cote(2)},
        'groupes': [{'nom': 'essai', 'parent': None, 'role': 'ensemble'}],
        'pieces': [
            {'nom': 'bloc', 'groupe': 'essai', 'matiere': 'acier', 'matiere_source': {'source': 'S1', 'ou': 'cartouche'}, 'role': 'bloc',
             'construction': [{'boite': {'x': [0, 'L'], 'y': [0, 'W'], 'z': [0, 'H']}}]},
            {'nom': 'cale', 'groupe': 'essai', 'matiere': 'polyamide', 'matiere_source': {'source': 'S1', 'ou': 'cartouche'}, 'role': 'cale',
             'construction': [{'boite': {'x': [0, 'c'], 'y': [0, 'c'], 'z': ['H', 'H + e']}}]}],
        'controle': {'tolerance': 0.01, 'boite': {'x_min': 0, 'x_max': 'L', 'z_max': 'H + e'},
                     'mesures': [{'piece': 'bloc', 'volume': 'L * W * H'}, {'piece': 'cale', 'composantes': 1}], **controle},
        'budget': {'triangles': 100, 'piece': 50},
    }, MATS)


class Controles(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.glb = os.path.join(self.tmp.name, 'essai.glb')

    def tearDown(self):
        self.tmp.cleanup()

    def statuts(self, pieces, fiche=None, **kw):
        ecrire_glb(self.glb, pieces, **kw)
        f = fiche or fiche_blocs()
        self.assertEqual(f.erreurs, [])
        res = cc.controler(f, self.glb, None, MATS)
        return res, {(c, s): (st, d) for c, s, st, d in res['resultats']}

    def pieces_justes(self):
        return [('bloc', *boite(0, 20, 0, 10, 0, 5), 'acier'), ('cale', *boite(0, 4, 0, 4, 5, 7), 'polyamide')]

    def test_lecture(self):
        ecrire_glb(self.glb, self.pieces_justes())
        g = cc.lire_glb(self.glb)
        self.assertEqual(sorted(g['pieces']), ['bloc', 'cale'])
        self.assertTrue(np.allclose(g['pieces']['cale']['V'], boite(0, 4, 0, 4, 5, 7)[0]))
        self.assertEqual(g['pieces']['bloc']['parent'], 'essai')
        self.assertEqual(g['groupes'], {'essai': None})
        self.assertTrue(np.allclose(g['racine'], np.array(RACINE).reshape(4, 4).T))

    def test_topologie(self):
        V, F = boite(0, 2, 0, 3, 0, 4)
        t = cc.topologie(V, F)
        self.assertEqual((t['bord'], t['multiple'], t['incoherent'], t['corps']), (0, 0, 0, 1))
        self.assertAlmostEqual(t['volume'], 24)
        self.assertGreater(cc.topologie(V, F[:-1])['bord'], 0)                     # une face manque : maillage ouvert
        G = F.copy()
        G[0] = G[0, ::-1]
        self.assertGreater(cc.topologie(V, G)['incoherent'], 0)                    # une face retournée
        self.assertEqual(cc.topologie(*fusion(boite(0, 1, 0, 1, 0, 1), boite(3, 4, 0, 1, 0, 1)))['corps'], 2)

    def test_rayons(self):
        V, F = boite(0, 10, 0, 10, 0, 3)
        g = cc.grille((0, 0, 0), (10, 10, 3), 20000)
        _, r = cc.intervalles(V, F, g)
        self.assertAlmostEqual(r['volume'], 300, delta=300 * 0.01)
        self.assertEqual(r['double'], 0)
        _, r2 = cc.intervalles(*fusion((V, F), boite(5, 15, 0, 10, 0, 3)), cc.grille((0, 0, 0), (15, 10, 3), 20000))
        self.assertAlmostEqual(r2['double'], 150, delta=150 * 0.03)                # deux coques qui se chevauchent

    def test_tout_juste(self):
        res, S = self.statuts(self.pieces_justes())
        self.assertTrue(res['verdict'], [r for r in res['resultats'] if r[2] != cc.OK])
        self.assertEqual(S[('cotes', 'bloc : volume = L * W * H')][0], cc.OK)
        self.assertEqual(S[('interférences', 'entre pièces')][0], cc.OK)          # contact plan sans recouvrement
        self.assertEqual(res['triangles'], 24)

    def test_interference(self):
        P = self.pieces_justes()
        P[1] = ('cale', *boite(0, 4, 0, 4, 3, 7), 'polyamide')                    # cale enfoncée de 2 mm dans le bloc
        res, S = self.statuts(P, fiche_blocs(boite={'x_min': 0}))
        self.assertFalse(res['verdict'])
        st, det = S[('interférences', 'bloc / cale')]
        self.assertEqual(st, cc.ECH)
        self.assertIn('mm³ en commun', det)
        res, S = self.statuts(P, fiche_blocs(boite={'x_min': 0}, contacts_serres=[['cale', 'bloc']]))
        self.assertEqual(S[('interférences', 'bloc / cale')][0], cc.OK)            # contact serré déclaré (frettage)

    def test_auto_intersection(self):
        P = self.pieces_justes()
        P[0] = ('bloc', *fusion(boite(0, 20, 0, 10, 0, 5), boite(10, 20, 0, 10, 0, 5)), 'acier')
        res, S = self.statuts(P)
        self.assertEqual(S[('maillage', 'bloc sans auto-intersection')][0], cc.ECH)

    def test_maillage_ouvert(self):
        P = self.pieces_justes()
        V, F = boite(0, 20, 0, 10, 0, 5)
        P[0] = ('bloc', V, F[:-2], 'acier')
        res, S = self.statuts(P)
        self.assertEqual(S[('maillage', 'bloc fermée')][0], cc.ECH)

    def test_cotes_fausses(self):
        P = self.pieces_justes()
        P[0] = ('bloc', *boite(0, 21, 0, 10, 0, 5), 'acier')
        res, S = self.statuts(P)
        self.assertEqual(S[('cotes', 'ensemble : x_max = L')][0], cc.ECH)
        self.assertEqual(S[('cotes', 'bloc : volume = L * W * H')][0], cc.ECH)

    def test_matiere_et_structure(self):
        P = self.pieces_justes()
        P[1] = ('cale', P[1][1], P[1][2], 'acier')
        res, S = self.statuts(P)
        self.assertEqual(S[('matières', 'une matière de MAT par pièce')][0], cc.ECH)
        res, S = self.statuts(self.pieces_justes()[:1])
        self.assertIn('manquantes : cale', S[('structure', 'pièces')][1])
        res, S = self.statuts(self.pieces_justes(), racine=[1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
        self.assertEqual(S[('structure', 'nœud racine')][0], cc.ECH)

    def test_budget(self):
        P = self.pieces_justes()
        V, F = boite(0, 20, 0, 10, 0, 5)
        P[0] = ('bloc', *fusion(*[(V, F)] * 5), 'acier')                          # 60 triangles > 50 par pièce
        res, S = self.statuts(P)
        self.assertEqual(S[('budget', 'bloc')][0], cc.ECH)

    def test_rapport_et_comparaison(self):
        ecrire_glb(self.glb, self.pieces_justes())
        f = fiche_blocs()
        res = cc.controler(f, self.glb, None, MATS)
        md = cc.rapport_md(f, res, self.glb)
        self.assertIn('**Verdict : OK**', md)
        self.assertIn('| `L` | 20 | mm |', md)
        autre = os.path.join(self.tmp.name, 'autre.glb')
        P = self.pieces_justes()
        P[0] = ('bloc', *boite(0, 20.5, 0, 10, 0, 5), 'acier')
        ecrire_glb(autre, P)
        self.assertIn('| bloc | 0,5 |', cc.comparer(self.glb, autre))


if __name__ == '__main__':
    unittest.main()
