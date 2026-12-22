"""Cartes de matières « photo » : états de surface calculés (aucune photo, aucune image du web), pour le rendu haute définition.

Chaque carte est un carré raccordable de N × N pixels qui couvre une surface réelle connue (tuile, en mm) et porte quatre grandeurs :
  R, G : pente de la surface dh/dx, dh/dy (sans unité), codée sur ± smax ;
  B    : hauteur, dépôt ou masque, selon la carte (colonne « b » de CARTES) ;
  A    : écart de rugosité (0,5 : aucun).
Les pentes sont physiques : elles viennent des paramètres d'usinage (avance, rayon de bec), de tailles de grain ou d'épaisseurs
relevés dans la documentation (docs/MATIERES_PHOTO.md, colonne « source »). La même carte donne donc la strie qu'on voit de près et,
de loin, la rugosité et son sens : la variance de pente que le filtrage de la texture efface à chaque niveau de mip est relevée ici
(« perte ») et rendue à la rugosité par le nuanceur (Olano et Baker, LEAN mapping, I3D 2010 ; ici la surface est stationnaire, une
seule valeur par niveau suffit).

Fichiers : une image grise WebP par carte, quatre quadrants (R | G / B | A). En gris, le WebP garde toute la définition (la couleur y
est stockée au quart) ; la page recompose les quatre canaux (src/app/09_matieres_photo.js).

    outils/.venv/Scripts/python.exe outils/modeles/matieres_photo.py                 # tout : glb_site/matieres/ (site) et glb_atelier/matieres.bin (autonome)
    outils/.venv/Scripts/python.exe outils/modeles/matieres_photo.py --seules tour,fil --planche captures/…   # refait ces cartes, planche de contrôle

numpy et Pillow seulement. Déterministe : mêmes graines, mêmes octets.
"""
import argparse, heapq, io, json, math, os, sys, time
import numpy as np
from PIL import Image, ImageDraw, ImageFont

RACINE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SITE = os.path.join(RACINE, 'glb_site', 'matieres')
AUTONOME = os.path.join(RACINE, 'glb_atelier', 'matieres.bin')
N = 2048                                                                  # pixels de côté (site) ; autonome : NA
NA = 512


# ---------- outils sur des champs périodiques ----------
class Champ:
    """Champs périodiques N × N ; x : colonnes, y : lignes ; lx, ly : tuile en mm."""
    def __init__(s, nom, lx, ly, n=N):
        s.n, s.lx, s.ly = n, lx, ly
        s.rng = np.random.default_rng([ord(c) for c in nom] + [20261221])
        f = np.fft.fftfreq(n) * n
        s.fx, s.fy = np.meshgrid(np.fft.rfftfreq(n) * n / lx, f / ly)     # cycles par mm
        s.X, s.Y = np.meshgrid((np.arange(n) + 0.5) * lx / n, (np.arange(n) + 0.5) * ly / n)

    def filtre(s, h, H):
        return np.fft.irfft2(np.fft.rfft2(h) * H, s=(s.n, s.n)).astype(np.float32)

    def bruit(s, H):
        """Bruit gaussien de spectre d'amplitude H(fx, fy), écart type 1, moyenne nulle."""
        w = s.rng.standard_normal((s.n, s.n)); H = np.array(H, dtype=np.float64); H[0, 0] = 0
        b = s.filtre(w, H); return b / b.std()

    def bande(s, l1, l2, p=0.0, ax=1.0, ay=1.0):
        """Bruit dont les longueurs d'onde vont de l1 à l2 (mm), amplitude en f^-p ; ax, ay : étirement (> 1 : motif allongé) selon x, selon y."""
        f = np.hypot(s.fx * ax, s.fy * ay); g = np.maximum(f, 1e-9)
        return s.bruit(np.exp(-(g * l1) ** 4) * (1 - np.exp(-(g * l2) ** 4)) * g ** -p)

    def flou(s, h, lx, ly=None):
        ly = lx if ly is None else ly                                      # écarts types en mm
        return s.filtre(h, np.exp(-2 * np.pi ** 2 * ((s.fx * lx) ** 2 + (s.fy * ly) ** 2)))

    def pentes(s, h):
        """Pentes (sans unité) d'une hauteur h en mm, par différences centrées périodiques."""
        dx, dy = s.lx / s.n, s.ly / s.n
        return (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * dx), (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * dy)

    def poser(s, h, cx, cy, r, f, mode):
        """Pose un motif rond périodique : f(ρ²/r²) sur le disque de rayon r (mm), combiné par « mode » (np.minimum, np.maximum, np.add)."""
        n, px, py = s.n, s.lx / s.n, s.ly / s.n
        i0, i1, j0, j1 = math.floor((cx - r) / px), math.ceil((cx + r) / px), math.floor((cy - r) / py), math.ceil((cy + r) / py)
        I, J = np.arange(i0, i1 + 1), np.arange(j0, j1 + 1)
        q = (((I + 0.5) * px - cx) ** 2)[None, :] + (((J + 0.5) * py - cy) ** 2)[:, None]; q /= r * r
        ix = np.ix_(J % n, I % n); z = h[ix]; h[ix] = np.where(q < 1, mode(z, f(q)), z)


def etale(a, bas=0.5, haut=99.5):
    """Ramène un champ entre 0 et 1 (centiles)."""
    u, v = np.percentile(a[::4, ::4], [bas, haut]); return np.clip((a - u) / (v - u), 0, 1)


