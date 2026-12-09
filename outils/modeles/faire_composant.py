"""Automatisation : d'une fiche de composant (relevée dans la documentation du fabricant) à son modèle 3D contrôlé.

    outils/.venv/Scripts/python.exe outils/modeles/faire_composant.py outils/modeles/specs/<fiche>.json
            [--finesse 1|2|tout] [--apercu <dossier>] [--sortie <dossier>] [--valider] [--comparer <autre.glb>]

Étapes :
  1. lit et valide la fiche (spec_composant.py) : cotes sourcées ou déduites, expressions sûres, matières de MAT, pièces, groupes ;
  2. lance Blender sans fenêtre sur blender/depuis_spec.py : construit les pièces avec meca_blender.py, booléens vérifiés,
     exporte <nom>_entier.glb et <nom>.json (rôles), comme faire_organes_blender.py, et le journal <nom>_construction.json ;
     avec --apercu, rend les aperçus Cycles (apercu.py) dans le dossier donné ;
  3. contrôle le GLB (controler_composant.py) et écrit <nom>_controle.md ;
  4. écrit les extraits d'intégration <nom>_integration.md (lignes à coller dans la chaîne et le code de l'atelier).
Sortie par défaut : glb/interieurs/composants/ (hors de la chaîne de l'atelier). --valider s'arrête après l'étape 1.
Finesse : 1 (par défaut) = fichier autonome, écart de corde de la fiche (≈ 0,02 mm), sortie glb/interieurs/composants/ ;
2 = site, segments doublés (≈ 0,005 mm), budget « budget.site » de la fiche, sortie glb/interieurs/composants_site/ ;
« tout » : les deux, l'une après l'autre (aperçus et extraits à la finesse 1 seulement).
Code de sortie : 0 si la fiche est valide et les contrôles passent, 1 sinon.
"""
import argparse
import json
import os
import subprocess
import sys
import tempfile
import time

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(os.path.dirname(ICI))
sys.path.insert(0, ICI)
sys.path.insert(0, os.path.join(ICI, 'blender'))
import controler_composant as cc  # noqa: E402
import spec_composant as sc  # noqa: E402
import spec_extraits  # noqa: E402

SORTIE = os.path.join(RACINE, 'glb', 'interieurs', 'composants')
SORTIE_SITE = os.path.join(RACINE, 'glb', 'interieurs', 'composants_site')
SORTIES = {1: SORTIE, 2: SORTIE_SITE}


def lancer_blender(fiche_json, mats, glb, roles, rapport, apercu, finesse=1):
    from cuisson import blender
    exe = blender()
    if not exe:
        raise SystemExit('Blender introuvable (variable BLENDER, ou %LOCALAPPDATA%/Programs/Blender/blender-4.5.*/)')
    r = subprocess.run([exe, '-b', '--factory-startup', '-P', os.path.join(ICI, 'blender', 'depuis_spec.py'), '--', fiche_json, mats,
                        glb, roles, rapport, apercu or '', str(finesse)], capture_output=True, text=True, encoding='utf-8', errors='replace')
    lignes = (r.stdout + r.stderr).splitlines()
    for l in lignes:
        if l.startswith(('[composant]', '[apercu]')) or 'Error' in l or 'Traceback' in l:
            print(' ', l)
    if r.returncode or not os.path.exists(glb):
        print('\n'.join(lignes[-40:]))
        raise SystemExit('Blender a échoué')


