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
vraiment quand on le construit. Organes internes (niveau « interieur », 26 Mo) : la tâche de fond lit ceux du robot affiché avant les
autres robots ; l'écorché d'un robot ne lit que ses organes à lui, devant la tâche de fond, sous une pastille qui annonce le bon total,
et lui seul est reconstruit ; un autre robot ouvert ensuite lit les siens ; les organes des robots jamais affichés ne sont pas lus.
Les fichiers attendus sont recalculés ici, à partir du sommaire et de ce que chaque robot a demandé à sa construction (R.dem), sans les
fonctions de la page. L'inspecteur d'un robot lit tous les fichiers de ses modèles, ni plus ni moins que ce que sa construction demande,
et montre les mêmes pièces et les mêmes ensembles que si tout le niveau « interieur » avait été lu d'abord. Sur les deux livraisons,
l'inspecteur de chaque robot s'ouvre, puis chacun de ses ensembles et la nomenclature, sans erreur. Le fichier autonome doit rester sous 50 Mo.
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
    # sommaire : niveau, genre, taille et contenu de chaque fichier (les fichiers attendus pour un robot sont recalculés ici, sans les fonctions de la page)
    'fichiers': """() => Object.fromEntries(Object.entries(DONNEES.fichiers).map(([k, f]) => [k, { url: f.url, niveau: f.niveau, genre: f.genre, octets: f.octets || 0, groupes: f.groupes || [] }]))""",
    # un robot : construit, complet, ce qu'il a demandé à sa construction (R.dem), ce qu'on en voit, la pastille, les fichiers lus
    'robot': """(id) => { const R = byId[id], c = document.getElementById('charge'), s = n => R.kit.spin.some(x => x.nom === n);
        return { construit: R.construit, incomplet: !!R.incomplet, dem: R.dem, voile: R.construit && !R.body.root.visible, lus: Object.keys(DON.F).filter(k => DON.F[k].etat === 2),
                 pastille: c.hidden ? '' : document.getElementById('charge-t').textContent, total: c.hidden ? '' : document.getElementById('charge-n').textContent,
                 vis: s('vis.ecrou'), bloc: s('bloc.inter'), onde: s('hd.onde'), construits: ROBOTS.filter(X => X.construit).map(X => X.id),
                 incomplets: ROBOTS.filter(X => X.construit && X.incomplet).map(X => X.id) }; }""",
    'ecorche': """(id) => { selectRobot(id); if (!ecorche) document.getElementById('ecbtn').click(); }""",
    'complet': """(id) => robotPret(id, 1).then(() => donPasses()).then(() => true)""",
    'inspecteur': """() => ({ on: INSP.on, billes: INSP.units.some(u => u.org && u.org.key === 'hd' && /billes/.test(u.base || '')),
        pieces: INSP.units.length, dem: INSP.dem, robot: INSP.R.dem })""",
    # tout lire d'un coup, comme avant le chargement robot par robot, et reconstruire les cinq robots
    'tout': """() => Promise.all(['atelier', 'interieur'].map(donneesNiveau)).then(() => { glbInit(); ROBOTS.forEach(R => rebuildBody(R)); return donPasses(); }).then(() => true)""",
}


# Inspecteur de chaque robot : ouvert, puis chacun de ses ensembles (inspFocus) et la nomenclature par famille ; rend ce qu'il a vu
INSP_TOUS_JS = """(id) => { if (INSP.on) inspClose(); inspOpen(byId[id]); if (!INSP.on) return null;
    const S = inspStarts(), vus = [];
    S.forEach(s => { inspFocus(s.org); vus.push(s.key + ':' + (INSP.foc ? INSP.foc.units.length : 0)); inspFocus(null); });
    INSP.nomen = true; inspTree(); inspFiche(); INSP.nomen = false; inspTree(); inspFiche();
    return { pieces: INSP.units.length, ensembles: vus }; }"""
ROBOTS_INSP = ('r2', 'r3', 'scara', 'r6', 'delta')


