"""Image du petit robot suiveur de ligne de la page correcteur-pid, vu de dessus (caméra orthographique) : la page la tourne avec le cap du robot.

    blender -b --factory-startup --python suiveur.py -- <dossier de sortie> [échantillons]

Lumière symétrique autour de la verticale : l'image reste juste à tous les caps. Modèle fait ici, sans pièce importée.
Repère : milieu de l'essieu à l'origine, x vers l'avant, y vers la gauche, millimètres. Cotes communes avec la page (ROBOT) : voie 130, barrette à 70,
huit cellules tous les 12 mm.
"""
import math, os, sys
import bpy
from mathutils import Matrix

sortie, *reste = sys.argv[sys.argv.index('--') + 1:]
sortie = os.path.abspath(sortie)
SPP, ECHELLE, CADRE = int(reste[0]) if reste else 200, 2.6, (-112, 88, -86, 86)      # pixels par mm ; x0, x1, y0, y1
VOIE, BARRETTE, PAS, CELLULES = 130, 70, 12, 8

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene


def matiere(nom, couleur, metal=0., rug=.45, vernis=0.):
    m = bpy.data.materials.new(nom); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*[((c / 255 + .055) / 1.055) ** 2.4 if c > 10 else c / 3295 for c in bytes.fromhex(couleur)], 1)
    p.inputs['Metallic'].default_value = metal; p.inputs['Roughness'].default_value = rug; p.inputs['Coat Weight'].default_value = vernis
    return m


ALU = matiere('aluminium', 'CDD2D7', 1, .38); JAUNE = matiere('plastique jaune', 'F2B400', rug=.4, vernis=.2); PNEU = matiere('pneu', '26292D', rug=.75); JANTE = matiere('jante', 'E3E6EA', rug=.45)
CARTE = matiere('circuit imprime', '0E6E72', rug=.38, vernis=.4); CAPT = matiere('circuit noir', '23272C', rug=.4, vernis=.3); NOIR = matiere('puces', '16181B', rug=.4); ARGENT = matiere('blindage', 'D9DCDF', 1, .28)
OR = matiere('pastilles', 'D9B45B', 1, .35); PILE = matiere('pile', '2F6FB5', rug=.35, vernis=.4); BOITIER = matiere('boitier', '1D2024', rug=.5); LED = matiere('voyant', '34C796', rug=.3); VIS = matiere('vis', '8C939B', 1, .35)
ROUGE, NOIRF = matiere('fil rouge', 'C8322B', rug=.45), matiere('fil noir', '202327', rug=.45)


def fini(o, mat, bis, seg=3):
    o.data.materials.append(mat)
    if bis:
        b = o.modifiers.new('chanfrein', 'BEVEL'); b.width = bis; b.segments = seg; b.limit_method = 'ANGLE'
    for f in o.data.polygons:
        f.use_smooth = True
    o.modifiers.new('normales', 'WEIGHTED_NORMAL').keep_sharp = True
    return o


def boite(x0, x1, y0, y1, z0, z1, mat, bis=.6, coin=0):
    """Pavé ; coin : rayon des angles vus de dessus."""
    if coin:
        P = [(cx + coin * math.cos(math.radians(a)), cy + coin * math.sin(math.radians(a))) for cx, cy, d in ((x1 - coin, y1 - coin, 0), (x0 + coin, y1 - coin, 90), (x0 + coin, y0 + coin, 180), (x1 - coin, y0 + coin, 270)) for a in range(d, d + 91, 9)]
        n = len(P); m = bpy.data.meshes.new('plaque'); m.from_pydata([(x, y, z) for z in (z0, z1) for x, y in P], [], [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)])
        o = bpy.data.objects.new('plaque', m); S.collection.objects.link(o); return fini(o, mat, bis)
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); o = bpy.context.object
    o.data.transform(Matrix.Diagonal((x1 - x0, y1 - y0, z1 - z0, 1))); return fini(o, mat, bis)


def rond(x, y, z0, z1, r, mat, bis=.4, axe='z', cotes=64):
    tour = {'z': (0, 0, 0), 'y': (math.pi / 2, 0, 0), 'x': (0, math.pi / 2, 0)}[axe]
    lieu = {'z': (x, y, (z0 + z1) / 2), 'y': (x, (z0 + z1) / 2, y), 'x': ((z0 + z1) / 2, x, y)}[axe]      # axe y : x, z du centre puis y0, y1 ; axe x : y, z puis x0, x1
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=z1 - z0, vertices=cotes, location=lieu, rotation=tour); return fini(bpy.context.object, mat, bis)


