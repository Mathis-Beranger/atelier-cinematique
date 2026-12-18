"""Vérification automatique des deux livraisons de l'atelier : ?debug (nœud outil ↔ MGD) + ?test (tests intégrés) + erreurs console.

    py -3.12 outils/verifier.py                 # construit et vérifie le fichier autonome (file://) puis le site (dist/, servi en HTTP local)
    py -3.12 outils/verifier.py --autonome      # seulement le fichier autonome
    py -3.12 outils/verifier.py --site          # seulement le site
    py -3.12 outils/verifier.py autre.html      # vérifie une autre copie du fichier autonome telle quelle (ex. une sauvegarde)
    py -3.12 outils/verifier.py --logiciel      # sans carte graphique (rendu logiciel, plus lent) : intégration continue

Site : construit dans dist/ (outils/construire.py --site), servi par un petit serveur HTTP lancé ici (fetch ne marche pas en file://).
Mêmes contrôles que le fichier autonome, plus le chargement à la demande, robot par robot : au départ, seuls les modèles du robot affiché
sont lus (un tiers au plus du niveau « atelier », pour chacun des 5 robots) et lui seul est construit ; les autres suivent en tâche de
fond ; un robot choisi avant l'arrivée de ses fichiers passe devant, reste voilé sous la pastille de chargement, puis apparaît complet ;
la table DON_VISIBLES (src/app/09_donnees.js), qui dit quels modèles lire pour quel robot, est comparée à ce que chaque robot demande
vraiment quand on le construit. L'écorché lit le niveau « interieur » et reconstruit les robots qui l'attendaient (vis du SCARA,
réducteurs RV du Delta) ; l'inspecteur montre alors les pièces de détail. Sur les deux livraisons, l'inspecteur de chaque robot s'ouvre, puis chacun de ses ensembles et la
nomenclature, sans erreur. Le fichier autonome doit rester sous 50 Mo.
Les erreurs de la console sont ramenées à leur fichier source (src/…:ligne) quand elles citent une ligne du HTML.
Code de sortie 0 = tout est bon. Ne remplace pas les captures (outils/captures/) : il faut toujours REGARDER le rendu.
"""
import sys, os, re, subprocess
from playwright.sync_api import sync_playwright

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import carte
from serveur_local import servir
sys.stdout.reconfigure(encoding='utf-8')
RACINE = os.path.dirname(ICI)
LOGICIEL = '--logiciel' in sys.argv
ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
AUTONOME_MAX = 50e6
DIST = os.path.join(RACINE, 'dist')


def situer(t, source):
    """Ajoute l'emplacement dans src/ aux numéros de ligne du HTML cités dans un message (seulement pour le HTML construit)."""
    if not source: return t
    vus = []
    for m in re.finditer(r'(?:atelier_autonome|index)\.html(?:\?[^:\s)]*)?:(\d+)', t):
        loc = carte.ligne_html(int(m.group(1)))
        if loc not in vus: vus.append(loc)
    return t + ('  [' + ' ; '.join(vus[:3]) + ']' if vus else '')


def navigateur(p):
    return p.chromium.launch(headless=True, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] if LOGICIEL
                             else ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])


def ecouter(pg, msgs, errs, source):
    pg.on('pageerror', lambda e: errs.append(situer('pageerror : ' + str(e)[:300] + ' ' + (getattr(e, 'stack', '') or '')[:400], source)))

    def console(m):
        if m.type == 'log':
            msgs.append(m.text)
        elif m.type in ('error', 'warning'):
            loc = m.location or {}
            ou = f" ({loc.get('url', '').rsplit('/', 1)[-1]}:{loc.get('lineNumber', 0) + 1})" if loc.get('url') else ''
            (msgs if m.text.startswith('Tests intégrés') else errs).append(situer(m.type + ' : ' + m.text[:600] + ou, source))
    pg.on('console', console)


def filtrer(errs):
    errs = [e for e in errs if 'Tests intégrés' not in e]
    if LOGICIEL:                                # rendu logiciel : avertissements de performance de WebGL (lectures de pixels…), sans gravité
        errs = [e for e in errs if not (e.startswith('warning : ') and '[.WebGL-' in e)]
    return errs


