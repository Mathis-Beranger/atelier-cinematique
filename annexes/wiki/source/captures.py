"""Captures d'une page du glossaire, aux deux tailles (1366 × 768 et 390 × 844) : à regarder, un test vert ne suffit pas.

    py -3.12 annexes/wiki/source/captures.py <page> <dossier> [#etape] [état::js::attente en ms]…  [--jour] [--ordi | --tel] [--entier]

Sans #etape : toutes les étapes, une image chacune. Avec : cette étape seule, puis chaque état demandé ; js est évalué dans la page
([...document.querySelectorAll('.app button')].find(b => b.innerText.includes('Pause')).click()…). --entier : toute la hauteur sur téléphone.
"""
import pathlib, re, sys
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from pilote import GPU, ICI, TAILLES, WIKI

args = [a for a in sys.argv[1:] if not a.startswith('--')]; opt = {a for a in sys.argv[1:] if a.startswith('--')}
page, dossier, *etats = args; pathlib.Path(dossier).mkdir(parents=True, exist_ok=True)
etapes = [e[1:] for e in etats if e.startswith('#')] or re.findall(r"'([\w-]+)'", re.search(r'Coque\.etapes\(\[(.*?)\]', (ICI / (page + '.html')).read_text(encoding='utf-8')).group(1))
etats = [e for e in etats if not e.startswith('#')]
with sync_playwright() as p:
    b = p.chromium.launch(args=GPU)
    for taille in [t for t in TAILLES if not opt & {'--ordi', '--tel'} or '--' + t in opt]:
        for etape in etapes:
            c = b.new_context(**TAILLES[taille]); g = c.new_page(); err = []
            g.on('pageerror', lambda e: err.append(str(e))); g.on('console', lambda m: err.append(m.text) if m.type in ('error', 'warning') else None)
            g.goto((WIKI / (page + '.html')).as_uri() + '#' + etape); g.wait_for_function('window.pagePrete === true', timeout=60000)
            if '--jour' in opt:
                g.click('[aria-label="Passer en clair"]')
            g.wait_for_timeout(1500)
            for e in etats or ['']:
                nom, js, ms = (e.split('::') + ['', ''])[:3]
                if js:
                    g.evaluate(js)
                g.wait_for_timeout(int(ms or 600))
                f = pathlib.Path(dossier) / f"{page}_{taille}{'_jour' if '--jour' in opt else ''}_{etape}{'_' + nom if nom else ''}.png"
                g.screenshot(path=str(f), full_page='--entier' in opt and taille == 'tel'); print(f)
            if err:
                print('CONSOLE', taille, etape, err)
            c.close()
    b.close()
