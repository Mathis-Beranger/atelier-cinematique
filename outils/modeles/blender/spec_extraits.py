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
    ('outils/modeles/realiser_glb.py', r"for _k, _f in \{'servo'", 'ajouter l’organe au dictionnaire des organes de l’écorché (géométrie seule)'),
    ('outils/modeles/faire_atelier_glb.py', r'^ORGANES = \{', 'ajouter l’entrée de l’organe (groupes mobiles, carters, pièces réservées à l’inspecteur)'),
    ('outils/modeles/faire_atelier_glb.py', r"\{'servo': \d+, 'hd'", 'portée d’occlusion (et Lmin, raffinement) de l’organe : la table est indexée par clé'),
    ('src/app/09_scene.js', r'^const ORG_CADRE', 'cadre : ramener le modèle dans l’enveloppe des appels de organ() (si besoin)'),
    ('src/app/09_scene.js', r"organ\(K, M, 'hd'", 'exemple d’appel de organ() : poser l’organe dans un robot (position, axe, échelle, axe moteur i)'),
    ('src/app/09_scene.js', r'function ecoOrgane', 'écorché vivant pièce par pièce : à étendre si l’organe doit s’animer dans la scène'),
    ('src/inspecteur/meca.js', r'^const MECA_KIND', 'genres d’animation des pièces'),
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
    mobiles = I.get('tourne') or []
    carter = [p['nom'] for p in P if p['carter']]
    retires = [p['nom'] for p in P if p['detail']]
    L += ['## Chaîne (Python)', '', '```python',
          '# outils/modeles/realiser_glb.py : dictionnaire des organes de l’écorché (boucle « for _k, _f in {…} »)',
          f"'{c}': '{n}_entier',",
          '',
          '# outils/modeles/faire_atelier_glb.py : ORGANES (fichier, groupes mobiles, carters, pièces réservées à l’inspecteur, groupes à part)',
          f"'{c}': ('{n}_entier.glb', {{{(repr('tourne') + ': (' + ''.join(repr(g) + ', ' for g in mobiles).rstrip() + ')') if mobiles else ''}}}, "
          f"({''.join(repr(x) + ', ' for x in carter)}), ({''.join(repr('^' + x) + ', ' for x in retires)}), {{}}),",
          '',
          '# faire_atelier_glb.py, principal() : portée d’occlusion (mm) et longueur minimale des arêtes avant raffinement',
          f"{{…, '{c}': {nb(float(I.get('ao', 9)))}}}[k]    Lmin={{…, '{c}': {nb(float(I.get('lmin', 12)))}}}",
          '```', '']
    # ----- JavaScript -----
    J = ['```js']
    oc = org_cadre(fiche, boite)
    if oc:
        J += ['// src/app/09_scene.js : ORG_CADRE (modèle ramené dans l’enveloppe des appels de organ())',
              f'{c}: {{ r: {oc["r"]}, z: {oc["z"]}, dz: {oc["dz"]} }},', '']
    kinds = [(p['nom'], p['animation']) for p in P if p['animation'] != 'fixe']
    J += ['// src/inspecteur/meca.js : MECA_KIND',
          f'{c}: {{ ' + ', '.join(f'{a}: {js(k)}' for a, k in kinds) + ' },', '']
    r = fiche.rapports.get(c) or (next(iter(fiche.rapports.values())) if fiche.rapports else None)
    if r:
        J += ['// src/inspecteur/meca.js : MECA (rapport du modèle, lu par mecaApply et mecaInfo)',
              f"MECA.{c} = {{ N: {nb(r['rapport'])}, sens: {js(r.get('sens', 'meme'))} }};", '']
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
    return '\n'.join(L)
