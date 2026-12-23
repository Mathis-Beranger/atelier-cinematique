"""GLB compacts (glbio.compacter / decompacter, extension ATELIER_compact) : ce qui est lu est ce qui a été écrit, en Python et dans la page.

    outils/.venv/Scripts/python.exe -m unittest discover -s outils/modeles -p test_glbio.py

Python : aller et retour sur un modèle d'essai (toutes les sortes de primitives) et sur les modèles livrés. Page : les fonctions de
src/app/09_decodage.js, lancées par Node, rendent les mêmes octets que decompacter(), avec le dépliage du navigateur et avec le dépliage de
secours (decInflate) ; sauté si Node n'est pas là."""
import glob, json, os, shutil, struct, subprocess, sys, tempfile, unittest
import numpy as np

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(os.path.dirname(ICI))
sys.path.insert(0, ICI)
from glbio import COMPACT, GRILLE, UV_BITS, _deplier, _octaedre, accesseur, charger, compacter, decompacter, emballer, est_compact   # noqa: E402


def sphere(nu, nv, r):
    """Sphère fermée : positions, normales unitaires, triangles."""
    u, v = np.meshgrid(np.arange(nu + 1) * 2 * np.pi / nu, np.arange(nv + 1) * np.pi / nv)
    N = np.stack([np.cos(u) * np.sin(v), np.sin(u) * np.sin(v), np.cos(v)], -1).reshape(-1, 3)
    a = (np.arange(nv)[:, None] * (nu + 1) + np.arange(nu)).ravel()
    return N * r, N, np.concatenate([np.stack([a, a + nu + 1, a + 1], 1), np.stack([a + 1, a + nu + 1, a + nu + 2], 1)])


def modele(prims, brut=b'vue quelconque', image=b'RIFFxxxxWEBP'):
    """(JSON, binaire) d'un glTF de la forme écrite par faire_atelier_glb.py. prims : (racine, P, N, AO de 0 à 127, UV ou None, triangles, pièces).
    Normales : celles que le format sait écrire (octaèdre déplié), en int16 ; l'arrondi lui-même : test_precision_des_normales."""
    j = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [], 'accessors': [], 'bufferViews': [],
         'materials': [{'name': 'm'}], 'images': [{'bufferView': 0, 'mimeType': 'image/webp'}]}
    b = bytearray()

    def vue(octets, **k):
        b.extend(b'\0' * (-len(b) % 4)); j['bufferViews'].append({'buffer': 0, 'byteOffset': len(b), 'byteLength': len(octets), **k}); b.extend(octets)
        return len(j['bufferViews']) - 1

    def acc(v, ct, n, t, **k):
        j['accessors'].append({'bufferView': v, 'componentType': ct, 'count': n, 'type': t, **k}); return len(j['accessors']) - 1
    vue(image)
    for racine, P, N, O, uv, F, pieces in prims:
        n = len(P); P = P.astype(np.float32)
        no = np.c_[_deplier(_octaedre(N.astype(float))), np.floor(O / 127 * 32767 + 0.5)]
        vn = vue(no.astype(np.int16).tobytes(), byteStride=8)
        at = {'POSITION': acc(vue(P.tobytes()), 5126, n, 'VEC3', min=P.min(0).tolist(), max=P.max(0).tolist()),
              'NORMAL': acc(vn, 5122, n, 'VEC3', byteOffset=0, normalized=True), '_AO': acc(vn, 5122, n, 'SCALAR', byteOffset=6, normalized=True)}
        if uv is not None: at['TEXCOORD_0'] = acc(vue(uv.tobytes()), 5123 if uv.dtype == np.uint16 else 5126, n, 'VEC2', normalized=uv.dtype == np.uint16)
        I = F.reshape(-1); large = n > 65535
        p = {'attributes': at, 'indices': acc(vue(I.astype(np.uint32 if large else np.uint16).tobytes()), 5125 if large else 5123, len(I), 'SCALAR'), 'material': 0}
        if pieces: p['extras'] = {'pieces': pieces}
        j['meshes'].append({'name': f'maille{len(j["meshes"])}', 'primitives': [p]})
        j['nodes'] += [{'name': racine, 'children': [len(j['nodes']) + 1]}, {'name': 'c', 'mesh': len(j['meshes']) - 1}]
        j['scenes'][0]['nodes'].append(len(j['nodes']) - 2)
    vue(brut)
    b.extend(b'\0' * (-len(b) % 4)); j['buffers'] = [{'byteLength': len(b)}]
    return j, bytes(b)


