"""Tests de la fiche de composant (blender/spec_composant.py) : évaluateur sûr, géométrie des profils, validation.

    outils/.venv/Scripts/python.exe -B -m unittest discover -s outils/modeles -p "test_composant*.py"
"""
import copy
import glob
import math
import os
import sys
import unittest

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
sys.path.insert(0, os.path.join(ICI, 'blender'))
import spec_composant as sc  # noqa: E402

MATS = {'acier', 'acier_rectifie', 'polyamide', 'caoutchouc'}


def fiche_min():
    """Plus petite fiche valide : un disque percé, toutes les cotes sourcées ou déduites."""
    return {
        'format': 'fiche-composant/1',
        'identite': {'cle': 'essai', 'nom': 'essai_disque', 'titre': 'Disque d’essai', 'fabricant': 'Essai', 'reference': 'D-1',
                     'type': 'disque percé'},
        'sources': [{'id': 'S1', 'titre': 'Plan coté', 'editeur': 'Essai', 'nature': 'fabricant', 'url': 'https://exemple.org/plan.pdf'}],
        'cotes': {
            'D': {'valeur': 40, 'unite': 'mm', 'source': 'S1', 'ou': 'p. 1, figure 1'},
            'di': {'valeur': 12, 'unite': 'mm', 'source': 'S1', 'ou': 'p. 1, figure 1'},
            'H': {'valeur': 10, 'unite': 'mm', 'source': 'S1', 'ou': 'p. 1, figure 1'},
            'dt': {'valeur': 4.5, 'unite': 'mm', 'source': 'S1', 'ou': 'p. 1, figure 1'},
            'P': {'valeur': 28, 'unite': 'mm', 'source': 'S1', 'ou': 'p. 1, figure 1 (cercle des trous)'},
            'R': {'expr': 'D / 2', 'unite': 'mm', 'source': 'S1', 'ou': 'rayon extérieur D / 2'},
            'ch': {'valeur': 0.5, 'unite': 'mm', 'deduite': 'casse-arête non coté sur le plan'},
        },
        'groupes': [{'nom': 'essai', 'parent': None, 'role': 'ensemble'}],
        'pieces': [{'nom': 'disque', 'groupe': 'essai', 'matiere': 'acier', 'matiere_source': {'source': 'S1', 'ou': 'p. 1, cartouche'},
                    'role': 'disque φ{D} × {H}', 'animation': 'out', 'eclate': [1.5],
                    'construction': [
                        {'revolution': {'profil': [['di / 2', 0], ['R', 0, {'chanfrein': 'ch'}], ['R', 'H', {'chanfrein': 'ch'}], ['di / 2', 'H']]}},
                        {'percer': [{'trou': {'d': 'dt', 'z': [0, 'H'], 'centre': ['P / 2', 0]}}]}]}],
    }


def valider(data, mats=MATS):
    return sc.Fiche(data, mats)


def erreurs(data, mats=MATS):
    return ' | '.join(valider(data, mats).erreurs)


class Evaluateur(unittest.TestCase):
    def test_arithmetique_et_fonctions(self):
        self.assertEqual(sc.evaluer('2 * (3 + 4)'), 14.0)
        self.assertAlmostEqual(sc.evaluer('sqrt(a) + pi', {'a': 9}), 3 + math.pi)
        self.assertAlmostEqual(sc.evaluer('cos(radians(60)) * b', {'b': 4}), 2.0)
        self.assertEqual(sc.evaluer('-a // 2 + a % 3', {'a': 7}), -4 + 1)
        self.assertEqual(sc.evaluer(5), 5.0)
        self.assertEqual(sc.evaluer('max(a, 3, 2)', {'a': 1}), 3.0)

    def test_refus(self):
        for expr in ("__import__('os')", 'a.real', '(1).__class__', 'x[0]', "'texte'", 'lambda: 1', '[1, 2]', '1 if a else 2',
                     'a < b', "open('f')", 'sqrt(x=4)', 'a = 1', '2 ** 1000', '1 / 0', 'True', 'f(2)', 'math.pi', 'a' * 500,
                     'sqrt(-1)', '(-8) ** 0.5', ''):
            with self.subTest(expr=expr), self.assertRaises(sc.ErreurFiche):
                sc.evaluer(expr, {'a': 1, 'b': 2, 'x': 3})
        for x in (True, float('nan'), float('inf'), None, [1], {'a': 1}):
            with self.subTest(x=x), self.assertRaises(sc.ErreurFiche):
                sc.evaluer(x)

    def test_noms_sans_les_fonctions(self):
        self.assertEqual(sc.noms('sqrt(a) + b * pi - cos(radians(c))'), {'a', 'b', 'c'})
        self.assertEqual(sc.noms(3.5), set())

    def test_litteraux(self):
        self.assertEqual(sorted(sc.litteraux('a * 2 + 3.5')), [2.0, 3.5])
        self.assertEqual(sc.litteraux(7), [7.0])

    def test_nombre_fr(self):
        self.assertEqual(sc.nombre_fr(3.50), '3,5')
        self.assertEqual(sc.nombre_fr(95.0), '95')
        self.assertEqual(sc.nombre_fr(40.3, 0), '40')
        self.assertEqual(sc.nombre_fr(-2.25), '−2,25')
        self.assertEqual(sc.nombre_fr(-0.0001), '0')
        self.assertEqual(sc.nombre_fr(0.0000185, 4, significatifs=True), '0,0000185')   # inertie en kg·m²
        self.assertEqual(sc.nombre_fr(0.00001, 4, significatifs=True), '0,00001')
        self.assertEqual(sc.nombre_fr(2.5, 4, significatifs=True), '2,5')


