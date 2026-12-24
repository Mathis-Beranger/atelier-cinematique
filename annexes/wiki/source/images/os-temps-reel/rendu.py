"""Petites images de la page os-temps-reel, à fond transparent, rendues dans Blender (Cycles) :
bouton d'arrêt d'urgence relevé puis enfoncé, servomoteur, écran, puce.

    blender -b --factory-startup --python rendu.py -- <bibliothèque> <dossier de sortie> [image…]

bibliothèque : le dossier qui contient glb/ et ressources/. Modèles :
  « Emergency Stop Button » par Miljan Bojovic, CC BY 4.0, https://sketchfab.com/3d-models/012e4809a41445ca9de17286f677fabb
  servomoteur_ac_entier.glb : modélisé pour l'atelier ; l'écran et la puce : modélisés ici. Lumière : small_workshop, Poly Haven, CC0.
"""
import math, os, sys
import bpy
from mathutils import Matrix, Vector

BIB, SORTIE, *CHOIX = sys.argv[sys.argv.index('--') + 1:]
G = lambda p: os.path.join(BIB, 'glb', *p.split('/'))


def scene(taille):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 160; s.cycles.use_denoising = True; s.cycles.device = 'CPU'
    s.render.film_transparent = True; s.render.resolution_x = s.render.resolution_y = taille
    s.render.image_settings.file_format = 'WEBP'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.quality = 88
    s.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('monde'); s.world = w; w.use_nodes = True; N = w.node_tree
    env = N.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(os.path.join(BIB, 'ressources', 'hdri', 'small_workshop_2k.hdr'))
    N.links.new(env.outputs[0], N.nodes['Background'].inputs[0]); N.nodes['Background'].inputs[1].default_value = .55
    return s


def boite():
    P = [o.matrix_world @ Vector(c) for o in bpy.data.objects if o.type == 'MESH' for c in o.bound_box]
    a, b = [Vector([f(p[i] for p in P) for i in range(3)]) for f in (min, max)]; return (a + b) / 2, (b - a).length


def soleil(e, rx, rz, angle=8):
    l = bpy.data.lights.new('soleil', 'SUN'); l.energy = e; l.angle = math.radians(angle); o = bpy.data.objects.new('soleil', l)
    o.rotation_euler = (math.radians(rx), 0, math.radians(rz)); bpy.context.scene.collection.objects.link(o)


def camera(centre, d, azimut, hauteur, large):
    """Vue depuis l'azimut et la hauteur (degrés), cadre de largeur `large`, sans perspective exagérée."""
    c = bpy.data.cameras.new('cam'); c.lens = 85; c.sensor_width = 36; c.clip_end = 100 * d; c.clip_start = d / 1000
    o = bpy.data.objects.new('cam', c); s = bpy.context.scene; s.collection.objects.link(o); s.camera = o
    a, h, r = math.radians(azimut), math.radians(hauteur), large * 85 / 36
    o.location = centre + Vector((math.cos(a) * math.cos(h), math.sin(a) * math.cos(h), math.sin(h))) * r
    o.rotation_euler = (centre - o.location).to_track_quat('-Z', 'Y').to_euler()


def rends(nom):
    s = bpy.context.scene; s.render.filepath = os.path.join(SORTIE, nom + '.webp'); bpy.ops.render.render(write_still=True)


def matiere(nom, coul, rug, metal=0):
    m = bpy.data.materials.new(nom); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*coul, 1); b.inputs['Roughness'].default_value = rug; b.inputs['Metallic'].default_value = metal; return m


def bouton():
    for nom, course in (('bouton_releve', 0), ('bouton_enfonce', 17)):       # course de 17 unités pour un champignon de 143 : 5 mm pour 40 mm
        scene(440); bpy.ops.import_scene.gltf(filepath=G('sketchfab/armoire/arret_urgence.glb'))
        for o in bpy.data.objects:
            if o.name in ('Object_5', 'Object_6'):
                o.matrix_world.translation.z -= course
        for m in bpy.data.materials:       # jaune plus chaud, celui des boîtiers du commerce ; seul le jaune change (vert − bleu > 0)
            N = m.node_tree; b = N.nodes.get('Principled BSDF'); e = b.inputs['Base Color'].links[0]
            mix = N.nodes.new('ShaderNodeMixRGB'); mix.blend_type = 'MULTIPLY'; mix.inputs[2].default_value = (1, .62, .8, 1)
            sep, ote = N.nodes.new('ShaderNodeSeparateColor'), N.nodes.new('ShaderNodeMath'); ote.operation = 'SUBTRACT'; ote.use_clamp = True
            N.links.new(e.from_socket, sep.inputs[0]); N.links.new(sep.outputs[1], ote.inputs[0]); N.links.new(sep.outputs[2], ote.inputs[1]); N.links.new(ote.outputs[0], mix.inputs[0])
            N.links.new(e.from_socket, mix.inputs[1]); N.links.new(mix.outputs[0], b.inputs['Base Color'])
        soleil(2.2, 38, 110); camera(Vector((0, 0, 84)), 300, 20, 40, 318); rends(nom)


