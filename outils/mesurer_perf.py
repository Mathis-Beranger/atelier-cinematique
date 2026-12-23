"""Mesure de fluidité de l'atelier, scène par scène. py -3.12 outils/mesurer_perf.py [site] [--qualite haute] [--machine integree] [--logiciel] [--detail] [--photo] [filtre…]

Pour chaque scène : temps d'une image (ms, médiane et 95e centile ; le rendu est attendu jusqu'au bout par gl.finish, donc le temps du
GPU est compté), part du rendu, appels de dessin, triangles, programmes, textures. Chromium avec GPU, fenêtre 1920 × 1080.
Le temps mesuré est celui du travail (JS + GPU) d'une image, pas la cadence affichée : 16,7 ms = 60 images/s tenues.
Appels et triangles : l'image puis la carte d'ombres (« + n »), quand elle est refaite à cette image.

--html CHEMIN : une copie du fichier autonome (comparer à une ancienne construction) ; --machine : classe de machine simulée (?machine=) ;
--logiciel : sans carte graphique (SwiftShader, le processeur dessine), comme mesurer_chargement.py ;
--photo : laisser l'image photographique (src/photo/) prendre la main au repos. Sans cette option elle est coupée : elle fige l'affichage, et la
mesure ne verrait que 0 triangle au lieu du temps d'une image du robot en mouvement ;
--detail : ce que dessine l'image, par famille d'objets (robot, organes, cellule, pupitre, atelier, accessoires, sol et fond…), et la part
du JavaScript, fonction par fonction."""
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'captures'))
from playwright.sync_api import sync_playwright  # noqa: E402
from ouvrir import GPU, adresse, attendre  # noqa: E402

args = sys.argv[1:]
site = 'site' in args


def option(nom):
    return args[args.index(nom) + 1] if nom in args else None


qualite, machine, html, detail = option('--qualite'), option('--machine'), option('--html'), '--detail' in args
filtres = [a for a in args if a != 'site' and not a.startswith('--') and a not in (qualite, machine, html)]

LOGICIEL = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
# nom, paramètres d'URL, js de mise en place
SCENES = [(f'atelier {r}', '', f"selectRobot('{r}'); guideClose();") for r in ('r2', 'r3', 'scara', 'r6', 'delta')]
SCENES += [(f'poste {r} {k}', '', f"selectRobot('{r}'); guideClose(); wkOpen(byId['{r}'], {k});") for r, k in (('r2', 0), ('scara', 1), ('r6', 0), ('delta', 0))]
SCENES += [(f'ecorche {r}', '', f"selectRobot('{r}'); guideClose(); ecorche = true;") for r in ('scara', 'r6', 'delta')]
SCENES += [(f'schema {r}', '', f"selectRobot('{r}'); guideClose(); schema = true;") for r in ('r6',)]
SCENES += [(f'inspecteur {r}', f'inspecter={r}', '') for r in ('r2', 'scara', 'r6', 'delta')]
SCENES += [(f'labo {k}', 'inspecter=r6', f"physOpen('{k}', inspPhysCtx(null));") for k in ('servo', 'hd', 'rv', 'courroie', 'derive')]

SONDE = """() => { const R = T.renderer, gl = R.getContext(), rendre = R.render.bind(R), S = window.__perf = { f: [], r: [], o: [0, 0], fam: null, js: null };
  let tr = 0, om = [0, 0];
  const rbd = R.renderBufferDirect; R.renderBufferDirect = function (cam, sc, g, m, o, gr) { const i = R.info.render, c = i.calls, t = i.triangles; rbd.call(this, cam, sc, g, m, o, gr);
    const dc = i.calls - c, dt = i.triangles - t; if (sc === null) { om[0] += dc; om[1] += dt; } if (S.fam) S.voir(o, sc === null, dc, dt); };
  R.render = (s, c) => { const t = performance.now(); if (S.fam) S.fam.clear(); rendre(s, c); gl.finish(); tr += performance.now() - t; };
  const boucle = window.frame; window.frame = now => { const t = performance.now(); tr = 0; om = [0, 0]; T.fcap = 0; boucle(now); S.f.push(performance.now() - t); S.r.push(tr); S.o = om; };
  REPOS.t = 1e15; }"""          # jamais « au repos » pendant la mesure : chaque image est faite
LIRE = """() => { const S = window.__perf, R = T.renderer, i = R.info, q = (a, p) => { const b = a.slice().sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(b.length * p))]; };
  const f = S.f.slice(-150), r = S.r.slice(-150); R.getSize(S.sz = new THREE.Vector2());
  return { n: f.length, med: q(f, 0.5), p95: q(f, 0.95), rendu: q(r, 0.5), appels: i.render.calls, tri: i.render.triangles, omb: S.o, prog: i.programs.length, tex: i.memory.textures, geo: i.memory.geometries,
    px: Math.round(S.sz.x * R.getPixelRatio()) + ' x ' + Math.round(S.sz.y * R.getPixelRatio()), q: T.quality + (T.qs && T.qs.level !== T.quality ? ' (' + T.qs.level + ')' : '') }; }"""
