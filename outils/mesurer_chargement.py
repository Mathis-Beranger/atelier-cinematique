"""Mesure du chargement de l'atelier : du clic à la première image, et le temps pendant lequel la page est figée.

    py -3.12 outils/mesurer_chargement.py [site | chemin d'une copie du fichier autonome] [--logiciel] [--cpu N] [--reseau MBIT] [--robot r6]
                                          [--taille 1920x1080] [--machine logiciel|faible|integree|forte] [--qualite haute] [--charge MS_PAR_MPX[,MS_FIXES]]
                                          [--suivi S [--puis "S:js"]…]

Complète outils/mesurer_acoups.py (gels à la première utilisation) et outils/mesurer_perf.py (cadence en régime établi). Deux ouvertures
de suite dans un navigateur neuf : « à froid » (rien en cache : ni programmes d'ombrage, ni fichiers), puis « à chaud ». Pour chacune :
  - réponse, analyse de la page (domInteractive), premier affichage (first-contentful-paint), atelierPret, première image 3D ;
  - tâches longues (page figée) jusqu'à 6 s après la première image : la plus longue et le cumul ;
  - site : octets téléchargés avant la première image ;
  - classe de la machine, réglage de qualité à la première image puis 6 s après, résolution du tampon, ombres, et cadence des images réellement
    rendues pendant 3 s de mouvement de caméra (pas celle des rappels d'animation : au repos, un rendu allégé ne refait pas l'image).
Options : --logiciel (sans carte graphique : SwiftShader, comme un PC sans pilote), --cpu N (processeur N fois plus lent),
--reseau MBIT (site : débit descendant simulé, latence 40 ms ; --cpu ralentit aussi, par le calcul, le décodage fait dans le worker de
09_decodage.js, que Chromium laisse à pleine vitesse : chaque réponse est retenue jusqu'à l'instant où un processeur N fois plus lent l'aurait rendue), --robot <id> (robot ouvert au départ), --taille LxH (fenêtre, 1920x1080 par défaut).
Qualité adaptative (src/app/09_scene.js, bloc qualité) : --machine <classe> simule une classe de machine (?machine=), --qualite <niveau> force un
niveau (?qualite=), --charge a[,b] ajoute a ms par mégapixel et b ms fixes à chaque image (?charge=) ; --suivi S suit le régulateur du mode Auto
pendant S secondes après la dernière ouverture (caméra en mouvement), une ligne par seconde puis la trace des changements de palier ;
--puis "S:js" évalue js à la seconde S du suivi (ex. --charge 5 --suivi 90 --puis "30:T.reg.charge = null" : descente, puis remontée). Chromium."""
import os
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'captures'))
from playwright.sync_api import sync_playwright  # noqa: E402
from ouvrir import GPU, adresse  # noqa: E402


def option(nom, defaut=None):
    if nom not in sys.argv: return defaut
    i = sys.argv.index(nom); v = sys.argv[i + 1]; del sys.argv[i:i + 2]
    return v


if hasattr(sys.stdout, 'reconfigure'): sys.stdout.reconfigure(encoding='utf-8')
cpu, reseau, robot = float(option('--cpu', 0)), float(option('--reseau', 0)), option('--robot')
taille = [int(x) for x in option('--taille', '1920x1080').lower().split('x')]
params = '&'.join(k + '=' + v for k, v in (('machine', option('--machine')), ('qualite', option('--qualite')), ('charge', option('--charge'))) if v)
suivi, puis = float(option('--suivi', 0)), []
while '--puis' in sys.argv:
    quand, js = option('--puis').split(':', 1); puis.append((float(quand), js))
logiciel = '--logiciel' in sys.argv
if logiciel: sys.argv.remove('--logiciel')
html = sys.argv[1] if len(sys.argv) > 1 else None

