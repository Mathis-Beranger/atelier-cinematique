"""Construit dans Blender le composant décrit par une fiche (format « fiche-composant/1 », voir spec_composant.py et
docs/MODELISER_UN_COMPOSANT.md), avec la bibliothèque meca_blender.py, et l'exporte comme les organes de l'atelier.

Lancé par outils/modeles/faire_composant.py :
    blender -b --factory-startup -P depuis_spec.py -- <fiche.json> <matieres.json> <sortie.glb> <roles.json> <rapport.json> [<aperçus>
            [<finesse>]]

Finesse : 1 (par défaut) = fichier autonome, écart de corde de la fiche (≈ 0,02 mm) ; 2 = site, segments doublés (≈ 0,005 mm),
comme n_() de reducteur_harmonique.py (voir spec_composant.FINESSES).

Sorties :
  - <sortie.glb> : pièces en mm, axe z (sortie vers +z), rangées sous leurs groupes, sous le nœud « racine » (échelle 0,001,
    −90° autour de x : posés par meca_blender.exporter) ; une matière de MAT par pièce ;
  - <roles.json> : rôles des groupes et des pièces, rapports, genres d'animation (lu par faire_atelier_glb.roles_organe) ;
  - <rapport.json> : journal de construction (triangles, volume, arêtes non manifold, essais de chaque booléen) ;
  - aperçus Cycles (apercu.py) si un dossier est donné.

Booléens vérifiés : le solveur EXACT échoue parfois sans le dire (plan de coupe sur des sommets, faces confondues). Après chaque
perçage ou union, on contrôle que la pièce reste fermée (arêtes à deux faces), que son volume a changé dans le bon sens et,
pour un perçage, qu'aucun sommet n'est resté dans un outil ; sinon on recommence avec les outils décalés de quelques
millièmes de mm et tournés de quelques centièmes de degré, puis avec les solveurs MANIFOLD et FAST.
"""
import json
import math
import os
import sys
import time

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import meca_blender as mb  # noqa: E402
import spec_composant as sc  # noqa: E402

# (solveur, décalage en x et y (mm), rotation autour de z (°)) : essais successifs d'un booléen
ESSAIS = (('EXACT', 0.0, 0.0), ('EXACT', 0.0013, 0.011), ('EXACT', 0.0031, -0.023), ('MANIFOLD', 0.0013, 0.011), ('FAST', 0.0021, 0.017))


# ----- formes -----
def contour(c):
    if c['type'] == 'points':
        return np.asarray(c['points'], float)
    if c['type'] == 'developpante':
        return mb.developpante(c['N'], c['m'], phase=c['phase'], add=c['add'], ded=c['ded'], jeu=c['jeu'], alpha=c['alpha'],
                               deform=c['deform'], nf=c['nf'], adoucir=c['adoucir'])
    raise ValueError(c['type'])


def vf(f, M=None):
    """(V, F) d'une forme résolue (revolution, prisme, maillage, fusion), dans le repère de la pièce."""
    M = np.eye(4) if M is None else M
    if f.get('M') is not None:
        M = M @ np.asarray(f['M'], float)
    if f['type'] == 'fusion':
        return mb.fusion(*[vf(g, M) for g in f['formes']])
    if f['type'] == 'revolution':
        V, F = mb.revolution(f['profil'], f['segments'], f['depart'])
    elif f['type'] == 'prisme':
        cs = [mb.oriente(contour(c), ccw=(i == 0)) for i, c in enumerate(f['contours'])]
        couches = [(c['z'], mb.chanfrein_radial(c['chanfrein']['c'], c['chanfrein']['rin'], c['chanfrein']['rout'],
                                                c['chanfrein']['vers_axe']) if c['chanfrein'] else None) for c in f['couches']]
        V, F, essai, juste = mb.prisme_verifie(cs, couches)
        if essai or not juste:                      # bouchon retriangulé sur le contour tourné (ou faux : le contrôle le dira)
            print(f'[composant] bouchon du prisme : essai {essai}, ' + ('juste' if juste else 'FAUX'))
    elif f['type'] == 'maillage':                   # maillage calculé par la fiche (hélice) : sommets et faces tels quels
        V, F = np.asarray(f['V'], float), [tuple(q) for q in f['F']]
    else:
        raise ValueError(f['type'])
    return sc.appliquer(M, V), F


