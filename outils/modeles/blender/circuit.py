"""Cartes électroniques des composants (forme « circuit » des fiches, voir spec_composant.py) : circuit imprimé, vernis épargne, pistes et vias, pastilles et
soudures, composants montés en surface aux cotes de leurs boîtiers normalisés, sérigraphie. Numpy seul : le module se charge dans Blender et dans outils/.venv.

Une carte est décrite une fois dans la fiche (« circuits ») : face des composants z, contours (bord puis trous), composants [boîtier, x, y, angle, repère, options].
Chaque matière en tire sa pièce : {"circuit": {"nom": "codeur", "partie": "etain"}}. Parties : PARTIES. Les pistes sont tracées ici : routage au pas de GR, à 45°,
sans croisement ; une liaison sans place finit sur un via. Le schéma n'est pas celui du fabricant (jamais publié) : c'est une implantation plausible.

Boîtiers : cotes nominales des dessins normalisés JEDEC (MS-012 pour SO, MO-153 pour TSSOP, MS-026 pour TQFP, TO-236 pour SOT-23) et des formats 0402 à 1206."""
import heapq
import math
import random

import numpy as np

PARTIES = ('ame', 'epargne', 'pistes', 'etain', 'noir', 'ceramique', 'serigraphie', 'prise')
GR, W_PISTE, JEU = 0.2, 0.2, 0.18                          # mm : pas du routage, largeur d'une piste, isolement
E_CU, E_VER = 0.035, 0.03                                  # cuivre de 35 µm (1 oz/ft²), vernis épargne
# genre, n (broches par rangée), pas, a (corps entre rangées), b (corps le long des rangées), h, portee (bout à bout des pattes), w, e (patte)
BOITIERS = {
    'TQFP32': ('qfp', 8, 0.8, 7, 7, 1.0, 9, 0.37, 0.15), 'TQFP44': ('qfp', 11, 0.8, 10, 10, 1.0, 12, 0.37, 0.15),
    'SO8': ('so', 4, 1.27, 3.9, 4.9, 1.5, 6.0, 0.41, 0.2), 'SO14': ('so', 7, 1.27, 3.9, 8.65, 1.5, 6.0, 0.41, 0.2),
    'TSSOP8': ('so', 4, 0.65, 4.4, 3.0, 0.95, 6.4, 0.24, 0.14), 'TSSOP16': ('so', 8, 0.65, 4.4, 5.0, 0.95, 6.4, 0.24, 0.14),
    'TSSOP20': ('so', 10, 0.65, 4.4, 6.5, 0.95, 6.4, 0.24, 0.14), 'SOT23': ('sot', 3, 0.95, 1.3, 2.9, 0.95, 2.4, 0.4, 0.12),
    # composants à deux bouts : longueur, largeur, hauteur, embout
    'R0402': ('r', 1.0, 0.5, 0.35, 0.2), 'C0402': ('c', 1.0, 0.5, 0.5, 0.25), 'R0603': ('r', 1.6, 0.8, 0.45, 0.3), 'C0603': ('c', 1.6, 0.8, 0.8, 0.35),
    'R0805': ('r', 2.0, 1.25, 0.5, 0.4), 'C0805': ('c', 2.0, 1.25, 1.0, 0.45), 'C1206': ('c', 3.2, 1.6, 1.4, 0.5), 'R1206': ('r', 3.2, 1.6, 0.55, 0.5),
    'TANTALE': ('mol', 3.2, 1.6, 1.6, 1.2), 'DIODE': ('mol', 2.7, 1.6, 1.1, 0.6), 'QUARTZ': ('quartz', 5.0, 3.2, 1.1, 1.1),
}
AUTRES = ('PRISE', 'PLOT', 'POINT', 'GOUTTE')             # connecteur {n, pas, L, l, h}, plage annulaire {r, trou}, point de test {r}, soudure d'un fil {r, h, fil}


# ----- solides fermés -----
def loft(R):
    """(V, F) d'un corps fermé par des anneaux de même nombre de points, du bas vers le haut (sens direct vu de dessus)."""
    n, m = len(R[0]), len(R)
    V = np.concatenate([np.asarray(r, float) for r in R] + [np.mean(np.asarray(R[0], float), 0)[None], np.mean(np.asarray(R[-1], float), 0)[None]])
    F = [(n * m, (j + 1) % n, j) for j in range(n)] + [(n * m + 1, (m - 1) * n + j, (m - 1) * n + (j + 1) % n) for j in range(n)]
    for i in range(m - 1):
        for j in range(n):
            k = (j + 1) % n
            F += [(i * n + j, i * n + k, (i + 1) * n + k), (i * n + j, (i + 1) * n + k, (i + 1) * n + j)]
    return V, F


