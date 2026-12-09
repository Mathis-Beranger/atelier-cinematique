"""Organes de l'écorché modélisés dans Blender d'après les catalogues des fabricants (outils/modeles/blender/).

    outils/.venv/Scripts/python.exe outils/modeles/faire_organes_blender.py hd [--apercu captures/<date>_<sujet>]

Écrit glb/interieurs/proceduraux/<nom>_entier.glb et <nom>.json (rôles des pièces), comme interieurs_proceduraux.py : la suite de
la chaîne (realiser_glb.py, faire_atelier_glb.py) ne change pas. Les matières viennent de la table MAT de interieurs_proceduraux.py.
"""
import json
import os
import subprocess
import sys
import tempfile

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(os.path.dirname(ICI))
sys.path.insert(0, ICI)
from cuisson import blender  # noqa: E402
from interieurs_proceduraux import MAT  # noqa: E402

ORGANES = {'hd': ('reducteur_harmonique.py', 'reducteur_harmonique_csf20')}


def faire(cle, apercu=None):
    script, nom = ORGANES[cle]
    exe = blender()
    if not exe:
        raise SystemExit('Blender introuvable (variable BLENDER, ou %LOCALAPPDATA%/Programs/Blender/blender-4.5.*/)')
    out = os.path.join(RACINE, 'glb', 'interieurs', 'proceduraux')
    os.makedirs(out, exist_ok=True)
    with tempfile.TemporaryDirectory() as t:
        mats = os.path.join(t, 'matieres.json')
        json.dump(MAT, open(mats, 'w', encoding='utf-8'))
        r = subprocess.run([exe, '-b', '--factory-startup', '-P', os.path.join(ICI, 'blender', script), '--', mats,
                            os.path.join(out, nom + '_entier.glb'), os.path.join(out, nom + '.json'), apercu or ''],
                           capture_output=True, text=True, encoding='utf-8', errors='replace')
    lignes = (r.stdout + r.stderr).splitlines()
    for l in lignes:
        if l.startswith(('[organe]', '[apercu]')) or 'Error' in l or 'Traceback' in l:
            print(' ', l)
    if r.returncode:
        print('\n'.join(lignes[-40:]))
        raise SystemExit(f'{cle} : Blender a échoué')


if __name__ == '__main__':
    a = sys.argv[1:]
    ap = a[a.index('--apercu') + 1] if '--apercu' in a else None
    for k in [x for x in a if x in ORGANES] or list(ORGANES):
        faire(k, os.path.abspath(ap) if ap else None)
