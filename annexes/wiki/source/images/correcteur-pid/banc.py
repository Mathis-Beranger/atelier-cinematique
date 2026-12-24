"""Images du banc d'essai de la page correcteur-pid : bras, poulie et contrepoids (mobile), montant et butées (bati), masses, cale.

    blender -b --factory-startup --python banc.py -- <fanuc_lrmate200id.glb> <dossier de sortie> [échantillons]

Vue de côté exacte (caméra orthographique) : dans la page, tourner l'image autour de l'axe revient à tourner le bras. Les lampes, elles, ne tournent
pas : le mobile est rendu à quatre angles du bras (ANGLES), image redressée, et la page fond les deux plus proches. Les reflets restent donc à leur place.
Repère : axe à l'origine, x vers la droite, z vers le haut, mètres ; ECHELLE pixels par mètre. Le cadre de chaque image est dans CADRES, à recopier dans la page.
Bras : segment « J2 » du FANUC LR Mate 200iD (ROS-Industrial, Apache-2.0). Tout le reste est modélisé ici.
"""
import math, os, sys
import bpy
from mathutils import Matrix, Vector

glb, sortie, *reste = sys.argv[sys.argv.index('--') + 1:]
sortie = os.path.abspath(sortie)
SPP, ECHELLE, ANGLES = int(reste[0]) if reste else 160, 1150, [0, 37, 74, 110]
# cadre de chaque image : x0, x1, z0, z1 en mètres
CADRES = {'mobile': (-.28, .435, -.115, .115), 'bati': (-.33, .33, -.5, -.02), 'crochet': (-.054, .054, -.177, .012), 'disque': (-.054, .054, -.002, .0365), 'cale': (-.26, -.14, -.462, -.046)}

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene


# ---------- Matières ----------
def matiere(nom, couleur, metal=0., rug=.4, aniso=0., vernis=0.):
    m = bpy.data.materials.new(nom); m.use_nodes = True; n = m.node_tree.nodes; p = n['Principled BSDF']
    lin = [((c / 255 + .055) / 1.055) ** 2.4 if c > 10 else c / 3295 for c in bytes.fromhex(couleur)]
    p.inputs['Base Color'].default_value = (*lin, 1); p.inputs['Metallic'].default_value = metal; p.inputs['Roughness'].default_value = rug; p.inputs['Coat Weight'].default_value = vernis
    if aniso:      # métal tourné : reflet en éventail, comme sur un disque dressé au tour
        t = n.new('ShaderNodeTangent'); t.direction_type = 'RADIAL'; t.axis = 'Y'; p.inputs['Anisotropic'].default_value = aniso; m.node_tree.links.new(t.outputs[0], p.inputs['Tangent'])
    return m


JAUNE = matiere('peinture jaune', 'F2B400', rug=.36, vernis=.35); GRIS = matiere('peinture grise', 'B9BDC4', rug=.42, vernis=.2); ROUGE = matiere('peinture rouge', 'C8322B', rug=.36, vernis=.35)
ALU = matiere('aluminium anodise', 'C9CED4', 1, .36); TOUR = matiere('aluminium tourne', 'D3D7DB', 1, .3, .75); ACIER = matiere('acier tourne', 'A9AFB6', 1, .4, .6); BRUT = matiere('acier', '868C94', 1, .33)
NOIR = matiere('vis', '2A2E33', .6, .42); CAOU = matiere('caoutchouc', '26282B', 0, .7); FOND = matiere('rainure', '3A4048', .4, .6)


# ---------- Pièces ----------
def fini(o, mat, bis=.0012, seg=3):
    o.data.materials.append(mat)
    if bis:
        b = o.modifiers.new('chanfrein', 'BEVEL'); b.width = bis; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(40)
    for f in o.data.polygons:
        f.use_smooth = True
    o.modifiers.new('normales', 'WEIGHTED_NORMAL').keep_sharp = True
    return o


