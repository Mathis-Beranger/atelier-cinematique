"""Écorché vivant dans Chromium : reconstruit le HTML puis mesure, dans la page, les rotations des pièces en prise.

Playwright n'est pas dans outils/.venv : le navigateur est piloté par le Python du système, comme test_scene_robots.py.
"""
import json, os, shutil, subprocess, unittest

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)
PY = ['py', '-3.12'] if shutil.which('py') else ['python3']

PREPARE = """
tourShow(-1);
window.E = {
  // angle (degrés) de la pièce nommée à la posture q, après mise à jour de l'écorché
  tous(id, q) { const K = byId[id].kit; ecorcheAnime(K, q); return K.spin.filter(s => s.nom).map(s => [s.nom, s.o.rotation[s.axe || 'z'] / DEG, s.o.position.toArray()]); },
  zero: id => byId[id].joints.map(() => 0),
  un(id, i, d) { const q = E.zero(id); q[i] = d; return q; },
  // rotation d'une pièce exprimée dans le repère du robot (projection sur l'axe de la pièce à la posture zéro)
  monde(id, nom, q) { const K = byId[id].kit; byId[id].body.set(E.zero(id)); byId[id].g3.updateMatrixWorld(true); ecorcheAnime(K, q);
    return K.spin.filter(s => s.nom === nom).map(s => { const p = s.o.parent.getWorldQuaternion(new THREE.Quaternion()), a = new THREE.Vector3(s.axe === 'x' ? 1 : 0, s.axe === 'y' ? 1 : 0, (s.axe || 'z') === 'z' ? 1 : 0);
      if (s.o.rotation.order === 'ZYX') a.applyAxisAngle(new THREE.Vector3(0, 0, 1), s.o.rotation.z); a.applyQuaternion(p);
      return { v: a.multiplyScalar(s.o.rotation[s.axe || 'z'] / DEG).toArray() }; }); },
};
"""