def inspecteurs(pg, verdict, errs, source=True, apres=None):
    """Ouvre l'inspecteur de chaque robot (page déjà prête ; site : les organes internes du robot sont lus à la première ouverture).
    Rend { robot : « pièces | ensembles » } ; apres(robot) : rappelé une fois son inspecteur ouvert et parcouru."""
    vus = {}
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
        vus[rid] = f"{r['pieces']} | {', '.join(r['ensembles'])}" if r else '—'
        if apres and r: apres(rid)
    pg.evaluate('() => inspClose()')
    return vus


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
    msgs, errs, lus = [], [], []                             # lus : fichiers demandés, sous leur nom du sommaire
    ok = True
    delai = 600000 if LOGICIEL else 120000

    def verdict(c, texte):
        nonlocal ok
        print(('  ' if c else '  ✗ ') + texte)
        ok = ok and bool(c)

    def nom_url(u):
        """Adresse d'un fichier du site, telle que le sommaire la donne."""
        return u[len(base):]

    def ouvrir(b):
        pg = b.new_page(viewport={'width': 1400, 'height': 900})      # un contexte neuf : pas de robot retenu d'une visite précédente
        pg.add_init_script(SONDE_DEPART)
        ecouter(pg, msgs, errs, True)
        return pg

    FICH = {}                                                # sommaire de la page : nom → { url, niveau, genre, octets, groupes }

    def glb_de(dem, modeles=False):
        """GLB du sommaire qui portent un des groupes demandés (modeles : un groupe du même modèle, « hd/detail » pour « hd/fixe »)."""
        cle = (lambda g: g.split('/')[0]) if modeles else (lambda g: g)
        D = {cle(g) for g in dem}
        return sorted(k for k, f in FICH.items() if f['genre'] == 'glb' and D & {cle(g) for g in f['groupes']})

    def cartes_de(glbs):
        """Cartes cuites (normales, occlusion) des modèles de ces GLB."""
        return sorted(k for k, f in FICH.items() if f['genre'] == 'image' and any(k.startswith(re.sub(r'(_interieur)?\.glb$', '_', g)) for g in glbs))

    def url(noms): return [FICH[k]['url'] for k in noms]
    def court(noms): return ', '.join(sorted(k.rsplit('/', 1)[-1].replace('.glb', '') for k in noms)) or 'aucun'
    def interieur(noms): return sorted(k for k in noms if FICH[k]['niveau'] == 'interieur')
    def demandes(depuis=0): return sorted(k for k, f in FICH.items() if f['url'] in lus[depuis:])
    def etat(rid): return pg.evaluate(DEMANDE_JS['robot'], rid)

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
        pg.on('request', lambda r: lus.append(nom_url(r.url)) if r.url.startswith(base) else None)
        passe, retenus, libre = set(plan['url'][k] for k in plan['robots']['r2']['glb'] + plan['robots']['r2']['cartes']), [], [False]

        def route(r):
            u = nom_url(r.request.url)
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
        # 3. La tâche de fond finit le fichier qu'elle lisait, puis lit les organes internes du robot affiché (le Delta) avant les autres robots
        FICH.update(pg.evaluate(DEMANDE_JS['fichiers']))
        E = etat('delta')
        org_d = [k for k in glb_de(E['dem']) if k not in E['lus']]
        lacher([fond1])
        suite = attendre_retenu(lambda u: u != fond1, 'tâche de fond, après son fichier en cours')
        suivant = next((u for u, _ in retenus if u != fond1), '—')
        verdict(suite and org_d and suivant in url(org_d), f"tâche de fond : après {court([fond1])}, les organes internes du robot affiché ({court(org_d)}) avant les autres robots "
                f"(fichier demandé : {court([suivant])})")
        lacher(url(org_d + cartes_de(org_d)))
        pg.wait_for_function('() => !byId.delta.incomplet', timeout=delai)
        E = etat('delta')
        verdict(E['bloc'] and not E['incomplet'], "Delta reconstruit en tâche de fond avec le train d'engrenages des blocs ABB")

        # 4. Écorché du 6 axes, choisi et ouvert pendant que la tâche de fond attend le fichier d'un autre robot (retenu)
        attendre_retenu(lambda u: True, 'tâche de fond, robot suivant')
        fond2 = retenus[0][0] if retenus else '—'
        n0 = len(lus)
        pg.evaluate(DEMANDE_JS['ecorche'], 'r6')
        pg.wait_for_function("() => !document.getElementById('charge').hidden && /organes/.test(document.getElementById('charge-t').textContent)", timeout=delai)
        E = etat('r6')
        att = [k for k in glb_de(E['dem']) if k not in E['lus']]
        for _ in range(100):
            if set(url(att)) <= set(lus[n0:]): break
            pg.wait_for_timeout(50)
        total = f"{sum(FICH[k]['octets'] for k in att) / 1e6:.1f} Mo".replace('.', ',')
        verdict(demandes(n0) == att and len(att) > 4, f"écorché du 6 axes avant ses fichiers : {len(demandes(n0))} fichiers demandés, les siens seulement ({court(att)})"
                + ('' if demandes(n0) == att else f" ; demandés : {court(demandes(n0))}"))
        verdict(E['voile'] and E['incomplet'] and E['total'].endswith('/ ' + total), f"  en attendant : robot voilé {E['voile']}, pastille « {E['pastille']} », {E['total']} (attendu : {total})")
        lacher(url(att + cartes_de(att)))
        pg.evaluate(DEMANDE_JS['complet'], 'r6')
        E = etat('r6')
        nom2 = next((k for k, f in FICH.items() if f['url'] == fond2), fond2)
        trop = [k for k in interieur(demandes()) if k not in att + cartes_de(att) + org_d + cartes_de(org_d)]
        verdict(not E['incomplet'] and not E['voile'] and E['onde'] and not E['pastille'] and nom2 not in E['lus'] and not trop,
                f"6 axes servi devant la tâche de fond (elle attend toujours {court([fond2])}) : complet {not E['incomplet']}, affiché {not E['voile']}, réducteurs en place {E['onde']}, "
                f"pastille retirée {not E['pastille']}" + (f" ; lus en trop au niveau « interieur » : {court(trop)}" if trop else ''))

        # 5. Tout passe : la tâche de fond lit et construit le reste du niveau « atelier », et rien d'autre du niveau « interieur » que les
        #    organes des robots affichés (le Delta, puis le 6 axes : son écorché, et les fichiers de détail de son inspecteur)
        lacher()
        pg.wait_for_function('() => window.atelierCalme === true', timeout=delai)
        pg.wait_for_timeout(500)
        N = pg.evaluate(DEMANDE_JS['niveaux'])
        atelier, niv_int = set(N.get('atelier', [])), set(N.get('interieur', []))
        F = pg.evaluate(DEMANDE_JS['fond'])
        verdict(atelier <= set(lus) and F['atelier'] and len(F['construits']) == 5,
                f"tâche de fond : les {len(atelier)} fichiers du niveau « atelier » sont lus, {len(F['construits'])} robots construits sur 5")
        faux = [c for c in F['controle'] if not c['ok']]
        verdict(not faux and len(F['controle']) == 5, 'table DON_VISIBLES (src/app/09_donnees.js) : ' + ('chaque robot montre exactement les modèles annoncés' if not faux else
                '; '.join(f"{c['id']} montre {c['vus']}, la table dit {c['dit']}" for c in faux) + ' ; table juste : ' + F['juste']))
        E = etat('r6')
        insp6 = glb_de(E['dem'], True)
        prevus = interieur(set(org_d + cartes_de(org_d) + insp6 + cartes_de(insp6)))
        verdict(interieur(demandes()) == prevus, f"tâche de fond : au niveau « interieur », seuls les organes des robots affichés sont lus ({len(prevus)} fichiers sur {len(niv_int)} : "
                f"{court(k for k in prevus if k.endswith('.glb'))})" + ('' if interieur(demandes()) == prevus else f" ; lus : {court(interieur(demandes()))}"))
        # le SCARA et le 3R ont des organes du niveau « interieur » (vis à billes, βiS, CSF mini, actionneurs creux) : jamais affichés, ils les attendent
        verdict(set(E['incomplets']) == {'scara', 'r3'}, f"robots en attente de leurs organes internes : {', '.join(E['incomplets']) or 'aucun'} (attendu : scara, r3)")

        # 6. Un autre robot, l'écorché resté ouvert : le SCARA lit les siens (puis, en tâche de fond, les fichiers de détail de son inspecteur)
        n0 = len(lus)
        pg.evaluate(DEMANDE_JS['ecorche'], 'scara')
        E = etat('scara')
        att = [k for k in glb_de(E['dem'], True) if k not in E['lus']]
        att += [k for k in cartes_de(att) if FICH[k]['url'] not in lus[:n0]]
        pg.evaluate(DEMANDE_JS['complet'], 'scara')
        pg.wait_for_function('() => window.atelierCalme === true', timeout=delai)
        pg.wait_for_timeout(500)
        E = etat('scara')
        verdict(demandes(n0) == sorted(att) and len(att) > 4, f"écorché du SCARA ensuite : {len(demandes(n0))} fichiers lus, les siens seulement ({court(k for k in att if k.endswith('.glb'))})"
                + ('' if demandes(n0) == sorted(att) else f" ; lus : {court(demandes(n0))}"))
        verdict(not E['incomplet'] and E['vis'] and not E['pastille'] and E['incomplets'] == ['r3'],
                f"SCARA reconstruit avec la vis à billes : complet {not E['incomplet']}, pastille retirée {not E['pastille']} ; robots encore en attente : {', '.join(E['incomplets']) or 'aucun'} (attendu : r3)")

        # 7. Inspecteurs : celui du 6 axes n'a plus rien à lire ; celui du 3R lit ses organes ; chacun demande exactement les fichiers de ses modèles
        n0 = len(lus)
        pg.evaluate("() => { document.getElementById('ecbtn').click(); inspOpen(byId.r6); }")
        pg.wait_for_function('() => INSP.on', timeout=delai)
        pg.wait_for_timeout(1500)
        I = pg.evaluate(DEMANDE_JS['inspecteur'])
        verdict(I['on'] and I['billes'] and not demandes(n0), f'inspecteur du 6 axes : {I["pieces"]} pièces, billes du roulement souple du réducteur harmonique, rien à lire de plus')
        pg.evaluate('() => inspClose()')
        # l'écorché vient d'être quitté : l'image suivante rend leur opacité aux matières (applyLook). Sans carte graphique elle peut tarder plus de 500 ms,
        # et la plaque du socle du 2R (pxSocle2R) n'est posée que si la matière sombre est opaque.
        pg.wait_for_function('() => T.M.dark.opacity === 1 && !T.M.dark.transparent', timeout=delai)
        pg.wait_for_timeout(500)
        E3 = etat('r3')
        att = [k for k in glb_de(E3['dem'], True) if k not in E3['lus']]
        att = sorted(att + cartes_de(att))

        def regle(rid):
            """L'inspecteur a demandé à sa construction les fichiers que la règle de la page prévoit (tous ceux des modèles du robot) : ni plus, ni moins."""
            I = pg.evaluate(DEMANDE_JS['inspecteur'])
            veut, prevu = glb_de(I['dem']), glb_de(I['robot'], True)
            verdict(veut == prevu, f"  fichiers de l'inspecteur {rid} : {len(veut)} demandés par sa construction, {len(prevu)} prévus par donInspecteur (src/app/09_donnees.js)"
                    + ('' if veut == prevu else f" ; en trop : {court(set(prevu) - set(veut))} ; oubliés : {court(set(veut) - set(prevu))}"))

        V1 = inspecteurs(pg, verdict, errs, True, regle)
        pg.wait_for_function('() => window.atelierCalme === true', timeout=delai)
        verdict(demandes(n0) == att and len(att) > 4, f"inspecteur du 3R : {len(att)} fichiers lus à son ouverture, les siens seulement ({court(k for k in att if k.endswith('.glb'))})"
                + ('' if demandes(n0) == att else f" ; lus : {court(demandes(n0))}"))
        reste = len(niv_int) - len(interieur(demandes()))
        # référence : tout le niveau « interieur » lu d'un coup, robots reconstruits ; les inspecteurs doivent montrer la même chose
        pg.evaluate(DEMANDE_JS['tout'])
        pg.wait_for_function('() => window.atelierCalme === true', timeout=delai)
        V2 = inspecteurs(pg, lambda c, t: None, errs, True)
        verdict(V1 == V2 and niv_int <= set(lus), 'inspecteurs : mêmes pièces et mêmes ensembles une fois tout le niveau « interieur » lu ('
                + (f'{reste} fichiers de plus, que nul robot ne demande)' if reste else f'ses {len(niv_int)} fichiers sont tous demandés par un robot)')
                + ('' if V1 == V2 else ' ; ' + ' ; '.join(f"{r} : {V1[r]} à la demande, {V2[r]} tout lu" for r in V1 if V1[r] != V2.get(r))))
        pg.close()

        # 8. Page neuve : inspecteur du 6 axes, puis les autres robots par les onglets de l'inspecteur (inspChanger) : chacun lit ses organes avant de s'afficher
        pg = ouvrir(b)
        pg.goto(base + 'index.html#r6', timeout=delai)
        pg.wait_for_function('() => window.atelierPret === true', timeout=delai)
        pg.evaluate('() => inspOpen(byId.r6)')
        pg.wait_for_function('() => INSP.on', timeout=delai)
        O = {}
        for rid in ROBOTS_INSP:
            pg.evaluate("""(id) => document.querySelector('#inspRobots button[data-r="' + id + '"]').click()""", rid)
            pg.wait_for_function('(id) => INSP.R && INSP.R.id === id && window.atelierCalme === true', arg=rid, timeout=delai)
            O[rid] = pg.evaluate('() => INSP.units.length')
        faux = [f"{r} : {O[r]} au lieu de {V1[r].split(' | ')[0]}" for r in ROBOTS_INSP if str(O[r]) != V1[r].split(' | ')[0]]
        verdict(not faux, "onglets de l'inspecteur : chaque robot affiché avec toutes ses pièces (" + (' ; '.join(faux) if faux else ', '.join(f'{r} {O[r]}' for r in ROBOTS_INSP)) + ')')
        pg.close()

        # 9. Connexion fragile : la première demande de chaque fichier de données est refusée ; la page doit la refaire (donLire). Sa console n'est pas
        # écoutée : le navigateur y inscrit chaque refus.
        pg, vues = b.new_page(viewport={'width': 1400, 'height': 900}), set()

        def refuser(r):
            u = nom_url(r.request.url)
            if u in vues: r.continue_()
            else:
                vues.add(u); r.abort('connectionrefused')

        pg.route(re.compile(re.escape(base) + '(modeles|decor)/'), refuser)
        try:
            pg.goto(base + 'index.html#r6', timeout=delai)
            pg.wait_for_function('() => window.atelierPret === true', timeout=delai // 2)
            pg.evaluate('() => inspOpen(byId.r6)')
            pg.wait_for_function('() => INSP.on', timeout=delai // 2)
            n = pg.evaluate('() => INSP.units.length')
        except Exception:
            n = 0
        verdict(len(vues) > 8 and str(n) == V1['r6'].split(' | ')[0],
                f"connexion fragile : {len(vues)} fichiers refusés à la première demande, inspecteur du 6 axes : {n} pièces")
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
