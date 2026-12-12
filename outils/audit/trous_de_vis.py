"""Relève, sur une mesure d'assemblage, les vis dont la tige est dans la matière d'une pièce sans trou, et écrit de quoi percer ces trous.

    outils/.venv/Scripts/python.exe outils/audit/trous_de_vis.py <dossier mesuré> [<dossier>…] [--ecrire [--ajouter]]

Pour chaque paire « pièce × vis » en pénétration (assemblage.json), chaque vis (composante connexe de la pièce de vis) est réduite à sa tige :
axe (un des trois axes de la pièce percée), point sous la tête, sens (de la tête vers la pointe), rayon, longueur, rayon de la tête. Les cotes sont rendues dans
le repère de la maille percée (celui de son groupe dans le modèle). Ne sont gardées que les pièces de CIBLES : les groupes de fonderie que
faire_atelier_glb.py sait percer (percer_trous_vis). --ecrire : met à jour outils/modeles/trous_vis.json, lu par faire_atelier_glb.py
(le relevé du robot est remplacé ; avec --ajouter, les trous de la mesure s'ajoutent à ceux du relevé). PASSAGE : vis qui traversent avec du jeu.
Les vis obliques (ni x, ni y, ni z de la pièce) sont signalées et laissées.
"""
import json
import os
import re
import sys

import numpy as np

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')

ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(os.path.dirname(ICI), 'modeles', 'trous_vis.json')
# fiche de la pièce percée → groupe du modèle (faire_atelier_glb.py, GROUPES_SITE)
CIBLES = {'scara': {'scara_capot_j1': 'capot_j1', 'scara_bras1': 'bras1', 'scara_coffret': 'coffret', 'scara_plaque_ar': 'plaque_ar', 'scara_fut': 'socle',
                    'scara_carter_j2': 'couvercle_j2', 'scara_embase': 'seg0'},
          'r3': {'r3_capot_j1': 'capot_j1', 'r3_bras1': 'bras1', 'r3_coffret': 'coffret', 'r3_plaque_ar': 'plaque_ar', 'r3_fut': 'socle',
                 'r3_carter_j2': 'couvercle_j2', 'scara_embase': 'seg0'}}
# Trous de passage : la vis ne se visse pas dans la pièce, elle la traverse avec du jeu (fiche de la vis → rayon du trou). Semelle du SR-3iA : quatre trous φ 9
# débouchants pour les M8 (FANUC B-84024EN, fig. 1.2 (a)) ; 3R (DÉDUIT : le SR-3iA × 0,75 donnerait φ 6,75) : φ 6,6, le trou de passage moyen d'une M6 (ISO 273).
PASSAGE = {'scara_vis_semelle': 4.5, 'r3_vis_semelle': 3.3}
VIS = re.compile(r'(^|_)(vis|goupille)(_|$)')


