"""Adresses de l'atelier (src/app/13_adresse.js) dans Chromium : une par robot, écran, leçon, poste et labo ; Retour, Avancer, rechargement.

Un parcours d'élève à la souris, joué deux fois : sur le fichier autonome (file://) et sur le site servi en local. À chaque étape, l'adresse, le titre de
l'onglet et ce que la page montre vraiment (lu dans le HTML, pas dans adrLit) doivent être ceux attendus. Puis, pour chaque livraison, ce qui lui est propre :
fichier autonome : ?inspecter=, mode miroir, navigateur qui refuse pushState ; site : Retour pendant un téléchargement, connexion coupée.
Comme pilote_chromium.py : le navigateur est piloté par le Python du système, dans un sous-processus. Sauté sans Playwright (site : sans glb_site/).

    outils/.venv/Scripts/python.exe -m unittest discover -s outils -p test_adresses_scene.py [-v]
    py -3.12 outils/test_adresses_scene.py [autonome|site]        # les étapes une à une, à l'écran
"""
import json, os, subprocess, sys, time, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pilote_chromium import PY, RACINE  # noqa: E402

# Ce que la page montre : robot de la liste, onglet allumé, écran de l'atelier, inspecteur, labo, titres de la leçon et du poste, message de panne
VU = """() => { const T = s => { const e = document.querySelector(s); return e && e.offsetWidth ? e.textContent : ''; }, on = document.querySelector('#ecrans [aria-current="page"]'), ph = document.getElementById('phys');
  return { adresse: location.hash.slice(1), titre: document.title, robot: document.getElementById('robotsel').value, onglet: on && on.dataset.ecran, ecran: document.body.dataset.ecran,
    ouvert: document.documentElement.classList.contains('insp-on'), labo: ph && !ph.hidden && ph.offsetWidth ? document.getElementById('physSel').value : '', lecon: T('#lc-fiche h2'), poste: T('#side .pg-titre h2'),
    panne: T('#panne span'), attente: !!INSP.attend, n: history.length }; }"""
CADRE = """<!doctype html><title>côte à côte</title><iframe id="a" src="%s" style="width:900px;height:700px"></iframe>"""


