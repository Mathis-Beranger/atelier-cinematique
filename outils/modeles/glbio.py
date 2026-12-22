"""Lecture / écriture minimale de GLB (glTF 2.0 binaire) avec numpy, sans dépendance.
Utilisé par realiser_glb.py. Ne gère que ce dont nos fichiers ont besoin : accessors float/uint, un seul buffer.

GLB compacts (2026-12-21, extension ATELIER_compact) : ce que faire_atelier_glb.py écrit pour l'atelier (glb_atelier/, glb_site/). Ce sont les
mêmes modèles, quatre à cinq fois plus légers : compacter() les code, charger() les rend sous la forme d'un GLB ordinaire (tous les
outils et les tests les lisent donc sans rien savoir du codage), src/app/09_decodage.js fait de même dans la page. Format : voir compacter()."""
import json, struct, zlib
import numpy as np

_DT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
_NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def charger(chemin):
    with open(chemin, 'rb') as f:
        b = f.read()
    assert b[:4] == b'glTF', chemin
    n = struct.unpack('<I', b[12:16])[0]
    j = json.loads(b[20:20 + n])
    o = 20 + n
    bn = struct.unpack('<I', b[o:o + 4])[0] if o < len(b) else 0
    binaire = bytes(b[o + 8:o + 8 + bn])
    return decompacter(j, binaire) if COMPACT in j.get('extensionsRequired', ()) else (j, binaire)


def accesseur(j, binaire, i):
    a = j['accessors'][i]
    bv = j['bufferViews'][a['bufferView']]
    dt, nc = np.dtype(_DT[a['componentType']]), _NC[a['type']]
    o = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    stride = bv.get('byteStride')
    taille = dt.itemsize * nc
    n = a['count']
    if stride and stride != taille and n:
        brut = np.frombuffer(binaire, np.uint8, (n - 1) * stride + taille, o)
        brut = brut[(np.arange(n)[:, None] * stride + np.arange(taille)).ravel()]
        arr = np.frombuffer(brut.tobytes(), dt).reshape(n, nc)
    else:
        arr = np.frombuffer(binaire, dt, n * nc, o).reshape(n, nc)
    if a.get('normalized'):
        arr = np.maximum(arr.astype(np.float32) / np.iinfo(dt).max, -1.0)
    return arr[:, 0] if nc == 1 else arr


class Ecrivain:
    """Reconstruit le buffer : on y ajoute des tableaux, il rend les index d'accessors."""

    def __init__(self, j):
        self.j = j
        self.morceaux = []
        self.taille = 0
        j['bufferViews'] = []
        j['accessors'] = []

    def ajouter(self, arr, cible=None, minmax=False):
        arr = np.ascontiguousarray(arr)
        if arr.dtype == np.float64:
            arr = arr.astype(np.float32)
        ct = {np.dtype(np.float32): 5126, np.dtype(np.uint32): 5125, np.dtype(np.uint16): 5123, np.dtype(np.uint8): 5121}[arr.dtype]
        nc = 1 if arr.ndim == 1 else arr.shape[1]
        typ = {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4', 16: 'MAT4'}[nc]
        while self.taille % 4:
            self.morceaux.append(b'\0'); self.taille += 1
        donnees = arr.tobytes()
        bv = {'buffer': 0, 'byteOffset': self.taille, 'byteLength': len(donnees)}
        if cible:
            bv['target'] = cible
        self.j['bufferViews'].append(bv)
        self.morceaux.append(donnees); self.taille += len(donnees)
        acc = {'bufferView': len(self.j['bufferViews']) - 1, 'componentType': ct, 'count': int(arr.shape[0]), 'type': typ}
        if minmax:
            acc['min'] = [float(x) for x in np.atleast_1d(arr.min(0))]
            acc['max'] = [float(x) for x in np.atleast_1d(arr.max(0))]
        self.j['accessors'].append(acc)
        return len(self.j['accessors']) - 1

    def ajouter_octets(self, donnees):
        """Octets bruts (une image) : rend l'index de la vue, sans accessor."""
        while self.taille % 4:
            self.morceaux.append(b'\0'); self.taille += 1
        self.j['bufferViews'].append({'buffer': 0, 'byteOffset': self.taille, 'byteLength': len(donnees)})
        self.morceaux.append(donnees); self.taille += len(donnees)
        return len(self.j['bufferViews']) - 1

    def ecrire(self, chemin, compact=False):
        """compact : GLB de l'atelier, écrit compact (compacter)."""
        binaire = b''.join(self.morceaux)
        while len(binaire) % 4:
            binaire += b'\0'
        self.j['buffers'] = [{'byteLength': len(binaire)}]
        j, binaire = compacter(self.j, binaire) if compact else (self.j, binaire)
        with open(chemin, 'wb') as f:
            f.write(emballer(j, binaire))


def emballer(j, binaire):
    """Octets d'un GLB : en-tête, JSON, binaire."""
    js = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
    js += b' ' * (-len(js) % 4); binaire += b'\0' * (-len(binaire) % 4)
    return b''.join((struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(binaire)), struct.pack('<II', len(js), 0x4E4F534A), js,
                     struct.pack('<II', len(binaire), 0x004E4942), binaire))


