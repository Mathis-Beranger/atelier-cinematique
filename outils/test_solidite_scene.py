"""Solidité du site dans Chromium : deux onglets ouverts, serveur qui se tait, connexion lente, mémoire du navigateur abîmée, refusée ou pleine, clavier français.

Le site (dist/) est servi ici par un serveur qui sait se taire (la connexion reste ouverte, rien n'arrive) ou envoyer un fichier au compte-gouttes. Le délai de
silence de la page (DON.silence, 20 s) est ramené à 2 s pour que l'essai reste court ; le compte-gouttes, lui, dure plus longtemps que ce délai.
Comme test_adresses_scene.py : le navigateur est piloté par le Python du système, dans un sous-processus. Sauté sans Playwright ou sans glb_site/.

    outils/.venv/Scripts/python.exe -m unittest discover -s outils -p test_solidite_scene.py [-v]
    py -3.12 outils/test_solidite_scene.py [partie …]        # les étapes une à une, à l'écran ; parties : onglets, silence, memoire, clavier, tests
"""
import contextlib, functools, json, os, subprocess, sys, threading, time, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pilote_chromium import PY, RACINE  # noqa: E402
from serveur_local import Discret, Serveur  # noqa: E402

PARTIES = ('onglets', 'silence', 'memoire', 'clavier', 'tests')
REGLES = {}                              # nom de fichier → 'muet' (aucune réponse) ou 'goutte' (douze morceaux, un toutes les 0,7 s)
DEMANDES = []                            # chemins demandés, avec leur « ?v= »


class Capricieux(Discret):
    def do_GET(self):
        nom = self.path.split('?')[0].rsplit('/', 1)[-1]; DEMANDES.append(self.path)
        if REGLES.get(nom) == 'muet':
            while REGLES.get(nom) == 'muet': time.sleep(0.05)
            self.close_connection = True; return
        if REGLES.get(nom) != 'goutte': return super().do_GET()
        with open(self.translate_path(self.path), 'rb') as f: b = f.read()
        self.send_response(200); self.send_header('Content-Length', str(len(b))); self.end_headers()
        pas = len(b) // 12 + 1
        for i in range(0, len(b), pas): self.wfile.write(b[i:i + pas]); self.wfile.flush(); time.sleep(0.7)


@contextlib.contextmanager
def servir():
    srv = Serveur(('127.0.0.1', 0), functools.partial(Capricieux, directory=os.path.join(RACINE, 'dist')))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    try: yield f'http://127.0.0.1:{srv.server_address[1]}/index.html'
    finally: REGLES.clear(); srv.shutdown(); srv.server_close()


# La première leçon du SCARA ou du 6 axes, réussie comme par un élève : la bonne réponse, puis chaque moteur d'un bout à l'autre de sa course
LECON = """async () => { const w = t => new Promise(r => setTimeout(r, t)), R = cur, m = MISSIONS[R.id][MS[R.id].i];
  document.querySelector(`#lc-fiche .lc-opt[data-opt="${m.ask.ok}"]`).click(); await w(100); document.getElementById('lc-essai').click(); await w(200);
  for (const k of Object.keys(BD.rows).filter(k => /^q-/.test(k))) { const c = BD.rows[k].el; for (const f of [0.9, 0.1]) { c.value = +c.min + (c.max - c.min) * f; ['input', 'change'].forEach(t => c.dispatchEvent(new Event(t, { bubbles: true }))); await w(120); } }
  return MS[R.id].done; }"""
RESEAU = """() => { const T = id => { const e = document.getElementById(id); return e && !e.hidden ? e.innerText.replace(/\\s+/g, ' ') : ''; };
  return { panne: T('panne'), charge: T('charge'), robot: !!cur.construit && !cur.manque.length, voile: !!document.getElementById('voile'), lus: Object.values(DON.F).filter(f => f.etat === 2).length }; }"""
AVIS = """() => { const L = [...document.querySelectorAll('#memoire')].filter(e => e.offsetWidth); return { n: L.length, t: L.map(e => e.innerText.replace(/\\s+/g, ' ')).join(' | ') }; }"""


