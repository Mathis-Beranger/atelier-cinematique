"""Images de la page ros2, rendues par Blender 4.5 (Cycles) depuis la bibliothèque de modèles 3D, puis réduites en WebP.

    blender.exe -b --factory-startup --python annexes/wiki/source/images/ros2/fabrique.py -- <dossier des modèles> <dossier des PNG> [échantillons]
    py -3.12 annexes/wiki/source/images/ros2/reduire.py <dossier des PNG>

La caméra regarde le tapis de haut, inclinée de 25°, sans perspective (orthographique) : un colis qui avance est alors la même image décalée.
Champ : 1,30 m × 0,867 m. fond.png : le tapis vide. colis0 à 2.png : un carton et son ombre, fond transparent, 0,65 m × 0,65 m centré sur le carton.
Modèles (CC BY 4.0) : « Simple rubber conveyor » par scailman, « Set of Cardboard Boxes » par NotAnotherApocalypticCo. (Sketchfab, copies Objaverse).
Caméra : Intel RealSense D435, realsense-ros (Apache 2.0).
"""
import math, os, sys
import bpy
from mathutils import Matrix, Vector

A = sys.argv[sys.argv.index('--') + 1:]
MODELES, SORTIE, ECH = A[0], A[1], int(A[2]) if len(A) > 2 else 128
CHAMP, INCL = (1.30, 1.30 / 1.5), math.radians(25)
os.makedirs(SORTIE, exist_ok=True)


def scene(l, h, transparent):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = ECH; s.cycles.use_denoising = True
    try:
        p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
        for d in p.devices: d.use = True
        s.cycles.device = 'GPU'
    except Exception as e:
        print('CPU :', e)
    s.render.resolution_x, s.render.resolution_y, s.render.film_transparent = l, h, transparent
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = .35
    s.world = bpy.data.worlds.new('m'); s.world.use_nodes = True; s.world.node_tree.nodes['Background'].inputs[0].default_value = (.93, .96, 1, 1); s.world.node_tree.nodes['Background'].inputs[1].default_value = .55
    return s


def lampe(pos, taille, watts, vers=(0, 0, 0)):
    d = bpy.data.lights.new('l', 'AREA'); d.size, d.energy = taille, watts; o = bpy.data.objects.new('l', d); bpy.context.collection.objects.link(o)
    o.location = pos; o.rotation_euler = (Vector(vers) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); return o


def camera(largeur, vise, recul, incl):
    """incl : angle avec la verticale ; la caméra regarde vise, du côté de y négatif."""
    d = bpy.data.cameras.new('c'); d.type = 'ORTHO'; d.ortho_scale = largeur; d.clip_end = 50; o = bpy.data.objects.new('c', d); bpy.context.collection.objects.link(o)
    o.location = Vector(vise) + recul * Vector((0, -math.sin(incl), math.cos(incl))); o.rotation_euler = (incl, 0, 0); bpy.context.scene.camera = o


def importe(chemin):
    avant = set(bpy.data.objects); f = os.path.join(MODELES, chemin)
    (bpy.ops.wm.collada_import if f.endswith('.dae') else bpy.ops.import_scene.gltf)(filepath=f)
    N = [o for o in bpy.data.objects if o not in avant]; bpy.context.view_layer.update(); return N


def soleil():
    """Même lumière partout le long du tapis : la bande peut défiler et les ombres des cartons restent justes."""
    d = bpy.data.lights.new('s', 'SUN'); d.energy, d.angle = 3.4, math.radians(14); o = bpy.data.objects.new('s', d); bpy.context.collection.objects.link(o); o.rotation_euler = Vector((.55, .25, -1)).to_track_quat('-Z', 'Y').to_euler()


def rendu(nom):
    bpy.context.scene.render.filepath = os.path.join(SORTIE, nom + '.png'); bpy.ops.render.render(write_still=True)


# ---------- Le tapis vide : trois modules de 2 m bout à bout, sans bout visible dans le champ ----------
s = scene(1300, 867, False)
for k in (-2, 0, 2):
    for o in importe('glb/sketchfab/convoyeurs/convoyeur_caoutchouc.glb'):
        if o.parent is None: o.matrix_world = Matrix.Translation((k, 0, 0)) @ Matrix.Rotation(math.radians(90), 4, 'Z') @ o.matrix_world
