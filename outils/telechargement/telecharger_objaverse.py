"""Télécharge SANS JETON les modèles Sketchfab présents dans Objaverse 1.0 (Hugging Face, jeu de données public).

    py -3.12 outils/telechargement/telecharger_objaverse.py              (tout ce qui est disponible)
    py -3.12 outils/telechargement/telecharger_objaverse.py armoire tour (seulement ces dossiers)
    py -3.12 outils/telechargement/telecharger_objaverse.py --liste      (dit seulement ce qui est disponible)

Objaverse 1.0 (Allen Institute for AI) redistribue en GLB près de 800 000 modèles Sketchfab publiés avant 2023 sous licence
Creative Commons. Chaque modèle garde la licence choisie par son auteur : elle est lue dans les métadonnées d'Objaverse et
écrite dans glb/sketchfab/<dossier>/CREDITS.md. Les licences « pas d'usage commercial » et « pas de modification » sont refusées.

Deux listes : celle de telecharger_sketchfab.py (les modèles absents d'Objaverse restent à prendre avec le jeton) et NOUVEAUX
ci-dessous (trouvés en fouillant les métadonnées d'Objaverse, 2026-12-07). Relançable : ce qui est déjà là est sauté.
Ensuite : py -3.12 outils/modeles/faire_catalogue.py, puis lire docs/RESSOURCES.md avant d'embarquer un modèle.
"""
import gzip, json, os, sys, tempfile, urllib.request

sys.stdout.reconfigure(encoding='utf-8')
ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
from telecharger_sketchfab import MODELES  # noqa: E402  (même rangement, mêmes noms de fichiers)

