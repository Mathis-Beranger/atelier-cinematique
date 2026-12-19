"""Captures des ateliers. py -3.12 outils/captures/capwk.py html sortie prefixe robot:index[:vue] ... (vue : nom pour goView, sinon la vue de l'atelier)
html : atelier_autonome.html (ou une copie), ou « site » pour le site (dist/, servi en local)."""
import sys, os
from playwright.sync_api import sync_playwright
from ouvrir import adresse, attendre, page_atelier
html, out, pre = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(out, exist_ok=True)
with sync_playwright() as p:
    b, pg, errs = page_atelier(p, adresse(html))
    for a in sys.argv[4:]:
        r, i, *v = a.split(':')
        js = f"selectRobot('{r}'); const R = byId['{r}']; wkOpen(R, {i}); " + (f"goView('{v[0]}', true);" if v else '') + " return WORKS['{r}'][{i}].title;".replace('{r}', r).replace('{i}', i)
        print(a, '→', pg.evaluate('() => { ' + js + ' }'))
        attendre(pg, r); pg.wait_for_timeout(2500)
        pg.screenshot(path=os.path.join(out, f'{pre}_{r}_{i}.png'))
    print('erreurs :', errs[:10] or 'aucune')
    b.close()