def scenario(parties, dire=None):
    """Joue les parties demandées ; rend [[étape, juste, détail]…]."""
    from playwright.sync_api import sync_playwright
    res, t0 = [], time.time()

    def note(nom, ok, detail=''):
        res.append([nom, bool(ok), str(detail)])
        if dire: dire(f"{time.time() - t0:5.1f} s {'✓' if ok else '✗'} {nom} : {detail}")

    with sync_playwright() as p, servir() as base:
        b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] if sys.platform == 'win32' else [])

        def contexte(init=None):
            c = b.new_context(viewport={'width': 1280, 'height': 800}); c.set_default_timeout(20000)
            if init: c.add_init_script(init)
            return c

        def page(c, erreurs=None):
            pg = c.new_page()
            if erreurs is not None:
                pg.on('pageerror', lambda e: erreurs.append(str(e)[:200]))
                pg.on('console', lambda m: erreurs.append(m.text[:200]) if m.type == 'error' else None)
            return pg

        def ouvrir(pg, suite='', attendre=True, delai=60000):
            pg.goto(base + '?qualite=mini' + suite, wait_until='load' if attendre else 'commit')
            if not attendre: return False
            try: pg.wait_for_function('() => window.atelierPret === true', timeout=delai); return True
            except Exception: return False

        def lit(pg, cle): return pg.evaluate("k => JSON.parse(localStorage.getItem(k) || 'null')", cle)

        def voir(pg, js, cond, delai=20):
            """Attend que cond(ce que rend js) soit vrai ; rend la dernière valeur et le temps passé."""
            t = time.time(); v = pg.evaluate(js)
            while not cond(v) and time.time() - t < delai: pg.wait_for_timeout(100); v = pg.evaluate(js)
            return v, time.time() - t

        if 'onglets' in parties:
            err = []; c = contexte()
            A = page(c, err); ouvrir(A, '#r2/programme'); B = page(c, err); ouvrir(B, '#scara/programme')
            for pg, n in ((A, 3), (B, 1)):
                pg.bring_to_front(); pg.click('#wk-prg'); pg.wait_for_timeout(200)
                for _ in range(n): pg.click('[data-add=J]'); pg.wait_for_timeout(80)
            v = lit(B, 'atelier2-prog'); n = {r: len(((v.get(r) or {}).get('libre') or {}).get('l', [])) for r in ('r2', 'scara')}
            note('deux onglets, deux programmes : les deux sont gardés', n == {'r2': 3, 'scara': 1}, n)
            A.reload(); A.wait_for_function('() => window.atelierPret === true'); n = A.evaluate('() => progOf(cur).length')
            note('premier onglet rechargé : ses trois lignes', n == 3, n)
            A.click('#wk-prg'); B.evaluate("() => { selectRobot('r2'); refresh(); }"); A.bring_to_front(); A.click('[data-add=J]')
            v, t = voir(B, "() => document.querySelectorAll('#prglist li').length", lambda n: n == 4, 5)
            note('même programme dans deux onglets : la ligne ajoutée arrive dans l’autre', v == 4, f'{v} lignes')
            B.bring_to_front(); B.click('[data-add=J]'); v, t = voir(A, '() => progOf(cur).length', lambda n: n == 5, 5)
            note('puis dans l’autre sens', v == 5 and B.evaluate('() => progOf(cur).length') == 5, f'{v} lignes')
            c.close()
            c = contexte(); A = page(c, err); ouvrir(A, '#scara/lecons/axes'); B = page(c, err); ouvrir(B, '#r6/lecons/axes')
            A.bring_to_front(); a = A.evaluate(LECON); B.bring_to_front(); z = B.evaluate(LECON)
            f, r = lit(B, 'atelier2-ms-fait'), lit(B, 'atelier2-ms-rep')
            note('deux onglets, deux leçons réussies : les deux sont gardées', a and z and f['scara'] == [0] and f['r6'] == [0], f)
            note('et les deux réponses', r['scara'].get('axes') == 1 and r['r6'].get('axes') == 1, r)
            A.reload(); A.wait_for_function('() => window.atelierPret === true')
            note('premier onglet rechargé : sa leçon est réussie', A.evaluate('() => MSF.scara.has(0) && MSF.r6.has(0)'))
            note('aucune erreur dans la console (onglets)', not err, err[:3]); c.close()

        if 'silence' in parties:
            court = "() => { try { DON.silence = 2; return true; } catch (e) { return false; } }"
            REGLES['r6.glb'] = 'muet'
            pg = page(contexte()); ouvrir(pg, '#r6', attendre=False); pg.wait_for_function(court)
            v, t = voir(pg, RESEAU, lambda v: v['panne'] and not v['voile'], 25)
            note('serveur muet à l’ouverture : le message et « Réessayer »', 'Réessayer' in v['panne'] and not v['voile'], f"{v['panne'] or v['charge']} ({t:.0f} s, délai de silence 2 s)")
            v, t = voir(pg, '() => ROBOTS.filter(R => R.construit && !R.manque.length).map(R => R.id)', lambda L: len(L) == 4, 60)
            note('la tâche de fond continue : les quatre autres robots sont lus', len(v) == 4, ', '.join(v))
            REGLES.clear()
            if pg.evaluate("() => { const b = document.querySelector('#panne button'); if (!b || document.getElementById('panne').hidden) return false; b.click(); return true; }"):
                v, t = voir(pg, RESEAU, lambda v: v['robot'], 20); note('« Réessayer » : le robot arrive', v['robot'] and not v['panne'], f'{t:.1f} s')
            else: note('« Réessayer » : le robot arrive', False, 'pas de bouton')
            pg.context.close()
            pg = page(contexte()); ouvrir(pg, '#r2'); pg.evaluate(court); REGLES['delta.glb'] = REGLES['bloc_abb.glb'] = 'muet'
            pg.evaluate("() => selectRobot('delta')"); v, t = voir(pg, RESEAU, lambda v: v['panne'], 25)
            note('serveur muet au changement de robot : le message', 'Réessayer' in v['panne'], f"{v['panne'] or v['charge']} ({t:.0f} s)")
            pg.evaluate("() => selectRobot('r6')"); v, t = voir(pg, RESEAU, lambda v: v['robot'], 20)
            note('un autre robot se charge quand même', v['robot'] and not v['panne'], f'{t:.1f} s'); REGLES.clear(); pg.context.close()
            # Compte-gouttes : 8 s pour un fichier, délai de silence 2 s ; il ne doit être demandé qu'une fois
            REGLES['r6.glb'] = 'goutte'; avant = len(DEMANDES)
            pg = page(contexte()); ouvrir(pg, '#r6', attendre=False); pg.wait_for_function(court)
            pg.wait_for_function('() => window.atelierPret === true', timeout=40000); v = pg.evaluate(RESEAU); n = sum('r6.glb' in d for d in DEMANDES[avant:])
            note('connexion lente mais vivante : jamais coupée', v['robot'] and not v['panne'] and n == 1, f'{n} demande pour un fichier de 8 s'); REGLES.clear(); pg.context.close()
            d = [x for x in DEMANDES if '/modeles/' in x or '/decor/' in x]; sans = [x for x in d if '?v=' not in x]
            note('adresses des modèles et du décor : une empreinte chacune', len(d) > 5 and not sans, f'{len(d)} demandes, {len(sans)} sans empreinte')

        if 'memoire' in parties:
            abime = {'atelier2-wk': '{"r2":"dessin","scara":["pcb"],"r6":{"a":1}}', 'atelier2-prog': '{"r2":5,"scara":{"libre":{"n":1,"l":[{"k":"G"}]},"x":7},"r6":"x"}', 'atelier2-cards': '"x"', 'atelier2-law': '[]',
                     'atelier2-ms': '5', 'atelier2-ms-rep': '{"r2":[0,1],"scara":{"axes":2,"mgi":9}}', 'atelier2-uframe': '{"r2":{"o":[0,0]}}', 'atelier2-pad': 'null'}
            err = []; c = contexte('if (!sessionStorage.vu) { sessionStorage.vu = 1; ' + ''.join(f'localStorage.setItem({json.dumps(k)}, {json.dumps(v)});' for k, v in {**abime, 'atelier2-montrer': '{'}.items()) + ' }')
            pg = page(c, err); pret = ouvrir(pg, '#r2/programme', delai=20000)
            v = pg.evaluate("""() => { const E = [], f = (n, g) => { try { g(); } catch (e) { E.push(n + ' : ' + e.message); } };
              f('postes', () => { if (document.querySelectorAll('[data-wk]').length !== WORKS.r2.length) throw new Error('absents'); });
              f('ligne', () => { document.getElementById('wk-prg').click(); document.querySelector('[data-add=J]').click(); if (progOf(cur).length !== 1) throw new Error('pas ajoutée'); });
              f('projection', () => { const L = () => document.getElementById('side').getBoundingClientRect().width, l = L(); document.getElementById('projbtn').click(); if (!(L() > l * 1.05)) throw new Error('sans effet'); document.getElementById('projbtn').click(); });
              f('loi', () => { LAWS.vJ = 50; lawSave(); if (JSON.parse(localStorage.getItem('atelier2-law')).vJ !== 50) throw new Error('pas gardée'); });
              return { E, scara: [wkCount(byId.scara), WK_DONE.scara, PRG_MEM.scara && PRG_MEM.scara.libre && PRG_MEM.scara.libre.l.length] }; }""") if pret else {'E': ['démarrage interrompu'], 'scara': None}
            note('mémoire abîmée : l’atelier démarre et tout répond', not v['E'] and not err, (v['E'] + err)[:4])
            note('ce qui était bon est gardé', v['scara'] and v['scara'][1] == ['pcb'] and v['scara'][2] == 1, v['scara'])
            L = pg.evaluate("K => K.filter(k => localStorage.getItem(k) !== null).map(k => [k, localStorage.getItem(k)])", list(abime)); reste = [k for k, x in L if x == abime[k]]
            note('la valeur abîmée ne revient pas à la visite suivante', not reste, ', '.join(reste) or 'toutes remplacées'); c.close()
            # Un démarrage qui échoue pour une autre raison : un message, et de quoi repartir
            c = contexte("localStorage.setItem('atelier2-essai', '1'); if (!sessionStorage.vu) { sessionStorage.vu = 1; Object.defineProperty(window, 'layoutSync', { set() { throw new Error('essai'); }, get() {} }); }")
            pg = page(c); pg.goto(base + '?qualite=mini#r2'); v, t = voir(pg, "() => { const e = document.getElementById('secours'); return e && e.offsetWidth ? e.innerText.replace(/\\s+/g, ' ') : ''; }", bool, 15)
            note('démarrage impossible : un message, « Recharger » et « Tout effacer »', 'Recharger' in v and 'effacer' in v.lower(), v)
            if v:
                pg.click('#secours button >> nth=0'); pg.wait_for_function('() => window.atelierPret === true', timeout=60000); note('« Recharger » : l’atelier repart', True)
            c.close()
            FAIRE = "() => { document.getElementById('wk-prg').click(); for (let i = 0; i < 3; i++) document.querySelector('[data-add=J]').click(); }"
            for nom, js, mot in (('refusé', "Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('refus', 'SecurityError'); } });", 'ne garde rien'),
                                 ('absent', "Object.defineProperty(window, 'localStorage', { value: null });", 'ne garde rien'),
                                 ('plein', "localStorage.setItem('autre', 'x'); Storage.prototype.setItem = function () { throw new DOMException('plein', 'QuotaExceededError'); };", 'pleine')):
                err = []; c = contexte(js); pg = page(c, err); ouvrir(pg, '#r2/programme'); pg.evaluate(FAIRE); v, t = voir(pg, AVIS, lambda v: v['n'], 5)
                note(f'stockage {nom} : une phrase, une seule', v['n'] == 1 and mot in v['t'] and not err, v['t'] or 'rien')
                if v['n']:
                    pg.click('#memoire button'); pg.evaluate(FAIRE); pg.wait_for_timeout(700); v = pg.evaluate(AVIS); note(f'stockage {nom} : fermée, elle ne revient pas', v['n'] == 0, v['t'])
                c.close()
            c = contexte(); pg = page(c); ouvrir(pg, '#r2/programme'); pg.evaluate(FAIRE); pg.wait_for_timeout(700); note('stockage normal : aucune phrase', pg.evaluate(AVIS)['n'] == 0); c.close()

        if 'clavier' in parties:
            c = contexte(); pg = page(c); ouvrir(pg, '#r2'); pg.emulate_media(reduced_motion='reduce'); pos = '() => T.camera.position.toArray().map(Math.round).join()'
            def touche(k, code, maj=False):
                pg.evaluate("() => goView('iso', true)"); pg.wait_for_timeout(500); a = pg.evaluate(pos)
                pg.evaluate("([key, code, shiftKey]) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key, code, shiftKey, bubbles: true, cancelable: true }))", [k, code, maj]); pg.wait_for_timeout(700); return pg.evaluate(pos) != a
            vus = {k: touche(k, code) for k, code in (('&', 'Digit1'), ('é', 'Digit2'), ('"', 'Digit3'))}
            note('AZERTY, rangée du haut sans Maj : les vues', all(vus.values()), vus)
            vus = {'3 (QWERTY)': touche('3', 'Digit3'), '3 (AZERTY, Maj)': touche('3', 'Digit3', True), '3 (pavé)': touche('3', 'Numpad3')}
            note('QWERTY, AZERTY avec Maj et pavé numérique : comme avant', all(vus.values()), vus)
            note('Maj + 3 sur un clavier QWERTY (#) : rien', not touche('#', 'Digit3', True)); c.close()

        if 'tests' in parties:
            avant = {'atelier2-ms-rep': '{"r2":{"moteurs":1,"mgd":0},"r3":{},"scara":{"axes":2},"r6":{},"delta":{}}', 'atelier2-ms-fait': '{"r2":[0],"r3":[],"scara":[0],"r6":[],"delta":[]}', 'atelier2-prog': '{"r2":{"libre":{"n":1,"l":[{"k":"J","q":[10,20],"nom":"P1"}]}}}', 'atelier2-tab': 'scara'}
            c = contexte('if (!sessionStorage.vu) { sessionStorage.vu = 1; ' + ''.join(f'localStorage.setItem({json.dumps(k)}, {json.dumps(v)});' for k, v in avant.items()) + ' }'); pg = page(c)
            pg.goto(base + '?test&qualite=mini', wait_until='commit'); pg.wait_for_function('() => window.__test && window.atelierPret', timeout=200000); pg.wait_for_timeout(500)
            v = pg.evaluate("() => { msSave(); return Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)])); }")
            faux = {k: v.get(k) for k, x in avant.items() if v.get(k) is None or (json.loads(v[k]) if k != 'atelier2-tab' else v[k]) != (json.loads(x) if k != 'atelier2-tab' else x)}
            note('?test ne laisse rien dans la progression de l’élève', not faux, faux); c.close()
        b.close()
    return res


