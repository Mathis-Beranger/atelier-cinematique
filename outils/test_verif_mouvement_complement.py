"""Compléments de vérification du mouvement lissé (spécification seule) : vrais contrôles de la page (curseur, retour à
l'origine, pavé, MoveJ / MoveL), douceur de l'arrivée, consigne rapprochée en plein élan, repos pendant une course de pince,
et commandes manuelles de la pince interrompues avant la fin de la course.

Même horloge virtuelle que test_verif_mouvement.py (la vraie boucle frame() est jouée image par image).
"""
import json, os, shutil, subprocess, sys, tempfile, unittest

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
from test_verif_mouvement import HORLOGE, OUTILS

OUTILS2 = """
window.W = {
  ecart: R => Math.max(...R.qv.map((x, k) => Math.abs(x - R.q[k]))),
  clic(sel) { const e = document.querySelector(sel); if (!e) throw new Error('absent : ' + sel); e.click(); },
  ptr(sel, type) { const e = document.querySelector(sel); if (!e) throw new Error('absent : ' + sel); e.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, isPrimary: true })); },
  atelier(id) { if (playing) playing = null; if (cur.id !== id) selectRobot(id); const R = cur; if (R.wk) wkClose(R); R.mode = 'joint';
    const i = WORKS[id].findIndex(d => d.tool === 'grip'); wkOpen(R, i); return [R, i]; },
  suivi(R, ev) { R.wk.objs.forEach((o, n) => { let h = o.held; Object.defineProperty(o, 'held', { configurable: true, enumerable: true, get: () => h, set: v => { if (!!v !== !!h) ev.push({ n, pris: !!v, g: R.gripV }); h = v; } }); }); },
  // robot à pince posé à l'endroit exact où le programme exemple saisit sa première pièce, pince ouverte
  prise(id) { let [R, i] = W.atelier(id); wkDemo(R); V.pas(60); R.hitStop = null;
    let q = null; R.wk.objs.forEach(o => { let h = o.held; Object.defineProperty(o, 'held', { configurable: true, enumerable: true, get: () => h, set: v => { if (v && !h && !q) q = R.q.slice(); h = v; } }); });
    runProg(R); let n = 0; while (playing && !q && n++ < 40000) __pas(16);
    if (playing) playing = null; wkClose(R); wkOpen(R, i); wkReset(R); R.mode = 'joint'; R.grip = 0; R.q = q.slice(); V.pas(300);
    const ev = []; W.suivi(R, ev); return [R, ev]; },
  etat: (R, ev) => ({ ev: ev.slice(), g: R.gripV, cmd: R.grip, tenu: R.wk ? R.wk.objs.filter(o => o.held).length : 0 }),
};
"""

INTERRUPTIONS = {
    'annule': "gripCmd(R, true); V.pas(5); gripCmd(R, false); V.pas(80);",
    'double': "gripCmd(R, true); V.pas(3); gripCmd(R, true); V.pas(80);",
    'lacherAnnule': "gripCmd(R, true); V.pas(80); ev.length = 0; gripCmd(R, false); V.pas(5); gripCmd(R, true); V.pas(80);",
    'changeRobot': "gripCmd(R, true); V.pas(5); selectRobot('r2'); V.pas(80); selectRobot(R.id); V.pas(80);",
    'eloigne': "gripCmd(R, true); V.pas(2); R.q = R.q.map((x, k) => k ? x : x + 40); V.pas(150);",
    'reinitialise': "gripCmd(R, true); V.pas(5); wkReset(R); W.suivi(R, ev); V.pas(80);",
    'onglet': "gripCmd(R, true); V.pas(2); __pas(60000); V.pas(80);",
    'urgence': "gripCmd(R, true); V.pas(5); estopToggle(R); V.pas(80);",
    'bouton': "W.clic('#gripbtn'); V.pas(80);",
}