def scenario(quoi, dire=None):
    """Joue le parcours ; rend [[étape, juste, détail]…]."""
    from playwright.sync_api import sync_playwright
    res, errs, t0 = [], [], time.time()

    def note(nom, ok, detail=''):
        res.append([nom, bool(ok), detail])
        if dire: dire(f"{time.time() - t0:5.1f} s {'✓' if ok else '✗'} {nom}" + ('' if ok else ' : ' + detail))

    with sync_playwright() as p:
        b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] if sys.platform == 'win32' else [])
        if quoi == 'site':
            from serveur_local import servir
            cm = servir(os.path.join(RACINE, 'dist')); base = cm.__enter__() + 'index.html'
        else:
            cm, base = None, 'file:///' + os.path.join(RACINE, 'atelier_autonome.html').replace(os.sep, '/').lstrip('/')

        def page(ctx=None, muette=False):
            pg = (ctx or b).new_page(**({} if ctx else {'viewport': {'width': 1440, 'height': 900}}))
            pg.set_default_timeout(20000)
            if not muette:
                pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
                pg.on('console', lambda m: errs.append(m.text[:300]) if m.type == 'error' else None)
            return pg

        def pret(pg): pg.wait_for_function('() => window.atelierPret === true', timeout=60000)

        def ouvrir(pg, suite=''): pg.goto(base + '?qualite=mini' + suite.replace('?', '&')); pret(pg)      # rendu allégé : l'essai porte sur les adresses, pas sur l'image

        def attend(pg, nom, titre=None, delai=20, **veut):
            """Attend que la page montre « veut » (clés de VU), titre : début du titre de l'onglet ; puis vérifie que rien ne bouge plus."""
            fin = time.time() + delai
            def juste(v): return all(v[k] == x for k, x in veut.items()) and (titre is None or v['titre'].startswith(titre))
            v = pg.evaluate(VU)
            while not juste(v) and time.time() < fin: pg.wait_for_timeout(15); v = pg.evaluate(VU)
            if juste(v): pg.wait_for_timeout(60); v = pg.evaluate(VU)
            note(nom, juste(v), 'attendu ' + json.dumps({**veut, **({'titre': titre} if titre else {})}, ensure_ascii=False) + ', vu ' + json.dumps(v, ensure_ascii=False))
            return v

        def coller(pg, a): pg.evaluate('a => { location.hash = a; }', a)

        def onglet(pg, e): pg.click(f'#ecrans [data-ecran="{e}"]')

        # ----- Parcours commun -----
        pg = page(b.new_context(viewport={'width': 1440, 'height': 900}))
        pg.goto('about:blank'); ouvrir(pg)
        Tb = pg.evaluate("""() => ({ L: Object.fromEntries(ROBOTS.map(R => [R.id, MISSIONS[R.id].map(m => [m.id, lcTexte(m.t)])])), P: Object.fromEntries(ROBOTS.map(R => [R.id, WORKS[R.id].map(d => [d.id, d.title])])),
          interieur: Object.values(DONNEES.fichiers).filter(f => f.url && f.niveau === 'interieur').map(f => f.url.split('/').pop()) })""")
        L2, P6 = Tb['L']['r2'], Tb['P']['r6']
        v = attend(pg, 'ouverture sans adresse : la page prend celle de Piloter, sans entrée de plus', 'Piloter · Plan 2R · Atelier cinématique', adresse='r2/piloter', robot='r2', onglet='piloter')
        n0 = v['n']
        # Gestes : un curseur de moteur, la caméra
        c = pg.locator('#bc-q .rg .prise').nth(1).bounding_box(); q0 = pg.evaluate('() => cur.q[1]'); cam0 = pg.evaluate('() => T.camera.position.toArray()')
        pg.mouse.move(c['x'] + 90, c['y'] + 8); pg.mouse.down(); pg.mouse.move(c['x'] + 150, c['y'] + 8, steps=5); pg.mouse.up()
        pg.mouse.move(720, 260); pg.mouse.down(); pg.mouse.move(820, 300, steps=5); pg.mouse.up(); pg.wait_for_timeout(200)
        note('le curseur et la caméra ont bien bougé', pg.evaluate('q => Math.abs(cur.q[1] - q) > 2', q0) and pg.evaluate('c => T.camera.position.toArray().some((x, i) => Math.abs(x - c[i]) > 5)', cam0))
        attend(pg, 'un curseur, la caméra : rien dans l’historique', adresse='r2/piloter', n=n0)
        onglet(pg, 'lecons')
        attend(pg, 'onglet Leçons', f'Leçon 1, {L2[0][1]} · Plan 2R', adresse='r2/lecons/' + L2[0][0], onglet='lecons', lecon=L2[0][1], n=n0 + 1)
        pg.click('[data-lec="1"]')
        attend(pg, 'leçon 2, par la liste', f'Leçon 2, {L2[1][1]}', adresse='r2/lecons/' + L2[1][0], lecon=L2[1][1], n=n0 + 2)
        pg.evaluate('() => { ADR.lec -= ADR.vite; }')      # comme si l'on y était resté deux secondes
        k = min(9, len(L2) - 1)
        pg.evaluate('() => { LC.plie = false; refresh(); }')      # la liste reste dépliée
        for i in range(2, k + 1): pg.click(f'#lc-liste [data-lec="{i}"]')
        attend(pg, f'{k - 1} leçons traversées d’affilée : une seule entrée', f'Leçon {k + 1}, ', adresse='r2/lecons/' + L2[k][0], lecon=L2[k][1], n=n0 + 3)
        pg.go_back(); attend(pg, 'Retour : la leçon d’avant la série', f'Leçon 2, {L2[1][1]}', adresse='r2/lecons/' + L2[1][0], lecon=L2[1][1])
        pg.go_forward(); attend(pg, 'Avancer', adresse='r2/lecons/' + L2[k][0], lecon=L2[k][1])
        pg.go_back(); attend(pg, 'Retour', adresse='r2/lecons/' + L2[1][0])
        # Une leçon commencée garde ses réponses quand on va voir ailleurs
        pg.fill('#lc-num input', '12'); pg.click('#lc-num [type=submit]')
        onglet(pg, 'courbes'); attend(pg, 'onglet Courbes', 'Courbes · Plan 2R', adresse='r2/courbes', onglet='courbes')
        pg.go_back(); attend(pg, 'Retour à la leçon commencée', adresse='r2/lecons/' + L2[1][0], lecon=L2[1][1])
        note('ses réponses y sont encore', pg.evaluate("() => MS.r2.numTry === 1 && document.querySelector('#lc-num input').value === '12'"))
        pg.go_forward(); attend(pg, 'Avancer vers Courbes', adresse='r2/courbes', ecran='courbes')
        # Programme, postes, autre robot (site : pas encore chargé)
        onglet(pg, 'programme'); attend(pg, 'onglet Programme', 'Programme · Plan 2R', adresse='r2/programme', poste='')
        pg.click('#robotbtn'); pg.click('#robotliste [data-id="r6"]')
        attend(pg, 'autre robot, par le menu', 'Programme · 6 axes', adresse='r6/programme', robot='r6', onglet='programme')
        v = attend(pg, 'le poste n’est pas ouvert', poste=''); pg.click('#side .pg-poste[data-wk="0"]')
        v = attend(pg, 'poste ouvert', f'Poste {P6[0][1]} · 6 axes', adresse='r6/programme/' + P6[0][0], poste=P6[0][1])
        pg.click('#wk-back'); attend(pg, 'flèche « Tous les postes » : un Retour, pas une entrée de plus', 'Programme · 6 axes', adresse='r6/programme', poste='', n=v['n'])
        pg.go_forward(); attend(pg, 'Avancer : le poste se rouvre', adresse='r6/programme/' + P6[0][0], poste=P6[0][1])
        # Intérieur et labos
        onglet(pg, 'interieur'); v = attend(pg, 'onglet Intérieur', 'Intérieur · 6 axes', adresse='r6/interieur', onglet='interieur', ouvert=True)
        pg.click('#inspLabosB'); pg.click('[data-do="lab:hd"]'); v = attend(pg, 'un labo', 'Labo Réducteur harmonique · 6 axes', adresse='r6/labo/hd', labo='hd', n=v['n'] + 1)
        pg.evaluate("() => { const s = document.getElementById('physSel'); s.value = 'rv'; s.dispatchEvent(new Event('change', { bubbles: true })); }")
        attend(pg, 'un autre labo, par le menu des labos', adresse='r6/labo/rv', labo='rv', n=v['n'] + 1)
        pg.go_back(); attend(pg, 'Retour au premier labo', 'Labo Réducteur harmonique', adresse='r6/labo/hd', labo='hd')
        pg.reload(); pret(pg); attend(pg, 'rechargement : le même labo', 'Labo Réducteur harmonique · 6 axes', adresse='r6/labo/hd', labo='hd', robot='r6', n=v['n'] + 1)
        note('le clavier est sur « Revenir à la 3D »', pg.evaluate('() => document.activeElement.id') == 'physX', pg.evaluate('() => document.activeElement.id'))
        pg.click('#physX'); attend(pg, 'labo fermé', adresse='r6/interieur', labo='', ouvert=True, n=v['n'] + 1)
        pg.click('#inspClose'); attend(pg, 'intérieur fermé : le poste d’avant, même après le rechargement', adresse='r6/programme/' + P6[0][0], ouvert=False, poste=P6[0][1], n=v['n'] + 1)
        pg.go_forward(); attend(pg, 'Avancer : l’intérieur se rouvre', adresse='r6/interieur', ouvert=True)
        pg.go_back(); attend(pg, 'Retour : il se ferme', adresse='r6/programme/' + P6[0][0], ouvert=False, onglet='programme')
        # Adresses collées, justes, incomplètes ou fausses
        coller(pg, '#scara/labo/vis'); attend(pg, 'adresse collée : labo d’un robot pas encore affiché', 'Labo Vis à billes', adresse='scara/labo/vis', labo='vis', robot='scara', attente=False)
        coller(pg, '#r2/lecons/' + L2[2][0]); attend(pg, 'adresse collée, inspecteur ouvert : la leçon', f'Leçon 3, {L2[2][1]} · Plan 2R', adresse='r2/lecons/' + L2[2][0], robot='r2', lecon=L2[2][1], ouvert=False)
        v = pg.evaluate(VU)
        for faux in ('#nimporte/quoi', '#', '#constructor', '#r9', '#%E0%A4%A')[:1 if quoi == 'site' else 5]:      # même code sur le site : une suffit
            coller(pg, faux); pg.wait_for_timeout(60); attend(pg, f'adresse fausse {faux} : rien ne change', adresse=v['adresse'], lecon=L2[2][1], titre=v['titre'])
        coller(pg, '#R2/Leçons/' + L2[3][0].upper() + '.'); attend(pg, 'majuscules, accent, point final', adresse='r2/lecons/' + L2[3][0], lecon=L2[3][1])
        coller(pg, '#delta/lecons/inconnue'); attend(pg, 'leçon inconnue : les leçons du robot', f"Leçon 1, {Tb['L']['delta'][0][1]} · Delta", adresse='delta/lecons/' + Tb['L']['delta'][0][0], robot='delta', onglet='lecons')
        coller(pg, '#r3/programme/soudure'); attend(pg, 'poste d’un autre robot : la liste des postes', 'Programme · Plan 3R', adresse='r3/programme', robot='r3', poste='')
        coller(pg, '#r3/labo/inconnu'); attend(pg, 'labo inconnu : l’intérieur', 'Intérieur · Plan 3R', adresse='r3/interieur', ouvert=True, labo='', attente=False)
        coller(pg, '#r6'); attend(pg, 'robot seul : Piloter', 'Piloter · 6 axes', adresse='r6/piloter', robot='r6', onglet='piloter', ouvert=False)
        # Leçon envoyée par un enseignant : la progression de l'élève reste
        pg.evaluate("() => { MSF.r2 = new Set([0, 1]); msSave(); }"); fait = "() => JSON.stringify([[...MSF.r2], JSON.parse(localStorage.getItem('atelier2-ms-fait')).r2])"
        coller(pg, '#r2/lecons/' + L2[4][0]); attend(pg, 'leçon envoyée', adresse='r2/lecons/' + L2[4][0], lecon=L2[4][1]); f1 = pg.evaluate(fait)
        pg.reload(); pret(pg); attend(pg, 'rechargement : la même leçon', f'Leçon 5, {L2[4][1]}', adresse='r2/lecons/' + L2[4][0], lecon=L2[4][1], onglet='lecons'); f2 = pg.evaluate(fait)
        note('les leçons réussies sont toujours là', f1 == f2 == '[[0,1],[0,1]]', f1 + ' puis ' + f2)
        coller(pg, '#r2/lecons/bilan'); attend(pg, 'fin du parcours', 'Leçons, parcours terminé', adresse='r2/lecons/bilan', lecon='Parcours terminé')
        # Les tests de l'interface changent d'écran sans arrêt
        if quoi != 'site':
            v = pg.evaluate(VU); pg.evaluate('async () => { for (const R of ROBOTS) await robotPret(R.id); TESTS_ECRAN.length = 0; selfTestEcran([]); selfTestFind([]); }')
            attend(pg, 'tests intégrés : ni entrée ni adresse fausse', adresse='r2/lecons/bilan', n=v['n'], titre=v['titre'])
        # Jusqu'à la première entrée, puis dehors
        vues, der = 0, None
        while pg.url != 'about:blank' and vues < 60:
            a = pg.evaluate(VU); fige = a['adresse'] == der; der = a['adresse']; vues += 1
            if fige: break
            pg.go_back(); pg.wait_for_timeout(80)
        note(f'Retour, {vues} fois : chacun change d’écran, le dernier quitte le site', pg.url == 'about:blank' and der == 'r2/piloter', f'arrêté sur {pg.url[-60:]} après {vues}')
        pg.context.close()

        # ----- Ce qui est propre à chaque livraison -----
        if quoi != 'site':
            pg = page(); ouvrir(pg, '?inspecter=scara#r6'); attend(pg, '?inspecter=scara : l’inspecteur du SCARA, comme avant', 'Intérieur · SCARA', adresse='scara/interieur', ouvert=True)
            pg.click('#ecrans [data-ecran="courbes"]'); attend(pg, 'puis un autre onglet', adresse='r6/courbes', ouvert=False); pg.close()
            pg = page(); pg.goto(base.rsplit('/', 1)[0] + '/LICENSE'); pg.set_content(CADRE % (base + '?qualite=mini&inspecter=r2&miroir')); c = pg.wait_for_selector('#a').content_frame(); c.wait_for_function('() => window.atelierPret === true && INSP.on', timeout=60000); n = pg.evaluate('history.length')
            c.evaluate("() => { inspClose(); ecranSet('courbes'); }"); pg.wait_for_timeout(300)
            note('mode miroir : l’historique de la page qui contient l’atelier n’est pas touché', pg.evaluate('history.length') == n and c.evaluate('location.hash') == '', c.evaluate('location.hash')); pg.close()
            pg = page(); pg.add_init_script("History.prototype.pushState = History.prototype.replaceState = () => { throw new DOMException('refusé', 'SecurityError'); };"); pg.goto('about:blank'); ouvrir(pg, '?inspecter=r6#r2/lecons')
            attend(pg, 'l’adresse passe devant ?inspecter= ; pushState refusé : l’ancre seule', ouvert=False, adresse='r2/lecons/' + L2[0][0], onglet='lecons'); onglet(pg, 'courbes'); attend(pg, 'pushState refusé : Courbes', adresse='r2/courbes')
            onglet(pg, 'interieur'); attend(pg, 'pushState refusé : Intérieur', adresse='r2/interieur', ouvert=True); pg.go_back(); attend(pg, 'pushState refusé : Retour', adresse='r2/courbes', ouvert=False); pg.go_back(); attend(pg, 'pushState refusé : Retour encore', adresse='r2/lecons/' + L2[0][0], onglet='lecons'); pg.close()
        else:
            # Les organes internes du 6 axes sont retenus, puis refusés : Retour pendant l'attente, puis connexion coupée
            interieur, tenus, mode = Tb['interieur'], [], ['tient']
            def route(r):
                if mode[0] == 'tient': tenus.append(r)
                elif mode[0] == 'coupe': r.abort('internetdisconnected')
                else: r.continue_()
            pg = page(b.new_context(viewport={'width': 1440, 'height': 900}), muette=True)
            pg.route(lambda u: u.rsplit('/', 1)[-1] in interieur, route)
            pg.goto('about:blank'); ouvrir(pg, '#r6/courbes'); n = pg.evaluate('history.length')
            onglet(pg, 'interieur'); attend(pg, 'Intérieur : l’adresse est là pendant le téléchargement', adresse='r6/interieur', ouvert=False, attente=True, n=n + 1)
            pg.go_back(); attend(pg, 'Retour pendant le téléchargement', 'Courbes · 6 axes', adresse='r6/courbes', ouvert=False, attente=False, onglet='courbes')
            coller(pg, '#r6/labo/rv'); attend(pg, 'labo collé pendant le téléchargement', 'Labo de physique · 6 axes', adresse='r6/labo/rv', attente=True, ouvert=False)
            pg.go_back(); attend(pg, 'Retour avant qu’il s’ouvre', adresse='r6/courbes', attente=False)
            mode[0] = 'passe'
            for r in tenus[:]: r.continue_()
            pg.wait_for_function('() => robotComplet(cur, 2)', timeout=60000); pg.wait_for_timeout(500)
            attend(pg, 'les fichiers arrivent : rien ne s’ouvre tout seul', adresse='r6/courbes', ouvert=False, attente=False, onglet='courbes')
            pg.go_forward(); attend(pg, 'Avancer : le labo', 'Labo Réducteur RV', adresse='r6/labo/rv', labo='rv')
            pg.context.close()
            mode[0] = 'coupe'; pg = page(b.new_context(viewport={'width': 1440, 'height': 900}), muette=True); pg.route(lambda u: u.rsplit('/', 1)[-1] in interieur, route)
            ouvrir(pg, '#r6/labo/hd'); attend(pg, 'labo direct, connexion coupée : le message, l’adresse reste', adresse='r6/labo/hd', ouvert=False, attente=True, panne='Les pièces internes de ce robot n’ont pas pu être chargées. Vérifie ta connexion.')
            mode[0] = 'passe'; pg.click('#panne button'); attend(pg, 'Réessayer : le labo s’ouvre', 'Labo Réducteur harmonique · 6 axes', adresse='r6/labo/hd', labo='hd', panne='', delai=40)
            pg.context.close()
        b.close()
        if cm: cm.__exit__(None, None, None)
    note('aucune erreur dans la console', not errs, ' ; '.join(errs[:5]))
    return res