def faire(chemin, sortie=None, apercu=None, valider=False, comparer=None, finesse=1, extraits=True):
    MAT = cc.table_matieres()
    fiche = sc.charger(chemin, MAT, strict=False, finesse=finesse)
    sortie = sortie or SORTIES[fiche.finesse]
    print(f'fiche : {fiche.identite.get("titre", chemin)} (finesse {fiche.finesse}, corde {fiche.corde:.4f} mm)')
    for e in fiche.erreurs:
        print('  ERREUR', e)
    for a in fiche.avertissements:
        print('  attention', a)
    if fiche.erreurs:
        print(f'fiche refusée : {len(fiche.erreurs)} erreur(s)')
        return 1
    n_src, n_ded, _ = fiche.resume_sources()
    print(f'  {len(fiche.cotes)} cotes ({n_src} sourcées, {n_ded} déduites), {len(fiche.pieces)} pièces, {len(fiche.groupes)} groupes')
    if valider:
        return 0
    os.makedirs(sortie, exist_ok=True)
    glb = os.path.join(sortie, fiche.nom + '_entier.glb')
    roles = os.path.join(sortie, fiche.nom + '.json')
    rapport = os.path.join(sortie, fiche.nom + '_construction.json')
    t0 = time.time()
    with tempfile.TemporaryDirectory() as t:
        mats = os.path.join(t, 'matieres.json')
        with open(mats, 'w', encoding='utf-8') as f:
            json.dump(MAT, f)
        lancer_blender(os.path.abspath(chemin), mats, glb, roles, rapport, os.path.abspath(apercu) if apercu else None, fiche.finesse)
    print(f'  Blender : {time.time() - t0:.0f} s')
    cons = None
    if os.path.exists(rapport):
        with open(rapport, encoding='utf-8') as h:
            cons = json.load(h)
    res = cc.controler(fiche, glb, cons, MAT)
    md = cc.rapport_md(fiche, res, glb, cons)
    if comparer:
        md += '\n## Comparaison avec ' + os.path.basename(comparer) + '\n\n' + cc.comparer(glb, comparer) + '\n'
    ctl = os.path.join(sortie, fiche.nom + '_controle.md')
    with open(ctl, 'w', encoding='utf-8', newline='\n') as f:
        f.write(md)
    integ = os.path.join(sortie, fiche.nom + '_integration.md')
    if extraits:
        with open(integ, 'w', encoding='utf-8', newline='\n') as f:
            f.write(spec_extraits.extraits(fiche, res.get('boite'), RACINE, os.path.join(RACINE, 'glb_atelier', 'atelier_modeles.glb')))
    for cat, sujet, st, det in res['resultats']:
        if st != cc.OK:
            print(f'  {st:9} {cat} · {sujet} : {det}')
    print(f'contrôle : {"OK" if res["verdict"] else "ÉCHEC"} ({res.get("triangles", 0)} triangles)')
    print(f'  {glb}\n  {ctl}' + (f'\n  {integ}' if extraits else '') + (f'\n  aperçus : {apercu}' if apercu else ''))
    return 0 if res['verdict'] else 1


def principal(argv=None):
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(errors='replace')
    ap = argparse.ArgumentParser(description='Modèle 3D d’un composant depuis sa fiche (cotes du fabricant).')
    ap.add_argument('fiche', help='fiche JSON (outils/modeles/specs/…)')
    ap.add_argument('--sortie', help='dossier de sortie (défaut : glb/interieurs/composants, ou composants_site à la finesse 2)')
    ap.add_argument('--finesse', default='1', choices=('1', '2', 'tout'),
                    help='1 : fichier autonome (corde ≈ 0,02 mm) ; 2 : site (≈ 0,005 mm) ; tout : les deux')
    ap.add_argument('--apercu', help='dossier des aperçus Cycles (captures/<date>_<sujet>)')
    ap.add_argument('--valider', action='store_true', help='valider la fiche seulement')
    ap.add_argument('--comparer', help='GLB de référence : comparer les pièces de même nom')
    a = ap.parse_args(argv)
    sortie = os.path.abspath(a.sortie) if a.sortie else None
    if a.finesse != 'tout':
        return faire(a.fiche, sortie, a.apercu, a.valider, a.comparer, int(a.finesse))
    if a.sortie:
        raise SystemExit('--finesse tout : pas de --sortie (chaque finesse a son dossier)')
    codes = [faire(a.fiche, None, a.apercu, a.valider, a.comparer, 1),
             faire(a.fiche, None, None, a.valider, None, 2, extraits=False)]
    return max(codes)


if __name__ == '__main__':
    sys.exit(principal())
