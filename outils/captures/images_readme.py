"""Refait les captures du README (docs/images/01 à 10, 1600 × 900), prises sur le site : modèles et matières en pleine qualité.

py -3.12 outils/captures/images_readme.py [--essai DOSSIER] [numéro …]
  sans numéro : toutes ; --essai : les écrit dans DOSSIER, sans toucher à docs/images/.
La bannière (00) est une illustration, pas une capture : elle n'est pas refaite ici.
"""
import io, os, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
from PIL import Image
from playwright.sync_api import sync_playwright
from ouvrir import RACINE, adresse, attendre, page_atelier


def poste(n):
    return f"ecranSet('programme'); document.querySelector('#mission [data-wk=\"{n}\"]').click(); document.querySelector('#wk-demo').click()"


# nom, robot, mise en place (js), attente (ms) avant la photo ; « lancer » : le programme du poste tourne pendant cette attente
PLANS = [
    ('01_atelier_6axes', 'r6', poste(0), 5200, True),
    ('02_chargement_tour', 'r6', poste(1), 4200, True),
    ('03_delta_chocolats', 'delta', poste(0), 2500, True),
    ('04_ecorche', 'r6', "aspectSet('ecorche'); refresh(); zoomer(0.7)", 3500, False),
    ('05_inspecteur', 'r6', 'inspOpen(cur)', 4000, False),
    ('06_servomoteur', 'r6', "inspOpen(cur); inspFocus(INSP.units.find(u => u.org && u.org.key === 'servo').org)", 5000, False),
    ('07_labo_harmonic_drive', 'r6', "inspOpen(cur); physOpen('hd', inspPhysCtx(null))", 4000, False),
    ('08_piloter', 'r6', '', 2500, False),
    ('09_courbes', 'r6', "ecranSet('courbes')", 2500, False),
    ('10_lecons', 'r2', "ecranSet('lecons')", 2500, False),
]

args = sys.argv[1:]
sortie = os.path.join(RACINE, 'docs', 'images')
if '--essai' in args:
    i = args.index('--essai'); sortie = args[i + 1]; del args[i:i + 2]; os.makedirs(sortie, exist_ok=True)
with sync_playwright() as p:
    for nom, robot, js, attente, lancer in PLANS:
        if args and nom[:2] not in args: continue
        b, pg, erreurs = page_atelier(p, adresse(site=True), 1600, 900)                 # une page neuve par image : l'état de l'une ne déteint pas sur la suivante
        pg.add_style_tag(content='.ici, #ici, #inspIci { display: none !important }')     # la bulle « Commence ici » s'en va au premier geste
        pg.evaluate(f"() => {{ if (cur.id !== '{robot}') selectRobot('{robot}'); refresh() }}"); attendre(pg, robot)
        pg.evaluate('() => {' + js + '}'); attendre(pg); pg.wait_for_timeout(2500)
        if lancer: pg.evaluate("() => document.querySelector('#prgrun').click()")
        pg.wait_for_timeout(attente)
        f = os.path.join(sortie, nom + '.jpg')
        Image.open(io.BytesIO(pg.screenshot())).convert('RGB').save(f, quality=88, optimize=True, progressive=True)
        print('→', f, f'{os.path.getsize(f) / 1e3:.0f} ko', erreurs[:3] or ''); b.close()
