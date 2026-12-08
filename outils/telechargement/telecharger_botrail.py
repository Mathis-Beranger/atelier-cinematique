"""Télécharge des modèles du catalogue libre « botrail-catalog » (Hugging Face, jeu de données public, sans compte) dans glb/.

    py -3.12 outils/telechargement/telecharger_botrail.py            (relançable : ne retélécharge pas ce qui est déjà là)

Même rangement que les modèles déjà présents : glb/<famille>/<sous-dossier>/<fabricant>_<modèle>.glb, la licence et la vignette
dans _licences/ à côté. Pour chaque modèle on prend la révision la plus récente (r1, r2…). La licence de chaque fichier est écrite
par le catalogue dans LICENSES/licenses.json : la lire avant d'embarquer un modèle dans l'atelier (la plupart sont en CC0-1.0).
Ensuite : py -3.12 outils/modeles/faire_catalogue.py pour refaire glb/catalogue.json.
"""
import json, os, sys, urllib.request, urllib.parse
sys.stdout.reconfigure(encoding='utf-8')
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BASE = 'https://huggingface.co/datasets/botrail/botrail-catalog/resolve/main/'
API = 'https://huggingface.co/api/datasets/botrail/botrail-catalog/tree/main/'
UA = {'User-Agent': 'python-urllib'}

# dossier de glb/ → [chemin du catalogue (fabricant/famille/modèle)]
CHOIX = {
    'outils/pinces': ['smc/jmhz2/jmhz2-16d-x7400b', 'onrobot/2fg/2fg7', 'onrobot/3fg/3fg15', 'zimmer/hrc/hrc-03-116787', 'abb/smart-gripper/servo',
                      'franka/hand/franka-hand', 'onrobot/rg/rg6'],
    'outils/ventouses': ['schmalz/scpmc/scpmc-05', 'robotiq/powerpick/powerpick10-vacuum-unit'],
    'outils/soudage': ['botrail/weld/weld-gun-x1', 'nimak/multiframegun/95-020-516-p3u'],
    'outils/changeurs': ['botrail/changer/tool-changer-a1-master', 'botrail/changer/tool-changer-a1-tool', 'kosmek/swr/swr0070-master', 'kosmek/swr/swr0070-tool',
                         'ati/adapter/9005-50-6091', 'robotiq/coupling/gripper-coupling'],
    'outils/visseuses': ['onrobot/screwdriver/103961-a50', 'onrobot/bit-extender/109301'],
    'cellule/vision': ['photoneo/phoxi/phoxi-m', 'mech_mind/mech-eye/pro-m', 'robotiq/wrist-camera/wrist-camera'],
    'cellule/capteurs': ['robotiq/ft/ft-300-s', 'ati/axia/axia80-m20', 'onrobot/hex/hex-e-qc'],
    'cellule/securite': ['pilz/psenscan/psen-sc-m-5-5', 'sick/lms1xx/lms111', 'hokuyo/ust/ust-10lx'],
    'cellule/manutention': ['nic_autotec/ak-r/ak-r-fks05', 'nic_autotec/ak-r/ak-r-fkt10', 'sus/zfm/zfm-f401', 'ckd/rckl/rckl-ur', 'ckd/rhlf/rhlf-ur', 'ckd/rlsh/rlsh-ur',
                            'ewellix/liftkit/liftkit-ur', 'mobile_industrial_robots/mir/mir250', 'toyota_material_handling/autopilot/sae160', 'kuka/kmp/kmp-3000p',
                            'hitachi_industrial_products/racrew/racrew'],
    'postes/soudage': ['daihen/cm/cm-7403', 'daihen/welbee/wb-p352l'],     # révisions plus fines que celles déjà là (suffixe -r2)
    'pieces': ['ycb/objects/025-mug', 'ycb/objects/005-tomato-soup-can', 'ycb/objects/006-mustard-bottle', 'ycb/objects/004-sugar-box', 'ycb/objects/010-potted-meat-can'],
}


def lire(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120).read()


def liste(chemin):
    return json.loads(lire(API + urllib.parse.quote(chemin)))


def main():
    fait = 0
    for dossier, modeles in CHOIX.items():
        dst = os.path.join(RAC, 'glb', *dossier.split('/')); lic = os.path.join(dst, '_licences')
        os.makedirs(lic, exist_ok=True)
        for m in modeles:
            fab, _, mod = m.split('/')
            try:
                revs = sorted((e['path'].rsplit('/', 1)[1] for e in liste(m) if e['type'] == 'directory' and e['path'].rsplit('/', 1)[1][:1] == 'r'), key=lambda r: int(r[1:]))
                rev = None
                for r in reversed(revs):                           # la révision la plus récente qui a un modèle visuel
                    if any(e['path'].endswith('visual/model.glb') for e in liste(f'{m}/{r}/visual')): rev = r; break
                if not rev: print('  pas de modèle visuel :', m); continue
            except Exception as e:
                print('  introuvable :', m, e); continue
            nom = f'{fab}_{mod}' + (f'-{rev}' if dossier == 'postes/soudage' else '')
            cible = os.path.join(dst, nom + '.glb')
            if os.path.exists(cible): print('  déjà là  :', dossier, nom); continue
            open(cible, 'wb').write(lire(f'{BASE}{m}/{rev}/visual/model.glb'))
            try: open(os.path.join(lic, nom + '.licenses.json'), 'wb').write(lire(f'{BASE}{m}/{rev}/LICENSES/licenses.json'))
            except Exception: print('  (pas de licenses.json)', m)
            for e in liste(f'{m}/{rev}'):
                if e['path'].endswith('.webp'): open(os.path.join(lic, nom + '.webp'), 'wb').write(lire(BASE + e['path'])); break
            fait += 1
            print(f'  téléchargé : {dossier}/{nom}.glb ({rev}, {os.path.getsize(cible) / 1e3:.0f} Ko)')
    print(f'{fait} modèle(s) ajouté(s) dans glb/')


if __name__ == '__main__':
    main()
