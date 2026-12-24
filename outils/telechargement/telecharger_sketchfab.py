"""Télécharge en GLB les modèles Sketchfab de la liste ci-dessous (tous téléchargeables, licence CC-BY).

Sketchfab exige un compte pour télécharger : il faut un jeton d'API.
  1. https://sketchfab.com/settings/password  ->  « API Token » (à copier)
  2. Dans PowerShell, depuis la racine du dépôt :
        $env:SKETCHFAB_TOKEN = "<jeton>"
        python outils\\telechargement\\telecharger_sketchfab.py            (tout)
        python outils\\telechargement\\telecharger_sketchfab.py delta tour  (seulement ces dossiers)
Le jeton n'est jamais écrit sur le disque. Les fichiers vont dans glb\\sketchfab\\<dossier>\\,
avec un CREDITS.md (auteur + licence) : CC-BY oblige à créditer l'auteur dans toute publication.
"""
import json, os, sys, time, zipfile, io, urllib.request

MODELES = [
    # (dossier, uid, nom de fichier, raison)
    # --- premiers modèles retenus ---
    ('delta',        '81c35682add540b5ba33ce8c69a7ec74', 'abb_irb390_delta',        'Delta ABB IRB 390 (aussi sur Fab). 504 000 triangles : lourd'),
    ('6axes',        '0fd88ae6662745c9a73e28afc9991be4', 'robotic_manipulator',     'bras 6 axes'),
    ('6axes',        '34dad92d89e642048500fac85f4d1ff0', 'basic_robot_arm',         'bras 6 axes'),
    ('6axes',        'c50671f2a8e74de2a2e687103fdc93ab', 'black_honey_robotic_arm', 'bras 6 axes (skfb.ly/opntO)'),
    # --- recherche : robots ---
    ('6axes',        '312c66b067084dedb2d6542021156466', 'kuka_manipulateur',       'KUKA, 19 000 triangles'),
    ('6axes',        '3676a8e9f9d14b8a859e6fed99ae8701', 'abb_robot_industriel',    'ABB, 25 000 triangles'),
    ('6axes',        'a18eacc67af044deb9788dc48d7c3dda', 'fanuc_robot_industriel',  'FANUC, 21 000 triangles'),
    ('6axes',        '060713937f90480bb4272e6fe49214e0', 'abb_irb120_plateforme',   'ABB IRB 120 sur socle'),
    ('palettisation','b529e932654b4d21b5d1ee3bb16665ef', 'pilz_robot_palettiseur', 'cellule de palettisation Pilz'),
    ('ventouses',    '02830992dbcd4fdb84565ce1ba0950f6', 'robot_ventouse',          'robot avec préhenseur à vide'),
    # --- recherche : postes ---
    ('palettisation','f2f21a299e114d43a08cfd596383efbe', 'palette_bois',            'palette, 304 triangles'),
    ('palettisation','5d3d508061e544739e37c685af235684', 'cartons_lot',             'lot de cartons basse définition'),
    ('convoyeurs',   'a3c3b8a28e004ad7bc97ac84f4a12fee', 'convoyeur_industriel',    'convoyeur à bande'),
    ('convoyeurs',   '0819b51c59c3407cb98f0e2c75029e30', 'convoyeur_caoutchouc',    'convoyeur simple'),
    ('tour',         '3f9aa72ab6ba4160a849918f37739cae', 'tour_cnc',                'tour CNC, 73 000 triangles'),
    ('tour',         'cb1330fa083c48dca6231df2b114a952', 'tour_cnc_t250',           'tour CNC T250, 278 000 triangles'),
    ('presse',       '0998c9054c3b4c7b9b1f6cf2f2b40d45', 'presse_hydraulique',      'presse hydraulique'),
    ('centrifugeuse','735f00f8b1fd42938e090f70883d9c42', 'centrifugeuse',           'centrifugeuse, 2 000 triangles'),
    ('centrifugeuse','14786b5039a245a0aa4f9bddb294b90e', 'centrifugeuse_diybio',    'centrifugeuse de labo'),
    ('centrifugeuse','2861659bc35b41f4afd1dbe870acb6b4', 'tube_50ml',               'tube de centrifugeuse 50 ml'),
    ('soudure',      '38f95ef5f3f94099a4a8f768e3799bbb', 'table_soudage',           'table de soudage et d’assemblage'),
    ('peinture',     'bbeebeb544e44045aa721f652ba2033a', 'pistolet_peinture',       'pistolet à peinture'),
    ('colle',        '33ecc1254cf7474fa30835af2308487a', 'pistolet_colle',          'pistolet à colle'),
    ('circuit',      '4494a1af59874b5391d6919bdbd829d9', 'carte_relais_pcb',        'carte électronique (pâte à braser, CMS)'),
    ('chocolats',    '6e9c67e3adc345a4b12d0e4f825851a2', 'tablette_chocolat',       'chocolat'),
    ('etabli',       '9634d6a81a494925a909512c8048f446', 'etabli',                  'établi'),
    # --- organes internes (pour l'écorché) ---
    ('interieurs',   '5a8a3a72c35f48e88ec2cc5238d8109b', 'reducteur_cycloidal_mecanisme', 'réducteur cycloïdal, 18 000 triangles'),
    ('interieurs',   '8edcaf65224d443fb3b736507f519961', 'reducteur_planetaire_12_1',   'réducteur planétaire 12:1, 16 000 triangles'),
    ('interieurs',   'f61c9e8d98a14ae29c8e52c957779f01', 'servomoteur_kinetix_mpl',     'servomoteur industriel Allen-Bradley MPL (extérieur)'),
    ('interieurs',   'cb95d1e8425947e8a03be665de6e6e2c', 'moteur_brushless',            'moteur sans balais, 4 000 triangles'),
    ('interieurs',   '198135a3f8734f2eb1c908ad14754450', 'vis_a_billes_recirculation',  'vis à billes à recirculation'),
    ('interieurs',   '8992ff38d475498c82a9742605fde287', 'cardan_anime',                'cardan animé (4e axe du Delta)'),
    ('interieurs',   '4fb0b66a1956498b9eb1a81699cc06bc', 'cardan',                      'cardan, 18 000 triangles'),
    # --- ajouts du 2026-12-07 (recherche « tous les composants », voir docs/RESSOURCES.md) ---
    ('interieurs',   '2bee7992d266456aaef1f1394b0ebb98', 'reducteur_planetaire_cao',    'réducteur planétaire en CAO (T-FLEX), 383 000 triangles : lourd'),
    ('interieurs',   '711a5edbe2774cb08ee7e6515c1308ac', 'moteurs_electriques_lot',     'lot de moteurs électriques, 196 000 triangles'),
    ('interieurs',   'de762670ae4c4cfeb1d06ca0ab215b32', 'motoreducteur',               'motoréducteur (convoyeurs), 13 000 triangles'),
    ('armoire',      '394e96223cbf40e08c0f0c2afda95199', 'armoire_electrique_14mo',     'armoire électrique détaillée, 210 000 triangles'),
    ('armoire',      '8f9f65fe776e463cb81c5ad9378f4a04', 'armoire_et_appareillage',     'armoire + appareillage (disjoncteurs, borniers), 159 000 triangles'),
    ('armoire',      'd46594f84bdd4656a21908fc5028f17b', 'armoire_bleue_scan',          'armoire électrique réelle scannée, 328 000 triangles'),
    ('armoire',      '83a800f6ca824d37859f575e4b505e31', 'automate_s7_1200',            'automate Siemens S7-1200 (pilote la cellule)'),
    ('armoire',      '2349c7054ee24cdfad541444e1716928', 'carte_variateur_servo',       'carte de variateur (servo drive)'),
    ('armoire',      '012e4809a41445ca9de17286f677fabb', 'arret_urgence',               "bouton d'arrêt d'urgence"),
    ('pneumatique',  '7160042fc89b45339cbe92ad200d7069', 'distributeur_5_2',            'distributeur 5/2 à commande électrique (pince, vérin)'),
    ('pneumatique',  '39718e30a915468d9cf578bd5dcad532', 'verin_pneumatique',           'vérin pneumatique'),
    ('pneumatique',  'e0401b9109d9480dabedcefba5d7c1f2', 'compresseur',                 "compresseur d'air de l'atelier"),
    ('mecanique',    '3eb51d3ba8874acea9402f5b99681fbf', 'chaine_porte_cables',         'chaîne porte-câbles (7e axe, portique)'),
    ('mecanique',    '7723cf67ad51458e8cd1b3b80522a438', 'rail_lineaire_mgn12',         'rail de guidage linéaire + patin'),
    ('atelier',      '9fbc30ba31a546fe9370e6de2dcc0707', 'etabli_ancien',               'établi (1 100 « j’aime »), 25 000 triangles'),
    ('atelier',      '0a49e3b3b9624a2bb21eeeb473397873', 'etabli_2',                    'établi, 56 000 triangles'),
    ('atelier',      '4433c02e5d224bf998617ec8f282aa11', 'etagere_entrepot',            "étagère d'entrepôt usée"),
    ('atelier',      '68e7aab6eb7a441fbfe2d7505cc44aca', 'rayonnage_palettes',          'rayonnage à palettes, 186 000 triangles'),
    ('atelier',      'e79f0768aec6431d8e6f3874e5acc5f2', 'chariot_elevateur',           'chariot élévateur, 173 000 triangles'),
    ('atelier',      'ff0abe17dc64498191bb41c905d00ab0', 'baladeuse_industrielle',      'lampe de travail industrielle'),
    ('atelier',      '0a84b3898bcc4ec4be6aa0f5b638fcbe', 'suspensions_industrielles',   'suspensions de plafond industrielles'),
    ('atelier',      '5d29d2370ec846a2a461de351bba8872', 'reglette_fluo',               'réglette fluorescente, textures 4K'),
    ('atelier',      '0cbc62e33040405a989dc5079a1047a5', 'plafond_industriel_modulaire', 'plafond industriel modulaire, 226 000 triangles'),
    ('atelier',      'f5236fcf79ac40869f6f4bccb9155ef5', 'fraiseuse',                   'fraiseuse, 123 000 triangles'),
    ('atelier',      'cb1330fa083c48dca6231df2b114a952', 'tour_cnc_t250',               'tour CNC T250 (poste « chargement d’un tour »), 278 000 triangles'),
    ('atelier',      '0819b51c59c3407cb98f0e2c75029e30', 'convoyeur_caoutchouc',        'convoyeur à bande caoutchouc'),
    ('atelier',      'c6a0b51f52934a739fae43d734d099ec', 'accessoires_usine_hd',        'lot d’accessoires d’usine'),
]