# Familles : l'ancêtre le plus proche qui en porte une. JavaScript : durée cumulée de chaque fonction de la boucle, par image.
DETAIL = """() => { const S = window.__perf, W = new Map(), pose = (o, n) => { if (o && !W.has(o)) W.set(o, n); }, noms = new WeakMap();
  const lire = () => { W.clear(); ROBOTS.forEach(R => { if (!R.construit) return; R.kit.motors.forEach(m => pose(m.grp, 'organes')); pose(R.body.root, 'robot'); pose(R.ghost.root, 'fantôme'); pose(R.frameBase, 'repères');
      if (R.station) { pose(R.station.g, 'pupitre'); pose(R.station.guard, 'garde'); } Object.values(R.wkState || {}).forEach(w => pose(w.g, 'atelier')); pose(R.env, 'cellule'); });
    pose(DECOR.propsG, 'accessoires'); pose(T.hall, 'sol et fond'); pose(INSP.root, 'inspecteur'); };
  lire(); S.fam = new Map();
  const nom = o => { if (o.userData.lot) return nom(o.userData.lot.src[0].o); let n = noms.get(o); if (n) return n; for (let p = o; p && !n; p = p.parent) n = W.get(p); noms.set(o, n = n || 'divers'); return n; };
  S.voir = (o, omb, c, t) => { const n = nom(o); let e = S.fam.get(n); if (!e) S.fam.set(n, e = [0, 0, 0, 0]); e[omb ? 2 : 0] += c; e[omb ? 3 : 1] += t; };
  S.js = {}; ['auRepos', 'qualityTic', 'stepMotion', 'syncScene', 'lotsSync', 'lotsInsp', 'fbSync', 'syncWk', 'hallVis', 'coupeSync', 'ecorcheAnime', 'placeLabels', 'gizmoSync', 'inspStepMouvement', 'inspLabelsPlace', 'mecaApply'].forEach(k => {
    const f = window[k]; if (typeof f !== 'function') return; S.js[k] = 0; window[k] = function () { const t = performance.now(); try { return f.apply(this, arguments); } finally { S.js[k] += performance.now() - t; } }; });
  S.n0 = S.f.length; }"""
LIRE_DETAIL = """() => { const S = window.__perf, n = Math.max(1, S.f.length - S.n0); return { fam: [...S.fam].sort((a, b) => b[1][1] + b[1][3] - a[1][1] - a[1][3]), js: Object.entries(S.js).map(([k, v]) => [k, v / n]).filter(e => e[1] > 0.004).sort((a, b) => b[1] - a[1]) }; }"""

res = []
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=(LOGICIEL if '--logiciel' in args else GPU) + ['--disable-gpu-vsync', '--disable-frame-rate-limit'])
    for nom, url, js in SCENES:
        if filtres and not any(f in nom for f in filtres):
            continue
        pg = b.new_page(viewport={'width': 1920, 'height': 1080})
        par = '&'.join(x for x in ('' if '--photo' in args else 'photo=0', url, 'qualite=' + qualite if qualite else '', 'machine=' + machine if machine else '') if x)
        pg.goto(adresse('site' if site else html) + ('?' + par if par else ''))
        attendre(pg)
        pg.wait_for_timeout(3500 if url else 1500)
        if js:
            pg.evaluate('() => { ' + js + ' }')
            attendre(pg)                                    # robot choisi, écorché : plus rien en cours de lecture ni de construction
        pg.wait_for_function("() => typeof lotsCalme !== 'function' || lotsCalme()", timeout=60000)      # pièces fondues, niveaux de détail (09_lots.js)
        pg.wait_for_timeout(2500)
        pg.evaluate(SONDE)
        pg.wait_for_timeout(4000)
        m = pg.evaluate(LIRE)
        m['nom'] = nom
        o = m['omb']
        print(f"{nom:18s} {m['med']:6.1f} ms (p95 {m['p95']:6.1f}, rendu {m['rendu']:6.1f})  {m['appels']:5d} appels{' + ' + str(o[0]) if o[0] else '':6s} {m['tri'] / 1e6:5.2f}{f' + {o[1] / 1e6:.2f}' if o[1] else '':7s} M tri  {m['prog']:3d} prog  {m['tex']:3d} tex  {m['px']}  {m['q']}  n={m['n']}", flush=True)
        if detail:
            pg.evaluate(DETAIL)
            pg.wait_for_timeout(2500)
            d = m['detail'] = pg.evaluate(LIRE_DETAIL)
            for f, e in d['fam']:
                print(f"    {f:12s} {e[0]:5d} appels {e[1] / 1e3:8.1f} k tri   ombres {e[2]:5d} appels {e[3] / 1e3:8.1f} k tri")
            print('    js (ms / image) : ' + ', '.join(f'{k} {v:.2f}' for k, v in d['js']), flush=True)
        res.append(m)
        pg.close()
    b.close()
if '--json' in args:
    print(json.dumps(res))
