"""Captures d'une page du glossaire, aux deux tailles (1366 × 768 et 390 × 844) : à regarder, un test vert ne suffit pas.

    py -3.12 annexes/wiki/source/captures.py <page> <dossier> [état::js::attente en ms]…  [--sombre] [--ordi | --tel] [--entier]

Sans état : la page telle qu'elle s'ouvre. js est évalué dans la page (regle('charge', 200), $('e-inv').click()…). --entier : toute la hauteur sur téléphone.
"""
import pathlib, sys
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from pilote import GPU, TAILLES, WIKI

args = [a for a in sys.argv[1:] if not a.startswith('--')]; opt = {a for a in sys.argv[1:] if a.startswith('--')}
page, dossier, *etats = args; pathlib.Path(dossier).mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(args=GPU)
    for taille in [t for t in TAILLES if not opt & {'--ordi', '--tel'} or '--' + t in opt]:
        c = b.new_context(**TAILLES[taille], color_scheme='dark' if '--sombre' in opt else 'light'); g = c.new_page(); err = []
        g.on('pageerror', lambda e: err.append(str(e))); g.on('console', lambda m: err.append(m.text) if m.type in ('error', 'warning') else None)
        g.goto((WIKI / (page + '.html')).as_uri()); g.wait_for_function('window.pagePrete === true', timeout=60000); g.wait_for_timeout(1500)
        for e in etats or ['ouverture']:
            nom, js, ms = (e.split('::') + ['', ''])[:3]
            if js:
                g.evaluate(js)
            g.wait_for_timeout(int(ms or 600))
            f = pathlib.Path(dossier) / f"{page}_{taille}{'_sombre' if '--sombre' in opt else ''}_{nom}.png"
            g.screenshot(path=str(f), full_page='--entier' in opt and taille == 'tel'); print(f)
        if err:
            print('CONSOLE', taille, err)
    b.close()