def boite(x0, x1, z0, z1, y0, y1, mat, bis=.0012):
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); o = bpy.context.object
    o.data.transform(Matrix.Diagonal((x1 - x0, y1 - y0, z1 - z0, 1))); return fini(o, mat, bis)


def rond(x, z, r, y0, y1, mat, bis=.0012, cotes=96, trous=()):
    """Cylindre d'axe y (face vers la caméra en y0) ; trous : (x, z, rayon) percés de part en part."""
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=y1 - y0, vertices=cotes, location=(x, (y0 + y1) / 2, z), rotation=(math.pi / 2, 0, 0)); o = bpy.context.object
    for a, c, q in trous:
        bpy.ops.mesh.primitive_cylinder_add(radius=q, depth=.2, vertices=48, location=(a, (y0 + y1) / 2, c), rotation=(math.pi / 2, 0, 0)); t = bpy.context.object
        d = o.modifiers.new('trou', 'BOOLEAN'); d.object = t; d.operation = 'DIFFERENCE'; d.solver = 'EXACT'
        bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='trou'); bpy.data.objects.remove(t)
    return fini(o, mat, bis)


def tige(x, z0, z1, r, mat, y=0, bis=.001, cotes=64):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=z1 - z0, vertices=cotes, location=(x, y, (z0 + z1) / 2)); return fini(bpy.context.object, mat, bis)


def vis(x, z, y, r=.0045):
    """Vis à tête cylindrique six pans creux, vue de face."""
    a = rond(x, z, r, y - .004, y + .002, NOIR, .0006, 40); b = rond(x, z, r * .52, y - .0044, y, FOND, 0, 6); return [a, b]


def couronne(x, z, y, rayon, n, r=.0045, dep=0.):
    return [o for i in range(n) for o in vis(x + rayon * math.cos(dep + i * math.tau / n), z + rayon * math.sin(dep + i * math.tau / n), y, r)]


def groupe(nom, objets):
    c = bpy.data.collections.new(nom); S.collection.children.link(c)
    for o in objets:
        for k in list(o.users_collection):
            k.objects.unlink(o)
        c.objects.link(o)
    return c


# Mobile : segment jaune à l'horizontale, moyeu, bout, poulie derrière, contrepoids
bpy.ops.import_scene.gltf(filepath=glb)
seg, base = bpy.data.objects['J2_link__visual0'], bpy.data.objects['J2_link'].matrix_world.translation.copy()
m = Matrix.Rotation(math.pi / 2, 4, 'Y') @ Matrix.Translation(-base) @ seg.matrix_world
seg.parent = None; seg.data.transform(m); seg.matrix_world = Matrix(); seg.data.materials.clear(); seg.data.materials.append(JAUNE)
for o in [o for o in bpy.data.objects if o is not seg]:
    bpy.data.objects.remove(o)
P = [seg]
P += [rond(0, 0, .049, -.1, -.08, GRIS, .003), rond(0, 0, .024, -.106, -.098, TOUR, .001), rond(0, 0, .008, -.108, -.1, NOIR, .0008)] + couronne(0, 0, -.1, .037, 8, .0042)
P += [rond(.33, 0, .037, -.122, -.108, GRIS, .0025)] + couronne(.33, 0, -.122, .027, 6, .0038, math.pi / 6) + [rond(.33, 0, .012, -.126, -.12, TOUR, .001)]
# index au bout du bras : il lit l'angle sur le rapporteur
x = bpy.data.meshes.new('index'); x.from_pydata([(.37, y, z) for y in (-.06, -.052) for z in (-.009, .009)] + [(.414, -.06, 0), (.414, -.052, 0)], [], [(0, 4, 1), (2, 3, 5), (0, 2, 5, 4), (1, 4, 5, 3), (0, 1, 3, 2)])
o = bpy.data.objects.new('index', x); S.collection.objects.link(o); P.append(fini(o, NOIR, 0))
trous = [(.066 * math.cos(math.radians(a)), .066 * math.sin(math.radians(a)), .0165) for a in range(30, 390, 60)]
P += [rond(0, 0, .1065, .13, .134, TOUR, .0012, 160, trous), rond(0, 0, .0985, .134, .15, FOND, 0, 128, trous), rond(0, 0, .1065, .15, .154, TOUR, .0012, 160, trous)]
P += [boite(-.2, -.045, -.021, .021, -.012, .012, ALU, .002), rond(-.2, 0, .057, -.03, .03, ACIER, .003, 128), rond(-.2, 0, .017, -.038, -.03, TOUR, .001), *vis(-.2, 0, -.038, .008)]
P += couronne(-.2, 0, -.03, .042, 3, .0036, math.pi / 2)
MOBILE = groupe('mobile', P)

