"""Cuisson dans Blender des cartes de détail d'un modèle de l'atelier. Lancé par outils/modeles/cuisson.py, pas à la main :

    blender -b --factory-startup -P outils/modeles/cuisson_blender.py -- <maillage.npz> <dossier de sortie> <reglages.json>

Entrée (maillage.npz) : P (n × 3, mm), N (n × 3, normales des sommets, déjà coupées aux arêtes vives), F (m × 3, triangles),
A (n, facultatif : visibilité des sommets, 0 caché … 1 à l'air libre), U (n, facultatif : unité rigide de chaque sommet, segment
ou pièce), B (n, facultatif : plancher d'occlusion, 0 … 1), et si le modèle a un sol, les quatre coins du rectangle de sol (sol,
4 × 3) et l'unité qui le porte (sol_u).
Sortie, dans le dossier :
  - uv.npz : uv (3m × 2, coordonnées de texture par coin de triangle, convention Blender : v vers le haut) ;
  - normales.png : carte de normales dans l'espace tangent (OpenGL, +Y) : les arêtes vives y sont arrondies au rayon « rayon_normales »
                   (nœud Biseau de Cycles), c'est ce qui leur fait prendre un filet de lumière comme un vrai chanfrein ;
  - occlusion.png : occlusion ambiante à courte portée (« portee_ao »), de chaque unité seule : creux, pied des vis. L'atelier en tire aussi
                    la poussière des creux, et des deux cartes l'usure des arêtes saillantes.
Les deux images sont en données brutes (« Non-Color ») : pas de conversion sRGB.
"""
import json
import math
import os
import sys
import time

import bpy
import numpy as np

argv = sys.argv[sys.argv.index('--') + 1:]
ENTREE, SORTIE, REGLAGES = argv[:3]
R = json.load(open(REGLAGES, encoding='utf-8'))
D = np.load(ENTREE)
P, N, F = D['P'].astype(np.float32), D['N'].astype(np.float32), D['F'].astype(np.int32)
t0 = time.time()


def journal(msg):
    print(f'[cuisson {time.time() - t0:6.1f} s] {msg}', flush=True)


# ----- scène vide, Cycles sur la carte graphique (OptiX, sinon CUDA, sinon processeur) -----
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
for genre in ('OPTIX', 'CUDA'):
    try:
        prefs.compute_device_type = genre
        prefs.get_devices()
    except TypeError:
        continue
    gpus = [d for d in prefs.devices if d.type == genre]
    if gpus:
        for d in prefs.devices:
            d.use = d.type == genre
        sc.cycles.device = 'GPU'
        journal(f'carte graphique : {gpus[0].name} ({genre})')
        break
else:
    journal('pas de carte graphique : cuisson sur le processeur (lente)')

# ----- le maillage, avec ses normales coupées -----
def maillage(nom, P, N, F, uv=None, plancher=None):
    """Objet Blender d'un maillage triangulé (normales des sommets imposées) ; uv : coordonnées par coin (3m × 2)."""
    me = bpy.data.meshes.new(nom)
    me.vertices.add(len(P))
    me.vertices.foreach_set('co', P.ravel())
    me.loops.add(F.size)
    me.loops.foreach_set('vertex_index', F.ravel())
    me.polygons.add(len(F))
    me.polygons.foreach_set('loop_start', np.arange(0, F.size, 3, dtype=np.int32))
    me.update(calc_edges=True)
    me.shade_smooth()
    Nn = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    try:
        me.normals_split_custom_set_from_vertices(Nn)
    except TypeError:
        me.normals_split_custom_set_from_vertices([tuple(v) for v in Nn])
    if uv is not None:
        me.uv_layers.new(name='UV').data.foreach_set('uv', np.ascontiguousarray(uv, np.float32).ravel())
    if plancher is not None:
        me.attributes.new('plancher', 'FLOAT', 'POINT').data.foreach_set('value', np.ascontiguousarray(plancher, np.float32))
    ob = bpy.data.objects.new(nom, me)
    sc.collection.objects.link(ob)
    return ob


