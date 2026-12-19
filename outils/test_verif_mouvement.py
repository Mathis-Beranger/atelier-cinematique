"""Vérification indépendante du mouvement lissé des robots et de la pince, écrite d'après la spécification seule.

La page est construite dans un dossier temporaire, ouverte dans Chromium avec une horloge virtuelle (performance.now et
requestAnimationFrame remplacés) : la vraie boucle frame() est jouée image par image, sans attente ni hasard non fixé.
Playwright n'est pas dans outils/.venv : les scénarios tournent dans « py -3.12 test_verif_mouvement.py --navigateur ».
"""
import json, os, shutil, subprocess, sys, tempfile, unittest

ICI = os.path.dirname(os.path.abspath(__file__))
IDS = ['r2', 'r3', 'scara', 'r6', 'delta']

HORLOGE = """
(() => {
  let t = 1000, file = [];
  performance.now = () => t;
  window.requestAnimationFrame = f => (file.push(f), file.length);
  window.__pas = ms => { t += ms; const l = file; file = []; for (const f of l) f(t); };
})();
"""

OUTILS = """
window.V = {
  pas(n, ms = 16) { for (let i = 0; i < n; i++) __pas(ms); },
  // robot choisi, posé au repos sur q (affichage = consigne, vitesse nulle)
  pose(id, q) { if (playing) playing = null; if (cur.id !== id) selectRobot(id); const R = cur; if (R.wk) wkClose(R); R.mode = 'joint'; R.q = (q || R.q0).slice(); R.qv = null; V.pas(4); return R; },
  // joue des images et relève la posture affichée
  suivre(R, n, ms) { const out = []; for (let i = 0; i < n; i++) { const d = typeof ms === 'function' ? ms(i) : ms; __pas(d); if (T.last !== performance.now()) continue; out.push({ d: T.dt, qv: R.qv.slice(), q: R.q.slice(), busy: !!T.busy, repos: auRepos(performance.now()), g: R.gripV }); } return out; },
  // vitesses et accélérations par différences finies, rapportées aux maximums de l'axe
  mesure(R, depart, rel) { let v = depart.map(() => 0), dp = null, q = depart, vm = 0, am = 0, nan = false;
    for (const s of rel) { const h = s.d / 1000, nv = s.qv.map((x, k) => (x - q[k]) / h);
      nv.forEach((x, k) => { if (!Number.isFinite(x)) nan = true; vm = Math.max(vm, Math.abs(x) / R.vmax[k]); am = Math.max(am, Math.abs(x - v[k]) / Math.max(h, dp || h) / R.amax[k]); });
      v = nv; q = s.qv; dp = h; }
    return { vm, am, nan }; },
};
"""