CONTROLES = {
    'noms': "(() => Object.fromEntries(ROBOTS.map(R => [R.id, R.kit.spin.map(s => s.nom || null)])))()",
    # chaque articulation tournée seule de 1° : angle de chaque pièce nommée
    'unitaire': "(() => Object.fromEntries(ROBOTS.map(R => [R.id, R.joints.map((j, i) => E.tous(R.id, E.un(R.id, i, 1)))])))()",
    # pire cas : tous les axes à vmax pendant une image à 30 images/s ; les lois sont linéaires, on somme les valeurs absolues
    'strobo': """(() => Object.fromEntries(ROBOTS.map(R => { const somme = {}; R.joints.forEach((j, i) => {
        const K = R.kit; ecorcheAnime(K, E.un(R.id, i, R.vmax[i] / 30));
        K.spin.forEach((s, n) => { if (s.o) somme[n] = (somme[n] || 0) + Math.abs(s.o.rotation[s.axe || 'z']) / DEG; }); });
        const parNom = {}; R.kit.spin.forEach((s, n) => { if (s.o) { const k = s.nom || '-'; parNom[k] = Math.max(parNom[k] || 0, somme[n]); } });
        return [R.id, parNom]; })))()""",
    'delta_monde': "(() => [0, 1, 2].map(i => ({ moteur: E.monde('delta', 'bloc.in', E.un('delta', i, 10)), inter: E.monde('delta', 'bloc.inter', E.un('delta', i, 10)), sortie: E.monde('delta', 'bloc.out', E.un('delta', i, 10)) })))()",
    'bloc': "(() => ({ Z1: MECA.bloc.Z1, Z2: MECA.bloc.Z2, Z3: MECA.bloc.Z3, Z4: MECA.bloc.Z4, N: MECA.bloc.N, vmax: byId.delta.vmax[0] }))()",
    'r2_monde': "(() => [0, 1].map(i => ({ rotor: E.monde('r2', 'servo.rotor', E.un('r2', i, 10)), onde: E.monde('r2', 'hd.onde', E.un('r2', i, 10)), sortie: E.monde('r2', 'hd.sortie', E.un('r2', i, 10)) })))()",
    # repères du dos des courroies : avance par image au pire cas, rapportée à leur espacement (au-delà d'un quart, ils sembleraient reculer)
    'strobo_courroies': """(() => ['r6', 'scara'].flatMap(id => { const R = byId[id]; return R.kit.courroies.filter(c => c.repere).map(c => {
        const d = R.joints.reduce((t, j, i) => t + Math.abs(c.avance(E.un(id, i, R.vmax[i] / 30))), 0); return [id, d / (c.L / c.marques.count)]; }); }))()""",
    # courroies : déplacement d'une marque le long du tracé pour une petite rotation
    'courroies': """(() => ['r6', 'scara'].map(id => { const K = byId[id].kit, q = E.zero(id), i = id === 'r6' ? 5 : 3;
        const lire = () => K.courroies.map(c => { const m = new THREE.Matrix4(); c.marques.getMatrixAt(0, m); return new THREE.Vector3().setFromMatrixPosition(m).toArray(); });
        ecorcheAnime(K, q); const a = lire(); q[i] = 1; ecorcheAnime(K, q); const b = lire();
        return K.courroies.map((c, n) => ({ id, chemin: Math.hypot(...a[n].map((x, k) => x - b[n][k])), attendu: Math.abs(c.avance(q)) * c.rayon })); }))()""",
    # hors écorché, une image de la scène ne touche à rien ; en écorché, si
    'hors_ecorche': """(async () => { const out = {}; for (const id of ['r2', 'r3', 'scara', 'r6', 'delta']) {
        selectRobot(id); const R = byId[id], lire = () => JSON.stringify(R.kit.spin.filter(s => s.o).map(s => [s.o.rotation.x, s.o.rotation.y, s.o.rotation.z]));
        const bouge = async () => { const q = R.q.slice(); q[0] += 7; R.q = q; await new Promise(r => setTimeout(r, 700)); };
        ecorche = false; await new Promise(r => setTimeout(r, 200)); const a = lire(); await bouge(); const b = lire();
        ecorche = true; await bouge(); const c = lire(); ecorche = false; out[id] = [a === b, b !== c]; } return out; })()""",
    # la géométrie n'est pas recréée d'une image à l'autre
    'geometries': """(async () => { selectRobot('r6'); ecorche = true; await new Promise(r => setTimeout(r, 800)); const n = T.renderer.info.memory.geometries;
        for (let i = 0; i < 6; i++) { const q = byId.r6.q.slice(); q[5] += 9; q[4] += 3; byId.r6.q = q; await new Promise(r => setTimeout(r, 120)); }
        const m = T.renderer.info.memory.geometries; ecorche = false; return [n, m]; })()""",
}

PILOTE = r"""
import json, sys
from playwright.sync_api import sync_playwright
data = json.loads(sys.stdin.read())
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] if sys.platform == 'win32' else [])
    pg = b.new_page(viewport={'width': 1200, 'height': 800})
    erreurs = []
    pg.on('pageerror', lambda e: erreurs.append(str(e)))
    pg.on('console', lambda m: erreurs.append(m.text[:300]) if m.type == 'error' else None)
    pg.goto(sys.argv[1]); pg.wait_for_function('() => typeof T !== "undefined" && T.ok', timeout=60000)
    pg.wait_for_function('() => window.atelierCalme !== false', timeout=120000)      # les 5 robots sont construits (les autres que celui de départ le sont en tâche de fond)
    pg.evaluate('() => {' + data['prepare'] + '}')
    out = {}
    for nom, js in data['controles'].items():
        try:
            out[nom] = pg.evaluate(js)
        except Exception as e:
            out[nom] = {'erreur': str(e)[:600]}
    out['erreurs_console'] = erreurs
    b.close()
print('@@' + json.dumps(out))
"""


