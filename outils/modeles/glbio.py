"""Lecture / écriture minimale de GLB (glTF 2.0 binaire) avec numpy, sans dépendance.
Utilisé par realiser_glb.py. Ne gère que ce dont nos fichiers ont besoin : accessors float/uint, un seul buffer."""
import json, struct
import numpy as np

_DT = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}
_NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def charger(chemin):
    with open(chemin, 'rb') as f:
        b = f.read()
    assert b[:4] == b'glTF', chemin
    n = struct.unpack('<I', b[12:16])[0]
    j = json.loads(b[20:20 + n])
    o = 20 + n
    bn = struct.unpack('<I', b[o:o + 4])[0] if o < len(b) else 0
    return j, bytes(b[o + 8:o + 8 + bn])


def accesseur(j, binaire, i):
    a = j['accessors'][i]
    bv = j['bufferViews'][a['bufferView']]
    dt, nc = _DT[a['componentType']], _NC[a['type']]
    o = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    stride = bv.get('byteStride')
    taille = np.dtype(dt).itemsize * nc
    if stride and stride != taille:
        brut = np.frombuffer(binaire, np.uint8, a['count'] * stride, o).reshape(a['count'], stride)[:, :taille]
        arr = np.frombuffer(brut.tobytes(), dt).reshape(a['count'], nc)
    else:
        arr = np.frombuffer(binaire, dt, a['count'] * nc, o).reshape(a['count'], nc)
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

    def ecrire(self, chemin):
        binaire = b''.join(self.morceaux)
        while len(binaire) % 4:
            binaire += b'\0'
        self.j['buffers'] = [{'byteLength': len(binaire)}]
        js = json.dumps(self.j, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
        while len(js) % 4:
            js += b' '
        total = 12 + 8 + len(js) + 8 + len(binaire)
        with open(chemin, 'wb') as f:
            f.write(struct.pack('<III', 0x46546C67, 2, total))
            f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
            f.write(struct.pack('<II', len(binaire), 0x004E4942)); f.write(binaire)