def lisse(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def demi(x):
    """Rugosité : écart en ± 1 → 0 à 1, centré sur 0,5."""
    return np.clip(0.5 + 0.5 * x, 0, 1)


# ---------- les cartes ----------
def tour():
    """Tournage de finition : x le long du profil (avance), y autour de la pièce. Avance 0,125 mm, bec r = 0,8 mm : sillons paraboliques de
    profondeur f² / 8 r ≈ 2,4 µm. L'usure du bec laisse la même empreinte dans chaque sillon ; le copeau arrache par endroits."""
    c = Champ('tour', 8.0, 48.0); f, r = 0.125, 0.8; k = 64
    pas = (c.X / f) % 1.0; num = np.floor(c.X / f).astype(int) % k; x = (pas - 0.5) * f
    dz = c.rng.normal(0, 0.00025, k); dec = c.rng.normal(0, 0.04, k)
    ond = c.bande(3, 40, 1, 40, 1) * 0.00010                              # vibration lente, autour de la pièce
    h = (x + dec[num] * f * 0.25) ** 2 / (2 * r) + dz[num] + ond
    # empreinte du bec, commune à tous les sillons, qui évolue lentement d'un sillon à l'autre
    m = c.n // k; emp = np.stack([np.convolve(c.rng.standard_normal(m * 3), np.hanning(q) / np.hanning(q).sum(), 'same')[m:2 * m] for q in (4, 7, 11)])
    p = np.interp((pas * m).ravel(), np.arange(m), (emp[0] * 0.5 + emp[1] * 0.9 + emp[2] * 1.2)).reshape(pas.shape) * 0.00030
    h += p * (1 + 0.35 * c.bande(1, 60, 0.5, 1, 1))
    fin = c.bande(0.010, 0.12, 0.3, 1, 70) * 0.00014                    # traînées d'arrachement, longues dans le sens de coupe
    h += fin
    bourre = np.exp(-((np.abs(pas - 0.5) - 0.5) / 0.07) ** 2) * np.maximum(0, c.bande(0.1, 3, 0.4, 1, 2)) * 0.0006      # bourrelet refoulé sur la crête
    h += bourre
    sx, sy = c.pentes(h)
    ray = c.bande(0.12, 3, 0.5, 1, 25)
    return c, sx, sy, etale(h), demi(0.45 * ray + 0.25 * c.bande(0.03, 0.5, 0, 1, 40))


def rectif():
    """Rectification : traits de grains d'abrasif, parallèles, de quelques microns de large et de quelques millimètres de long (sens y)."""
    c = Champ('rectif', 5.0, 40.0)
    a = c.bande(0.005, 0.05, 0.4, 1, 260); b = c.bande(0.02, 0.4, 0.4, 1, 110)
    h = -(np.abs(a) ** 1.6) * 0.00016 - np.maximum(0, b) ** 1.5 * 0.00034 + c.bande(0.3, 4, 0.5, 1, 20) * 0.0002
    sx, sy = c.pentes(h)
    return c, sx, sy, etale(h), demi(0.5 * c.bande(0.1, 3, 0.5, 1, 30))


def fraise():
    """Surfaçage à la fraise : arcs du passage des dents (fraise de Ø 50 mm, avance 0,16 mm par dent, quatre dents pas tout à fait à la
    même hauteur), et retour de la fraise derrière la coupe (arcs croisés, plus faibles). Une tuile = une passe de 32 mm."""
    c = Champ('fraise', 32.0, 32.0); R, f = 25.0, 0.16; px = c.ly / c.n
    arc = np.sqrt(R * R - (c.X - 16.0) ** 2) - np.sqrt(R * R - 256.0)

    def rouler(a, d):                                                      # décale chaque colonne de d(x) mm, avec interpolation, périodique
        s_ = d[0] / px; i = np.floor(s_).astype(int); t = s_ - i; L = np.arange(c.n)[:, None]; K = np.arange(c.n)[None, :]
        return a[(L + i) % c.n, K] * (1 - t) + a[(L + i + 1) % c.n, K] * t
    nb = round(c.ly / f); dents = c.rng.normal(0, 0.0004, 4)
    v = c.Y / f; num = np.floor(v).astype(int) % nb; q = v % 1.0
    prof = lambda q: 0.0022 * (q ** 2.2) + 0.0006 * lisse(0.0, 0.12, 0.12 - q)      # plaquette : plat de planage puis talon
    base = prof(q) + dents[num % 4] + c.rng.normal(0, 0.00015, nb)[num] + c.bande(0.03, 0.4, 0.3, 45, 1) * 0.00026
    ret = prof(1 - q) * 0.5 + c.bande(0.03, 0.4, 0.3, 45, 1) * 0.00018
    h1, h2 = rouler(base, arc), rouler(ret, -arc)
    pas = 1 - lisse(0, 0.35, np.minimum(c.X, 32 - c.X))                    # raccord entre deux passes : une arête de un à deux microns
    h = h1 + h2 * (0.55 + 0.35 * c.bande(4, 32, 1)) + 0.0012 * pas + c.bande(2, 20, 1) * 0.0004
    h = c.flou(h, 0.008); sx, sy = c.pentes(h)
    return c, sx, sy, etale(h), demi(0.35 * rouler(c.bande(0.2, 4, 0.5, 30, 1), arc) + 0.2 * c.bande(1, 16, 0.5))


def bille():
    """Microbillage : empreintes de billes de 50 à 150 µm qui se recouvrent, pentes d'environ 10°."""
    c = Champ('bille', 8.0, 8.0); h = np.zeros((c.n, c.n), np.float32)
    for d in np.sort(c.rng.uniform(0.04, 0.13, 26000))[::-1]:
        x, y = c.rng.uniform(0, 8, 2); r = d / 2; p = r * c.rng.uniform(0.10, 0.22)
        i, j = int(y / 8 * c.n), int(x / 8 * c.n); z0 = h[i, j] * 0.72
        c.poser(h, x, y, r, lambda q: z0 - p * (1 - q), np.minimum)
    h -= h.mean(); h = c.flou(h, 0.0035) + c.bande(0.3, 4, 1) * 0.002 + c.bande(0.008, 0.03) * 0.00025
    sx, sy = c.pentes(h)
    return c, sx, sy, etale(h), demi(0.35 * c.bande(0.05, 1, 0.3))


def fonderie():
    """Peau de fonderie (sable ou coquille grenaillée) : grain de 0,2 à 0,5 mm, bosses molles de quelques millimètres, piqûres rares."""
    c = Champ('fonderie', 48.0, 48.0)
    g = c.bande(0.16, 0.7, 0.4); h = 0.010 * (np.tanh(1.1 * g) + 0.35 * g) + 0.011 * c.bande(0.7, 4, 1) + 0.03 * c.bande(5, 40, 1.4) + 0.0016 * c.bande(0.06, 0.16)
    for _ in range(110):
        x, y = c.rng.uniform(0, 48, 2); r = c.rng.gamma(3, 0.07) + 0.08; p = 0.25 * r; c.poser(h, x, y, r, lambda q: -p * (1 - q) ** 2, np.add)
    sx, sy = c.pentes(h)
    return c, sx, sy, etale(c.flou(h, 0.05) - c.flou(h, 1.2)), demi(0.4 * c.bande(0.2, 3, 0.3) + 0.3 * c.bande(4, 30, 0.6))


def orange():
    """Peau d'orange d'une peinture : ondes courtes (0,3 à 1,2 mm) et longues (1,2 à 12 mm), pentes de l'ordre du demi-degré ; grains de
    poussière pris dans le film."""
    c = Champ('orange', 64.0, 64.0)
    h = 0.00035 * c.bande(0.35, 1.2, 0.3) + 0.0022 * c.bande(1.2, 5, 0.4) + 0.0050 * c.bande(5, 14, 0.6)
    for _ in range(70):
        x, y = c.rng.uniform(0, 64, 2); r = c.rng.uniform(0.12, 0.35); p = 0.05 * r; c.poser(h, x, y, r, lambda q: p * (1 - q) ** 2, np.add)
    sx, sy = c.pentes(h)
    return c, sx, sy, etale(h), demi(0.35 * c.bande(1, 12, 0.6) + 0.2 * c.bande(0.1, 0.6))


def poudre():
    """Peinture à grain fin (« texturée ») des carters de moteur : bossettes de 0,15 à 0,4 mm, 10 à 20 µm de haut, coalescées."""
    c = Champ('poudre', 16.0, 16.0)
    g = c.bande(0.13, 0.42, 0.2); h = 0.012 * np.log1p(np.exp(2.2 * (g - 0.1))) + 0.0025 * c.bande(0.05, 0.13) + 0.004 * c.bande(0.6, 4, 0.6) + 0.0004 * c.bande(0.018, 0.05)
    sx, sy = c.pentes(h)
    return c, sx, sy, etale(h), demi(0.35 * c.bande(0.08, 0.6, 0.2) + 0.2 * c.bande(1, 8, 0.6))


def plastique():
    """Plastique injecté dans un moule étincelé (VDI 3400, environ réf. 27) : relief en bosses, l'inverse des cratères du moule ; brillance
    qui varie avec l'écoulement."""
    c = Champ('plastique', 12.0, 12.0); h = np.zeros((c.n, c.n), np.float32)
    for d in np.sort(c.rng.uniform(0.035, 0.12, 30000))[::-1]:
        x, y = c.rng.uniform(0, 12, 2); r = d / 2; p = r * c.rng.uniform(0.06, 0.15); i, j = int(y / 12 * c.n), int(x / 12 * c.n); z0 = h[i, j] * 0.7
        c.poser(h, x, y, r, lambda q: z0 + p * (1 - q), np.maximum)
    h -= h.mean(); h = c.flou(h, 0.005) + 0.0012 * c.bande(0.4, 4, 1)
    sx, sy = c.pentes(h)
    return c, sx, sy, etale(h), demi(0.35 * c.bande(0.1, 1, 0.3) + 0.3 * c.bande(1.2, 8, 0.6, 1, 3))


def elastomere():
    """Élastomère moulé : surface mate très fine, lignes d'écoulement, voile clair (efflorescence, talc de démoulage) dans B."""
    c = Champ('elastomere', 24.0, 24.0)
    h = 0.0010 * c.bande(0.024, 0.09) + 0.0022 * c.bande(0.09, 0.5, 0.4) + 0.0030 * c.bande(0.5, 5, 0.8, 1, 5) + 0.0004 * np.abs(c.bande(0.04, 0.2, 0, 1, 25))
    for _ in range(260):
        x, y = c.rng.uniform(0, 24, 2); r = c.rng.uniform(0.04, 0.16); p = 0.2 * r * c.rng.choice([-1, 1]); c.poser(h, x, y, r, lambda q: p * (1 - q) ** 2, np.add)
    sx, sy = c.pentes(h); v = c.bande(1.5, 16, 0.9) + 0.5 * c.bande(0.15, 1.5, 0.4)
    return c, sx, sy, lisse(-0.2, 2.6, v), demi(0.4 * c.bande(0.6, 8, 0.6) + 0.25 * c.bande(0.05, 0.4))


def cellules(c, pas, alea=0.5):
    """Pavage de Voronoï périodique, une graine par maille de côté « pas » (mm) : numéro de la cellule, distances aux deux graines les plus proches."""
    m = max(4, round(c.lx / pas)); m2 = max(4, round(c.ly / pas)); G = c.rng.uniform(0.5 - alea, 0.5 + alea, (m2, m, 2)); u, v = c.X / c.lx * m, c.Y / c.ly * m2
    i, j = np.floor(u).astype(int), np.floor(v).astype(int); d1 = np.full(u.shape, 9.0, np.float32); d2 = d1.copy(); num = np.zeros(u.shape, np.int32)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            I, J = (i + a) % m, (j + b) % m2; d = np.hypot(i + a + G[J, I, 0] - u, j + b + G[J, I, 1] - v).astype(np.float32); pl = d < d1
            d2 = np.where(pl, d1, np.minimum(d2, d)); num = np.where(pl, J * m + I, num); d1 = np.where(pl, d, d1)
    return num, d1, d2, m * m2


def conversion():
    """Couche de conversion (oxydation noire, phosphatation) : tapis de cristaux de 10 à 40 µm, chacun incliné à sa façon ; nuages de teinte dans B."""
    c = Champ('conversion', 10.0, 10.0); sx, sy = np.zeros((c.n, c.n), np.float32), np.zeros((c.n, c.n), np.float32); joint = 0
    for pas, k in ((0.034, 0.10), (0.016, 0.07)):
        num, d1, d2, m = cellules(c, pas); a = c.rng.normal(0, k, (m, 2)).astype(np.float32); sx += a[num, 0]; sy += a[num, 1]; joint = joint + (1 - lisse(0, 0.12, d2 - d1)) * 0.5
    sx, sy = c.flou(sx, 0.003), c.flou(sy, 0.003); b = 0.7 * c.bande(1.2, 9, 0.8) + 0.4 * c.bande(0.1, 1.2, 0.5)
    return c, sx, sy, lisse(-1.8, 1.8, b), demi(0.4 * b + 0.3 * (joint - joint.mean()) / joint.std() * 0.5)


def fil():
    """Bobinage : 16 spires de fil émaillé de 0,45 mm côte à côte (x en travers, y le long du fil), qui ondulent un peu ; vernis d'imprégnation
    qui comble des creux. B : 0 au fond entre deux spires, 1 sur le dos du fil ; A : 1 où le vernis fait une nappe lisse."""
    c = Champ('fil', 7.2, 28.8); nb, p = 16, 0.45; r = 0.215
    y = c.Y[:, 0]; ax = np.zeros((nb, c.n)); ry = np.zeros((nb, c.n))
    for i in range(nb):                                                    # axe de chaque spire : dérive douce et périodique le long du fil
        for q, a in ((1, 0.030), (2, 0.022), (3, 0.014), (5, 0.007), (9, 0.003)):
            ax[i] += 0.6 * a * c.rng.normal() * np.cos(2 * np.pi * q * y / c.ly + c.rng.uniform(0, 7)); ry[i] += 0.6 * a * c.rng.normal() * np.cos(2 * np.pi * q * y / c.ly + c.rng.uniform(0, 7))
    h = np.full((c.n, c.n), -0.30, np.float32); qui = np.zeros((c.n, c.n), np.int32)
    for i in range(nb):
        for t in (-c.lx, 0, c.lx):
            d = c.X - (i + 0.5) * p - ax[i][:, None] + t
            if d.min() > r or d.max() < -r: continue
            z = np.where(np.abs(d) < r, np.sqrt(np.maximum(r * r - d * d, 0)) - r + ry[i][:, None], -9); pl = z > h; h = np.where(pl, z, h); qui = np.where(pl, i, qui)
    h = h.astype(np.float32); nappe = lisse(0.6, 1.6, c.bande(1.2, 7, 0.6, 1, 2.5)); niveau = -0.115 + 0.03 * c.bande(0.8, 5, 0.5, 1, 2.5)
    ménisque = lambda a, b, k: np.where(True, np.maximum(a, b) + np.maximum(k - np.abs(a - b), 0) ** 2 / (4 * k), 0)
    h = h * (1 - nappe) + ménisque(h, niveau, 0.06) * nappe; h = ménisque(h, np.full_like(h, -0.21), 0.03)
    h = c.flou(h, 0.006, 0.02) + 0.0006 * c.bande(0.03, 0.5, 0.3, 1, 14)
    sx, sy = c.pentes(h); sx = np.clip(sx, -2.4, 2.4)
    return c, sx, sy, np.clip((h + 0.21) / 0.2, 0, 1), np.clip(0.25 + 0.6 * nappe * lisse(-0.02, -0.12, h) + 0.08 * c.bande(0.15, 3, 0.5, 1, 6), 0, 1)


def toles():
    """Paquet de tôles magnétiques de 0,35 mm, vu par la tranche : x d'une tôle à l'autre, y le long du bord découpé. Chaque tôle : bord roulé, bande
    cisaillée lisse, bande arrachée mate, bavure ; décalées de quelques microns ; joints noirs (vernis isolant). B : 0 dans le joint."""
    c = Champ('toles', 11.2, 44.8); nb, e = 32, 0.35
    u = (c.X / e) % 1.0; num = np.floor(c.X / e).astype(int) % nb; dec = c.rng.normal(0, 0.006, nb)[num]
    lis = 0.36 + 0.10 * c.bande(0.5, 6, 0.5, 8, 1) + 0.05 * c.rng.normal(0, 1, nb)[num]                         # largeur de la bande lisse
    arr = lisse(lis - 0.04, lis + 0.05, u)
    stri = c.bande(0.03, 0.25, 0.3, 10, 1)                               # stries de cisaillement, en travers de la tôle
    gr = c.bande(0.02, 0.12, 0.2)
    h = dec - 0.028 * np.exp(-u / 0.10) - 0.020 * arr * lisse(lis, 1.0, u) + 0.0012 * stri * (1 - arr) + 0.0040 * gr * arr + 0.014 * np.exp(-((u - 0.965) / 0.022) ** 2)
    joint = np.minimum(u, 1 - u) * e; h -= 0.05 * (1 - lisse(0.004, 0.016, joint))
    h = c.flou(h.astype(np.float32), 0.005, 0.012); sx, sy = c.pentes(h); sx = np.clip(sx, -1.6, 1.6)
    rouille = lisse(2.0, 3.2, c.bande(0.15, 2.2, 0.7)) * 0.35
    b = np.clip(lisse(0.003, 0.022, joint) * (0.84 + 0.055 * np.clip(c.rng.normal(0, 1, nb), -2, 2)[num]) * (1 - rouille), 0, 1)
    return c, sx, sy, b, np.clip(0.30 + 0.45 * arr + 0.05 * gr + 0.3 * rouille, 0, 1)


def police(t):
    for f in ('arial.ttf', 'DejaVuSans.ttf'):
        try: return ImageFont.truetype(f, t)
        except OSError: pass
    return ImageFont.load_default()


def pcb():
    """Circuit imprimé vu à travers son vernis épargne : pistes de 0,15 à 0,3 mm, plan de masse, vias, plages étamées ou dorées, sérigraphie.
    B : 0 stratifié sous vernis, 0,5 cuivre sous vernis, 1 plage nue ; A : sérigraphie."""
    c = Champ('pcb', 48.0, 48.0); S = 2; n = c.n * S; k = n / 48.0; g = c.rng
    cu, nu, se, tr = (Image.new('L', (n, n), 0) for _ in range(4)); D = {id(i): ImageDraw.Draw(i) for i in (cu, nu, se, tr)}

    def partout(f):                                                        # même dessin dans les neuf tuiles : raccord périodique
        for a in (-n, 0, n):
            for b in (-n, 0, n): f(a, b)
    # Grille de routage au quart de millimètre, périodique : 0 libre, 1 interdit (cuivre d'un autre équipotentiel et son isolement)
    P = 0.25; m = int(48 / P); occ = np.zeros((m, m), np.uint8); rnd = lambda a, b: int(g.integers(a, b))
    rect = lambda im, x, y, w, h, v=255: partout(lambda a, b: D[id(im)].rectangle([(x - w / 2) * k + a, (y - h / 2) * k + b, (x + w / 2) * k + a, (y + h / 2) * k + b], fill=v))
    rond = lambda im, x, y, r, v=255: partout(lambda a, b: D[id(im)].ellipse([(x - r) * k + a, (y - r) * k + b, (x + r) * k + a, (y + r) * k + b], fill=v))
    trait = lambda im, L, e: partout(lambda a, b: D[id(im)].line([(x * k + a, y * k + b) for x, y in L], fill=255, width=max(1, round(e * k)), joint='curve'))
    ft = police(round(1.0 * k)); texte = lambda x, y, t: partout(lambda a, b: D[id(se)].text((x * k + a, y * k + b), t, font=ft, fill=255, anchor='mm'))
    ix = lambda x, y, w, h: np.ix_(np.arange(math.floor((y - h / 2) / P), math.ceil((y + h / 2) / P) + 1) % m, np.arange(math.floor((x - w / 2) / P), math.ceil((x + w / 2) / P) + 1) % m)

    def libre(x, y, w, h):
        z = ix(x, y, w, h)
        if occ[z].any(): return False
        occ[z] = 2; return True                                            # 2 : réservé à un composant (les pistes passent, les vias et les autres composants non)
    compte = {'R': 1, 'C': 1, 'U': 1, 'TP': 1}; plages = []

    def nom(t): compte[t] += 1; return f'{t}{compte[t] - 1}'

    def plage(x, y, w, h, s_): rect(cu, x, y, w + 0.12, h + 0.12); rect(nu, x, y, w, h); plages.append((x, y, w, h, s_))
    for _ in range(14):                                                    # empreintes de circuits intégrés (pas de 1,27 mm)
        x, y, q = rnd(8, 88) / 2, rnd(8, 88) / 2, int(g.choice([4, 5, 7, 8])); w = q * 1.27
        if not libre(x, y, w + 2, 9.5): continue
        for i in range(q):
            for s_ in (-1, 1): plage(x + (i - (q - 1) / 2) * 1.27, y + s_ * 2.7, 0.65, 1.55, (0, s_))
        for s_ in (-1, 1): trait(se, [(x - w / 2, y + s_ * 1.6), (x + w / 2, y + s_ * 1.6)], 0.15)
        rond(se, x - w / 2 - 0.5, y + 2.7, 0.2); texte(x, y + 4.5, nom('U'))
    for _ in range(260):                                                   # résistances et condensateurs 0603
        x, y, v = rnd(2, 94) / 2, rnd(2, 94) / 2, g.random() < 0.5; w, h = (3.4, 3.2) if v else (2.0, 4.6)
        if not libre(x, y, w, h): continue
        for s_ in (-1, 1): plage(x + s_ * 0.8 * v, y + s_ * 0.8 * (not v), 0.85, 0.85, (s_, 0) if v else (0, s_))
        texte(x, y - 1.35 if v else y - 2.0, nom('R' if g.random() < 0.5 else 'C'))
        for s_ in (-1, 1): trait(se, [(x - 0.35, y + s_ * 0.62), (x + 0.35, y + s_ * 0.62)] if v else [(x + s_ * 0.62, y - 0.35), (x + s_ * 0.62, y + 0.35)], 0.13)
    # Pistes : chaque plage rejoint un via par le chemin le plus court qui évite le cuivre des autres (Dijkstra, huit directions, coudes pénalisés)
    mur = np.zeros((m, m), bool)
    for x, y, w, h, _ in plages: mur[ix(x, y, w + 0.3, h + 0.3)] = True
    DIR = [(1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0), (-1, -1), (0, -1), (1, -1)]
    for q in g.permutation(len(plages)):
        x, y, w, h, (ux, uy) = plages[q]
        if g.random() < 0.12: continue                                     # plage reliée au plan de masse
        i0, j0 = round(x / P), round(y / P); d0 = DIR.index((ux, uy)); but = (i0 + ux * rnd(6, 30) + rnd(-26, 27), j0 + uy * rnd(6, 30) + rnd(-26, 27))
        propre = {((i0 + a) % m, (j0 + b) % m) for a in range(-3, 4) for b in range(-5, 6) if abs(a * P) <= w / 2 + 0.3 and abs(b * P) <= h / 2 + 0.3}
        F = [(0.0, i0, j0, d0, None)]; vu = {}; fin = None
        while F and len(vu) < 9000:
            co, i, j, d, pr = heapq.heappop(F)
            if (i, j, d) in vu: continue
            vu[(i, j, d)] = pr; rest = max(abs(i - but[0]), abs(j - but[1]))
            if (rest <= 3 or (len(vu) > 700 and rest <= 14) or len(vu) > 3500) and co > 5 and not occ[np.ix_(np.arange(j - 1, j + 2) % m, np.arange(i - 1, i + 2) % m)].any() and not mur[np.ix_(np.arange(j - 2, j + 3) % m, np.arange(i - 2, i + 3) % m)].any(): fin = (i, j, d); break
            for t in (-1, 0, 1):
                e = (d + t) % 8; a, b = i + DIR[e][0], j + DIR[e][1]
                if (a, b, e) in vu or abs(a - i0) > 60 or abs(b - j0) > 60 or (mur[b % m, a % m] and (a % m, b % m) not in propre): continue
                l = math.hypot(*DIR[e]); heapq.heappush(F, (co + l + 1.2 * abs(t) + 0.02 * max(abs(a - but[0]), abs(b - but[1])), a, b, e, (i, j, d)))
        if fin is None: continue
        L = [fin]
        while vu[L[-1]] is not None: L.append(vu[L[-1]])
        L = [(i, j) for i, j, _ in L][::-1]; trait(cu, [(i * P, j * P) for i, j in L], float(g.choice([0.15, 0.2, 0.2, 0.3])))
        for i, j in L: mur[np.ix_(np.arange(j - 1, j + 2) % m, np.arange(i - 1, i + 2) % m)] = True
        i, j = L[-1]; mur[np.ix_(np.arange(j - 2, j + 3) % m, np.arange(i - 2, i + 3) % m)] = True; rond(cu, i * P, j * P, 0.30); rond(tr, i * P, j * P, 0.13)
    for _ in range(420):                                                   # vias de couture du plan de masse, points de test
        i, j = rnd(0, m), rnd(0, m); z = np.ix_(np.arange(j - 3, j + 4) % m, np.arange(i - 3, i + 4) % m)
        if mur[z].any() or occ[z].any(): continue
        mur[z] = True; tp = g.random() < 0.06; rond(cu, i * P, j * P, 0.6 if tp else 0.30); rond(nu if tp else tr, i * P, j * P, 0.5 if tp else 0.13)
    A = {q: np.asarray(i.resize((c.n, c.n), Image.BOX), np.float32) / 255 for q, i in (('cu', cu), ('nu', nu), ('se', se), ('tr', tr))}
    piste = A['cu']; loin = c.flou(lisse(0.02, 0.2, c.flou(piste, 0.10)), 0.02); plan = (1 - lisse(0.25, 0.45, loin)) * lisse(-0.35, -0.25, c.bande(9, 48, 1.2)); cuv = np.clip(np.maximum(piste, plan), 0, 1)
    # plages : l'étamage à chaud y laisse un ménisque bombé, d'une vingtaine de micromètres (DÉDUIT)
    h = 0.020 * c.flou(cuv, 0.06) - 0.010 * c.flou(A['nu'], 0.03) + 0.050 * np.clip(c.flou(A['nu'], 0.16) - 0.5, 0, 1) + 0.014 * c.flou(A['se'], 0.022) - 0.05 * c.flou(A['tr'], 0.03) + 0.0006 * c.bande(0.3, 3, 0.4)
    tis = 0.0010 * (np.sin(2 * np.pi * c.X * 96 / 48) * np.sin(2 * np.pi * c.Y * 72 / 48))                 # trame du tissu de verre, à peine sensible sous le vernis
    sx, sy = c.pentes(h + tis * (1 - cuv)); b = np.clip(0.5 * cuv + 0.5 * A['nu'], 0, 1) * (1 - 0.9 * A['tr'])
    return c, sx, sy, b, np.clip(A['se'], 0, 1)


def friction():
    """Garniture de frein : fibres coupées (verre, laiton) noyées dans une résine chargée. B : clarté des fibres et des charges."""
    c = Champ('friction', 16.0, 16.0); S = Image.new('L', (c.n, c.n), 0); d = ImageDraw.Draw(S); k = c.n / 16
    for _ in range(2600):
        x, y = c.rng.uniform(0, 16, 2); a = c.rng.uniform(0, np.pi); l = c.rng.uniform(0.4, 2.4) / 2; v = int(c.rng.integers(70, 255)); e = int(c.rng.integers(2, 6)); b = c.rng.uniform(-0.25, 0.25)
        L = [(x + t * l * math.cos(a + b * t), y + t * l * math.sin(a + b * t)) for t in (-1, -0.5, 0, 0.5, 1)]
        for o in (-16, 0, 16):
            for q in (-16, 0, 16): d.line([((x_ + o) * k, (y_ + q) * k) for x_, y_ in L], fill=v, width=e)
    F = c.flou(np.asarray(S, np.float32) / 255, 0.008); num, d1, d2, m = cellules(c, 0.22); ch = c.rng.uniform(0, 1, m)[num] * (d1 < 0.33)
    h = 0.010 * F + 0.012 * c.bande(0.05, 0.5, 0.5) + 0.004 * ch - 0.03 * lisse(1.6, 2.6, c.bande(0.15, 0.8, 0.3)); sx, sy = c.pentes(c.flou(h, 0.01))
    return c, sx, sy, np.clip(0.15 + 0.75 * F + 0.30 * ch * (F < 0.1), 0, 1), demi(0.3 * c.bande(0.1, 1, 0.3) - 0.5 * F)


def rayures():
    """Micro-rayures de manutention : traits fins, longs, dans tous les sens, quelques groupes parallèles. B : force du trait ; A : usure de brillance."""
    c = Champ('rayures', 32.0, 32.0); S = 2; n = c.n * S; k = n / 32; im = Image.new('L', (n, n), 0); d = ImageDraw.Draw(im); g = c.rng

    def trait(x, y, a, l, v, e, cr):
        L = []; X_, Y_, b = x, y, a
        for _ in range(13): L.append((X_, Y_)); X_ += l / 12 * math.cos(b); Y_ += l / 12 * math.sin(b); b += cr / 12
        for o in (-32, 0, 32):
            for q in (-32, 0, 32): d.line([((u + o) * k, (w + q) * k) for u, w in L], fill=v, width=e, joint='curve')
    for _ in range(1500): trait(*g.uniform(0, 32, 2), g.uniform(0, 2 * np.pi), g.gamma(2, 1.6) + 0.5, int(np.clip(g.gamma(1.6, 16) + 12, 8, 120)), 1, g.normal(0, 0.35))
    for _ in range(16):                                                    # frottement contre une même arête : traits parallèles
        x, y = g.uniform(0, 32, 2); a = g.uniform(0, 2 * np.pi); l = g.uniform(3, 14)
        for _ in range(int(g.integers(3, 14))): trait(x + g.normal(0, 0.5), y + g.normal(0, 0.5), a + g.normal(0, 0.02), l * g.uniform(0.6, 1.1), int(g.integers(30, 130)), 1, 0.05)
    for _ in range(26): trait(*g.uniform(0, 32, 2), g.uniform(0, 2 * np.pi), g.uniform(2, 16), int(g.integers(130, 255)), int(g.integers(1, 4)), g.normal(0, 0.25))
    t = np.asarray(im.resize((c.n, c.n), Image.BOX), np.float32) / 255; h = -0.0022 * c.flou(t, 0.006); sx, sy = c.pentes(h)
    return c, sx, sy, np.clip(t * 1.6, 0, 1), demi(0.45 * c.bande(3, 32, 1) + 0.25 * c.bande(0.4, 3, 0.5))


def empreinte(g, t):
    """Une empreinte digitale : crêtes espacées de 0,45 mm environ, flux en boucle ou en tourbillon, pores ; carré de t pixels pour 22 mm."""
    y, x = np.mgrid[0:t, 0:t].astype(np.float32); mm = 22 / t; x = (x - t / 2) * mm; y = (y - t / 2) * mm
    q = g.integers(0, 3); y0 = g.uniform(-1, 2)
    if q == 0: ph = np.hypot(x, (y - y0) * 0.72) * 1.0                                                             # tourbillon
    elif q == 1: ph = np.hypot(x * (1 + 0.12 * np.tanh(y / 3)), np.where(y > y0, (y - y0) * 0.55, (y - y0) * 1.25)) + 0.35 * y      # boucle
    else: ph = y - 5.5 * np.exp(-(x / 4.2) ** 2) * np.exp(-np.maximum(0, y + 4) / 14)                             # arche
    f = np.fft.fftfreq(t)[:, None] ** 2 + np.fft.rfftfreq(t)[None, :] ** 2; L = lambda s_: (lambda b: b / b.std())(np.fft.irfft2(np.fft.rfft2(g.standard_normal((t, t))) * np.exp(-f * (s_ / mm) ** 2 * 20), s=(t, t)))
    ph = ph + 0.32 * L(3.0) + 0.05 * L(0.7); cr = 0.5 + 0.5 * np.cos(2 * np.pi * ph / 0.46); e = lisse(0.42, 0.75, cr + 0.16 * L(0.35))
    a = g.uniform(-0.5, 0.5); X_, Y_ = x * math.cos(a) + y * math.sin(a), -x * math.sin(a) + y * math.cos(a); m = 1 - lisse(0.75, 1.02, np.hypot(X_ / 7.2, Y_ / 9.6) + 0.07 * L(2))
    return (e * m * np.clip(0.75 + 0.35 * L(3.5), 0.1, 1)).astype(np.float32), m


def depots():
    """Ce qui se dépose : R : traces de doigts et d'essuyage ; G : poussières et fibres ; B : film d'huile (nappes aux bords nets) ; A : nuages lents.
    (Quatre masques de 0 à 1, pas de pente.)"""
    c = Champ('depots', 128.0, 128.0); g = c.rng; R = np.zeros((c.n, c.n), np.float32); t = round(22 / 128 * c.n)
    for _ in range(13):
        e, _m = empreinte(g, t); im = Image.fromarray((e * 255).astype(np.uint8)).rotate(float(g.uniform(0, 360)), Image.BICUBIC); e = np.asarray(im, np.float32) / 255 * g.uniform(0.45, 1.0)
        i, j = g.integers(0, c.n, 2); ix = np.ix_((np.arange(t) + i) % c.n, (np.arange(t) + j) % c.n); R[ix] = np.maximum(R[ix], e)
    essuie = np.maximum(0, c.bande(0.25, 6, 0.3, 1, 28)) * lisse(0.2, 1.4, c.bande(15, 90, 1)) * 0.28; R = np.clip(R * 0.9 + essuie, 0, 1)
    S = Image.new('L', (c.n * 2, c.n * 2), 0); d = ImageDraw.Draw(S); k = c.n * 2 / 128; dens = lisse(-1.2, 1.6, c.bande(6, 60, 1))
    for _ in range(26000):
        x, y = g.uniform(0, 128, 2)
        if g.random() > 0.15 + 0.85 * dens[int(y / 128 * c.n) % c.n, int(x / 128 * c.n) % c.n]: continue
        r = min(0.22, 0.022 + g.gamma(1.3, 0.016)); v = int(g.integers(70, 255)); d.ellipse([(x - r) * k, (y - r * g.uniform(0.6, 1)) * k, (x + r) * k, (y + r) * k], fill=v)
    for _ in range(240):                                                   # fibres textiles, courbes
        x, y = g.uniform(0, 128, 2); a = g.uniform(0, 6.3); b = g.normal(0, 1.6); l = g.gamma(2.5, 0.5) + 0.3; L = []
        for _ in range(12): L.append((x * k, y * k)); x += l / 11 * math.cos(a); y += l / 11 * math.sin(a); a += b / 11
        d.line(L, fill=int(g.integers(60, 170)), width=1)
    G = np.asarray(S.resize((c.n, c.n), Image.BOX), np.float32) / 255
    hu = c.bande(7, 70, 1.1) + 0.22 * c.bande(1, 7, 0.6); B = lisse(0.55, 0.75, hu) * (0.55 + 0.45 * lisse(0.6, 2.2, hu))
    return c, R, np.clip(G * 1.3, 0, 1), B, etale(c.bande(8, 100, 1.2) + 0.5 * c.bande(1, 8, 0.8))


def carbone():
    """Tissu de carbone sergé 2 × 2, mèches 3K de 2 mm sous résine. B : 0 mèche de trame (fibres selon x), 1 mèche de chaîne (fibres selon y) ; A : joints de résine."""
    c = Champ('carbone', 16.0, 16.0); p = 2.0; i, j = np.floor(c.X / p).astype(int), np.floor(c.Y / p).astype(int); ch = ((i + j) % 4) < 2
    u, v = (c.X / p) % 1 - 0.5, (c.Y / p) % 1 - 0.5
    fx, fy = c.bande(0.016, 0.07, 0.3, 45, 1), c.bande(0.016, 0.07, 0.3, 1, 45)
    long_ch = np.where(((i + j) % 4) == 0, (v + 0.5) / 2, (v + 1.5) / 2); long_tr = np.where(((i + j) % 4) == 2, (u + 0.5) / 2, (u + 1.5) / 2)      # position le long du flotté
    dos = lambda t, l: 0.10 * (1 - np.abs(2 * t) ** 4) + 0.12 * np.sin(np.pi * np.clip(l, 0, 1)) ** 0.7
    h = np.where(ch, dos(u, long_ch) + 0.0016 * fy, dos(v, long_tr) + 0.0016 * fx); bord = np.where(ch, np.abs(u), np.abs(v)); h = c.flou(h.astype(np.float32), 0.012); sx, sy = c.pentes(h)
    return c, np.clip(sx, -0.8, 0.8), np.clip(sy, -0.8, 0.8), c.flou(ch.astype(np.float32), 0.012), np.clip(lisse(0.42, 0.5, bord) * 0.9 + 0.12, 0, 1)


# nom : (fonction, sens de B, qualité WebP du site). L'ordre fixe le numéro de couche : ajouter à la fin.
CARTES = {
    'tour': (tour, 'hauteur', 82), 'rectif': (rectif, 'hauteur', 78), 'fraise': (fraise, 'hauteur', 82), 'bille': (bille, 'hauteur', 74), 'fonderie': (fonderie, 'hauteur', 74),
    'orange': (orange, 'hauteur', 88), 'poudre': (poudre, 'hauteur', 74), 'plastique': (plastique, 'hauteur', 74), 'elastomere': (elastomere, 'voile', 74), 'conversion': (conversion, 'nuages', 68),
    'fil': (fil, 'creux', 82), 'toles': (toles, 'joint', 76), 'pcb': (pcb, 'cuivre', 86), 'friction': (friction, 'fibres', 74), 'rayures': (rayures, 'trait', 80), 'depots': (depots, 'huile', 80), 'carbone': (carbone, 'chaine', 80),
}
MASQUES = {'depots'}                                                       # R et G y sont des masques, pas des pentes


def reduire(a, n):
    q = a.shape[0] // n; return a if q == 1 else a.reshape(n, q, n, q).mean((1, 3))


def coder(R, G, B, A, n, qualite):
    """Quatre canaux (0 à 1) → image grise WebP à quatre quadrants ; rend (octets, canaux relus)."""
    q = [np.clip(np.rint(reduire(x, n) * 255), 0, 255).astype(np.uint8) for x in (R, G, B, A)]
    im = Image.fromarray(np.block([[q[0], q[1]], [q[2], q[3]]])); b = io.BytesIO(); im.convert('RGB').save(b, 'WEBP', quality=qualite, method=6)
    r = np.asarray(Image.open(io.BytesIO(b.getvalue())).convert('L'), np.float32) / 255
    return b.getvalue(), [r[:n, :n], r[:n, n:], r[n:, :n], r[n:, n:]]


def pertes(sx, sy):
    """Variance de pente effacée par le filtrage, niveau par niveau : var totale − var de la mip l."""
    P = []; a, b = sx, sy; v0 = (float(a.var()), float(b.var()))
    while True:
        P.append([round(max(0.0, v0[0] - float(a.var())), 7), round(max(0.0, v0[1] - float(b.var())), 7)])
        if a.shape[0] == 1: return P
        a, b = reduire(a, a.shape[0] // 2), reduire(b, b.shape[0] // 2)


def fabriquer(nom, planche=None):
    f, sens, qualite = CARTES[nom]; t0 = time.time(); c, sx, sy, B, A = f()
    if nom in MASQUES: M = [1, 1]; R, G = sx, sy
    else:
        M = [float(np.round(max(1e-4, np.percentile(np.abs(s_), 99.95) * 1.05), 5)) for s_ in (sx, sy)]; R, G = (np.clip(0.5 + 0.5 * s_ / m, 0, 1) for s_, m in zip((sx, sy), M))
    out = {}
    for liv, n, q in (('site', N, qualite), ('autonome', NA, max(42, qualite - 34))):
        o, (r, g, b, a) = coder(R, G, B, A, n, q); dec = (lambda v, m: v) if nom in MASQUES else (lambda v, m: (v * 2 - 1) * m)
        out[liv] = (o, {'nom': nom, 'n': n, 'mm': [c.lx, c.ly], 'max': M, 'perte': [] if nom in MASQUES else pertes(dec(r, M[0]), dec(g, M[1])), 'moyB': round(float(b.mean()), 4), 'moyA': round(float(a.mean()), 4)})
    print(f"{nom:11s} {len(out['site'][0]) / 1e6:5.2f} Mo, autonome {len(out['autonome'][0]) / 1e3:4.0f} ko ; pentes efficaces {sx.std():.4f} / {sy.std():.4f}, max {M} ; {time.time() - t0:.0f} s", flush=True)
    if planche:
        os.makedirs(planche, exist_ok=True); k = N // 2                    # un quart de la tuile, éclairé de côté, puis B et A
        if nom in MASQUES: e = R
        else: nx, ny = -sx, -sy; e = np.clip((nx * -0.45 + ny * 0.45 + 0.77) / np.sqrt(nx * nx + ny * ny + 1), 0, 1) ** 1.5
        Image.fromarray((np.hstack([e[:k, :k], (G if nom in MASQUES else B)[:k, :k], (B if nom in MASQUES else A)[:k, :k]]) * 255).astype(np.uint8)).save(os.path.join(planche, f'carte_{nom}.png'))
    return out


def ecrire(seules=None, planche=None):
    os.makedirs(SITE, exist_ok=True); noms = [k for k in CARTES if not seules or k in seules]; brut = os.path.join(SITE, '_autonome'); os.makedirs(brut, exist_ok=True)
    sj = os.path.join(SITE, 'cartes.json'); anc = json.load(open(sj, encoding='utf-8')) if os.path.isfile(sj) else {'site': {}, 'autonome': {}}
    for nom in noms:
        o = fabriquer(nom, planche)
        for liv, d in (('site', SITE), ('autonome', brut)):
            with open(os.path.join(d, nom + '.webp'), 'wb') as f: f.write(o[liv][0])
            anc[liv][nom] = o[liv][1] | {'octets': len(o[liv][0])}
    manque = [k for k in CARTES if k not in anc['site']]
    if manque: sys.exit('cartes manquantes : ' + ', '.join(manque) + ' (relancer sans --seules)')
    S = {'format': 'matieres-photo/1', 'ordre': list(CARTES), 'site': {k: anc['site'][k] for k in CARTES}, 'autonome': {k: anc['autonome'][k] for k in CARTES}}
    p = 0; octets = []
    for k in CARTES:                                                       # autonome : un seul bloc, les images à la suite
        with open(os.path.join(brut, k + '.webp'), 'rb') as f: b = f.read()
        S['autonome'][k]['debut'] = p; p += len(b); octets.append(b)
    with open(sj, 'w', encoding='utf-8', newline='\n') as f: json.dump(S, f, ensure_ascii=False, separators=(',', ':')); f.write('\n')
    with open(AUTONOME, 'wb') as f: f.write(b''.join(octets))
    print(f"site : {sum(e['octets'] for e in S['site'].values()) / 1e6:.1f} Mo en {len(CARTES)} cartes ; autonome : {p / 1e6:.2f} Mo")


def main():
    if hasattr(sys.stdout, 'reconfigure'): sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0]); ap.add_argument('--seules', default=''); ap.add_argument('--planche', default=None, metavar='DOSSIER')
    a = ap.parse_args(); ecrire(set(filter(None, a.seules.split(','))), a.planche)


if __name__ == '__main__':
    main()
