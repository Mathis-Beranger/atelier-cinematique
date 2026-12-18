"""Contrôle de l'inspecteur : chaque pièce d'organe a sa fiche et son sous-ensemble (INSP_SUBS) ; après « Faire tourner » (ou « Animer le robot »), chaque pièce mobile a-t-elle changé entre deux instants ?
py -3.12 outils/captures/tournent.py [atelier_autonome.html] ; code de sortie 0 si tout tourne, 1 sinon. Lancer verifier.py avant
(il reconstruit le HTML)."""
import os, sys
from playwright.sync_api import sync_playwright
from ouvrir import attendre

# (robot, organe ou None pour le robot entier, noms de pièces ou de fiches attendus en mouvement)
CAS = [
    ('r6', 'servo', ['arbre', 'aimant', 'frein_disque', 'codeur_disque']),
    ('r6', 'hd', ['came_elliptique', 'roulement_souple_billes', 'oldham', 'flexspline_dents', 'bride_sortie']),
    ('delta', 'bloc', ['arbre_moteur', 'moteur_aimants', 'frein_disque', 'roue_z2', 'arbre_intermediaire', 'roue_z4',
                       'arbre_sortie']),
    ('scara', 'vis', ['poulie_vis', 'poulie_moteur', 'ecrou_vis', 'poulie_cannelure', 'ecrou_cannelure']),
    ('r6', None, ['poulie_crantee']),
]
# Pose de chaque maille visée : matrice monde ; pour le flexspline, qui se déforme sans se déplacer, ses sommets en plus
POSE = """([org, noms]) => {
  const L = [];
  INSP.body.root.updateMatrixWorld(true);
  INSP.units.forEach(u => {
    const nom = org ? u.base : u.key;
    if (org ? !(u.org && u.org === INSP.foc.org) : !!u.org) return;
    if (!noms.includes(nom)) return;
    u.meshes.forEach((m, i) => L.push([nom, u.id + '/' + i, m.matrixWorld.elements.concat(nom === 'flexspline_dents' ? Array.from(m.geometry.attributes.position.array) : [])]));
  });
  return L;
}"""

# Fiche et sous-ensemble de chaque pièce de l'organe ouvert : [nombre de pièces, sans fiche, hors INSP_SUBS, sous-ensembles et leur labo]
FICHE = """() => { const F = INSP.foc, noms = L => [...new Set(L.map(u => u.base))];
  return [F.units.length, noms(F.units.filter(u => u.key === 'piece' || !FICHES[u.key])), noms((F.subs.find(s => s.id === 'autres') || { units: [] }).units),
    F.subs.map(s => s.id + (s.phys ? ':' + (s.phys === true ? 'labo' : s.phys) : '') + '=' + s.units.length).join(' ')]; }"""

html = sys.argv[1] if len(sys.argv) > 1 else 'atelier_autonome.html'
base = 'file:///' + os.path.abspath(html).replace(os.sep, '/')
echec = False
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    for robot, org, noms in CAS:
        pg = b.new_page(viewport={'width': 1200, 'height': 800})
        erreurs = []
        pg.on('pageerror', lambda e: erreurs.append(str(e)))
        pg.goto(base + '?inspecter=' + robot)
        pg.wait_for_function('typeof INSP !== "undefined" && INSP.units && INSP.units.length > 0', timeout=60000)
        attendre(pg)                                        # les autres robots sont construits en tâche de fond : on mesure au calme
        pg.evaluate('() => tourShow(-1)')
        if org:
            pg.evaluate('k => inspFocus(INSP.units.find(u => u.org && u.org.key === k).org)', org)
        pg.wait_for_timeout(1500)
        if org:
            n, sans, hors, subs = pg.evaluate(FICHE)
            ok = not sans and not hors
            echec |= not ok
            print(f'{robot:6} {org:6} {n} pièces, sans fiche {sans}, hors sous-ensemble {hors}  {"OK" if ok else "ÉCHEC"}')
            print('              ', subs)
        pg.evaluate('() => inspAnimSet(true)')
        pg.wait_for_timeout(700)
        avant = pg.evaluate(POSE, [org, noms])
        pg.wait_for_timeout(900)
        apres = {cle: v for _, cle, v in pg.evaluate(POSE, [org, noms])}
        bouge = {}
        for nom, cle, v in avant:
            bouge.setdefault(nom, []).append(max(abs(x - y) for x, y in zip(v, apres[cle])) > 1e-4)
        for nom in noms:
            m = bouge.get(nom, [])
            ok = bool(m) and all(m)
            echec |= not ok
            print(f'{robot:6} {org or "robot":6} {nom:32} {sum(m)}/{len(m)} en mouvement  {"OK" if ok else "ÉCHEC"}')
        if erreurs:
            echec = True
            print('erreurs :', erreurs[:5])
        pg.close()
    b.close()
print('RÉSULTAT :', 'ÉCHEC' if echec else 'OK')
sys.exit(1 if echec else 0)