# ----- mesures sur un objet -----
def _bm(ob):
    b = bmesh.new()
    b.from_mesh(ob.data)
    return b


def volume(ob):
    b = _bm(ob)
    v = b.calc_volume(signed=True)
    b.free()
    return v


def non_manifold(ob):
    b = _bm(ob)
    n = sum(1 for e in b.edges if len(e.link_faces) != 2)
    b.free()
    return n


def nettoyer(ob):
    """Arêtes et sommets isolés retirés (une révolution passant deux fois par l'axe laisse une arête sans face sur l'axe)."""
    b = _bm(ob)
    fils = [e for e in b.edges if not e.link_faces]
    if fils:
        bmesh.ops.delete(b, geom=fils, context='EDGES')
    seuls = [v for v in b.verts if not v.link_edges]
    if seuls:
        bmesh.ops.delete(b, geom=seuls, context='VERTS')
    if fils or seuls:
        b.to_mesh(ob.data)
        ob.data.update()
    b.free()


def triangles(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)


def sommets(ob):
    P = np.empty(len(ob.data.vertices) * 3)
    ob.data.vertices.foreach_get('co', P)
    return P.reshape(-1, 3)


def _dedans(bvh, p, dirs=(Vector((1, 0.0123, 0.0071)), Vector((-0.0091, 1, 0.0137)), Vector((0.0113, -0.0077, 1)))):
    """Point dans un volume fermé : parité des traversées, vote sur trois directions."""
    votes = 0
    for d in dirs:
        d = d.normalized()
        o, n = Vector(p), 0
        for _ in range(64):
            loc, _nor, _i, dist = bvh.ray_cast(o, d)
            if loc is None:
                break
            n += 1
            o = loc + d * 1e-5
        votes += n % 2
    return votes >= 2


def restes_dans(ob, outils, marge=2e-3):
    """Nombre de sommets de la pièce restés à l'intérieur d'un outil de perçage (à plus de « marge » de sa surface)."""
    P = sommets(ob)
    n = 0
    for V, F in outils:
        V = np.asarray(V, float)
        lo, hi = V.min(0) + marge, V.max(0) - marge
        sel = P[np.all((P > lo) & (P < hi), axis=1)]
        if not len(sel):
            continue
        bvh = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(f) for f in F])
        for p in sel:
            near = bvh.find_nearest(Vector(p))
            if near[0] is not None and near[3] < marge:
                continue
            # du côté extérieur de la face la plus proche : dehors, quoi que dise la parité (un rayon qui passe par une arête
            # de l'outil compte deux traversées : un sommet de la pièce aligné sur les sections d'une hélice y est sensible)
            if near[0] is not None and (Vector(p) - near[0]).dot(near[1]) > 0:
                continue
            if _dedans(bvh, p):
                n += 1
    return n


def _decale(VF, dxy, dang):
    V, F = VF
    a = math.radians(dang)
    c, s = math.cos(a), math.sin(a)
    W = np.array(V, float)
    W[:, 0], W[:, 1] = c * V[:, 0] - s * V[:, 1] + dxy, s * V[:, 0] + c * V[:, 1] + dxy
    return W, F


def _purger():
    for m in list(bpy.data.meshes):
        if m.users == 0:
            bpy.data.meshes.remove(m)


def _materiaux_uniques(ob):
    """Une case par matériau. meca_blender._booleen recopie les matériaux de l'ancien maillage dans le nouveau, qui les a
    déjà : le nombre de cases double à chaque booléen (32 768 au quinzième), et Blender s'arrête au seizième (« Calloc array
    aborted due to integer overflow … in newmatar »). Les indices des faces sont ramenés sur les cases gardées."""
    me = ob.data
    mats = list(me.materials)
    uniques = []
    for m in mats:
        if m not in uniques:
            uniques.append(m)
    if len(uniques) == len(mats):
        return
    idx = np.zeros(len(me.polygons), dtype=np.int32)
    me.polygons.foreach_get('material_index', idx)
    vers = np.array([uniques.index(m) for m in mats], dtype=np.int32)
    idx = vers[np.clip(idx, 0, len(mats) - 1)]
    me.materials.clear()
    for m in uniques:
        me.materials.append(m)
    me.polygons.foreach_set('material_index', idx)
    me.update()