def scenarios(html):
    from playwright.sync_api import sync_playwright
    res, errs = {}, []
    with sync_playwright() as p:
        b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
        pg = b.new_page(viewport={'width': 640, 'height': 400})
        pg.set_default_timeout(600000)
        pg.add_init_script(HORLOGE)
        pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
        pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:300]))
        pg.goto('file:///' + html.replace(os.sep, '/'))
        pg.wait_for_function("() => window.atelierPret === true", polling=100)   # par minuterie : l'horloge virtuelle retient requestAnimationFrame
        pg.evaluate(OUTILS)
        pg.evaluate('() => { try { tourShow(-1); } catch (e) {} V.pas(5); }')

        # 1. Saut de consigne de 90° sur chaque axe (ou la moitié de la course s'il est plus court), à 16, 33 et 100 ms et à pas irréguliers
        res['saut'] = pg.evaluate("""(ids) => {
          const out = [];
          for (const id of ids) for (const pas of ['16', '33', '100', 'irregulier']) {
            const R0 = byId[id]; if (R0.poseErr) continue;
            const a = R0.joints.map(j => j.R ? Math.max(j.min, -45) : j.min + (j.max - j.min) * 0.2);
            const b = R0.joints.map((j, k) => j.R ? Math.min(j.max, a[k] + 90) : j.min + (j.max - j.min) * 0.8);
            for (const sens of [1, -1]) {
              const de = sens > 0 ? a : b, vers = sens > 0 ? b : a, R = V.pose(id, de);
              let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
              R.q = vers.slice();
              const rel = V.suivre(R, pas === '100' ? 60 : 300, pas === 'irregulier' ? () => 13 + Math.floor(rnd() * 87) : +pas);
              const m = V.mesure(R, de, rel);
              let dep = 0, recul = 0, prec = de, tFin = null, t = 0, premier = 0, bouge = false;
              rel.forEach((s, i) => { t += s.d; s.qv.forEach((x, k) => { const sg = Math.sign(vers[k] - de[k]); dep = Math.max(dep, (x - vers[k]) * sg); recul = Math.max(recul, (prec[k] - x) * sg); }); prec = s.qv;
                if (tFin === null && s.qv.every((x, k) => x === vers[k])) tFin = t; });
              rel[0].qv.forEach((x, k) => premier = Math.max(premier, Math.abs(x - de[k]) / Math.abs(vers[k] - de[k] || 1)));
              out.push({ id, pas, sens, ...m, dep, recul, tFin, premier, exact: rel[rel.length - 1].qv.every((x, k) => x === vers[k]), resteBusy: rel[rel.length - 1].busy,
                         qTouche: rel.some(s => s.q.some((x, k) => x !== vers[k])) });
            }
          }
          return out; }""", IDS)

        # 2. Petits écarts : accrochage exact sans oscillation
        res['petits'] = pg.evaluate("""() => [1e-7, 1e-3, 0.05, 0.5].map(e => { const R = V.pose('r6'); const de = R.q.slice(), vers = de.map(x => x + e); R.q = vers.slice();
            const rel = V.suivre(R, 200, 16); let dep = 0; rel.forEach(s => s.qv.forEach((x, k) => dep = Math.max(dep, x - vers[k])));
            return { e, dep, exact: rel[rel.length - 1].qv.every((x, k) => x === vers[k]), busy: rel[rel.length - 1].busy, ...V.mesure(R, de, rel) }; })""")

        # 3. Consigne changée en route (graine fixe) : jamais hors de l'enveloppe des consignes, bornes tenues, arrivée exacte
        res['hasard'] = pg.evaluate("""(ids) => ids.filter(id => !byId[id].poseErr).map(id => {
            const R = V.pose(id); let seed = 99; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
            const de = R.q.slice(); let rel = [], hors = 0;
            for (let n = 0; n < 40; n++) { R.q = R.joints.map(j => n % 7 === 0 ? (rnd() < 0.5 ? j.min : j.max) : j.min + (j.max - j.min) * rnd()); rel = rel.concat(V.suivre(R, 1 + Math.floor(rnd() * 40), 16)); }
            rel = rel.concat(V.suivre(R, 600, 16));
            rel.forEach(s => s.qv.forEach((x, k) => hors = Math.max(hors, x - R.joints[k].max, R.joints[k].min - x)));
            return { id, hors, exact: rel[rel.length - 1].qv.every((x, k) => x === R.q[k]), ...V.mesure(R, de, rel) }; })""", IDS)

        # 4. Retour d'onglet : une image après 60 s, à l'arrêt puis en mouvement
        res['onglet'] = pg.evaluate("""() => { const R = V.pose('r6', [0, 0, 0, 0, 0, 0]); R.q = [90, 40, -90, 90, 60, 180];
            const out = [];
            for (const avant of [0, 20]) { V.pas(avant); const q0 = R.qv.slice(); __pas(60000);
              out.push({ bond: Math.max(...R.qv.map((x, k) => Math.abs(x - q0[k]) / (R.vmax[k] * 0.1))), fini: R.qv.every(Number.isFinite), dt: T.dt }); }
            const rel = V.suivre(R, 500, 16);
            return { out, exact: rel[rel.length - 1].qv.every((x, k) => x === R.q[k]), fini: rel.every(s => s.qv.every(Number.isFinite)) }; }""")

        # 5. Repos à 30 images/s : long mouvement lissé sans action de l'utilisateur
        res['repos'] = pg.evaluate("""() => { const R = V.pose('r6', [-170, 0, 0, 0, 0, -360]); V.pas(200);
            const avant = auRepos(performance.now()); R.q = [170, 0, 0, 0, 0, 360];
            V.pas(2); const rel = V.suivre(R, 900, 16);
            const fin = rel.findIndex(s => s.qv.every((x, k) => x === s.q[k]));
            return { avant, duree: rel.slice(0, fin).reduce((t, s) => t + s.d, 0), reposEnRoute: rel.slice(0, fin).some(s => s.repos), busyEnRoute: rel.slice(0, fin).every(s => s.busy), busyFin: rel[rel.length - 1].busy, reposFin: rel[rel.length - 1].repos }; }""")

        # 6. Delta (poseErr) : jamais d'intermédiaire
        res['delta'] = pg.evaluate("""() => { const R = V.pose('delta'); const out = { aPoseErr: !!R.poseErr, autres: ROBOTS.filter(r => r.poseErr).map(r => r.id), ecarts: [] };
            for (const d of [[20, 0, 0], [0, -15, 10], [-10, 25, 5]]) { R.q = R.q.map((x, k) => x + d[k]); __pas(16); out.ecarts.push(Math.max(...R.qv.map((x, k) => Math.abs(x - R.q[k])))); }
            return out; }""")

        # 7. Changement de robot pendant un mouvement : à l'arrivée, aucune reprise du mouvement quitté
        res['change'] = pg.evaluate("""() => { const out = [];
            const ecart = R => Math.max(...R.qv.map((x, k) => Math.abs(x - R.q[k])));
            let R = V.pose('r6', [0, 0, 0, 0, 0, 0]); R.q = [90, 40, -90, 90, 60, 180]; V.pas(15);
            const enRoute = ecart(R); selectRobot('scara'); __pas(16); out.push(['arrivée scara', ecart(cur)]);
            selectRobot('r6'); __pas(16); out.push(['retour r6', ecart(cur)]);
            V.pas(10); out.push(['r6 10 images plus tard', ecart(cur)]);
            // la vitesse du mouvement quitté ne doit pas être réutilisée
            const de = cur.q.slice(); cur.q = de.map((x, k) => k ? x : x - 60); __pas(16);
            return { enRoute, out, repart: Math.abs(cur.qv[0] - de[0]) / 60 }; }""")

        # 8. Pince commandée hors programme : durée, douceur, inversion en route
        res['pince'] = pg.evaluate("""() => ['scara', 'r6'].map(id => { const R = V.pose(id); const o = { id, sens: [] };
            R.grip = 0; R.gripV = 0; V.pas(150);
            for (const c of [1, 0]) for (const ms of [16, 33]) { R.grip = 1 - c; R.gripV = 1 - c; V.pas(150); R.grip = c;
              const g = [1 - c]; let t = 0; while (g.length < 200 && R.gripV !== c) { __pas(ms); t += ms; g.push(R.gripV); if (!T.busy && R.gripV !== c && R.gripV !== 1 - c) o.busyPerdu = true; }
              const d = g.slice(1).map((x, i) => (x - g[i]) * (c ? 1 : -1));
              o.sens.push({ c, ms, duree: t / 1000, arrive: R.gripV === c, monotone: d.every(x => x >= -1e-12), borne: g.every(x => x >= 0 && x <= 1), premier: d[0], dernier: d[d.length - 1], max: Math.max(...d) }); }
            R.grip = 0; R.gripV = 0; V.pas(150); R.grip = 1; V.pas(8); const mi = R.gripV; R.grip = 0; let prec = mi, saut = 0, n = 0;
            while (R.gripV !== 0 && n++ < 200) { __pas(16); saut = Math.max(saut, Math.abs(R.gripV - prec)); prec = R.gripV; }
            o.inv = { mi, saut, fin: R.gripV };
            R.grip = 1; __pas(60000); o.onglet = R.gripV; V.pas(100); o.ongletFin = R.gripV;
            return o; })""")

        # 9. Les programmes exemples des ateliers par la vraie boucle d'images : instant exact de chaque prise et dépose
        PROG = """([ms, ids]) => {
          const out = [];
          for (const id of ids) WORKS[id].forEach((d, i) => {
            if (playing) playing = null; if (cur.id !== id) selectRobot(id); const R = cur; if (R.wk) wkClose(R);
            R.mode = 'joint'; wkOpen(R, i); wkDemo(R); V.pas(60); R.hitStop = null;
            const W = R.wk, outil = toolOf(R), ev = [];
            W.objs.forEach((o, n) => { let h = o.held; Object.defineProperty(o, 'held', { configurable: true, enumerable: true, get: () => h, set: v => { if (!!v !== !!h) ev.push({ n, pris: !!v, g: R.gripV, cmd: R.grip }); h = v; } }); });
            runProg(R); let k = 0, lisse = 0, courses = [], c = null, bougeEnCourse = 0, t = 0;
            while (playing && k++ < 40000) {
              __pas(ms); t += ms;
              if (playing) lisse = Math.max(lisse, ...R.qv.map((x, j) => Math.abs(x - R.q[j])));
              if (outil === 'grip') { const g = R.gripV;
                if (g > 0 && g < 1) { if (!c) c = { t0: t - ms, q: R.q.slice() }; bougeEnCourse = Math.max(bougeEnCourse, ...R.q.map((x, j) => Math.abs(x - c.q[j]))); }
                else if (c) { bougeEnCourse = Math.max(bougeEnCourse, ...R.q.map((x, j) => Math.abs(x - c.q[j]))); courses.push((t - c.t0) / 1000); c = null; }
              }
            }
            const g = W.def.goals(R, W);
            out.push({ id, titre: d.title, outil, ev, lisse, courses, bougeEnCourse, fini: !playing, ko: g.filter(x => !x.ok).length, buts: g.length, hit: !!R.hitStop, msg: R.prgMsg && R.prgMsg.bad ? R.prgMsg.text.replace(/<[^>]+>/g, '') : '' });
            wkClose(R);
          });
          return out; }"""
        res['prog16'] = pg.evaluate(PROG, [16, IDS])
        res['prog100'] = pg.evaluate(PROG, [100, IDS])

        # 10. Arrêt d'urgence pendant une course de pince en programme : rien ne reste à mi-course
        res['arret'] = pg.evaluate("""() => { for (const id of ['scara', 'r6']) for (let i = 0; i < WORKS[id].length; i++) {
            if (WORKS[id][i].tool !== 'grip') continue;
            selectRobot(id); const R = cur; if (R.wk) wkClose(R); wkOpen(R, i); wkDemo(R); V.pas(60); R.hitStop = null; runProg(R);
            let k = 0; while (playing && !(R.gripV > 0.2 && R.gripV < 0.8) && k++ < 20000) __pas(16);
            if (!playing) continue;
            const mi = R.gripV; estopToggle(R); V.pas(100);
            const o = { mi, fin: R.gripV, cmd: R.grip, joue: !!playing, tenu: R.wk.objs.some(x => x.held) };
            estopToggle(R); wkClose(R); return o; }
          return null; }""")

        # 12. Images très courtes (écran rapide) et de durée nulle en plein mouvement
        res['courtes'] = pg.evaluate("""() => [1, 4, 7].map(ms => { const R = V.pose('r6', [0, 0, 0, 0, 0, 0]); const de = R.q.slice(), vers = [90, 40, -90, 90, 60, 180]; R.q = vers.slice();
            let rel = V.suivre(R, Math.round(300 / ms), ms); const fige = R.qv.slice(); __pas(0); __pas(0); const nul = Math.max(...R.qv.map((x, k) => Math.abs(x - fige[k])));
            rel = rel.concat(V.suivre(R, Math.round(4000 / ms), ms));
            return { ms, nul, exact: rel[rel.length - 1].qv.every((x, k) => x === vers[k]), ...V.mesure(R, de, rel.filter(s => s.d > 0)) }; })""")

        # 13. Trajectoire (programme d'atelier) lancée alors que l'affichage est encore en retard sur la consigne
        res['trajectoire'] = pg.evaluate("""(ids) => ids.map(id => { if (playing) playing = null; if (cur.id !== id) selectRobot(id); const R = cur; if (R.wk) wkClose(R); R.mode = 'joint';
            wkOpen(R, 0); wkReset(R); wkDemo(R); V.pas(300); R.hitStop = null;
            const q0 = R.q.slice(); R.q = q0.map((x, k) => k ? x : x + (R.poseErr ? 8 : 25)); V.pas(5);
            const retard = Math.max(...R.qv.map((x, k) => Math.abs(x - R.q[k])));
            runProg(R); const lance = !!playing; let ecart = 0, n = 0;
            while (playing && n++ < 40000) { __pas(16); if (playing) ecart = Math.max(ecart, ...R.qv.map((x, k) => Math.abs(x - R.q[k]))); }
            const fin = R.qv.slice(), qFin = R.q.slice(); const ecartFin = Math.max(...fin.map((x, k) => Math.abs(x - qFin[k]))); V.pas(300);
            const o = { id, retard, lance, ecart, images: n, ecartFin, reste: Math.max(...R.qv.map((x, k) => Math.abs(x - R.q[k]))) }; wkClose(R); return o; })""", IDS)

        # 14. Programmes à pince avec des retours d'onglet (une image de 60 s) en pleine course
        res['progOnglet'] = pg.evaluate("""() => { const out = [];
            for (const id of ['r2', 'r3', 'scara', 'r6', 'delta']) WORKS[id].forEach((d, i) => {
              if (d.tool !== 'grip') return;
              if (playing) playing = null; if (cur.id !== id) selectRobot(id); const R = cur; if (R.wk) wkClose(R); R.mode = 'joint'; wkOpen(R, i); wkDemo(R); V.pas(60); R.hitStop = null;
              const ev = [];
              R.wk.objs.forEach(o => { let h = o.held; Object.defineProperty(o, 'held', { configurable: true, enumerable: true, get: () => h, set: v => { if (!!v !== !!h) ev.push({ pris: !!v, g: R.gripV }); h = v; } }); });
              runProg(R); let n = 0, sauts = 0, vu = false, fini = true;
              while (playing && n++ < 40000) { const mi = R.gripV > 0 && R.gripV < 1; if (mi && !vu) { __pas(60000); sauts++; } else __pas(16); vu = mi; if (!R.qv.every(Number.isFinite) || !Number.isFinite(R.gripV)) fini = false; }
              out.push({ titre: d.title, ev, sauts, fini, termine: !playing, ko: R.wk.def.goals(R, R.wk).filter(x => !x.ok).length });
              wkClose(R);
            });
            return out; }""")

        # 15. Commande manuelle de la pince (bouton du pupitre) à l'endroit où un programme prend une pièce
        res['manuel'] = pg.evaluate("""() => { const out = [];
            for (const id of ['scara', 'r6']) { const i = WORKS[id].findIndex(d => d.tool === 'grip'); if (i < 0) continue;
              selectRobot(id); const R = cur; if (R.wk) wkClose(R); R.mode = 'joint'; wkOpen(R, i); wkDemo(R); V.pas(60); R.hitStop = null;
              let qPrise = null, obj = -1;
              R.wk.objs.forEach((o, n) => { let h = o.held; Object.defineProperty(o, 'held', { configurable: true, enumerable: true, get: () => h, set: v => { if (v && !h && !qPrise) { qPrise = R.q.slice(); obj = n; } h = v; } }); });
              runProg(R); let n = 0; while (playing && !qPrise && n++ < 40000) __pas(16);
              if (playing) playing = null; wkClose(R); wkOpen(R, i); wkReset(R); R.mode = 'joint'; R.grip = 0; R.q = qPrise.slice(); V.pas(300);
              const ev = [];
              R.wk.objs.forEach(o => { let h = o.held; Object.defineProperty(o, 'held', { configurable: true, enumerable: true, get: () => h, set: v => { if (!!v !== !!h) ev.push({ pris: !!v, g: R.gripV }); h = v; } }); });
              gripCmd(R, true); V.pas(60); const ferme = R.gripV; gripCmd(R, false); V.pas(60);
              out.push({ id, titre: WORKS[id][i].title, obj, ev, ferme, ouvert: R.gripV }); wkClose(R); }
            return out; }""")

        # 16. prefers-reduced-motion activé en plein mouvement, puis désactivé
        R16 = pg.evaluate("""() => { const R = V.pose('r6', [0, 0, 0, 0, 0, 0]); R.q = [90, 40, -90, 90, 60, 180]; V.pas(20); return Math.max(...R.qv.map((x, k) => Math.abs(x - R.q[k]))); }""")
        pg.emulate_media(reduced_motion='reduce')
        a = pg.evaluate("() => { __pas(16); return Math.max(...cur.qv.map((x, k) => Math.abs(x - cur.q[k]))); }")
        pg.emulate_media(reduced_motion='no-preference')
        b_ = pg.evaluate("""() => { V.pas(5); const de = cur.q.slice(); cur.q = de.map((x, k) => k ? x : x - 60); __pas(16); return Math.abs(cur.qv[0] - de[0]) / 60; }""")
        res['bascule'] = {'enRoute': R16, 'calme': a, 'repart': b_}

        # 11. prefers-reduced-motion : saut direct
        pg.emulate_media(reduced_motion='reduce')
        res['calme'] = pg.evaluate("""(ids) => { const out = { calm: CALM.matches, axes: [], pince: [] };
            for (const id of ids) { const R = V.pose(id); R.q = R.q.map((x, k) => x + (R.poseErr ? 10 : R.joints[k].R ? 30 : 20)); __pas(16); out.axes.push([id, Math.max(...R.qv.map((x, k) => Math.abs(x - R.q[k])))]); }
            for (const id of ['scara', 'r6']) { const R = V.pose(id); for (const c of [1, 0]) { R.grip = c; __pas(40); out.pince.push([id, c, R.gripV]); } }
            return out; }""", IDS)
        res['progCalme'] = pg.evaluate(PROG, [16, IDS])
        b.close()
    res['erreurs'] = errs
    return res