API = 'https://api.sketchfab.com/v3/models/'
RACINE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'glb', 'sketchfab')

def req(url, token=None):
    h = {'User-Agent': 'telecharger-glb/1.0'}
    if token:
        h['Authorization'] = 'Token ' + token
    return urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=120)

def main():
    token = os.environ.get('SKETCHFAB_TOKEN', '').strip()
    if not token:
        sys.exit('Variable SKETCHFAB_TOKEN absente : voir l’en-tête de ce fichier.')
    filtre = set(sys.argv[1:])
    credits = {}
    for dossier, uid, nom, raison in MODELES:
        if filtre and dossier not in filtre:
            continue
        dest = os.path.join(RACINE, dossier); os.makedirs(dest, exist_ok=True)
        cible = os.path.join(dest, nom + '.glb')
        info = json.load(req(API + uid))
        lic = (info.get('license') or {}).get('label', '?')
        credits.setdefault(dossier, []).append(
            f"- **{nom}.glb** : « {info['name']} » par {info['user']['displayName']} "
            f"(https://sketchfab.com/3d-models/{uid}), licence {lic}. {raison}")
        if os.path.exists(cible):
            print('déjà là :', cible); continue
        try:
            dl = json.load(req(API + uid + '/download', token))
        except urllib.error.HTTPError as e:
            print(f'ÉCHEC {nom} : HTTP {e.code} (jeton invalide, ou téléchargement retiré)'); continue
        if 'glb' in dl:
            data = req(dl['glb']['url']).read()
            open(cible, 'wb').write(data)
            print(f'OK {nom}.glb ({len(data)/1e6:.1f} Mo)')
        elif 'gltf' in dl:  # pas de GLB fourni : on garde le glTF zippé, à convertir
            z = zipfile.ZipFile(io.BytesIO(req(dl['gltf']['url']).read()))
            z.extractall(os.path.join(dest, nom + '_gltf'))
            print(f'OK {nom} (glTF dézippé dans {nom}_gltf, pas de GLB fourni)')
        else:
            print(f'ÉCHEC {nom} : aucun format glTF proposé')
        time.sleep(1)
    for dossier, lignes in credits.items():   # fusion : on garde les lignes écrites par telecharger_objaverse.py
        chemin = os.path.join(RACINE, dossier, 'CREDITS.md')
        tout = {}
        if os.path.exists(chemin):
            tout = {l.split('**')[1]: l for l in open(chemin, encoding='utf-8').read().splitlines() if l.startswith('- **')}
        tout.update({l.split('**')[1]: l for l in lignes})
        with open(chemin, 'w', encoding='utf-8', newline='\n') as f:
            f.write('# Crédits (CC-BY : citer l’auteur)\n\n' + '\n'.join(tout[k] for k in sorted(tout)) + '\n')

if __name__ == '__main__':
    main()
