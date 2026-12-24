"""Compte rendu de l'élève et « Nouvel élève » dans Chromium : la feuille imprimée pour de vrai (PDF A4, thème sombre, nom avec des balises), l'atelier d'un nouvel élève
comparé à celui d'une première visite, deux vrais onglets dont l'un garde l'ancien travail, un onglet sous un programme en marche, le stockage refusé.

Le site (dist/) est servi en local. Comme test_solidite_scene.py : le navigateur est piloté par le Python du système, dans un sous-processus. Sauté sans Playwright ou sans glb_site/.

    outils/.venv/Scripts/python.exe -m unittest discover -s outils -p test_compte_rendu_scene.py [-v]
    py -3.12 outils/test_compte_rendu_scene.py [partie …]        # les étapes une à une, à l'écran ; parties : papier, neuf, onglets, refus
"""
import json, os, re, subprocess, sys, time, unittest, zlib

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pilote_chromium import PY, RACINE  # noqa: E402
from serveur_local import servir  # noqa: E402

PARTIES = ('papier', 'neuf', 'onglets', 'refus')

# Un élève au travail : leçons, réponses, calcul faux puis poste avec l'exemple et poste seul, par les fonctions que les boutons appellent
TRAVAIL = """() => {
  const joue = () => { let c = playing ? playing.t0 : 0, k = 0; while (playing && k++ < 60000) { c += 20; stepPlay(c); } refresh(); };
  selectRobot('r2'); ecranSet('lecons'); msGoto(cur, 0); refresh(); msPredit(cur, 0); MS.r2.vu = true; refresh(); poserQ(cur, [90, -90]); refresh();
  msGoto(cur, 1); refresh(); msCalcul(cur, ['1', '2']); refresh();
  ecranSet('programme'); wkOpen(cur, 0); wkDemo(cur); runProg(cur); joue(); wkOpen(cur, 2); wkDemo(cur); const P = progOf(cur); P.push({ ...P[P.length - 1] }); prgSave(cur); runProg(cur); joue(); wkClose(cur);
  selectRobot('scara'); wkOpen(cur, 1); prgAdd(cur, 'J'); refresh(); ELEVE.nom = 'Zoé'; memSave('atelier2-eleve');
  return { lecons: MSF.r2.size, rep: MSR.r2, calc: MSN.r2.mgd && MSN.r2.mgd.r.join(), postes: WK_DONE.r2, comment: Object.fromEntries(Object.entries(WK_COMMENT.r2).map(([k, x]) => [k, x.e])) }; }"""
# Tout le reste de ce qu'on peut laisser derrière soi : réglages, panneaux ouverts, robot modifié, leçon à plaque et leçon à loi de vitesse
DESORDRE = """() => {
  LAWS.vJ = 30; lawSave(); profile = 'tri'; level = 'sup'; memoriser('atelier2-level', 'sup'); document.getElementById('lblbtn').click();
  selectRobot('delta'); applyParams(cur, { ...cur.getParams(), [cur.params[0].key]: cur.params[0].min + (cur.params[0].max - cur.params[0].min) * 0.6 }); poserQ(cur, [20, 30, 40]); DELTA.cut = -700;
  selectRobot('r6'); showWS = true; ellSet(true); aspectSet('ecorche'); Object.assign(VUE, { base: true, num: false }); vueSave(); UI.trace = false; padShow(true); PD.speed = 1; PD.variant = 'gizmo'; padSave(); panelShow(true); setPane('vit', true); estopToggle(cur); poserQ(cur, [10, 20, 0, 5, 30, 0]); R6.uframe = { o: [100, 0, 200], ax: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] }; ufSave(); JOG.v = 200;
  document.getElementById('seulbtn').click(); selectRobot('r2'); CB.courbe = 'v'; ecranSet('courbes'); refresh(); trRun(cur, ['J']); playing = null; ecranSet('lecons');
  msGoto(cur, MISSIONS.r2.findIndex(m => m.id === 'profils')); refresh(); msGoto(cur, MISSIONS.r2.findIndex(m => m.id === 'reperes')); refresh(); return [!!PD.lecon, UI.ecran]; }"""