# ----- GLB compacts -----
COMPACT = 'ATELIER_compact'
GRILLE = 2000                         # positions arrondies à 1/2000 mm : écart ≤ 0,25 µm (à 1/128 mm, les fichiers ne pèsent que 8 % de moins)
NORMALES = 1023                       # normales : octaèdre déplié sur 2 × 11 bits (écart ≤ 0,12°, 0,04° en moyenne) ; sur 3 × 8 bits, le pas de 0,45° faisait des bandes dans les reflets des carters
UV_BITS = 14                          # coordonnées de l'atlas cuit : 1/16384, un quart de pixel d'un atlas de 4096 (écart ≤ 1/8 de pixel)
FLUX = 'ix sommet pos nor ao uv brut'.split()       # ordre des flux dans le bloc comprimé (les octets de même nature se suivent)


def est_compact(octets):
    """Les octets d'un GLB sont-ils déjà compacts ?"""
    n = struct.unpack('<I', octets[12:16])[0]
    return COMPACT.encode() in octets[20:20 + min(n, 4000)] and COMPACT in json.loads(octets[20:20 + n]).get('extensionsRequired', ())


def _plans(u, n):
    """Entiers ≥ 0 → n plans d'octets (poids faible d'abord)."""
    return b''.join(((u >> (8 * k)) & 255).astype(np.uint8).tobytes() for k in range(n))


def _zigzag(d, bits):
    """Écarts signés modulo 2^bits → entiers ≥ 0, petits si l'écart est petit (0, −1, 1, −2, 2…)."""
    d = ((d + (1 << (bits - 1))) & ((1 << bits) - 1)) - (1 << (bits - 1))
    return np.where(d < 0, -2 * d - 1, 2 * d).astype(np.int64)


def _rangs(x):
    """Chaque numéro par rapport au premier numéro jamais vu : 0 = un nouveau (les numéros sont dans l'ordre de première apparition)."""
    return np.maximum.accumulate(np.r_[-1, x])[:-1] + 1 - x


def _octaedre(N):
    """Normales → deux entiers de −NORMALES à NORMALES : projection sur l'octaèdre |x| + |y| + |z| = 1, moitié basse repliée (Meyer et al., « On Floating-Point Normal Vectors », 2010)."""
    n = N / (np.abs(N).sum(1, keepdims=True) + 1e-12); p = n[:, :2]; s = np.where(p < 0, -1.0, 1.0)
    return np.round(np.where(n[:, 2:] < 0, (1 - np.abs(p[:, ::-1])) * s, p) * NORMALES).astype(np.int64)


def _deplier(q):
    """Inverse de _octaedre : normales unitaires en int16 normalisés. Même calcul que decMailles (09_decodage.js), à l'entier près."""
    u, v = q[:, 0] / NORMALES, q[:, 1] / NORMALES; z = 1 - np.abs(u) - np.abs(v); t = np.maximum(-z, 0)
    n = np.c_[u - np.where(u < 0, -t, t), v - np.where(v < 0, -t, t), z]
    return np.floor(n / np.sqrt((n * n).sum(1))[:, None] * 32767 + 0.5).astype(np.int64)