def booleen(ob, formes, op, solveur, journal, quoi=''):
    """Perçage (op 'percer') ou union ('unir') vérifié, avec reprises : voir ESSAIS."""
    return booleen_vf(ob, [vf(f) for f in formes], op, solveur, journal, quoi)


def booleen_vf(ob, outils, op, solveur, journal, quoi=''):
    V0 = volume(ob)
    eps = 1e-7 * abs(V0) + 1e-6
    sauve = ob.data.copy()
    essais = [e for e in ESSAIS if e[0] == solveur][:1] + [e for e in ESSAIS if not (e[0] == solveur and e[1] == 0)]
    meilleur, dernier, tentes = None, 0, []
    for k, (s, dxy, dang) in enumerate(essais):
        if k:
            ob.data = sauve.copy()
        ok_outils = [_decale(t, dxy, dang) for t in outils] if (dxy or dang) else outils
        mb._booleen(ob, ok_outils, 'DIFFERENCE' if op == 'percer' else 'UNION', s)
        _materiaux_uniques(ob)
        nettoyer(ob)                               # sommets isolés laissés par le solveur : ni des restes, ni des défauts
        V1, nm = volume(ob), non_manifold(ob)
        effet = (V1 < V0 - eps) if op == 'percer' else (V1 > V0 + eps)
        restes = restes_dans(ob, ok_outils) if op == 'percer' else 0
        e = {'op': op, 'quoi': quoi, 'essai': k, 'solveur': s, 'decalage_mm': dxy, 'rotation_deg': dang, 'volume_avant': V0,
             'volume_apres': V1, 'non_manifold': nm, 'restes': restes, 'effet': bool(effet)}
        tentes.append(f'{s}({dxy},{dang}) : {nm} arêtes ouvertes, {restes} sommets restés, {"effet" if effet else "sans effet"}')
        note = (nm, restes, 0 if effet else 1)
        if meilleur is None or note < meilleur[0]:
            meilleur = (note, k, ob.data.copy(), e)
        dernier = k
        if nm == 0 and restes == 0 and effet:
            break
    note, k, donnees, e = meilleur
    if k != dernier:
        ob.data = donnees.copy()
    e['ok'] = note[0] == 0 and note[1] == 0
    e['sans_effet'] = not e['effet']
    e['tentatives'] = tentes
    journal.append(e)
    _purger()
    ob.data.name = ob.name
    if not e['ok'] or e['sans_effet'] or k:
        print(f'[composant]   {ob.name} : {op} {quoi} -> essai {k} retenu ; ' + ' | '.join(tentes))
    return e


# ----- construction -----
def vis_iso4762(op, nom, mat, parent, journal):
    """Vis ISO 4762 (tête dk × k, six pans s, tige d × L), têtes en appui sur z_appui, tournées vers −sens."""
    dk, k, s = sc.ISO_4762[op['d']]
    rk, r = dk / 2, op['d'] / 2
    c = 0.08 * dk
    p = [(0, -k), (rk - c, -k), (rk, -k + c), (rk, -0.2), (rk - 0.2, 0), (r, 0), (r, op['L'] - 0.4 * r), (r - 0.4 * r, op['L']), (0, op['L'])]
    corps = mb.revolution(p, op['segments'])
    six = mb.hexagone(s, -k - 0.1, -k + 0.6 * k)
    R = np.eye(4) if op['sens'] > 0 else np.diag([1.0, -1.0, -1.0, 1.0])          # sens −1 : demi-tour autour de x
    parts, trous = [], []
    for x, y in op['centres']:
        M = R.copy()
        M[:3, 3] = (x, y, op['z_appui'])
        parts.append((sc.appliquer(M, corps[0]), corps[1]))
        trous.append((sc.appliquer(M, six[0]), six[1]))
    ob = mb.objet(nom, *mb.fusion(*parts), mat, parent)
    booleen_vf(ob, trous, 'percer', 'EXACT', journal, 'six pans creux')
    return ob


