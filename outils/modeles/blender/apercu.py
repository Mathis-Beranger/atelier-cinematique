"""Aperçus de contrôle d'un organe modélisé dans Blender : rendus Cycles en studio (dégradé clair en haut, sombre en bas, sol qui
reçoit l'ombre, boîte à lumière et contre-jour) : côté sortie, côté entrée, écorché (quart enlevé), coupe de face (comme la coupe
du catalogue) et vue éclatée pièce par pièce le long de l'axe. Ils servent à juger le modèle ; ils ne sont pas exportés."""
import math
import os

import bpy
import numpy as np
from mathutils import Vector

import meca_blender as mb


def _gpu(sc):
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for genre in ('OPTIX', 'CUDA'):
        try:
            prefs.compute_device_type = genre
            prefs.get_devices()
        except TypeError:
            continue
        if any(d.type == genre for d in prefs.devices):
            for d in prefs.devices:
                d.use = d.type == genre
            sc.cycles.device = 'GPU'
            return


def _vise(o, pos, cible):
    o.location = pos
    o.rotation_euler = (Vector(cible) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()


def _lumiere(nom, pos, taille, puissance, couleur, cible):
    l = bpy.data.lights.new(nom, 'AREA')
    l.shape, l.size, l.size_y, l.energy, l.color = 'RECTANGLE', taille[0], taille[1], puissance, couleur
    o = bpy.data.objects.new(nom, l)
    bpy.context.scene.collection.objects.link(o)
    _vise(o, pos, cible)


def _monde(sc):
    """Fond de studio : la couleur dépend de la hauteur de la direction regardée (le métal y trouve des reflets contrastés)."""
    w = bpy.data.worlds.new('studio')
    w.use_nodes = True
    nt = w.node_tree
    tc, sep, rp = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeValToRGB')
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value = -1, 1
    nt.links.new(sep.outputs['Z'], mr.inputs['Value'])
    nt.links.new(mr.outputs['Result'], rp.inputs['Fac'])
    e = rp.color_ramp.elements
    e[0].position, e[0].color = 0.35, (0.025, 0.026, 0.028, 1)
    e[1].position, e[1].color = 0.95, (0.95, 0.96, 0.98, 1)
    m = e.new(0.53)
    m.color = (0.20, 0.205, 0.21, 1)
    bg = nt.nodes['Background']
    nt.links.new(rp.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = 0.7
    sc.world = w


def _sol(z):
    me = bpy.data.meshes.new('sol')
    me.from_pydata([(-2000, -2000, z), (2000, -2000, z), (2000, 2000, z), (-2000, 2000, z)], [], [(0, 1, 2, 3)])
    mat = bpy.data.materials.new('sol')
    mat.use_nodes = True
    p = mat.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (0.045, 0.047, 0.05, 1)
    p.inputs['Roughness'].default_value = 0.45
    me.materials.append(mat)
    o = bpy.data.objects.new('sol', me)
    bpy.context.scene.collection.objects.link(o)
    o.scale = (0.001, 0.001, 0.001)
    return o


def _vue(dossier, nom, pos, cible, focale=85, taille=(1500, 1100)):
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = taille
    c = bpy.data.cameras.new('cam')
    c.lens, c.clip_start = focale, 0.005
    o = bpy.data.objects.new('cam', c)
    sc.collection.objects.link(o)
    _vise(o, pos, cible)
    sc.camera = o
    sc.render.filepath = os.path.join(dossier, nom + '.png')
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(o, do_unlink=True)
    print('[apercu]', nom)


def _coupe(pieces, x0, y0, x1, y1, z0=-400, z1=400):
    """Copies des pièces privées de la boîte [x0, x1] × [y0, y1] × [z0, z1] (mm) ; les pièces elles-mêmes sont
    masquées le temps du rendu. Chaque coupe part des pièces entières : deux coupes successives laisseraient des faces
    coplanaires que le booléen exact refuse sans le dire."""
    copies = []
    for o in pieces:
        c = None
        # le booléen exact échoue parfois sans le dire (sommets en coïncidence) : on contrôle qu'aucun sommet ne reste dans la boîte,
        # sinon on recommence avec la boîte décalée de quelques centièmes, puis avec l'autre solveur
        for j, solveur in ((0, 'EXACT'), (0.019, 'EXACT'), (0.047, 'EXACT'), (0.023, 'MANIFOLD'), (0.023, 'FLOAT')):
            if c:
                bpy.data.objects.remove(c, do_unlink=True)
            c = o.copy()
            c.data = o.data.copy()
            bpy.context.scene.collection.objects.link(c)
            b = mb.prisme([np.array([(x0 + j, y0 + j), (x1 + j, y0 + j), (x1 + j, y1 + j), (x0 + j, y1 + j)])], [(z0 + j, None), (z1 + j, None)])
            try:
                mb.percer(c, b, solveur=solveur)
            except Exception as e:
                print('[apercu] coupe impossible :', o.name, solveur, e)
                continue
            m = 0.01
            V = np.array([v.co[:] for v in c.data.vertices]).reshape(-1, 3)
            dedans = ((V[:, 0] > x0 + j + m) & (V[:, 0] < x1 + j - m) & (V[:, 1] > y0 + j + m) & (V[:, 1] < y1 + j - m)
                      & (V[:, 2] > z0 + j + m) & (V[:, 2] < z1 + j - m))
            if not dedans.any():
                break
            print(f'[apercu] coupe ratée ({solveur}, décalage {j}) : {o.name}, {int(dedans.sum())} sommets restés dans la boîte')
        o.hide_render = True
        copies.append(c)
    return copies


def _rendre_coupe(dossier, vues, pieces, boite):
    """vues : [(nom, position de la caméra, cible, focale)], toutes rendues sur la même coupe."""
    copies = _coupe(pieces, *boite)
    for nom, pos, cible, f in vues:
        _vue(dossier, nom, pos, cible, f)
    for c in copies:
        bpy.data.objects.remove(c, do_unlink=True)
    for o in pieces:
        o.hide_render = False


def _reflecteur_bas(c, az, el, D):
    """Réflecteur sous l'organe pour la vue « entrée » (caméra en dessous, élévation −el) : les faces tournées vers le bas, polies,
    renvoient le regard de la caméra vers le bas du studio, presque noir. Le réflecteur est posé là où ce regard réfléchi
    (symétrique par rapport au plan horizontal) aboutit, de l'autre côté de l'organe : hors du cadre, il ne se voit que dans les
    reflets et éclaire un peu les faces mates du dessous. Rend l'objet lumière, à masquer après la vue."""
    d = Vector((-math.cos(el) * math.cos(az), -math.cos(el) * math.sin(az), -math.sin(el)))
    l = bpy.data.lights.new('reflecteur_bas', 'AREA')
    l.shape, l.size, l.size_y, l.energy, l.color = 'RECTANGLE', 3.2 * D, 3.2 * D, 34, (0.95, 0.96, 0.98)
    o = bpy.data.objects.new('reflecteur_bas', l)
    bpy.context.scene.collection.objects.link(o)
    _vise(o, c + d * D * 1.8, c)
    return o


def rendre(dossier, cle, eclate, z_bas, centre=(0, 0, 0.008), dist=0.33, gros_plans=(), reflecteur_bas=True):
    """eclate : {pièce: décalage le long de l'axe, en mm} ; z_bas : point le plus bas du modèle monté (mm) ;
    gros_plans : [(z de la coupe transversale en mm, [(nom, cible en mm, azimut°, élévation°, distance en m, focale)])] ;
    reflecteur_bas : réflecteur sous l'organe pendant la vue « entrée » seulement (sans lui, le dessous poli paraît noir)."""
    os.makedirs(dossier, exist_ok=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    _gpu(sc)
    sc.cycles.samples = 192
    sc.cycles.use_denoising = True
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Base Contrast'
    _monde(sc)
    c = Vector(centre)
    _lumiere('boite', c + Vector((-0.30, -0.40, 0.55)), (0.45, 0.30), 22, (1, 0.97, 0.94), c)
    _lumiere('debouchage', c + Vector((0.55, -0.25, 0.10)), (0.25, 0.45), 4, (0.92, 0.96, 1), c)
    _lumiere('contre', c + Vector((0.15, 0.60, 0.30)), (0.06, 0.55), 18, (1, 1, 1), c)
    pieces = [o for o in sc.objects if o.type == 'MESH']
    sol = _sol(z_bas - 0.05)
    pos = lambda az, el, D: c + Vector((D * math.cos(el) * math.cos(az), D * math.cos(el) * math.sin(az), D * math.sin(el)))
    az = math.radians(-58)
    _vue(dossier, f'{cle}_sortie', pos(az, math.radians(32), dist), c)
    sol.hide_render = True
    bas = _reflecteur_bas(c, az + math.radians(20), math.radians(38), dist) if reflecteur_bas else None
    _vue(dossier, f'{cle}_entree', pos(az + math.radians(20), -math.radians(38), dist), c)
    if bas:
        bas.hide_render = True                                     # les autres vues gardent leur éclairage
    # vue éclatée, en portrait
    z = [eclate.get(o.name, 0) for o in pieces]
    for o, dz in zip(pieces, z):
        o.location.z += dz
    sol.location.z = min(z) * 0.001
    sol.hide_render = False
    cz = c + Vector((0, 0, 0.001 * (max(z) + min(z)) / 2))
    _vue(dossier, f'{cle}_eclate', pos(az, math.radians(14), dist * 1.9) + (cz - c), cz, 85, (1100, 1500))
    for o, dz in zip(pieces, z):
        o.location.z -= dz
    sol.location.z = 0
    # écorché : le quart x > 0, y < 0 est enlevé à toutes les pièces
    # les plans de coupe sont décalés de quelques centièmes de mm : posés sur des sommets (révolutions, dents centrées sur θ = 0),
    # ils mettent le booléen exact en échec
    E = 0.013
    _rendre_coupe(dossier, [(f'{cle}_ecorche', pos(math.radians(-45), math.radians(26), dist * 0.95), c, 85)], pieces, (E, -400, 400, -E))
    # coupe de face : la moitié y < 0 enlevée, vue dans l'axe y (comme la coupe du catalogue)
    _rendre_coupe(dossier, [(f'{cle}_coupe', pos(-math.pi / 2, math.radians(4), dist * 0.9), c, 85)], pieces, (-400, -400, 400, -E))
    # coupes transversales (plan z = zc, tout ce qui est au-dessus enlevé), vues d'en haut : l'onde entière, puis des gros plans
    for zc, vues in gros_plans:
        gp = []
        for nom, cible, a, e, D, f in vues:
            t = Vector(cible) * 0.001
            gp.append((f'{cle}_{nom}', t + Vector((D * math.cos(math.radians(e)) * math.cos(math.radians(a)),
                                                    D * math.cos(math.radians(e)) * math.sin(math.radians(a)), D * math.sin(math.radians(e)))), t, f))
        _rendre_coupe(dossier, gp, pieces, (-400, -400, 400, 400, zc + E, 400))