def composantes(T):
    """Triangles (n, 3, 3) → listes d'indices de triangles, par composante connexe (sommets soudés au centième)."""
    V, inv = np.unique(np.round(T.reshape(-1, 3), 2), axis=0, return_inverse=True)
    F = inv.reshape(-1, 3)
    parent = np.arange(len(V))

    def racine(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i
    for a, b, c in F:
        ra, rb, rc = racine(a), racine(b), racine(c)
        parent[rb] = ra
        parent[rc] = ra
    r = np.array([racine(i) for i in F[:, 0]])
    C = [np.flatnonzero(r == k) for k in np.unique(r)]
    # la tête et la tige d'une vis sont parfois deux solides : les morceaux dont les boîtes se touchent (à 0,6 mm) n'en font qu'un
    B = [(T[c].reshape(-1, 3).min(0) - 0.3, T[c].reshape(-1, 3).max(0) + 0.3) for c in C]
    g = list(range(len(C)))
    for i in range(len(C)):
        for j in range(i):
            if np.all(B[i][0] <= B[j][1]) and np.all(B[j][0] <= B[i][1]):
                a, b = g[i], g[j]
                g = [a if x == b else x for x in g]
    return [np.concatenate([C[i] for i in range(len(C)) if g[i] == k]) for k in sorted(set(g))]


def tige(P):
    """Sommets d'une vis (repère de la pièce percée) → (axe, sens, point sous la tête, rayon, longueur) ou None si elle est oblique."""
    c = P.mean(0)
    _, _, vt = np.linalg.svd(P - c, full_matrices=False)
    d = vt[0]
    axe = int(np.argmax(np.abs(d)))
    if abs(d[axe]) < 0.995:
        return None
    t = P[:, axe]
    autres = [k for k in range(3) if k != axe]
    centre = np.array([(P[:, k].min() + P[:, k].max()) / 2 for k in autres])
    rho = np.hypot(P[:, autres[0]] - centre[0], P[:, autres[1]] - centre[1])
    milieu = (t.min() + t.max()) / 2
    tete_haut = rho[t > milieu].max() >= rho[t <= milieu].max()                     # la tête est le bout le plus large
    cote = (t <= milieu) if tete_haut else (t > milieu)
    r = float(rho[cote].max())                                                      # le plus grand rayon du côté de la pointe : celui de la tige (congés et chanfreins dessous)
    large = rho > 1.25 * r
    if large.any():
        sous_tete = float(t[large].min() if tete_haut else t[large].max())
    else:
        sous_tete = float(t.max() if tete_haut else t.min())
    pointe = float(t.min() if tete_haut else t.max())
    p = np.zeros(3)
    p[axe] = sous_tete
    p[autres[0]], p[autres[1]] = centre
    return axe, (-1 if tete_haut else 1), p, r, abs(pointe - sous_tete), float(rho.max())


def relever(dossier):
    with open(os.path.join(dossier, 'pieces.json'), encoding='utf-8') as f:
        D = json.load(f)
    with open(os.path.join(dossier, 'assemblage.json'), encoding='utf-8') as f:
        S = json.load(f)
    G = np.fromfile(os.path.join(dossier, 'geometrie.bin'), dtype=np.float32).reshape(-1, 3, 3)
    robot, U, M = S['robot'], {u['id']: u for u in S['unites']}, D['mailles']
    cibles, out, vus = CIBLES.get(robot, {}), {}, set()
    for p in S['paires']:
        a, b = U[p['a']], U[p['b']]
        if p['dedans'] <= 1 or p['profondeur'] <= 0.3:
            continue
        for piece, vis in ((a, b), (b, a)):
            est_vis = lambda u: bool(VIS.search(u['fiche'] or '') or VIS.search(u['nom'].split('/')[-1].split('#')[0]))
            if not est_vis(vis) or est_vis(piece) or (piece['id'], vis['id']) in vus:
                continue
            vus.add((piece['id'], vis['id']))
            g = cibles.get(piece['fiche'])
            if not g:
                print(f'  hors des groupes percés : {piece["nom"]} × {vis["nom"]} ({p["dedans"]:.0f} mm²)')
                continue
            m0 = M[piece['mailles'][0]]
            inv = np.linalg.inv(np.array(m0['matrices'][0]).reshape(4, 4).T)         # monde → repère de la maille percée
            lo, hi = np.array(piece['lo']) - 1, np.array(piece['hi']) + 1
            T = np.concatenate([G[M[k]['debut']:M[k]['debut'] + M[k]['triangles']] for k in vis['mailles']]).astype(float)
            for c in composantes(T):
                W = T[c].reshape(-1, 3)
                if np.any(W.max(0) < lo) or np.any(W.min(0) > hi):
                    continue
                r = tige(W @ inv[:3, :3].T + inv[:3, 3])
                if r is None:
                    print(f'  vis oblique laissée : {vis["nom"]} dans {piece["nom"]}')
                    continue
                axe, sens, pt, ray, lon, tete = r
                ray = PASSAGE.get(vis['fiche'], ray)
                out.setdefault(g, []).append([round(float(x), 2) for x in pt] + [axe, sens, round(ray, 2), round(lon, 2), vis['fiche'] or vis['nom'].split('/')[-1], round(tete, 2)])
    for g in out:
        out[g] = sorted({json.dumps(t) for t in out[g]})
        out[g] = [json.loads(t) for t in out[g]]
    return robot, out


def principal(a):
    ecrire = '--ecrire' in a
    tout = {}
    if ecrire and os.path.exists(SORTIE):
        with open(SORTIE, encoding='utf-8') as f:
            tout = json.load(f)
    for d in [x for x in a if not x.startswith('--')]:
        robot, out = relever(d)
        if '--ajouter' in a:                                                # mesure prise après un premier perçage : les trous déjà percés n'y sont plus, ceux du relevé sont gardés
            for g, L in tout.get(robot, {}).items():
                out[g] = [json.loads(t) for t in sorted({json.dumps(t) for t in L + out.get(g, [])})]
        tout[robot] = out
        print(f'{robot} : ' + ', '.join(f'{g} {len(L)} trous' for g, L in out.items()))
        for g, L in out.items():
            for t in L:
                print(f'    {g:14s} ({t[0]:8.2f}, {t[1]:8.2f}, {t[2]:8.2f}) axe {"xyz"[t[3]]} sens {t[4]:+d} r {t[5]:.2f} longueur {t[6]:.2f}  {t[7]}')
    if ecrire:
        with open(SORTIE, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(tout, f, ensure_ascii=False, indent=1, sort_keys=True)
            f.write('\n')
        print('→', SORTIE)


if __name__ == '__main__':
    principal(sys.argv[1:])
