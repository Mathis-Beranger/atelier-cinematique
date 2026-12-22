"""Intégrer dans l'atelier un composant réel construit d'après sa fiche (outils/modeles/specs/, faire_composant.py).

Livraison attendue (agent ou personne qui écrit les fiches) : glb/interieurs/composants/<nom>_entier.glb (finesse 1, fichier autonome) et
glb/interieurs/composants_site/<nom>_entier.glb (finesse 2, site), chacun avec <nom>.json (rôles des groupes et des pièces, rapports).
Ce script :
  1. copie les deux finesses (GLB et rôles) dans glb/interieurs/proceduraux/ et proceduraux_site/ (là où la chaîne les prend) ;
  2. inscrit l'organe dans le registre versionné outils/modeles/organes_atelier.json : fichier, famille, groupes mobiles, carters, pièces
     réservées à l'inspecteur, absentes, pivots, occlusion, niveau de chargement du site, et les champs de l'atelier (table ORG) tirés de la
     fiche (rapport, genres d'animation, rayons des anneaux souples, fiches, sous-ensembles, éclaté) et du GLB (encombrement le long de l'axe) ;
  3. réécrit src/app/09_organes.js (table ORG, lue par 09_scene.js, meca.js, insp.js, fiches.js) ;
  4. avec --chaine : realiser_glb.py <cle> (et <cle>_site), puis faire_atelier_glb.py pour les deux qualités, puis auditer_modeles.py
     (le relevé docs/AUDIT_MODELES_3D.md doit citer chaque GLB, test_verif_audit le contrôle ; seuls les nouveaux fichiers sont analysés).
Organe du site seul (--site-seul <nœud>:<échelle>) : chaque organe propre coûte ≈ 2 Mo au fichier autonome (géométrie et atlas cuits), dont
le GLB est plafonné. Le registre le marque « qualites »: ["site"] avec un « repli » : le fichier autonome ne l'embarque pas et pose à sa place
le nœud d'un organe qu'il a déjà, à l'échelle uniforme (alias de taille) ; le site reçoit le modèle réel. --site-seul aucun : sans repli, le
fichier autonome garde l'organe type de l'axe (table ORG : site = 1 ; 09_scene.js retire l'organe hors du site).
Sans argument de fiche (--js) : réécrit seulement src/app/09_organes.js depuis le registre.

--finesse-site 1 : le site prend aussi la finesse 1 (petit organe, que la finesse 2 alourdirait sans rien montrer de plus) ; le registre le
garde (« finesse_site »: 1) et la copie de la finesse 2 est retirée de la chaîne (glb/interieurs/proceduraux_site/, glb_realiste/…).
« atlas_site »: <px> (posé à la main dans le registre, gardé) : plafond de l'atlas cuit du site (cuisson.py) pour un petit organe.
« sans_atlas »: [<début de nom>, …] (posé à la main, gardé) : pièces qui ne prennent pas de place dans l'atlas cuit (textes, soudures, broches, billes,
ressorts) ; elles gardent l'occlusion par sommet, et l'atlas va aux grandes surfaces.
« normales_faces »: true (posé à la main, gardé) : normales pondérées par l'aire des faces (realiser_glb.py), pour un carter à congés.
« rayon_aretes »: <mm> (posé à la main dans le registre, gardé) : rayon des arêtes arrondies cuites (cuisson.py) d'un organe à carter
moulé et peint, à la place de celui de la famille (0,3 mm, arêtes usinées) ; 0 : pas de carte de normales (petit organe dont les
chanfreins sont modélisés : un biseau cuit de 0,3 mm y déborde sur les bords des trous et des bagues).
Les champs posés à la main dans le registre (js : appui, roll, L, eu, note ; retires_plus : pièces laissées à l'inspecteur) sont gardés d'une
intégration à l'autre.

Usage :
  outils/.venv/Scripts/python.exe outils/modeles/integrer_composant.py outils/modeles/specs/<fiche>.json [--cle hd20] [--famille hd]
      [--niveau interieur] [--appui <z de la face de montage, mm>] [--site-seul <nœud du repli>:<échelle>] [--finesse-site 1] [--chaine]
  outils/.venv/Scripts/python.exe outils/modeles/integrer_composant.py --js
"""
import json, os, shutil, subprocess, sys
import numpy as np

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(os.path.dirname(ICI))
sys.path.insert(0, ICI)
REGISTRE = os.path.join(ICI, 'organes_atelier.json')
ORG_JS = os.path.join(RACINE, 'src', 'app', '09_organes.js')
COMPOSANTS = {'autonome': os.path.join(RACINE, 'glb', 'interieurs', 'composants'), 'site': os.path.join(RACINE, 'glb', 'interieurs', 'composants_site')}
PROCEDURAUX = {'autonome': os.path.join(RACINE, 'glb', 'interieurs', 'proceduraux'), 'site': os.path.join(RACINE, 'glb', 'interieurs', 'proceduraux_site')}
FAMILLES = ('servo', 'hd', 'rv', 'vis', 'fha', 'piles', 'plaque', 'frein', 'bloc')
MANUELS = ('appui', 'roll', 'L', 'eu', 'note', 'poulies')
QUALITES = ('autonome', 'site')
# Course de sortie hors du robot dans la vue éclatée, en longueurs de l'organe (insp.js : servo 150 × 0,72, hd 44 × 1,15, rv 97 × 0,55)
SORTIE = {'servo': 0.72, 'hd': 1.15, 'rv': 0.55}
ENTETE = """// Organes de l'écorché et de l'inspecteur : un nœud du GLB par modèle (une taille réelle, échelle 1), rangé dans une famille. La famille choisit
// l'animation (ecoOrgane, mecaSetup), les fiches des pièces, la vue éclatée et les sous-ensembles ; le modèle donne ses cotes et ce qui lui est propre.
// Écrit par outils/modeles/integrer_composant.py d'après outils/modeles/organes_atelier.json : ne pas modifier ici (relancer le script).
//   f : famille ; ref : référence du fabricant ; z : [début, fin] le long de l'axe du modèle (mm) ; r : rayon hors tout ; appui : z de la face de montage
//   (axe()) ; eu : unité de la vue éclatée (mm) ; L : course de sortie hors du robot (mm) ; meca : rapport et paramètres de l'animation (MECA de la famille
//   complété) ; kind : genre d'animation par pièce (MECA_KIND) ; fi : fiche de chaque pièce ; ex : éclaté par pièce ; fiches : FICHES propres ;
//   subs : sous-ensembles (INSP_SUBS) ; l1 : fiches de carter (INSP_L1) ; cx : points de branchement du faisceau (moteurs). repli : nœud et cotes que prend le fichier autonome (organe du site seul) ; site : organe du site seul sans repli. Alias (taille d'attente d'un composant pas encore livré) : n, nœud du GLB
//   partagé ; s, échelle uniforme.
"""


