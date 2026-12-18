"""Mesure du chargement de l'atelier : du clic à la première image, et le temps pendant lequel la page est figée.

    py -3.12 outils/mesurer_chargement.py [site | chemin d'une copie du fichier autonome] [--logiciel] [--cpu N] [--reseau MBIT] [--robot r6]

Complète outils/mesurer_acoups.py (gels à la première utilisation) et outils/mesurer_perf.py (cadence en régime établi). Deux ouvertures
de suite dans un navigateur neuf : « à froid » (rien en cache : ni programmes d'ombrage, ni fichiers), puis « à chaud ». Pour chacune :
  - réponse, analyse de la page (domInteractive), premier affichage (first-contentful-paint), atelierPret, première image 3D ;
  - tâches longues (page figée) jusqu'à 6 s après la première image : la plus longue et le cumul ;
  - site : octets téléchargés avant la première image ;
  - réglage de qualité retenu, résolution du tampon, cadence mesurée sur 3 s.
Options : --logiciel (sans carte graphique : SwiftShader, comme un PC sans pilote), --cpu N (processeur N fois plus lent),
--reseau MBIT (site : débit descendant simulé, latence 40 ms), --robot <id> (robot ouvert au départ). Chromium, fenêtre 1920 × 1080."""
import os
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'captures'))
from playwright.sync_api import sync_playwright  # noqa: E402
from ouvrir import adresse  # noqa: E402


def option(nom, defaut=None):
    if nom not in sys.argv: return defaut
    i = sys.argv.index(nom); v = sys.argv[i + 1]; del sys.argv[i:i + 2]
    return v


if hasattr(sys.stdout, 'reconfigure'): sys.stdout.reconfigure(encoding='utf-8')
cpu, reseau, robot = float(option('--cpu', 0)), float(option('--reseau', 0)), option('--robot')
logiciel = '--logiciel' in sys.argv
if logiciel: sys.argv.remove('--logiciel')
html = sys.argv[1] if len(sys.argv) > 1 else None

# Posé avant le premier script de la page : tâches longues, instant de atelierPret, deux premières images qui le suivent
SONDE = """
window.__m = { t: {}, longues: [] };
try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__m.longues.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ entryTypes: ['longtask'] }); } catch (e) {}
{ let pret; Object.defineProperty(window, 'atelierPret', { configurable: true, get() { return pret; }, set(v) { pret = v; if (!v || window.__m.t.pret) return; window.__m.t.pret = performance.now();
    requestAnimationFrame(() => { window.__m.t.image1 = performance.now(); requestAnimationFrame(() => { window.__m.t.image2 = performance.now(); }); }); } }); }
"""
BILAN = """() => { const n = performance.getEntriesByType('navigation')[0], p = performance.getEntriesByType('paint').find(e => e.name === 'first-contentful-paint');
  const res = performance.getEntriesByType('resource'), avant = res.filter(e => e.responseEnd <= window.__m.t.image2);
  return { t: window.__m.t, longues: window.__m.longues, reponse: n.responseEnd, dom: n.domInteractive, fcp: p ? p.startTime : -1,
    fichiers: avant.length, octets: avant.reduce((s, e) => s + (e.encodedBodySize || 0), 0), fichiersFin: res.length, octetsFin: res.reduce((s, e) => s + (e.encodedBodySize || 0), 0) }; }"""
ETAT = """() => new Promise(fin => { const g = T.renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'), b = T.renderer.getDrawingBufferSize(new THREE.Vector2());
  let n = 0; const t0 = performance.now(), pas = () => { n++; const d = performance.now() - t0; if (d < 3000) requestAnimationFrame(pas); else fin({
    gpu: e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?', qualite: T.quality, niveau: T.qs && T.qs.level, ratio: T.renderer.getPixelRatio(), tampon: b.x + ' × ' + b.y,
    ombres: T.key.shadow.mapSize.x, cadence: n * 1000 / d }); };
  window.dispatchEvent(new Event('pointermove')); const tic = setInterval(() => window.dispatchEvent(new Event('pointermove')), 500); setTimeout(() => clearInterval(tic), 3200);
  requestAnimationFrame(pas); })"""

with sync_playwright() as p:
    args = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] if logiciel else ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']
    b = p.chromium.launch(headless=True, args=args)
    ctx = b.new_context(viewport={'width': 1920, 'height': 1080})
    ctx.add_init_script(SONDE)
    url = adresse(html) + ('#' + robot if robot else '')
    print('%s%s%s%s' % (url, ' · sans carte graphique' if logiciel else '', ' · processeur ÷ %g' % cpu if cpu else '', ' · réseau %g Mbit/s' % reseau if reseau else ''))
    for tour in ('à froid', 'à chaud'):
        pg = ctx.new_page()
        c = ctx.new_cdp_session(pg)
        if cpu: c.send('Emulation.setCPUThrottlingRate', {'rate': cpu})
        if reseau:
            c.send('Network.enable')
            c.send('Network.emulateNetworkConditions', {'offline': False, 'latency': 40, 'downloadThroughput': reseau * 125000, 'uploadThroughput': reseau * 125000 / 4})
        t0 = time.time()
        pg.goto(url, wait_until='commit')
        pg.wait_for_function('window.__m && window.__m.t.image2', timeout=900000)
        mur = time.time() - t0
        pg.wait_for_timeout(6000)
        m = pg.evaluate(BILAN)
        fin = m['t']['image2'] + 6000
        L = [d for s, d in m['longues'] if s < fin]
        print('%-8s : mur %5.2f s · réponse %5.0f ms · page analysée %5.0f ms · premier affichage %5.0f ms · atelierPret %5.0f ms · première image %5.0f ms' % (
            tour, mur, m['reponse'], m['dom'], m['fcp'], m['t']['pret'], m['t']['image1']))
        print('           page figée : plus longue tâche %5.0f ms, cumul %5.0f ms en %d tâches (%s)' % (
            max(L or [0]), sum(L), len(L), ' '.join('%d:%d' % (s, d) for s, d in m['longues'] if s < fin and d >= 100)))
        if m['fichiers']:
            print('           téléchargé avant la première image : %d fichiers, %.1f Mo ; 6 s après : %d fichiers, %.1f Mo' % (m['fichiers'], m['octets'] / 1e6, m['fichiersFin'], m['octetsFin'] / 1e6))
        e = pg.evaluate(ETAT)
        print('           qualité %s (%s) · résolution × %.2f, tampon %s · ombres %d² · %.0f images/s · %s' % (e['qualite'], e['niveau'], e['ratio'], e['tampon'], e['ombres'], e['cadence'], e['gpu']))
        pg.close()
    b.close()