def construire(fiche, piece, parents, rapport):
    nom, mat = piece['nom'], piece['matiere']
    journal, t0 = [], time.time()
    op0 = piece['ops'][0]
    if op0['op'] == 'vis_iso4762':
        ob = vis_iso4762(op0, nom, mat, parents[piece['groupe']], journal)
    else:
        V, F = vf(op0['forme'])
        ob = mb.objet(nom, V, F, mat, parents[piece['groupe']])
    nettoyer(ob)
    for j, op in enumerate(piece['ops'][1:], 1):
        if op['op'] in ('percer', 'unir'):
            # un booléen par outil : des outils qui se recoupent (gorge hélicoïdale et cannelures) fusionnés en un seul maillage
            # se recouperaient eux-mêmes, ce que le solveur EXACT ne sait pas traiter
            for i, f in enumerate(op['formes']):
                booleen(ob, [f], op['op'], op['solveur'], journal, f'construction[{j}]' + (f'[{i}]' if len(op['formes']) > 1 else ''))
        elif op['op'] == 'deformer':
            poids = None
            if 'poids_z' in op:
                z_plein, z_nul = op['poids_z']
                poids = (lambda a, b: (lambda r, z: np.clip((b - z) / (b - a), 0, 1)))(z_plein, z_nul)
            kw = {'rn': op['rn']} if 'rn' in op else {}   # rn : anneau à fibre neutre inextensible (meca_blender.anneau_souple)
            if 'rmax' in op:
                mb.deformer(ob, op['d'], rmin=op['rmin'], rmax=op['rmax'], poids=poids, **kw)
            else:
                mb.deformer(ob, op['d'], poids=poids, **kw)
            journal.append({'op': 'deformer', 'd': op['d'], 'ok': True, **kw})
        elif op['op'] == 'lisser':
            mb.lisser(ob.data, op['angle'])
        nettoyer(ob)
    P = sommets(ob)
    r = np.hypot(P[:, 0], P[:, 1])
    info = {'triangles': triangles(ob), 'volume': volume(ob), 'non_manifold': non_manifold(ob), 'booleens': journal,
            'boite': [P.min(0).tolist(), P.max(0).tolist()], 'rayon': [float(r.min()), float(r.max())], 'duree_s': round(time.time() - t0, 2),
            'budget': fiche.budget_de(nom)}
    info['booleens_en_echec'] = sum(1 for e in journal if e.get('op') in ('percer', 'unir') and not e.get('ok'))
    info['outils_sans_effet'] = sum(1 for e in journal if e.get('sans_effet'))
    rapport['pieces'][nom] = info
    print(f'[composant] {nom} : {info["triangles"]} triangles, volume {info["volume"]:.1f} mm³, '
          f'{info["non_manifold"]} arêtes non manifold, {len(journal)} opérations ({info["booleens_en_echec"]} en échec)')
    return ob


def poser_exemplaires(piece, ob, parents, rapport):
    """Copies de la pièce construite (même maillage, transformé), nommées <nom>_2, <nom>_3… dans leur groupe."""
    for e in piece['exemplaires']:
        me = ob.data.copy()
        me.name = e['nom']
        me.transform(Matrix(e['M']))
        if e.get('matiere', piece['matiere']) != piece['matiere']:          # matière propre de la copie
            me.materials.clear()
            me.materials.append(mb.MATS[e['matiere']])
        o = bpy.data.objects.new(e['nom'], me)
        mb.SC.collection.objects.link(o)
        o.parent = parents[e['groupe']]
        rapport['pieces'][piece['nom']].setdefault('exemplaires', []).append(e['nom'])
    if piece['exemplaires']:
        print(f'[composant]   {piece["nom"]} : {len(piece["exemplaires"])} exemplaire(s) ' + ', '.join(e['nom'] for e in piece['exemplaires']))


