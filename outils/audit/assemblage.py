"""Audit d'assemblage d'un robot : ce qui se touche, ce qui se traverse, ce qui ne tient à rien, ce qui tourne et à quel rapport.

    outils/.venv/Scripts/python.exe outils/audit/assemblage.py <dossier de extraire_assemblage.py> [--contact 0.06] [--jeu 1.0] [--penetration 0.02]

Lit pieces.json et geometrie.bin (repère du robot, mm, posture de référence, vue non éclatée) et écrit assemblage.json dans le même dossier :
  unites   : chaque pièce que l'inspecteur laisse choisir (nom, organe, axe, segment, triangles, maillage fermé ou non, volume, boîte) ;
  paires   : pour deux pièces voisines, l'aire en contact (faces à moins de --contact mm l'une de l'autre), l'aire de l'une qui est DANS l'autre
             (à plus de --penetration mm sous sa surface) et la profondeur, et le plus petit jeu mesuré le long des normales (jusqu'à --jeu mm) ;
  mouvement : pour chaque articulation avancée seule d'un pas, la rotation (degrés) et la translation (mm) de chaque pièce par rapport au segment
             qui la porte.
Mesure par lancer de rayons (embree) depuis des points répartis sur les faces de chaque pièce, le long de la normale sortante. « Dans l'autre » :
parité des intersections le long de deux directions, pour une pièce fermée seulement. Une face plane posée sur une face plane, un arbre dans son alésage sont des contacts ; une
vis dont la tige est dans la matière d'un carter sans trou est une pénétration (le trou n'est pas modélisé).
"""
import argparse
import json
import os
import sys

import numpy as np
import trimesh

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')


def charger(dossier):
    with open(os.path.join(dossier, 'pieces.json'), encoding='utf-8') as f:
        D = json.load(f)
    G = np.fromfile(os.path.join(dossier, 'geometrie.bin'), dtype=np.float32).reshape(-1, 3, 3)
    return D, G


def nom_unite(m, rang=None):
    o = m['organe']
    if o:
        axe = f'J{o["axe"] + 1}' if o['axe'] is not None else '-'
        return f'{o["modele"]}@{axe}/{m["piece"] or m["base"] or m["fiche"]}'
    return f'seg{m["seg"]}/{m["fiche"]}' + (f'#{rang}' if rang else '')


class Unite:
    """Une pièce : maillage soudé, points de mesure sur ses faces (centres de petits triangles, normale sortante, aire portée)."""

    def __init__(self, uid, mailles, G, pas=2.5, soudure=4):
        self.id, self.mailles = uid, mailles
        T = np.concatenate([G[m['debut']:m['debut'] + m['triangles']] for m in mailles]).astype(np.float64)
        V, inv = np.unique(np.round(T.reshape(-1, 3), soudure), axis=0, return_inverse=True)
        F = inv.reshape(-1, 3)
        F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
        A = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), axis=1)
        _, n = np.unique(A, axis=0, return_counts=True)
        self.ferme = bool(len(F)) and bool((n == 2).all())
        self.bords = int((n != 2).sum())
        # jonctions en T (arêtes recoupées d'un seul côté par le raffinement de l'occlusion) : la surface reste close, la parité des rayons vaut
        self.clos = bool(len(F)) and self.bords <= 0.05 * len(n)
        c0 = V.mean(0) if len(V) else np.zeros(3)
        a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
        self.volume = float(np.einsum('ij,ij->i', a - c0, np.cross(b - c0, c - c0)).sum() / 6)
        if self.clos and self.volume < 0:                                           # copie en miroir : faces retournées
            F = F[:, ::-1]; a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; self.volume = -self.volume
        self.mesh = trimesh.Trimesh(V, F, process=False)
        self.lo, self.hi = V.min(0), V.max(0)
        N = np.cross(b - a, c - a)
        aire = np.linalg.norm(N, axis=1) / 2
        ok = aire > 1e-9
        a, b, c, N, aire = a[ok], b[ok], c[ok], N[ok] / (2 * aire[ok, None]), aire[ok]
        self.aire = float(aire.sum())
        # points de mesure : s(s+1)/2 points par triangle, s selon sa plus grande arête (un point tous les « pas » mm environ)
        L = np.maximum.reduce([np.linalg.norm(b - a, axis=1), np.linalg.norm(c - b, axis=1), np.linalg.norm(a - c, axis=1)])
        S = np.clip(np.ceil(L / pas), 1, 10).astype(int)
        P, NN, W = [], [], []
        for s in np.unique(S):
            k = S == s
            ij = [(i, j) for i in range(s) for j in range(s - i)]
            for i, j in ij:
                u, v = (i + 1 / 3) / s, (j + 1 / 3) / s
                P.append(a[k] + u * (b[k] - a[k]) + v * (c[k] - a[k])); NN.append(N[k]); W.append(aire[k] / len(ij))
        self.P, self.N, self.W = (np.concatenate(P), np.concatenate(NN), np.concatenate(W)) if P else (np.zeros((0, 3)), np.zeros((0, 3)), np.zeros(0))


