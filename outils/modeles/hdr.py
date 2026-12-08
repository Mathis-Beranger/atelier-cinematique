"""Lecture et écriture d'images HDR Radiance (.hdr, RGBE), avec numpy seulement. Utilisé par faire_decor.py."""
import numpy as np


def lire(chemin):
    """Rend un tableau float32 (H, W, 3), ligne 0 = haut de l'image (le ciel d'une HDRI équirectangulaire)."""
    b = open(chemin, 'rb').read()
    i = 0
    while True:                                   # en-tête : lignes de texte jusqu'à une ligne vide
        j = b.index(b'\n', i)
        ligne = b[i:j].strip(); i = j + 1
        if not ligne: break
    j = b.index(b'\n', i)
    res = b[i:j].split(); i = j + 1
    assert res[0] == b'-Y' and res[2] == b'+X', res
    H, W = int(res[1]), int(res[3])
    d = np.frombuffer(b, np.uint8)
    img = np.empty((H, W, 4), np.uint8)
    for y in range(H):
        if d[i] == 2 and d[i + 1] == 2 and (int(d[i + 2]) << 8 | d[i + 3]) == W and W >= 8 and W < 32768:
            i += 4
            for c in range(4):                    # RLE « nouveau style » : chaque canal à la suite
                x = 0
                while x < W:
                    n = int(d[i]); i += 1
                    if n > 128:
                        n -= 128; img[y, x:x + n, c] = d[i]; i += 1
                    else:
                        img[y, x:x + n, c] = d[i:i + n]; i += n
                    x += n
        else:                                     # pixels bruts
            img[y] = d[i:i + W * 4].reshape(W, 4); i += W * 4
    e = img[..., 3].astype(np.int32)
    f = np.where(e > 0, np.ldexp(1.0, e - 136), 0.0).astype(np.float32)      # (m + 0.5) / 256 · 2^(e − 128)
    return (img[..., :3].astype(np.float32) + 0.5) * f[..., None] * (e[..., None] > 0)


def vers_rgbe(f):
    """float (H, W, 3) → uint8 (H, W, 4) RGBE."""
    m = f.max(-1)
    ok = m > 1e-32
    mant, ex = np.frexp(np.where(ok, m, 1.0))
    k = np.where(ok, mant * 256.0 / np.where(ok, m, 1.0), 0.0)
    out = np.zeros(f.shape[:2] + (4,), np.uint8)
    out[..., :3] = np.clip(f * k[..., None], 0, 255).astype(np.uint8)
    out[..., 3] = np.where(ok, ex + 128, 0).astype(np.uint8)
    return out


def reduire(f, W, H):
    """Réduction par moyenne de blocs (W et H divisent la taille d'origine)."""
    h0, w0 = f.shape[:2]
    ky, kx = h0 // H, w0 // W
    return f[:H * ky, :W * kx].reshape(H, ky, W, kx, 3).mean((1, 3))


def zup(f, W, H, lacet=0.0):
    """Rééchantillonne une HDRI (ligne 0 = haut, Y en haut) pour une scène Z en haut lue par three.js (equirectUv) :
    pour la direction monde d (Z en haut), three lit u = atan2(d.z, d.x)/2π + 0.5, v = asin(d.y)/π + 0.5 (v = 0 : première ligne
    de la DataTexture). On veut voir dans la direction d la photo prise dans la direction d (élévation = d.z, azimut = atan2(d.y, d.x)).
    Dans la photo, u croît vers la droite quand on regarde depuis le centre, donc quand l'azimut (sens trigonométrique, vu d'en haut)
    décroît : u = 0.5 − azimut / 2π. Le fond (decor.js, decorFond) lit la photo avec la même formule. lacet (rad) tourne la halle autour de Z."""
    v = (np.arange(H) + 0.5) / H; u = (np.arange(W) + 0.5) / W
    U, V = np.meshgrid(u, v)
    phi = (U - 0.5) * 2 * np.pi; lat = (V - 0.5) * np.pi              # direction three : d.y = sin(lat), d.x = cos(lat) cos(phi), d.z = cos(lat) sin(phi)
    dx = np.cos(lat) * np.cos(phi); dz3 = np.cos(lat) * np.sin(phi); dy = np.sin(lat)
    # monde Z en haut : (wx, wy, wz) = (dx, dy, dz3) ; élévation = wz, azimut = atan2(wy, wx) + lacet
    el = np.arcsin(np.clip(dz3, -1, 1)); az = np.arctan2(dy, dx) + lacet
    h0, w0 = f.shape[:2]
    sx = ((0.5 - az / (2 * np.pi)) % 1.0) * w0 - 0.5                     # u croît vers la droite de la photo = sens horaire vu d'en haut
    sy = (0.5 - el / np.pi) * h0 - 0.5                                   # ligne 0 de la photo = zénith
    x0 = np.floor(sx).astype(int); y0 = np.clip(np.floor(sy).astype(int), 0, h0 - 1)
    tx = (sx - x0)[..., None]; ty = (sy - np.floor(sy))[..., None]
    y1 = np.clip(y0 + 1, 0, h0 - 1); x0m = x0 % w0; x1m = (x0 + 1) % w0
    return ((f[y0, x0m] * (1 - tx) + f[y0, x1m] * tx) * (1 - ty) + (f[y1, x0m] * (1 - tx) + f[y1, x1m] * tx) * ty).astype(np.float32)