def scenarios(html):
    from playwright.sync_api import sync_playwright
    res, errs = {}, []
    with sync_playwright() as p:
        b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])

        def page():
            pg = b.new_page(viewport={'width': 1400, 'height': 900})
            pg.set_default_timeout(600000)
            pg.add_init_script(HORLOGE)
            pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
            pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:300]))
            pg.goto('file:///' + html.replace(os.sep, '/'))
            pg.wait_for_function("() => window.atelierPret === true", polling=100)   # par minuterie : l'horloge virtuelle retient requestAnimationFrame
            pg.evaluate(OUTILS)
            pg.evaluate(OUTILS2)
            pg.evaluate('() => { try { tourShow(-1); } catch (e) {} V.pas(5); }')
            return pg

        pg = page()

        # Allure d'un saut de 90° de l'axe 1 : pic de vitesse, dernier pas avant l'arrivée, durée
        res['allure'] = pg.evaluate("""() => ['r2', 'r3', 'scara', 'r6'].map(id => { const R = V.pose(id); const de = R.q.slice(); de[0] = -45; V.pose(id, de);
            const vers = de.slice(); vers[0] = 45; R.q = vers.slice(); const rel = V.suivre(R, 400, 16);
            const pas = []; let q = de[0]; for (const s of rel) { pas.push(s.qv[0] - q); q = s.qv[0]; if (q === 45) break; }
            const max = Math.max(...pas);
            return { id, arrive: q === 45, duree: pas.length * 0.016, pic: max / 0.016 / R.vmax[0], premier: pas[0] / max, dernier: pas[pas.length - 1] / max }; })""")

        # Consigne ramenée juste devant la posture affichée, en pleine vitesse
        res['rapproche'] = pg.evaluate("""() => [0.5, 3, 10].map(d => { const R = V.pose('r6', [-90, 0, 0, 0, 0, 0]); R.q = [90, 0, 0, 0, 0, 0]; V.pas(25);
            const de = R.qv.slice(), but = de[0] + d; R.q = [but, 0, 0, 0, 0, 0];
            let q = de[0], sg = 1, inversions = 0, dep = 0, vmax = 0, v0 = null, amax = 0, v = null;
            for (let i = 0; i < 500; i++) { __pas(16); const nv = (R.qv[0] - q) / 0.016; q = R.qv[0]; dep = Math.max(dep, q - but);
              if (v !== null) amax = Math.max(amax, Math.abs(nv - v) / 0.016 / R.amax[0]); v = nv; if (v0 === null) v0 = nv;
              if (Math.abs(nv) > 1e-9 && Math.sign(nv) !== sg) { inversions++; sg = Math.sign(nv); } }
            return { d, dep, inversions, amax, v0: v0 / R.vmax[0], exact: R.qv[0] === but }; })""")

        # Vrai curseur du panneau, déplacé d'un coup, puis glissé à vitesse constante et lâché
        res['curseur'] = pg.evaluate("""() => { const R = V.pose('r6', [0, 0, 0, 0, 0, 0]); V.pas(10);
            const c = document.querySelector('#r6-q-0'); const glisse = v => { c.value = v; c.dispatchEvent(new Event('input', { bubbles: true })); };
            const min = +c.min, max = +c.max;
            glisse(90); const q = R.q[0]; __pas(16); const premier = R.qv[0] / (q || 1); V.pas(300); const saut = { q, premier, ecart: W.ecart(R) };
            let dep = 0, retard = 0, prec = R.qv[0], recul = 0;
            const depart = R.q[0];
            for (let i = 1; i <= 60; i++) { glisse(depart - i); __pas(16); retard = Math.max(retard, R.qv[0] - R.q[0]); recul = Math.max(recul, R.qv[0] - prec); prec = R.qv[0]; }
            const fin = R.q[0];
            for (let i = 0; i < 300; i++) { __pas(16); dep = Math.max(dep, fin - R.qv[0]); recul = Math.max(recul, R.qv[0] - prec); prec = R.qv[0]; }
            return { min, max, saut, glisse: { parcours: depart - fin, retard, dep, recul, ecart: W.ecart(R) } }; }""")

        # Bouton « retour à l'origine » du pavé
        res['origine'] = pg.evaluate("""() => { const R = V.pose('r6', [60, 20, -20, 40, 30, 90]); V.pas(10); const de = R.qv.slice();
            W.clic('#pad [data-pact="home"], [data-pact="home"]'); const consigne = Math.max(...R.q.map((x, k) => Math.abs(x - de[k])));
            let lisse = !playing; const rel = V.suivre(R, 400, 16);
            return { consigne, lisse, ...V.mesure(R, de, rel), ecart: W.ecart(R), joue: !!playing }; }""")

        # Pavé : maintien d'une touche X+, puis relâchement
        res['pave'] = pg.evaluate("""() => { const R = V.pose('r6'); R.mode = 'joint'; V.pas(10); const q0 = R.q.slice(), v0 = R.qv.slice();
            W.ptr('[data-pj="t0+"]', 'pointerdown'); const rel = V.suivre(R, 60, 16); W.ptr('[data-pj="t0+"]', 'pointerup');
            const suite = V.suivre(R, 300, 16);
            const m = V.mesure(R, v0, rel.concat(suite));
            return { bouge: Math.max(...R.q.map((x, k) => Math.abs(x - q0[k]))), ecart: W.ecart(R), ...m }; }""")

        # MoveJ et MoveL de la carte « Trajectoire A → B » (A et B pris sur la pose actuelle) : le robot rejoint A en douceur,
        # puis le mouvement est joué sans lissage
        res['move'] = pg.evaluate("""() => ['trJ', 'trL'].map(bouton => { const R = V.pose('r6'); W.clic('#mode-op'); V.pas(2); W.clic('#mode-joint'); V.pas(2); W.clic('#trclear'); V.pas(5);
            const a = R.q0.slice(), b = a.map((x, k) => k ? x : x + 30);
            R.q = a.slice(); V.pas(200); W.clic('[data-take="0"]'); V.pas(5); R.q = b.slice(); V.pas(200); W.clic('[data-take="1"]'); V.pas(5);
            R.q = a.map((x, k) => k ? x : x + 15); V.pas(3);
            W.clic('#' + bouton); let att = 0; while (!playing && att++ < 600) __pas(16); const lance = !!playing; let ecart = 0, n = 0;
            while (playing && n++ < 20000) { __pas(16); if (playing) ecart = Math.max(ecart, W.ecart(R)); }
            const fin = W.ecart(R); return { bouton, lance, images: n, ecart, fin }; })""")

        # Repos à 30 images/s : une course de pince seule, après une longue inactivité
        res['reposPince'] = pg.evaluate("""() => ['scara', 'r6'].map(id => { const [R] = W.atelier(id); R.grip = 0; V.pas(600);
            const avant = auRepos(performance.now()); const o = { id, avant, enCourse: 0, reposEnCourse: 0 };
            for (const c of [true, false]) { gripCmd(R, c); for (let i = 0; i < 60; i++) { __pas(16); if (R.gripV > 0 && R.gripV < 1) { o.enCourse++; if (auRepos(performance.now())) o.reposEnCourse++; } } V.pas(600); }
            o.apres = auRepos(performance.now()); return o; })""")
        pg.close()

        # Commandes manuelles interrompues : une page neuve par cas
        res['pince'] = {}
        for nom, js in INTERRUPTIONS.items():
            for rid in ('scara', 'r6'):
                pg = page()
                res['pince'][nom + ':' + rid] = pg.evaluate("(id) => { const [R, ev] = W.prise(id); " + js + " return W.etat(R, ev); }", rid)
                pg.close()

        # Programme saisi au pupitre : fermer / ouvrir enchaînés, chaque course attendue
        res['enchaine'] = []
        for rid in ('scara', 'r6'):
            pg = page()
            res['enchaine'].append(pg.evaluate("""(id) => { const [R] = W.atelier(id); V.pas(20); R.hitStop = null; R.grip = 0; V.pas(60);
                W.clic('#prgclr'); V.pas(2); for (const a of ['J', 'G', 'O', 'G', 'O']) { W.clic('[data-add="' + a + '"]'); V.pas(2); }
                runProg(R); const lance = !!playing; let g = [R.gripV], n = 0; while (playing && n++ < 5000) { __pas(16); g.push(R.gripV); }
                const ext = []; for (const x of g) if ((x === 0 || x === 1) && ext[ext.length - 1] !== x) ext.push(x);
                return { id, lance, fini: !playing, ext }; }""", rid))
            pg.close()
        b.close()
    res['erreurs'] = errs
    return res


