"""Lecture d'un fichier COLLADA (.dae) en triangles par matériau, dans le repère du fichier (unité appliquée).
Suffisant pour les maillages « visual » des paquets ROS (polylist / triangles, nœuds à matrice)."""
import xml.etree.ElementTree as ET
import numpy as np

def _ns(t): return t.split('}')[0] + '}' if t.startswith('{') else ''

def lire(chemin):
    """Rend {nom_materiau: (T, 3, 3) triangles en mètres} et {nom_materiau: couleur diffuse rgba}."""
    r = ET.parse(chemin).getroot(); n = _ns(r.tag)
    unite = float((r.find(f'{n}asset/{n}unit').get('meter')) if r.find(f'{n}asset/{n}unit') is not None else 1)
    # couleurs : effect -> material
    eff = {}
    for e in r.iter(f'{n}effect'):
        c = e.find(f'.//{n}diffuse/{n}color')
        eff[e.get('id')] = [float(x) for x in c.text.split()] if c is not None else [0.8, 0.8, 0.8, 1]
    mats = {}
    for m in r.iter(f'{n}material'):
        ie = m.find(f'{n}instance_effect')
        if ie is not None: mats[m.get('id')] = (m.get('name') or m.get('id'), eff.get(ie.get('url')[1:], [0.8] * 4))
    geos = {}
    for g in r.iter(f'{n}geometry'):
        mesh = g.find(f'{n}mesh'); src = {}
        for s in mesh.findall(f'{n}source'):
            fa = s.find(f'{n}float_array'); acc = s.find(f'.//{n}accessor')
            src[s.get('id')] = np.array(fa.text.split(), float).reshape(-1, int(acc.get('stride', 3)))
        verts = {v.get('id'): v.find(f"{n}input[@semantic='POSITION']").get('source')[1:] for v in mesh.findall(f'{n}vertices')}
        parts = []
        for tag in ('triangles', 'polylist', 'polygons'):
            for pl in mesh.findall(f'{n}{tag}'):
                ins = pl.findall(f'{n}input'); stride = max(int(i.get('offset')) for i in ins) + 1
                vi = [i for i in ins if i.get('semantic') == 'VERTEX'][0]
                pos = src[verts[vi.get('source')[1:]]]
                p = np.array(pl.find(f'{n}p').text.split(), np.int64).reshape(-1, stride)[:, int(vi.get('offset'))]
                if tag == 'polylist':
                    vc = np.array(pl.find(f'{n}vcount').text.split(), int)
                    if not (vc == 3).all():   # éventail
                        tri, k = [], 0
                        for c in vc:
                            for t in range(1, c - 1): tri += [p[k], p[k + t], p[k + t + 1]]
                            k += c
                        p = np.array(tri)
                parts.append((pl.get('material'), pos[p].reshape(-1, 3, 3)))
        geos[g.get('id')] = parts
    out, couleurs = {}, {}
    def visite(node, M):
        mt = node.find(f'{n}matrix')
        if mt is not None: M = M @ np.array(mt.text.split(), float).reshape(4, 4)
        for tr in node.findall(f'{n}translate'): T = np.eye(4); T[:3, 3] = [float(x) for x in tr.text.split()]; M = M @ T
        for ig in node.findall(f'{n}instance_geometry'):
            bind = {im.get('symbol'): im.get('target')[1:] for im in ig.iter(f'{n}instance_material')}
            for sym, tri in geos[ig.get('url')[1:]]:
                mid = bind.get(sym, sym); nom, col = mats.get(mid, (mid, [0.8] * 4))
                t = tri.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
                out.setdefault(nom, []).append(t.reshape(-1, 3, 3) * unite); couleurs[nom] = col
        for c in node.findall(f'{n}node'): visite(c, M)
    for vs in r.iter(f'{n}visual_scene'):
        for nd in vs.findall(f'{n}node'): visite(nd, np.eye(4))
    return {k: np.concatenate(v) for k, v in out.items()}, couleurs
