"""Contrôles automatiques d'un composant construit depuis sa fiche (faire_composant.py), mesurés sur le GLB exporté.

    outils/.venv/Scripts/python.exe outils/modeles/controler_composant.py <fiche.json> <composant_entier.glb> [--rapport <construction.json>]
                                    [--sortie <controle.md>] [--comparer <autre.glb>]

Contrôles (statut OK, ATTENTION ou ÉCHEC) :
  - fiche : validation, cotes sourcées ou déduites, contrôles de cohérence entre documents ;
  - structure du GLB : nœud « racine » (échelle 0,001, −90° autour de x), une pièce par nom (noms uniques), groupes et parents ;
  - matières : celle de la fiche, connue de MAT ;
  - cotes : boîte englobante et mesures de la fiche (rayons, z, nombre de corps, volume), à la tolérance près ;
  - maillage : pièces fermées (chaque arête bordée par deux faces, orientation cohérente), volume de chaque corps positif ;
  - auto-intersection grossière : volume couvert deux fois dans une même pièce (lancer de rayons parallèles à z) ;
  - interférences entre pièces (même lancer de rayons), sauf contacts serrés déclarés ;
  - budget de triangles par pièce et total ;
  - journal de construction : booléens en échec, outils sans effet.
Le rapport Markdown est écrit à côté du GLB (<nom>_controle.md).
"""
import argparse
import json
import math
import os
import sys

import numpy as np

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
sys.path.insert(0, os.path.join(ICI, 'blender'))
import glbio  # noqa: E402
import spec_composant as sc  # noqa: E402

OK, ATT, ECH = 'OK', 'ATTENTION', 'ÉCHEC'
SOUDURE = 1e-4          # mm : sommets confondus à la relecture (le GLB dédouble les sommets aux arêtes vives)
RAYONS = 60000          # nombre de rayons parallèles à z sur la boîte de l'ensemble


def table_matieres():
    from interieurs_proceduraux import MAT
    return MAT


def chemin_lisible(chemin):
    """Chemin relatif à la racine du dépôt (barres obliques), ou absolu s'il est ailleurs (autre disque)."""
    if not chemin:
        return '?'
    racine = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    a = os.path.abspath(chemin)
    try:
        r = os.path.relpath(a, racine)
    except ValueError:
        return a.replace(os.sep, '/')
    return (a if r.startswith('..') else r).replace(os.sep, '/')