NOUVEAUX = [
    # (dossier, uid, nom de fichier, raison)
    # --- armoire, pupitre, électronique de puissance ---
    ('armoire', 'd16e291311554962b4956fab2fb470bf', 'pupitre_abb_flexpendant', "pupitre d'apprentissage ABB FlexPendant (armoire IRC5), 470 000 triangles : à alléger"),
    ('armoire', 'e25417f2da1e4308ba4fcd3eda740b33', 'armoire_electrique_pbr', 'armoire électrique légère, textures PBR'),
    ('armoire', '1cb565a2632e43208179f316c8dfb6bf', 'disjoncteur_triphase', 'disjoncteur triphasé'),
    ('armoire', 'f4cb777b4ea3490587008e24b61bcf75', 'composants_electroniques', 'condensateurs, résistances, LED : carte du variateur'),
    # --- cellules robotisées complètes (référence d'implantation, pièces à extraire : armoire, enceinte, positionneur) ---
    ('cellules', '2bd7a489a0154ca085da84a43d351647', 'cellule_soudage_abb', 'cellule de soudage ABB (robot, positionneur, armoire IRC5, enceinte), 1,1 M triangles'),
    ('cellules', 'd3b8f5439e624ff18d26ca43ba302a0a', 'cellule_soudage_echappement_abb', "cellule de soudage de lignes d'échappement ABB, 1,2 M triangles"),
    ('cellules', 'a58a0584c879432f958210642cbee2ea', 'cellule_chargement_abb', 'cellule ABB de chargement de machine (FlexLoader), 369 000 triangles'),
    ('cellules', '0e29e76da37f4eecb67167f43b9d7a34', 'cellule_assemblage_solaire_abb', "cellule d'assemblage ABB animée, 561 000 triangles"),
    ('cellules', '5378b01d393d4701ba6851d97bbd532d', 'ligne_delta_et_6axes_abb', 'ligne avec robots Delta et 6 axes ABB sur convoyeurs, 229 000 triangles'),
    ('cellules', '8b556278c398466c92352be5f644fd86', 'cellule_cobot_palettisation', 'palettisation par cobot, 207 000 triangles'),
    # --- machines et accessoires des ateliers ---
    ('tour', '3baed9ac58184563812f896612a45dc0', 'pupitre_commande_numerique', 'pupitre de commande numérique, 2 000 triangles'),
    ('tour', 'dbee83a03ccb4a2c9d78d85ddfc4cada', 'machine_cn_decoupe_laser', 'machine à commande numérique carénée (découpe laser), 237 000 triangles'),
    ('tour', '08c38d43b01f4840887ff8495062b715', 'machine_cn_fraisage', 'centre de fraisage à commande numérique caréné, 565 000 triangles'),
    ('tour', '5ba193e012a84dae822ff3c2ea7a7959', 'tour_etabli_anime', "tour d'établi animé et annoté, 23 000 triangles"),
    ('tour', '7b7ef0cdefdf4a0d9e483a026af98fd2', 'tour_etabli', "tour d'établi PBR, 7 000 triangles"),
    ('presse', '8f4bd0b60353408d8b598a1de458f4b0', 'presse_electro_hydraulique', 'presse électro-hydraulique, 87 000 triangles'),
    ('presse', '60fa8fdc21844122abe535b0d21a4a95', 'poste_presse_hydraulique', 'poste de presse hydraulique, 9 000 triangles'),
    ('convoyeurs', '8758fecf3bd346d189957a6ed00469f4', 'convoyeur_et_cartons', 'petit convoyeur à bande avec cartons, 12 000 triangles'),
    ('centrifugeuse', 'f09bcbfe529e4314a1acbf7b7d1e867f', 'portoir_tubes', 'portoir de tubes à essai'),
    ('centrifugeuse', '63f6d4df98464f07ac896e9efa9b8d85', 'tubes_essai', 'tubes à essai'),
    ('centrifugeuse', '0d69f592da05417889167c3ac4d73565', 'pipette', 'pipette de laboratoire'),
    ('centrifugeuse', '5236a6461b554ab1ba18399a1b101774', 'verrerie_labo', 'verrerie de laboratoire'),
    ('circuit', '563f3a638d0e471baef919d0dacf77c3', 'station_fer_a_souder', 'station de soudage au fer, 44 000 triangles'),
    ('circuit', '87789d4f4c5b43069a5dd47819f4b4a8', 'station_fer_a_souder_2', 'station de soudage générique, 14 000 triangles'),
    ('circuit', '79aba8c863a14b4682e34e241f2159d2', 'carte_microcontroleur', 'carte électronique réaliste (Raspberry Pi Pico), 14 000 triangles'),
    ('soudure', 'a7764c9a884443109e9d335b6d281b77', 'poste_soudage_mig', 'poste de soudage MIG, 5 000 triangles'),
    ('soudure', '7b3f88d537f44a1bb5562c39a8a36493', 'kit_soudage_atelier', 'kit de soudage et extincteur, 53 000 triangles'),
    ('soudure', '1d8abd370a674db0a4f9134e38ecfeef', 'bras_soudage', 'bras de soudage robotisé, 15 000 triangles'),
    ('pinces', '71df42c5d5964d2ea149c5513bbc061b', 'pince_mecanisme', 'mécanisme de pince de robot, 4 000 triangles'),
    ('pinces', '23130cec294f4de2a45996285a8d49b7', 'pince_robot_cao', 'pince de robot en CAO, 360 000 triangles'),
    # --- organes internes (inspecteur, écorché, labos) ---
    ('interieurs', 'd9c476028b3241129017f64967bab5a3', 'reducteur_harmonique_lsg', 'pièces de réducteur harmonique (LSG), 149 000 triangles'),
    ('interieurs', '60f023924ee0456daa758eb590b6064b', 'reducteur_conique_cao', 'réducteur à couple conique en CAO (T-FLEX) : renvoi du poignet, 608 000 triangles'),
    ('interieurs', '77d287fd4dff4a3b8ed0b84050fd82b3', 'renvoi_conique_mecanisme', 'réducteur à pignons coniques, 73 000 triangles'),
    ('interieurs', '1978fbe6bd2a4028b877711ec243c0bd', 'differentiel_conique', 'différentiel à pignons coniques (poignet à deux moteurs), 40 000 triangles'),
    ('interieurs', '6592b808326541dd8b887bcf3da44619', 'engrenage_hypoide', 'couple hypoïde, 76 000 triangles'),
    ('interieurs', '048b9dc3095e44c0883b6b7944ad4916', 'moteur_asynchrone', 'moteur asynchrone industriel (convoyeurs), 44 000 triangles'),
    ('interieurs', '2a46881bb0384c6397b307b4158b7a37', 'rotor_moteur_asynchrone', 'rotor de moteur asynchrone, 138 000 triangles'),
    ('interieurs', '2beead8606394c089efee44652832715', 'vis_a_billes_6mm', 'vis à billes de 6 mm, 169 000 triangles'),
    ('interieurs', '4ecd4d5cfffa4cba9d842cb7d7b5d3cf', 'roulement_608zz', 'roulement à billes 608ZZ, 29 000 triangles'),
    ('interieurs', '7c9a82e633e5460298032b6d195b236c', 'reducteur_anime', 'réducteur à engrenages animé, 50 000 triangles'),
    ('interieurs', '273823b0b7014a31a1ef2e1148ca8205', 'reducteur_planetaire_anime', 'réducteur planétaire animé, 33 000 triangles'),
    ('interieurs', 'e7fedd86a90b4c46a53fe88882e66aa3', 'reducteur_roue_et_vis', 'réducteur à roue et vis sans fin en CAO, 240 000 triangles'),
    ('interieurs', '618281bafead4ce29c81d63e5af8e3fd', 'moteur_sans_balais_detail', 'moteur sans balais détaillé, 121 000 triangles'),
    ('interieurs', 'ccffcd6e5ddd4ddeac219fa9bd1f4299', 'cardan_articule', 'cardan articulé (4e axe du Delta), 212 000 triangles'),
    ('interieurs', '8167288e5999417a88445ec50d6d2a9e', 'scara_usine_cao', 'SCARA usiné en CAO complète, 802 000 triangles : référence de construction'),
    ('mecanique', '6f4910bbd51e4d5ba71512cd72e7440c', 'presse_etoupe_pg9', 'presse-étoupe PG9 (entrées de câbles)'),
    # --- atelier ---
    ('atelier', '0419ee072fa4427aaadc2afbcae2894d', 'transpalette', 'transpalette, 4 000 triangles'),
    ('atelier', '060f3f8bc7de4e6ca2f348d414702e9d', 'chariot_elevateur_leger', 'chariot élévateur réaliste, 9 000 triangles'),
    ('atelier', '8986ba512f704ac5b253286a0d1ad8bb', 'cartons_lot_2', 'lot de cartons, 1 000 triangles'),
    ('atelier', '72a4804f8a4d4de18e59abb60b81c54f', 'cartons_usages', 'cartons usagés, 3 000 triangles'),
    ('atelier', 'e03b1d2dfdc0416bb8324d15573ea60c', 'cones_de_signalisation', 'cônes de signalisation, 18 000 triangles'),
    ('atelier', '7f9d5022f23e409fa18d641acba9fa4e', 'etagere_atelier', "étagère d'atelier, 25 000 triangles"),
]