class Solidite(unittest.TestCase):
    def test_site(self):
        if subprocess.run(PY + ['-c', 'import playwright'], capture_output=True).returncode: self.skipTest('pas de Playwright sur ce poste')
        if not os.path.isfile(os.path.join(RACINE, 'glb_site', 'sommaire.json')): self.skipTest('glb_site/ absent : faire_atelier_glb.py --qualite site')
        subprocess.run(PY + [os.path.join(RACINE, 'outils', 'construire.py'), '--site'], check=True, capture_output=True)
        r = subprocess.run(PY + ['-X', 'utf8', os.path.abspath(__file__), '--json'], capture_output=True, text=True, encoding='utf-8', timeout=600)
        ligne = next((l for l in r.stdout.splitlines() if l.startswith('@@')), None)
        self.assertIsNotNone(ligne, 'pas de résultat du navigateur :\n' + r.stdout[-2000:] + r.stderr[-2000:])
        res = json.loads(ligne[2:]); self.assertGreater(len(res), 25)
        self.assertEqual([f'{nom} : {detail}' for nom, ok, detail in res if not ok], [])


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    if '--json' in sys.argv: print('@@' + json.dumps(scenario(PARTIES)))
    else:
        subprocess.run([sys.executable, os.path.join(RACINE, 'outils', 'construire.py'), '--site'], check=True)
        R = scenario([a for a in sys.argv[1:] if a in PARTIES] or PARTIES, lambda t: print(t, flush=True))
        print(f'{sum(ok for _, ok, _ in R)} / {len(R)} étapes'); sys.exit(0 if all(ok for _, ok, _ in R) else 1)
