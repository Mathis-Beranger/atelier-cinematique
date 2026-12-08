"""Vérification automatique de atelier_autonome.html : ?debug (nœud outil ↔ MGD) + ?test (tests intégrés) + erreurs console.

    py -3.12 outils/verifier.py                 # reconstruit atelier_autonome.html depuis src/, puis le vérifie
    py -3.12 outils/verifier.py autre.html      # vérifie une autre copie telle quelle (ex. une sauvegarde, pour comparer)
    py -3.12 outils/verifier.py --logiciel      # sans carte graphique (rendu logiciel, plus lent) : intégration continue

Les erreurs de la console sont ramenées à leur fichier source (src/…:ligne) quand elles citent une ligne du HTML.
Code de sortie 0 = tout est bon. Ne remplace pas les captures (outils/captures/) : il faut toujours REGARDER le rendu.
"""
import sys, os, re
from playwright.sync_api import sync_playwright

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import carte
sys.stdout.reconfigure(encoding='utf-8')
LOGICIEL = '--logiciel' in sys.argv
ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
if ARGS:
    html, source = ARGS[0], False
else:
    import subprocess
    if subprocess.call([sys.executable, os.path.join(ICI, 'construire.py')]) != 0:
        sys.exit('RÉSULTAT : ÉCHEC (construction impossible)')
    html, source = os.path.join(ICI, '..', 'atelier_autonome.html'), True
url = 'file:///' + os.path.abspath(html).replace(os.sep, '/') + '?debug&test'


def situer(t):
    """Ajoute l'emplacement dans src/ aux numéros de ligne du HTML cités dans un message (seulement pour le HTML construit)."""
    if not source: return t
    vus = []
    for m in re.finditer(r'atelier_autonome\.html:(\d+)', t):
        loc = carte.ligne_html(int(m.group(1)))
        if loc not in vus: vus.append(loc)
    return t + ('  [' + ' ; '.join(vus[:3]) + ']' if vus else '')

msgs, errs = [], []
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] if LOGICIEL
                          else ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1400, 'height': 900})
    pg.on('pageerror', lambda e: errs.append(situer('pageerror : ' + str(e)[:300] + ' ' + (getattr(e, 'stack', '') or '')[:400])))

    def console(m):
        if m.type == 'log':
            msgs.append(m.text)
        elif m.type in ('error', 'warning'):
            loc = m.location or {}
            ou = f" ({loc.get('url', '').rsplit('/', 1)[-1]}:{loc.get('lineNumber', 0) + 1})" if loc.get('url') else ''
            (msgs if m.text.startswith('Tests intégrés') else errs).append(situer(m.type + ' : ' + m.text[:600] + ou))
    pg.on('console', console)
    pg.goto(url, timeout=600000 if LOGICIEL else 120000)      # les tests intégrés tournent pendant le chargement de la page
    for _ in range(1200 if LOGICIEL else 240):  # jusqu'à 10 min en rendu logiciel, 2 min sinon
        if any('Tests intégrés' in t for t in msgs + errs):
            break
        pg.wait_for_timeout(500)
    pg.wait_for_timeout(1000)
    b.close()

ok = True
print('— ?debug —')
pire = 0.0
for t in msgs:
    if t.startswith('TCP ') or 'écart max' in t or 'ignorées' in t:
        print('  ' + t[:220])
        m = re.search(r'écart max ([0-9.eE+-]+)', t)
        if m and t.startswith('TCP '):
            pire = max(pire, float(m.group(1)))
if pire > 1e-9:
    ok = False
    print(f'  ✗ écart nœud outil ↔ MGD trop grand : {pire:.2e} mm (attendu ≈ 1e-13)')
print('— ?test —')
res = [t for t in msgs + errs if 'Tests intégrés' in t]
if not res:
    ok = False
    print('  ✗ pas de résultat des tests (page plantée ou trop lente ?)')
for t in res:
    print('  ' + t)
    m = re.search(r'(\d+) / (\d+) réussis', t)
    if not m or m.group(1) != m.group(2):
        ok = False
errs = [e for e in errs if 'Tests intégrés' not in e]
if LOGICIEL:                                    # rendu logiciel : avertissements de performance de WebGL (lectures de pixels…), sans gravité
    errs = [e for e in errs if not (e.startswith('warning : ') and '[.WebGL-' in e)]
print('— console —')
for e in errs[:15]:
    print('  ' + e)
if errs:
    ok = False
else:
    print('  aucune erreur')
print('RÉSULTAT :', 'OK' if ok else 'ÉCHEC')
sys.exit(0 if ok else 1)