HF = 'https://huggingface.co/datasets/allenai/objaverse/resolve/main/'
UA = {'User-Agent': 'telecharger-glb/1.0'}
RACINE = os.path.normpath(os.path.join(ICI, '..', '..', 'glb', 'sketchfab'))
CACHE = os.path.join(tempfile.gettempdir(), 'objaverse_cache')
LICENCES = {'by': 'CC BY 4.0', 'cc0': 'CC0 1.0', 'by-sa': 'CC BY-SA 4.0'}  # by-nc, by-nc-sa, by-nd… : refusées
MAX_MO = 200


def lire(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=600).read()


def cache(rel):
    """Fichier d'index d'Objaverse, gardé dans le dossier temporaire du système."""
    chemin = os.path.join(CACHE, *rel.split('/'))
    if not os.path.exists(chemin):
        os.makedirs(os.path.dirname(chemin), exist_ok=True)
        data = lire(HF + rel)
        with open(chemin + '.part', 'wb') as f:
            f.write(data)
        os.replace(chemin + '.part', chemin)
    return json.load(gzip.open(chemin, 'rt', encoding='utf-8'))


def taille(url):
    r = urllib.request.urlopen(urllib.request.Request(url, headers=UA, method='HEAD'), timeout=120)
    return int(r.headers.get('Content-Length') or 0)


