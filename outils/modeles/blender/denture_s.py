"""Denture « S » du réducteur harmonique (profil de Harmonic Drive Systems), calculée en crémaillère puis enroulée sur la roue.
Module sans Blender (numpy seul) : reducteur_harmonique.py s'en sert dans Blender, outils/modeles/test_organes.py le contrôle.

Sources : brevets Harmonic Drive Systems US 4 823 638 A (S. Ishikawa, 1989) et US 7 694 607 B2 (S. Ishikawa, N. Takizawa, 2010).
  - Trajectoire d'une dent de la flexspline par rapport à la couronne, en crémaillère, en unités m·n (fibre neutre ovalisée de
    κ·m·n au grand axe) : x = ½(η − κ sin η), y = κ(1 − cos η) (η = 2φ, φ angle compté du grand axe ; y vers l'axe de la roue).
  - Têtes des dents : homothéties de rapport λ de cette trajectoire (US 4 823 638 : λ = ½), pour η₀ ≤ η ≤ π, η₀ = acos(1/κ) :
      couronne   x = ½{(1 − λ)π + λ(η − κ sin η)},                     y = κ{2 − λ(1 + cos η)}
      flexspline x = ½{η₀ − κ sin η₀ + (1 − λ)(π − η + κ sin η)},      y = κ{1 + (1 − λ)(1 + cos η)} − 1
    (US 7 694 607, éq. 5 et 6). Ici κ = 1, λ = ½, η₀ = 0 : les deux têtes se raccordent à mi-hauteur (y = 1), où le flanc est
    radial (angle de pression nul), et finissent en sommet arrondi.
  - Pieds : laissés libres par le brevet de 1989 tant qu'il n'y a pas d'interférence. On prend l'empreinte de la tête de l'autre
    roue au plus profond de l'engrènement (au grand axe), creusée d'un jeu au fond [déduit] : la dent a la forme d'un S (tête
    convexe, pied concave).
Écarts voulus, [déduits] et signalés : jeu de denture (dents amincies de « jeu » mm au primitif, comme le modèle d'avant) ;
dépouille de tête (« relief », en modules) qui laisse un peu d'air entre les sommets au petit axe, où κ = 1 les ferait se toucher.
Enroulement : l'abscisse de crémaillère devient un angle (arc au primitif), y un rayon (mi-hauteur au rayon primitif m·N/2).
"""
import math

import numpy as np

TAU = 2 * math.pi


def onde(r, t, a, rn):
    """Anneau à fibre neutre inextensible (rayon rn), ovalisé de a au grand axe (θ = 0) : position (x, y) et rotation β du point
    de matière au repos (r, t). Même loi que meca_blender.anneau_souple et l'atelier (src/inspecteur/meca.js, mecaOnde)."""
    c2, s2 = np.cos(2 * t), np.sin(2 * t)
    b = 1.5 * a / rn * s2
    R, s = r + a * c2, -0.5 * a * s2 + (r - rn) * b
    return R * np.cos(t) - s * np.sin(t), R * np.sin(t) + s * np.cos(t), b


def demi_flanc(k=10):
    """Demi-largeur d'une dent de la flexspline (et du creux de la couronne qui la reçoit) en fonction de la profondeur y, en unités
    m·n, sans jeu : du sommet (x = 0, y = 0) à mi-hauteur (π/4, 1) par la tête de la flexspline, puis jusqu'au centre du creux
    (π/2, 2) par l'empreinte de la tête de la couronne. Rend (tête, pied) : deux tableaux (k × 2) de (x, y)."""
    e = np.linspace(math.pi, 0, k)                                   # tête de la flexspline, du sommet vers la mi-hauteur
    tete = np.c_[0.25 * (math.pi - e + np.sin(e)), 0.5 * (1 + np.cos(e))]
    e = np.linspace(0, math.pi, k)                                   # tête de la couronne, de la mi-hauteur vers son sommet
    pied = np.c_[0.25 * (math.pi + e - np.sin(e)), 0.5 * (3 - np.cos(e))]
    return tete, pied