def lire_registre():
    with open(REGISTRE, encoding='utf-8') as f:
        return json.load(f)


def ecrire_registre(R):
    with open(REGISTRE, 'w', encoding='utf-8', newline='\n') as f:
        f.write(json.dumps(R, ensure_ascii=False, indent=1) + '\n')


def repli_js(R, e):
    """Champs de l'atelier du repli d'un organe du site seul : nœud partagé n à l'échelle uniforme s, cotes du nœud mises à l'échelle.
    Le repli vise un organe du fichier autonome, ou un alias de taille à l'échelle 1 qui porte les cotes d'un nœud (hd20 : le nœud hd)."""
    n, s = e['repli']['n'], float(e['repli']['s'])
    N = R['organes'].get(n) or R['alias'][n]
    if 's' in N.get('js', {}) or 'cadre' in N.get('js', {}):
        raise SystemExit(f'repli de « {e["fichier"]} » : {n} est un alias mis à l\'échelle')
    if 'n' in N:
        n = N['n']
    if 'autonome' not in R['organes'][n].get('qualites', QUALITES):
        raise SystemExit(f'repli de « {e["fichier"]} » : le nœud {n} n\'est pas dans le fichier autonome')
    if N['famille'] != e['famille']:
        raise SystemExit(f'repli de « {e["fichier"]} » : {n} n\'est pas de la famille {e["famille"]}')
    j = N.get('js', {})
    d = {'n': n, 's': s}
    if 'z' in j:
        d['z'] = [round(s * x, 2) for x in j['z']]
    for a in ('r', 'appui', 'L', 'eu'):
        if a in j:
            d[a] = round(s * j[a], 2)
    if 'cx' in j:
        d['cx'] = [[round(s * x, 1) for x in p] for p in j['cx']]
    return d