# Bâti : profilé aluminium à rainures, socle, poteau et ses deux butées en caoutchouc (0° sous le bras, 110° contre le contrepoids)
P = [boite(-.0385, .0385, -.46, 0, .205, .24, FOND, 0)]
P += [boite(a, b, -.46, 0, .2, .238, ALU, .0015) for a, b in ((-.04, -.0245), (-.0155, .0155), (.0245, .04))]
P += [boite(-.3, .3, -.48, -.46, -.12, .3, ALU, .002), boite(-.28, -.23, -.494, -.48, -.1, .28, CAOU, .003), boite(.23, .28, -.494, -.48, -.1, .28, CAOU, .003)]
for s in (-1, 1):      # équerres du pied
    a, b = sorted((s * .04, s * .046)); P.append(boite(a, b, -.46, -.41, .19, .235, BRUT, .001)); a, b = sorted((s * .04, s * .09)); P.append(boite(a, b, -.46, -.454, .19, .235, BRUT, .001))
    x = bpy.data.meshes.new('gousset'); x.from_pydata([(s * .044, .2, -.456), (s * .084, .2, -.456), (s * .044, .2, -.416), (s * .044, .206, -.456), (s * .084, .206, -.456), (s * .044, .206, -.416)], [], [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)])
    o = bpy.data.objects.new('gousset', x); S.collection.objects.link(o); P.append(fini(o, BRUT, 0))
P += [boite(.166, .194, -.46, -.062, -.05, .1, ALU, .002), boite(.15, .21, -.46, -.452, -.055, .1, BRUT, .0015), *vis(.18, -.1716, -.05), tige(.18, -.063, -.037, .012, CAOU, -.03, .003)]
bpy.ops.mesh.primitive_cylinder_add(radius=.011, depth=.04, vertices=64, location=(.147, -.03, -.1716), rotation=(0, math.pi / 2, 0)); P.append(fini(bpy.context.object, CAOU, .003))
BATI = groupe('bati', P)

# Porte-masses : anneau, tige, plateau ; origine à l'accroche du câble. Un disque d'acier de 104 mm sur 34,5 mm pèse 2,3 kg.
bpy.ops.mesh.primitive_torus_add(major_radius=.0085, minor_radius=.0022, major_segments=64, minor_segments=16, location=(0, 0, 0), rotation=(math.pi / 2, 0, 0)); an = bpy.context.object; an.data.materials.append(BRUT); bpy.ops.object.shade_smooth()
CROCHET = groupe('crochet', [an, tige(0, -.168, -.0085, .0042, BRUT), tige(0, -.176, -.168, .04, BRUT, 0, .0015, 96), tige(0, -.03, -.018, .008, BRUT)])
DISQUE = groupe('disque', [tige(0, 0, .0345, .052, ACIER, 0, .0022, 128), boite(-.0046, .0046, -.001, .0355, -.056, -.0505, FOND, 0)])