def _apparition(x, n):
    """x renuméroté dans l'ordre de première apparition ; rend (nouveaux numéros, anciens numéros dans cet ordre)."""
    u, prem = np.unique(x, return_index=True)
    vus = u[np.argsort(prem)]
    ren = np.zeros(n, np.int64); ren[vus] = np.arange(len(vus))
    return ren[x], vus


def _voisinage(F, pos, bornes):
    """Triangles rangés de proche en proche (voisins par une arête, sommets repérés par leur position), sans sortir de leur pièce
    (bornes : [(premier triangle, nombre)]) ; chacun commence par l'arête commune. Les sommets d'un triangle ont alors presque tous déjà été vus."""
    ordre, tour = [], []
    for d, n in bornes:
        S = pos[F[d:d + n]].tolist(); ar = {}
        for t, (a, b, c) in enumerate(S):
            for e in ((a, b), (b, c), (c, a)): ar.setdefault(e, []).append(t)
        vu, pile, germe = bytearray(n), [], 0
        while True:
            t = -1
            while pile and t < 0:
                e = pile.pop(); L = ar.get(e, ())
                while L and vu[L[-1]]: L.pop()
                if L: t = L[-1]
            if t < 0:
                germe = vu.find(0, germe)
                if germe < 0: break
                t, k = germe, 0
            else:
                q = S[t]; k = 0 if (q[0], q[1]) == e else 1 if (q[1], q[2]) == e else 2
            a, b, c = S[t][k], S[t][(k + 1) % 3], S[t][(k + 2) % 3]
            vu[t] = 1; ordre.append(d + t); tour.append(k); pile += [(b, a), (a, c), (c, b)]
    k = np.array(tour)[:, None]
    return np.take_along_axis(F[np.array(ordre)], (k + np.arange(3)) % 3, 1)


def _coder_maille(P, NA, uv, I, bornes, grille):
    """Une primitive → (flux {nom: octets}, entête, triangles codés, sommets gardés). Voir compacter()."""
    q = np.round(P.astype(np.float64) * grille).astype(np.int64)
    assert np.abs(q).max(initial=0) < 1 << 23, f'GLB compact : sommet à plus de {(1 << 23) / grille:.0f} mm de l\'origine'
    fin = uv is not None and uv.dtype == np.uint16
    if fin: uv = (uv.astype(np.int64) * ((1 << UV_BITS) - 1) + 32767) // 65535
    NA = np.c_[_octaedre(NA[:, :3].astype(float)), np.round(NA[:, 3] * (127 / 32767)).astype(np.int64)]
    # sommets confondus sur la grille : un seul
    cles = [q, NA] + ([uv] if fin else [np.ascontiguousarray(uv).view(np.int32).astype(np.int64)] if uv is not None else [])
    _, prem, inv = np.unique(np.concatenate(cles, 1), axis=0, return_index=True, return_inverse=True)
    q, NA = q[prem], NA[prem]; uv = None if uv is None else uv[prem]
    F0 = inv.reshape(-1)[I].reshape(-1, 3)
    _, place = np.unique(q, axis=0, return_inverse=True)
    mieux = None
    for F in (F0, _voisinage(F0, place.reshape(-1), bornes)):               # l'ordre d'origine, ou de proche en proche : le plus court des deux
        x, vus = _apparition(F.reshape(-1), len(q))
        Q, M = q[vus], NA[vus]
        _, pi = np.unique(Q, axis=0, return_inverse=True); pi, pv = _apparition(pi.reshape(-1), len(Q))
        U = Q[np.unique(pi, return_index=True)[1]]                             # positions distinctes, dans l'ordre de première apparition
        gi, gp = 2 if len(Q) < 65536 else 3, 2 if len(U) < 65536 else 3
        f = {'ix': _plans(_rangs(x), gi), 'sommet': _plans(_rangs(pi), gp)}
        d = _zigzag(np.diff(U, axis=0, prepend=0), 24); go = 3 if d.max(initial=0) > 65535 else 2
        f['pos'] = b''.join(_plans(d[:, a], go) for a in range(3))
        dn = np.diff(M, axis=0, prepend=0)
        f['nor'] = b''.join(_plans(_zigzag(dn[:, a], 12), 2) for a in range(2))
        f['ao'] = _plans(dn[:, 2] & 255, 1)
        if fin: f['uv'] = b''.join(_plans(_zigzag(np.diff(uv[vus][:, a], prepend=0), 16), 2) for a in range(2))
        elif uv is not None: f['uv'] = uv[vus].astype('<f4').tobytes()
        n = sum(len(zlib.compress(b, 6)) for b in f.values())
        if mieux is None or n < mieux[0]:
            mieux = n, f, [len(Q), len(U), gi, gp, go, 2], x, vus, q, NA, uv
    return mieux[1:]


