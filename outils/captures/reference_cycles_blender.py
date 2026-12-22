"""Dans Blender : scène exportée par reference_cycles.py → image Cycles en luminances linéaires (.npy). Unités : millimètres."""
import base64, json, math, sys
import bpy, numpy as np
from mathutils import Matrix, Vector
SCENE, SORTIE, ECH, ECHELLE = sys.argv[sys.argv.index('--') + 1:]
D = json.load(open(SCENE)); ECH, ECHELLE = int(ECH), float(ECHELLE)
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; C = sc.cycles
try:
    P = bpy.context.preferences.addons['cycles'].preferences; P.compute_device_type = 'OPTIX'; P.get_devices()
    for d in P.devices: d.use = d.type != 'CPU'
    C.device = 'GPU'
except Exception as e: print('Cycles sur processeur :', e)
C.samples = ECH; C.use_adaptive_sampling = False; C.use_denoising = False; C.max_bounces = C.diffuse_bounces = C.glossy_bounces = D['rebonds']; C.transmission_bounces = C.transparent_max_bounces = 16
C.sample_clamp_direct = C.sample_clamp_indirect = 0; C.blur_glossy = 0; C.caustics_reflective = True; C.pixel_filter_type = 'GAUSSIAN'; C.filter_width = 1.5
sc.render.resolution_x, sc.render.resolution_y = round(D['W'] * ECHELLE), round(D['H'] * ECHELLE); sc.render.resolution_percentage = 100
sc.view_settings.view_transform = 'Raw'; sc.render.film_transparent = False

def tab(s, t, n): return np.frombuffer(base64.b64decode(s), t).reshape(-1, n)
def matiere(r, v, i):
    m = bpy.data.materials.new(f'm{i}_{v:.2f}'); m.use_nodes = True; N = m.node_tree.nodes; b = N['Principled BSDF']; I = b.inputs
    I['Base Color'].default_value = (*r[0:3], 1); I['Roughness'].default_value = max(r[4], 0.035); I['Metallic'].default_value = r[5]; I['Coat Weight'].default_value = r[6]; I['Coat Roughness'].default_value = max(r[7], 0.035); I['Coat IOR'].default_value = 1.5
    f0 = r[11]; I['IOR'].default_value = (1 + math.sqrt(f0)) / (1 - math.sqrt(f0)); I['Specular Tint'].default_value = (*r[8:11], 1) if r[5] > 0.5 else (1, 1, 1, 1)      # teinte à 82° (F82), comme l'atelier
    if v < 0.999:      # paroi voilée : même loi que l'atelier (voileVu)
        T = m.node_tree; g = N.new('ShaderNodeNewGeometry'); d = N.new('ShaderNodeVectorMath'); d.operation = 'DOT_PRODUCT'; T.links.new(g.outputs['Incoming'], d.inputs[0]); T.links.new(g.outputs['True Normal'], d.inputs[1])
        def M(op, a, c=None):
            x = N.new('ShaderNodeMath'); x.operation = op
            for k, s in enumerate((a, c)):
                if s is None: continue
                if isinstance(s, (int, float)): x.inputs[k].default_value = s
                else: T.links.new(s, x.inputs[k])
            return x.outputs[0]
        c = M('MAXIMUM', M('ABSOLUTE', d.outputs['Value']), 0.001); F = M('ADD', 0.04, M('MULTIPLY', 0.96, M('POWER', M('SUBTRACT', 1.0, c), 5.0))); R = F
        a = M('SUBTRACT', 1.0, M('POWER', 1 - v * v * (0.3 + 0.7 * v), M('DIVIDE', 1.0, M('MAXIMUM', c, 0.15)))); t = M('ADD', R, M('MULTIPLY', M('SUBTRACT', 1.0, R), a)); q = M('DIVIDE', R, t)
        gl = N.new('ShaderNodeBsdfAnisotropic'); gl.inputs['Roughness'].default_value = math.sqrt(0.012); gl.inputs['Color'].default_value = (1, 1, 1, 1); df = N.new('ShaderNodeBsdfDiffuse'); df.inputs['Color'].default_value = (*[0.45 * x + 0.55 * y for x, y in zip(r[0:3], (0.62, 0.64, 0.66))], 1)
        s1 = N.new('ShaderNodeMixShader'); T.links.new(q, s1.inputs[0]); T.links.new(df.outputs[0], s1.inputs[1]); T.links.new(gl.outputs[0], s1.inputs[2]); tr = N.new('ShaderNodeBsdfTransparent'); lp = N.new('ShaderNodeLightPath'); s2 = N.new('ShaderNodeMixShader')
        vu = M('ADD', M('MULTIPLY', lp.outputs['Is Camera Ray'], t), M('MULTIPLY', M('SUBTRACT', 1.0, lp.outputs['Is Camera Ray']), v * v * 0.6)); T.links.new(vu, s2.inputs[0]); T.links.new(tr.outputs[0], s2.inputs[1]); T.links.new(s1.outputs[0], s2.inputs[2]); T.links.new(s2.outputs[0], N['Material Output'].inputs['Surface'])
    return m