ob = maillage('modele', P, N, F)
me = ob.data
journal(f'{len(P)} sommets, {len(F)} triangles')

# ----- dépliage : projection « intelligente » par angle, puis rangement serré des îlots -----
bpy.context.view_layer.objects.active = ob
ob.select_set(True)
me.uv_layers.new(name='UV')
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(R['angle']), island_margin=R['marge_ilots'], area_weight=0.0,
                         correct_aspect=True, scale_to_bounds=False)
if 'A' in D.files:
    # Place dans l'atlas selon la visibilité : un îlot caché (faces jointives, intérieur d'un empilement de tôles) garde 15 % de sa
    # taille, un îlot visible toute sa taille. La place libérée va aux surfaces qu'on voit, et l'image pèse moins.
    import bmesh
    from bpy_extras import bmesh_utils
    A = D['A'].astype(np.float32)
    bm = bmesh.from_edit_mesh(me)
    uvl = bm.loops.layers.uv.active
    reduits = 0
    for ilot in bmesh_utils.bmesh_linked_uv_islands(bm, uvl):
        vis = max(float(np.mean([A[v.index] for v in f.verts])) for f in ilot)
        s = 0.15 + 0.85 * min(1.0, max(0.0, (vis - 0.05) / 0.45)) ** 0.5
        if s > 0.999:
            continue
        reduits += 1
        coins = [l[uvl] for f in ilot for l in f.loops]
        c = sum((x.uv for x in coins), coins[0].uv * 0) / len(coins)
        for x in coins:
            x.uv = c + (x.uv - c) * s
    bmesh.update_edit_mesh(me)
    journal(f'{reduits} îlots peu visibles réduits')
bpy.ops.uv.select_all(action='SELECT')
try:
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=R['marge_ilots'], shape_method='CONCAVE')
except Exception as e:                                   # le rangement de smart_project suffit à défaut
    journal(f'rangement serré impossible ({e}) : rangement de la projection gardé')
bpy.ops.object.mode_set(mode='OBJECT')
journal('dépliage fait')

# ----- coordonnées par coin (la cuisson ne les change pas) -----
uv = np.empty(len(me.loops) * 2, np.float32)
me.uv_layers['UV'].data.foreach_get('uv', uv)
uv = uv.reshape(-1, 3, 2)                                 # écrit à la fin : uv.npz dit au cache que la cuisson est finie

# ----- un objet par unité rigide -----
# Un segment de robot (ou une pièce d'organe, que l'inspecteur écarte) bouge par rapport aux autres : l'ombre qu'un voisin lui
# porte à q = 0 serait fausse dès qu'il tourne ou coulisse (la tige du SCARA sortirait de l'écrou noircie). Chaque unité est donc
# un objet à part, et l'occlusion ne voit que lui (only_local). Le sol rejoint l'unité du pied, avec des coordonnées dégénérées :
# il fait de l'ombre, il n'est jamais cuit. « plancher » relève l'occlusion d'une surface (gorge de la tige : reflets, pas de crasse).
U = D['U'].astype(np.int64) if 'U' in D.files else np.zeros(len(P), np.int64)
B = D['B'].astype(np.float32) if 'B' in D.files else None
Uf = U[F[:, 0]]
objets = []
for u in np.unique(Uf):
    fi = np.nonzero(Uf == u)[0]
    vu, inv = np.unique(F[fi], return_inverse=True)
    Pu, Nu, Fu, uvu = P[vu], N[vu], inv.reshape(-1, 3).astype(np.int32), uv[fi].reshape(-1, 2)
    Bu = B[vu] if B is not None else None
    if 'sol' in D.files and u == int(D['sol_u']):
        s = D['sol'].astype(np.float32); n0 = len(Pu)
        Pu = np.vstack([Pu, s]); Nu = np.vstack([Nu, np.tile([0, 0, 1], (4, 1))])
        Fu = np.vstack([Fu, np.array([[0, 1, 2], [0, 2, 3]], np.int32) + n0])
        uvu = np.vstack([uvu, np.full((6, 2), 3.0, np.float32)])
        Bu = np.r_[Bu, np.zeros(4, np.float32)] if Bu is not None else None
    objets.append(maillage(f'unite{u}', Pu, Nu, Fu, uvu, Bu))