def tests(url, source):
    """?debug&test sur une page : rend True si tout est bon (et affiche le détail)."""
    msgs, errs = [], []
    with sync_playwright() as p:
        b = navigateur(p)
        pg = b.new_page(viewport={'width': 1400, 'height': 900})
        ecouter(pg, msgs, errs, source)
        pg.goto(url, timeout=600000 if LOGICIEL else 120000)      # les tests intégrés tournent pendant le chargement de la page
        for _ in range(1200 if LOGICIEL else 240):  # jusqu'à 10 min en rendu logiciel, 2 min sinon
            if any('Tests intégrés' in t for t in msgs + errs):
                break
            pg.wait_for_timeout(500)
        pg.wait_for_timeout(1000)
        b.close()
    ok = True
    print('— ?debug —')
    pire, n_tcp = 0.0, 0
    for t in msgs:
        if t.startswith('TCP ') or 'écart max' in t or 'ignorées' in t:
            print('  ' + t[:220])
            m = re.search(r'écart max ([0-9.eE+-]+)', t)
            if m and t.startswith('TCP '):
                pire = max(pire, float(m.group(1)))
                n_tcp += 1
    if n_tcp == 0:
        ok = False
        print('  ✗ aucune mesure TCP reçue (?debug manquant ?)')
    elif pire > 1e-9:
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
        if not m or int(m.group(2)) == 0 or m.group(1) != m.group(2):
            ok = False
    errs = filtrer(errs)
    print('— console —')
    for e in errs[:15]:
        print('  ' + e)
    if errs:
        ok = False
    else:
        print('  aucune erreur')
    return ok


# Chargement à la demande (site) : ce que la page a lu au départ, puis après l'écorché, puis dans l'inspecteur
# Posé avant le premier script de la page : à l'instant de atelierPret, les fichiers demandés et les robots construits
SONDE_DEPART = """{ let pret; Object.defineProperty(window, 'atelierPret', { configurable: true, get() { return pret; }, set(v) { pret = v;
    if (v && !window.__depart) window.__depart = { demandes: Object.keys(DON.F), construits: ROBOTS.filter(R => R.construit).map(R => R.id) }; } }); }"""
DEMANDE_JS = {
    # ce que la table annonce pour chaque robot de départ : ses GLB, leurs cartes cuites (lues après la première image), les octets
    'plan': """() => { const F = DONNEES.fichiers, at = donNoms('atelier'), o = L => L.reduce((s, k) => s + (F[k].octets || 0), 0),
        cartes = k => at.filter(x => F[x].genre === 'image' && x.startsWith(k.replace(/\\.glb$/, '_')));
        return { total: o(at), glbTotal: o(at.filter(k => F[k].genre === 'glb')), url: Object.fromEntries(at.map(k => [k, F[k].url])),
                 robots: Object.fromEntries(ROBOTS.map(R => { const g = donDepart(R.id), c = g.flatMap(cartes); return [R.id, { nom: R.name, glb: g, cartes: c, octets: o(g), octetsCartes: o(c) }]; })) }; }""",
    'choisi': """(id) => { selectRobot(id); const R = byId[id], c = document.getElementById('charge');
        return { construit: R.construit, manque: R.manque.length, voile: !R.body.root.visible, pastille: c.hidden ? '' : document.getElementById('charge-t').textContent }; }""",
    'servi': """(id) => robotPret(id).then(R => new Promise(r => setTimeout(() => r({ complet: R.construit && !R.manque.length, visible: R.body.root.visible,
        pieces: R.parts.length, construits: ROBOTS.filter(X => X.construit).map(X => X.id), pastille: !document.getElementById('charge').hidden }), 100)))""",
    'fond': """() => ({ construits: ROBOTS.filter(R => R.construit).map(R => R.id), controle: donControle(), atelier: !!DON.pret.atelier,
        juste: JSON.stringify(Object.fromEntries(donControle().map(c => [c.id, c.vus]))).replace(/"/g, "'") })""",
    'niveaux': """() => { const N = {}; Object.entries(DONNEES.fichiers).forEach(([k, f]) => { if (f.url) (N[f.niveau] = N[f.niveau] || []).push(f.url); }); return N; }""",
    'robots': """() => ROBOTS.map(R => [R.id, !!R.incomplet])""",
    'ecorche': """() => { const s = (id, n) => byId[id].kit.spin.some(x => x.nom === n);
        return { pret: !!DON.pret.interieur, incomplets: ROBOTS.filter(R => R.incomplet).map(R => R.id), vis: s('scara', 'vis.ecrou'),
                 bloc: s('delta', 'bloc.inter'), charge: document.getElementById('charge').hidden }; }""",
    'inspecteur': """() => ({ on: INSP.on, billes: INSP.units.some(u => u.org && u.org.key === 'hd' && /billes/.test(u.base || '')),
        pieces: INSP.units.length })""",
}


