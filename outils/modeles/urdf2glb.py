"""URDF -> GLB en gardant la chaîne cinématique : un nœud par liaison (nom = nom du lien URDF),
imbriqués comme dans l'URDF, posés à q = 0. Repère glTF Y-haut (nœud racine 'zup_to_yup').
Écrit aussi <nom>.joints.json : articulations (parent, enfant, type, axe, origine, butées).
Usage : python urdf2glb.py robot.urdf racine_du_depot sortie.glb
"""
import sys, os, json, math
import numpy as np
import xml.etree.ElementTree as ET
import trimesh
from trimesh.visual.material import PBRMaterial
from trimesh.transformations import euler_matrix, translation_matrix, rotation_matrix

urdf, root, out = sys.argv[1], sys.argv[2], sys.argv[3]

# Index de tous les maillages du dépôt, pour résoudre package://pkg/chemin et file://
index = []
for d, _, fs in os.walk(root):
    for f in fs:
        if f.lower().endswith(('.stl', '.dae', '.obj')):
            index.append(os.path.join(d, f).replace('\\', '/'))

def resolve(fn):
    fn = fn.replace('\\', '/')
    rel = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(urdf)), fn))
    if not fn.startswith(('package://', 'file://')) and os.path.isfile(rel):
        return rel
    for p in ('package://', 'file://'):
        if fn.startswith(p):
            fn = fn[len(p):]
    if os.path.isfile(fn):
        return fn
    parts = fn.split('/')
    for k in range(len(parts)):  # suffixe le plus long qui existe
        suf = '/' + '/'.join(parts[k:])
        hits = [p for p in index if p.lower().endswith(suf.lower())]
        if hits:
            return sorted(hits, key=len)[0]
    raise FileNotFoundError(fn)

def origin(el):
    o = el.find('origin') if el is not None else None
    xyz = [0, 0, 0]; rpy = [0, 0, 0]
    if o is not None:
        xyz = [float(v) for v in o.get('xyz', '0 0 0').split()]
        rpy = [float(v) for v in o.get('rpy', '0 0 0').split()]
    return translation_matrix(xyz) @ euler_matrix(*rpy, axes='sxyz'), xyz, rpy

tree = ET.parse(urdf).getroot()
named = {}
for m in tree.findall('material'):
    c = m.find('color')
    if c is not None:
        named[m.get('name')] = [float(v) for v in c.get('rgba').split()]

def color_of(vis):
    m = vis.find('material')
    if m is None:
        return [0.72, 0.74, 0.78, 1]
    c = m.find('color')
    if c is not None:
        return [float(v) for v in c.get('rgba').split()]
    return named.get(m.get('name'), [0.72, 0.74, 0.78, 1])

def load_geom(g):
    if g.find('mesh') is not None:
        me = g.find('mesh')
        path = resolve(me.get('filename'))
        obj = trimesh.load(path, force='mesh', process=False)
        sc = [float(v) for v in me.get('scale', '1 1 1').split()]
        obj.apply_scale(sc)
        return obj, path
    if g.find('box') is not None:
        return trimesh.creation.box([float(v) for v in g.find('box').get('size').split()]), 'box'
    if g.find('cylinder') is not None:
        c = g.find('cylinder')
        return trimesh.creation.cylinder(float(c.get('radius')), float(c.get('length'))), 'cylinder'
    if g.find('sphere') is not None:
        return trimesh.creation.icosphere(2, float(g.find('sphere').get('radius'))), 'sphere'
    return None, None

links = {l.get('name'): l for l in tree.findall('link')}
joints = tree.findall('joint')
children = {}
child_set = set()
jinfo = []
for j in joints:
    p, c = j.find('parent').get('link'), j.find('child').get('link')
    children.setdefault(p, []).append(j)
    child_set.add(c)
    T, xyz, rpy = origin(j)
    ax = j.find('axis'); lim = j.find('limit'); mim = j.find('mimic')
    jinfo.append({'name': j.get('name'), 'type': j.get('type'), 'parent': p, 'child': c,
                  'xyz': xyz, 'rpy': rpy,
                  'axis': [float(v) for v in ax.get('xyz').split()] if ax is not None else None,
                  'lower': float(lim.get('lower')) if lim is not None and lim.get('lower') else None,
                  'upper': float(lim.get('upper')) if lim is not None and lim.get('upper') else None,
                  'mimic': mim.get('joint') if mim is not None else None})

roots = [n for n in links if n not in child_set]
scene = trimesh.Scene()
zup = rotation_matrix(-math.pi / 2, [1, 0, 0])
scene.graph.update(frame_from=scene.graph.base_frame, frame_to='zup_to_yup', matrix=zup)
used = set(); missing = []

def add_link(name, parent, T):
    node = name + "_link" if name == scene.graph.base_frame else name
    scene.graph.update(frame_from=parent, frame_to=node, matrix=T)
    for i, vis in enumerate(links[name].findall('visual')):
        try:
            mesh, src = load_geom(vis.find('geometry'))
        except FileNotFoundError as e:
            missing.append(str(e)); continue
        if mesh is None:
            continue
        if vis.find('material') is None and getattr(mesh.visual, 'kind', None) in ('texture', 'face', 'vertex'):
            pass  # garder les couleurs du fichier (OBJ + MTL, DAE)
        else:
          mesh.visual = trimesh.visual.TextureVisuals(material=PBRMaterial(
            baseColorFactor=[int(255 * min(1, max(0, v))) for v in color_of(vis)],
              metallicFactor=0.3, roughnessFactor=0.55))
        Tv, _, _ = origin(vis)
        scene.add_geometry(mesh, node_name=f'{name}__visual{i}', geom_name=f'{name}__visual{i}',
                           parent_node_name=node, transform=Tv)
        used.add(src)
    for j in children.get(name, []):
        c = j.find('child').get('link')
        Tj, _, _ = origin(j)
        add_link(c, node, Tj)

for r in roots:
    add_link(r, 'zup_to_yup', np.eye(4))

os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
scene.export(out)
json.dump({'source_urdf': os.path.basename(urdf), 'units': 'metres', 'up': 'Y (glTF) ; URDF Z-haut tourné par le nœud zup_to_yup',
           'roots': roots, 'joints': jinfo}, open(out[:-4] + '.joints.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(f'{os.path.basename(out)} : {len(links)} liens, {len(jinfo)} articulations, {len(scene.geometry)} maillages,'
      f' {sum(len(g.faces) for g in scene.geometry.values())} triangles, {os.path.getsize(out)/1e6:.1f} Mo',
      ('MANQUANTS: ' + ', '.join(missing[:5])) if missing else '')