def rect(cx, cy, a, b, z, c=0.0):
    """Anneau rectangulaire a × b centré en (cx, cy), coins coupés de c."""
    x, y, c = a / 2, b / 2, min(c, a / 2.2, b / 2.2)
    P = [(x, -y + c), (x, y - c), (x - c, y), (-x + c, y), (-x, y - c), (-x, -y + c), (-x + c, -y), (x - c, -y)] if c > 0 else [(x, -y), (x, y), (-x, y), (-x, -y)]
    return [(cx + p, cy + q, z) for p, q in P]


def cercle(cx, cy, r, z, n):
    t = np.arange(n) * 2 * math.pi / n
    return np.c_[cx + r * np.cos(t), cy + r * np.sin(t), np.full(n, float(z))]


def bande(P, e, w):
    """Ruban d'épaisseur e et de largeur w plié le long des points P (u, z) ; largeur le long de v."""
    P = np.asarray(P, float)
    T = np.gradient(P, axis=0)
    T[1:-1] = P[2:] - P[1:-1] + (P[1:-1] - P[:-2])
    T /= np.linalg.norm(T, axis=1)[:, None]
    N = np.c_[-T[:, 1], T[:, 0]] * e / 2
    R = [[(p[0] - n[0], -w / 2, p[1] - n[1]), (p[0] - n[0], w / 2, p[1] - n[1]), (p[0] + n[0], w / 2, p[1] + n[1]), (p[0] + n[0], -w / 2, p[1] + n[1])] for p, n in zip(P, N)]
    V, F = loft([r[::-1] for r in R])
    return V, F


def oriente(V, F):
    P = V[np.array(F)]
    return (V, F) if np.einsum('ij,ij->i', P[:, 0], np.cross(P[:, 1], P[:, 2])).sum() > 0 else (V, [f[::-1] for f in F])


def piste(P, w, z, e=E_CU):
    """Ruban de cuivre sous le vernis : dessus un peu plus étroit que le pied."""
    P = [np.asarray(p, float) for p in P]
    k = 1
    while k < len(P) - 1:                                                         # coude plus court que la piste, ou qui revient en arrière : le ruban se croiserait
        a, b = P[k] - P[k - 1], P[k + 1] - P[k]
        if min(np.hypot(*a), np.hypot(*b)) < 1.2 * w or a @ b < -0.1 * np.hypot(*a) * np.hypot(*b):
            P.pop(k)
        else:
            k += 1
    P = np.array(P)
    U = np.diff(P, axis=0)
    U /= np.linalg.norm(U, axis=1)[:, None]
    n = lambda u: np.array([-u[1], u[0]])
    R = []
    for i, p in enumerate(P):
        a, b = U[max(i - 1, 0)], U[min(i, len(U) - 1)]
        m = n(a) + n(b)
        m = m / max(m @ n(a), 0.6)                                                # onglet ; coupé court à un angle vif
        q = [(p + m * s, h) for s, h in ((-w / 2, z), (w / 2, z), (w / 2 - 0.04, z + e), (-w / 2 + 0.04, z + e))]
        R.append([(x[0], x[1], h) for x, h in q])
    return oriente(*loft(R))