class Scene(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if subprocess.run(PY + ['-c', 'import playwright'], capture_output=True).returncode:
            raise unittest.SkipTest('pas de Playwright sur ce poste')
        subprocess.run(PY + [os.path.join(RACINE, 'outils', 'construire.py')], check=True, capture_output=True)
        url = 'file:///' + os.path.join(RACINE, 'atelier_autonome.html').replace(os.sep, '/').lstrip('/')
        r = subprocess.run(PY + ['-X', 'utf8', '-c', PILOTE, url], input=json.dumps({'prepare': PREPARE, 'controles': CONTROLES}),
                           capture_output=True, text=True, encoding='utf-8', timeout=240)
        ligne = next((l for l in r.stdout.splitlines() if l.startswith('@@')), None)
        if ligne is None:
            raise AssertionError('pas de résultat du navigateur :\n' + r.stdout[-2000:] + r.stderr[-2000:])
        cls.out = json.loads(ligne[2:])

    def val(self, nom):
        v = self.out[nom]
        if isinstance(v, dict) and 'erreur' in v:
            self.fail(v['erreur'])
        return v

    def piece(self, robot, axe, nom):
        """Angles (degrés) des pièces `nom` quand l'axe `axe` tourne seul de 1°."""
        v = [a for n, a, _ in self.val('unitaire')[robot][axe] if n == nom]
        self.assertTrue(v, f'pas de pièce {nom} sur {robot}')
        return v

    def test_AucuneErreurConsole(self):
        self.assertEqual(self.out['erreurs_console'], [])

    def test_CinqRobots_RotorEtReducteurNommes(self):
        noms = self.val('noms')
        # réducteur harmonique CSF-20 (Blender) : la bride et la bague intérieure du roulement de sortie tournent avec la sortie ;
        # la denture, la graisse de ses creux (profil « S », 2026-12-09) et la jupe de la flexspline se déforment (hd.flexspline) ;
        # visserie et joints ne vont qu'à l'inspecteur.
        # Depuis le 2026-12-09, la bague extérieure du roulement souple est à part (hd.bague_souple) : frettée dans la flexspline, elle prend
        # l'ellipse mais sa matière suit la sortie ; le reste du générateur d'onde (came, bague intérieure, moyeu) tourne avec l'entrée.
        for robot, n in (('r2', 2), ('r3', 3), ('scara', 2), ('r6', 6)):
            self.assertEqual(noms[robot].count('hd.sortie'), 2 * n, robot)
            self.assertEqual(noms[robot].count('hd.flexspline'), 3 * n, robot)
            self.assertEqual(noms[robot].count('hd.bague_souple'), n, robot)
            for nom in ('servo.rotor', 'hd.onde'):
                self.assertEqual(noms[robot].count(nom), n, (robot, nom))
        # Delta (2026-12-11) : trois blocs moteur + réducteur ABB, chacun avec ses trois arbres (moteur, intermédiaire, sortie) ; plus de RV ni de
        # servomoteur séparé
        for nom in ('bloc.in', 'bloc.inter', 'bloc.out'):
            n = noms['delta'].count(nom)
            self.assertTrue(n >= 3 and n % 3 == 0, (nom, n))
        for nom in noms['delta']:
            self.assertFalse(nom and nom.startswith(('rv.', 'servo.')), nom)

    def test_HarmonicDrive_GenerateurInverseDeLaSortie_RotorSolidaire(self):
        for i, v in enumerate(self.val('r2_monde')):
            rotor, onde, sortie = v['rotor'][i]['v'], v['onde'][i]['v'], v['sortie'][i * len(v['sortie']) // 2]['v']
            for k in range(3):
                self.assertAlmostEqual(rotor[k], onde[k], places=6)
                self.assertAlmostEqual(onde[k], -8 * sortie[k], places=6)
            self.assertAlmostEqual(sortie[2], 10, places=6)       # la sortie tourne comme l'articulation (axe +z)

    def test_BlocABB_MoteurDansLeSensDeLaSortie_IntermediaireEnSensInverse(self):
        # deux engrènements extérieurs, aux rapports vrais des dents : Z1 / Z2 relevés dans le manuel d'ABB, Z3 / Z4 déduits (MECA.bloc)
        B = self.val('bloc')
        self.assertAlmostEqual(B['N'], B['Z2'] / B['Z1'] * B['Z4'] / B['Z3'], places=9)
        for i, v in enumerate(self.val('delta_monde')):
            moteur, inter, sortie = (v[k][i * len(v[k]) // 3]['v'] for k in ('moteur', 'inter', 'sortie'))
            self.assertAlmostEqual(sum(x * x for x in sortie) ** 0.5, 10, places=6)       # la sortie tourne comme le bras
            for k in range(3):
                self.assertAlmostEqual(moteur[k], B['N'] * sortie[k], places=6)
                self.assertAlmostEqual(inter[k], -B['Z4'] / B['Z3'] * sortie[k], places=6)

    def test_BlocABB_LesTroisArbresDuMemeBlocSeulsTournent(self):
        for i in range(3):
            pieces = self.val('unitaire')['delta'][i]
            for nom in ('bloc.in', 'bloc.inter', 'bloc.out'):
                angles = [a for n, a, _ in pieces if n == nom]
                mobiles = [a for a in angles if abs(a) > 1e-9]
                self.assertEqual(len(mobiles) * 3, len(angles), (i, nom))                 # un bloc sur trois, celui du bras tourné
                self.assertTrue(all(abs(a - mobiles[0]) < 1e-9 for a in mobiles), (i, nom))

    def test_Axe6_CourroieEtCouplesConiques_RapportsDesDents(self):
        # moteur 6 → renvoi conique 1:1 → arbre de renvoi → courroie 16/35 (joue +y) → arbre de l'axe 5 et roue de 28 dents → pignon de sortie de 13 dents
        for axe in (4, 5):
            m, p = self.piece('r6', axe, 'courroie6.motrice')[0], self.piece('r6', axe, 'courroie6.menee')[0]
            self.assertAlmostEqual(m * 16, p * 35, places=6)
            pin, rr = self.piece('r6', axe, 'conique6.pignon')[0], self.piece('r6', axe, 'conique6.roue')[0]
            self.assertAlmostEqual(pin, rr, places=6)
            self.assertAlmostEqual(rr, m, places=6)
            self.assertAlmostEqual(self.piece('r6', axe, 'arbre6.renvoi')[0], m, places=6)
            roue = self.piece('r6', axe, 'conique.roue')[0]
            sortie = self.piece('r6', axe, 'conique.sortie')[0]
            self.assertAlmostEqual(roue, p, places=6)
            self.assertAlmostEqual(self.piece('r6', axe, 'arbre6.axe5')[0], p, places=6)
            self.assertAlmostEqual((roue - (1 if axe == 4 else 0)) * 28, -sortie * 13, places=6)
        self.assertNotEqual(self.piece('r6', 5, 'conique.sortie')[0], 0)
        # le pignon de sortie, le générateur d'onde du poignet et la bride (sortie du réducteur) se suivent
        onde = self.piece('r6', 5, 'hd.onde')[5]
        self.assertAlmostEqual(onde, self.piece('r6', 5, 'conique.sortie')[0], places=6)
        self.assertAlmostEqual(self.piece('r6', 5, 'hd.sortie')[-1], 1, places=6)

    def test_Axe5_RenvoiEtCourroieJusquAuGenerateurDOnde(self):
        # moteur 5 → renvoi conique 1:1 (la roue tourne en sens contraire du pignon) → arbre de renvoi → courroie 16/16 (joue −y) → arbre de l'axe 5 → générateur d'onde du CSF-8
        pin, roue = self.piece('r6', 4, 'conique5.pignon')[0], self.piece('r6', 4, 'conique5.roue')[0]
        self.assertGreater(abs(pin), 1)
        self.assertAlmostEqual(roue, -pin, places=6)
        for nom in ('arbre5.renvoi', 'courroie5.motrice', 'courroie5.menee', 'arbre5.axe5'):
            self.assertAlmostEqual(self.piece('r6', 4, nom)[0], roue, places=6, msg=nom)
        self.assertAlmostEqual(self.piece('r6', 4, 'hd.onde')[4], roue, places=6)
        for nom in ('conique5.pignon', 'courroie5.menee'):           # l'axe 6 ne les entraîne pas
            self.assertAlmostEqual(self.piece('r6', 5, nom)[0], 0, places=9, msg=nom)

    def test_Scara_VisCanneleeSelonQ4EtD3(self):
        self.assertAlmostEqual(self.piece('scara', 3, 'vis.cannelure')[0], 1, places=6)
        self.assertAlmostEqual(self.piece('scara', 3, 'vis.ecrou')[0], 1, places=6)
        self.assertAlmostEqual(self.piece('scara', 3, 'vis.mot4')[0], 2.5, places=6)
        self.assertAlmostEqual(self.piece('scara', 2, 'vis.cannelure')[0], 0, places=6)
        montee = self.piece('scara', 2, 'vis.ecrou')[0]
        self.assertGreater(montee, 0)
        self.assertAlmostEqual(self.piece('scara', 2, 'vis.mot3')[0], 2.5 * montee, places=6)

    def test_Stroboscope_JamaisPlusDUnQuartDeTourParImage(self):
        # Exception décidée le 2026-12-11 : les arbres rapides du bloc ABB du Delta tournent aux rapports vrais (trois arbres engrènent : seuls
        # les rapports des dents les gardent en prise). À la vitesse maximale, ils dépassent donc le quart de tour par image ; la sortie, non.
        rapides = ('bloc.in', 'bloc.inter', 'bloc.interhalf')
        strobo = self.val('strobo')
        for robot, par_nom in strobo.items():
            self.assertGreater(max(par_nom.values()), 5, robot)
            for nom, maxi in par_nom.items():
                if nom not in rapides:
                    self.assertLessEqual(maxi, 90 + 1e-6, (robot, nom))
        B = self.val('bloc')
        pas = B['vmax'] / 30
        self.assertAlmostEqual(strobo['delta']['bloc.out'], pas, places=6)
        self.assertAlmostEqual(strobo['delta']['bloc.inter'], pas * B['Z4'] / B['Z3'], places=6)
        self.assertAlmostEqual(strobo['delta']['bloc.in'], pas * B['N'], places=6)

    def test_Stroboscope_ReperesDeCourroie_UnQuartDEspacementAuPlus(self):
        v = self.val('strobo_courroies')
        self.assertEqual(sorted(r for r, _ in v), ['r6', 'scara', 'scara'])
        for robot, part in v:
            self.assertLessEqual(part, 0.25 + 1e-9, robot)

    def test_Courroies_DefilentAvecLeursPoulies(self):
        listes = self.val('courroies')
        self.assertEqual([len(x) for x in listes], [4, 2])     # 6 axes : crans et repères de l'axe 6, crans de l'axe 5, crans de l'axe 3 ; SCARA : deux courroies
        for robot in listes:
            for c in robot:
                if c['attendu'] > 1e-9:
                    self.assertAlmostEqual(c['chemin'] / c['attendu'], 1, places=2)
                else:
                    self.assertLess(c['chemin'], 1e-6)

    def test_HorsEcorche_RienNeBouge(self):
        for robot, (fige, vivant) in self.val('hors_ecorche').items():
            self.assertTrue(fige, f'{robot} : mis à jour hors écorché')
            self.assertTrue(vivant, f'{robot} : immobile en écorché')

    def test_AucuneGeometrieCreeeParImage(self):
        n, m = self.val('geometries')
        self.assertEqual(n, m)


if __name__ == '__main__':
    unittest.main()
