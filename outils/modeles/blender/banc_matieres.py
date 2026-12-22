"""Banc d'essai des matières photo, côté Cycles (lancé par outils/captures/banc_matieres.py). blender -b -P banc_matieres.py -- banc.json

Mêmes pièces, même vue, mêmes lumières (INSP_STUDIO) que la page ; chaque strie de la carte est ici une vraie normale, suivie par des centaines de rayons."""
import json, math, os, sys

import bpy
import numpy as np
from mathutils import Vector

J = json.load(open(sys.argv[sys.argv.index('--') + 1], encoding='utf-8'))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from apercu import _gpu, _vise  # noqa: E402

C = json.load(open(os.path.join(J['cartes'], 'cartes.json'), encoding='utf-8'))
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; bpy.ops.preferences.addon_enable(module='cycles'); _gpu(sc)


def image(nom, a):
    """Image flottante, non colorimétrique, a : (h, l, 3), première ligne en haut."""
    h, l = a.shape[:2]; im = bpy.data.images.new(nom, l, h, float_buffer=True, is_data=True); q = np.ones((h, l, 4), np.float32); q[..., :3] = a[::-1]; im.pixels.foreach_set(q.ravel()); im.pack(); return im


_lues = {}


def carte(nom):
    """(pentes x, y ; B ; A) d'une carte : quatre quadrants gris."""
    if nom not in _lues:
        im = bpy.data.images.load(os.path.join(J['cartes'], nom + '.webp')); im.colorspace_settings.name = 'Non-Color'; w, h = im.size; q = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(q)
        g = q.reshape(h, w, 4)[::-1, :, 0]; n = w // 2; c = C['site'][nom]; _lues[nom] = ((g[:n, :n] * 2 - 1) * c['max'][0], (g[:n, n:] * 2 - 1) * c['max'][1], g[n:, :n], g[n:, n:], c['mm'])
    return _lues[nom]


def matiere(nom, info, spec):
    """spec : [carte, force, échelle] ou None. La même fiche que la page, sans défauts."""
    f = info['f']; m = bpy.data.materials.new(nom); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; metal = 'F' in f
    F = (f['F'] or info['teinte']) if metal else None; D = None if metal else (f.get('d') or info['teinte']); a0 = f['a']; n1 = f.get('f', 0.04); b.inputs['Metallic'].default_value = 1 if metal else 0
    b.inputs['IOR'].default_value = (1 + math.sqrt(n1)) / (1 - math.sqrt(n1)); base = np.array(F if metal else D, np.float32); b.inputs['Base Color'].default_value = (*base, 1); b.inputs['Roughness'].default_value = math.sqrt(a0)
    if spec:
        sx, sy, B, A, mm = carte(spec[0]); k = spec[1]; nn = np.stack([-sx * k, -sy * k, np.ones_like(sx)], -1); nn /= np.linalg.norm(nn, axis=-1, keepdims=True)
        occ = 1 + (np.clip(B * 1.15, 0, 1) - 1) * f.get('b', 0); alpha = a0 * 2 ** ((A * 2 - 1) * f.get('va', 0))
        t = []
        for n, a in (('n', nn * .5 + .5), ('c', base * occ[..., None]), ('r', np.repeat(np.sqrt(np.clip(alpha, 1e-4, 1))[..., None], 3, -1))):
            x = nt.nodes.new('ShaderNodeTexImage'); x.image = image(f'{nom}_{spec[0]}_{n}', a); t.append(x)
        nm = nt.nodes.new('ShaderNodeNormalMap'); nm.space = 'TANGENT'; nt.links.new(t[0].outputs[0], nm.inputs['Color']); nt.links.new(nm.outputs[0], b.inputs['Normal']); nt.links.new(t[1].outputs[0], b.inputs['Base Color']); nt.links.new(t[2].outputs[0], b.inputs['Roughness'])
        return m, mm, spec[2] if len(spec) > 2 and spec[2] else 1
    return m, [10, 10], 1


def maille(nom, P, F, UV, m, pos):
    me = bpy.data.meshes.new(nom); me.from_pydata(P, [], F); u = me.uv_layers.new(name='uv'); u.data.foreach_set('uv', np.array(UV, np.float32).ravel()); me.materials.append(m); o = bpy.data.objects.new(nom, me); o.location = pos; sc.collection.objects.link(o); return me


def moyeu(nom, m, mm, ech, pos):
    n = 256; P, F, UV, N = [], [], [], []; u = 0
    for (r0, z0), (r1, z1) in zip(J['profil'], J['profil'][1:]):
        l = math.hypot(r1 - r0, z1 - z0); o = len(P); c = max(1, 2 ** round(math.log2(max(2 * math.pi * max(r0, r1) / (mm[1] * ech), 1)))); nr, nz = (z1 - z0) / l, -(r1 - r0) / l
        for i in range(n + 1):
            t = 2 * math.pi * i / n; P += [(r0 * math.cos(t), r0 * math.sin(t), z0), (r1 * math.cos(t), r1 * math.sin(t), z1)]; N += [(nr * math.cos(t), nr * math.sin(t), nz)] * 2
        for i in range(n):
            q = o + 2 * i; F.append((q, q + 2, q + 3, q + 1)); a, b = i / n * c, (i + 1) / n * c; U0, U1 = u / (mm[0] * ech), (u + l) / (mm[0] * ech); UV += [(U0, a), (U0, b), (U1, b), (U1, a)]
        u += l
    me = maille(nom, P, F, UV, m, pos); me.shade_smooth(); me.normals_split_custom_set_from_vertices(N)


