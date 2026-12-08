"""Allège un GLB pièce par pièce (décimation quadrique), en gardant noms, positions et matériaux.
Usage : python alleger_glb.py entree.glb sortie.glb 150000   (nombre de triangles visé)
Les petites pièces (< 300 triangles) ne sont pas touchées ; les autres sont réduites dans la même proportion."""
import sys, trimesh
src, out, cible = sys.argv[1], sys.argv[2], int(sys.argv[3])
s = trimesh.load(src, force='scene')
tot = sum(len(g.faces) for g in s.geometry.values())
r = min(1.0, cible / tot)
for k, g in list(s.geometry.items()):
    n = len(g.faces)
    if r < 1 and n > 300:
        try:
            h = g.simplify_quadric_decimation(face_count=max(150, int(n * r)))
            h.visual = g.visual if not hasattr(g.visual, 'uv') else h.visual
            if hasattr(g.visual, 'material'):
                h.visual = trimesh.visual.TextureVisuals(material=g.visual.material)
            s.geometry[k] = h
        except Exception as e:
            print('garde', k, e)
s.export(out)
print(f'{out} : {tot} -> {sum(len(g.faces) for g in s.geometry.values())} triangles')