def triangles(j, b, p):
    """Par pièce, ses triangles rangés : (entiers exacts : position sur la grille, normale, occlusion ; coordonnées de l'atlas). Ni l'ordre des
    triangles d'une pièce, ni le sommet par lequel chacun commence, ni la numérotation des sommets ne comptent ; le sens de parcours, si."""
    a = p['attributes']; I = np.asarray(accesseur(j, b, p['indices'])).reshape(-1).astype(np.int64)
    octets = lambda k: np.asarray(accesseur(j, b, a[k])) * 32767
    K = np.concatenate([np.round(np.asarray(accesseur(j, b, a['POSITION'])).astype(float) * GRILLE), np.round(octets('NORMAL')),
                        np.round(octets('_AO')).reshape(-1, 1)], 1).astype(np.int64)
    U = np.asarray(accesseur(j, b, a['TEXCOORD_0']), float) if 'TEXCOORD_0' in a else np.zeros((len(K), 2))
    _, rang = np.unique(np.concatenate([K, np.round(U * 256)], 1), axis=0, return_inverse=True); rang = rang.reshape(-1)
    T = I.reshape(-1, 3); r = rang[T]; k = np.argmin(r, 1)[:, None]
    T = np.take_along_axis(T, (k + np.arange(3)) % 3, 1)
    for _, d, n in p.get('extras', {}).get('pieces') or [('', 0, len(I))]:
        t = T[d // 3:(d + n) // 3]; C = K[t].reshape(len(t), -1); u = U[t].reshape(len(t), -1)
        o = np.lexsort(np.concatenate([C, np.round(u * 64)], 1).T[::-1])
        yield C[o], u[o]


def alea(graine=1):
    r = np.random.default_rng(graine); prims = []
    P, N, F = sphere(48, 24, 37.3); O = r.integers(0, 128, len(P))
    prims.append(('robot', P + [120.37, -900.4, 1500.2], N, O, r.integers(0, 65536, (len(P), 2)).astype(np.uint16), F, [['a', 0, 300], ['b', 300, 3 * len(F) - 300]]))
    prims.append(('organe', P, N, O, r.random((len(P), 2)).astype(np.float32), F, None))
    prims.append(('organe', P * [1, 1, 0], r.normal(size=(len(P), 3)), O, None, F[::-1], None))
    P, N, F = sphere(400, 200, 800.0)                                       # plus de 65 536 sommets : indices de 32 bits, écarts de position sur 3 octets
    prims.append(('robot', r.permutation(P) * 5.2, N, np.zeros(len(P), int), None, F, None))     # jusqu'à 4,16 m : presque toute la plage
    return modele(prims)


class Compact(unittest.TestCase):
    def memes(self, j, b, j2, b2):
        """Mêmes pièces, mêmes triangles : positions à une demi-division près, normales et occlusion à l'entier, coordonnées de l'atlas à 1/8 de pixel (4096)."""
        self.assertEqual([m['name'] for m in j['meshes']], [m['name'] for m in j2['meshes']])
        self.assertEqual(j['nodes'], j2['nodes']); self.assertEqual(j.get('materials'), j2.get('materials'))
        for m, m2 in zip(j['meshes'], j2['meshes']):
            for p, p2 in zip(m['primitives'], m2['primitives']):
                self.assertEqual(p.get('extras'), p2.get('extras'))
                for (C, u), (C2, u2) in zip(triangles(j, b, p), triangles(j2, b2, p2)):
                    self.assertTrue(np.array_equal(C, C2), m['name'])
                    self.assertLessEqual(np.abs(u - u2).max(initial=0), 1 / 8 / 4096 + 0.5 / 65535, m['name'])      # + l'arrondi sur 16 bits
                q = np.asarray(accesseur(j2, b2, p2['attributes']['POSITION'])); a = j2['accessors'][p2['attributes']['POSITION']]
                self.assertTrue(np.allclose(q.min(0), a['min']) and np.allclose(q.max(0), a['max']))

    def test_aller_retour(self):
        j, b = alea()
        octets = emballer(*compacter(j, b)); self.assertTrue(est_compact(octets)); self.assertFalse(est_compact(emballer(j, b)))
        with tempfile.TemporaryDirectory() as d:
            f = os.path.join(d, 'x.glb')
            with open(f, 'wb') as fh: fh.write(octets)
            j2, b2 = charger(f)
        self.assertNotIn('mailles', j2); self.assertNotIn(COMPACT, json.dumps(j2))
        self.memes(j, b, j2, b2)
        vue = lambda j, b, k: b[j['bufferViews'][k]['byteOffset']:][:j['bufferViews'][k]['byteLength']]
        self.assertEqual(vue(j2, b2, 0), b'RIFFxxxxWEBP'); self.assertEqual(vue(j2, b2, -1), b'vue quelconque')

    def test_trop_loin_refuse(self):
        P, N, F = sphere(8, 4, 4300.0)
        with self.assertRaises(AssertionError):
            compacter(*modele([('robot', P, N, np.zeros(len(P), int), None, F, None)]))

    def test_precision_des_normales(self):
        """Écart d'une normale écrite puis relue : 0,12° au plus, 0,04° en moyenne ; sur trois octets (le format d'avant), 0,35° et 0,2°."""
        N = np.random.default_rng(4).normal(size=(200000, 3)); N /= np.linalg.norm(N, axis=1)[:, None]
        N = np.r_[N, np.eye(3), -np.eye(3)]; M = _deplier(_octaedre(N)) / 32767
        e = np.degrees(np.linalg.norm(np.cross(N, M), axis=1)); self.assertLess(e.max(), 0.125); self.assertLess(e.mean(), 0.05); self.assertGreater((N * M).sum(1).min(), 0.99)
        self.assertTrue(np.array_equal(_deplier(_octaedre(M)), np.round(M * 32767)))                 # relue, elle ne bouge plus

    def test_deterministe_et_stable(self):
        """Mêmes entrées, mêmes octets (les empreintes de la chaîne en dépendent) ; un modèle déjà arrondi ne bouge plus."""
        j, b = alea(); d = compacter(j, b); self.assertEqual(emballer(*d), emballer(*compacter(j, b)))
        j2, b2 = decompacter(*d); j3, b3 = decompacter(*compacter(j2, b2))
        self.memes(j2, b2, j3, b3)

    def test_modeles_livres(self):
        """Tous les GLB livrés sont compacts, se relisent, et leurs coordonnées d'atlas tiennent sur UV_BITS bits."""
        self.assertEqual(UV_BITS, 14)                                       # recopié dans decMailles (src/app/09_decodage.js)
        chemins = [os.path.join(RACINE, 'glb_atelier', 'atelier_modeles.glb')] + glob.glob(os.path.join(RACINE, 'glb_site', '*', '*.glb'))
        for f in chemins:
            with open(f, 'rb') as fh: self.assertTrue(est_compact(fh.read()), f)
            j, b = charger(f); self.assertGreater(len(j['meshes']), 0); self.assertEqual(j['buffers'][0]['byteLength'], len(b))
            for m in j['meshes']:
                for p in m['primitives']:
                    I = np.asarray(accesseur(j, b, p['indices'])); self.assertLess(int(I.max()), j['accessors'][p['attributes']['POSITION']]['count'])


NODE = r"""
const fs = require('fs'), crypto = require('crypto'), [src, secours, ...F] = process.argv.slice(1);
const g = new Function('DecompressionStream', fs.readFileSync(src, 'utf8') + '\nreturn { decGlb, decInflate };')(secours === '1' ? undefined : DecompressionStream);
const bilan = ({ J, bin }) => {      // places distinctes, arêtes libres, boîte et aire de chaque maille ; les pièces se suivent et couvrent tout
  const A = J.accessors, V = J.bufferViews;
  return J.meshes.map(m => { const id = new Map(), ar = new Map(), B = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; let aire = 0, tri = 0;
    m.primitives.forEach(p => { const a = A[p.attributes.POSITION], i = A[p.indices], P = new Float32Array(bin, V[a.bufferView].byteOffset, 3 * a.count), I = new (i.componentType === 5125 ? Uint32Array : Uint16Array)(bin, V[i.bufferView].byteOffset, i.count);
      const w = k => { const q = [0, 1, 2].map(c => Math.round(P[3 * k + c] * 1000)).join('/'); if (!id.has(q)) id.set(q, id.size); return id.get(q); };
      P.forEach((x, k) => { B[k % 3] = Math.min(B[k % 3], x); B[3 + k % 3] = Math.max(B[3 + k % 3], x); }); tri += I.length / 3;
      for (let t = 0; t < I.length; t += 3) { const T = [0, 1, 2].map(c => w(I[t + c])), [u, v] = [1, 2].map(k => [0, 1, 2].map(c => P[3 * I[t + k] + c] - P[3 * I[t] + c])); aire += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
        T.forEach((x, c) => { const y = T[(c + 1) % 3]; if (x !== y) { const q = Math.min(x, y) + '-' + Math.max(x, y); ar.set(q, (ar.get(q) || 0) + 1); } }); }
      if (((p.extras || {}).pieces || []).reduce((s, x) => x[1] === s ? s + x[2] : NaN, 0) !== (p.extras && p.extras.pieces ? I.length : 0)) throw new Error('pièces'); });
    return { nom: m.name, tri, aire, B, libres: [...ar.values()].filter(n => n === 1).length }; });
};
(async () => {
  for (const f of F) {
    const b = fs.readFileSync(f), { J, bin } = await g.decGlb(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), !f.endsWith('r3.glb'));      // r3 : machine ordinaire ; les autres, qui n'ont pas de peau à lisser : machine forte
    J.accessors.forEach(a => { delete a.min; delete a.max; }); const s = [];
    J.meshes.forEach(m => m.primitives.forEach(p => { s.push(p.sphere); delete p.sphere; }));
    fs.writeFileSync(f + '.json', JSON.stringify({ J, s, sha: crypto.createHash('sha256').update(new Uint8Array(bin)).digest('hex') }));
    if (f.endsWith('r3.glb')) fs.writeFileSync(f + '.bin', new Uint8Array(bin));
    if (secours === '0' && f.endsWith('r3.glb')) { const lu = fin => g.decGlb(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), fin).then(bilan); fs.writeFileSync(f + '.lisse.json', JSON.stringify([await lu(false), await lu(true)])); }
  }
})().catch(e => { console.error(e); process.exit(1); });
"""


def sur_huit_bits(j, b):
    """Ce que la page garde sur une machine ordinaire : normales et occlusion ramenées à un octet, dans la place des vues de 16 bits."""
    b, r = bytearray(b), lambda x: np.floor(x + 0.5)
    for m in j['meshes']:
        for p in m['primitives']:
            n, o = (j['accessors'][p['attributes'][k]] for k in ('NORMAL', '_AO')); v = j['bufferViews'][n['bufferView']]
            M = np.frombuffer(bytes(b), np.int16, 4 * n['count'], v['byteOffset']).reshape(-1, 4) / 32767
            t = r(M * 127).astype(np.int8).tobytes(); b[v['byteOffset']:v['byteOffset'] + v['byteLength']] = t + b'\0' * (v['byteLength'] - len(t))
            n['componentType'] = o['componentType'] = 5120; o['byteOffset'] = 3; v['byteStride'] = 4
    return j, bytes(b)


@unittest.skipUnless(shutil.which('node'), 'Node absent de ce poste')
class MemeDecodageDansLaPage(unittest.TestCase):
    def comparer(self, secours):
        import hashlib
        with tempfile.TemporaryDirectory() as d:
            F = [os.path.join(d, 'essai.glb'), os.path.join(d, 'ordinaire.glb')]
            with open(F[0], 'wb') as fh: fh.write(emballer(*compacter(*alea(2))))
            with open(F[1], 'wb') as fh: fh.write(emballer(*alea(3)))                # un GLB ordinaire se lit aussi
            for n in ('organes/servo60', 'organes/bloc_abb', 'robots/r3'):
                F.append(os.path.join(d, os.path.basename(n) + '.glb')); shutil.copy(os.path.join(RACINE, 'glb_site', n + '.glb'), F[-1])
            r = subprocess.run(['node', '-e', NODE, os.path.join(RACINE, 'src', 'app', '09_decodage.js'), secours, *F], capture_output=True, text=True, timeout=120)
            self.assertEqual(r.returncode, 0, r.stderr[-2000:])
            for f in F:
                j, b = charger(f)
                if f.endswith('r3.glb'): j, b = sur_huit_bits(j, b)
                with open(f + '.json', encoding='utf-8') as fh: k = json.load(fh)
                S = iter(k['s'])
                for m in j['meshes']:
                    for p in m['primitives']:
                        a = j['accessors'][p['attributes']['POSITION']]; c = (np.array(a['min']) + a['max']) / 2; s = next(S)
                        P = np.asarray(accesseur(j, b, p['attributes']['POSITION']), float)
                        self.assertTrue(np.allclose(s[:3], c, atol=1e-3)); self.assertAlmostEqual(s[3], np.linalg.norm(P - c, axis=1).max(), delta=1e-2)
                for a in j['accessors']: a.pop('min', None); a.pop('max', None)
                self.assertEqual(j, k['J'], f)
                if not f.endswith('r3.glb'): self.assertEqual(hashlib.sha256(b).hexdigest(), k['sha'], f); continue
                with open(f + '.bin', 'rb') as fh: e = np.abs(np.frombuffer(fh.read(), np.int8).astype(int) - np.frombuffer(b, np.int8))      # arrondi en une fois (page) ou en deux (sur_huit_bits)
                self.assertLessEqual(e.max(), 1); self.assertLess((e > 0).mean(), 0.01)

            if secours == '0':                                              # peaux lissées de la machine forte : plus de triangles, ni fente ni bosse
                with open(F[-1] + '.lisse.json', encoding='utf-8') as fh: avant, apres = json.load(fh)
                self.assertGreater(sum(m['tri'] for m in apres), 1.02 * sum(m['tri'] for m in avant))      # les peaux coulées (fonderie_sr3ia.py) ont déjà des facettes fines : il en reste peu à affiner
                for m, n in zip(avant, apres):
                    self.assertEqual(m['libres'], n['libres'], m['nom']); self.assertLess(abs(n['aire'] / m['aire'] - 1), 0.03, m['nom'])      # + 2 % : les cordes d'un cylindre deviennent des arcs
                    self.assertLess(np.abs(np.array(m['B']) - n['B']).max(), 0.6, m['nom'])

    def test_depliage_du_navigateur(self): self.comparer('0')
    def test_depliage_de_secours(self): self.comparer('1')


if __name__ == '__main__':
    unittest.main()