class Adresses(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if subprocess.run(PY + ['-c', 'import playwright'], capture_output=True).returncode: raise unittest.SkipTest('pas de Playwright sur ce poste')

    def jouer(self, quoi):
        if quoi == 'site' and not os.path.isfile(os.path.join(RACINE, 'glb_site', 'sommaire.json')): self.skipTest('glb_site/ absent : faire_atelier_glb.py --qualite site')
        subprocess.run(PY + [os.path.join(RACINE, 'outils', 'construire.py')] + (['--site'] if quoi == 'site' else []), check=True, capture_output=True)
        r = subprocess.run(PY + ['-X', 'utf8', os.path.abspath(__file__), quoi, '--json'], capture_output=True, text=True, encoding='utf-8', timeout=300)
        ligne = next((l for l in r.stdout.splitlines() if l.startswith('@@')), None)
        self.assertIsNotNone(ligne, 'pas de résultat du navigateur :\n' + r.stdout[-2000:] + r.stderr[-2000:])
        res = json.loads(ligne[2:]); self.assertGreater(len(res), 40)
        self.assertEqual([f'{nom} : {detail}' for nom, ok, detail in res if not ok], [])

    def test_fichier_autonome(self): self.jouer('autonome')

    def test_site(self): self.jouer('site')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    if '--json' in sys.argv: print('@@' + json.dumps(scenario(sys.argv[1])))
    else:
        faux = 0
        for quoi in [a for a in sys.argv[1:] if a in ('autonome', 'site')] or ['autonome', 'site']:
            print('==', quoi); subprocess.run([sys.executable, os.path.join(RACINE, 'outils', 'construire.py')] + (['--site'] if quoi == 'site' else []), check=True)
            R = scenario(quoi, lambda t: print(t, flush=True)); faux += sum(not ok for _, ok, _ in R); print(f'{sum(ok for _, ok, _ in R)} / {len(R)} étapes')
        sys.exit(1 if faux else 0)