def demi(m, cote, jeu=0.0, fond=0.12, relief=0.08, k=7):
    """Demi-largeur de la « bosse » du contour de profil() selon la profondeur y (unités m·n), du sommet de la bosse à son pied :
    dent de la flexspline ('ext', y de « relief » à 2 + fond) ou creux de la couronne ('int', y de −fond à 2 − relief).
    Rend un tableau (n × 2) de (x, y), y croissant ; jeu en mm, fond et relief en modules."""
    tete, pied = demi_flanc(k)
    dj = jeu / (2 * m)
    if cote == 'ext':                                    # dent de la flexspline : y = 0 au sommet, 2 + fond au fond du creux
        pied = pied.copy()
        pied[:, 1] = 1 + (pied[:, 1] - 1) * (1 + fond)
        D = np.r_[tete, pied[1:]]
        D[:, 0] = np.clip(D[:, 0] - dj, 0, math.pi / 2)
        y0, y1 = relief, 2 + fond
    else:                                                # creux de la couronne : y = −fond au fond, 2 au sommet des dents
        tete = tete.copy()
        tete[:, 1] = 1 - (1 - tete[:, 1]) * (1 + fond)
        D = np.r_[tete, pied[1:]]
        D[:, 0] = np.clip(D[:, 0] + dj, 0, math.pi / 2)
        y0, y1 = -fond, 2 - relief
    # dépouille de tête : la dent s'arrête à y = relief (flexspline) ou y = 2 − relief (couronne), sommet plat à cette hauteur
    garde = (D[:, 1] >= y0 - 1e-9) & (D[:, 1] <= y1 + 1e-9)
    xs = np.interp([y0, y1], D[:, 1], D[:, 0])
    D = np.r_[[[xs[0], y0]], D[garde], [[xs[1], y1]]]
    return D[np.r_[True, np.any(np.abs(np.diff(D, axis=0)) > 1e-9, axis=1)]]


def _enrouler(N, m, c, X, Y):
    """Coordonnées de crémaillère (x, y) d'une dent ou d'un creux centré sur l'angle c → points (x, y) de la roue."""
    rp = m * N / 2
    a = c + np.asarray(X) * 2 / N                         # arc au primitif : x·m / rp = 2x / N
    r = rp + m * (1 - np.asarray(Y))                      # mi-hauteur (y = 1) au rayon primitif
    return np.c_[r * np.cos(a), r * np.sin(a)]


def profil(N, m, cote, jeu=0.0, fond=0.12, relief=0.08, k=7, phase=0.0):
    """Contour fermé (sens direct) d'une roue à denture S, N dents de module m (n = 1, κ = 1).
    cote 'ext' : flexspline, dents tournées vers l'extérieur, une dent centrée sur « phase » ; 'int' : trou de la couronne (ses
    « bosses » sont les creux de la couronne, un creux centré sur « phase »). jeu : amincissement de chaque dent au primitif (mm) ;
    fond : jeu au fond des creux (modules) ; relief : dépouille de tête (modules)."""
    D = demi(m, cote, jeu, fond, relief, k)
    un = np.r_[(D * [-1, 1])[::-1], D[1:] if D[0, 0] < 1e-9 else D]           # du centre du creux (x = −π/2) au suivant
    un = un[:-1]                                                              # le dernier point est le premier de la bosse suivante
    return np.concatenate([_enrouler(N, m, phase + i * TAU / N, un[:, 0], un[:, 1]) for i in range(N)])


def graisse(N, m, cote, niveau, jeu=0.0, fond=0.12, k=7, phase=0.0, na=4):
    """Graisse au fond de chaque creux de la denture (« remplir la denture ») : liste de N contours fermés, chacun l'empreinte du
    creux sur « niveau » modules de profondeur, fermée par un arc concentrique. 'int' : creux de la couronne (centrés sur phase +
    i·2π/N) ; 'ext' : creux de la flexspline (entre deux dents, centrés sur phase + (i + ½)·2π/N)."""
    D = demi(m, cote, jeu, fond, 0.0, k)
    if cote == 'int':                                     # mur du creux : x = ± D(y), du fond (y = −fond) au niveau
        yg = -fond + niveau
        P = D[D[:, 1] < yg - 1e-9]
        P = np.r_[P, [[np.interp(yg, D[:, 1], D[:, 0]), yg]]]
        xg = P[-1, 0]
        haut = np.c_[np.linspace(xg, -xg, na)[1:-1], np.full(na - 2, yg)]
        C = np.r_[P, haut, (P * [-1, 1])[::-1]]
        centre = lambda i: phase + i * TAU / N
    else:                                                 # creux entre deux dents : murs x = ±(π/2 − D(y)), du niveau au fond (2 + fond)
        yg = 2 + fond - niveau
        P = D[D[:, 1] > yg + 1e-9]
        P = np.r_[[[np.interp(yg, D[:, 1], D[:, 0]), yg]], P]
        P = np.c_[math.pi / 2 - P[:, 0], P[:, 1]]          # demi-largeur du creux, du niveau au fond
        xg = P[0, 0]
        haut = np.c_[np.linspace(xg, -xg, na)[1:-1], np.full(na - 2, yg)]
        C = np.r_[P[::-1], haut, (P * [-1, 1])[:-1]]      # fond, mur droit en montant, arc du niveau, mur gauche en descendant
        centre = lambda i: phase + (i + 0.5) * TAU / N
    C = C[np.r_[True, np.any(np.abs(np.diff(C, axis=0)) > 1e-9, axis=1)]]
    return [_enrouler(N, m, centre(i), C[:, 0], C[:, 1]) for i in range(N)]