class Geometrie(unittest.TestCase):
    def setUp(self):
        self.f = valider(fiche_min())

    def test_segments_auto(self):
        for r in (0.01, 1, 2.25, 17.5, 33, 47.5, 150):
            n = sc.segments_auto(r, 0.02)
            self.assertEqual(n % 4, 0)
            self.assertGreaterEqual(n, 12)
            if r > 0.02:
                self.assertLessEqual(r * (1 - math.cos(math.pi / n)), 0.02 + 1e-12)
        self.assertLessEqual(sc.segments_auto(10), sc.segments_auto(40))

    def test_chanfrein(self):
        P = self.f.trace([[0, 0], [10, 0, {'chanfrein': 1}], [10, 10], [0, 10]], 't')
        self.assertEqual(len(P), 5)
        self.assertIn((9.0, 0.0), [tuple(round(c, 9) for c in p) for p in P])
        self.assertIn((10.0, 1.0), [tuple(round(c, 9) for c in p) for p in P])
        self.assertAlmostEqual(sc.aire(P), 100 - 0.5)

    def test_conge(self):
        P = self.f.trace([[0, 0], [10, 0, {'conge': 2}], [10, 10], [0, 10]], 't', corde=0.001)
        arc = [p for p in P if 8 - 1e-9 <= p[0] <= 10 + 1e-9 and p[1] <= 2 + 1e-9]
        self.assertGreater(len(arc), 5)
        for p in arc:
            self.assertAlmostEqual(math.dist(p, (8, 2)), 2, places=9)
        self.assertAlmostEqual(sc.aire(P), 100 - (4 - math.pi), places=2)

    def test_contours_refuses(self):
        cas = {'recoupe': [[0, 0], [10, 10], [10, 0], [0, 10]],
               'aire nulle': [[0, 0], [5, 0], [10, 0]],
               'chanfrein trop grand': [[0, 0], [10, 0, {'chanfrein': 11}], [10, 10], [0, 10]],
               'deux points': [[0, 0], [1, 1]]}
        for nom, pts in cas.items():
            with self.subTest(nom), self.assertRaises(sc.ErreurFiche):
                self.f.trace(pts, 't')

    def test_profil_oriente(self):
        r = self.f.forme({'revolution': {'profil': [[1, 0], [1, 2], [3, 2], [3, 0]]}}, 'p')      # sens horaire
        self.assertGreater(sc.aire(r['profil']), 0)
        with self.assertRaises(sc.ErreurFiche):
            self.f.forme({'revolution': {'profil': [[-1, 0], [3, 0], [3, 2]]}}, 'p')

    def test_motif_et_transformer(self):
        m = self.f.forme({'motif': {'forme': {'cylindre': {'r': 1, 'z': [0, 2]}}, 'nombre': 4, 'rayon': 10}}, 'm')
        self.assertEqual(m['type'], 'fusion')
        self.assertEqual(len(m['formes']), 4)
        t = self.f.forme({'transformer': {'forme': {'cylindre': {'r': 1, 'z': [0, 2]}}, 'rotation': [{'axe': 'y', 'angle': 90}],
                                          'translation': [0, 0, 5]}}, 't')
        V = sc.appliquer(t['M'], [[0, 0, 2]])
        self.assertTrue(all(abs(a - b) < 1e-9 for a, b in zip(V[0], (2, 0, 5))))


