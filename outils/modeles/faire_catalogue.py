"""Relit tous les GLB de glb/ et écrit glb/catalogue.json (taille, triangles, dimensions, source, licence).
Usage : python outils/modeles/faire_catalogue.py   (il faut trimesh)"""
import json, os, glob, collections, re
import trimesh

ICI = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')                   # racine du projet
GLB = os.path.join(ICI, 'glb')
URDF_SRC = {
    'delta_korbinian1': ('github.com/Korbinian1/delta_robot_ros2', 'MIT'),
    'delta_autoroboculture': ('github.com/AutoRoboCulture/delta-robot-simulation-gazebo', 'MIT'),
    'scara_tzf230201': ('github.com/tzf230201/scara_arm', 'MIT'),
}
out = []
for f in sorted(glob.glob(os.path.join(GLB, '**', '*.glb'), recursive=True)):
    rel = os.path.relpath(f, GLB).replace('\\', '/')
    nom = os.path.basename(f)[:-4]
    sc = trimesh.load(f, force='scene')
    lo, hi = sc.bounds
    e = {'fichier': rel, 'categorie': os.path.dirname(rel), 'nom': nom,
         'mo': round(os.path.getsize(f) / 1e6, 2),
         'triangles': int(sum(len(g.faces) for g in sc.geometry.values() if hasattr(g, 'faces'))),
         'dims_m': [round(float(v), 3) for v in (hi - lo)], 'noeuds': len(sc.graph.nodes_geometry)}
    lic = os.path.join(os.path.dirname(f), '_licences', nom + '.licenses.json')
    if os.path.exists(lic):
        s = open(lic, encoding='utf-8').read()
        c = collections.Counter(re.findall(r'"(CC0-1\.0|CC-BY-4\.0|Apache-2\.0|BSD-[23]-Clause|MIT)"', s))
        e['licence'] = ' + '.join(k for k, _ in c.most_common())
        e['source'] = 'huggingface.co/datasets/botrail/botrail-catalog'
        if os.path.exists(f[:-4] + '.joints.json'):
            e['source'] += ' (URDF reconstruit en chaîne)'
            e['articulations'] = nom + '.joints.json'
    elif rel.startswith('robots_articules/'):
        e['source'] = 'huggingface.co/datasets/botrail/botrail-catalog (URDF reconstruit en chaîne)'
        lic = glob.glob(os.path.join(GLB, 'robots_articules', '*', '_licences', nom + '.licenses.json'))
        s = open(lic[0], encoding='utf-8').read() if lic else ''
        c = collections.Counter(re.findall(r'"(CC0-1\.0|CC-BY-4\.0|Apache-2\.0|BSD-[23]-Clause|MIT)"', s))
        e['licence'] = ' + '.join(k for k, _ in c.most_common()) or '?'
        e['articulations'] = nom + '.joints.json'
    elif rel.startswith('interieurs/'):
        INT = {'bras_alto_harmonic_drive': ('github.com/liaochikon/ALTO-3D-Printed-6-Axis-Robotic-Arm', 'MIT'),
               'actionneur_cycloidal_geez0x1': ('github.com/geez0x1/2022-cycloidal-drive', 'MIT'),
               'actionneur_planetaire_opentorque': ('github.com/G-Levine/OpenTorque-Actuator', 'CC-BY-SA-4.0'),
               'harmonic_drive_hd17_robrotics': ('github.com/robrotics/hd20', 'CC-BY-SA-4.0'),
               'reducteur_harmonique_csf20_entier': ('modélisé ici dans Blender : outils/modeles/blender/reducteur_harmonique.py '
                                                     '(cotes du catalogue Harmonic Drive CSF-2UH)', 'libre (fait pour toi)')}
        e['source'], e['licence'] = INT.get(nom, ('modélisé ici : outils/modeles/interieurs_proceduraux.py', 'libre (fait pour toi)'))
        j = os.path.join(os.path.dirname(f), re.sub(r'_(entier|ecorche)$', '', nom) + '.json')
        if os.path.exists(j):
            e['infos'] = os.path.basename(j)
    elif rel.startswith('robots_urdf/'):
        src = URDF_SRC.get(nom, ('github.com/Daniella1/urdf_files_dataset', 'MIT'))
        e['source'], e['licence'] = src
        e['articulations'] = nom + '.joints.json'
    elif rel.startswith('sketchfab/'):
        e['source'], e['licence'] = 'sketchfab.com (voir CREDITS.md)', 'CC-BY-4.0'
    out.append(e)
    print(f"{rel:70} {e['mo']:6} Mo {e['triangles']:>8} tri  {e['dims_m']}")
json.dump(out, open(os.path.join(GLB, 'catalogue.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(out), 'modèles')