# Posé avant le premier script de la page : tâches longues, instant de atelierPret, deux premières images qui le suivent
SONDE = """
window.__m = { t: {}, longues: [] };
try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__m.longues.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ entryTypes: ['longtask'] }); } catch (e) {}
{ let pret; Object.defineProperty(window, 'atelierPret', { configurable: true, get() { return pret; }, set(v) { pret = v; if (!v || window.__m.t.pret) return; window.__m.t.pret = performance.now();
    requestAnimationFrame(() => { window.__m.t.image1 = performance.now(); try { window.__m.q1 = { niveau: T.qs.level, ratio: T.renderer.getPixelRatio(), ombres: T.key.shadow.mapSize.x }; } catch (e) {}
      requestAnimationFrame(() => { window.__m.t.image2 = performance.now(); }); }); } }); }
"""
# Le frein de Chromium (setCPUThrottlingRate) ne touche que le fil principal. Le worker traite ses demandes une à une et joint à chaque réponse
# son temps de travail (ms) : ralenti N fois, il aurait fini N × ms après son début, ou après la réponse précédente.
WORKER = """if (typeof Worker !== 'undefined') { const N = %g, ecouter = Worker.prototype.addEventListener; let fin = 0;
  Worker.prototype.addEventListener = function (quoi, f, o) { return ecouter.call(this, quoi, quoi !== 'message' ? f : e => {
    const t = performance.now(), ms = e.data && e.data.ms || 0; fin = Math.max(fin, t - ms) + N * ms; if (fin - t > 1) setTimeout(() => f.call(this, e), fin - t); else f.call(this, e); }, o); }; }"""
BILAN = """() => { const n = performance.getEntriesByType('navigation')[0], p = performance.getEntriesByType('paint').find(e => e.name === 'first-contentful-paint');
  const res = performance.getEntriesByType('resource'), avant = res.filter(e => e.responseEnd <= window.__m.t.image2);
  return { t: window.__m.t, longues: window.__m.longues, reponse: n.responseEnd, dom: n.domInteractive, fcp: p ? p.startTime : -1,
    fichiers: avant.length, octets: avant.reduce((s, e) => s + (e.encodedBodySize || 0), 0), fichiersFin: res.length, octetsFin: res.reduce((s, e) => s + (e.encodedBodySize || 0), 0),
    worker: typeof DEC !== 'undefined' ? DEC.ms : 0, jalons: performance.getEntriesByType('mark').filter(e => e.name.startsWith('atelier : ')).map(e => [e.name.slice(10), Math.round(e.startTime)]) }; }"""
# La caméra tourne lentement autour de sa cible : l'atelier n'est jamais « au repos », chaque image est refaite. On compte les images rendues (info.render.frame).
TOURNE = """window.__tourne = () => { if (window.__tic) return; const c = T.camera.position, o = T.controls.target, ca = Math.cos(0.004), sa = Math.sin(0.004);
  window.__tic = setInterval(() => { const x = c.x - o.x, y = c.y - o.y; c.x = o.x + x * ca - y * sa; c.y = o.y + x * sa + y * ca; REPOS.t = performance.now(); }, 16); };
window.__stop = () => { clearInterval(window.__tic); window.__tic = 0; };"""
ETAT = """() => new Promise(fin => { const g = T.renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'), i = T.renderer.info.render;
  __tourne(); const t0 = performance.now(), n0 = i.frame; let der = t0, vu = n0, pire = 0;
  const pas = () => { const t = performance.now(); if (i.frame !== vu) { vu = i.frame; pire = Math.max(pire, t - der); der = t; }
    if (t - t0 < 3000) return requestAnimationFrame(pas);
    __stop(); const b = T.renderer.getDrawingBufferSize(new THREE.Vector2()), s = T.qs || {}, M = T.machine || {};
    fin({ gpu: e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?', qualite: T.quality, niveau: s.level, ratio: T.renderer.getPixelRatio(), tampon: b.x + ' × ' + b.y,
      ombres: T.key.shadow.mapSize.x, douces: s.douces !== false, leger: !!s.leger, classe: M.classe || '?', pourquoi: M.pourquoi || '', q1: window.__m.q1 || null,
      cadence: (i.frame - n0) * 1000 / (t - t0), pire, hist: T.reg ? T.reg.E.hist : [] }); };
  requestAnimationFrame(pas); })"""