class Circuit:
    """Carte résolue : d = {z, e, contours [[x, y]…], composants, textes, largeur_piste, routage, graine} (nombres), finesse 1 ou 2, police (lettres(texte) → contours)."""

    def __init__(self, d, finesse=1, police=None):
        self.d, self.fin, self.police = d, finesse, police
        self.z, self.e = d['z'], d['e']
        self.top = self.z + 0.0                                                   # dessus du vernis
        self.pastilles, self.sol, self.F = [], [], {p: [] for p in PARTIES}       # pastilles : (x, y, a, b, sortie (dx, dy), composant)
        self.boites = []                                                          # emprises (x0, x1, y0, y1) des corps, pastilles et textes
        for i, c in enumerate(d['composants']):
            self._composant(i, *(list(c) + ['', {}])[:6] if len(c) < 6 else c)
        self._textes()
        if d.get('routage', True):
            self._routage()
        for t in d.get('traces', []):
            self._add('pistes', *piste(t['points'], t.get('w', W_PISTE), self.top))
        for x, y in d.get('vias', []):
            self._via(x, y, 0.3)

    # ----- pièces -----
    def _add(self, partie, V, F, M=None):
        if M is not None:
            V = np.c_[V, np.ones(len(V))] @ np.asarray(M).T
            V = V[:, :3]
        self.F[partie].append({'type': 'maillage', 'V': np.asarray(V, float).tolist(), 'F': [tuple(int(k) for k in f) for f in F], 'M': None})

    def partie(self, nom):
        d = self.d
        if nom == 'ame':
            return [self._plaque(self.z - self.e + E_VER, self.z - E_VER)]
        if nom == 'epargne':
            return [self._plaque(self.z - self.e, self.z - self.e + E_VER), self._plaque(self.z - E_VER, self.z)]
        return self.F[nom]

    def _plaque(self, z0, z1):
        return {'type': 'prisme', 'contours': [{'type': 'points', 'points': [list(p) for p in c]} for c in self.d['contours']],
                'couches': [{'z': z0, 'chanfrein': None}, {'z': z1, 'chanfrein': None}], 'M': None}

    def _composant(self, i, genre, x, y, angle=0, repere='', o=None):
        o = o or {}
        a = math.radians(angle)
        ca, sa = round(math.cos(a), 9), round(math.sin(a), 9)
        M = np.array([[ca, -sa, 0, x], [sa, ca, 0, y], [0, 0, 1, self.top], [0, 0, 0, 1.0]])
        droit = angle % 180 == 0

        def pastille(u, v, pa, pb, du=0, dv=0, relie=True):                       # centre et cotes dans le repère du composant
            px, py = x + ca * u - sa * v, y + sa * u + ca * v
            A, B = (pa, pb) if droit else (pb, pa)
            if relie:
                self.pastilles.append((px, py, A, B, (ca * du - sa * dv, sa * du + ca * dv), i))
            self.boites.append((px - A / 2, px + A / 2, py - B / 2, py + B / 2))

        def emprise(la, lb):
            A, B = (la, lb) if droit else (lb, la)
            self.boites.append((x - A / 2, x + A / 2, y - B / 2, y + B / 2))

        def menisque(u, v, pa, pb, fu, fv, fa, fb, h, partie='etain'):            # soudure : de la pastille (pa × pb) au pied (fa × fb), creuse
            R = [rect(u, v, pa, pb, 0, 0.08), rect(u, v, pa - 0.04, pb - 0.04, 0.03, 0.08)]
            k = 0.62
            R.append(rect(u + (fu - u) * k, v + (fv - v) * k, pa + (fa - pa) * k, pb + (fb - pb) * k, 0.03 + (h - 0.03) * 0.3, 0.06))
            R.append(rect(fu, fv, fa, fb, h, 0.04))
            self._add(partie, *loft(R), M)

        def boite(la, lb, z0, z1, partie, u=0.0, v=0.0, depouille=0.0, c=0.05, plan=None):
            zm = plan if plan is not None else (z0 + z1) / 2
            R = [rect(u, v, la - depouille, lb - depouille, z0, c), rect(u, v, la, lb, zm, c)] if depouille else [rect(u, v, la, lb, z0, c)]
            b = min(0.06, (z1 - z0) / 4)
            R += [rect(u, v, la - depouille * 0.8, lb - depouille * 0.8, z1 - b, c), rect(u, v, la - depouille - 2 * b, lb - depouille - 2 * b, z1, c)]
            self._add(partie, *loft(R), M)

        marque = lambda t, h, zt, u=0.0, v=0.0, partie='serigraphie', tourne=0: self._ecrire(partie, t, h, [zt, zt + 0.012], (u, v), M, tourne)
        if genre in BOITIERS:
            g = BOITIERS[genre]
            k = g[0]
        elif genre in AUTRES:
            g, k = None, genre.lower()
        else:
            raise ValueError(f'circuit : boîtier « {genre} » inconnu ({", ".join([*BOITIERS, *AUTRES])})')
        if k in ('qfp', 'so', 'sot'):
            _, n, pas, la, lb, h, portee, w, e = g
            zb, zt, zm = 0.1, 0.1 + h, 0.1 + 0.48 * h
            boite(la, lb, zb, zt, 'noir', depouille=0.16, c=0.35 if k == 'qfp' else 0.06, plan=zm)
            emprise(la, lb)
            rangees = [(0, [(j - (n - 1) / 2) * pas for j in range(n)])]
            rangees.append((180, rangees[0][1]))
            if k == 'qfp':
                rangees += [(90, rangees[0][1]), (270, rangees[0][1])]
            if k == 'sot':
                rangees = [(0, [0.0]), (180, [-pas, pas])]
            l = (portee - la) / 2
            pied = min(0.6, 0.55 * l) if k == 'qfp' else 0.55 * l
            prof = [(-0.12, zm), (0.22 * l, zm), (0.34 * l, zm - 0.08), (l - pied - 0.02, e / 2 + 0.1), (l - pied + 0.08, e / 2 + 0.012), (l, e / 2 + 0.012)]
            for ang, V0 in rangees:
                r = math.radians(ang)
                cr, sr = round(math.cos(r), 9), round(math.sin(r), 9)
                demi = la / 2 if ang % 180 == 0 or k == 'qfp' else lb / 2
                for v in V0:
                    V, F = bande(prof, e, w)
                    V = np.c_[(V[:, 0] + demi) * cr - (V[:, 1] + v) * sr, (V[:, 0] + demi) * sr + (V[:, 1] + v) * cr, V[:, 2]]
                    self._add('etain', *oriente(V, F), M)
                    uc, uf = demi + l - pied / 2 + 0.08, demi + l - pied / 2
                    P = [(uc * cr - v * sr, uc * sr + v * cr), (uf * cr - v * sr, uf * sr + v * cr)]
                    pa, pb, fa, fb = pied + 0.5, w + 0.14, pied + 0.05, w + 0.03
                    if ang % 180:
                        pa, pb, fa, fb = pb, pa, fb, fa
                    menisque(*P[0], pa, pb, *P[1], fa, fb, 0.012 + 0.7 * e)
                    pastille(*P[0], pa, pb, cr, sr)
            if k != 'sot':
                zt += 0.002
                T = o.get('marque', [])
                hm = min(0.95, la / 5.5)
                for j, t in enumerate(T):                                        # marquage laser, lu dans le sens du corps (broche 1 en haut à gauche)
                    if k == 'qfp':
                        marque(t, hm, zt, 0, (len(T) / 2 - 0.5 - j) * 1.75 * hm)
                    else:
                        marque(t, hm, zt, -(len(T) / 2 - 0.5 - j) * 1.7 * hm, 0, tourne=90)
                self._add('serigraphie', *loft([cercle(-la / 2 + 0.75, lb / 2 - 0.75, 0.22, q, 10) for q in (zt, zt + 0.012)]), M)
        elif k in ('r', 'c'):
            _, L, l, h, t = g
            corps = L - 2 * t + 0.02
            boite(corps, l - 0.02, 0.03, h - (0.05 if k == 'r' else 0.02), 'serigraphie' if k == 'r' else 'ceramique', c=0.04)
            if k == 'r':
                boite(corps - 0.04, l - 0.1, h - 0.06, h - 0.01, 'noir', c=0.05)
                if o.get('marque') and l > 0.7 and self.fin > 1:
                    marque(o['marque'][0], 0.42 * l, h - 0.008)
            for s in (1, -1):
                boite(t, l, 0.02, h, 'etain', u=s * (L - t) / 2, c=0.06)
                menisque(s * (L / 2 + 0.05), 0, t + 0.6, l + 0.12, s * (L - t) / 2, 0, t + 0.04, l + 0.03, 0.55 * h)
                pastille(s * (L / 2 + 0.05), 0, t + 0.6, l + 0.12, s, 0)
            emprise(L, l)
        elif k == 'mol':                                                          # corps moulé, languettes repliées dessous (tantale, diode)
            _, L, l, h, w = g
            boite(L, l, 0.08, h, 'noir', depouille=0.12, c=0.08, plan=0.5 * h)
            self._add('serigraphie', *loft([rect(-L / 2 + 0.55, 0, 0.32, l - 0.2, q) for q in (h + 0.002, h + 0.012)]), M)
            if o.get('marque'):
                marque(o['marque'][0], 0.32 * l, h + 0.002, 0.3, 0)
            for s in (1, -1):
                V, F = bande([(L / 2 - 0.1, 0.48 * h), (L / 2 + 0.03, 0.48 * h), (L / 2 + 0.08, 0.4 * h), (L / 2 + 0.08, 0.14), (L / 2 + 0.02, 0.07), (L / 2 - 0.7, 0.07)], 0.12, w)
                if s < 0:
                    V = V * [-1, -1, 1]
                self._add('etain', *oriente(V, F), M)
                menisque(s * (L / 2 - 0.05), 0, 1.5, w + 0.3, s * (L / 2 - 0.25), 0, 0.75, w + 0.03, 0.35)
                pastille(s * (L / 2 - 0.05), 0, 1.5, w + 0.3, s, 0)
            emprise(L, l)
        elif k == 'quartz':
            _, L, l, h, w = g
            boite(L, l, 0.03, 0.55 * h, 'noir', c=0.25)
            boite(L - 0.35, l - 0.35, 0.55 * h, h, 'etain', c=0.4)
            if o.get('marque'):
                marque(o['marque'][0], 0.28 * l, h + 0.002, 0, 0, 'noir')
            for s in (1, -1):
                for v in (1, -1):
                    menisque(s * (L / 2 - 0.35), v * (l / 2 - 0.35), 1.5, 1.1, s * (L / 2 - 0.45), v * (l / 2 - 0.4), 1.0, 0.85, 0.25)
                    pastille(s * (L / 2 - 0.35), v * (l / 2 - 0.35), 1.5, 1.1, s, 0)
            emprise(L, l)
        elif k == 'prise':                                                        # embase couchée : ouverte vers +v, fiche engagée, pattes vers −v
            n, pas, L, l, h = int(o['n']), *(o[q] for q in ('pas', 'L', 'l', 'h'))
            t = 0.14 * h
            f = 0.01                                                                  # filet entre deux corps empilés : ils ne partagent pas leurs arêtes
            for u0, u1, v0, v1, z0, z1 in ((-L / 2, L / 2, -l / 2, l / 2, 0.05, t), (-L / 2, L / 2, -l / 2, -l / 2 + t * 1.3, t + f, h), (-L / 2, -L / 2 + t * 1.4, -l / 2 + t * 1.3 + f, l / 2, t + f, h),
                                           (L / 2 - t * 1.4, L / 2, -l / 2 + t * 1.3 + f, l / 2, t + f, h), (-L / 2 + t * 1.4 + f, -0.24 * L, -l / 2 + t * 1.3 + f, l / 2 - 0.6, h - t, h - f),
                                           (0.24 * L, L / 2 - t * 1.4 - f, -l / 2 + t * 1.3 + f, l / 2 - 0.6, h - t, h - f)):
                boite(u1 - u0, v1 - v0, z0, z1, 'prise', (u0 + u1) / 2, (v0 + v1) / 2, c=0.12)
            li = L - 2.8 * t - 0.24
            boite(li, l - 1.3 * t - 0.25, t + 0.06, h - t - 0.08, 'prise', 0, 0.65 * t + 0.42, c=0.1)          # fiche, un peu en retrait de l'embase
            for j in range(3):
                boite(0.34 * L, 0.22, h - t - 0.1, h - 0.45 * t, 'prise', 0, l / 2 - 0.35 - 0.5 * j, c=0.05)       # nervures du verrou
            for j in range(n):
                u = (j - (n - 1) / 2) * pas
                V, F = bande([(l / 2 - 0.1, 0.45 * h), (l / 2 + 0.25, 0.45 * h), (l / 2 + 0.42, 0.45 * h - 0.17), (l / 2 + 0.5, 0.14), (l / 2 + 0.6, 0.09), (l / 2 + 1.15, 0.09)], 0.15, 0.4)
                V = np.c_[u - V[:, 1], -V[:, 0], V[:, 2]]
                self._add('etain', *oriente(V, F), M)
                menisque(u, -l / 2 - 0.95, 0.65, 1.2, u, -l / 2 - 0.88, 0.45, 0.62, 0.15)
                pastille(u, -l / 2 - 0.95, 0.65, 1.2, 0, -1)
            for s in (1, -1):                                                     # pattes de maintien
                menisque(s * (L / 2 + 0.35), 0.1 * l, 1.3, 0.45 * l, s * (L / 2 + 0.05), 0.1 * l, 0.5, 0.38 * l, 0.3 * h)
                pastille(s * (L / 2 + 0.35), 0.1 * l, 1.3, 0.45 * l, s, 0, False)
            emprise(L, l)
        elif k == 'plot':                                                         # plage annulaire étamée (sous une tête de vis)
            r0, r1, n = o['trou'], o['r'], 24
            self._anneau('etain', x, y, r0, r1, 0.035, n)
            self.boites.append((x - r1, x + r1, y - r1, y + r1))
        elif k == 'point':
            r = o.get('r', 0.5)
            self._add('etain', *loft([cercle(0, 0, r, 0, 14), cercle(0, 0, r * 0.96, 0.03, 14)]), M)
            self.pastilles.append((x, y, 2 * r, 2 * r, (0, 1), i))
            self.boites.append((x - r, x + r, y - r, y + r))
        elif k == 'goutte':                                                       # soudure d'un fil traversant : cône creux, bout du fil au sommet
            r, h, f = o['r'], o['h'], o['fil']
            n, creux = (10, ((0.5, 0.3),)) if self.fin == 1 else (22, ((0.72, 0.12), (0.46, 0.28), (0.24, 0.5)))      # ménisque : (part de r − fil, part de la hauteur)
            self._add('etain', *loft([cercle(0, 0, r, 0, n), cercle(0, 0, 0.97 * r, 0.04, n), *(cercle(0, 0, f + (r - f) * a, b * h, n) for a, b in creux), cercle(0, 0, f * 1.25, 0.72 * h, n),
                                      cercle(0, 0, f, 0.8 * h, n), cercle(0, 0, f * 0.95, h, n)]), M)
            self.boites.append((x - r, x + r, y - r, y + r))
        if repere:
            self.sol.append((repere, x, y, i))

    def _anneau(self, partie, x, y, r0, r1, e, n):
        R = [cercle(x, y, r, self.top + q, n) for r, q in ((r0, 0), (r1, 0), (r1 - 0.02, e), (r0 + 0.02, e))]
        V = np.concatenate(R)
        F = [f for i in range(4) for j in range(n) for f in ((i * n + j, ((i + 1) % 4) * n + (j + 1) % n, i * n + (j + 1) % n)[::-1], (i * n + j, ((i + 1) % 4) * n + j, ((i + 1) % 4) * n + (j + 1) % n)[::-1])]
        self._add(partie, *oriente(V - [x, y, self.top], F), np.array([[1, 0, 0, x], [0, 1, 0, y], [0, 0, 1, self.top], [0, 0, 0, 1.0]]))

    def _via(self, x, y, r):
        self._anneau('pistes', x, y, 0.13, r, E_CU + 0.005, 10 if self.fin == 1 else 14)
        self._add('noir', *loft([cercle(x, y, 0.135, self.top + q, 8) for q in (0.0, 0.012)]))

    # ----- écritures -----
    def _ecrire(self, partie, t, h, z, centre, M=None, tourne=0):
        lettres, larg = self.police(t)
        e = h / 7
        a = math.radians(tourne)
        ca, sa = round(math.cos(a), 9), round(math.sin(a), 9)
        L = np.array([[ca * e, -sa * e, 0, centre[0] - (ca * larg - sa * 7) * e / 2], [sa * e, ca * e, 0, centre[1] - (sa * larg + ca * 7) * e / 2], [0, 0, 1, 0], [0, 0, 0, 1.0]])
        if M is not None:
            L = np.asarray(M) @ L
        for lettre in lettres:
            self.F[partie].append({'type': 'prisme', 'contours': [{'type': 'points', 'points': [list(p) for p in (dp(q, 0.12 if h < 1.6 else 0.03))]} for q in lettre],
                                   'couches': [{'z': z[0], 'chanfrein': None}, {'z': z[1], 'chanfrein': None}], 'M': L.tolist()})
        return larg * e

    def _dans(self, b, marge=0.35):
        """La boîte b (x0, x1, y0, y1) est sur la carte, à « marge » des bords et des trous."""
        P = np.array([(x, y) for x in np.linspace(b[0], b[1], 4) for y in np.linspace(b[2], b[3], 3)])
        return bool(np.all(champ(P, self.d['contours']) > marge))

    def _textes(self):
        """Repères des composants, à l'endroit, à la première place libre à côté du composant ; un repère sans place n'est pas imprimé. Textes libres de la fiche."""
        z = [self.top, self.top + 0.02]
        for t in self.d.get('textes', []):
            la = self._ecrire('serigraphie', t['t'], t['h'], z, t['centre'], None, t.get('angle', 0))
            a, b = (la, t['h']) if t.get('angle', 0) % 180 == 0 else (t['h'], la)
            x, y = t['centre']
            self.boites.append((x - a / 2, x + a / 2, y - b / 2, y + b / 2))
        h = self.d.get('h_repere', 0.95)
        for r, x, y, i in self.sol:
            la = self.police(r)[1] * h / 7
            B = [b for p in self.pastilles if p[5] == i for b in [(p[0] - p[2] / 2, p[0] + p[2] / 2, p[1] - p[3] / 2, p[1] + p[3] / 2)]] or [(x, x, y, y)]
            x0, x1, y0, y1 = min(b[0] for b in B), max(b[1] for b in B), min(b[2] for b in B), max(b[3] for b in B)
            for cx, cy, tr in ((x, y1 + 0.3 + h / 2, 0), (x, y0 - 0.3 - h / 2, 0), (x1 + 0.3 + la / 2, y, 0), (x0 - 0.3 - la / 2, y, 0), (x1 + 0.3 + h / 2, y, 90), (x0 - 0.3 - h / 2, y, 90)):
                a, b = (la, h) if not tr else (h, la)
                q = (cx - a / 2 - 0.12, cx + a / 2 + 0.12, cy - b / 2 - 0.12, cy + b / 2 + 0.12)
                if self._dans(q) and not any(q[0] < o[1] and o[0] < q[1] and q[2] < o[3] and o[2] < q[3] for o in self.boites):
                    self._ecrire('serigraphie', r, h, z, (cx, cy), None, tr)
                    self.boites.append(q)
                    break

    # ----- pistes -----
    def _routage(self):
        P, C = self.pastilles, [np.asarray(c, float) for c in self.d['contours']]
        w = self.d.get('largeur_piste', W_PISTE)
        o = C[0].min(0) - 1
        nx, ny = (int(math.ceil(q)) + 1 for q in (C[0].max(0) + 1 - o) / GR)
        X, Y = np.meshgrid(o[0] + np.arange(nx) * GR, o[1] + np.arange(ny) * GR, indexing='ij')
        libre = (champ(np.c_[X.ravel(), Y.ravel()], self.d['contours']) > 0.5 + w / 2).reshape(nx, ny)
        occ = np.where(libre, 0, 1000).astype(int)
        marge = JEU + w / 2

        def disque(x, y, a, b, m):                                                # cellules à moins de m du rectangle a × b
            dx, dy = np.maximum(np.abs(X - x) - a / 2, 0), np.maximum(np.abs(Y - y) - b / 2, 0)
            return dx * dx + dy * dy < m * m
        Z = [disque(*p[:4], marge) for p in P]
        for q in Z:
            occ += q
        for i, c in enumerate(self.d['composants']):
            if c[0] in ('PLOT', 'GOUTTE'):
                r = c[5]['r'] if len(c) > 5 else 0
                occ += disque(c[1], c[2], 0, 0, r + marge)
        cel = lambda x, y: (int(round((x - o[0]) / GR)), int(round((y - o[1]) / GR)))
        xy = lambda c: (o[0] + c[0] * GR, o[1] + c[1] * GR)
        sortie = lambda p: cel(p[0] + p[4][0] * (p[2] / 2 + 0.25), p[1] + p[4][1] * (p[3] / 2 + 0.25))
        VOIS = [(1, 0, 1), (-1, 0, 1), (0, 1, 1), (0, -1, 1), (1, 1, 1.4142), (1, -1, 1.4142), (-1, 1, 1.4142), (-1, -1, 1.4142)]
        pris = set()

        def cherche(a, but, estime, lim):
            """Plus court chemin de la cellule a à but(cellule), par les cellules libres ; un changement de direction coûte."""
            if not (0 <= a[0] < nx and 0 <= a[1] < ny) or O[a[0]][a[1]] > 0:
                return None
            T, D, vu = [(estime(a), 0.0, a, None)], {a: 0.0}, {}
            while T and len(vu) < lim:
                _, g, c, d = heapq.heappop(T)
                if c in vu:
                    continue
                vu[c] = d
                if but(c, g):
                    ch = [c]
                    while vu[c] is not None:
                        c = (c[0] - VOIS[vu[c]][0], c[1] - VOIS[vu[c]][1])
                        ch.append(c)
                    return ch[::-1]
                for k, (i, j, l) in enumerate(VOIS):
                    v = (c[0] + i, c[1] + j)
                    if v in vu or not (0 <= v[0] < nx and 0 <= v[1] < ny) or O[v[0]][v[1]] > 0:
                        continue
                    q = g + l + (0.35 if d is not None and k != d else 0)
                    if q < D.get(v, 1e9):
                        D[v] = q
                        heapq.heappush(T, (q + estime(v), q, v, k))
            return None

        def pose(pt, ch, fin=None):
            bord = lambda p: (p[0] + p[4][0] * p[2] * 0.4, p[1] + p[4][1] * p[3] * 0.4)
            Q = [bord(pt)] + [xy(c) for c in ch] + ([bord(fin)] if fin else [])
            Q = [q for i, q in enumerate(Q) if not i or math.dist(q, Q[i - 1]) > 0.02]
            Q = [q for i, q in enumerate(Q) if i in (0, len(Q) - 1) or abs((q[0] - Q[i - 1][0]) * (Q[i + 1][1] - q[1]) - (q[1] - Q[i - 1][1]) * (Q[i + 1][0] - q[0])) > 1e-6]
            self._add('pistes', *piste(Q, w, self.top))
            for c in ch:
                x, y = xy(c)
                occ[disque(x, y, 0, 0, w / 2 + marge)] += 1
        # liaisons : chaque broche va à la plus proche broche libre d'un autre composant ; une sur trois (masse, alimentation) descend à un via
        alea = random.Random(self.d.get('graine', 7))
        ordre = sorted(range(len(P)), key=lambda i: (P[i][5], i))
        couples = []
        for i in ordre:
            for j in ordre:
                if P[j][5] > P[i][5] and math.dist(P[i][:2], P[j][:2]) < self.d.get('portee', 16):
                    couples.append((math.dist(P[i][:2], P[j][:2]) + 2.5 * alea.random(), i, j))
        couples.sort()
        liens, compte = [], {}
        for _, i, j in couples:
            c = (P[i][5], P[j][5])
            if i in pris or j in pris or compte.get(c, 0) >= 4 or alea.random() < 0.3:
                continue
            pris |= {i, j}
            compte[c] = compte.get(c, 0) + 1
            liens.append((i, j))
        restent = [i for i in ordre if i not in pris]
        for i, j in liens:
            occ -= Z[i].astype(int) + Z[j]
            O = occ.tolist()
            b = sortie(P[j])
            ch = cherche(sortie(P[i]), lambda c, g: c == b, lambda c: max(abs(c[0] - b[0]), abs(c[1] - b[1])) + 0.41 * min(abs(c[0] - b[0]), abs(c[1] - b[1])), 9000)
            occ += Z[i].astype(int) + Z[j]
            if ch:
                pose(P[i], ch, P[j])
            else:
                restent += [i, j]
        rv = 0.3
        for i in restent:
            large = occ + sum(disque(q[0], q[1], q[2], q[3], marge + 0.25) for q in P if q is not P[i] and math.dist(q[:2], P[i][:2]) < 6)
            occ -= Z[i]
            O = occ.tolist()
            loin = 4 + 7 * alea.random()
            ch = cherche(sortie(P[i]), lambda c, g: g >= loin and large[c] == 0 and occ[max(c[0] - 1, 0):c[0] + 2, max(c[1] - 1, 0):c[1] + 2].max() == 0, lambda c: 0, 900)
            occ += Z[i]
            if ch:
                pose(P[i], ch)
                x, y = xy(ch[-1])
                occ[disque(x, y, 0, 0, rv + marge)] += 1
                self._via(x, y, rv)