def texte_js(R):
    """Contenu de src/app/09_organes.js : une ligne par organe."""
    L = [ENTETE.rstrip('\n'), 'const ORG = {']
    for k, e in list(R['organes'].items()) + list(R.get('alias', {}).items()):
        d = dict({'f': e['famille']}, **({'n': e['n']} if 'n' in e else {}), **e.get('js', {}))
        if e.get('repli'):                                                # site seul : le fichier autonome prend le repli (09_scene.js)
            d['repli'] = repli_js(R, e)
        elif 'autonome' not in e.get('qualites', QUALITES):              # site seul sans repli : retiré hors du site (09_scene.js)
            d['site'] = 1
        L.append(f'  {k}: ' + json.dumps(d, ensure_ascii=False, separators=(', ', ': ')) + ',')
    L.append('};')
    return '\n'.join(L) + '\n'


def ecrire_js(R):
    t = texte_js(R)
    with open(ORG_JS, 'w', encoding='utf-8', newline='\n') as f:
        f.write(t)
    return ORG_JS


def charger_fiche(chemin):
    sys.path.insert(0, os.path.join(ICI, 'blender'))
    import spec_composant as sc                              # lecture seule : le constructeur des fiches (évaluateur des cotes)
    return sc.charger(chemin)


def encombrement(glb, absentes=()):
    """[z min, z max] et rayon hors tout du modèle (mm, axe z de l'organe), pièces absentes exclues."""
    from glbio import charger, accesseur
    from faire_atelier_glb import mat_noeud, Y2Z
    j, b = charger(glb)
    P = []

    def walk(i, W):
        n = j['nodes'][i]
        W = W @ mat_noeud(n)
        if 'mesh' in n and n.get('name') not in absentes:
            for p in j['meshes'][n['mesh']]['primitives']:
                v = accesseur(j, b, p['attributes']['POSITION']).astype(float)
                P.append(1000 * (Y2Z @ ((W[:3, :3] @ v.T).T + W[:3, 3]).T).T)
        for c in n.get('children', []):
            walk(c, W)

    for r in j['scenes'][0]['nodes']:
        walk(r, np.eye(4))
    P = np.concatenate(P)
    return [round(float(P[:, 2].min()), 2), round(float(P[:, 2].max()), 2)], round(float(np.hypot(P[:, 0], P[:, 1]).max()), 2)


def branchements(glb):
    """Points où le faisceau du robot se branche sur un moteur (mm, repère de l'organe) : face extérieure des embases ou des presse-étoupes
    (connecteur*), puis bout de la fiche engagée ou du manchon du câble (fiche_*, cable_manchon* : l'inspecteur seul les montre) ; le câble part vers
    +y (côté des connecteurs des βiS). Le bout de câble coupé (cable_gaine, cable_ame*, cable_cuivre) ne se voit que dans le moteur ouvert : le câblage
    du robot part de la fiche ou du manchon."""
    from glbio import charger, accesseur
    from faire_atelier_glb import mat_noeud, Y2Z
    j, b = charger(glb)
    B = {}

    def walk(i, W):
        n = j['nodes'][i]
        W = W @ mat_noeud(n)
        nom = n.get('name', '')
        if 'mesh' in n and nom.split('_')[0] in ('cable', 'connecteur', 'fiche'):
            P = np.concatenate([1000 * (Y2Z @ ((W[:3, :3] @ accesseur(j, b, p['attributes']['POSITION']).astype(float).T).T + W[:3, 3]).T).T
                                for p in j['meshes'][n['mesh']]['primitives']])
            B[nom] = (P.min(0), P.max(0))
        for c in n.get('children', []):
            walk(c, W)

    for r in j['scenes'][0]['nodes']:
        walk(r, np.eye(4))
    pt = lambda lo, hi: [round(float((lo[0] + hi[0]) / 2), 1), round(float(hi[1]), 1), round(float((lo[2] + hi[2]) / 2), 1)]
    L = []
    for k, (lo, hi) in sorted(B.items()):
        if not k.startswith('connecteur'):
            continue
        p = pt(lo, hi)                                    # embase ou presse-étoupe ; bout de la fiche engagée ou du manchon (inspecteur)
        f = [h[1] for kf, (l2, h) in B.items() if kf.startswith(('fiche_', 'cable_manchon')) and l2[2] < hi[2] and h[2] > lo[2]]
        L.append(p + ([round(float(max(f)), 1)] if f else []))
    return L


