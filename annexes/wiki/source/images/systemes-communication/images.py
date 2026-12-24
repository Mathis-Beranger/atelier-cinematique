"""Fabrique les images de la page systemes-communication (Blender 4.5, Cycles), fond transparent :
    bus.webp                  deux nœuds CAN sur une paire torsadée, vus de haut ; à couper en trois (nœud A, une période de torsade, nœud C)
    arret_0.webp, arret_1.webp   bouton d'arrêt d'urgence relevé, enfoncé

    blender.exe -b --factory-startup --python images.py -- <bibliothèque> <dossier de sortie> [bus | arret]

<bibliothèque> : le dossier qui contient glb/ et ressources/ (les modèles restent hors du dépôt).
Modèles : « Raspberry Pi Pico » par abdoubouam (sketchfab.com/3d-models/79aba8c863a14b4682e34e241f2159d2) et « Emergency Stop Button » par Miljan Bojovic
(sketchfab.com/3d-models/012e4809a41445ca9de17286f677fabb), CC BY 4.0. Lumière : small_workshop, Poly Haven, CC0.
Le reste (carte, bornier, transceiver DIP-8, résistance de 120 Ω, paire torsadée) est modélisé ici, en millimètres.
"""
import bpy, math, os, sys
import numpy as np
from mathutils import Matrix, Vector

BIB, SORTIE, *QUOI = sys.argv[sys.argv.index('--') + 1:]
ECH, PAS, MARGE, L, P = 6, 18.0, 4, 74.0, 40.0      # pixels par mm, pas de la torsade, marge, longueur et profondeur d'une carte
VERS_CABLE = 22.0                                   # longueur où les deux fils se rejoignent, entre une carte et la torsade
INCL = math.radians(57)                             # la caméra regarde de haut, inclinée


def neuf():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 256; s.cycles.use_denoising = True; s.render.film_transparent = True
    try:
        pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
        for d in pr.devices: d.use = True
        s.cycles.device = 'GPU'
    except Exception: pass
    s.view_settings.view_transform = 'Standard'; s.render.image_settings.color_mode = 'RGBA'
    w = bpy.data.worlds.new('m'); s.world = w; w.use_nodes = True; n = w.node_tree.nodes; e = n.new('ShaderNodeTexEnvironment')
    e.image = bpy.data.images.load(os.path.join(BIB, 'ressources', 'hdri', 'small_workshop_2k.hdr')); w.node_tree.links.new(e.outputs[0], n['Background'].inputs[0]); n['Background'].inputs[1].default_value = .55
    return s


def rendre(s, nom, bord):
    """Rendu, puis l'ombre s'efface sur les derniers pixels : pas de coupure nette au bord de l'image."""
    f = os.path.join(SORTIE, nom); s.render.image_settings.file_format = 'PNG'; s.render.filepath = f + '.png'; bpy.ops.render.render(write_still=True)
    i = bpy.data.images.load(f + '.png'); w, h = i.size; a = np.empty(w * h * 4, np.float32); i.pixels.foreach_get(a); a = a.reshape(h, w, 4)
    rampe = lambda n: np.clip((np.minimum(np.arange(n), n - 1 - np.arange(n)) + .5) / bord, 0, 1); a[..., 3] *= rampe(h)[:, None] * rampe(w)[None, :]
    i.pixels.foreach_set(a.ravel()); i.update(); s.render.image_settings.file_format = 'WEBP'; s.render.image_settings.quality = 72; i.save_render(f, scene=s); os.remove(f + '.png')


def matiere(nom, c, rug=.45, metal=0., vernis=0.):
    m = bpy.data.materials.get(nom)
    if m: return m
    m = bpy.data.materials.new(nom); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*[(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4) for v in (int(c[i:i + 2], 16) / 255 for i in (0, 2, 4))], 1)
    b.inputs['Roughness'].default_value = rug; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = vernis
    return m


def pose(o, mat, parent=None):
    o.data.materials.clear(); o.data.materials.append(mat)
    if parent: o.parent = parent
    return o


