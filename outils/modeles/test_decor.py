"""Décor (faire_decor.py) : les maillages compacts se relisent sans perte, en Python et dans la page, et les deux paquets vont ensemble.

    outils/.venv/Scripts/python.exe -m unittest discover -s outils/modeles -p test_decor.py

Page : decDecor (src/app/09_decodage.js), lancée par Node sur glb_decor/decor.bin, rend les mêmes sommets et les mêmes triangles ; sauté si Node n'est pas là."""
import hashlib, io, json, os, shutil, struct, subprocess, sys, unittest, zlib
import numpy as np
from PIL import Image

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(os.path.dirname(ICI))
sys.path.insert(0, ICI)
from faire_decor import coder_maille   # noqa: E402

LEGER, NET = (os.path.join(RACINE, 'glb_decor', f) for f in ('decor.bin', 'decor_net.bin'))
LEGER_MAX = 7e6                  # lu avant la première image et embarqué dans le fichier autonome : 5,6 Mo le 2026-12-24 (10,6 avant)
NET_MAX = 12e6                   # images nettes du site, lues en tâche de fond : 9,6 Mo
MEMOIRE_MAX = 450e6              # ce que les images nettes prennent sur la carte graphique, niveaux de flou compris : 416 Mo
NODE = r"""
const fs = require('fs'), src = fs.readFileSync(process.argv[1], 'utf8'), decDecor = new Function(src + '; return decDecor;')(), f = fs.readFileSync(process.argv[2]);
const buf = f.buffer.slice(f.byteOffset, f.byteOffset + f.length), n = new DataView(buf).getUint32(4, true), J = JSON.parse(f.subarray(8, 8 + n).toString('utf8')), h = require('crypto');
const sha = a => h.createHash('sha256').update(Buffer.from(a.buffer, a.byteOffset, a.byteLength)).digest('hex');
decDecor(buf, 8 + n, J.vues, J.env, Object.values(J.modeles).flatMap(M => M.prims), J.mailles).then(r => console.log(JSON.stringify({ env: sha(r.env), prims: r.prims.map(p => ({ ix: sha(p.ix), nor: sha(p.nor), pos: sha(p.pos), uv: sha(p.uv) })) })));
"""


def paquet(chemin):
    """(en-tête, lecture d'une vue)."""
    with open(chemin, 'rb') as f: d = f.read()
    assert d[:4] == b'DCR1'
    n = struct.unpack('<I', d[4:8])[0]; j = json.loads(d[8:8 + n])
    return j, lambda i: d[8 + n + j['vues'][i][0]:8 + n + sum(j['vues'][i])]


def decoder_maille(b, o, nv, ni, i32):
    """Inverse de coder_maille : (positions, normales, uv, indices, position suivante)."""
    def plans(n, g):
        nonlocal o
        u = np.frombuffer(b, np.uint8, n * g, o).reshape(g, n).astype(np.int64); o += n * g
        return sum(u[k] << (8 * k) for k in range(g))
    dz = lambda u: (u >> 1) ^ -(u & 1)
    r = plans(ni, 3 if i32 else 2); neuf = r == 0; ix = np.cumsum(neuf) - neuf - r
    P = np.stack([np.cumsum(dz(plans(nv, 2))).astype(np.int16) for _ in range(3)], 1)
    N = np.stack([np.cumsum(plans(nv, 1)).astype(np.int8) for _ in range(3)], 1)
    U = np.stack([np.cumsum(dz(plans(nv, 2))).astype(np.uint16) for _ in range(2)], 1)
    return P, N, U, ix, o


def triangles(P, N, U, ix):
    """Les triangles, chacun à partir de son plus petit sommet, rangés : deux maillages égaux donnent le même tableau."""
    T = np.concatenate([P.astype(int), N.astype(int), U.astype(int)], 1)[ix].reshape(-1, 3, 8)
    L = sorted(min(tuple(map(tuple, np.roll(t, -k, 0))) for k in range(3)) for t in T.tolist())
    return np.array(L)