def champ(P, contours):
    """Distance signée (> 0 : sur la carte) de points au bord et aux trous."""
    P, D, dedans = np.asarray(P, float), np.full(len(P), 1e9), None
    for k, c in enumerate(contours):
        A = np.asarray(c, float)
        B = np.roll(A, -1, 0)
        ici = np.zeros(len(P), bool)
        for a, b in zip(A, B):
            u = b - a
            t = np.clip(((P - a) @ u) / max(u @ u, 1e-12), 0, 1)
            D = np.minimum(D, np.linalg.norm(P - a - t[:, None] * u, axis=1))
            if a[1] != b[1]:
                ici ^= ((a[1] > P[:, 1]) != (b[1] > P[:, 1])) & (P[:, 0] < (b[0] - a[0]) * (P[:, 1] - a[1]) / (b[1] - a[1]) + a[0])
        dedans = ici if k == 0 else dedans & ~ici
    return np.where(dedans, D, -D)


def dp(Q, tol):
    """Contour fermé simplifié (Douglas et Peucker), au moins quatre points."""
    Q = [tuple(q) for q in Q]
    n = len(Q)
    if n < 6:
        return Q
    j = max(range(n), key=lambda i: math.dist(Q[0], Q[i]))

    def simp(L):
        a, b = np.array(L[0]), np.array(L[-1])
        u = b - a
        l = np.linalg.norm(u)
        d = [abs(u[0] * (p[1] - a[1]) - u[1] * (p[0] - a[0])) / l for p in L[1:-1]]
        if not d or max(d) < tol:
            return [L[0], L[-1]]
        k = d.index(max(d)) + 1
        return simp(L[:k + 1])[:-1] + simp(L[k:])
    R = simp(Q[:j + 1])[:-1] + simp(Q[j:] + Q[:1])[:-1]
    return R if len(R) >= 4 else Q
