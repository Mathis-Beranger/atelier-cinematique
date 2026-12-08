"""Écrit annexes/propositions/donnees.js : les GLB de la planche « propositions.html » encodés en base64,
leurs fichiers .joints.json et leur fiche du catalogue. La page s'ouvre alors d'un double-clic (file://), sans serveur.
Usage (depuis le dossier « fichier 3D robot ») : python outils/modeles/faire_propositions.py"""
import base64, json, os

ICI = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))           # racine du projet
GLB = os.path.join(ICI, 'glb')
REAL = os.path.join(ICI, 'glb_realiste')

# clé courte -> chemin sous glb/
FICHIERS = {
    'sr3ia': 'robots_articules/scara/fanuc_sr-3ia.glb',
    'ur5e': 'robots_articules/6axes/universal_robots_ur5e.glb',
    'sia10d': 'robots_urdf/7axes_redondant/motoman_sia10d.glb',
    'lrmate': 'robots_articules/6axes/fanuc_lrmate200id.glb',
    'kr6': 'robots_articules/6axes/kuka_kr6-r900-2.glb',
    'korbinian': 'robots_urdf/delta/delta_korbinian1.glb',
    'autorobo': 'robots_urdf/delta/delta_autoroboculture.glb',
    'servo': 'interieurs/proceduraux/servomoteur_ac_entier.glb',
    'hd': 'interieurs/proceduraux/harmonic_drive_entier.glb',
    'vis': 'interieurs/proceduraux/scara_vis_a_billes_cannelee_entier.glb',
    'rv': 'interieurs/proceduraux/reducteur_rv_entier.glb',
}

def main():
    cat = {e['fichier']: e for e in json.load(open(os.path.join(GLB, 'catalogue.json'), encoding='utf-8'))}
    glb, joints, fiches = {}, {}, {}
    for k, rel in FICHIERS.items():
        # version retraitée par outils/modeles/realiser_glb.py (normales lissées, vrais matériaux) si elle existe
        p = os.path.join(REAL, rel) if os.path.isfile(os.path.join(REAL, rel)) else os.path.join(GLB, rel)
        print(k, os.path.relpath(p, ICI))
        glb[k] = base64.b64encode(open(p, 'rb').read()).decode('ascii')
        j = p[:-4] + '.joints.json'
        if os.path.isfile(j):
            joints[k] = json.load(open(j, encoding='utf-8'))
        e = cat.get(rel, {})
        fiches[k] = {'fichier': rel, 'mo': round(os.path.getsize(p) / 1e6, 2), 'triangles': e.get('triangles'),
                     'licence': e.get('licence'), 'source': e.get('source'), 'dims_m': e.get('dims_m')}
    os.makedirs(os.path.join(ICI, 'annexes', 'propositions'), exist_ok=True)
    out = os.path.join(ICI, 'annexes', 'propositions', 'donnees.js')
    with open(out, 'w', encoding='utf-8') as f:
        f.write('// Généré par outils/modeles/faire_propositions.py : ne pas modifier à la main.\n')
        f.write('window.FICHES = ' + json.dumps(fiches, ensure_ascii=False) + ';\n')
        f.write('window.JOINTS = ' + json.dumps(joints, ensure_ascii=False) + ';\n')
        f.write('window.GLB_B64 = {\n')
        for k, v in glb.items():
            f.write(f'"{k}": "{v}",\n')
        f.write('};\n')
    print(out, round(os.path.getsize(out) / 1e6, 1), 'Mo')

if __name__ == '__main__':
    main()