def entree(fiche, cle, famille, niveau, glb, ancien):
    I, P = fiche.integration, fiche.pieces
    mobiles = I.get('mobiles') or ({'tourne': I['tourne']} if I.get('tourne') else {})
    e = {'fichier': os.path.basename(glb), 'famille': famille,
         'fiche': os.path.relpath(os.path.abspath(fiche.chemin), RACINE).replace(os.sep, '/') if getattr(fiche, 'chemin', None) else None,
         'mobiles': {g: list(v) for g, v in mobiles.items()},
         'carters': [p['nom'] for p in P if p['carter']], 'retires': ['^' + p['nom'] for p in P if p['detail']], 'apart': {},
         'ao': {'autonome': [float(I.get('ao', 9)), float(I.get('lmin', 12))], 'site': [float(I.get('ao', 9)), max(2.0, float(I.get('lmin', 12)) / 2)]},
         'niveau': niveau}
    if I.get('absentes'):
        e['absentes'] = list(I['absentes'])
    for a in ('qualites', 'repli', 'finesse_site', 'atlas_site', 'rayon_aretes', 'sans_atlas', 'normales_faces'):      # réglages posés à la main : gardés d'une intégration à l'autre
        if a in ancien:
            e[a] = ancien[a]
    if ancien.get('retires_plus'):                                        # posé à la main : pièces que l'atelier laisse à l'inspecteur
        e['retires_plus'] = list(ancien['retires_plus']); e['retires'] += e['retires_plus']
    if I.get('pivots'):
        e['pivots'] = {g: [round(float(x), 3) for x in v] for g, v in I['pivots'].items()}
    z, r = encombrement(glb, e.get('absentes', ()))
    js = {'ref': fiche.identite.get('reference'), 'z': z, 'r': r}
    if I.get('u') is not None:
        js['eu'] = float(I['u'])
    js['L'] = float(I['longueur_eclate']) if 'longueur_eclate' in I else round(SORTIE.get(famille, 0.8) * (z[1] - z[0]), 1)
    rap = fiche.rapports.get(cle) or fiche.rapports.get(fiche.cle) or (next(iter(fiche.rapports.values())) if fiche.rapports else None)
    meca = {}
    if rap:
        meca['N'] = float(rap['rapport'])
    for k, v in (I.get('meca') or {}).items():
        meca[k] = [float(x) for x in v] if isinstance(v, list) else float(v)
    rn = fiche.rn_pieces()
    if rn:
        meca['rn'] = {k: round(float(v), 4) for k, v in rn.items()}
    if meca:
        js['meca'] = meca
    kind = {p['nom']: p['animation'] for p in P if p['animation'] != 'fixe'}
    if kind:
        js['kind'] = kind
    js['fi'] = {p['nom']: p['fiche'] for p in P if p['fiche']}
    js['ex'] = {p['nom']: p['eclate'] for p in P if p['eclate'] is not None}
    if fiche.fiches:
        js['fiches'] = fiche.fiches
    if fiche.sous_ensembles:
        js['subs'] = [{a: s[a] for a in ('id', 't', 'cat', 'phys', 'r', 'c') if a in s} | {'re': '^(' + '|'.join(s['pieces']) + ')$'} for s in fiche.sous_ensembles]
    l1 = sorted({p['fiche'] for p in P if p['carter'] and p['fiche']})
    if l1:
        js['l1'] = l1
    if I.get('appui') is not None:
        js['appui'] = float(I['appui'])                                   # face de montage donnée par la fiche
    if famille == 'servo':
        js['cx'] = branchements(glb)                                      # où le faisceau du robot se branche (faisceau6R)
    if 'n' not in ancien:                                                 # un alias (taille d'attente) ne transmet rien
        for k in MANUELS:                                                 # posés à la main : gardés
            if k in ancien.get('js', {}) and not (k == 'appui' and 'appui' in js):
                js[k] = ancien['js'][k]
    e['js'] = js
    return e


