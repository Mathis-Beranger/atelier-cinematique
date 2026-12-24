"""Construction du site (outils/construire.py) : chaque fichier de données a dans son adresse l'empreinte de son contenu ; le fichier autonome n'a pas d'adresse.

    outils/.venv/Scripts/python.exe -m unittest discover -s outils -p test_construire.py
"""
import hashlib, json, os, re, sys, tempfile, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import construire  # noqa: E402


def sommaire(site):
    ligne, _, copies = construire.donnees(site)
    return json.loads(ligne[len('window.DONNEES = '):-2].replace('<\\/', '</')), copies


class Empreintes(unittest.TestCase):
    @unittest.skipUnless(os.path.isfile(os.path.join(construire.SITE, 'sommaire.json')), 'glb_site/ absent')
    def test_site_chaque_adresse_suit_le_contenu(self):
        D, copies = sommaire(True); L = [f['url'] for f in D['fichiers'].values()] + [c['url'] for c in D.get('matieres', {}).get('cartes', {}).values()]
        source = {but: src for src, but in copies}; self.assertGreater(len(L), 50)
        self.assertEqual({u.split('?')[0] for u in L}, set(source))      # l'empreinte n'est que dans l'adresse : les fichiers gardent leur nom
        for u in L:
            nom, v = u.split('?v=')
            with open(source[nom], 'rb') as f: self.assertEqual(v, hashlib.sha256(f.read()).hexdigest()[:10], nom)
        self.assertTrue(all(k == f['url'].split('?')[0] for k, f in D['fichiers'].items()))      # les noms du sommaire ne changent pas

    def test_un_fichier_change_change_d_adresse(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, 'r6.glb'); V = []
            for t in (b'un', b'deux', b'un'):
                with open(p, 'wb') as f: f.write(t)
                V.append(construire.empreinte(p))
        self.assertNotEqual(V[0], V[1]); self.assertEqual(V[0], V[2])

    def test_fichier_autonome_sans_adresse(self):
        D, _ = sommaire(False); self.assertTrue(all('url' not in f and 'b64' in f for f in D['fichiers'].values()))


class PagesWiki(unittest.TestCase):
    PAGES = ['correcteur-pid.html', 'moteur-asynchrone.html', 'os-temps-reel.html', 'ros2.html', 'systemes-communication.html']      # adresses données dans le wiki de la promo : ne changent plus

    def test_copiees_telles_quelles_dans_wiki(self):
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(os.path.join(d, 'wiki')); open(os.path.join(d, 'wiki', 'ancienne.html'), 'w').close()
            self.assertEqual([f for f, _ in construire.pages_wiki(d)], self.PAGES); self.assertEqual(sorted(os.listdir(os.path.join(d, 'wiki'))), self.PAGES)
            for f in self.PAGES:
                with open(os.path.join(d, 'wiki', f), 'rb') as a, open(os.path.join(construire.WIKI, f), 'rb') as b: self.assertEqual(a.read(), b.read(), f)

    def test_rien_d_autre_a_charger(self):
        for f in self.PAGES:
            with open(os.path.join(construire.WIKI, f), encoding='utf-8') as h: t = h.read()
            self.assertEqual(re.findall(r'<(?:script|img|link|iframe|source)\b[^>]*\b(?:src|href)="(?!data:|#)[^"]*"', t), [], f)


if __name__ == '__main__':
    unittest.main()