bpy.data.objects.remove(ob, do_unlink=True)
journal(f'{len(objets)} unités rigides')

# ----- matière de cuisson -----
mat = bpy.data.materials.new('cuisson')
mat.use_nodes = True
nt = mat.node_tree
nt.nodes.clear()
lien = nt.links.new


def noeud(genre, **proprietes):
    n = nt.nodes.new(genre)
    for k, v in proprietes.items():
        setattr(n, k, v)
    return n



sortie = noeud('ShaderNodeOutputMaterial')
# carte de normales : biseau de Cycles branché sur la normale d'un BSDF
biseau_n = noeud('ShaderNodeBevel', samples=R['ech_biseau'])
biseau_n.inputs['Radius'].default_value = R['rayon_normales']
bsdf = noeud('ShaderNodeBsdfPrincipled')
lien(biseau_n.outputs['Normal'], bsdf.inputs['Normal'])
# occlusion fine : émission = facteur d'occlusion à courte portée (les creux, le pied des vis), de l'unité seule, relevée au
# plancher : AO + (1 - AO) × plancher
ao = noeud('ShaderNodeAmbientOcclusion', samples=R['ech_ao'], only_local=True)
ao.inputs['Distance'].default_value = R['portee_ao']
plancher = noeud('ShaderNodeAttribute', attribute_name='plancher')
reste = noeud('ShaderNodeMath', operation='SUBTRACT')
reste.inputs[0].default_value = 1.0
lien(ao.outputs['AO'], reste.inputs[1])
releve = noeud('ShaderNodeMath', operation='MULTIPLY')
lien(reste.outputs[0], releve.inputs[0]); lien(plancher.outputs['Fac'], releve.inputs[1])
somme = noeud('ShaderNodeMath', operation='ADD')
lien(ao.outputs['AO'], somme.inputs[0]); lien(releve.outputs[0], somme.inputs[1])
emission = noeud('ShaderNodeEmission')
lien(somme.outputs[0], emission.inputs['Color'])
image_n = noeud('ShaderNodeTexImage')
for o in objets:
    o.data.materials.append(mat)


def image(nom, fond):
    res = R['resolution']
    im = bpy.data.images.new(nom, res, res, alpha=False, float_buffer=False, is_data=True)
    im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(np.tile(np.array(fond, np.float32), res * res))
    return im


def cuire(genre, im, surface, ech, **kw):
    for l in list(sortie.inputs['Surface'].links):
        nt.links.remove(l)
    lien(surface, sortie.inputs['Surface'])
    image_n.image = im
    nt.nodes.active = image_n
    sc.cycles.samples = ech
    sc.render.bake.margin = R['marge_px']
    sc.render.bake.margin_type = 'EXTEND'
    bpy.ops.object.select_all(action='DESELECT')
    for o in objets:                                     # toutes les unités écrivent dans la même image
        o.select_set(True)
    bpy.context.view_layer.objects.active = objets[0]
    bpy.ops.object.bake(type=genre, margin=R['marge_px'], margin_type='EXTEND', use_clear=False, **kw)
    im.filepath_raw = os.path.join(SORTIE, im.name + '.png')
    im.file_format = 'PNG'
    im.save()
    journal(f'{im.name} cuite ({R["resolution"]} px)')


cuire('NORMAL', image('normales', (0.5, 0.5, 1.0, 1.0)), bsdf.outputs['BSDF'], R['ech_normales'], normal_space='TANGENT')
cuire('EMIT', image('occlusion', (1.0, 1.0, 1.0, 1.0)), emission.outputs['Emission'], R['ech_occlusion'])

np.savez(os.path.join(SORTIE, 'uv.npz'), uv=uv.reshape(-1, 2))
journal('fini')