def ondulation(graine, theta, z=0.0):
    """Bruit lisse et périodique en theta, reproductible, entre −1 et 1 : épaisseur irrégulière d'une graisse étalée à la spatule."""
    rng = np.random.RandomState(graine)
    s = 0.0
    for k, a in ((2, 0.3), (5, 0.25), (9, 0.25), (17, 0.2), (31, 0.2)):
        s = s + a * np.cos(k * np.asarray(theta) + rng.uniform(0, TAU) + rng.uniform(1.5, 4) * np.asarray(z))
    return np.clip(s, -1, 1)


def graisse_film(N, m, cote, niveau, z0, z1, irregulier=0.75, graine=1, jeu=0.0, fond=0.12, k=7, phase=0.0, na=4, nz=3):
    """Film de graisse irrégulier au fond des creux : même empreinte que graisse(), mais son niveau varie d'un creux à l'autre et le long
    de la dent (de niveau·(1 − irregulier) à niveau·(1 + irregulier)), s'amincit aux deux bouts et remonte le long des flancs (ménisque).
    → (V, F) d'un maillage fermé, un cordon par creux."""
    D = demi(m, cote, jeu, fond, 0.0, k)
    n_mur, V, F = 4, [], []
    rampe = np.linspace(0, 1, na + 2)[1:-1]
    for i in range(N):
        c = phase + (i if cote == 'int' else i + 0.5) * TAU / N
        base = len(V)
        for j in range(nz):
            t = j / (nz - 1)
            h = niveau * (1 + irregulier * float(ondulation(graine, i * TAU / N, 2.2 * t))) * (0.75 + t * (1 - t))
            if cote == 'int':
                y = -fond + h * np.linspace(0, 1, n_mur)
                x = np.interp(y, D[:, 1], D[:, 0])
                creux = -0.3 * h
            else:
                y = 2 + fond - h * np.linspace(0, 1, n_mur)
                x = math.pi / 2 - np.interp(y, D[:, 1], D[:, 0])
                creux = 0.3 * h
            x = np.maximum(x, 1e-3)
            u = 1 - 2 * rampe                              # surface : ménisque creux au milieu
            X = np.r_[x, x[-1] * u, -x[::-1]]
            Y = np.r_[y, y[-1] + creux * (1 - u * u), y[::-1]]
            P = _enrouler(N, m, c, X, Y)
            z = z0 + (z1 - z0) * t
            V += [(float(a), float(b), z) for a, b in P]
        n = 2 * n_mur + na
        a = np.array(V[base:base + n])[:, :2]
        sens = np.sum(a[:, 0] * np.roll(a[:, 1], -1) - a[:, 1] * np.roll(a[:, 0], -1)) > 0
        faces = [tuple(range(n - 1, -1, -1)), tuple(range((nz - 1) * n, nz * n))]
        faces += [(j * n + p, j * n + (p + 1) % n, (j + 1) * n + (p + 1) % n, (j + 1) * n + p) for j in range(nz - 1) for p in range(n)]
        F += [tuple(base + q for q in (f if sens else f[::-1])) for f in faces]
    return np.array(V), F


def graisse_bourrelet(R, l, z_base, z_surface, creux, irregulier=0.4, graine=1, n=144, na=7):
    """Graisse bourrée dans un roulement, entre deux bagues : anneau de demi-largeur l autour du rayon R, de z_base à une surface irrégulière
    (z_surface au milieu, creux de plus le long des bagues : ménisque ; ± irregulier·creux de bosses et de manques). → (V, F) fermé."""
    s = math.copysign(1.0, z_surface - z_base)
    u = np.linspace(-1, 1, na)
    V, F, k = [], [], na + 2
    for i in range(n):
        t = i * TAU / n
        z = z_surface + s * creux * (u * u + irregulier * (ondulation(graine, t) + 0.6 * np.cos(2.2 * u + 3 * float(ondulation(graine + 1, t)))))
        z = z if s > 0 else np.minimum(z, z_base - 0.05 * creux)
        z = np.maximum(z, z_base + 0.05 * creux) if s > 0 else z
        for r, h in [(R - l, z_base), *zip(R + l * u, z), (R + l, z_base)]:
            V.append((r * math.cos(t), r * math.sin(t), float(h)))
    for i in range(n):
        a, b = i * k, (i + 1) % n * k
        for p in range(k):
            q = (p + 1) % k
            f = (a + p, b + p, b + q, a + q)
            F.append(f if s < 0 else f[::-1])
    return np.array(V), F


def rayons(N, m, cote, fond=0.12, relief=0.08):
    """(rayon du sommet des dents, rayon du fond des creux) du contour de profil()."""
    rp = m * N / 2
    if cote == 'ext':
        return rp + m * (1 - relief), rp - m * (1 + fond)
    return rp - m * (1 - relief), rp + m * (1 + fond)
