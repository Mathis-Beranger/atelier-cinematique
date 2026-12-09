"""Extraits d'intégration générés d'après une fiche de composant : lignes prêtes à coller dans la chaîne de l'atelier
(realiser_glb.py, faire_atelier_glb.py) et dans son code (09_scene.js, meca.js, insp.js, fiches.js), plus la liste des étapes.
Rien n'est appliqué : c'est une personne (ou un agent) qui colle, relit et lance la chaîne.

Les emplacements sont cherchés au moment de la génération (fichier:ligne), le code de l'atelier bougeant d'un jour à l'autre.
"""
import os
import re

import spec_composant as sc

# (fichier, motif, ce qu'il faut y faire)
REPERES = [
    ('outils/modeles/realiser_glb.py', r'organes_atelier\.json', 'organes de l’écorché (géométrie seule) : lus dans organes_atelier.json, où integrer_composant.py '
                                                        'inscrit les composants réels'),
    ('outils/modeles/faire_atelier_glb.py', r'^ORGANES = \{', 'ajouter l’entrée de l’organe (groupes mobiles, carters, pièces réservées à l’inspecteur)'),
    ('outils/modeles/faire_atelier_glb.py', r'^REG = registre\(\)', 'portée d’occlusion et Lmin (raffinement) de l’organe, par profil de QUALITE '
                                                           '(lus dans organes_atelier.json)'),
    ('outils/modeles/faire_atelier_glb.py', r'^ABSENTES = \{', 'pièces de l’organe que la scène prend ailleurs (absentes du GLB de l’atelier)'),
    ('outils/modeles/faire_atelier_glb.py', r'^PIVOTS = \{', 'axes des groupes mobiles décalés de l’axe de l’organe'),
    ('src/app/09_scene.js', r'^const ORG_GRAIN', 'état de surface : finition par matière (ORG_GRAIN) et organes qui la reçoivent (ORG_NOEUDS)'),
    ('src/app/09_scene.js', r'^const ORG_CADRE', 'cadre : ramener le modèle dans l’enveloppe des appels de organ() (si besoin)'),
    ('src/app/09_scene.js', r"organ\(K, M, 'hd'", 'exemple d’appel de organ() : poser l’organe dans un robot (position, axe, échelle, axe moteur i)'),
    ('src/app/09_scene.js', r'function ecoOrgane', 'écorché vivant pièce par pièce : à étendre si l’organe doit s’animer dans la scène'),
    ('src/inspecteur/meca.js', r'^const MECA_KIND', 'genres d’animation des pièces'),
    ('src/inspecteur/meca.js', r'^const MECA = \{', 'paramètres de l’organe (rapport, onde d, cône, rn des anneaux souples…)'),
    ('src/inspecteur/meca.js', r'P\.rn\[u\.base\]', 'mecaSetup lit rn dans les paramètres de l’organe (P) : anneaux souples'),
    ('src/inspecteur/meca.js', r'^const mecaP', 'mecaP(clé) : MECA de la famille complété par ORG[clé].meca (onde d, rn, rapport)'),
    ('src/inspecteur/meca.js', r"O\.key === 'hd' \|\| O\.key === 'rv'", 'mecaSetup ne prend que hd et rv : ajouter la clé pour animer l’organe'),
    ('src/inspecteur/meca.js', r"inn = O\.key === 'hd'", 'mecaApply : vitesse d’entrée par clé (rapport de l’organe)'),
    ('src/inspecteur/meca.js', r'^function mecaInfo', 'texte du rapport affiché dans la fiche de l’organe'),
    ('src/inspecteur/insp.js', r'^const INSP_PIECE', 'pièce -> fiche'),
    ('src/inspecteur/insp.js', r'^const INSP_ORG ', 'nom de l’organe'),
    ('src/inspecteur/insp.js', r'^const INSP_L1', 'carters (couche 1 de la pelure)'),
    ('src/inspecteur/insp.js', r'^const INSP_EXP', 'vue éclatée, 3e temps'),
    ('src/inspecteur/insp.js', r'L = \{ servo: ', 'vue éclatée, 2e temps : distance de sortie de l’organe hors du robot, par clé'),
    ('src/inspecteur/insp.js', r'^const INSP_ORG_DE', 'nom de l’organe avec son article'),
    ('src/inspecteur/fiches.js', r'^const FICHES', 'fiches des pièces'),
    ('src/inspecteur/fiches.js', r'^const INSP_SUBS', 'sous-ensembles (« Ouvrir cet ensemble »)'),
]


