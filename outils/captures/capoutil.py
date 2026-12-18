"""Captures de près de l'outil d'un robot (la caméra vise le point piloté), interface masquée.

py -3.12 outils/captures/capoutil.py [--site] sortie prefixe plan [plan ...]

plan = robot:atelier:dx,dy,dz[:js]
  robot    r2 | r3 | scara | r6 | delta ; atelier : numéro (0, 1, 2) ou - ; dx,dy,dz : position de la caméra par rapport au point piloté (mm)
  js       code évalué avant la capture (ex. « R.grip = 1 » pour fermer la pince), R = le robot
Les repères, poignées et étiquettes sont masqués pour voir l'outil.
"""
import sys, os
sys.stdout.reconfigure(encoding="utf-8", errors="replace")
from playwright.sync_api import sync_playwright
from ouvrir import adresse, attendre

arg = [a for a in sys.argv[1:] if a != '--site']
out, pre, plans = arg[0], arg[1], arg[2:]
os.makedirs(out, exist_ok=True)
racine = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
url = adresse(site='--site' in sys.argv)
CACHE = """
header.top, aside, #drawer, #hud, #pad, #labels, #alerts, .band, #stage > .views, #scol, .guide, .sleg, .tour, .coach, .toast, [class*="tour"] { display: none !important; }
#stage { position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important; z-index: 1; margin: 0 !important; border-radius: 0 !important; }
body { overflow: hidden !important; }
"""
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1400, 'height': 900})
    errs = []
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append(m.type + ': ' + m.text[:300]) if m.type in ('error', 'warning') else None)
    pg.goto(url); attendre(pg); pg.wait_for_timeout(6000)
    pg.add_style_tag(content=CACHE); pg.evaluate("() => window.dispatchEvent(new Event('resize'))")
    for k, plan in enumerate(plans):
        r, wk, d, js = (plan.split(':', 3) + ['', ''])[:4]
        code = f"selectRobot('{r}'); const R = byId['{r}'];" + (f" wkOpen(R, {wk});" if wk not in ('-', '') else '')
        pg.evaluate('() => { ' + code + ' }'); attendre(pg, r); pg.wait_for_timeout(1500)
        if js: pg.evaluate(f"() => {{ const R = byId['{r}']; {js} }}"); attendre(pg); pg.wait_for_timeout(600)
        dx, dy, dz = [float(x) for x in d.split(',')]
        pg.evaluate(f"""() => {{ const R = byId['{r}'], v = new THREE.Vector3(); R.body.tcp.getWorldPosition(v); R.g3.worldToLocal(v);
            goView({{ pos: [v.x + {dx}, v.y + {dy}, v.z + {dz}], target: [v.x, v.y, v.z + 12] }}, true);
            T.scene.traverse(o => {{ if (o.isLine || o.isSprite || o.isArrowHelper || (o.material && o.material.depthTest === false)) o.visible = false; }}); }}""")
        pg.wait_for_timeout(1800)
        nom = f"{pre}_{k}_{r}_{wk}.png".replace('-', 'x')
        pg.screenshot(path=os.path.join(out, nom)); print('→', nom)
    print('erreurs :', errs[:10] or 'aucune')