OBLIQUE = np.array([0.3713907, 0.5570860, 0.7427814])


def mesurer(A, B, contact, jeu, penetration):
    """Faces de A vues depuis B : aire en contact, aire dans B, profondeur, plus petit jeu. None si A n'a aucun point près de B."""
    k = np.all((A.P >= B.lo - jeu) & (A.P <= B.hi + jeu), axis=1)
    if not k.any():
        return None
    P, N, W = A.P[k], A.N[k], A.W[k]
    dedans = np.zeros(len(P), bool)
    if B.clos:
        dedans = B.mesh.contains(P - penetration * N)                                # la matière de A, juste sous sa face, est dans B
        if dedans.any():
            # contre-épreuve : parité le long d'une direction oblique. Un rayon qui rase une arête ou longe une face de B (tête de vis posée au bord
            # d'un trou, faces coplanaires) fausse une parité, rarement les deux.
            O = (P - penetration * N)[dedans]
            _, idx, _ = B.mesh.ray.intersects_location(O, np.tile(OBLIQUE, (len(O), 1)), multiple_hits=True)
            dedans[np.flatnonzero(dedans)[np.bincount(idx, minlength=len(O)) % 2 == 0]] = False
    r = {'contact': 0.0, 'dedans': 0.0, 'profondeur': 0.0, 'jeu': None}
    dehors = ~dedans
    if dehors.any():
        O = P[dehors] - contact * N[dehors]                                         # départ sous la face : une face de B confondue avec elle est vue
        loc, idx, _ = B.mesh.ray.intersects_location(O, N[dehors], multiple_hits=False)
        if len(idx):
            t = np.linalg.norm(loc - O[idx], axis=1) - contact
            pres = t <= jeu
            if pres.any():
                r['jeu'] = float(max(0.0, t[pres].min()))
                r['contact'] = float(W[dehors][idx][t <= contact].sum())
    if dedans.any():
        O = P[dedans] - penetration * N[dedans]
        prof = np.full(len(O), 5.0)                                                 # au-delà de 5 mm : « noyé »
        for d in (N[dedans], -N[dedans]):
            loc, idx, _ = B.mesh.ray.intersects_location(O, d, multiple_hits=False)
            if len(idx):
                prof[idx] = np.minimum(prof[idx], np.linalg.norm(loc - O[idx], axis=1) + penetration)
        r['dedans'] = float(W[dedans].sum())
        r['profondeur'] = float(prof.max())
        r['profondeur_mediane'] = float(np.median(prof))
    return r


def rotation(D):
    """Angle (degrés, signé selon l'axe dont la plus grande composante est positive), axe et translation d'un déplacement 4 × 4."""
    R = D[:3, :3]
    s = np.cbrt(np.linalg.det(R))
    R = R / s if abs(s) > 1e-9 else R
    c = np.clip((np.trace(R) - 1) / 2, -1, 1)
    a = np.degrees(np.arccos(c))
    ax = np.array([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]])
    n = np.linalg.norm(ax)
    if n < 1e-9:
        return 0.0 if a < 90 else 180.0, [0, 0, 0], D[:3, 3].tolist()
    ax = ax / n
    if ax[np.argmax(np.abs(ax))] < 0:
        ax, a = -ax, -a
    return float(a), ax.round(4).tolist(), D[:3, 3].tolist()