class Mailles(unittest.TestCase):
    def test_aller_et_retour(self):
        rng = np.random.default_rng(4)
        for n, m, libre in ((200, 300, True), (200, 300, False), (3, 1, True)):
            with self.subTest(sommets=n, ordre_libre=libre):
                P = rng.integers(-32767, 32768, (n, 3)).astype(np.int16); P[: n // 3] = P[n // 3: 2 * (n // 3)]      # des sommets confondus, aux extrêmes de l'int16
                N = rng.integers(-127, 128, (n, 3)).astype(np.int8); U = rng.integers(0, 65536, (n, 2)).astype(np.uint16)
                I = np.stack([rng.permutation(n)[:3] for _ in range(m)]).ravel()
                b, nv, ni, i32 = coder_maille(P, N, U, I, libre)
                p, q, u, ix, fin = decoder_maille(b, 0, nv, ni, i32)
                self.assertEqual((fin, ni), (len(b), len(I))); self.assertLessEqual(nv, n)
                self.assertTrue(np.array_equal(triangles(P, N, U, I), triangles(p, q, u, ix)))
                if not libre: self.assertTrue(np.array_equal(P[I], p[ix]) and np.array_equal(U[I], u[ix]))      # verre : l'ordre des triangles est gardé


class Paquets(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        (cls.J, v), (cls.N, n) = paquet(LEGER), paquet(NET); cls.vue, cls.vue_net = staticmethod(v), staticmethod(n)

    def cote(self, vue, e):
        return max(Image.open(io.BytesIO(vue(e['vue']))).size)

    def test_poids(self):
        self.assertLess(os.path.getsize(LEGER), LEGER_MAX); self.assertLess(os.path.getsize(NET), NET_MAX)

    def test_chaque_image_nette_remplace_une_image_legere_plus_petite(self):
        rangs = [e['i'] for e in self.N['images']]; self.assertEqual(len(rangs), len(set(rangs)))
        for e in self.N['images']:
            self.assertLess(e['i'], len(self.J['images'])); self.assertEqual(self.cote(self.vue_net, e), e['cote'])
            self.assertGreater(e['cote'], self.cote(self.vue, self.J['images'][e['i']]), e)

    def test_meme_image(self):
        """Ramenée à la taille de la légère, l'image nette est la même : les deux paquets sortent du même passage de faire_decor.py."""
        for e in self.N['images']:
            a = Image.open(io.BytesIO(self.vue(self.J['images'][e['i']]['vue']))).convert('RGB'); b = Image.open(io.BytesIO(self.vue_net(e['vue']))).convert('RGB').resize(a.size, Image.LANCZOS)
            self.assertLess(np.abs(np.asarray(a, float) - np.asarray(b, float)).mean(), 9, e)

    def test_memoire(self):
        relief = {m.get('normal') for m in list(self.J['matieres'].values()) + [m for M in self.J['modeles'].values() for m in M['mats']]}
        n = 0
        for e in self.N['images']:
            w, h = Image.open(io.BytesIO(self.vue_net(e['vue']))).size; n += w * h * (2 if e['i'] in relief else 4) * 4 / 3
        self.assertLess(n, MEMOIRE_MAX)

    def test_toutes_les_mailles_se_lisent(self):
        b = zlib.decompress(self.vue(self.J['mailles']['vue'])); self.assertEqual(len(b), self.J['mailles']['octets']); o = 0
        for M in self.J['modeles'].values():
            for p in M['prims']:
                P, N, U, ix, o = decoder_maille(b, o, p['nv'], p['ni'], p['i32'])
                self.assertEqual((ix.min(), ix.max()), (0, p['nv'] - 1)); self.assertLess(p['mat'], len(M['mats']))
        self.assertEqual(o, len(b))

    @unittest.skipUnless(shutil.which('node'), 'Node absent de ce poste')
    def test_meme_lecture_dans_la_page(self):
        r = subprocess.run(['node', '-e', NODE, os.path.join(RACINE, 'src', 'app', '09_decodage.js'), LEGER], capture_output=True, text=True, timeout=120)
        self.assertEqual(r.returncode, 0, r.stderr[-2000:]); R = json.loads(r.stdout); sha = lambda a: hashlib.sha256(np.ascontiguousarray(a).tobytes()).hexdigest()
        e = self.J['env']; brut = np.frombuffer(zlib.decompress(self.vue(e['vue'])), np.uint8).reshape(4, -1); self.assertEqual(R['env'], sha(brut.T))
        b = zlib.decompress(self.vue(self.J['mailles']['vue'])); o = 0; prims = [p for M in self.J['modeles'].values() for p in M['prims']]
        self.assertEqual(len(R['prims']), len(prims))
        for p, k in zip(prims, R['prims']):
            P, N, U, ix, o = decoder_maille(b, o, p['nv'], p['ni'], p['i32'])
            self.assertEqual(k['ix'], sha(ix.astype(np.uint32 if p['i32'] else np.uint16))); self.assertEqual(k['nor'], sha(N))
            self.assertEqual(k['pos'], sha((np.array(p['c']) + P / 32767 * np.array(p['h'])).astype(np.float32))); self.assertEqual(k['uv'], sha((np.array(p['u0']) + U / 65535 * np.array(p['su'])).astype(np.float32)))


if __name__ == '__main__':
    unittest.main()
