"""Captures des ateliers. py -3.12 outils/captures/capwk.py html sortie prefixe robot:index[:vue] ... (vue : nom pour goView, sinon la vue de l'atelier)
html : atelier_autonome.html (ou une copie), ou « site » pour le site (dist/, servi en local)."""
import sys, os
from playwright.sync_api import sync_playwright
from ouvrir import adresse, attendre
html, out, pre = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(out, exist_ok=True)
url = adresse(html)
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1600, 'height': 940})
    errs = []
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append(m.type + ': ' + m.text[:300]) if m.type in ('error', 'warning') else None)
    pg.goto(url); attendre(pg); pg.wait_for_timeout(6000)
    for a in sys.argv[4:]:
        r, i, *v = a.split(':')
        js = f"selectRobot('{r}'); const R = byId['{r}']; wkOpen(R, {i}); " + (f"goView('{v[0]}', true);" if v else '') + " return WORKS['{r}'][{i}].title;".replace('{r}', r).replace('{i}', i)
        print(a, '→', pg.evaluate('() => { ' + js + ' }'))
        attendre(pg, r); pg.wait_for_timeout(2500)
        pg.screenshot(path=os.path.join(out, f'{pre}_{r}_{i}.png'))
    print('erreurs :', errs[:10] or 'aucune')
    b.close()