class Validation(unittest.TestCase):
    def test_fiche_minimale(self):
        f = valider(fiche_min())
        self.assertEqual(f.erreurs, [])
        self.assertEqual(f.avertissements, [])
        self.assertEqual(f.cotes['R'], 20)
        self.assertEqual(f.pieces[0]['role'], 'disque φ40 × 10')
        self.assertEqual([o['op'] for o in f.pieces[0]['ops']], ['forme', 'percer'])
        self.assertEqual(f.resume_sources()[:2], (6, 1))
        self.assertEqual(f.eclate_mm(), {'disque': 1.5 * 10 * 2.0})

    def mod(self, fn):
        d = fiche_min()
        fn(d)
        return erreurs(d)

    def test_cote_sans_source(self):
        self.assertIn('sans source ni justification', self.mod(lambda d: d['cotes']['H'].pop('source')))

    def test_cote_justification_courte(self):
        self.assertIn('justification trop courte', self.mod(lambda d: d['cotes']['ch'].update(deduite='à vue')))

    def test_cote_source_et_deduite(self):
        self.assertIn('pas les deux', self.mod(lambda d: d['cotes']['H'].update(deduite='estimée sur la figure 2')))

    def test_cote_source_inconnue_ou_sans_emplacement(self):
        self.assertIn('source inconnue', self.mod(lambda d: d['cotes']['H'].update(source='S9')))
        self.assertIn('préciser où', self.mod(lambda d: d['cotes']['H'].pop('ou')))

    def test_cote_valeur_et_expr(self):
        self.assertIn('l’un des deux', self.mod(lambda d: d['cotes']['H'].update(expr='D / 4')))

    def test_cote_unite(self):
        self.assertIn('unité', self.mod(lambda d: d['cotes']['H'].update(unite='pouces')))

    def test_cotes_ordre_libre_et_cycles(self):
        def avant(d):
            d['cotes'] = {'k': {'expr': 'R / 2', 'unite': 'mm', 'deduite': 'moitié du rayon, pour le test'}, **d['cotes']}
        self.assertEqual(self.mod(avant), '')

        def cycle(d):
            d['cotes']['a'] = {'expr': 'b + 1', 'unite': 'mm', 'deduite': 'cycle volontaire du test'}
            d['cotes']['b'] = {'expr': 'a - 1', 'unite': 'mm', 'deduite': 'cycle volontaire du test'}
        self.assertIn('circulaire', self.mod(cycle))
        self.assertIn('cote inconnue « Q »', self.mod(lambda d: d['cotes'].update(
            a={'expr': 'Q * 2', 'unite': 'mm', 'deduite': 'nom inconnu volontaire'})))
        self.assertIn('nom de cote invalide', self.mod(lambda d: d['cotes'].update(
            sqrt={'valeur': 1, 'unite': 'mm', 'deduite': 'nom réservé volontaire'})))

    def test_sources(self):
        self.assertIn('nature « forum » refusée', self.mod(lambda d: d['sources'][0].update(nature='forum')))
        self.assertIn('url), fichier ou numéro de document', self.mod(lambda d: d['sources'][0].pop('url')))
        self.assertIn('http(s)', self.mod(lambda d: d['sources'][0].update(url='ftp://x')))
        self.assertIn('liste non vide', self.mod(lambda d: d.update(sources=[])))

    def test_source_par_numero_de_document(self):
        # manuel remis par le fabricant à ses clients : cité par son numéro, sans adresse
        def sans_url(d):
            d['sources'][0].pop('url')
            d['sources'][0]['document'] = 'B-65302EN/01'
        self.assertEqual(self.mod(sans_url), '')
        def article(d):
            sans_url(d)
            d['sources'][0]['nature'] = 'article'
        self.assertIn('réservé à une source de nature « fabricant »', self.mod(article))
        def vide(d):
            sans_url(d)
            d['sources'][0]['document'] = ' '
        self.assertIn('numéro de document du fabricant attendu', self.mod(vide))

    def test_matiere(self):
        self.assertIn('inconnue de MAT', self.mod(lambda d: d['pieces'][0].update(matiere='titane_dore')))
        self.assertIn('« matiere_source » manquante', self.mod(lambda d: d['pieces'][0].pop('matiere_source')))
        self.assertIn('matière sans source', self.mod(lambda d: d['pieces'][0].update(matiere_source={})))

    def test_pieces_et_groupes(self):
        def double(d):
            d['pieces'].append(copy.deepcopy(d['pieces'][0]))
        self.assertIn('en double', self.mod(double))
        self.assertIn('_<chiffres>', self.mod(lambda d: d['pieces'][0].update(nom='disque_2')))
        self.assertIn('groupe « ailleurs » inconnu', self.mod(lambda d: d['pieces'][0].update(groupe='ailleurs')))
        self.assertIn('animation « tourne » inconnue', self.mod(lambda d: d['pieces'][0].update(animation='tourne')))
        self.assertIn('parent « x » inconnu', self.mod(lambda d: d['groupes'].append({'nom': 'g2', 'parent': 'x', 'role': 'r'})))
        self.assertIn('nom de groupe invalide', self.mod(lambda d: d['groupes'][0].update(nom='racine')))

    def test_operations(self):
        self.assertIn('forme « cube » inconnue', self.mod(lambda d: d['pieces'][0]['construction'].__setitem__(0, {'cube': {'a': 1}})))
        self.assertIn('opération « fraiser » inconnue', self.mod(lambda d: d['pieces'][0]['construction'].append({'fraiser': {}})))
        self.assertIn('solveur', self.mod(lambda d: d['pieces'][0]['construction'][1].update(solveur='RAPIDE')))
        self.assertIn('clé inconnue « rayon »', self.mod(lambda d: d['pieces'][0]['construction'][1]['percer'][0]['trou'].update(rayon=2)))
        self.assertIn('rmax', self.mod(lambda d: d['pieces'][0]['construction'].append({'deformer': {'d': 'ch', 'rmin': 'di'}})))

    def test_valeur_en_clair_signalee(self):
        d = fiche_min()
        d['pieces'][0]['construction'][1]['percer'][0]['trou']['d'] = 4.5
        f = valider(d)
        self.assertEqual(f.erreurs, [])
        self.assertTrue(any('écrite en clair 4,5' in a for a in f.avertissements))

    def test_format_et_identite(self):
        self.assertIn('format', self.mod(lambda d: d.update(format='autre/2')))
        self.assertIn('identite.nom', self.mod(lambda d: d['identite'].update(nom='Disque Essai')))
        self.assertEqual(sc.Fiche([], MATS).erreurs, ['la fiche doit être un objet JSON'])

    def test_coherence(self):
        d = fiche_min()
        d['coherence'] = [{'titre': 'R = D / 2', 'a': 'R', 'b': 'D / 2', 'tol': 0},
                          {'titre': 'H ≤ R', 'a': 'H', 'b': 'R', 'tol': 0, 'comparaison': 'inferieur'},
                          {'titre': 'H ≈ D à 10 %', 'a': 'H', 'b': 'D', 'tol': 0.1, 'relative': True}]
        f = valider(d)
        self.assertEqual(f.erreurs, [])
        self.assertEqual([c['ok'] for c in f.coherence], [True, True, False])
        self.assertAlmostEqual(f.coherence[2]['ecart'], 0.75)

    def test_texte_mal_forme(self):
        self.assertIn('nom inconnu « Z »', self.mod(lambda d: d['pieces'][0].update(role='disque {Z}')))