def credits_fusion(dossier, lignes):
    """Complète CREDITS.md sans effacer les lignes écrites par telecharger_sketchfab.py (une ligne par fichier)."""
    chemin = os.path.join(RACINE, dossier, 'CREDITS.md')
    tout = {}
    if os.path.exists(chemin):
        for l in open(chemin, encoding='utf-8').read().splitlines():
            if l.startswith('- **'):
                tout[l.split('**')[1]] = l
    tout.update(lignes)
    with open(chemin, 'w', encoding='utf-8', newline='\n') as f:
        f.write('# Crédits (CC-BY : citer l’auteur)\n\n' + '\n'.join(tout[k] for k in sorted(tout)) + '\n')


def main():
    args = sys.argv[1:]
    seulement_lister = '--liste' in args
    filtre = {a for a in args if not a.startswith('--')}
    chemins = cache('object-paths.json.gz')
    vus, credits = set(), {}
    fait = absent = refuse = 0
    for dossier, uid, nom, raison in MODELES + NOUVEAUX:
        if (filtre and dossier not in filtre) or (dossier, nom) in vus:
            continue
        vus.add((dossier, nom))
        if uid not in chemins:
            absent += 1
            print(f'  absent d’Objaverse (jeton Sketchfab nécessaire) : {dossier}/{nom}')
            continue
        rel = chemins[uid]                                            # glbs/000-018/<uid>.glb
        meta = cache('metadata/' + rel.split('/')[1] + '.json.gz').get(uid) or {}
        lic = LICENCES.get(meta.get('license'))
        if not lic:
            refuse += 1
            print(f'  REFUSÉ (licence {meta.get("license")!r}) : {dossier}/{nom}')
            continue
        auteur = (meta.get('user') or {}).get('displayName') or (meta.get('user') or {}).get('username') or '?'
        credits.setdefault(dossier, {})[nom + '.glb'] = (
            f"- **{nom}.glb** : « {meta.get('name', '?')} » par {auteur} (https://sketchfab.com/3d-models/{uid}), "
            f"licence {lic}, copie Objaverse 1.0. {raison}")
        cible = os.path.join(RACINE, dossier, nom + '.glb')
        if os.path.exists(cible):
            print(f'  déjà là    : {dossier}/{nom}.glb')
            continue
        if seulement_lister:
            print(f'  disponible : {dossier}/{nom}  ({lic})')
            continue
        try:
            mo = taille(HF + rel) / 1e6
            if mo > MAX_MO:
                print(f'  TROP GROS ({mo:.0f} Mo > {MAX_MO}) : {dossier}/{nom}')
                continue
            data = lire(HF + rel)
        except Exception as e:
            print(f'  ÉCHEC {dossier}/{nom} : {e}')
            continue
        os.makedirs(os.path.dirname(cible), exist_ok=True)
        with open(cible + '.part', 'wb') as f:
            f.write(data)
        os.replace(cible + '.part', cible)
        fait += 1
        print(f'  téléchargé : {dossier}/{nom}.glb ({len(data) / 1e6:.1f} Mo, {lic}, {auteur})')
    if not seulement_lister:
        for dossier, lignes in credits.items():
            if os.path.isdir(os.path.join(RACINE, dossier)):
                credits_fusion(dossier, lignes)
    print(f'{fait} modèle(s) ajouté(s) dans glb/sketchfab/ ; {absent} absent(s) d’Objaverse ; {refuse} refusé(s) pour leur licence')


if __name__ == '__main__':
    main()
