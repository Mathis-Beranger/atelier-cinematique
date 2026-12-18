"""Mesure des à-coups de l'atelier à la première utilisation. py -3.12 outils/mesurer_acoups.py [site | chemin d'une copie du fichier autonome]

Complète outils/mesurer_perf.py (cadence en régime établi) : ici on mesure la pire image après chaque action faite pour la première fois
(changer de robot, écorché, inspecteur, labo), là où le pilote graphique compile les programmes d'ombrage. Pour chaque action : durée de
l'appel, pire image, nombre et durée cumulée des images de plus de 33 ms. La première ligne donne aussi les sept secondes qui suivent le
chargement, pendant lesquelles les autres robots sont construits en tâche de fond (src/app/09_donnees.js) et le préchauffage
(src/app/09_chauffe.js) fait compiler les programmes. Chaque action part ensuite d'un atelier au calme (ouvrir.attendre).
Chromium avec GPU, fenêtre 1920 × 1080 ; le rendu est attendu jusqu'au bout (gl.finish), donc le temps du GPU est compté."""
import os
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'captures'))
from playwright.sync_api import sync_playwright  # noqa: E402
from ouvrir import adresse, attendre  # noqa: E402

html = sys.argv[1] if len(sys.argv) > 1 else None

SONDE = """() => { const R = T.renderer, gl = R.getContext(), rendre = R.render.bind(R), S = window.__p = { f: [] };
  R.render = (s, c) => { rendre(s, c); gl.finish(); };
  const boucle = window.frame; window.frame = now => { const t = performance.now(); boucle(now); S.f.push(performance.now() - t); }; }"""
LIRE = "() => { const f = window.__p.f, l = f.filter(x => x > 33); return { a: window.__p.a || 0, max: Math.max(0, ...f), lents: l.length, somme: l.reduce((a, b) => a + b, 0), n: f.length }; }"
ACTIONS = [('robot r6', "selectRobot('r6'); guideClose();"), ('écorché', "ecorche = true;"), ('écorché ôté', "ecorche = false;"), ('schéma', "schema = true;"), ('schéma ôté', "schema = false;"),
           ('robot scara', "selectRobot('scara');"), ('robot delta', "selectRobot('delta');"), ('robot r6 (2e fois)', "selectRobot('r6');"), ('écorché (2e fois)', "ecorche = true;"),
           ('écorché ôté', "ecorche = false;"), ('inspecteur r6', "inspOpen(cur);"), ('labo hd', "physOpen('hd', inspPhysCtx(null));"), ('labo servo', "physOpen('servo', inspPhysCtx(null));"),
           ('labo rv', "physOpen('rv', inspPhysCtx(null));")]


def ligne(nom, r):
    print('%-22s appel %6.0f ms   pire image %6.0f ms   images > 33 ms : %2d (%5.0f ms)   n=%d' % (nom, r['a'], r['max'], r['lents'], r['somme'], r['n']), flush=True)


with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1920, 'height': 1080})
    t0 = time.time()
    pg.goto(adresse(html))
    attendre(pg, calme=False)                               # les sept secondes qui suivent comptent la construction différée des autres robots
    print('chargement (jusqu\'à atelierPret) : %.1f s' % (time.time() - t0))
    print('GPU :', pg.evaluate("() => { const g = T.renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; }"))
    pg.evaluate(SONDE)
    pg.wait_for_timeout(7000)
    ligne('7 s après chargement', pg.evaluate(LIRE))
    attendre(pg)
    print('robots construits :', pg.evaluate("() => ROBOTS.filter(R => R.construit !== false).map(R => R.id).join(', ')"))
    print('préchauffage :', pg.evaluate("() => CHAUFFE.bilan.map(b => b.prog + ' programmes pour ' + b.mats + ' matières').join(' ; ') || 'aucun'"))
    for nom, js in ACTIONS:
        pg.evaluate('() => { window.__p.f.length = 0; const t = performance.now(); ' + js + ' window.__p.a = performance.now() - t; }')
        pg.wait_for_timeout(3500)
        ligne(nom, pg.evaluate(LIRE))
        attendre(pg)                                        # site : les organes internes de l'écorché finissent d'arriver avant l'action suivante
    b.close()
