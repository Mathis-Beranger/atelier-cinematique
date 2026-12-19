"""Captures de la scène 3D, interface masquée (ou non), pour juger le réalisme à l'œil.

py -3.12 outils/captures/capvue.py [--ui] [--sombre] [--site] sortie prefixe plan [plan ...]
  --site : le site (dist/, servi en local) au lieu du fichier autonome

plan = robot[:atelier][:vue][:js]
  robot   r2 | r3 | scara | r6 | delta
  atelier numéro de l'atelier (0, 1, 2) ou - (pas d'atelier)
  vue     face | cote | dessus | iso | operateur | - (vue par défaut)
          ou px,py,pz,tx,ty,tz (position et cible de la caméra, mm, repère du robot)
  js      code évalué juste avant la capture (facultatif)

Exemple : py -3.12 outils/captures/capvue.py captures/2026-12-07_x avant r6:0 r6:0:operateur delta:-:iso
"""
import sys, os
sys.stdout.reconfigure(encoding="utf-8", errors="replace")
from playwright.sync_api import sync_playwright
from ouvrir import CACHE, adresse, attendre, page_atelier

args = sys.argv[1:]
ui = '--ui' in args; sombre = '--sombre' in args
args = [a for a in args if not a.startswith('--')]
out, pre, plans = args[0], args[1], args[2:]
os.makedirs(out, exist_ok=True)
with sync_playwright() as p:
    b, pg, errs = page_atelier(p, adresse(site='--site' in sys.argv))
    if not ui:
        pg.add_style_tag(content=CACHE)
        pg.evaluate("() => window.dispatchEvent(new Event('resize'))")
    if sombre:
        pg.evaluate("() => setTheme('dark')"); pg.wait_for_timeout(600)
    for k, plan in enumerate(plans):
        r, wk, vue, js = (plan.split(':', 3) + ['-', '-', '-'])[:4]
        if js == '-': js = ''
        code = f"selectRobot('{r}'); const R = byId['{r}'];"
        if wk not in ('-', ''): code += f" wkOpen(R, {wk});"
        pg.evaluate('() => { ' + code + ' }'); attendre(pg, r); pg.wait_for_timeout(1200)
        if vue not in ('-', ''):
            if ',' in vue:
                v = [float(x) for x in vue.split(',')]
                pg.evaluate(f"() => goView({{ pos: [{v[0]}, {v[1]}, {v[2]}], target: [{v[3]}, {v[4]}, {v[5]}] }}, true)")
            else:
                pg.evaluate(f"() => goView('{vue}', true)")
        if js:
            r_ = pg.evaluate('() => { ' + js + ' }')
            if r_ is not None: print(plan, '→', r_)
            attendre(pg)                                    # le js a pu ouvrir l'écorché ou l'inspecteur (site : organes internes lus à la demande)
        pg.wait_for_timeout(2200)
        nom = f"{pre}_{k}_{r}_{wk}_{vue if ',' not in vue else 'cam'}.png".replace('-', 'x')
        pg.screenshot(path=os.path.join(out, nom)); print('→', nom)
    print('erreurs :', errs[:10] or 'aucune')
    b.close()