# =====================================================================================================================
# Lecture du GLB
def _matrice(n):
    if 'matrix' in n:
        return np.array(n['matrix'], float).reshape(4, 4).T
    T, S = np.eye(4), np.eye(4)
    T[:3, 3] = n.get('translation', (0, 0, 0))
    x, y, z, w = n.get('rotation', (0, 0, 0, 1))
    R = np.eye(4)
    R[:3, :3] = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                 [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                 [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]
    S[:3, :3] = np.diag(n.get('scale', (1, 1, 1)))
    return T @ R @ S


def lire_glb(chemin):
    """Pièces d'un organe : {'pieces': {nom: {'V' (mm, z en haut), 'F', 'materiaux', 'parent'}}, 'groupes': {nom: parent},
    'racine': matrice du nœud racine, 'doublons': noms en double}. Les coordonnées sont prises sous le nœud « racine »."""
    j, b = glbio.charger(chemin)
    nodes = j.get('nodes', [])
    parent = {}
    for i, n in enumerate(nodes):
        for c in n.get('children', []):
            parent[c] = i
    ir = next((i for i, n in enumerate(nodes) if n.get('name') == 'racine'), None)
    out = {'pieces': {}, 'groupes': {}, 'racine': _matrice(nodes[ir]) if ir is not None else None, 'doublons': [], 'hors_racine': []}
    mats = [m.get('name', '?') for m in j.get('materials', [])]

    def visiter(i, M, par):
        n = nodes[i]
        nom = n.get('name', f'noeud{i}')
        if 'mesh' in n:
            Vs, Fs, mt, o = [], [], set(), 0
            for p in j['meshes'][n['mesh']]['primitives']:
                V = np.asarray(glbio.accesseur(j, b, p['attributes']['POSITION']), float)
                F = (np.asarray(glbio.accesseur(j, b, p['indices']), np.int64).reshape(-1, 3) if 'indices' in p
                     else np.arange(len(V)).reshape(-1, 3))
                Vs.append(V @ M[:3, :3].T + M[:3, 3])
                Fs.append(F + o)
                o += len(V)
                if 'material' in p:
                    mt.add(mats[p['material']])
            if nom in out['pieces']:
                out['doublons'].append(nom)
            out['pieces'][nom] = {'V': np.concatenate(Vs), 'F': np.concatenate(Fs), 'materiaux': sorted(mt), 'parent': par}
        else:
            out['groupes'][nom] = par
        for c in n.get('children', []):
            visiter(c, M @ _matrice(nodes[c]), nom)

    if ir is None:
        return out
    for c in nodes[ir].get('children', []):
        visiter(c, _matrice(nodes[c]), None)
    return out


# =====================================================================================================================
# Topologie
def souder(V, F, tol=SOUDURE):
    q = np.round(np.asarray(V) / tol).astype(np.int64)
    U, inv = np.unique(q, axis=0, return_inverse=True)
    G = inv.reshape(-1)[F]
    return U * tol, G


def composantes(nv, G):
    """Étiquette de corps (composante connexe) de chaque face."""
    lab = np.arange(nv)
    a = np.concatenate([G[:, 0], G[:, 1], G[:, 2]])
    c = np.concatenate([G[:, 1], G[:, 2], G[:, 0]])
    for _ in range(200):
        m = np.minimum(lab[a], lab[c])
        new = lab.copy()
        np.minimum.at(new, a, m)
        np.minimum.at(new, c, m)
        new = new[new]
        if np.array_equal(new, lab):
            break
        lab = new
    return lab[G[:, 0]]


def topologie(V, F):
    """Arêtes de bord, arêtes à plus de deux faces, arêtes d'orientation incohérente, faces dégénérées, corps et leurs volumes."""
    U, G = souder(V, F)
    deg = (G[:, 0] == G[:, 1]) | (G[:, 1] == G[:, 2]) | (G[:, 0] == G[:, 2])
    G = G[~deg]
    nv = len(U)
    E = np.concatenate([G[:, [0, 1]], G[:, [1, 2]], G[:, [2, 0]]])
    und = np.sort(E, axis=1)
    _, cnt = np.unique(und[:, 0] * nv + und[:, 1], return_counts=True)
    dk = E[:, 0] * nv + E[:, 1]
    inco = len(dk) - len(np.unique(dk))
    corps = composantes(nv, G) if len(G) else np.zeros(0, int)
    A, B, C = U[G[:, 0]], U[G[:, 1]], U[G[:, 2]]
    vf = np.einsum('ij,ij->i', A, np.cross(B, C)) / 6.0
    ids, inv = np.unique(corps, return_inverse=True)
    vols = np.bincount(inv, weights=vf, minlength=len(ids)) if len(ids) else np.zeros(0)
    return {'bord': int((cnt == 1).sum()), 'multiple': int((cnt > 2).sum()), 'incoherent': int(inco), 'degenerees': int(deg.sum()),
            'corps': int(len(ids)), 'volumes': vols, 'volume': float(vf.sum())}


# =====================================================================================================================
# Lancer de rayons parallèles à z : volumes couverts, chevauchements
def grille(lo, hi, n=RAYONS):
    ext = np.maximum(np.asarray(hi[:2]) - np.asarray(lo[:2]), 1e-6)
    h = math.sqrt(ext[0] * ext[1] / n)
    nx, ny = int(math.ceil(ext[0] / h)) + 1, int(math.ceil(ext[1] / h)) + 1
    # décalage irrationnel : les rayons ne passent pas par les sommets et arêtes posés sur des cotes rondes
    x0, y0 = lo[0] + 0.0731 * h * math.sqrt(2), lo[1] + 0.0517 * h * math.sqrt(3)
    return x0, y0, h, nx, ny


def intervalles(V, F, g):
    """Intervalles [z0, z1] couverts par la pièce le long de chaque rayon (winding > 0), et ses volumes.
    Rend (rayons, z0, z1, recouvrement (nombre de couches − 1)), et un résumé."""
    x0, y0, h, nx, ny = g
    T = np.asarray(V, float)[F]
    ax, ay = T[:, 0, 0], T[:, 0, 1]
    bx, by = T[:, 1, 0] - ax, T[:, 1, 1] - ay
    cx, cy = T[:, 2, 0] - ax, T[:, 2, 1] - ay
    det = bx * cy - cx * by
    ok = np.abs(det) > 1e-12
    xm, xM = T[:, :, 0].min(1), T[:, :, 0].max(1)
    ym, yM = T[:, :, 1].min(1), T[:, :, 1].max(1)
    i0, i1 = np.ceil((xm - x0) / h).astype(int), np.floor((xM - x0) / h).astype(int)
    j0, j1 = np.ceil((ym - y0) / h).astype(int), np.floor((yM - y0) / h).astype(int)
    i0, j0 = np.maximum(i0, 0), np.maximum(j0, 0)
    i1, j1 = np.minimum(i1, nx - 1), np.minimum(j1, ny - 1)
    ni, nj = i1 - i0 + 1, j1 - j0 + 1
    ok &= (ni > 0) & (nj > 0)
    idx = np.nonzero(ok)[0]
    R, Z, S = [], [], []
    pas = 200000
    cum = np.cumsum(ni[idx] * nj[idx])
    k = 0
    while k < len(idx):
        # paquets de triangles : au plus ~ pas candidats à la fois
        deja = cum[k - 1] if k else 0
        fin = max(k + 1, int(np.searchsorted(cum, deja + pas, 'right')))
        t = idx[k:fin]
        c = ni[t] * nj[t]
        rep = np.repeat(np.arange(len(t)), c)
        loc = np.arange(c.sum()) - np.repeat(np.cumsum(c) - c, c)
        tt = t[rep]
        ii = i0[tt] + loc % ni[tt]
        jj = j0[tt] + loc // ni[tt]
        px, py = x0 + ii * h - ax[tt], y0 + jj * h - ay[tt]
        u = (px * cy[tt] - cx[tt] * py) / det[tt]
        v = (bx[tt] * py - px * by[tt]) / det[tt]
        dedans = (u >= 0) & (v >= 0) & (u + v <= 1)
        tt, u, v, ii, jj = tt[dedans], u[dedans], v[dedans], ii[dedans], jj[dedans]
        z = T[tt, 0, 2] + u * (T[tt, 1, 2] - T[tt, 0, 2]) + v * (T[tt, 2, 2] - T[tt, 0, 2])
        R.append(jj * nx + ii)
        Z.append(z)
        S.append(np.where(det[tt] < 0, 1, -1))       # normale vers −z : le rayon (vers +z) entre dans la matière
        k = fin
    if not R:
        return (np.zeros(0, int), np.zeros(0), np.zeros(0), np.zeros(0, int)), {'volume': 0.0, 'union': 0.0, 'double': 0.0, 'rayons_faux': 0, 'rayons': 0}
    R, Z, S = np.concatenate(R), np.concatenate(Z), np.concatenate(S)
    o = np.lexsort((Z, R))
    R, Z, S = R[o], Z[o], S[o]
    W = np.cumsum(S)
    debut = np.r_[True, R[1:] != R[:-1]]
    base = np.maximum.accumulate(np.where(debut, np.arange(len(R)), 0))
    W = W - (W[base] - S[base])                       # winding après chaque traversée, rayon par rayon
    fin_rayon = np.r_[R[1:] != R[:-1], True]
    faux_r = np.unique(R[(fin_rayon & (W != 0)) | (W < 0)])
    bon = ~np.isin(R, faux_r)
    suiv = np.r_[~fin_rayon[:-1], False]               # un segment va de la traversée k à la suivante du même rayon
    seg = suiv & bon & (W > 0)
    L = np.r_[Z[1:] - Z[:-1], 0.0]
    a2 = h * h
    res = {'volume': float((W[seg] * L[seg]).sum() * a2), 'union': float(L[seg].sum() * a2),
           'double': float(((W[seg] - 1) * L[seg]).sum() * a2), 'rayons_faux': int(len(faux_r)), 'rayons': int(len(np.unique(R)))}
    return (R[seg], Z[seg], Z[seg] + L[seg], W[seg] - 1), res


def recouvrement(IA, IB, h):
    """Volume commun à deux pièces (intervalles le long des mêmes rayons)."""
    ra, a0, a1, _ = IA
    rb, b0, b1, _ = IB
    if not len(ra) or not len(rb):
        return 0.0
    ob = np.argsort(rb, kind='stable')
    rb, b0, b1 = rb[ob], b0[ob], b1[ob]
    lo, hi = np.searchsorted(rb, ra, 'left'), np.searchsorted(rb, ra, 'right')
    c = hi - lo
    if not c.sum():
        return 0.0
    ia = np.repeat(np.arange(len(ra)), c)
    ib = np.repeat(lo, c) + (np.arange(c.sum()) - np.repeat(np.cumsum(c) - c, c))
    L = np.clip(np.minimum(a1[ia], b1[ib]) - np.maximum(a0[ia], b0[ib]), 0, None)
    return float(L.sum() * h * h)


# =====================================================================================================================
# Contrôles
def _mesure(V, k):
    r = np.hypot(V[:, 0], V[:, 1])
    return {'rayon_min': r.min(), 'rayon_max': r.max(), 'z_min': V[:, 2].min(), 'z_max': V[:, 2].max(), 'x_min': V[:, 0].min(),
            'x_max': V[:, 0].max(), 'y_min': V[:, 1].min(), 'y_max': V[:, 1].max()}[k]


def controler(fiche, glb, construction=None, matieres=None):
    """Rend {'verdict': bool, 'resultats': [(catégorie, sujet, statut, détail)], 'pieces': {…}, 'interferences': […], 'boite': …}."""
    R = []

    def note(cat, sujet, statut, detail=''):
        R.append((cat, sujet, statut, detail))

    # ----- fiche -----
    note('fiche', 'validation', ECH if fiche.erreurs else OK, f'{len(fiche.erreurs)} erreur(s)' + (' : ' + ' ; '.join(fiche.erreurs[:5]) if fiche.erreurs else ''))
    lit = [a for a in fiche.avertissements if 'écrite en clair' in a]
    note('fiche', 'valeurs nommées', ATT if lit else OK, f'{len(lit)} valeur(s) écrite(s) en clair dans la construction' if lit else 'toutes les grandeurs sont des cotes nommées')
    n_src, n_ded, par = fiche.resume_sources()
    note('fiche', 'sources', OK if n_src else ECH, f'{n_src} cotes sourcées ({", ".join(f"{k} : {len(v)}" for k, v in par.items())}), {n_ded} déduites (justifiées)')
    sym = {'egal': '≈', 'inferieur': '≤', 'superieur': '≥'}
    for c in fiche.coherence:
        u = ' %' if c['relative'] else ''
        k = 100 if c['relative'] else 1
        note('cohérence', c['titre'], OK if c['ok'] else ECH,
             f'{sc.nombre_fr(c["a"], 4, significatifs=True)} {sym[c["comparaison"]]} {sc.nombre_fr(c["b"], 4, significatifs=True)} : écart {sc.nombre_fr(c["ecart"] * k, 3)}{u} '
             f'(tolérance {sc.nombre_fr(c["tol"] * k, 3)}{u})')
    for p in fiche.pieces:
        ms = (fiche.data['pieces'][fiche.noms_pieces.index(p['nom'])].get('matiere_source') or {})
        if 'deduite' not in ms and 'source' not in ms:
            note('fiche', f'matière de {p["nom"]}', ECH, 'matière sans source ni justification')

    # ----- structure -----
    g = lire_glb(glb)
    Mr = g['racine']
    if Mr is None:
        note('structure', 'nœud racine', ECH, 'pas de nœud « racine »')
    else:
        att = np.array([[0.001, 0, 0, 0], [0, 0, 0.001, 0], [0, -0.001, 0, 0], [0, 0, 0, 1.0]])
        note('structure', 'nœud racine', OK if np.allclose(Mr, att, atol=1e-7) else ECH, 'échelle 0,001 et −90° autour de x (mm, z en haut -> m, y en haut)')
    objets = fiche.objets()                        # pièces et exemplaires (<nom>_2…), tels qu'ils sont dans le GLB
    attendues = {o['nom'] for o in objets}
    lues = set(g['pieces'])
    manq, trop = sorted(attendues - lues), sorted(lues - attendues)
    note('structure', 'pièces', OK if not (manq or trop or g['doublons']) else ECH,
         f'{len(lues)} pièces' + (f' ; manquantes : {", ".join(manq)}' if manq else '') + (f' ; en trop : {", ".join(trop)}' if trop else '')
         + (f' ; noms en double : {", ".join(g["doublons"])}' if g['doublons'] else ''))
    gp = {x['nom']: x['parent'] for x in fiche.groupes}
    faux = [n for n, p in gp.items() if n not in g['groupes'] or g['groupes'][n] != p]
    faux += [o['nom'] for o in objets if o['nom'] in g['pieces'] and g['pieces'][o['nom']]['parent'] != o['groupe']]
    note('structure', 'groupes', ECH if faux else OK, f'{len(gp)} groupes' + (f' ; mal rangés : {", ".join(faux)}' if faux else ', parents conformes à la fiche'))

    # ----- matières -----
    if matieres is not None:
        mf = [f'{p["nom"]} : {g["pieces"][p["nom"]]["materiaux"]}' for p in objets if p['nom'] in g['pieces']
              and (g['pieces'][p['nom']]['materiaux'] != [p['matiere']] or p['matiere'] not in matieres)]
        note('matières', 'une matière de MAT par pièce', ECH if mf else OK, '; '.join(mf) if mf else f'{len(set(p["matiere"] for p in fiche.pieces))} matières, toutes dans MAT')

    # ----- cotes : boîte et mesures -----
    P = {n: d for n, d in g['pieces'].items() if n in attendues}
    if not P:
        note('cotes', 'boîte englobante', ECH, 'aucune pièce lue')
        return {'verdict': False, 'resultats': R, 'pieces': {}, 'interferences': [], 'boite': None}
    tout = np.concatenate([d['V'] for d in P.values()])
    tol = fiche.controle['tolerance']
    boite = {k: float(_mesure(tout, k)) for k in ('rayon_min', 'rayon_max', 'z_min', 'z_max', 'x_min', 'x_max', 'y_min', 'y_max')}
    for k, x in fiche.controle['boite'].items():
        e = abs(boite[k] - x['attendu'])
        note('cotes', f'ensemble : {k} = {x["expr"]}', OK if e <= tol else ECH,
             f'mesuré {sc.nombre_fr(boite[k], 3)}, attendu {sc.nombre_fr(x["attendu"], 3)} (écart {sc.nombre_fr(e, 4)}, tolérance {sc.nombre_fr(tol, 3)})')
    topo = {n: topologie(d['V'], d['F']) for n, d in P.items()}
    for m in fiche.controle['mesures']:
        n = m['piece']
        if n not in P:
            continue
        if m['mesure'] == 'composantes':
            v = topo[n]['corps']
            ok = v == int(round(m['attendu']))
        elif m['mesure'] == 'volume':
            v = topo[n]['volume']
            ok = abs(v - m['attendu']) <= m['tol'] * abs(m['attendu'])
        else:
            v = float(_mesure(P[n]['V'], m['mesure']))
            ok = abs(v - m['attendu']) <= m['tol']
        note('cotes', f'{n} : {m["mesure"]} = {m["expr"]}', OK if ok else ECH, f'mesuré {sc.nombre_fr(v, 3)}, attendu {sc.nombre_fr(m["attendu"], 3)}')

    m = fiche.controle.get('masse')
    if m:
        mv = m['masses_volumiques']
        pesees = [p for p in objets if p['nom'] in P and p['base'] not in m.get('exclure', ())]
        sans = sorted({p['matiere'] for p in pesees if p['matiere'] not in mv})
        kg = sum(topo[p['nom']]['volume'] * mv[p['matiere']] * 1e-6 for p in pesees if p['matiere'] in mv)
        e = abs(kg - m['attendu']) / abs(m['attendu'])
        par = {}
        for p in pesees:
            if p['matiere'] in mv:
                par[p['base']] = par.get(p['base'], 0) + topo[p['nom']]['volume'] * mv[p['matiere']] * 1e-3
        lourdes = sorted(par.items(), key=lambda x: -x[1])[:6]
        note('cotes', f'masse = {m["expr"]}', OK if e <= m['tol'] else ECH,
             f'calculée {sc.nombre_fr(kg, 3)} kg (volumes × masses volumiques), attendue {sc.nombre_fr(m["attendu"], 3)} kg, '
             f'écart {sc.nombre_fr(100 * e, 2)} % (tolérance {sc.nombre_fr(100 * m["tol"], 2)} %)' + (f' ; sans masse volumique : {", ".join(sans)}' if sans else '')
             + ' ; les plus lourdes : ' + ', '.join(f'{n} {sc.nombre_fr(g, 0)} g' for n, g in lourdes))

    # ----- maillage -----
    for n, t in topo.items():
        defauts = []
        if t['bord'] or t['multiple']:
            defauts.append(f'{t["bord"]} arêtes de bord, {t["multiple"]} arêtes à plus de deux faces')
        if t['incoherent']:
            defauts.append(f'{t["incoherent"]} arêtes d’orientation incohérente')
        neg = int((t['volumes'] <= 0).sum())
        if neg:
            defauts.append(f'{neg} corps de volume négatif ou nul (faces retournées)')
        note('maillage', f'{n} fermée', ECH if defauts else OK, '; '.join(defauts) if defauts else
             f'{t["corps"]} corps, volume {sc.nombre_fr(t["volume"], 1)} mm³' + (f', {t["degenerees"]} faces dégénérées ignorées' if t['degenerees'] else ''))

    # ----- auto-intersections et interférences (rayons parallèles à z) -----
    lo, hi = tout.min(0), tout.max(0)
    gr = grille(lo, hi)
    I, ray = {}, {}
    for n, d in P.items():
        I[n], ray[n] = intervalles(d['V'], d['F'], gr)
        r = ray[n]
        frac = r['double'] / r['union'] if r['union'] > 0 else 0.0
        faux = r['rayons_faux'] / max(r['rayons'], 1)
        st = ECH if frac > 0.01 else ATT if (frac > 0.002 or faux > 0.02) else OK
        if n in fiche.controle.get('soudes', ()):          # carte électronique : pattes noyées dans leur soudure, pistes qui se rejoignent
            st = OK
        note('maillage', f'{n} sans auto-intersection', st,
             f'volume couvert deux fois : {sc.nombre_fr(100 * frac, 3)} % ; rayons incohérents : {r["rayons_faux"]} / {r["rayons"]}')
    interf = []
    noms = list(P)
    serres = {tuple(x) for x in fiche.controle['contacts_serres']}
    bb = {n: (P[n]['V'].min(0), P[n]['V'].max(0)) for n in noms}
    for a in range(len(noms)):
        for b in range(a + 1, len(noms)):
            A, B = noms[a], noms[b]
            if np.any(bb[A][1] < bb[B][0]) or np.any(bb[B][1] < bb[A][0]):
                continue
            v = recouvrement(I[A], I[B], gr[2])
            vmin = min(ray[A]['union'], ray[B]['union'])
            seuil = max(0.05, 0.002 * vmin)
            if v > seuil:
                declare = tuple(sorted((A, B))) in serres
                st = OK if declare else ECH if v > 0.01 * vmin else ATT
                interf.append((A, B, v, vmin, st, declare))
    for A, B, v, vmin, st, declare in interf:
        note('interférences', f'{A} / {B}', st, f'{sc.nombre_fr(v, 2)} mm³ en commun ({sc.nombre_fr(100 * v / max(vmin, 1e-9), 2)} % de la plus petite)'
             + (' : contact serré déclaré' if declare else ''))
    if not interf:
        note('interférences', 'entre pièces', OK, f'aucune ({len(noms)} pièces, rayons au pas de {sc.nombre_fr(gr[2], 3)} mm)')

    # ----- budget -----
    tot = 0
    for p in objets:
        if p['nom'] not in P:
            continue
        n = len(P[p['nom']]['F'])
        tot += n
        b = fiche.budget_de(p['base'])
        if n > b:
            note('budget', f'{p["nom"]}', ECH, f'{n} triangles > {b}')
    note('budget', 'total', OK if tot <= fiche.budget_total else ECH, f'{tot} triangles (budget {fiche.budget_total})')

    # ----- journal de construction -----
    if construction:
        for n, x in construction.get('pieces', {}).items():
            for e in x.get('booleens', []):
                if e.get('op') not in ('percer', 'unir'):
                    continue
                if not e.get('ok'):
                    note('construction', f'{n} : {e["op"]} {e.get("quoi", "")}', ECH,
                         f'{e.get("non_manifold")} arêtes ouvertes, {e.get("restes")} sommets restés dans l’outil ; ' + ' | '.join(e.get('tentatives', [])))
                elif e.get('sans_effet'):
                    note('construction', f'{n} : {e["op"]} {e.get("quoi", "")}', ATT, 'outil sans effet (mal placé ?)')
                elif e.get('essai'):
                    note('construction', f'{n} : {e["op"]} {e.get("quoi", "")}', OK, f'réussi à l’essai {e["essai"]} ({e["solveur"]}) après reprise')
    pieces = {n: {'triangles': len(P[n]['F']), 'volume': topo[n]['volume'], 'corps': topo[n]['corps'], 'rayons': ray[n],
                  'boite': [P[n]['V'].min(0).tolist(), P[n]['V'].max(0).tolist()]} for n in P}
    verdict = not any(s == ECH for _, _, s, _ in R)
    return {'verdict': verdict, 'resultats': R, 'pieces': pieces, 'interferences': interf, 'boite': boite, 'triangles': tot,
            'grille': gr[2]}


# =====================================================================================================================
# Rapport
def rapport_md(fiche, res, glb, construction=None):
    L = []
    idt = fiche.identite
    L.append(f'# Contrôle : {idt.get("titre")}')
    L.append('')
    L.append(f'Fiche : `{chemin_lisible(fiche.chemin)}` · modèle : `{os.path.basename(glb)}` · '
             f'{idt.get("fabricant")} {idt.get("reference")} ({idt.get("type")})')
    L.append('')
    n_e = sum(1 for r in res['resultats'] if r[2] == ECH)
    n_a = sum(1 for r in res['resultats'] if r[2] == ATT)
    L.append(f'**Verdict : {"OK" if res["verdict"] else "ÉCHEC"}** ({len(res["resultats"])} contrôles, {n_e} en échec, {n_a} à regarder). '
             'Les aperçus Cycles restent à regarder : un contrôle vert ne dit pas que la forme est juste.')
    L.append('')
    L.append('| Catégorie | Sujet | Statut | Détail |')
    L.append('|---|---|---|---|')
    ordre = {ECH: 0, ATT: 1, OK: 2}
    for cat, sujet, st, det in sorted(res['resultats'], key=lambda r: ordre[r[2]]):
        L.append(f'| {cat} | {sujet} | {st} | {str(det).replace("|", "/")} |')
    L.append('')
    L.append('## Cotes et sources')
    L.append('')
    for s in fiche.sources.values():
        L.append(f'- **[{s["id"]}]** {s["editeur"]}, « {s["titre"]} » ({s["nature"]})'
                 + (f', document {s["document"]}' if 'document' in s else '') + (f', {s["url"]}' if 'url' in s else '')
                 + (f', fichier `{s["fichier"]}`' if 'fichier' in s else '') + (f', consulté le {s["consulte"]}' if 'consulte' in s else ''))
    L.append('')
    L.append('| Cote | Valeur | Unité | Origine |')
    L.append('|---|---|---|---|')
    for n, d in fiche.cotes_info.items():
        orig = f'[{d["source"]}] {d.get("ou", "")}' if 'source' in d else f'déduite : {d["deduite"]}'
        expr = f' (= {d["expr"]})' if 'expr' in d else ''
        L.append(f'| `{n}` | {sc.nombre_fr(fiche.cotes[n], 4, significatifs=True)}{expr} | {d["unite"]} | {orig.replace("|", "/")} |')
    if fiche.coherence:
        L.append('')
        L.append('## Cohérence entre documents et calculs')
        L.append('')
        for c in fiche.coherence:
            L.append(f'- {c["titre"]} : `{c["expr_a"]}` = {sc.nombre_fr(c["a"], 4, significatifs=True)} contre `{c["expr_b"]}` = {sc.nombre_fr(c["b"], 4, significatifs=True)} '
                     f'-> {"OK" if c["ok"] else "ÉCHEC"}')
    L.append('')
    L.append('## Pièces')
    L.append('')
    L.append('| Pièce | Groupe | Matière | Animation | Triangles / budget | Corps | Volume (mm³) |')
    L.append('|---|---|---|---|---|---|---|')
    anim = {p['nom']: p['animation'] for p in fiche.pieces}
    for p in fiche.objets():
        x = res['pieces'].get(p['nom'])
        if not x:
            L.append(f'| {p["nom"]} | {p["groupe"]} | {p["matiere"]} | {anim[p["base"]]} | absente | | |')
            continue
        L.append(f'| {p["nom"]} | {p["groupe"]} | {p["matiere"]} | {anim[p["base"]]} | {x["triangles"]} / {fiche.budget_de(p["base"])} | '
                 f'{x["corps"]} | {sc.nombre_fr(x["volume"], 1)} |')
    L.append('')
    L.append(f'Total : {res.get("triangles", 0)} triangles (budget {fiche.budget_total}). Boîte de l’ensemble (mm) : '
             + ', '.join(f'{k} {sc.nombre_fr(v, 3)}' for k, v in (res.get('boite') or {}).items()))
    if construction:
        L.append('')
        L.append(f'Construction : Blender {construction.get("blender")}, {construction.get("duree_s")} s.')
    av = [a for a in fiche.avertissements]
    if av:
        L.append('')
        L.append('## Avertissements de la fiche')
        L.append('')
        L += [f'- {a}' for a in av]
    L.append('')
    return '\n'.join(L)


def comparer(glb_a, glb_b):
    """Pièces de même nom dans deux GLB : boîtes, triangles, volumes (texte)."""
    A, B = lire_glb(glb_a)['pieces'], lire_glb(glb_b)['pieces']
    L = ['| Pièce | Δ boîte max (mm) | Triangles A / B | Volume A / B (mm³) |', '|---|---|---|---|']
    for n in sorted(set(A) & set(B)):
        a, b = A[n], B[n]
        d = max(np.abs(a['V'].min(0) - b['V'].min(0)).max(), np.abs(a['V'].max(0) - b['V'].max(0)).max())
        va, vb = topologie(a['V'], a['F'])['volume'], topologie(b['V'], b['F'])['volume']
        L.append(f'| {n} | {sc.nombre_fr(d, 3)} | {len(a["F"])} / {len(b["F"])} | {sc.nombre_fr(va, 1)} / {sc.nombre_fr(vb, 1)} |')
    seuls = sorted(set(A) ^ set(B))
    if seuls:
        L.append('')
        L.append('Pièces d’un seul côté : ' + ', '.join(seuls))
    return '\n'.join(L)


def principal(argv=None):
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(errors='replace')
    ap = argparse.ArgumentParser(description='Contrôles automatiques d’un composant construit depuis sa fiche.')
    ap.add_argument('fiche')
    ap.add_argument('glb')
    ap.add_argument('--rapport', help='journal de construction (<nom>_construction.json)')
    ap.add_argument('--sortie', help='rapport Markdown (par défaut : <nom>_controle.md à côté du GLB)')
    ap.add_argument('--comparer', help='autre GLB : comparer les pièces de même nom')
    a = ap.parse_args(argv)
    MAT = table_matieres()
    fiche = sc.charger(a.fiche, MAT, strict=False)
    cons = json.load(open(a.rapport, encoding='utf-8')) if a.rapport and os.path.exists(a.rapport) else None
    res = controler(fiche, a.glb, cons, MAT)
    md = rapport_md(fiche, res, a.glb, cons)
    if a.comparer:
        md += '\n## Comparaison avec ' + os.path.basename(a.comparer) + '\n\n' + comparer(a.glb, a.comparer) + '\n'
    sortie = a.sortie or os.path.join(os.path.dirname(os.path.abspath(a.glb)), fiche.nom + '_controle.md')
    with open(sortie, 'w', encoding='utf-8', newline='\n') as f:
        f.write(md)
    for cat, sujet, st, det in res['resultats']:
        if st != OK:
            print(f'  {st:9} {cat} · {sujet} : {det}')
    print(f'contrôle : {"OK" if res["verdict"] else "ÉCHEC"} -> {sortie}')
    return 0 if res['verdict'] else 1


if __name__ == '__main__':
    sys.exit(principal())