def jouer(cls, fichier, prefixe):
    """setUpClass commun à ce fichier et à test_verif_mouvement_complement.py : la page est construite dans un dossier temporaire, puis
    « py -3.12 <fichier> --navigateur » y joue les scénarios du fichier (Playwright n'est pas dans outils/.venv). Rend le chemin des résultats."""
    py = ['py', '-3.12'] if shutil.which('py') else ['python3']
    if subprocess.run(py + ['-c', 'import playwright'], capture_output=True).returncode:
        raise unittest.SkipTest('Playwright absent : scénarios navigateur non exécutés')
    d = tempfile.mkdtemp(prefix=prefixe)
    cls.addClassCleanup(shutil.rmtree, d, True)
    html, sortie = os.path.join(d, 'a.html'), os.path.join(d, 'r.json')
    subprocess.run(py + [os.path.join(ICI, 'construire.py'), '-o', html], check=True, capture_output=True)
    p = subprocess.run(py + [os.path.abspath(fichier), '--navigateur', html, sortie], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=900)
    if p.returncode:
        raise RuntimeError(p.stderr[-3000:])
    return sortie


def principal(scenarios):
    """« --navigateur html sortie » : joue les scénarios dans la page html et écrit leurs résultats (JSON) dans sortie ; sinon, les tests."""
    if len(sys.argv) > 1 and sys.argv[1] == '--navigateur':
        with open(sys.argv[3], 'w', encoding='utf-8') as f:
            json.dump(scenarios(sys.argv[2]), f, ensure_ascii=False)
    else:
        unittest.main()


