"""Mesure de fluidité de l'atelier, scène par scène. py -3.12 outils/mesurer_perf.py [site] [--qualite haute] [filtre…]

Pour chaque scène : temps d'une image (ms, médiane et 95e centile ; le rendu est attendu jusqu'au bout par gl.finish, donc le temps du
GPU est compté), part du rendu, appels de dessin, triangles, programmes, textures. Chromium avec GPU, fenêtre 1920 × 1080.
Le temps mesuré est celui du travail (JS + GPU) d'une image, pas la cadence affichée : 16,7 ms = 60 images/s tenues."""
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'captures'))
from playwright.sync_api import sync_playwright  # noqa: E402
from ouvrir import adresse, attendre  # noqa: E402

args = sys.argv[1:]
site = 'site' in args
qualite = args[args.index('--qualite') + 1] if '--qualite' in args else None
filtres = [a for a in args if a != 'site' and not a.startswith('--') and a != qualite]

# nom, paramètres d'URL, js de mise en place
SCENES = [(f'atelier {r}', '', f"selectRobot('{r}'); guideClose();") for r in ('r2', 'r3', 'scara', 'r6', 'delta')]
SCENES += [(f'ecorche {r}', '', f"selectRobot('{r}'); guideClose(); ecorche = true;") for r in ('scara', 'r6', 'delta')]
SCENES += [(f'schema {r}', '', f"selectRobot('{r}'); guideClose(); schema = true;") for r in ('r6',)]
SCENES += [(f'inspecteur {r}', f'inspecter={r}', '') for r in ('r2', 'scara', 'r6', 'delta')]
SCENES += [(f'labo {k}', 'inspecter=r6', f"physOpen('{k}', inspPhysCtx(null));") for k in ('servo', 'hd', 'rv', 'courroie', 'derive')]

SONDE = """() => { const R = T.renderer, gl = R.getContext(), rendre = R.render.bind(R), S = window.__perf = { f: [], r: [], n: 0 };
  let tr = 0; R.render = (s, c) => { const t = performance.now(); rendre(s, c); gl.finish(); tr += performance.now() - t; };
  const boucle = window.frame; window.frame = now => { const t = performance.now(); tr = 0; T.fcap = 0; boucle(now); S.f.push(performance.now() - t); S.r.push(tr); };
  REPOS.t = 1e15; }"""          # jamais « au repos » pendant la mesure : chaque image est faite
LIRE = """() => { const S = window.__perf, R = T.renderer, i = R.info, q = (a, p) => { const b = a.slice().sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(b.length * p))]; };
  const f = S.f.slice(-150), r = S.r.slice(-150); R.getSize(S.sz = new THREE.Vector2());
  return { n: f.length, med: q(f, 0.5), p95: q(f, 0.95), rendu: q(r, 0.5), appels: i.render.calls, tri: i.render.triangles, prog: i.programs.length, tex: i.memory.textures, geo: i.memory.geometries,
    px: Math.round(S.sz.x * R.getPixelRatio()) + ' x ' + Math.round(S.sz.y * R.getPixelRatio()), q: T.quality + (T.qs && T.qs.level !== T.quality ? ' (' + T.qs.level + ')' : '') }; }"""

res = []
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit'])
    for nom, url, js in SCENES:
        if filtres and not any(f in nom for f in filtres):
            continue
        pg = b.new_page(viewport={'width': 1920, 'height': 1080})
        par = '&'.join(x for x in (url, 'qualite=' + qualite if qualite else '') if x)
        pg.goto(adresse('site' if site else None) + ('?' + par if par else ''))
        attendre(pg)
        pg.wait_for_timeout(3500 if url else 1500)
        if js:
            pg.evaluate('() => { ' + js + ' }')
            attendre(pg)                                    # robot choisi, écorché : plus rien en cours de lecture ni de construction
        pg.wait_for_timeout(2500)
        pg.evaluate(SONDE)
        pg.wait_for_timeout(4000)
        m = pg.evaluate(LIRE)
        m['nom'] = nom
        res.append(m)
        print(f"{nom:18s} {m['med']:6.1f} ms (p95 {m['p95']:6.1f}, rendu {m['rendu']:6.1f})  {m['appels']:5d} appels  {m['tri'] / 1e6:5.2f} M tri  {m['prog']:3d} prog  {m['tex']:3d} tex  {m['px']}  {m['q']}  n={m['n']}", flush=True)
        pg.close()
    b.close()
if '--json' in args:
    print(json.dumps(res))