mats, geos = {}, {}
for i, e in enumerate(D['I']):
    if e['d']: continue      # décalques : sans leur image, ce ne serait qu'un rectangle
    km = (e['m'], round(e['v'], 3))
    if km not in mats: mats[km] = matiere(D['M'][e['m']]['r'], e['v'], e['m'])
    kg = (e['g'], km)
    if kg not in geos:
        G = D['G'][e['g']]; p, n, t = tab(G['p'], np.float32, 3), tab(G['n'], np.float32, 3), tab(G['i'], np.uint32, 3).astype(np.int32)
        me = bpy.data.meshes.new(f'g{e["g"]}'); me.vertices.add(len(p)); me.vertices.foreach_set('co', p.ravel()); me.loops.add(t.size); me.loops.foreach_set('vertex_index', t.ravel()); me.polygons.add(len(t)); me.polygons.foreach_set('loop_start', np.arange(0, t.size, 3, dtype=np.int32))
        me.polygons.foreach_set('use_smooth', np.ones(len(t), bool)); me.update(); me.validate()
        if len(me.loops) == t.size: q = n[t.ravel()]; q = q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9); me.normals_split_custom_set(q.tolist())
        me.materials.append(mats[km]); geos[kg] = me
    o = bpy.data.objects.new(f'o{i}', geos[kg]); o.matrix_world = Matrix(np.array(e['t']).reshape(4, 4).T.tolist()); sc.collection.objects.link(o)
# Plan de travail et fond : cyclorama (table, congé en quart de cylindre, mur)
x, y, dx, dy = D['solR']; z, sens, rc, mur = D['sol']; R = 60 * mur; prof = [(-R, 0)] + [(mur - rc + rc * math.sin(a), rc - rc * math.cos(a)) for a in np.linspace(0, math.pi / 2, 65)] + [(mur, R)]
V = [(x + dx * s - dy * l, y + dy * s + dx * l, z + h * (sens or 1)) for s, h in prof for l in (-R, R)]
me = bpy.data.meshes.new('sol'); me.from_pydata(V, [], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(prof) - 1)]); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); o = bpy.data.objects.new('sol', me); (sc.collection.objects.link(o) if sens else None)
m = bpy.data.materials.new('sol'); m.use_nodes = True; T = m.node_tree; N = T.nodes; b = N['Principled BSDF']; b.inputs['Base Color'].default_value = (*D['solC'][:3], 1); b.inputs['Roughness'].default_value = D['solC'][3]; b.inputs['IOR'].default_value = 1.5
me.materials.append(m)
# Sources : rectangles d'aire, invisibles de l'appareil. Puissance d'une source d'aire de Blender : P = L · π · A
for i, s in enumerate(D['sources']):
    u, v = Vector(s['u']), Vector(s['v']); l = bpy.data.lights.new(f's{i}', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = 2 * u.length, 2 * v.length; k = max(s['L']); l.color = [c / k for c in s['L']]; l.energy = k * math.pi * l.size * l.size_y
    o = bpy.data.objects.new(f's{i}', l); X, Y = u.normalized(), v.normalized(); Z = X.cross(Y); Z = -Z; Y = Z.cross(X); o.matrix_world = Matrix.Translation(Vector(s['c'])) @ Matrix((X, Y, Z)).transposed().to_4x4(); sc.collection.objects.link(o); o.visible_camera = False
# Ciel du plateau : dégradé vertical ; vu de l'appareil : la couleur de fond
w = sc.world or bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; T = w.node_tree; N = T.nodes; bg = N['Background']; g = N.new('ShaderNodeNewGeometry'); sp = N.new('ShaderNodeSeparateXYZ'); T.links.new(g.outputs['Incoming'], sp.inputs[0])
S = D['ciel']; cr = N.new('ShaderNodeFloatCurve'); mm = N.new('ShaderNodeMapRange'); mm.inputs['From Min'].default_value = D['sg']; mm.inputs['From Max'].default_value = -D['sg']; T.links.new(sp.outputs[2], mm.inputs['Value']); T.links.new(mm.outputs[0], cr.inputs['Value'])
P = cr.mapping.curves[0].points
for i, (a, l) in enumerate(S):
    q = P[i] if i < 2 else P.new(0, 0)
    q.location = ((a + 1) / 2, l); q.handle_type = 'VECTOR'
cr.mapping.update(); col = N.new('ShaderNodeVectorMath'); col.operation = 'SCALE'; col.inputs[0].default_value = D['cielC']; T.links.new(cr.outputs[0], col.inputs['Scale'])
lp = N.new('ShaderNodeLightPath'); mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; T.links.new(lp.outputs['Is Camera Ray'], mx.inputs['Factor']); T.links.new(col.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (*D['fond'], 1); T.links.new(mx.outputs[2], bg.inputs['Color'])
# Appareil : même matrice, même projection (décentrement compris)
c = bpy.data.cameras.new('c'); p = np.array(D['cam']['p']).reshape(4, 4).T; asp = D['W'] / D['H']; c.sensor_fit = 'HORIZONTAL'; c.sensor_width = 36; c.lens = 18 * p[0, 0]; c.shift_x = p[0, 2] / 2; c.shift_y = p[1, 2] / 2 / asp; c.clip_start, c.clip_end = 0.1, 1e6
o = bpy.data.objects.new('c', c); o.matrix_world = Matrix(np.array(D['cam']['m']).reshape(4, 4).T.tolist()); sc.collection.objects.link(o); sc.camera = o
sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '32'; sc.render.filepath = SORTIE[:-4] + '.exr'
bpy.ops.render.render(write_still=True)
im = bpy.data.images.load(sc.render.filepath); im.colorspace_settings.name = 'Non-Color'; a = np.empty(im.size[0] * im.size[1] * im.channels, np.float32); im.pixels.foreach_get(a); np.save(SORTIE, a.reshape(im.size[1], im.size[0], im.channels)[..., :3])