# L'atelier tel que l'élève le trouve : mémoire, robots, réglages, ce qui est écrit à l'écran, et ce que le navigateur garde (hors réglages de l'ordinateur)
ETAT = """() => {
  const n = x => typeof x === 'number' ? +x.toFixed(6) : x, J = x => JSON.parse(JSON.stringify(x === undefined ? null : x, (k, v) => n(v)));
  const ls = {}; Object.keys(localStorage).filter(k => !NEUF_GARDE.includes(k) && k !== 'atelier2-tab').forEach(k => { let v = localStorage.getItem(k); try { v = JSON.parse(v); } catch (e) {} if (k !== 'atelier2-ms-ordre' && k !== 'atelier2-eleve' && (typeof v !== 'object' || Object.values(v).some(x => x && (typeof x !== 'object' || Object.keys(x).length)))) ls[k] = v; });
  return J({ ls, cur: cur.id, ecran: UI.ecran, lecons: ROBOTS.map(R => [MS[R.id].i, MS[R.id].done, MS[R.id].pick, MS[R.id].help, [...MSF[R.id]], MSR[R.id], MSN[R.id]]), postes: [WK_DONE, WK_COMMENT, PRG_MEM], nom: ELEVE.nom,
    robots: ROBOTS.map(R => ({ id: R.id, q: R.q, mode: R.mode, wk: !!R.wk, progs: Object.values(R.progs).filter(P => P.length).length, hist: Object.keys(R.prgHist).length, uf: R.uframe || null, traces: R.traces.length, loi: R.law, cotes: R.getParams ? R.getParams() : null, coupe: R.cut, estop: !!R.estop, msg: [R.msg, R.err, R.prgMsg].map(x => x || null), joue: R.played || {}, prise: R.grip, etat: Object.values(R.wkState).some(W => W.done || W.help || W.ran || W.bead.length) })),
    ui: [UI.agi, UI.carte, UI.trace, UI.qi, UI.xk, LC.agi, LC.plie, PG.agi, CB.vu, CB.sel, CB.courbe, CB.lent, !!T.dragged], pd: [PD.variant, PD.frame, PD.speed, PD.open, !!PD.lecon, PD.teach], vue: VUE_K.map(k => VUE[k]).concat(VUE.rep), jog: [JOG.v, JOG.meth, JOG.lam, JOG.nul],
    regl: [profile, level, LBL, ptab, showWS, schema, ecorche, ellOn, calcOpen, curvesOpen, jogOpen, prgShow, !!T.op, GUIDE.on, INSP.on, document.getElementById('panel').hidden], page: ['seul', 'padon', 'lc-pup', 'guidon', 'wkon'].filter(c => document.body.classList.contains(c)),
    texte: ['phrase', 'bc-q', 'bc-x', 'bc-m', 'ici', 'lblbtn'].map(i => { const e = document.getElementById(i); return e.offsetWidth || i === 'lblbtn' ? e.textContent.replace(/\\s+/g, ' ').trim() : 'caché'; }) }); }"""
NEUF = "() => { document.getElementById('neufbtn').click(); const d = document.getElementById('neuf'), t = d.innerText.replace(/\\s+/g, ' '), a = document.activeElement.id; document.getElementById('neuf-oui').click(); const f = d.innerText.replace(/\\s+/g, ' '); document.getElementById('neuf-fin').click(); return [a, t, f, d.open]; }"
VIDE = "() => ({ lecons: ROBOTS.reduce((n, R) => n + MSF[R.id].size + Object.keys(MSR[R.id]).length + Object.keys(MSN[R.id]).length, 0), postes: JSON.stringify([WK_DONE, WK_COMMENT, PRG_MEM]), nom: ELEVE.nom, ecran: UI.ecran + ' ' + cur.id, dit: (document.getElementById('neuf-dit') || {}).innerText || '' })"
RIEN = {'lecons': 0, 'postes': '[{},{},{}]', 'nom': ''}


def pages_pdf(b):
    """Nombre de pages, formats, et couleurs de remplissage non grises d'un PDF de Chromium (assez pour savoir s'il est noir sur blanc)."""
    n = len(re.findall(rb'/Type\s*/Page\b', b)); formats = {tuple(float(x) for x in m.split()[2:]) for m in re.findall(rb'/MediaBox\s*\[([^\]]+)\]', b)}; couleurs = set()
    for m in re.finditer(rb'stream\r?\n(.*?)\r?\nendstream', b, re.S):
        try: t = zlib.decompress(m.group(1))
        except zlib.error: continue
        for r, g, v in re.findall(rb'(?<![\d.])([\d.]+) ([\d.]+) ([\d.]+) rg\b', t):
            c = tuple(float(x) for x in (r, g, v))
            if max(c) - min(c) > 0.02: couleurs.add(c)
    return n, formats, couleurs