class Complement(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        py = ['py', '-3.12'] if shutil.which('py') else ['python3']
        if subprocess.run(py + ['-c', 'import playwright'], capture_output=True).returncode:
            raise unittest.SkipTest('Playwright absent : scénarios navigateur non exécutés')
        d = tempfile.mkdtemp(prefix='verif_mouvement2_')
        cls.addClassCleanup(shutil.rmtree, d, True)
        html, sortie = os.path.join(d, 'a.html'), os.path.join(d, 'r.json')
        subprocess.run(py + [os.path.join(ICI, 'construire.py'), '-o', html], check=True, capture_output=True)
        p = subprocess.run(py + [os.path.abspath(__file__), '--navigateur', html, sortie], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=900)
        if p.returncode:
            raise RuntimeError(p.stderr[-3000:])
        with open(sortie, encoding='utf-8') as f:
            cls.r = json.load(f)
        if os.environ.get('VERIF_DUMP'):
            shutil.copy(sortie, os.environ['VERIF_DUMP'])

    def test_aucune_erreur_console(self):
        self.assertEqual(self.r['erreurs'], [])

    def test_allure_depart_et_arrivee_doux_vitesse_raisonnable(self):
        for s in self.r['allure']:
            with self.subTest(s['id']):
                self.assertTrue(s['arrive'])
                self.assertTrue(0.2 <= s['pic'] <= 1.001, s)
                self.assertLess(s['premier'], 0.25, s)
                self.assertLess(s['dernier'], 0.25, s)
                self.assertLess(s['duree'], 2.5, s)

    def test_consigne_rapprochee_en_plein_elan_sans_oscillation(self):
        for s in self.r['rapproche']:
            with self.subTest(d=s['d']):
                self.assertGreater(s['v0'], 0.1, 'précondition : en mouvement')
                self.assertTrue(s['exact'])
                self.assertLessEqual(s['inversions'], 1, 'oscillation')
                self.assertLessEqual(s['amax'], 1.02)

    def test_curseur_saut_puis_glisse(self):
        o = self.r['curseur']
        self.assertGreater(o['saut']['q'], 45, o)
        self.assertLess(o['saut']['premier'], 0.02)
        self.assertEqual(o['saut']['ecart'], 0)
        g = o['glisse']
        self.assertGreater(g['parcours'], 30)
        self.assertLessEqual(g['dep'], 1e-9, 'dépassement à l’arrêt du curseur')
        self.assertLessEqual(g['recul'], 1e-9)
        self.assertEqual(g['ecart'], 0)

    def test_retour_origine_lisse_et_borne(self):
        o = self.r['origine']
        self.assertGreater(o['consigne'], 10)
        if o['joue'] or not o['lisse']:
            return                                          # retour joué en trajectoire : pas de lissage à contrôler
        self.assertLessEqual(o['vm'], 1.001)
        self.assertLessEqual(o['am'], 1.02)
        self.assertEqual(o['ecart'], 0)

    def test_pave_maintenu_puis_relache(self):
        o = self.r['pave']
        self.assertGreater(o['bouge'], 1, 'précondition : le pavé a déplacé la consigne')
        self.assertFalse(o['nan'])
        self.assertLessEqual(o['vm'], 1.001)
        self.assertLessEqual(o['am'], 1.02)
        self.assertEqual(o['ecart'], 0)

    def test_movej_movel_jamais_lisses(self):
        for s in self.r['move']:
            with self.subTest(s['bouton']):
                self.assertTrue(s['lance'], s)
                self.assertGreater(s['images'], 10)
                self.assertLessEqual(s['ecart'], 1e-9)
                self.assertLessEqual(s['fin'], 1e-9)

    def test_repos_ne_coupe_pas_une_course_de_pince(self):
        for o in self.r['reposPince']:
            with self.subTest(o['id']):
                self.assertTrue(o['avant'], 'précondition : au repos avant la commande')
                self.assertGreater(o['enCourse'], 5)
                self.assertEqual(o['reposEnCourse'], 0)
                self.assertTrue(o['apres'])

    def _pince(self, nom):
        for rid in ('scara', 'r6'):
            yield rid, self.r['pince'][nom + ':' + rid]

    def _prise_en_fin_de_course(self, o):
        for e in o['ev']:
            self.assertEqual(e['g'], 1 if e['pris'] else 0, o)

    def test_pince_fermeture_annulee_ne_prend_rien(self):
        for rid, o in self._pince('annule'):
            with self.subTest(rid):
                self.assertEqual((o['ev'], o['g'], o['tenu']), ([], 0, 0), o)

    def test_pince_double_commande_une_seule_prise(self):
        for nom in ('double', 'bouton', 'onglet'):
            for rid, o in self._pince(nom):
                with self.subTest(nom, robot=rid):
                    self.assertEqual([e['pris'] for e in o['ev']], [True], o)
                    self._prise_en_fin_de_course(o)
                    self.assertEqual((o['g'], o['tenu']), (1, 1), o)

    def test_pince_ouverture_annulee_garde_la_piece(self):
        for rid, o in self._pince('lacherAnnule'):
            with self.subTest(rid):
                self.assertEqual((o['ev'], o['g'], o['tenu']), ([], 1, 1), o)

    def test_pince_interrompue_reste_coherente(self):
        for nom in ('changeRobot', 'reinitialise', 'urgence'):
            for rid, o in self._pince(nom):
                with self.subTest(nom, robot=rid):
                    self._prise_en_fin_de_course(o)
                    self.assertEqual(o['g'], o['cmd'], 'pince restée à mi-course')
                    if o['tenu']:
                        self.assertEqual(o['g'], 1, o)

    def test_pince_robot_parti_avant_la_fin_ne_prend_pas_a_distance(self):
        for rid, o in self._pince('eloigne'):
            with self.subTest(rid):
                self._prise_en_fin_de_course(o)
                self.assertEqual(o['tenu'], 0, o)

    def test_programme_fermer_ouvrir_enchaines(self):
        for o in self.r['enchaine']:
            with self.subTest(o['id']):
                self.assertTrue(o['lance'] and o['fini'], o)
                self.assertEqual(o['ext'], [0, 1, 0, 1, 0], o)


if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1] == '--navigateur':
        r = scenarios(sys.argv[2])
        with open(sys.argv[3], 'w', encoding='utf-8') as f:
            json.dump(r, f, ensure_ascii=False)
    else:
        unittest.main()