class Mouvement(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with open(jouer(cls, __file__, 'verif_mouvement_'), encoding='utf-8') as f:
            cls.r = json.load(f)

    def test_aucune_erreur_console(self):
        self.assertEqual(self.r['erreurs'], [])

    # ---- saut de consigne
    def test_saut_vitesse_et_acceleration_bornees(self):
        for s in self.r['saut']:
            with self.subTest(s['id'], pas=s['pas'], sens=s['sens']):
                self.assertFalse(s['nan'])
                self.assertLessEqual(s['vm'], 1.001, 'vitesse / vmax')
                self.assertLessEqual(s['am'], 1.02, 'accélération / amax')

    def test_saut_sans_depassement_ni_recul(self):
        for s in self.r['saut']:
            with self.subTest(s['id'], pas=s['pas'], sens=s['sens']):
                self.assertLessEqual(s['dep'], 1e-9)
                self.assertLessEqual(s['recul'], 1e-9)

    def test_saut_arrive_exactement_et_consigne_intacte(self):
        for s in self.r['saut']:
            with self.subTest(s['id'], pas=s['pas'], sens=s['sens']):
                self.assertTrue(s['exact'])
                self.assertIsNotNone(s['tFin'])
                self.assertLess(s['tFin'], 4000)
                self.assertFalse(s['resteBusy'])
                self.assertFalse(s['qTouche'], 'R.q modifié par le lissage')

    def test_saut_depart_doux(self):
        for s in self.r['saut']:
            if s['pas'] == '16':
                with self.subTest(s['id'], sens=s['sens']):
                    self.assertLess(s['premier'], 0.02, 'part du trajet faite à la 1re image (ancien lissage : 0,20)')

    def test_petits_ecarts_accrochage_sans_oscillation(self):
        for s in self.r['petits']:
            with self.subTest(e=s['e']):
                self.assertTrue(s['exact'])
                self.assertFalse(s['busy'])
                self.assertLessEqual(s['dep'], 1e-9)

    def test_consigne_changee_en_route(self):
        for s in self.r['hasard']:
            with self.subTest(s['id']):
                self.assertFalse(s['nan'])
                self.assertTrue(s['exact'])
                self.assertLessEqual(s['hors'], 1e-9, 'posture affichée au-delà d’une butée')
                self.assertLessEqual(s['vm'], 1.001)
                self.assertLessEqual(s['am'], 1.02)

    # ---- temps
    def test_retour_d_onglet_sans_nan_ni_bond(self):
        o = self.r['onglet']
        self.assertTrue(o['fini'])
        self.assertTrue(o['exact'])
        for s in o['out']:
            self.assertTrue(s['fini'])
            self.assertLessEqual(s['dt'], 100)
            self.assertLessEqual(s['bond'], 1.001, 'déplacement / (vmax × 100 ms)')

    def test_repos_ne_coupe_pas_un_mouvement(self):
        o = self.r['repos']
        self.assertTrue(o['avant'], 'précondition : au repos avant le saut')
        self.assertGreater(o['duree'], 2000, 'précondition : mouvement plus long que le délai de repos')
        self.assertFalse(o['reposEnRoute'])
        self.assertTrue(o['busyEnRoute'])
        self.assertFalse(o['busyFin'])
        self.assertTrue(o['reposFin'], 'le repos doit revenir après le mouvement')

    # ---- exceptions
    def test_delta_jamais_lisse(self):
        o = self.r['delta']
        self.assertTrue(o['aPoseErr'])
        self.assertEqual(o['ecarts'], [0, 0, 0])

    def test_trajectoires_jamais_lissees(self):
        for cle in ('prog16', 'prog100'):
            for s in self.r[cle]:
                with self.subTest(s['titre'], pas=cle):
                    self.assertLessEqual(s['lisse'], 1e-9)

    def test_mouvement_reduit_instantane(self):
        o = self.r['calme']
        self.assertTrue(o['calm'])
        for i, e in o['axes']:
            self.assertEqual(e, 0, i)
        for i, c, g in o['pince']:
            self.assertEqual(g, c, i)

    def test_changement_de_robot_sans_reste(self):
        o = self.r['change']
        self.assertGreater(o['enRoute'], 1, 'précondition : changement en plein mouvement')
        for nom, e in o['out']:
            self.assertEqual(e, 0, nom)
        self.assertLess(o['repart'], 0.02, 'vitesse du mouvement quitté réutilisée')

    # ---- pince
    def test_pince_duree_et_loi_douce(self):
        for o in self.r['pince']:
            self.assertFalse(o.get('busyPerdu'), o['id'])
            for s in o['sens']:
                with self.subTest(o['id'], c=s['c'], ms=s['ms']):
                    self.assertTrue(s['arrive'] and s['monotone'] and s['borne'], s)
                    self.assertGreaterEqual(s['duree'], 0.15)
                    self.assertLessEqual(s['duree'], 0.4)
                    if s['ms'] == 16:
                        self.assertLess(s['premier'], s['max'] / 4)
                        self.assertLess(s['dernier'], s['max'] / 4)

    def test_pince_inversion_et_retour_onglet(self):
        for o in self.r['pince']:
            with self.subTest(o['id']):
                self.assertTrue(0 < o['inv']['mi'] < 1, o['inv'])
                self.assertLess(o['inv']['saut'], 0.2)
                self.assertEqual(o['inv']['fin'], 0)
                self.assertTrue(0 <= o['onglet'] <= 1)
                self.assertEqual(o['ongletFin'], 1)

    def _programmes(self, cle):
        l = self.r[cle]
        self.assertEqual(len(l), 15)
        pinces = [s for s in l if s['outil'] == 'grip']
        self.assertTrue(pinces)
        for s in l:
            with self.subTest(s['titre'], pas=cle):
                self.assertTrue(s['fini'])
                self.assertGreater(s['buts'], 0)
                self.assertEqual((s['ko'], s['hit'], s['msg']), (0, False, ''))
        for s in pinces:
            with self.subTest(s['titre'], pas=cle):
                self.assertTrue(s['ev'], 'aucune prise observée')
                for e in s['ev']:
                    self.assertEqual(e['g'], 1 if e['pris'] else 0, f"pièce {'prise' if e['pris'] else 'lâchée'} pince à {e['g']}")
        return pinces

    def test_programmes_prise_et_depose_en_fin_de_course(self):
        for s in self._programmes('prog16'):
            with self.subTest(s['titre']):
                self.assertTrue(s['courses'], 'pince jamais vue à mi-course')
                for d in s['courses']:
                    self.assertGreaterEqual(d, 0.15)
                    self.assertLessEqual(d, 0.4)
                self.assertLessEqual(s['bougeEnCourse'], 1e-6, 'le robot repart avant la fin de la course')

    def test_programmes_machine_lente_100ms(self):
        self._programmes('prog100')

    def test_programmes_mouvement_reduit(self):
        self._programmes('progCalme')

    def test_arret_urgence_pendant_la_course(self):
        o = self.r['arret']
        self.assertIsNotNone(o)
        self.assertFalse(o['joue'])
        self.assertEqual(o['fin'], o['cmd'], o)

    # ---- compléments
    def test_images_tres_courtes_et_de_duree_nulle(self):
        for s in self.r['courtes']:
            with self.subTest(ms=s['ms']):
                self.assertFalse(s['nan'])
                self.assertEqual(s['nul'], 0)
                self.assertTrue(s['exact'])
                self.assertLessEqual(s['vm'], 1.001)
                self.assertLessEqual(s['am'], 1.02)

    def test_trajectoire_lancee_pendant_un_retard_d_affichage(self):
        for s in self.r['trajectoire']:
            with self.subTest(s['id']):
                self.assertTrue(s['lance'], s)
                self.assertLessEqual(s['ecart'], 1e-9, 'trajectoire lissée')
                self.assertGreater(s['images'], 10)
                self.assertLessEqual(s['ecartFin'], 1e-9, 'retard d’affichage à la fin de la trajectoire')
                self.assertEqual(s['reste'], 0)

    def test_programmes_avec_retour_d_onglet_en_pleine_course(self):
        self.assertTrue(self.r['progOnglet'])
        for s in self.r['progOnglet']:
            with self.subTest(s['titre']):
                self.assertGreater(s['sauts'], 0)
                self.assertTrue(s['fini'] and s['termine'])
                self.assertEqual(s['ko'], 0)
                self.assertTrue(s['ev'])
                for e in s['ev']:
                    self.assertEqual(e['g'], 1 if e['pris'] else 0, e)

    def test_pince_manuelle_prise_en_fin_de_course(self):
        # Le bouton du pupitre (gripCmd) ne prend ou ne lâche la pièce qu'à la fin de la course de la pince.
        self.assertTrue(self.r['manuel'])
        fautes = []
        for s in self.r['manuel']:
            self.assertEqual((s['ferme'], s['ouvert']), (1, 0))
            self.assertTrue(s['ev'], 'aucune prise à la commande manuelle')
            fautes += [(s['titre'], e) for e in s['ev'] if e['g'] != (1 if e['pris'] else 0)]
        self.assertEqual(fautes, [])

    def test_mouvement_reduit_bascule_en_route(self):
        o = self.r['bascule']
        self.assertGreater(o['enRoute'], 1)
        self.assertEqual(o['calme'], 0)
        self.assertLess(o['repart'], 0.02)


if __name__ == '__main__':
    principal(scenarios)
