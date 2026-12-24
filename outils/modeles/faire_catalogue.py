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
# Organes internes (glb/interieurs/) qui ne sont pas modélisés ici : leur dépôt et sa licence
INT = {'bras_alto_harmonic_drive': ('github.com/liaochikon/ALTO-3D-Printed-6-Axis-Robotic-Arm', 'MIT'),
       'actionneur_cycloidal_geez0x1': ('github.com/geez0x1/2022-cycloidal-drive', 'MIT'),
       'actionneur_planetaire_opentorque': ('github.com/G-Levine/OpenTorque-Actuator', 'CC-BY-SA-4.0'),
       'harmonic_drive_hd17_robrotics': ('github.com/robrotics/hd20', 'CC-BY-SA-4.0'),
       'reducteur_harmonique_csf20_entier': ('modélisé ici dans Blender : outils/modeles/blender/reducteur_harmonique.py '
                                             '(cotes du catalogue Harmonic Drive CSF-2UH)', 'libre (modélisé pour ce projet)')}
# Fiches de composants (outils/modeles/specs/) : un organe construit par faire_composant.py cite son fabricant et sa fiche
FICHES = {}
for _f in glob.glob(os.path.join(ICI, 'outils', 'modeles', 'specs', '*.json')):
    try:
        FICHES[json.load(open(_f, encoding='utf-8'))['identite']['nom']] = 'outils/modeles/specs/' + os.path.basename(_f)
    except (OSError, ValueError, KeyError, TypeError):
        pass


def licences(texte):
    """Licences citées dans un fichier .licenses.json de botrail, de la plus fréquente à la plus rare (« CC0-1.0 + MIT »)."""
    c = collections.Counter(re.findall(r'"(CC0-1\.0|CC-BY-4\.0|Apache-2\.0|BSD-[23]-Clause|MIT)"', texte))
    return ' + '.join(k for k, _ in c.most_common())


def source_fiche(j):
    """Source d'un organe construit depuis sa fiche (bloc « composant » du JSON des rôles), sinon None."""
    try:
        c = json.load(open(j, encoding='utf-8')).get('composant')
    except (OSError, ValueError):
        return None
    if not c:
        return None
    fiche = FICHES.get(c.get('nom'), 'outils/modeles/specs/')
    return (f"modélisé ici dans Blender d'après la documentation {c.get('fabricant')}, {c.get('reference')} : fiche {fiche}, "
            'outils/modeles/faire_composant.py', 'libre (modélisé pour ce projet)')


out = []
for f in sorted(glob.glob(os.path.join(GLB, '**', '*.[gG][lL][bB]'), recursive=True)):
    rel = os.path.relpath(f, GLB).replace('\\', '/')
    if rel.startswith(('interieurs/composants/', 'interieurs/composants_site/')):   # essais de faire_composant.py (2 finesses), hors bibliothèque (voir auditer_modeles.HORS_AUDIT)
        continue
    nom = os.path.basename(f)[:-4]
    sc = trimesh.load(f, force='scene')
    lo, hi = sc.bounds
    e = {'fichier': rel, 'categorie': os.path.dirname(rel), 'nom': nom,
         'mo': round(os.path.getsize(f) / 1e6, 2),
         'triangles': int(sum(len(g.faces) for g in sc.geometry.values() if hasattr(g, 'faces'))),
         'dims_m': [round(float(v), 3) for v in (hi - lo)], 'noeuds': len(sc.graph.nodes_geometry)}
    lic = os.path.join(os.path.dirname(f), '_licences', nom + '.licenses.json')
    if os.path.exists(lic):
        e['licence'] = licences(open(lic, encoding='utf-8').read())
        e['source'] = 'huggingface.co/datasets/botrail/botrail-catalog'
        if os.path.exists(f[:-4] + '.joints.json'):
            e['source'] += ' (URDF reconstruit en chaîne)'
            e['articulations'] = nom + '.joints.json'
    elif rel.startswith('robots_articules/'):
        e['source'] = 'huggingface.co/datasets/botrail/botrail-catalog (URDF reconstruit en chaîne)'
        lic = glob.glob(os.path.join(GLB, 'robots_articules', '*', '_licences', nom + '.licenses.json'))
        e['licence'] = licences(open(lic[0], encoding='utf-8').read() if lic else '') or '?'
        e['articulations'] = nom + '.joints.json'
    elif rel.startswith('interieurs/'):
        e['source'], e['licence'] = INT.get(nom, ('modélisé ici : outils/modeles/interieurs_proceduraux.py', 'libre (modélisé pour ce projet)'))
        j = os.path.join(os.path.dirname(f), re.sub(r'_(entier|ecorche)$', '', nom) + '.json')
        if os.path.exists(j):
            e['infos'] = os.path.basename(j)
            e['source'], e['licence'] = source_fiche(j) or (e['source'], e['licence'])
    elif rel.startswith('robots_urdf/'):
        src = URDF_SRC.get(nom, ('github.com/Daniella1/urdf_files_dataset', 'MIT'))
        e['source'], e['licence'] = src
        e['articulations'] = nom + '.joints.json'
    elif rel.startswith('sketchfab/'):
        e['source'], e['licence'] = 'sketchfab.com (voir CREDITS.md)', 'CC-BY-4.0'
    out.append(e)
    print(f"{rel:70} {e['mo']:6} Mo {e['triangles']:>8} tri  {e['dims_m']}")
json.dump(out, open(os.path.join(GLB, 'catalogue.json'), 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, indent=1)
print(len(out), 'modèles')