def compacter(j, binaire, grille=GRILLE):
    """GLB de l'atelier (faire_atelier_glb.ecrire) → GLB compact (j, binaire). grille : divisions du millimètre auxquelles les
    positions sont arrondies ; décimale, elle garde exactes les cotes rondes des plans.

    Le JSON extérieur ne porte que l'extension ATELIER_compact : z (longueur du bloc comprimé, zlib), octets (sa longueur dépliée), images
    ([[vue, position, longueur]] : images laissées telles quelles après le bloc). Bloc déplié : longueur du JSON intérieur (uint32), ce JSON (le
    glTF ordinaire, avec ses vues et ses accessors comme si rien n'était codé, et une clé « mailles »), puis les flux dans l'ordre de FLUX,
    ceux de toutes les primitives à la suite pour chaque nom. mailles : par primitive [accessor des positions, des normales, des coordonnées
    (−1 : aucune), des indices, grille, sommets, positions distinctes, octets par indice, par numéro de position, par position, codage des normales].
      ix      : 3 × triangles, chaque indice compté depuis le premier sommet jamais vu (0 : le suivant) ; plans d'octets séparés ;
      sommet  : par sommet, le numéro de sa position, compté de même (un tiers des sommets partagent la position d'un autre) ;
      pos     : positions distinctes sur la grille, écart à la précédente, par axe, en zigzag, par plans d'octets ;
      nor     : normales dépliées sur l'octaèdre (NORMALES), écarts au sommet précédent en zigzag, par plans d'octets (codage 2). Codages 0 et 1, d'avant le 2026-12-22 : trois
                octets, écarts au sommet précédent (1 : z tiré de √(127² − x² − y²), écart et signe) ; ils se lisent toujours ;
      ao      : octets de l'occlusion (0 à 127), écart au sommet précédent ;
      uv      : coordonnées de l'atlas sur UV_BITS bits, écarts en zigzag ; décalques : flottants tels quels ;
      brut    : les autres vues (hors images).
    Écrit sans perte : indices (l'ordre des triangles peut changer dans une pièce, pas les bornes des pièces), occlusion. Arrondis : positions
    (une demi-division), normales (0,12° au plus), coordonnées de l'atlas (1/8 de pixel au plus)."""
    j = json.loads(json.dumps(j)); vues, acc = j['bufferViews'], j['accessors']
    lire = lambda v, dt: np.frombuffer(binaire, dt, vues[v]['byteLength'] // np.dtype(dt).itemsize, vues[v].get('byteOffset', 0))
    flux, mailles, codees, taille = {k: [] for k in FLUX}, [], {}, {}
    for im, m in enumerate(j['meshes']):
        for p in m['primitives']:
            a = p['attributes']; ip, in_, ia, iu, ii = a['POSITION'], a['NORMAL'], a['_AO'], a.get('TEXCOORD_0', -1), p['indices']
            n = acc[ip]['count']; vp, vn, vi = (acc[k]['bufferView'] for k in (ip, in_, ii)); vu = acc[iu]['bufferView'] if iu >= 0 else -1
            assert acc[ia]['bufferView'] == vn and acc[ia]['byteOffset'] == 6 and not {vp, vn, vi, vu} & set(codees), 'primitive inattendue'
            uv = None if iu < 0 else lire(vu, {5123: np.uint16, 5126: np.float32}[acc[iu]['componentType']]).reshape(n, 2)
            I = lire(vi, _DT[acc[ii]['componentType']]).astype(np.int64)
            bornes = [(d // 3, k // 3) for _, d, k in p.get('extras', {}).get('pieces', ())] or [(0, len(I) // 3)]
            f, e, *_ = _coder_maille(lire(vp, np.float32).reshape(n, 3), lire(vn, np.int16).reshape(n, 4), uv, I, bornes, grille)
            for k, b in f.items(): flux[k].append(b)
            mailles.append([ip, in_, iu, ii, grille] + e)
            # le glTF ordinaire que rendra le décodage : ses comptes, et les longueurs de ses vues
            for k in (ip, in_, ia) + ((iu,) if iu >= 0 else ()): acc[k]['count'] = e[0]
            acc[ii]['componentType'] = 5123 if e[0] < 65536 else 5125
            taille.update({vp: 12 * e[0], vn: 8 * e[0], vi: len(I) * (2 if e[0] < 65536 else 4)}); codees.update({vp: 1, vn: 1, vi: 1})
            if iu >= 0: taille[vu] = e[0] * (4 if uv.dtype == np.uint16 else 8); codees[vu] = 1
    images, apres, o = [], [], 0
    vues_images = {im['bufferView'] for im in j.get('images', ()) if 'bufferView' in im}
    for v, bv in enumerate(vues):
        if v not in codees:
            b = lire(v, np.uint8).tobytes()
            if v in vues_images: images.append([v, sum(map(len, apres)), len(b)]); apres.append(b + b'\0' * (-len(b) % 4))
            else: flux['brut'].append(b)
        o += -o % 4; bv['byteOffset'] = o; bv['byteLength'] = taille.get(v, bv['byteLength']); o += bv['byteLength']
    j['buffers'] = [{'byteLength': o + -o % 4}]; j['mailles'] = mailles
    js = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
    bloc = struct.pack('<I', len(js)) + js + b''.join(b for k in FLUX for b in flux[k])
    c = zlib.compressobj(9, zlib.DEFLATED, 15, 9); z = c.compress(bloc) + c.flush()
    dehors = {'asset': j['asset'], 'extensionsUsed': [COMPACT], 'extensionsRequired': [COMPACT],
              'extensions': {COMPACT: {'version': 1, 'z': len(z), 'octets': len(bloc), 'images': images}}}
    binaire = z + b'\0' * (-len(z) % 4) + b''.join(apres)
    dehors['buffers'] = [{'byteLength': len(binaire)}]
    return dehors, binaire


def _lire_plans(b, o, n, k):
    """k plans de n octets → entiers ; rend (entiers, position suivante)."""
    u = np.zeros(n, np.int64)
    for i in range(k): u |= np.frombuffer(b, np.uint8, n, o + i * n).astype(np.int64) << (8 * i)
    return u, o + k * n


_dezigzag = lambda u: (u >> 1) ^ -(u & 1)


def _derouler(r):
    """Inverse de _rangs (0 : un nouveau numéro)."""
    neuf = r == 0
    return np.cumsum(neuf) - neuf - r


def decompacter(dehors, binaire):
    """GLB compact → (JSON, binaire) du glTF ordinaire équivalent. Même travail que decGlb (src/app/09_decodage.js)."""
    X = dehors['extensions'][COMPACT]
    b = zlib.decompress(binaire[:X['z']])
    assert len(b) == X['octets'] and X['version'] == 1, 'GLB compact illisible'
    nj = struct.unpack('<I', b[:4])[0]; j = json.loads(b[4:4 + nj]); mailles = j.pop('mailles')
    vues, acc = j['bufferViews'], j['accessors']; sortie = bytearray(j['buffers'][0]['byteLength'])

    def poser(v, octets):
        o = vues[v]['byteOffset']; assert len(octets) == vues[v]['byteLength']; sortie[o:o + len(octets)] = octets
    # longueur de chaque flux, pour savoir où il commence
    T = [acc[m[3]]['count'] for m in mailles]
    flottant = lambda m: m[2] >= 0 and acc[m[2]]['componentType'] == 5126
    L = {'ix': [t * m[7] for t, m in zip(T, mailles)], 'sommet': [m[5] * m[8] for m in mailles], 'pos': [3 * m[6] * m[9] for m in mailles],
         'nor': [(4 if m[10] == 2 else 3) * m[5] for m in mailles], 'ao': [m[5] for m in mailles], 'uv': [0 if m[2] < 0 else m[5] * (8 if flottant(m) else 4) for m in mailles]}
    o, ou = 4 + nj, {}
    for k in FLUX: ou[k] = o; o += sum(L.get(k, ()))
    codees = set()
    for t, (ip, in_, iu, ii, grille, n, npos, gi, gp, go, kz) in zip(T, mailles):
        r, ou['ix'] = _lire_plans(b, ou['ix'], t, gi)
        poser(acc[ii]['bufferView'], _derouler(r).astype(_DT[acc[ii]['componentType']]).tobytes())
        r, ou['sommet'] = _lire_plans(b, ou['sommet'], n, gp); pi = _derouler(r)
        U = np.empty((npos, 3), np.int64)
        for a in range(3): r, ou['pos'] = _lire_plans(b, ou['pos'], npos, go); U[:, a] = np.cumsum(_dezigzag(r))
        U = ((U + (1 << 23)) & 0xffffff) - (1 << 23)
        P = (U[pi] / grille).astype(np.float32); poser(acc[ip]['bufferView'], P.tobytes())
        acc[ip]['min'], acc[ip]['max'] = [float(x) for x in P.min(0)], [float(x) for x in P.max(0)]
        M = np.empty((n, 4), np.int64)
        M[:, 3], ou['ao'] = _lire_plans(b, ou['ao'], n, 1)
        if kz == 2:
            q = np.empty((n, 2), np.int64)
            for a in range(2): r, ou['nor'] = _lire_plans(b, ou['nor'], n, 2); q[:, a] = np.cumsum(_dezigzag(r))
            M[:, :3] = _deplier(((q + 2048) & 4095) - 2048); M[:, 3] = np.floor((np.cumsum(M[:, 3]) & 255) / 127 * 32767 + 0.5)
            poser(acc[in_]['bufferView'], M.astype(np.int16).tobytes())
        else:
            for a in range(3): M[:, a], ou['nor'] = _lire_plans(b, ou['nor'], n, 1)
            s = M[:, 2].copy(); M = ((np.cumsum(M, 0) + 128) & 255) - 128
            if kz:
                c = np.floor(np.sqrt(np.maximum(0, 16129 - M[:, 0] ** 2 - M[:, 1] ** 2)) + 0.5).astype(np.int64)
                c += _dezigzag(s >> 1); M[:, 2] = np.where(s & 1, -c, c)
            poser(acc[in_]['bufferView'], M.astype(np.int8).tobytes())
        if iu < 0: continue
        if acc[iu]['componentType'] == 5126:
            poser(acc[iu]['bufferView'], b[ou['uv']:ou['uv'] + 8 * n]); ou['uv'] += 8 * n; continue
        uv = np.empty((n, 2), np.int64)
        for a in range(2): r, ou['uv'] = _lire_plans(b, ou['uv'], n, 2); uv[:, a] = np.cumsum(_dezigzag(r)) & 0xffff
        poser(acc[iu]['bufferView'], ((uv << (16 - UV_BITS)) | (uv >> (2 * UV_BITS - 16))).astype(np.uint16).tobytes())
    for ip, in_, iu, ii, *_ in mailles: codees |= {acc[k]['bufferView'] for k in (ip, in_, ii) + ((iu,) if iu >= 0 else ())}
    images = {v: (o, n) for v, o, n in X['images']}; zf = X['z'] + -X['z'] % 4
    for v, bv in enumerate(vues):
        if v in images: poser(v, binaire[zf + images[v][0]:zf + images[v][0] + images[v][1]])
        elif v not in codees: poser(v, b[ou['brut']:ou['brut'] + bv['byteLength']]); ou['brut'] += bv['byteLength']
    return j, bytes(sortie)