def bloc(x, y, z, lx, ly, lz, mat, biseau=.15, parent=None):
    """Pavé : (x, y) son centre, z son dessous."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z + lz / 2)); o = bpy.context.object; o.scale = (lx, ly, lz); bpy.ops.object.transform_apply(location=False, scale=True)
    if biseau: b = o.modifiers.new('b', 'BEVEL'); b.width = min(biseau, .45 * min(lx, ly, lz)); b.segments = 3
    bpy.ops.object.shade_auto_smooth(angle=.7)
    return pose(o, mat, parent)


def cylindre(p, axe, r, h, mat, parent=None, biseau=0.):
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=r, depth=h, location=p); o = bpy.context.object; o.rotation_euler = {'x': (0, math.pi / 2, 0), 'y': (math.pi / 2, 0, 0), 'z': (0, 0, 0)}[axe]
    if biseau: b = o.modifiers.new('b', 'BEVEL'); b.width = biseau; b.segments = 3
    bpy.ops.object.shade_auto_smooth(angle=.7)
    return pose(o, mat, parent)


def fil(points, r, mat, parent=None, bouts=True):
    c = bpy.data.curves.new('fil', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 8; c.use_fill_caps = bouts
    s = c.splines.new('POLY'); s.points.add(len(points) - 1); s.use_smooth = True
    for q, p in zip(s.points, points): q.co = (*p, 1)
    o = bpy.data.objects.new('fil', c); bpy.context.collection.objects.link(o); c.materials.append(mat)
    if parent: o.parent = parent
    return o


def texte(s, x, y, z, t, mat, parent=None, al='CENTER'):
    c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.size = t; c.align_x = al; c.align_y = 'CENTER'; c.extrude = .02; c.font = bpy.data.fonts.load('C:/Windows/Fonts/arialbd.ttf', check_existing=True)
    o = bpy.data.objects.new('t', c); o.location = (x, y, z); bpy.context.collection.objects.link(o); c.materials.append(mat)
    if parent: o.parent = parent


def carte(nom, x0, m):
    """Un nœud : carte de L × P mm, son microcontrôleur, son transceiver, sa résistance de 120 Ω et son bornier, côté câble. m = 1 : câble à droite ; −1 : à gauche."""
    X = lambda x: x0 + (x if m > 0 else L - x)      # x compté depuis le bord opposé au câble
    vernis, blanc, etain, or_, noir = matiere('vernis', '24303C', .42, 0, .4), matiere('serigraphie', 'EDEFEA', .7), matiere('etain', 'C9CDD1', .28, 1), matiere('or', 'D9B25A', .3, 1), matiere('boitier', '1B1C1F', .5)
    bloc(X(L / 2), P / 2, 0, L, P, 1.6, vernis, .5); h = 1.6
    for a, b in ((3.4, 3.4), (3.4, P - 3.4), (L - 3.4, 3.4), (L - 3.4, P - 3.4)):
        cylindre((X(a), b, h + .02), 'z', 2.6, .06, or_); cylindre((X(a), b, h + .06), 'z', 1.6, .06, noir)
    # Pistes : du transceiver au bornier, du microcontrôleur au transceiver
    piste = matiere('piste', '3E5164', .35, 0, .4)
    for P0 in ([(52, 9.5), (57, 9.5), (62, 14.5), (62, 18)], [(52, 7), (59, 7), (65.4, 13.4), (65.4, 23)], [(43, 11), (43, 14.5), (40, 17.5)], [(46, 11), (46, 14), (49.5, 17.5)], [(34, 7), (42, 7)]):
        for (a, b), (c, d) in zip(P0, P0[1:]):
            u = Vector((X(c) - X(a), d - b)); o = bloc((X(a) + X(c)) / 2, (b + d) / 2, h, u.length + .7, .7, .06, piste, 0); o.rotation_euler.z = math.atan2(u.y, u.x)
    # Microcontrôleur (modèle Sketchfab)
    avant = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(BIB, 'glb', 'sketchfab', 'circuit', 'carte_microcontroleur.glb'))
    neufs = [o for o in bpy.data.objects if o not in avant]; M = [o for o in neufs if o.type == 'MESH']; bpy.context.view_layer.update()
    V = [o.matrix_world @ v.co for o in M for v in o.data.vertices]; lo, hi = [Vector([f(p[i] for p in V) for i in range(3)]) for f in (min, max)]; d = hi - lo
    T = Matrix.Scale(1000, 4) @ Matrix.Translation(-Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z)))
    if d.y > d.x: T = Matrix.Rotation(math.pi / 2, 4, 'Z') @ T
    T = Matrix.Rotation(math.pi, 4, 'Z') @ T      # texte de la carte à l'endroit
    for o in M:
        w = o.matrix_world.copy(); o.parent = None; o.matrix_world = Matrix.Translation((X(30), 27, h + 2.4)) @ T @ w
    for k in range(20):
        for y in (27 - 8.9, 27 + 8.9): bloc(X(30 - 24.1 + 2.54 * k), y, h, 2.3, 2.3, 2.5, noir, .2)
    # Transceiver CAN en DIP-8
    cx, cy = 47.5, 8.2; bloc(X(cx), cy, h + .5, 9.6, 6.3, 3.3, noir, .35); cylindre((X(cx) - 3.7, cy - 1.6, h + 3.8), 'z', .55, .05, matiere('repere', '55585C', .6))
    for k in range(4):
        for s in (-1, 1): bloc(X(cx) - 3.81 + 2.54 * k, cy + s * 3.6, h + .1, 1.1, .9, 1.9, etain, .1)
    texte('CAN', X(cx) + .4, cy, h + 3.82, 2.6, matiere('marquage', 'AEB3B8', .6))
    # Résistance de fin de ligne : marron, rouge, marron, or = 120 Ω
    rx, ry, rz = 26, 7.6, h + 1.7; cylindre((X(rx), ry, rz), 'x', 1.35, 6.6, matiere('resistance', 'D9C39A', .5), biseau=.4)
    for s in (-1, 1): cylindre((X(rx) + s * 2.7, ry, rz), 'x', 1.62, 1.9, matiere('resistance', 'D9C39A', .5), biseau=.5)
    for k, c in ((-2.7, '7A4A21'), (-1.1, 'C4221D'), (.5, '7A4A21'), (2.7, 'C9A227')): cylindre((X(rx) + k, ry, rz), 'x', 1.66 if abs(k) > 2 else 1.4, .75, matiere('anneau' + c, c, .45))
    for s in (-1, 1): fil([(X(rx) + s * 3, ry, rz), (X(rx) + s * 5.6, ry, rz), (X(rx) + s * 6.3, ry, rz - .4), (X(rx) + s * 6.5, ry, h - .2)], .32, etain)
    texte('120 Ω', X(rx), ry - 4.4, h + .02, 3.1, blanc)
    texte(nom, X(10), 8, h + .02, 8.5, blanc)
    # Bornier à vis, 2 voies au pas de 5,08 mm : CANH derrière, CANL devant
    vert, yb = matiere('bornier', '2F8F5B', .42, 0, .2), 24.0
    bloc(X(L - 5.2), yb, h, 9.6, 11.4, 6.2, vert, .4); bloc(X(L - 6.2), yb, h + 6, 6.2, 11.4, 2.6, vert, .5)
    for y in (yb + 2.54, yb - 2.54):
        cylindre((X(L - 6.2), y, h + 8.6), 'z', 1.9, .5, noir); cylindre((X(L - 6.2), y, h + 8.75), 'z', 1.65, .5, etain, biseau=.15); o = bloc(X(L - 6.2), y, h + 8.96, 3, .55, .1, noir, 0); o.rotation_euler.z = .5 * m
        bloc(X(L - .45), y, h + 1.6, .2, 3.4, 3.4, noir, 0)
    texte('H', X(L - 12.2), yb + 2.54, h + .02, 3, blanc); texte('L', X(L - 12.2), yb - 2.54, h + .02, 3, blanc)
    return X(L), yb


def bus():
    s = neuf(); xa, y = carte('A', 0, 1); T = 5; deb, fin = xa + VERS_CABLE, xa + VERS_CABLE + T * PAS; xc, _ = carte('C', fin + VERS_CABLE, -1)
    r, ray, za, zb = 1.15, 1.2, 1.6 + 3.3, 1.15 + 1.2; doux = lambda t: t * t * (3 - 2 * t)
    for i, c in ((0, 'E8590C'), (1, '1668F5')):      # CANH orange, CANL bleu, comme dans les schémas de l'article
        F = []
        for k in range(1201):
            x = xa - 2 + (xc - xa + 4) * k / 1200; t = min(1, max(0, (x - xa - 3) / (VERS_CABLE - 5))) * min(1, max(0, (xc - 3 - x) / (VERS_CABLE - 5))); t = doux(t)
            # phase nulle à mi-chemin ; en dehors de la torsade, les fils s'écartent vers leurs deux bornes
            a = 2 * math.pi * (x - deb) / PAS + math.pi / 2 + i * math.pi; h, e = (1 - t) * 2.54 * (1 - 2 * i) + t * ray * math.sin(a), t * ray * math.cos(a)
            F.append((x, y + h, (1 - t) * za + t * zb + e))
        fil(F, r, matiere('gaine' + c, c, .42, 0, .15))
    # Ombre portée sur un sol invisible
    bpy.ops.mesh.primitive_plane_add(size=4000, location=(0, 0, 0)); bpy.context.object.is_shadow_catcher = True
    l = bpy.data.lights.new('soleil', 'SUN'); l.energy = 2.6; l.angle = .35; o = bpy.data.objects.new('soleil', l); o.rotation_euler = (math.radians(28), math.radians(-14), 0); s.collection.objects.link(o)
    larg, haut = 2 * (MARGE + L + VERS_CABLE) + T * PAS, 46.0
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = larg; c.clip_end = 5000; co = bpy.data.objects.new('c', c); s.collection.objects.link(co); s.camera = co
    v = Vector((0, -math.cos(INCL), math.sin(INCL))); co.location = Vector(((xa + xc) / 2, P / 2, 3.4)) + v * 800; co.rotation_euler = (-v).to_track_quat('-Z', 'Y').to_euler()
    s.render.resolution_x, s.render.resolution_y = round(larg * ECH), round(haut * ECH); rendre(s, 'bus.webp', 20)
    print('BUS', larg, haut, 'mm ; gauche', MARGE + L + VERS_CABLE, 'mm, période', PAS, 'mm, câble à', y)


def jaune_de_securite(m):
    """Le jaune citron du modèle devient le jaune des boîtiers d'arrêt : moins de vert là où il y a du vert sans bleu (le blanc, le gris et le rouge ne changent pas)."""
    n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']; e = b.inputs['Base Color'].links[0]; src = e.from_socket; l.remove(e)
    s, c = n.new('ShaderNodeSeparateColor'), n.new('ShaderNodeCombineColor'); l.new(src, s.inputs[0]); M = lambda op, a, v: (lambda k: (setattr(k, 'operation', op), [l.new(q, k.inputs[i]) if hasattr(q, 'node') else setattr(k.inputs[i], 'default_value', q) for i, q in enumerate((a, v))], k.outputs[0])[2])(n.new('ShaderNodeMath'))
    part = M('SUBTRACT', 1., M('MULTIPLY', .52, M('SUBTRACT', s.outputs[1], s.outputs[2]))); l.new(s.outputs[0], c.inputs[0]); l.new(M('MULTIPLY', s.outputs[1], part), c.inputs[1]); l.new(s.outputs[2], c.inputs[2]); l.new(c.outputs[0], b.inputs['Base Color'])