def reperes(racine):
    out = []
    for f, motif, quoi in REPERES:
        chemin = os.path.join(racine, f)
        ligne = None
        if os.path.exists(chemin):
            with open(chemin, encoding='utf-8') as h:
                for i, l in enumerate(h, 1):
                    if re.search(motif, l):
                        ligne = i
                        break
        out.append((f, ligne, quoi))
    return out


def _lisible(chemin):
    racine = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
    a = os.path.abspath(chemin)
    try:
        r = os.path.relpath(a, racine)
    except ValueError:
        return a.replace(os.sep, '/')
    return (a if r.startswith('..') else r).replace(os.sep, '/')


def js(s):
    return "'" + str(s).replace('\\', '\\\\').replace("'", "\\'").replace('\n', ' ') + "'"


def nb(v):
    return ('%.4f' % v).rstrip('0').rstrip('.') if isinstance(v, float) else str(v)


def tup(L):
    """Tuple Python écrit comme dans faire_atelier_glb.py : ('a',), ('a', 'b')."""
    L = list(L)
    return '(' + ', '.join(repr(x) if isinstance(x, str) else nb(x) for x in L) + (',' if len(L) == 1 else '') + ')'


def _lire(racine, f):
    if not racine:
        return None
    try:
        with open(os.path.join(racine, f), encoding='utf-8') as h:
            return h.read()
    except OSError:
        return None


def etat_de_surface(fiche, racine):
    """ORG_GRAIN et ORG_NOEUDS lus dans 09_scene.js : {'ligne', 'noeuds', 'grain' {matière: finition}, 'types' (GRAIN), 'sans' [matières
    de la fiche sans finition], 'inconnues' [finitions d'ORG_GRAIN absentes de GRAIN]} ; None si le fichier ou la table manquent."""
    js_ = _lire(racine, 'src/app/09_scene.js')
    if js_ is None:
        return None
    m = re.search(r'const ORG_GRAIN = \{([^}]*)\}, ORG_NOEUDS = new Set\(\[([^\]]*)\]\)', js_)
    if not m:
        return None
    grain = dict(re.findall(r"(\w+): '(\w+)'", m.group(1)))
    noeuds = re.findall(r"'(\w+)'", m.group(2))
    g = re.search(r'const GRAIN = \{\n(.*?)\n\};', js_, re.S)
    types = re.findall(r'^\s*(\w+): \{', g.group(1), re.M) if g else []
    mats = sorted({p['matiere'] for p in fiche.pieces})
    return {'ligne': js_[:m.start()].count('\n') + 1, 'noeuds': noeuds, 'grain': grain, 'types': types,
            'sans': [x for x in mats if x not in grain], 'avec': [(x, grain[x]) for x in mats if x in grain],
            'inconnues': sorted({t for t in grain.values() if types and t not in types})}


def org_cadre(fiche, boite):
    """ORG_CADRE[cle] : r et z multiplient le modèle, dz le décale, pour qu'il occupe l'enveloppe (r, z0 à z1) de l'atelier."""
    e = fiche.integration.get('enveloppe')
    if not e or not boite:
        return None
    r_env = sc.evaluer(e['r'], fiche.cotes)
    z0, z1 = (sc.evaluer(z, fiche.cotes) for z in e['z'])
    rm, zm0, zm1 = boite['rayon_max'], boite['z_min'], boite['z_max']
    kz = (z1 - z0) / (zm1 - zm0)
    return {'r': f'{nb(r_env)} / {nb(round(rm, 3))}', 'z': f'{nb(z1 - z0)} / {nb(round(zm1 - zm0, 3))}',
            'dz': f'{nb(z0)} - {nb(round(zm0, 3))} * {nb(z1 - z0)} / {nb(round(zm1 - zm0, 3))}', 'valeurs': (r_env / rm, kz, z0 - zm0 * kz)}