def fil(P, mat, r=1.1):
    c = bpy.data.curves.new('fil', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.resolution_u = 16; s = c.splines.new('BEZIER'); s.bezier_points.add(len(P) - 1)
    for b, p in zip(s.bezier_points, P):
        b.co = p; b.handle_left_type = b.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('fil', c); S.collection.objects.link(o); c.materials.append(mat)


# Châssis, motoréducteurs jaunes et roues
boite(-96, 52, -46, 46, 18, 21, ALU, .8, 12)
for s in (-1, 1):
    y = s * VOIE / 2
    boite(-44, 12, *sorted((s * 26, s * 47)), 21, 40, JAUNE, 2); boite(-56, -44, *sorted((s * 30, s * 44)), 23, 38, ARGENT, 3); rond(0, 32.5, *sorted((s * 47, s * 53)), 5, JANTE, .3, 'y')
    rond(0, 32.5, y - 13, y + 13, 32.5, PNEU, 3, 'y', 128); rond(0, 32.5, *sorted((y - s * 13.4, y + s * 13.4)), 22, JANTE, 1, 'y', 96)
    for i in range(48):      # sculptures du pneu, visibles de dessus
        a = i * math.tau / 48
        if math.sin(a) > -.2:
            bpy.ops.mesh.primitive_cube_add(size=1, location=(32.9 * math.cos(a), y, 32.5 + 32.9 * math.sin(a)), rotation=(0, math.pi / 2 - a, 0)); o = bpy.context.object; o.scale = (1.5, 25, 1.3); o.data.materials.append(PNEU)
# Porte-piles à l'arrière, deux accus
boite(-92, -58, -40, 40, 21, 33, BOITIER, 1.5)
for x in (-83.5, -66.5):
    rond(x, 32, -34, 31, 8.4, PILE, .8, 'y'); rond(x, 32, 31, 34, 8.3, ARGENT, .6, 'y'); rond(x, 32, 34, 36, 3, ARGENT, .4, 'y')
# Carte du microcontrôleur, sur entretoises, entre les moteurs
for x in (-46, 30):
    for y in (-20, 20):
        rond(x, y, 21, 46, 2.6, ALU); rond(x, y, 47.6, 49.4, 2.8, VIS)
boite(-52, 38, -25, 25, 46, 47.6, CARTE, .2, 3)
boite(-55, -41, -6, 6, 47.6, 53, ARGENT, .6); boite(-8, 8, -8, 8, 47.6, 49.4, NOIR, .3); boite(18, 29, -7, 7, 47.6, 49.2, NOIR, .3); rond(-30, 13, 47.6, 54, 4, ARGENT, .6); rond(-30, 2.5, 47.6, 54, 4, ARGENT, .6)
for y in (-22, 22):
    boite(-36, 26, y - 1.6, y + 1.6, 47.6, 55, NOIR, .3)
    for i in range(24):
        boite(-34.6 + i * 2.54 - .6, -34.6 + i * 2.54 + .6, y - .6, y + .6, 55, 55.1, OR, 0)
for i in range(5):
    boite(12, 14, -9 + i * 4, -7.2 + i * 4, 47.6, 48.6, OR if i % 2 else NOIR, .1)
rond(33, 12, 47.6, 49, 1.7, LED, .4)
# Barrette de huit capteurs à l'avant, tenue par deux bras
for y in (-26, 26):
    boite(40, 66, y - 4, y + 4, 21, 23.500, ALU, .5); rond(46, y, 23.5, 25.5, 2.6, VIS)
boite(BARRETTE - 8, BARRETTE + 9, -53, 53, 23.5, 25.2, CAPT, .2, 3)
for i in range(CELLULES):
    y = (i - (CELLULES - 1) / 2) * PAS
    boite(BARRETTE - 3.2, BARRETTE + 3.2, y - 2.4, y + 2.4, 25.2, 27.4, NOIR, .4); boite(BARRETTE + 5, BARRETTE + 6.600, y - 1.2, y + 1.2, 25.2, 25.9, OR, .1)
for y, m in ((-8, ROUGE), (-4, NOIRF), (0, JAUNE), (4, matiere('fil vert', '0E9F6E'))):
    fil([(BARRETTE - 7, y, 26), (52, y * 1.2, 34), (40, y, 52), (30, y, 50)], m)
for s, m in ((-1, ROUGE), (1, NOIRF)):
    fil([(-58, s * 10, 30), (-60, s * 20, 44), (-50, s * 24, 54), (-37, s * 22, 56)], m, 1.3)

# ---------- Lumière : grand plafond doux, plus fort au zénith ----------
w = bpy.data.worlds.new('ciel'); S.world = w; w.use_nodes = True; N, L = w.node_tree.nodes, w.node_tree.links
co, se, ra = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeSeparateXYZ'), N.new('ShaderNodeMapRange'); L.new(co.outputs['Generated'], se.inputs[0]); L.new(se.outputs['Z'], ra.inputs[0]); L.new(ra.outputs[0], N['Background'].inputs['Strength'])
ra.inputs[1].default_value, ra.inputs[2].default_value, ra.inputs[3].default_value, ra.inputs[4].default_value = 0, 1, .22, 1.15; N['Background'].inputs['Color'].default_value = (1, 1, 1, 1)

x0, x1, y0, y1 = CADRE; cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.clip_end = 1000; cam.sensor_fit = 'HORIZONTAL'; cam.ortho_scale = x1 - x0
o = bpy.data.objects.new('c', cam); S.collection.objects.link(o); S.camera = o; o.location = ((x0 + x1) / 2, (y0 + y1) / 2, 400)
S.render.engine = 'CYCLES'; S.cycles.samples = SPP; S.cycles.use_denoising = True; S.render.film_transparent = True; S.view_settings.view_transform = 'Standard'
S.render.resolution_x, S.render.resolution_y = round((x1 - x0) * ECHELLE), round((y1 - y0) * ECHELLE)
S.render.image_settings.file_format = 'WEBP'; S.render.image_settings.color_mode = 'RGBA'; S.render.image_settings.quality = 80
S.render.filepath = os.path.join(sortie, 'suiveur.webp'); bpy.ops.render.render(write_still=True)