# Inspecteur de chaque robot : ouvert, puis chacun de ses ensembles (inspFocus) et la nomenclature par famille ; rend ce qu'il a vu
INSP_TOUS_JS = """(id) => { if (INSP.on) inspClose(); inspOpen(byId[id]); if (!INSP.on) return null;
    const S = inspStarts(), vus = [];
    S.forEach(s => { inspFocus(s.org); vus.push(s.key + ':' + (INSP.foc ? INSP.foc.units.length : 0)); inspFocus(null); });
    INSP.nomen = true; inspTree(); inspFiche(); INSP.nomen = false; inspTree(); inspFiche();
    return { pieces: INSP.units.length, ensembles: vus }; }"""
ROBOTS_INSP = ('r2', 'r3', 'scara', 'r6', 'delta')


def inspecteurs(pg, verdict, errs, source=True):
    """Ouvre l'inspecteur de chaque robot (page déjà prête ; site : le niveau « interieur » est lu à la première ouverture)."""
    for rid in ROBOTS_INSP:
        avant = len(errs)
        try:
            r = pg.evaluate(INSP_TOUS_JS, rid)
            if r is None:                                    # site : l'ouverture attend les organes internes, puis rouvre
                pg.wait_for_function('() => INSP.on', timeout=600000 if LOGICIEL else 60000)
                r = pg.evaluate(INSP_TOUS_JS, rid)
        except Exception as e:                               # une exception dans la page arrête l'évaluation : on la compte comme erreur
            errs.append(situer('inspecteur ' + rid + ' : ' + str(e).splitlines()[0][:400], source)); r = None
        pg.wait_for_timeout(300)
        vides = [e for e in (r or {}).get('ensembles', []) if e.endswith(':0')]
        verdict(r and r['pieces'] > 0 and not vides and len(errs) == avant,
                f"inspecteur {rid} : {r['pieces'] if r else 0} pièces, ensembles {', '.join(r['ensembles']) if r else '—'}"
                + (f" (vides : {', '.join(vides)})" if vides else '') + (' ; erreurs ci-dessous' if len(errs) > avant else ''))
    pg.evaluate('() => inspClose()')


def inspecteurs_page(url, source):
    """Fichier autonome : une page neuve, sans ?test, puis l'inspecteur de chaque robot. Rend True si tout est bon."""
    msgs, errs = [], []
    ok = True

    def verdict(c, texte):
        nonlocal ok
        print(('  ' if c else '  ✗ ') + texte)
        ok = ok and bool(c)
    print('— inspecteurs —')
    with sync_playwright() as p:
        b = navigateur(p)
        pg = b.new_page(viewport={'width': 1400, 'height': 900})
        ecouter(pg, msgs, errs, source)
        pg.goto(url, timeout=600000 if LOGICIEL else 120000)
        pg.wait_for_function('() => window.atelierPret === true', timeout=600000 if LOGICIEL else 120000)
        pg.wait_for_timeout(1000)
        inspecteurs(pg, verdict, errs, source)
        b.close()
    errs = filtrer(errs)
    for e in errs[:15]:
        print('  ✗ ' + e)
    return ok and not errs