def extraits(fiche, boite=None, racine=None, glb_atelier=None, sortie_rel='glb/interieurs/composants'):
    """Markdown : étapes de la chaîne et extraits à coller."""
    c, n = fiche.cle, fiche.nom
    I = fiche.integration
    P = fiche.pieces
    L = [f'# Intégration dans l’atelier : {fiche.identite.get("titre")}', '',
         'Extraits générés d’après la fiche, **non appliqués**. Les coller, relire, puis lancer la chaîne dans l’ordre. '
         'Les numéros de ligne sont ceux du jour de la génération.', '']
    # ----- étapes -----
    L += ['## Étapes', '',
          f'1. Construire le modèle là où la chaîne l’attend :',
          f'   `outils/.venv/Scripts/python.exe outils/modeles/faire_composant.py {_lisible(fiche.chemin) if fiche.chemin else "<fiche>"} --sortie glb/interieurs/proceduraux`',
          f'   (écrit `{n}_entier.glb` et `{n}.json` ; par défaut la sortie est `{sortie_rel}/`, hors de la chaîne).',
          '2. Coller les extraits Python ci-dessous (realiser_glb.py, faire_atelier_glb.py).',
          f'3. `py -3.12 outils/modeles/realiser_glb.py {c}` puis `outils/.venv/Scripts/python.exe outils/modeles/faire_atelier_glb.py` '
          '(occlusion, cuisson Blender des cartes : 5 à 10 min si le cache est froid).',
          '4. Coller les extraits JavaScript (tables), écrire le code signalé plus bas (animation, placement), ajouter les fiches.',
          '5. `py -3.12 outils/verifier.py` (OK attendu, aucune erreur console), puis captures de l’inspecteur '
          f'(`py -3.12 outils/captures/cap.py atelier_autonome.html captures/<date>_{c} r6 "x=…"`) et les regarder.',
          '6. Budget : GLB de l’atelier < 24,5 Mo, HTML < 50 Mo (test_taille, verifier.py).', '']
    if glb_atelier and os.path.exists(glb_atelier):
        L += [f'Poids actuel de `glb_atelier/atelier_modeles.glb` : {os.path.getsize(glb_atelier) / 1e6:.1f} Mo sur 24,5. '
              f'Ce composant : {sum(1 for _ in P)} pièces ; voir les triangles dans le rapport de contrôle.', '']
    # ----- Python -----
    mobiles = I.get('mobiles') or ({'tourne': I['tourne']} if I.get('tourne') else {})
    carter = [p['nom'] for p in P if p['carter']]
    retires = [p['nom'] for p in P if p['detail']]
    fa = _lire(racine, 'outils/modeles/faire_atelier_glb.py') or ''
    deja = re.search(rf"^\s*'{re.escape(c)}': \(", fa, re.M)
    L += ['## Chaîne (Python)', '',
          'Ne rien coller : `py -3.12 outils/modeles/integrer_composant.py outils/modeles/specs/<fiche>.json [--cle …] [--famille …]` '
          'inscrit l’organe dans le registre `outils/modeles/organes_atelier.json`, que `realiser_glb.py` et `faire_atelier_glb.py` '
          'lisent. Les entrées ci-dessous disent ce que le registre doit contenir (relecture).', '', '```python',
          '# realiser_glb.py : organe de l’écorché (fichier GLB)',
          f"'{c}': '{n}_entier',",
          '',
          '# outils/modeles/faire_atelier_glb.py : ORGANES (fichier, groupes mobiles, carters, pièces réservées à l’inspecteur, groupes à part)'
          + (f' ; la clé « {c} » y est déjà (ligne {fa[:deja.start()].count(chr(10)) + 2}) : remplacer l’entrée' if deja else ''),
          f"'{c}': ('{n}_entier.glb', {{" + ', '.join(f'{k!r}: {tup(g)}' for k, g in mobiles.items()) + '}, '
          f"{tup(carter)}, {tup('^' + x for x in retires)}, {{}}),",
          '',
          '# faire_atelier_glb.py, QUALITE (chaque profil) : portée d’occlusion en mm, Lmin du raffinement',
          f"'{c}': ({nb(float(I.get('ao', 9)))}, {nb(float(I.get('lmin', 12)))}),"]
    if I.get('absentes'):
        L += ['', '# faire_atelier_glb.py : ABSENTES (pièces que la scène prend ailleurs : absentes du GLB de l’atelier)',
              f"'{c}': {tup(I['absentes'])},"]
    if I.get('pivots'):
        L += ['', '# faire_atelier_glb.py : PIVOTS (axe de chaque groupe mobile décalé, mm dans le repère de l’organe)',
              f"'{c}': {{" + ', '.join(f'{k!r}: {tup(v)}' for k, v in I['pivots'].items()) + '},']
    L += ['```', '']
    # ----- JavaScript -----
    J = ['```js']
    oc = org_cadre(fiche, boite)
    if oc:
        J += ['// src/app/09_scene.js : ORG_CADRE (modèle ramené dans l’enveloppe des appels de organ())',
              f'{c}: {{ r: {oc["r"]}, z: {oc["z"]}, dz: {oc["dz"]} }},', '']
    kinds = [(p['nom'], p['animation']) for p in P if p['animation'] != 'fixe']
    if kinds:
        J += ['// src/inspecteur/meca.js : MECA_KIND',
              f'{c}: {{ ' + ', '.join(f'{a}: {js(k)}' for a, k in kinds) + ' },', '']
    r = fiche.rapports.get(c) or (next(iter(fiche.rapports.values())) if fiche.rapports else None)
    rn, pm = fiche.rn_pieces(), I.get('meca') or {}
    if r or rn or pm:
        champs = ([f"N: {nb(r['rapport'])}", f"sens: {js(r.get('sens', 'meme'))}"] if r else [])
        champs += [f'{k}: ' + ('[' + ', '.join(nb(float(x)) for x in v) + ']' if isinstance(v, list) else nb(float(v))) for k, v in pm.items()]
        if rn:
            champs.append('rn: { ' + ', '.join(f'{k}: {nb(round(float(v), 4))}' for k, v in rn.items()) + ' }')
        J += ['// src/inspecteur/meca.js : MECA (dans « const MECA = { hd: …, rv: … } » : rapport, paramètres de l’animation, rayons de fibre '
              'neutre rn des pièces déformées en anneau inextensible)', f'{c}: {{ ' + ', '.join(champs) + ' },', '']
    es = etat_de_surface(fiche, racine)
    if es:
        nx = es['noeuds'] + ([] if c in es['noeuds'] else [c])
        J += [f'// src/app/09_scene.js:{es["ligne"]} : ORG_NOEUDS (organes dont les matières reçoivent leur état de surface, ORG_GRAIN)'
              + (' : la clé y est déjà' if c in es['noeuds'] else ''),
              'ORG_NOEUDS = new Set([' + ', '.join(js(x) for x in nx) + ']);', '']
    pk = [(p['nom'], p['fiche']) for p in P if p['fiche']]
    J += ['// src/inspecteur/insp.js : INSP_PIECE (pièce -> fiche)', ', '.join(f'{a}: {js(b)}' for a, b in pk) + ',', '',
          '// src/inspecteur/insp.js : INSP_ORG et INSP_ORG_DE',
          f'{c}: {js(I.get("titre", fiche.identite.get("type")))},',
          f'{c}: {js(I.get("titre_de", "le " + str(I.get("titre", fiche.identite.get("type")))))},', '']
    if carter:
        J += ['// src/inspecteur/insp.js : INSP_L1 (fiches des carters, couche 1 de la pelure)',
              ', '.join(sorted({js(p['fiche']) for p in P if p['carter'] and p['fiche']})), '']
    ex = [(p['nom'], p['eclate']) for p in P if p['eclate'] is not None]
    J += ['// src/inspecteur/insp.js : INSP_EXP ([axial, radial] en unités u, le long de l’axe z de l’organe)',
          f'{c}: {{ u: {nb(float(I.get("u", 10)))}, ' + ', '.join(f'{a}: ' + (js('z') if e == 'z' else '[' + ', '.join(nb(float(x)) for x in e) + ']')
                                                         for a, e in ex) + ' },', '']
    if 'longueur_eclate' in I:
        J += ['// src/inspecteur/insp.js : distance de sortie de l’organe hors du robot (« L = { servo: …, hd: …, rv: … }[oi.key] »)',
              f'{c}: {nb(float(I["longueur_eclate"]))},', '']
    if fiche.fiches:
        J += ['// src/inspecteur/fiches.js : FICHES']
        for k, f in fiche.fiches.items():
            champs = []
            for a in ('t', 'cat', 's', 'r', 'c', 'm'):
                if a in f:
                    champs.append(f'{a}: {js(f[a])}')
            if 'n' in f:
                champs.append('n: [' + ', '.join(f'[{js(x)}, {js(y)}]' for x, y in f['n']) + ']')
            for a in ('k', 'e'):
                if a in f:
                    champs.append(f'{a}: {js(f[a])}')
            J.append(f'{k}: {{ ' + ', '.join(champs) + ' },')
        J.append('')
    if fiche.sous_ensembles:
        J += ['// src/inspecteur/fiches.js : INSP_SUBS', f'{c}: [']
        for s in fiche.sous_ensembles:
            re_ = '/^(' + '|'.join(s['pieces']) + ')$/'
            champs = [f"id: {js(s['id'])}", f"t: {js(s['t'])}", f"cat: {js(s['cat'])}"]
            if s.get('phys'):
                champs.append('phys: ' + ('true' if s['phys'] is True else js(s['phys'])))
            champs.append(f're: {re_}')
            champs += [f'{a}: {js(s[a])}' for a in ('r', 'c') if a in s]
            J.append('  { ' + ', '.join(champs) + ' },')
        J += ['],', '']
    J.append('```')
    L += ['## Atelier (JavaScript)', ''] + J + ['']
    # ----- code à écrire -----
    L += ['## Code à écrire (pas une simple table)', '',
          'Ces endroits choisissent leur comportement selon la clé de l’organe (hd, rv, servo, vis) : une nouvelle clé n’y est pas prise '
          'en compte tant qu’on ne l’y ajoute pas.', '']
    if racine:
        for f, ligne, quoi in reperes(racine):
            L.append(f'- `{f}:{ligne if ligne else "?"}` : {quoi}' + ('' if ligne else ' (motif introuvable : le code a changé, chercher à la main)'))
    L += ['', 'Rapports et genres de la fiche :', '']
    for k, x in fiche.rapports.items():
        L.append(f'- {k} : entrée `{x.get("entree")}`, sortie `{x.get("sortie")}`, fixe `{x.get("fixe", "-")}`, rapport {sc.nombre_fr(x["rapport"], 4)}, '
                 f'sens {x.get("sens", "meme")}')
    L += [f'- pièces animées : ' + ', '.join(f'{a} ({k})' for a, k in kinds) if kinds else '- aucune pièce animée', '']
    es = etat_de_surface(fiche, racine) if racine else None
    if es:
        L += ['## État de surface (ORG_GRAIN)', '',
              f'Finitions lues dans `src/app/09_scene.js:{es["ligne"]}` (types de GRAIN : {", ".join(es["types"]) or "?"}).', '']
        L += [f'- `{m}` : {t}' for m, t in es['avec']]
        if es['sans']:
            L += [f'- **sans finition** : ' + ', '.join(f'`{m}`' for m in es['sans']) + ' : rendues lisses. Normal pour une matière '
                  'souple ou peinte (caoutchouc, courroie, graisse, anodisé noir) ; pour un métal usiné, ajouter la matière à ORG_GRAIN '
                  '(tourne, rectifie, fonte, brut…) après avoir vérifié qu’aucun autre modèle du fichier ne la partage.']
        if es['inconnues']:
            L += ['- finitions d’ORG_GRAIN absentes de GRAIN : ' + ', '.join(es['inconnues'])]
        L.append('')
    return '\n'.join(L)