def principal():
    argv = sys.argv[sys.argv.index('--') + 1:]
    chemin, matieres, sortie, roles, rapport_json = argv[:5]
    apercu_dir = argv[5] if len(argv) > 5 and argv[5] else None
    finesse = int(argv[6]) if len(argv) > 6 and argv[6] else 1
    table = json.load(open(matieres, encoding='utf-8'))
    fiche = sc.charger(chemin, matieres=table.keys(), finesse=finesse)
    t0 = time.time()
    mb.scene_vide()
    mb.matieres(table)
    racine = mb.groupe('racine')
    racine.scale = (0.001, 0.001, 0.001)
    parents = {}
    for g in fiche.groupes:
        parents[g['nom']] = mb.groupe(g['nom'], parents[g['parent']] if g['parent'] else racine)
    rapport = {'fiche': os.path.abspath(chemin), 'blender': bpy.app.version_string, 'finesse': fiche.finesse, 'corde_mm': fiche.corde,
               'pieces': {}}
    for p in fiche.pieces:
        ob = construire(fiche, p, parents, rapport)
        poser_exemplaires(p, ob, parents, rapport)
    rapport['triangles'] = sum(x['triangles'] * (1 + len(x.get('exemplaires', []))) for x in rapport['pieces'].values())
    rapport['duree_s'] = round(time.time() - t0, 1)
    os.makedirs(os.path.dirname(os.path.abspath(sortie)), exist_ok=True)
    mb.exporter(sortie, racine)
    json.dump({'composant': {k: fiche.identite.get(k) for k in ('cle', 'nom', 'titre', 'fabricant', 'reference', 'type')},
               'groupes': {g['nom']: g['role'] for g in fiche.groupes}, 'pieces': {p['nom']: p['role'] for p in fiche.pieces},
               'animation': {p['nom']: p['animation'] for p in fiche.pieces if p['animation'] != 'fixe'},
               'rapports': fiche.rapports}, open(roles, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    json.dump(rapport, open(rapport_json, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f'[composant] exporté : {sortie}, {rapport["triangles"]} triangles, {rapport["duree_s"]} s (finesse {fiche.finesse}, '
          f'corde {fiche.corde:.4f} mm)')
    if apercu_dir:
        import apercu
        P = np.concatenate([sommets(o) for o in mb.SC.objects if o.type == 'MESH'])
        lo, hi = P.min(0), P.max(0)
        a = fiche.apercu
        centre = a.get('centre') or ((lo + hi) / 2).tolist()
        dist = a.get('dist') or 3.5 * float((hi - lo).max()) * 0.001
        gp = [(g['z'], [(v['nom'], tuple(v['cible']), v['azimut'], v['elevation'], v['distance'], v['focale']) for v in g['vues']])
              for g in a['gros_plans']]
        apercu.rendre(apercu_dir, fiche.cle, fiche.eclate_mm(), a.get('z_bas', float(lo[2])), centre=tuple(c * 0.001 for c in centre),
                      dist=dist, gros_plans=gp)
        # coupes supplémentaires (gros plans d'une coupe quelconque) : même studio, mêmes coupes vérifiées que apercu.py
        pieces = [o for o in mb.SC.objects if o.type == 'MESH' and o.name != 'sol']
        for c in a['coupes']:
            vues = []
            for v in c['vues']:
                t = Vector(v['cible']) * 0.001
                e, az, D = math.radians(v['elevation']), math.radians(v['azimut']), v['distance']
                vues.append((f'{fiche.cle}_{v["nom"]}', t + Vector((D * math.cos(e) * math.cos(az), D * math.cos(e) * math.sin(az), D * math.sin(e))),
                             t, v['focale']))
            if hasattr(apercu, '_rendre_coupe'):
                apercu._rendre_coupe(apercu_dir, vues, pieces, tuple(c['boite']))
            else:
                print('[composant] apercu.py n’a plus _rendre_coupe : coupes supplémentaires non rendues')


principal()