def a_la_demande(base):
    """Site seulement : ce qui est lu et construit au départ (robot par robot), en tâche de fond, pour un robot choisi avant l'arrivée de ses
    fichiers, puis à l'ouverture de l'écorché et de l'inspecteur. Rend True si tout est bon."""
    msgs, errs, lus = [], [], []
    ok = True
    delai = 600000 if LOGICIEL else 120000

    def verdict(c, texte):
        nonlocal ok
        print(('  ' if c else '  ✗ ') + texte)
        ok = ok and bool(c)

    def ouvrir(b):
        pg = b.new_page(viewport={'width': 1400, 'height': 900})      # un contexte neuf : pas de robot retenu d'une visite précédente
        pg.add_init_script(SONDE_DEPART)
        ecouter(pg, msgs, errs, True)
        return pg

    def depart(pg, plan, rid):
        """À l'instant de atelierPret : seuls les modèles du robot de départ ont été demandés, lui seul est construit."""
        D, P = pg.evaluate('() => window.__depart'), plan['robots'][rid]
        glb = sorted(k for k in D['demandes'] if k.endswith('.glb'))
        autres = [k for k in D['demandes'] if k not in P['glb'] and k not in P['cartes']]
        verdict(glb == sorted(P['glb']) and not autres and D['construits'] == [rid],
                f"départ sur le {P['nom']} : {len(glb)} modèle(s) lu(s) ({', '.join(k.rsplit('/', 1)[-1] for k in glb)} : {P['octets'] / 1e6:.1f} Mo sur les "
                f"{plan['total'] / 1e6:.1f} Mo du niveau « atelier »), robots construits : {', '.join(D['construits']) or 'aucun'}"
                + (f" ; lus en trop : {', '.join(autres)}" if autres else ''))

    print('— chargement à la demande —')
    with sync_playwright() as p:
        b = navigateur(p)
        # 1. Départ sur le 6 axes (ancre de l'URL), et ce que la table annonce pour chacun des 5 robots
        pg = ouvrir(b)
        pg.goto(base + 'index.html#r6', timeout=delai)
        pg.wait_for_function('() => window.atelierPret === true', timeout=delai)
        plan = pg.evaluate(DEMANDE_JS['plan'])
        depart(pg, plan, 'r6')
        for rid, P in plan['robots'].items():
            n = P['octets'] + P['octetsCartes']
            verdict(3 * n <= plan['total'], f"  {rid:6s} : {P['octets'] / 1e6:4.1f} Mo de modèles avant la première image, {P['octetsCartes'] / 1e6:4.1f} Mo de cartes cuites ensuite"
                    f" = {100 * n / plan['total']:4.1f} % du niveau « atelier » (un tiers au plus)")
        pg.close()

        # 2. Départ sur le 2R ; les fichiers des autres robots sont retenus ici (aucun délai : l'ordre des demandes est donc certain)
        pg = ouvrir(b)
        pg.on('request', lambda r: lus.append(r.url[len(base):]) if r.url.startswith(base) else None)
        passe, retenus, libre = set(plan['url'][k] for k in plan['robots']['r2']['glb'] + plan['robots']['r2']['cartes']), [], [False]

        def route(r):
            u = r.request.url[len(base):]
            if libre[0] or u in passe: r.continue_()
            else: retenus.append((u, r))

        def lacher(urls=None):
            """Laisse passer ces fichiers (tous, sans argument), y compris leurs demandes retenues."""
            if urls is None: libre[0] = True
            else: passe.update(urls)
            for u, r in retenus[:]:
                if libre[0] or u in passe:
                    retenus.remove((u, r))
                    try: r.continue_()
                    except Exception: pass                   # demande abandonnée par la page entre-temps (lecture de fond interrompue)

        def attendre_retenu(cond, quoi):
            for _ in range(delai // 50):
                if any(cond(u) for u, _ in retenus): return True
                pg.wait_for_timeout(50)
            verdict(False, quoi + ' : demande jamais faite')
            return False

        pg.route(base + 'modeles/**', route)
        pg.goto(base + 'index.html', timeout=delai)
        try:
            pg.wait_for_function('() => window.atelierPret === true', timeout=delai)
        except Exception:
            verdict(False, 'départ sur le 2R : la page attend des fichiers qui ne sont pas ceux du 2R : ' + ', '.join(u for u, _ in retenus))
            lacher()
            pg.wait_for_function('() => window.atelierPret === true', timeout=delai)
        depart(pg, plan, 'r2')
        # la tâche de fond demande un fichier d'un autre robot (retenu) ; on choisit alors le Delta, le dernier de son ordre
        attendre_retenu(lambda u: True, 'tâche de fond')
        fond1 = retenus[0][0] if retenus else '—'
        D = plan['robots']['delta']
        C = pg.evaluate(DEMANDE_JS['choisi'], 'delta')
        verdict(C['construit'] and C['manque'] and C['voile'] and 'Delta' in C['pastille'],
                f"Delta choisi avant ses fichiers : construit {C['construit']}, voilé {C['voile']}, pastille « {C['pastille']} »")
        prio = attendre_retenu(lambda u: u in [plan['url'][k] for k in D['glb']], 'modèles du Delta')
        lacher([plan['url'][k] for k in D['glb'] + D['cartes']])
        S = pg.evaluate(DEMANDE_JS['servi'], 'delta') if prio else {'complet': False, 'visible': False, 'pieces': 0, 'construits': [], 'pastille': True}
        verdict(S['complet'] and S['visible'] and S['pieces'] > 0 and not S['pastille'] and sorted(S['construits']) == ['delta', 'r2'],
                f"Delta servi avant les autres (la tâche de fond attendait {fond1.rsplit('/', 1)[-1]}) : complet {S['complet']}, affiché {S['visible']}, {S['pieces']} pièces, "
                f"pastille retirée {not S['pastille']}, robots construits : {', '.join(S['construits'])}")
        # tout passe : la tâche de fond lit et construit le reste
        lacher()
        pg.wait_for_function('() => window.atelierCalme === true', timeout=delai)
        pg.wait_for_timeout(500)
        N = pg.evaluate(DEMANDE_JS['niveaux'])
        atelier, interieur = set(N.get('atelier', [])), set(N.get('interieur', []))
        F = pg.evaluate(DEMANDE_JS['fond'])
        verdict(atelier <= set(lus) and F['atelier'] and len(F['construits']) == 5,
                f"tâche de fond : les {len(atelier)} fichiers du niveau « atelier » sont lus, {len(F['construits'])} robots construits sur 5")
        faux = [c for c in F['controle'] if not c['ok']]
        verdict(not faux and len(F['controle']) == 5, 'table DON_VISIBLES (src/app/09_donnees.js) : ' + ('chaque robot montre exactement les modèles annoncés' if not faux else
                '; '.join(f"{c['id']} montre {c['vus']}, la table dit {c['dit']}" for c in faux) + ' ; table juste : ' + F['juste']))
        verdict(not (interieur & set(lus)), f'tâche de fond : aucun des {len(interieur)} fichiers du niveau « interieur » n’est lu')
        inc = [r for r, i in pg.evaluate(DEMANDE_JS['robots']) if i]
        # le 6 axes et le SCARA ont des organes du site seul (βiS □40, CSF-14 / 11 / 8, niveau « interieur ») ; la vis du SCARA, les RV du Delta
        verdict(set(inc) == {'scara', 'r6', 'delta', 'r3'}, f'robots en attente des organes internes : {", ".join(inc) or "aucun"} (attendu : scara, r6, delta, r3)')
        pg.evaluate("() => { selectRobot('scara'); document.getElementById('ecbtn').click(); }")
        pg.wait_for_function('() => DON.pret.interieur && !ROBOTS.some(R => R.incomplet)', timeout=600000 if LOGICIEL else 60000)
        pg.wait_for_timeout(800)
        E = pg.evaluate(DEMANDE_JS['ecorche'])
        verdict(interieur <= set(lus), 'écorché : le niveau « interieur » est lu')
        verdict(not E['incomplets'] and E['vis'] and E['bloc'], 'écorché : SCARA et Delta reconstruits avec la vis à billes et le train d\'engrenages des blocs ABB')
        verdict(E['charge'], 'écorché : la pastille de chargement est retirée')
        pg.evaluate("() => { document.getElementById('ecbtn').click(); inspOpen(byId.r6); }")
        pg.wait_for_function('() => INSP.on', timeout=600000 if LOGICIEL else 60000)
        pg.wait_for_timeout(1500)
        I = pg.evaluate(DEMANDE_JS['inspecteur'])
        verdict(I['on'] and I['billes'], f'inspecteur du 6 axes : {I["pieces"]} pièces, billes du roulement souple du réducteur harmonique')
        pg.evaluate('() => inspClose()')
        pg.wait_for_timeout(500)
        inspecteurs(pg, verdict, errs, True)
        b.close()
    errs = filtrer(errs)
    for e in errs[:15]:
        print('  ✗ ' + e)
    return ok and not errs


def main():
    seul_autonome, seul_site = '--autonome' in sys.argv, '--site' in sys.argv
    ok = True
    if ARGS:                                                     # une copie donnée telle quelle
        html = ARGS[0]
        print(f'== fichier autonome (copie) : {html}')
        ok = tests('file:///' + os.path.abspath(html).replace(os.sep, '/') + '?debug&test', False)
    else:
        if not seul_site:
            if subprocess.call([sys.executable, os.path.join(ICI, 'construire.py')]) != 0:
                sys.exit('RÉSULTAT : ÉCHEC (construction impossible)')
            html = os.path.join(RACINE, 'atelier_autonome.html')
            print('== fichier autonome (file://)')
            taille = os.path.getsize(html)
            if taille > AUTONOME_MAX:
                ok = False; print(f'  ✗ {taille / 1e6:.2f} Mo : au-delà de {AUTONOME_MAX / 1e6:.0f} Mo')
            ok = tests('file:///' + os.path.abspath(html).replace(os.sep, '/') + '?debug&test', True) and ok
            ok = inspecteurs_page('file:///' + os.path.abspath(html).replace(os.sep, '/'), True) and ok
        if not seul_autonome:
            if subprocess.call([sys.executable, os.path.join(ICI, 'construire.py'), '--site', DIST]) != 0:
                sys.exit('RÉSULTAT : ÉCHEC (construction du site impossible)')
            with servir(DIST) as base:
                print(f'== site ({base}, dossier dist/)')
                ok = tests(base + 'index.html?debug&test', True) and ok
                ok = a_la_demande(base) and ok
    print('RÉSULTAT :', 'OK' if ok else 'ÉCHEC')
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
