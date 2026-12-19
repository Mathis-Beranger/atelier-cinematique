"""Captures de l'inspecteur. py -3.12 outils/captures/cap.py html sortie robot [actions…] ; action = js à évaluer puis capture (nom=js).
html : atelier_autonome.html (ou une copie), ou « site » pour le site (dist/, servi en local)."""
import sys, os
from playwright.sync_api import sync_playwright
from ouvrir import adresse, attendre, page_atelier
html, out, rob = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(out, exist_ok=True)
with sync_playwright() as p:
    b, pg, errs = page_atelier(p, adresse(html) + '?inspecter=' + rob)
    for a in sys.argv[4:]:
        nom, js = a.split('=', 1)
        if js:
            r = pg.evaluate('() => { ' + js + ' }')
            if r is not None: print(nom, '→', r)
            attendre(pg)                                    # le js a pu changer de robot ou faire lire des modèles
        pg.wait_for_timeout(1500)
        pg.screenshot(path=os.path.join(out, f'{rob}_{nom}.png'))
    print('erreurs :', errs[:10] or 'aucune')
    b.close()