def scenario(parties, dire=None):
    """Joue les parties demandées ; rend [[étape, juste, détail]…]."""
    from playwright.sync_api import sync_playwright
    res, t0 = [], time.time()

    def note(nom, ok, detail=''):
        res.append([nom, bool(ok), str(detail)])
        if dire: dire(f"{time.time() - t0:5.1f} s {'✓' if ok else '✗'} {nom} : {detail}")

    with sync_playwright() as p, servir(os.path.join(RACINE, 'dist')) as base:
        b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] if sys.platform == 'win32' else [])

        def contexte(init=None):
            c = b.new_context(viewport={'width': 1366, 'height': 768}); c.set_default_timeout(20000)
            if init: c.add_init_script(init)
            return c

        def ouvrir(c, err, suite='', tous=True):
            pg = c.new_page(); pg.on('pageerror', lambda e: err.append(str(e)[:200])); pg.on('console', lambda m: err.append(m.text[:200]) if m.type == 'error' else None)
            pg.goto(base + 'index.html?qualite=mini' + suite, wait_until='load'); pg.wait_for_function('() => window.atelierPret === true', timeout=60000)
            if tous: pg.evaluate('async () => { for (const R of ROBOTS) await robotPret(R.id); }')
            return pg

        def differences(a, z, chemin=''):
            if isinstance(a, dict) and isinstance(z, dict): return [d for k in sorted(set(a) | set(z)) for d in differences(a.get(k), z.get(k), f'{chemin}.{k}')]
            if isinstance(a, list) and isinstance(z, list) and len(a) == len(z): return [d for i, (x, y) in enumerate(zip(a, z)) for d in differences(x, y, f'{chemin}[{i}]')]
            return [] if a == z else [f'{chemin[1:]} : {str(a)[:60]} → {str(z)[:60]}']

        if 'papier' in parties:
            err = []; c = contexte("localStorage.getItem('atelier2-theme') || localStorage.setItem('atelier2-theme', 'dark')"); pg = ouvrir(c, err)
            pg.evaluate(TRAVAIL); taille = pg.evaluate('() => [T.w, T.h, T.camera.aspect]')
            pg.click('#settings summary'); pg.click('#crbtn'); note('compte rendu ouvert depuis le menu Plus', pg.evaluate("() => $('cr').open && !$('settings').open"))
            pg.fill('#cr-nom', '<b>Zoé</b> \\ "Durand"'); v = pg.evaluate("() => [document.querySelector('#cr-f .cr-qui').textContent, document.querySelectorAll('.cr-qui *').length, JSON.parse(localStorage.getItem('atelier2-eleve')).nom]")
            note('un nom avec des balises s’affiche tel quel, et il est gardé', v == ['<b>Zoé</b> \\ "Durand"', 0, '<b>Zoé</b> \\ "Durand"'], v)
            pg.evaluate("() => { window._t = []; window.addEventListener('beforeprint', () => _t.push(document.title)); window.addEventListener('afterprint', () => _t.push(document.title)); }"); titre = pg.title()
            n, formats, couleurs = pages_pdf(pg.pdf(prefer_css_page_size=True)); note('imprimé en A4 portrait, une ou deux pages', 1 <= n <= 2 and all(abs(x - 595) < 2 and abs(y - 842) < 2 for x, y in formats), f'{n} page(s), {formats}')
            note('noir sur blanc, même en thème sombre', not couleurs and pg.evaluate('() => theme') == 'dark', couleurs)
            t = pg.evaluate('() => _t'); note('nom du fichier proposé, puis titre rendu', len(t) == 2 and re.fullmatch(r'Compte rendu .*Zoé.*Durand.* \d{4}-\d\d-\d\d', t[0]) and not re.search(r'[\\/:*?"<>|]', t[0]) and t[1] == titre == pg.title(), t)
            pg.emulate_media(media='print'); v = pg.evaluate("() => { const S = e => getComputedStyle(e), P = $('cr-papier'); return [S(P).display, S(P).color, S(document.body).backgroundColor, [...document.body.children].filter(e => e !== P && S(e).display !== 'none').length, [...P.querySelectorAll('*')].filter(e => { const m = S(e).color.match(/[\\d.]+/g).map(Number); return Math.max(...m.slice(0, 3)) > 1; }).length]; }"); pg.emulate_media(media='screen')
            note('ni scène, ni panneau, ni fenêtre sur le papier', v == ['block', 'rgb(0, 0, 0)', 'rgb(255, 255, 255)', 0, 0], v)
            note('la scène n’a pas bougé', pg.evaluate('() => [T.w, T.h, T.camera.aspect]') == taille, taille)
            pg.keyboard.press('Escape'); pg.wait_for_timeout(200); note('Échap ferme, le clavier revient au menu Plus', pg.evaluate("() => !$('cr').open && document.activeElement.matches('#settings summary') && !$('cr-papier').innerHTML && !document.documentElement.classList.contains('cr-on')"))
            pg.keyboard.press('Control+k'); pg.keyboard.type('compte rendu'); pg.keyboard.press('Enter'); pg.wait_for_timeout(200); note('et par la recherche', pg.evaluate("() => $('cr').open"))
            note('aucune erreur dans la console (papier)', not err, err[:3]); c.close()

        if 'neuf' in parties:
            err = []; c = contexte(); pg = ouvrir(c, err); pg.wait_for_timeout(600); premier = pg.evaluate(ETAT); c.close()
            c = contexte("if (!sessionStorage.vu) { sessionStorage.vu = 1; Object.entries({ quality: 'mini', theme: 'dark', decor: 'studio', cards: '{\"proj\":true}', touches: '0' }).forEach(([k, v]) => localStorage.setItem('atelier2-' + k, v)); }"); pg = ouvrir(c, err); garde = pg.evaluate("() => NEUF_GARDE.map(k => localStorage.getItem(k))")
            fait = pg.evaluate(TRAVAIL); note('un vrai travail avant d’effacer', fait == {'lecons': 1, 'rep': {'moteurs': 1, 'mgd': 0}, 'calc': '1,2', 'postes': ['colle', 'pate'], 'comment': {'colle': 1, 'pate': 0}}, fait); v = pg.evaluate(DESORDRE); note('et du désordre', v == [True, 'lecons'], v)
            d0 = differences(premier, pg.evaluate(ETAT)); v = pg.evaluate(NEUF); pg.wait_for_timeout(1500); d = differences(premier, pg.evaluate(ETAT))
            note('confirmation : ce qui part, et le clavier sur « Annuler »', v[0] == 'neuf-non' and all(x in v[1] for x in ('1 leçon faite', '2 réponses', '1 calcul à la main', '2 postes réussis', '3 programmes', 'Le mien', 'Zoé', 'compte rendu')) and 'C’est fait' in v[2] and not v[3], v[1])
            note('sans recharger, l’atelier est celui d’une première visite', not d and len(d0) > 40, d[:6] or f'{len(d0)} différences avant, aucune après')
            note('l’ordinateur garde ses réglages', pg.evaluate("() => NEUF_GARDE.map(k => localStorage.getItem(k))") == garde and pg.evaluate("() => theme === 'dark' && !TOUCHES && document.documentElement.classList.contains('proj') && !DECOR.photo && T.quality === 'mini'"), garde)
            pg.reload(); pg.wait_for_function('() => window.atelierPret === true', timeout=60000); pg.evaluate('async () => { for (const R of ROBOTS) await robotPret(R.id); }'); pg.wait_for_timeout(600); d = differences(premier, pg.evaluate(ETAT))
            note('rechargé : toujours neuf', not d, d[:6]); note('et le nouvel élève travaille', pg.evaluate(TRAVAIL) == fait)
            note('aucune erreur dans la console (nouvel élève)', not err, err[:3]); c.close()
            # Tout de suite après l'ouverture : les autres robots ne sont pas encore construits
            err = []; c = contexte(); pg = ouvrir(c, err, '#scara/programme/vissage', tous=False); pg.evaluate(NEUF); pg.wait_for_timeout(500); v = pg.evaluate(VIDE)
            note('possible dès la première image', v['ecran'] == 'piloter r2' and not err, (v['ecran'], err[:2])); c.close()

        if 'onglets' in parties:
            err = []; c = contexte(); A = ouvrir(c, err); A.evaluate(TRAVAIL); B = ouvrir(c, err, '#r2/programme/colle'); B.bring_to_front()
            v = B.evaluate(VIDE); note('le second onglet a le travail du premier élève', v['lecons'] == 4 and 'colle' in v['postes'] and v['nom'] == 'Zoé', v['postes'][:90])
            B.evaluate('() => { wkDemo(cur); runProg(cur); }'); marche = B.evaluate('() => !!playing'); A.bring_to_front(); A.evaluate(NEUF); B.wait_for_timeout(800); v = B.evaluate(VIDE)
            note('« Nouvel élève » dans l’un : l’autre oublie aussi, même en plein programme, et le dit', marche and {k: v[k] for k in RIEN} == RIEN and v['ecran'] == 'piloter r2' and 'autre onglet' in v['dit'] and not B.evaluate('() => !!playing'), v)
            B.bring_to_front(); B.evaluate("() => { selectRobot('r3'); prgAdd(cur, 'J'); MSF.r3.add(0); msSave(); refresh(); }"); A.wait_for_timeout(300)
            v = A.evaluate("() => ['wk', 'wk-comment', 'prog', 'ms-rep', 'ms-calc', 'ms-fait'].map(k => localStorage.getItem('atelier2-' + k))"); note('ce qu’il fait ensuite est au nouvel élève, sans rien de l’ancien', not re.search('colle|pate|moteurs|mgd|etui', ''.join(v)) and '"r3":{"libre"' in v[2] and '"r3":[0]' in v[5], v)
            note('et arrive dans le premier', A.evaluate('() => MSF.r3.has(0) && Object.keys(PRG_MEM.r3 || {}).join()') == 'libre')
            # Un onglet qui n'a pas reçu l'événement (mis en veille par le navigateur) : il s'en aperçoit en enregistrant
            A.evaluate(TRAVAIL); B.wait_for_timeout(400); D = c.new_page(); D.add_init_script("const f = window.addEventListener; window.addEventListener = function (t, ...a) { if (t !== 'storage') f.call(this, t, ...a); };"); D.goto(base + 'index.html?qualite=mini#r2/programme', wait_until='load'); D.wait_for_function('() => window.atelierPret === true', timeout=60000)
            avant = D.evaluate(VIDE)['lecons']; A.bring_to_front(); A.evaluate(NEUF); D.wait_for_timeout(400); sourd = D.evaluate(VIDE)['lecons']; D.bring_to_front(); D.evaluate("() => { prgAdd(cur, 'J'); }"); D.wait_for_timeout(300); v = D.evaluate(VIDE); s = D.evaluate("() => ['wk', 'wk-comment', 'prog', 'ms-rep', 'ms-calc'].map(k => localStorage.getItem('atelier2-' + k)).join()")
            note('un onglet qui n’a pas été prévenu ne réécrit pas l’ancien travail', avant == sourd > 3 and v['lecons'] == 0 and not re.search('colle|pate|moteurs|mgd|etui', s), (avant, sourd, v['lecons'], s))
            note('aucune erreur dans la console (onglets)', not err, err[:3]); c.close()

        if 'refus' in parties:
            err = []; c = contexte("Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('refus', 'SecurityError'); } });"); pg = ouvrir(c, err); fait = pg.evaluate(TRAVAIL)
            pg.evaluate("() => document.getElementById('crbtn').click()"); v = pg.evaluate("() => $('cr-f').innerText.replace(/\\s+/g, ' ')"); note('stockage refusé : le compte rendu marche', fait['postes'] == ['colle', 'pate'] and 'Zoé' in v and 'Réussi avec l’exemple' in v and 'Réussi seul' in v, v[:80])
            pg.evaluate("() => $('cr').close()"); pg.evaluate(NEUF); pg.wait_for_timeout(300); v = pg.evaluate(VIDE); note('stockage refusé : « Nouvel élève » aussi', {k: v[k] for k in RIEN} == RIEN and not err, (v, err[:2])); c.close()
        b.close()
    return res


class CompteRendu(unittest.TestCase):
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