def bloc(nom, m, mm, ech, pos):
    a, b, h = 8, 15, 8; P = [(x, y, z) for z in (0, h) for x, y in ((-a, -b), (a, -b), (a, b), (-a, b))]; F = [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]; L = (mm[0] * ech, mm[1] * ech); UV = []
    for q, f in enumerate(F):      # u : petit côté, v : grand côté de la pièce, comme la projection de la page
        for i in f: x, y, z = P[i]; s, t = ((x, y) if q == 0 else (z, x) if q in (1, 3) else (z, y)); UV.append((s / L[0] + .31 * q, t / L[1] + .17 * q))
    maille(nom, P, F, UV, m, pos)


for i, nom in enumerate(J['noms']):
    info = J['info'][nom]; f = info['f']; x0, y0 = (i % J['cols'] - (J['cols'] - 1) / 2) * J['pas'], ((J['L'] - 1) / 2 - i // J['cols']) * J['pasY']
    r = matiere(nom + '_tour', info, f.get('rv') or f.get('au') or f.get('pl')); moyeu(nom + '_m', *r, (x0 + J['formes'][0], y0, 0)); p = matiere(nom + '_plan', info, f.get('pl') or f.get('au')); bloc(nom + '_b', *p, (x0 + J['formes'][1], y0, 0))

# Monde : le studio de l'inspecteur (inspStudio), calculé direction par direction
h, l = 1024, 2048; el = (0.5 - (np.arange(h) + .5) / h) * math.pi; az = -((np.arange(l) + .5) / l - .5) * 2 * math.pi; E, Z = np.meshgrid(el, az, indexing='ij'); D = np.stack([np.cos(E) * np.cos(Z), np.cos(E) * np.sin(Z), np.sin(E)], -1); S = J['studio']
lum = np.interp(D[..., 2], [c[0] for c in S['ciel']], [c[1] for c in S['ciel']]); M = lum[..., None] * np.array([.97, .985, 1]); M = M.astype(np.float32)
for (d, (w, hh), k), c in ((S['boite'], (1, .97, .94)), (S['debouchage'], (.92, .96, 1)), (S['contre'], (1, 1, 1)), (S['reflecteur'], (1, .98, .95))):
    d = np.array(d); p = d * 9; zz = d / np.linalg.norm(d); xx = np.cross([0, 0, 1], zz); xx /= np.linalg.norm(xx); yy = np.cross(zz, xx); t = (p @ zz) / np.maximum(D @ zz, 1e-6); q = D * t[..., None] - p; ok = (D @ zz > 1e-3) & (abs(q @ xx) < w * 4.5) & (abs(q @ yy) < hh * 4.5); M[ok] = np.array(c) * k
w = bpy.data.worlds.new('studio'); sc.world = w; w.use_nodes = True; e = w.node_tree.nodes.new('ShaderNodeTexEnvironment'); e.image = image('studio', M); w.node_tree.links.new(e.outputs[0], w.node_tree.nodes['Background'].inputs['Color']); w.cycles.sampling_method = 'AUTOMATIC'
for k, d, c in ((J['lum']['boite'], S['boite'][0], (1, .905, .807)), (J['lum']['contre'], S['contre'][0], (.823, .888, 1)), (J['lum']['debouchage'], S['debouchage'][0], (.888, .922, 1))):
    s = bpy.data.lights.new('soleil', 'SUN'); s.energy, s.color, s.angle = k * math.pi, c, 0.0; o = bpy.data.objects.new('soleil', s); sc.collection.objects.link(o); _vise(o, Vector(d) * 100, (0, 0, 0))
cam = bpy.data.cameras.new('vue'); cam.sensor_fit = 'VERTICAL'; cam.angle = math.radians(J['cam']['fov']); cam.clip_end = 1e5; o = bpy.data.objects.new('vue', cam); sc.collection.objects.link(o); _vise(o, J['cam']['pos'], J['cam']['cible']); sc.camera = o
fond = sc.render; fond.resolution_x, fond.resolution_y, fond.film_transparent = 3840, 2160, True; sc.cycles.samples = J['rayons']; sc.cycles.use_denoising = False; sc.cycles.sample_clamp_indirect = 10; sc.cycles.max_bounces = 6
sc.view_settings.view_transform = 'Raw'; f = J['sortie'][:-4] + '.exr'; fond.image_settings.file_format = 'OPEN_EXR'; fond.image_settings.color_depth = '32'; fond.image_settings.color_mode = 'RGBA'; fond.filepath = f
for suite in ('_complet.npy', '.npy'):                                     # d'abord la vraie lumière, puis des pièces qui ne se voient pas (ni ombre, ni reflet de l'une dans l'autre), comme dans la page
    if suite == '.npy':
        for o in sc.objects:
            if o.type == 'MESH': o.visible_glossy = o.visible_diffuse = o.visible_shadow = False
    bpy.ops.render.render(write_still=True); im = bpy.data.images.load(f); q = np.empty(3840 * 2160 * 4, np.float32); im.pixels.foreach_get(q); np.save(J['sortie'].replace('.npy', suite), q.reshape(2160, 3840, 4)[::-1]); bpy.data.images.remove(im)