bpy.context.view_layer.update()
TAPIS = max((o.matrix_world @ v.co).z for o in bpy.data.objects if o.type == 'MESH' and 'Belt' in o.name for v in o.data.vertices); print('TAPIS', TAPIS)
bpy.ops.mesh.primitive_plane_add(size=12); sol = bpy.context.object; m = bpy.data.materials.new('sol'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.42, .43, .44, 1); b.inputs['Roughness'].default_value = .6; sol.data.materials.append(m)
soleil(); camera(CHAMP[0], (0, 0, TAPIS), 3, INCL); rendu('fond')
s.render.resolution_x = 2000; s.camera.data.ortho_scale = 2; rendu('bande')      # un module entier : reduire.py en tire une bande qui se répète

# ---------- Trois cartons, chacun avec son ombre ----------
for i, (nom, tourne) in enumerate([('290x170x190_1', 0), ('290x290x290_1', 0), ('430x210x270_3', 0)]):
    s = scene(650, 650, True); N = importe('glb/sketchfab/atelier/cartons_lot_2.glb'); o = next(o for o in N if o.type == 'MESH' and o.name.startswith(nom))
    M = o.matrix_world.copy(); o.parent = None; P = [M @ v.co for v in o.data.vertices]
    # Cap du carton : celui qui donne la plus petite emprise au sol
    def emprise(a):
        c, t = math.cos(a), math.sin(a); X = [p.x * c - p.y * t for p in P]; Y = [p.x * t + p.y * c for p in P]; return (max(X) - min(X)) * (max(Y) - min(Y)), X, Y
    a = min((math.radians(k / 4) for k in range(360)), key=lambda a: emprise(a)[0]); _, X, Y = emprise(a)
    if max(X) - min(X) < max(Y) - min(Y): a += math.pi / 2; _, X, Y = emprise(a)
    o.matrix_world = Matrix.Translation((-(max(X) + min(X)) / 2, -(max(Y) + min(Y)) / 2, -min(p.z for p in P))) @ Matrix.Rotation(a, 4, 'Z') @ M
    for n in N:
        if n is not o and n.type == 'MESH': n.hide_render = True
    bpy.context.view_layer.update(); print('COLIS', i, nom, [round(max(X) - min(X), 3), round(max(Y) - min(Y), 3), round(max(p.z for p in P) - min(p.z for p in P), 3)])
    bpy.ops.mesh.primitive_plane_add(size=1.4); bpy.context.object.is_shadow_catcher = True
    soleil(); camera(.65, (0, 0, 0), 3, INCL); rendu(f'colis{i}')

# ---------- La caméra, vue de trois quarts, objectifs vers le bas ----------
s = scene(900, 520, True); N = importe('ressources/capteurs/realsense/d435.dae'); print('MATERIAUX', {m.name: [tuple(round(c, 2) for c in n.inputs[0].default_value) for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'] for m in bpy.data.materials if m.use_nodes})
R = Matrix.Rotation(math.radians(float(A[3]) if len(A) > 3 else 118), 4, 'X') @ Matrix.Rotation(math.radians(float(A[4]) if len(A) > 4 else 0), 4, 'Y')
for o in N:
    if o.parent is None: o.matrix_world = R @ o.matrix_world
# Le fichier n'a qu'une teinte : coque claire, façade noire et optiques sombres sont choisies ici
def teinte(nom, c, metal, rug):
    m = bpy.data.materials.new(nom); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rug; return m
ALU, NOIR, OPT = teinte('alu', (.72, .73, .75), .55, .38), teinte('facade', (.012, .013, .015), 0, .16), teinte('optique', (.03, .05, .10), .2, .06)
for o in N:
    if o.type != 'MESH': continue
    corps = len(o.data.polygons) > 100000; I = o.matrix_world.copy(); o.data.materials.clear()
    for m in (ALU, NOIR, OPT): o.data.materials.append(m)
    for p in o.data.polygons:
        c = R.inverted() @ (I @ p.center); dedans = c.z > -.0117 and abs(c.y) < .0083 and abs(c.x) < .0408
        p.material_index = (1 if dedans and (c.z > -.002 or abs(c.x) < .037 and abs(c.y) < .0077) else 0) if corps else 2 if dedans else 0
lampe((-.3, -.5, .5), .35, 6); lampe((.4, -.6, -.2), .3, 3)
d = bpy.data.cameras.new('c'); d.type = 'ORTHO'; d.ortho_scale = .11; o = bpy.data.objects.new('c', d); bpy.context.collection.objects.link(o); o.location = (0, -1, 0); o.rotation_euler = (math.pi / 2, 0, 0); s.camera = o; rendu('camera')