def copier(nom, finesse_site=2):
    """Copie les deux finesses du composant dans les dossiers de la chaîne ; rend le GLB de la finesse 1. finesse_site = 1 : le site
    retombe sur la finesse 1 (source_organe de faire_atelier_glb.py) : la copie de la finesse 2 est retirée."""
    faits = {}
    if finesse_site == 1:
        for d in (PROCEDURAUX['site'], PROCEDURAUX['site'].replace(os.path.join(RACINE, 'glb'), os.path.join(RACINE, 'glb_realiste'))):
            for f in (nom + '_entier.glb', nom + '.json'):
                if os.path.exists(os.path.join(d, f)):
                    os.remove(os.path.join(d, f)); print(f'  site : finesse 1, {os.path.relpath(os.path.join(d, f), RACINE)} retiré')
    for q in ('autonome',) if finesse_site == 1 else ('autonome', 'site'):
        src = os.path.join(COMPOSANTS[q], nom + '_entier.glb')
        if not os.path.exists(src):
            if q == 'autonome':
                raise SystemExit(f'composant absent : {src} (faire_composant.py)')
            print(f'  (pas de finesse 2 : {src})'); continue
        os.makedirs(PROCEDURAUX[q], exist_ok=True)
        for f in (nom + '_entier.glb', nom + '.json'):
            if os.path.exists(os.path.join(COMPOSANTS[q], f)):
                shutil.copy2(os.path.join(COMPOSANTS[q], f), os.path.join(PROCEDURAUX[q], f))
        faits[q] = os.path.join(PROCEDURAUX[q], nom + '_entier.glb')
        print(f'  {q:8s} → {os.path.relpath(faits[q], RACINE)}')
    return faits['autonome']


def chaine(cle):
    venv = os.path.join(RACINE, 'outils', '.venv', 'Scripts', 'python.exe')
    if not os.path.exists(venv):
        venv = os.path.join(RACINE, 'outils', '.venv', 'bin', 'python')
    cles = [cle] + ([cle + '_site'] if os.path.exists(os.path.join(PROCEDURAUX['site'], lire_registre()['organes'][cle]['fichier'])) else [])
    for cmd in ([sys.executable, os.path.join(ICI, 'realiser_glb.py')] + cles, [venv, os.path.join(ICI, 'faire_atelier_glb.py')],
                [venv, os.path.join(ICI, 'faire_atelier_glb.py'), '--qualite', 'site'], [venv, os.path.join(ICI, 'auditer_modeles.py')]):
        print('$', ' '.join(os.path.relpath(c, RACINE) if os.path.isabs(c) else c for c in cmd))
        subprocess.run(cmd, check=True, cwd=RACINE)


def principal(a):
    R = lire_registre()
    if '--js' in a and len([x for x in a if not x.startswith('--')]) == 0:
        print(ecrire_js(R)); return
    opt = lambda n, d=None: a[a.index(n) + 1] if n in a else d
    chemin = next(x for x in a if x.endswith('.json'))
    fiche = charger_fiche(chemin)
    cle = opt('--cle', fiche.cle)
    famille = opt('--famille', R['organes'].get(cle, {}).get('famille') or (fiche.cle if fiche.cle in FAMILLES else None))
    if famille not in FAMILLES:
        raise SystemExit(f'famille inconnue pour « {cle} » : --famille {"|".join(FAMILLES)}')
    ancien = R['organes'].get(cle) or R.get('alias', {}).get(cle, {})          # un alias (taille d'attente) cède la place au composant
    fs = int(opt('--finesse-site', ancien.get('finesse_site', 2)))
    glb = copier(fiche.nom, fs) if '--sans-copie' not in a else os.path.join(PROCEDURAUX['autonome'], fiche.nom + '_entier.glb')
    e = entree(fiche, cle, famille, opt('--niveau', ancien.get('niveau', 'interieur')), glb, ancien)
    if fs == 1:
        e['finesse_site'] = 1
    if '--appui' in a:
        e['js']['appui'] = float(opt('--appui'))
    if '--site-seul' in a:                                                # le fichier autonome se replie sur un alias de taille
        v = opt('--site-seul')
        if v == 'aucun':                                                  # sans repli : le fichier autonome garde l'organe type de l'axe
            e['qualites'] = ['site']; e.pop('repli', None)
        else:
            n, s = v.split(':')
            e['qualites'], e['repli'] = ['site'], {'n': n, 's': float(s)}
    R['organes'][cle] = e
    R.get('alias', {}).pop(cle, None)
    ecrire_registre(R)
    print(f'registre : {cle} ({famille}) z {e["js"]["z"]}, r {e["js"]["r"]}, {len(e["js"].get("fi", {}))} pièces avec fiche')
    print(ecrire_js(R))
    if '--chaine' in a:
        chaine(cle)


if __name__ == '__main__':
    principal(sys.argv[1:])