def moteur():
    scene(176); bpy.ops.import_scene.gltf(filepath=G('interieurs/proceduraux/servomoteur_ac_entier.glb'))
    R = Matrix.Rotation(-math.pi / 2, 4, 'Y')       # couché, l'arbre vers la droite
    for o in [o for o in bpy.data.objects if o.parent is None]:
        o.matrix_world = R @ o.matrix_world
    bpy.context.view_layer.update(); c, d = boite()
    soleil(9, 45, 20); camera(c, d, -56, 26, d * .92); rends('moteur')


def ecran():
    """Écran de supervision sur son pied : dalle allumée avec trois barres et une courbe."""
    scene(176); noir, gris = matiere('cadre', (.03, .034, .04), .4), matiere('pied', (.45, .48, .52), .35, .6); c = bpy.context
    def bloc(x, y, z, a, b, h, m, r=.1):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z)); o = c.object; o.scale = (a, b, h); bpy.ops.object.transform_apply(location=False, scale=True)
        if r:
            k = o.modifiers.new('b', 'BEVEL'); k.width = r; k.segments = 3
        o.data.materials.append(m)
    def lueur(nom, coul):
        m = bpy.data.materials.new(nom); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Roughness'].default_value = .6
        b.inputs['Emission Color'].default_value = (*coul, 1); b.inputs['Emission Strength'].default_value = 1; return m
    fond, clair = lueur('dalle', (.60, .68, .76)), lueur('trace', (.10, .14, .20))
    bloc(0, 0, 5, 10, .5, 6.6, noir, .18); bloc(0, -.26, 5, 9.2, .04, 5.8, fond, 0); bloc(0, .3, 1.2, 1.6, .5, 2.4, gris); bloc(0, .2, .1, 4.6, 3, .25, gris)
    for i, h in enumerate((1.6, 3, 2.2, 3.8)):
        bloc(-3.4 + i * 1.25, -.29, 2.9 + h / 2, .8, .03, h, clair, 0)
    for i, y in enumerate((6.9, 5.7, 4.5, 3.3)):
        bloc(3, -.29, y, 2.2, .03, .5, clair, 0)
    soleil(3, 40, -20); camera(Vector((0, 0, 4.1)), 12, -112, 12, 11.4); rends('ecran')


def puce():
    """Boîtier LQFP 48 broches (7 × 7 mm, pas de 0,5 mm) : corps noir biseauté, repère de la broche 1, pattes étamées en aile de mouette, sur son bout de carte."""
    scene(128); noir, etain = matiere('résine', (.035, .037, .041), .36), matiere('étain', (.78, .79, .8), .28, 1); c = bpy.context
    bpy.ops.mesh.primitive_cube_add(size=1); o = c.object; o.scale = (7, 7, 1.4); o.location.z = .85; bpy.ops.object.transform_apply(location=False, scale=True)
    m = o.modifiers.new('b', 'BEVEL'); m.width = .22; m.segments = 3; o.data.materials.append(noir)
    bpy.ops.mesh.primitive_cylinder_add(radius=.42, depth=.02, location=(-2.6, 2.6, 1.552), vertices=48); c.object.data.materials.append(matiere('repère', (.07, .072, .076), .7))
    for cote in range(4):
        for i in range(12):
            y, w = (i - 5.5) * .5, .12; P = [(3.4, .95), (3.85, .95), (4.05, .2), (4.6, .12)]; V, F = [], []
            for k, (x, z) in enumerate(P):
                V += [(x, y - w, z), (x, y + w, z), (x, y + w, z - .13), (x, y - w, z - .13)]
                if k:
                    a = 4 * k; F += [(a - 4 + j, a - 4 + (j + 1) % 4, a + (j + 1) % 4, a + j) for j in range(4)]
            F += [(0, 1, 2, 3), (15, 14, 13, 12)]; me = bpy.data.meshes.new('patte'); me.from_pydata(V, [], F); me.materials.append(etain)
            p = bpy.data.objects.new('patte', me); p.rotation_euler.z = cote * math.pi / 2; c.scene.collection.objects.link(p)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, -.55)); o = c.object; o.scale = (11, 11, 1); bpy.ops.object.transform_apply(location=False, scale=True)
    m = o.modifiers.new('b', 'BEVEL'); m.width = .9; m.segments = 6; m.limit_method = 'ANGLE'; o.data.materials.append(matiere('vernis épargne', (.012, .16, .075), .4))
    soleil(3.2, 35, -30); camera(Vector((0, 0, 0)), 12, -90, 66, 11.6); rends('puce')


for nom in CHOIX or ('bouton', 'moteur', 'ecran', 'puce'):
    globals()[nom]()
