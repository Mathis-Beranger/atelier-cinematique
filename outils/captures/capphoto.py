"""Captures 3840 × 2160 de l'image photographique (src/photo/) : attend window.photoPret, puis enregistre.
py -3.12 outils/captures/capphoto.py <dossier> [html|site] [--nu] [--sombre] robot[:nom[=js]] …
  robot : r6, r2, r3, scara, delta (inspecteur) ou atelier:<robot> (scène) ; js : évalué avant la prise (ex. inspFocus(…))
  --nu : l'interface masquée ; --reel : aussi l'image temps réel du même cadrage (nom_reel.png) ; --delai S : attente maximale
Affiche le bilan de chaque prise (PHOTO.bilan : temps, mémoire, échantillons) et la pire image."""
import json, os, sys
from playwright.sync_api import sync_playwright
from ouvrir import GPU, adresse, attendre
A = sys.argv[1:]
opt = {k: k in A for k in ('--nu', '--sombre', '--reel')}
delai = int(A[A.index('--delai') + 1]) if '--delai' in A else 180
A = [a for i, a in enumerate(A) if not a.startswith('--') and not (i and A[i - 1] == '--delai')]
sortie, html = A[0], 'atelier_autonome.html' if A[1] == 'html' else A[1]
os.makedirs(sortie, exist_ok=True)
CACHE = 'html.capture #inspGl ~ * { display: none !important; }'      # pendant la prise seulement : l'inspecteur cadre le robot entre ses panneaux
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=GPU)
    pg = b.new_page(viewport={'width': 1920, 'height': 1080}, device_scale_factor=2)
    errs = []
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append(m.type + ': ' + m.text[:3000]) if m.type in ('error', 'warning') else None)
    pg.goto(adresse(html if html != 'site' else None, html == 'site') + '?photo=1'); attendre(pg)
    pg.evaluate("() => { if (typeof guideClose === 'function') guideClose(); }")
    if opt['--nu']: pg.add_style_tag(content=CACHE)
    if opt['--sombre']: pg.evaluate("() => setTheme('dark')")
    robot = None
    for a in A[2:]:
        tete, _, js = a.partition('=')
        lieu, _, nom = tete.partition(':')
        if lieu == 'atelier':
            if robot: pg.evaluate("() => { if (INSP.on) inspClose(); }")
            r, _, nom = nom.partition(':'); robot = None
            pg.evaluate("(r) => selectRobot(r)", r); attendre(pg, r)
        else:
            r = lieu
            if r != robot:
                pg.evaluate("(r) => { if (INSP.on) inspClose(); selectRobot(r); }", r); attendre(pg, r)
                pg.evaluate("(r) => { inspOpen(byId[r]); }", r); attendre(pg, r); pg.wait_for_timeout(2500); robot = r
        if js: pg.evaluate("() => { " + js + " }"); attendre(pg)
        pg.wait_for_timeout(600)
        nom = (r + '_' + (nom or 'vue'))
        if opt['--reel']:
            pg.evaluate("() => { PHOTO.erreur = 'pause'; PHOTO.q = null; photoArret(); }"); pg.wait_for_timeout(1500); pg.screenshot(path=os.path.join(sortie, nom + '_reel.png'), timeout=60000)
            pg.evaluate("() => { PHOTO.erreur = null; PHOTO.q = null; }")
        try: pg.wait_for_function("() => window.photoPret === true || PHOTO.erreur", timeout=delai * 1000)
        except Exception: print(nom, ': pas prête en', delai, 's')
        pg.evaluate("() => document.documentElement.classList.add('capture')"); pg.wait_for_timeout(200)
        pg.screenshot(path=os.path.join(sortie, nom + '.png'), timeout=60000)
        pg.evaluate("() => document.documentElement.classList.remove('capture')")
        print(nom, json.dumps(pg.evaluate("() => ({ ...PHOTO.bilan, pret: window.photoPret, erreur: PHOTO.erreur })")), flush=True)
    print('erreurs :', errs[:8] or 'aucune')
    b.close()