# Cale : pied, fût, vis de réglage et berceau, peints en rouge, sous le contrepoids
bpy.ops.mesh.primitive_cone_add(vertices=96, radius1=.046, radius2=.024, depth=.03, location=(-.2, 0, -.441)); pied = fini(bpy.context.object, ROUGE, .002)
CALE = groupe('cale', [pied, tige(-.2, -.46, -.452, .05, ROUGE, 0, .002, 96), tige(-.2, -.43, -.17, .0165, ROUGE, 0, .002), tige(-.2, -.19, -.07, .0085, BRUT), tige(-.2, -.178, -.158, .0235, ROUGE, 0, .003, 8), boite(-.236, -.164, -.076, -.061, -.03, .03, ROUGE, .003),
                       boite(-.236, -.226, -.066, -.048, -.03, .03, ROUGE, .003), boite(-.174, -.164, -.066, -.048, -.03, .03, ROUGE, .003)])

# ---------- Lumière d'atelier : grande lampe en haut à gauche, appoint à droite, plafond plus clair que le sol. Elle tourne à l'envers pour redresser le mobile. ----------
pivot = bpy.data.objects.new('pivot', None); S.collection.objects.link(pivot)
for lieu, taille, watts in (((-1.1, -1.7, 1.9), 1.1, 78), ((1.7, -1.6, .5), 1.2, 12), ((0, -.4, 2.4), .9, 22)):
    l = bpy.data.lights.new('lampe', 'AREA'); l.size = taille; l.energy = watts; o = bpy.data.objects.new('lampe', l); S.collection.objects.link(o)
    o.location = lieu; o.rotation_euler = (-Vector(lieu)).to_track_quat('-Z', 'Y').to_euler(); o.parent = pivot
w = bpy.data.worlds.new('ciel'); S.world = w; w.use_nodes = True; N, L = w.node_tree.nodes, w.node_tree.links
co, ma, se, ra = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeMapping'), N.new('ShaderNodeSeparateXYZ'), N.new('ShaderNodeMapRange')
L.new(co.outputs['Generated'], ma.inputs['Vector']); L.new(ma.outputs[0], se.inputs[0]); L.new(se.outputs['Z'], ra.inputs[0]); L.new(ra.outputs[0], N['Background'].inputs['Strength'])
ra.inputs[1].default_value, ra.inputs[2].default_value, ra.inputs[3].default_value, ra.inputs[4].default_value = -.9, .9, .08, .84; N['Background'].inputs['Color'].default_value = (.97, .985, 1, 1)

# ---------- Rendu ----------
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; oc = bpy.data.objects.new('c', cam); S.collection.objects.link(oc); S.camera = oc; oc.rotation_euler = (math.pi / 2, 0, 0)
S.render.engine = 'CYCLES'; S.cycles.samples = SPP; S.cycles.use_denoising = True; S.render.film_transparent = True; S.view_settings.view_transform = 'Standard'; S.view_settings.exposure = -.22
S.render.image_settings.file_format = 'WEBP'; S.render.image_settings.color_mode = 'RGBA'; S.render.image_settings.quality = 78


def rendu(nom, col, angle=0, fichier=None):
    x0, x1, z0, z1 = CADRES[nom]
    for c in (MOBILE, BATI, CROCHET, DISQUE, CALE):
        c.hide_render = c is not col
    S.render.resolution_x, S.render.resolution_y = round((x1 - x0) * ECHELLE), round((z1 - z0) * ECHELLE)
    cam.sensor_fit = 'HORIZONTAL'; cam.ortho_scale = x1 - x0; oc.location = ((x0 + x1) / 2, -3, (z0 + z1) / 2)
    pivot.rotation_euler = (0, math.radians(angle), 0); ma.inputs['Rotation'].default_value = (0, -math.radians(angle), 0)
    S.render.filepath = os.path.join(sortie, (fichier or nom) + '.webp'); bpy.ops.render.render(write_still=True)


for a in ANGLES:
    rendu('mobile', MOBILE, a, f'mobile_{a}')
rendu('bati', BATI); rendu('crochet', CROCHET); rendu('disque', DISQUE); rendu('cale', CALE)