# Suivi du régulateur : un relevé par seconde (palier, résolution, images rendues, temps d'image lissé), caméra en mouvement
SUIVI = """() => { const i = T.renderer.info.render, S = window.__suivi = { t0: performance.now(), l: [] }; let n = i.frame; __tourne();
  S.tic = setInterval(() => { const E = T.reg.E; S.l.push([Math.round((performance.now() - S.t0) / 100) / 10, T.quality === 'auto' ? E.i : -1, T.renderer.getPixelRatio(), i.frame - n, Math.round(T.reg.ema * 10) / 10, T.key.shadow.mapSize.x, T.qs.douces ? 1 : 0, E.note]); n = i.frame; }, 1000); }"""
SUIVI_FIN = """() => { const S = window.__suivi; clearInterval(S.tic); __stop(); return { l: S.l, t0: S.t0, hist: T.reg.E.hist, per: T.reg.E.per, top: T.reg.E.top }; }"""

with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] if logiciel else GPU)
    ctx = b.new_context(viewport={'width': taille[0], 'height': taille[1]})
    ctx.add_init_script(SONDE)
    if cpu > 1: ctx.add_init_script(WORKER % cpu)
    url = adresse(html) + ('?' + params if params else '') + ('#' + robot if robot else '')
    print('%s · fenêtre %d × %d%s%s%s' % (url, taille[0], taille[1], ' · sans carte graphique' if logiciel else '', ' · processeur ÷ %g' % cpu if cpu else '', ' · réseau %g Mbit/s' % reseau if reseau else ''))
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
        if m['worker']: print('           décodage hors de la page (worker) : %.0f ms%s' % (m['worker'], ', comptés × %g' % cpu if cpu > 1 else ''))
        if m['jalons']: print('           étapes du départ (ms) : ' + ' · '.join('%s %d' % (n, t) for n, t in m['jalons']))
        pg.evaluate(TOURNE)
        e = pg.evaluate(ETAT)
        q1 = e['q1']
        print('           machine « %s » (%s) · %s' % (e['classe'], e['pourquoi'], e['gpu']))
        if q1: print('           première image : %s · résolution × %.2f · ombres %d²' % (q1['niveau'], q1['ratio'], q1['ombres']))
        print('           qualité %s (%s) · résolution × %.2f, tampon %s · ombres %d² %s%s · %.1f images/s en mouvement (pire image %.0f ms)%s' % (
            e['qualite'], e['niveau'], e['ratio'], e['tampon'], e['ombres'], 'douces' if e['douces'] else 'simples', ' · allégé' if e['leger'] else '', e['cadence'], e['pire'],
            ' · %d changement(s) de palier' % len(e['hist']) if e['hist'] else ''))
        if suivi and tour == 'à chaud':
            pg.evaluate(SUIVI)
            t = 0.0
            for quand, js in sorted(puis) + [(suivi, None)]:
                pg.wait_for_timeout(max(0, quand - t) * 1000); t = max(t, quand)
                if js: pg.evaluate('() => { ' + js + ' }'); print('           suivi, %5.1f s : %s' % (quand, js))
            r = pg.evaluate(SUIVI_FIN)
            print('           suivi du régulateur (période d’affichage estimée %.1f ms) :   s  palier  résolution  images/s  image lissée  ombres' % (r['per'] or 0))
            der = None
            for k, (ts, pal, ratio, n, ema, omb, douces, note) in enumerate(r['l']):
                cle = (pal, ratio)
                if der == cle and k % 5 and k != len(r['l']) - 1: continue          # une ligne par changement, sinon une toutes les 5 s
                der = cle
                print('             %5.1f  %s  × %.3f  %3d  %6.1f ms  %d² %s%s' % (ts, ('%d / %d' % (pal, r['top'])) if pal >= 0 else 'choisi', ratio, n, ema, omb, 'douces' if douces else 'simples', ' · ' + note if note else ''))
            print('           changements de palier : ' + ('aucun' if not r['hist'] else ''))
            for h in r['hist']:
                print('             %6.1f s : %d → %d  (%s ; image moyenne %.1f ms)' % ((h['t'] - r['t0']) / 1000, h['de'], h['a'], h['raison'], h['ms']))
        pg.close()
    b.close()