def arret():
    for etat in (0, 1):
        s = neuf(); bpy.ops.import_scene.gltf(filepath=os.path.join(BIB, 'glb', 'sketchfab', 'armoire', 'arret_urgence.glb')); bpy.context.view_layer.update()
        jaune_de_securite(bpy.data.materials['Scene_-_Root'])
        M = [o for o in bpy.data.objects if o.type == 'MESH']; monde = {o: o.matrix_world.copy() for o in M}
        for o in M: o.parent = None; o.matrix_world = Matrix.Scale(.4, 4) @ monde[o]      # 200 → 80 mm de côté
        bpy.context.view_layer.update(); B = lambda o: [o.matrix_world @ Vector(c) for c in o.bound_box]
        for o in M: print('PIÈCE', o.name, [[round(f(p[i] for p in B(o)), 1) for f in (min, max)] for i in range(3)])
        haut = max(M, key=lambda o: max(p.z for p in B(o)))
        if etat: haut.location.z -= 7.5      # course du coup de poing
        bas = min(p.z for o in M for p in B(o)); bpy.ops.mesh.primitive_plane_add(size=4000, location=(0, 0, bas)); bpy.context.object.is_shadow_catcher = True
        l = bpy.data.lights.new('soleil', 'SUN'); l.energy = 2.4; l.angle = .35; o = bpy.data.objects.new('soleil', l); o.rotation_euler = (math.radians(16), math.radians(-12), 0); s.collection.objects.link(o)
        c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = 130; c.clip_end = 5000; co = bpy.data.objects.new('c', c); s.collection.objects.link(co); s.camera = co
        v = Vector((-.36, -.95, .84)).normalized(); co.location = Vector((0, 0, bas + 28)) + v * 800; co.rotation_euler = (-v).to_track_quat('-Z', 'Y').to_euler()
        s.render.resolution_x, s.render.resolution_y = 320, 302; rendre(s, f'arret_{etat}.webp', 44)


for f in (bus, arret):
    if not QUOI or f.__name__ in QUOI: f()