class FichesDuDepot(unittest.TestCase):
    """Les fiches de outils/modeles/specs/ passent la validation sans erreur ni valeur écrite en clair, cohérences vérifiées."""

    def test_fiches(self):
        from interieurs_proceduraux import MAT
        L = sorted(glob.glob(os.path.join(ICI, 'specs', '*.json')))
        self.assertTrue(L)
        for chemin in L:
            with self.subTest(os.path.basename(chemin)):
                f = sc.charger(chemin, MAT)
                self.assertEqual([a for a in f.avertissements if 'écrite en clair' in a], [])
                self.assertTrue(all(c['ok'] for c in f.coherence), [c for c in f.coherence if not c['ok']])
                n_src, n_ded, _ = f.resume_sources()
                self.assertGreater(n_src, 0)
                self.assertEqual(n_src + n_ded, len(f.cotes))

    def test_ru66(self):
        from interieurs_proceduraux import MAT
        f = sc.charger(os.path.join(ICI, 'specs', 'roulement_rouleaux_croises_thk_ru66.json'), MAT)
        c = f.cotes
        self.assertEqual((c['d'], c['D'], c['dp'], c['B']), (35, 95, 66, 15))           # THK A18-22, ligne RU 66
        self.assertEqual(c['Z'] % 2, 0)                                                   # rouleaux croisés : nombre pair
        self.assertLess(abs(c['C0_eq3'] / c['C0'] - 1), 0.06)                             # ISO 76 (A1, éq. 3)
        self.assertEqual(f.cotes_info['D']['source'], 'T1')


if __name__ == '__main__':
    unittest.main()