def mouvements(D):
    """Pour chaque articulation : déplacement de chaque maille relativement au segment qui la porte (première maille sans organe du segment)."""
    M = [np.array(m['matrices']).reshape(-1, 4, 4).transpose(0, 2, 1) for m in D['mailles']]          # three.js : matrices par colonnes
    porteur = {}
    for k, m in enumerate(D['mailles']):
        if not m['organe'] and m['seg'] not in porteur and m['fiche'] not in ('cable', 'marquage', 'piece'):
            porteur[m['seg']] = k
    inv0 = [np.linalg.inv(m[0]) for m in M]
    out = []
    for j in range(len(D['articulations'])):
        ref_inv = {seg: np.linalg.inv(M[p][j + 1] @ inv0[p]) for seg, p in porteur.items()}
        ident = np.eye(4)
        L = []
        for k, m in enumerate(D['mailles']):
            dep = M[k][j + 1] @ inv0[k]
            a, ax, t = rotation(ref_inv.get(m['seg'], ident) @ dep)
            a0, _, t0 = rotation(dep)
            L.append({'k': k, 'angle': round(a, 5), 'axe': ax, 'glisse': round(float(np.linalg.norm(t)) if abs(a) < 1e-6 else 0.0, 4),
                      'angle_abs': round(a0, 5), 'trans_abs': round(float(np.linalg.norm(t0)), 4)})
        out.append(L)
    return out


def principal(argv=None):
    ap = argparse.ArgumentParser(description='Audit d’assemblage : contacts, pénétrations, pièces qui flottent, mouvements.')
    ap.add_argument('dossier')
    ap.add_argument('--contact', type=float, default=0.06, help='deux faces à moins de cette distance se touchent (mm)')
    ap.add_argument('--jeu', type=float, default=1.0, help='portée de la mesure des jeux (mm)')
    ap.add_argument('--penetration', type=float, default=0.02, help='profondeur à partir de laquelle une face est « dans » l’autre pièce (mm)')
    a = ap.parse_args(argv)
    D, G = charger(a.dossier)
    par_unite = {}
    for m in D['mailles']:
        if m['fiche'] != 'marquage' and m['triangles']:
            par_unite.setdefault(m['unite'], []).append(m)
    U = [u for u in (Unite(uid, L, G) for uid, L in par_unite.items()) if len(u.P)]          # une pièce sans aire (triangles dégénérés) ne se mesure pas
    vus = {}
    for u in U:
        n = nom_unite(u.mailles[0])
        vus[n] = vus.get(n, 0) + 1
        u.nom = n if vus[n] == 1 else f'{n}#{vus[n]}'
    print(f'{D["robot"]} : {len(U)} pièces, {sum(len(u.mesh.faces) for u in U)} triangles, {sum(len(u.P) for u in U)} points de mesure ; '
          f'{sum(not u.ferme for u in U)} pièces à jonctions en T, dont {sum(not u.clos for u in U)} ouvertes')
    paires = []
    for i, A in enumerate(U):
        for j, B in enumerate(U):
            if i == j or np.any(A.lo > B.hi + a.jeu) or np.any(B.lo > A.hi + a.jeu):
                continue
            r = mesurer(A, B, a.contact, a.jeu, a.penetration)
            if r and (r['jeu'] is not None or r['dedans'] > 0):
                paires.append(dict(a=A.id, b=B.id, **{k: (round(v, 4) if isinstance(v, float) else v) for k, v in r.items()}))
        if i % 40 == 0:
            print(f'  {i} / {len(U)}', flush=True)
    S = {'robot': D['robot'], 'source': D.get('source'), 'q0': D['q0'], 'articulations': D['articulations'],
         'reglages': {'contact': a.contact, 'jeu': a.jeu, 'penetration': a.penetration},
         'unites': [{'id': u.id, 'nom': u.nom, 'fiche': u.mailles[0]['fiche'], 'seg': u.mailles[0]['seg'], 'organe': u.mailles[0]['organe'],
                     'cat': u.mailles[0]['cat'], 'mailles': [m['k'] for m in u.mailles], 'triangles': int(len(u.mesh.faces)), 'ferme': u.ferme, 'clos': u.clos,
                     'bords': u.bords, 'volume': round(u.volume, 2), 'aire': round(u.aire, 2), 'lo': u.lo.round(2).tolist(), 'hi': u.hi.round(2).tolist()}
                    for u in U],
         'paires': paires, 'mouvement': mouvements(D)}
    with open(os.path.join(a.dossier, 'assemblage.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(S, f, ensure_ascii=False)
        f.write('\n')
    print(f'{len(paires)} mesures entre pièces voisines → {os.path.join(a.dossier, "assemblage.json")}')
    return 0


if __name__ == '__main__':
    sys.exit(principal())
