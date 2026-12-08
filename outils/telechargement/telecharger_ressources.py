"""Télécharge les ressources 3D libres SANS COMPTE pour rendre l'atelier ultra réaliste
et compléter l'intérieur des robots (2026-12-07). Relançable : ce qui est déjà là est sauté.

    python outils\\telecharger_ressources.py            (tout)
    python outils\\telecharger_ressources.py ph_modeles hdri   (seulement ces lots)

Lots : ph_modeles, hdri, ph_textures, ambientcg, ambientcg_choix, fuel, freecad, github, kicad
Sortie : ressources\\<lot>\\...  +  ressources\\manifeste.json (source, licence, taille)
Voir docs/RESSOURCES.md pour le pourquoi de chaque modèle.
"""
import json, os, sys, io, time, zipfile, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor

UA = {'User-Agent': 'atelier-cinematique-3d/1.0'}
RAC = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'ressources'))
MANIF = os.path.join(RAC, 'manifeste.json')
manif = {}

def get(url, tries=3):
    for i in range(tries):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=300).read()
        except Exception as e:
            if i == tries - 1:
                raise
            time.sleep(2 + 3 * i)

def getjson(url):
    return json.loads(get(url))

def ecrire(chemin, data):
    os.makedirs(os.path.dirname(chemin), exist_ok=True)
    tmp = chemin + '.part'
    with open(tmp, 'wb') as f:
        f.write(data)
    os.replace(tmp, chemin)

def fichier(url, chemin):
    if os.path.exists(chemin) and os.path.getsize(chemin) > 0:
        return os.path.getsize(chemin)
    d = get(url)
    ecrire(chemin, d)
    return len(d)

def dezip(data, dest):
    z = zipfile.ZipFile(io.BytesIO(data))
    base = os.path.abspath(dest)
    for n in z.namelist():
        if n.endswith('/'):
            continue
        cible = os.path.abspath(os.path.join(dest, n))
        if not cible.startswith(base + os.sep):
            continue  # chemin hors du dossier : ignoré
        os.makedirs(os.path.dirname(cible), exist_ok=True)
        with open(cible, 'wb') as f:
            f.write(z.read(n))

def note(cle, **kw):
    manif[cle] = kw

def taille_dossier(d):
    return sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(d) for f in fs)

# ---------------------------------------------------------------- Poly Haven (CC0)
PH_MODELES = {
    'rangement': ['steel_frame_shelves_01', 'steel_frame_shelves_02', 'steel_frame_shelves_03', 'worn_metal_rack',
                  'Shelf_01', 'metal_tool_chest', 'metal_toolbox', 'tool_cart', 'industrial_storage_cart',
                  'metal_office_desk', 'hand_truck', 'ladder_sectioned_01', 'industrial_pastic_container',
                  'plastic_crate_03', 'cardboard_box_01', 'Barrel_01', 'Barrel_02', 'barrel_03', 'metal_trash_can',
                  # 2026-12-07 (2e recherche) : caisses plus légères que plastic_crate_03, poste opérateur
                  'plastic_crate_01', 'plastic_crate_02', 'plastic_container', 'metal_jerrycan', 'cement_bag',
                  'metal_stool_01', 'metal_stool_02'],
    'equipement': ['overhead_crane', 'drill_press_01', 'bench_vice_01', 'portable_welding_cart', 'propane_tank',
                   'small_lpg_tank', 'old_military_compressor', 'portable_generator', 'power_box_01',
                   'utility_box_01', 'utility_box_02',
                   'old_drill_press', 'industrial_microscope', 'chemistry_set'],   # perceuse 22 000 triangles (drill_press_01 : 58 000)
    'batiment': ['modular_electric_cables', 'modular_industrial_pipes_01', 'modular_pipes',
                 'modular_airduct_circular_01', 'modular_airduct_rectangular_01', 'modular_chainlink_fence',
                 'rollershutter_door', 'mounted_fluorescent_lights', 'industrial_pipe_lamp', 'caged_hanging_light',
                 'industrial_caged_sconce', 'flood_lights', 'security_light', 'security_camera_01',
                 'security_camera_02', 'fire_alarm', 'korean_fire_extinguisher_01', 'WetFloorSign_01',
                 'hanging_industrial_lamp', 'industrial_wall_lamp'],
    'outillage': ['adjustable_wrench', 'combination_wrench', 'ratchet_wrench', 'pipe_wrench', 'pliers',
                  'tongue_groove_pliers', 'screwdriver', 'screwdrivers_02', 'Drill_01', 'measuring_tape_01',
                  'lubricant_spray', 'oil_tin', 'spray_paint_bottles', 'clipboard', 'desk_lamp_arm_01',
                  'circuit_board', 'retro_multimeter', 'cross_pein_hammer', 'bolt_cutters_01'],
}
PH_HDRI_2K = ['industrial_workshop_foundry', 'machine_shop_01', 'machine_shop_02', 'machine_shop_03',
              'empty_warehouse_01', 'aircraft_workshop_01', 'university_workshop', 'small_workshop', 'workshop',
              'empty_workshop', 'auto_service', 'aerodynamics_workshop', 'hangar_interior', 'distribution_board',
              'industrial_pipe_and_valve_01', 'boiler_room']
PH_HDRI_4K = ['industrial_workshop_foundry', 'machine_shop_02', 'empty_warehouse_01', 'aircraft_workshop_01']
PH_TEXTURES = ['concrete_floor_painted', 'garage_floor', 'hangar_concrete_floor', 'smooth_concrete_floor',
               'concrete_floor_worn_001', 'worn_concrete_floor', 'anti_slip_concrete', 'anti_skid_tiles',
               'dashed_anti_skid_tiles', 'rubber_tiles', 'metal_plate', 'metal_plate_02', 'blue_metal_plate',
               'box_profile_metal_sheet', 'corrugated_iron_02', 'painted_metal_shutter', 'factory_wall',
               'concrete_block_wall', 'painted_concrete', 'rusty_metal', 'brushed_concrete']

def ph_paquet_gltf(aid, res, dest):
    f = getjson('https://api.polyhaven.com/files/' + aid)
    g = f['gltf'].get(res) or f['gltf'].get('1k')
    g = g['gltf']
    nom = os.path.basename(urllib.parse.urlparse(g['url']).path)
    n = fichier(g['url'], os.path.join(dest, nom))
    for rel, inc in g.get('include', {}).items():
        n += fichier(inc['url'], os.path.join(dest, *rel.split('/')))
    return n

def lot_ph_modeles():
    taches = [(cat, a) for cat, l in PH_MODELES.items() for a in l]
    def un(t):
        cat, a = t
        dest = os.path.join(RAC, 'atelier_polyhaven', cat, a)
        n = ph_paquet_gltf(a, '2k', dest)
        note(f'atelier_polyhaven/{cat}/{a}', source=f'https://polyhaven.com/a/{a}', licence='CC0', octets=n)
        return a
    executer(taches, un)

def lot_hdri():
    taches = [(a, '2k') for a in PH_HDRI_2K] + [(a, '4k') for a in PH_HDRI_4K]
    def un(t):
        a, res = t
        f = getjson('https://api.polyhaven.com/files/' + a)
        u = f['hdri'][res]['hdr']['url']
        n = fichier(u, os.path.join(RAC, 'hdri', f'{a}_{res}.hdr'))
        note(f'hdri/{a}_{res}.hdr', source=f'https://polyhaven.com/a/{a}', licence='CC0', octets=n)
        return a + res
    executer(taches, un)

def lot_ph_textures():
    def un(a):
        n = ph_paquet_gltf(a, '2k', os.path.join(RAC, 'textures_polyhaven', a))
        note(f'textures_polyhaven/{a}', source=f'https://polyhaven.com/a/{a}', licence='CC0', octets=n)
        return a
    executer(PH_TEXTURES, un)

# ---------------------------------------------------------------- ambientCG (CC0)
ACG_CATEGORIES = {'Metal': 14, 'Painted Metal': 8, 'Diamond Plate': 4, 'Metal Plates': 5, 'Corrugated Steel': 3,
                  'Metal Walkway': 4, 'Plastic': 8, 'Concrete': 6, 'Surface Imperfections': 8, 'Fingerprints': 4,
                  'Rust': 3, 'Rubber': 3, 'Carbon Fiber': 3, 'Leather': 0}

def lot_ambientcg():
    d = getjson('https://ambientcg.com/api/v2/full_json?type=Material&limit=2000&sort=Popular')
    pris, compte = [], {}
    for a in d.get('foundAssets', []):
        c = a.get('displayCategory', '')
        if c in ACG_CATEGORIES and compte.get(c, 0) < ACG_CATEGORIES[c]:
            compte[c] = compte.get(c, 0) + 1
            pris.append((c, a['assetId']))
    def un(t):
        c, aid = t
        dest = os.path.join(RAC, 'textures_ambientcg', c.replace(' ', '_'), aid)
        if not os.path.isdir(dest):
            dezip(get(f'https://ambientcg.com/get?file={aid}_2K-JPG.zip'), dest)
        note(f'textures_ambientcg/{c}/{aid}', source=f'https://ambientcg.com/view?id={aid}', licence='CC0',
             octets=taille_dossier(dest))
        return aid
    executer(pris, un)

# Choisis à la main (2026-12-07, réalisme des ateliers) : carton ondulé des colis, bois brut des palettes, papier des étiquettes
ACG_CHOIX = {'Cardboard': ['Cardboard001', 'Cardboard002', 'Cardboard003', 'Cardboard004'], 'Wood': ['Wood011', 'Wood012', 'Planks021', 'Wood087'],
             'Paper': ['Paper005']}

def lot_ambientcg_choix():
    def un(t):
        c, aid = t
        dest = os.path.join(RAC, 'textures_ambientcg', c, aid)
        if not os.path.isdir(dest):
            dezip(get(f'https://ambientcg.com/get?file={aid}_2K-JPG.zip'), dest)
        note(f'textures_ambientcg/{c}/{aid}', source=f'https://ambientcg.com/view?id={aid}', licence='CC0', octets=taille_dossier(dest))
        return aid
    executer([(c, a) for c, l in ACG_CHOIX.items() for a in l], un)

# ---------------------------------------------------------------- Gazebo Fuel (licence par modèle)
FUEL = [('OpenRobotics', 'Forklift'), ('OpenRobotics', 'Euro pallet'), ('OpenRobotics', 'Pallet_Jack'),
        ('OpenRobotics', 'Pallet_Rack'), ('OpenRobotics', 'Pallet_Rack_Section'), ('OpenRobotics', 'Pallet_Standard'),
        ('OpenRobotics', 'Extinguisher cabinet'), ('OpenRobotics', 'MetalCabinet'), ('OpenRobotics', 'MetalCabinetYellow'),
        ('OpenRobotics', 'StorageRack'), ('OpenRobotics', 'StorageRackCovered'), ('OpenRobotics', 'Utility Cart'),
        ('OpenRobotics', 'Cardboard box'), ('OpenRobotics', 'Control Console'), ('OpenRobotics', 'ExitSign'),
        ('OpenRobotics', 'Tube Light'), ('OpenRobotics', 'Hand_Cart'), ('Open-RMF', 'conveyor_block'),
        ('hmoyen', 'Electrical Panel Bare Model'), ('jfrascon', 'Euro_pallet_w_stacked_boxes')]

def lot_fuel():
    def un(t):
        own, nom = t
        base = f'https://fuel.gazebosim.org/1.0/{own}/models/{urllib.parse.quote(nom)}'
        info = getjson(base)
        dest = os.path.join(RAC, 'atelier_gazebo', nom.replace(' ', '_'))
        if not os.path.isdir(dest):
            dezip(get(base + '.zip'), dest)
        note(f'atelier_gazebo/{nom}', source=f'https://app.gazebosim.org/{own}/fuel/models/{urllib.parse.quote(nom)}',
             licence=info.get('license_name', '?'), auteur=own, octets=taille_dossier(dest))
        return nom
    executer(FUEL, un)

# ---------------------------------------------------------------- FreeCAD-library (CC-BY 3.0), STEP seulement
FC_PREFIXES = ['Electrical Parts/Breakers/', 'Electrical Parts/Electrical Switches/', 'Electrical Parts/Push buttons/',
               'Electrical Parts/Power Supplies/', 'Electrical Parts/fans/', 'Electrical Parts/Motors/Stepper/',
               'Electrical Parts/Motors/DC motor/', 'Electrical Parts/Motors/Vacuum Pump/', 'Electro-pneumatic/',
               'Mechanical Parts/Bearings/', 'Mechanical Parts/Coupling/', 'Mechanical Parts/Mountings/DIN rail',
               'Mechanical Parts/Mountings/2020_V-slot', 'Mechanical Parts/Mountings/T8_', 'Mechanical Parts/Mountings/SC8UU',
               'Mechanical Parts/Mountings/LM8UU', 'Mechanical Parts/Profiles EN/Item_Compatible_Profiles',
               'Mechanical Parts/Profiles EN/Misumi_profiles', 'Mechanical Parts/Pulleys/', 'Mechanical Parts/cable-chain-links/',
               'Mechanical Parts/Racor/', 'Logistics/', 'Electronics Parts/Inductors/Inductive_sensor',
               'Electronics Parts/Switch/Limit switch', 'Electronics Parts/Rotatory encoders/',
               'Electronics Parts/Optical/Reflective sensor', 'Industrial Design/Storage/', 'Industrial Design/Hand tools/',
               'HVAC/Ducts/']

def lot_freecad():
    repo = 'FreeCAD/FreeCAD-library'
    lic = (getjson(f'https://api.github.com/repos/{repo}').get('license') or {}).get('spdx_id')
    t = getjson(f'https://api.github.com/repos/{repo}/git/trees/master?recursive=1')['tree']
    pris = [e['path'] for e in t if e['type'] == 'blob' and e['path'].lower().endswith(('.step', '.stp'))
            and any(e['path'].startswith(p) for p in FC_PREFIXES)]
    def un(p):
        n = fichier(f'https://raw.githubusercontent.com/{repo}/master/{urllib.parse.quote(p)}',
                    os.path.join(RAC, 'cao_freecad', *p.split('/')))
        note('cao_freecad/' + p, source=f'https://github.com/{repo}', licence=lic or 'CC-BY-3.0 (README du dépôt)', octets=n)
        return p
    executer(pris, un)

# ---------------------------------------------------------------- GitHub : intérieurs, capteurs
GITHUB = [
    # (dépôt, branche, préfixe ou fichier, dossier, raison)
    ('open-dynamic-robot-initiative/open_robot_actuator_hardware', 'master', 'mechanics/actuator_module_v1/', 'interieurs_odri',
     'module d’actionneur : moteur sans balais, double étage de courroies, codeur optique'),
    ('open-dynamic-robot-initiative/open_robot_actuator_hardware', 'master', 'mechanics/biped_6dof_v1/cad_files/STEP/', 'interieurs_odri',
     'jambe 6 axes complète (assemblage de 12 actionneurs)'),
    ('IntelRealSense/realsense-ros', 'ros2-master', 'realsense2_description/meshes/d435.dae', 'capteurs/realsense',
     'caméra 3D de vision (poste de tri, contrôle qualité)'),
    ('ros-industrial-attic/robotiq', 'kinetic-devel', 'robotiq_ft_sensor/meshes/visual/', 'capteurs/robotiq_ft',
     'capteur d’effort 6 axes FT 300 / FTS 150 (entre bride et outil)'),
    # --- 2e recherche (2026-12-07). 6e champ facultatif : licence lue dans le dépôt quand GitHub ne la reconnaît pas ---
    ('XRobots/CycloidalDrive', 'main', 'V4/', 'interieurs_xrobots',
     'réducteur cycloïdal complet en STEP (disques, broches, excentrique, roulements), version 4'),
    ('XRobots/CycloidalDrive', 'main', 'StrainWave/', 'interieurs_xrobots',
     'réducteur à onde de déformation en STEP (flexspline, couronne, générateur d’onde)'),
    ('robrotics/hdp30', 'main', 'cad/step/', 'interieurs_hdp30',
     'réducteur harmonique « crêpe » 30:1 : flexspline, deux couronnes, générateur d’onde, cage (pièces séparées)',
     'CC-BY-SA-4.0'),
    ('usnistgov/ARIAC', 'ariac2024', 'ariac_gazebo/models/cage_factory/', 'cellule_ariac',
     'enceinte grillagée de cellule (concours ARIAC du NIST)', 'domaine public (NIST, 17 U.S.C. 105 ; LICENSE.md de la branche)'),
    ('usnistgov/ARIAC', 'ariac2024', 'ariac_gazebo/models/conveyor_belt/', 'cellule_ariac',
     'convoyeur à bande de cellule', 'domaine public (NIST, 17 U.S.C. 105 ; LICENSE.md de la branche)'),
    ('usnistgov/ARIAC', 'ariac2024', 'ariac_gazebo/models/parts_bin/', 'cellule_ariac',
     'bac à pièces', 'domaine public (NIST, 17 U.S.C. 105 ; LICENSE.md de la branche)'),
    ('usnistgov/ARIAC', 'ariac2024', 'ariac_gazebo/models/kit_tray_table/', 'cellule_ariac',
     'table de plateaux de kitting', 'domaine public (NIST, 17 U.S.C. 105 ; LICENSE.md de la branche)'),
    ('usnistgov/ARIAC', 'ariac2024', 'ariac_sensors/models/break_beam/', 'cellule_ariac',
     'barrage photoélectrique (détection de pièce sur convoyeur)', 'domaine public (NIST, 17 U.S.C. 105 ; LICENSE.md de la branche)'),
]

def lot_github():
    taches, arbres = [], {}
    for repo, br, pre, dossier, raison, *lic_lue in GITHUB:
        if (repo, br) not in arbres:
            info = getjson(f'https://api.github.com/repos/{repo}')
            arbres[repo, br] = ((info.get('license') or {}).get('spdx_id'),
                                getjson(f'https://api.github.com/repos/{repo}/git/trees/{br}?recursive=1')['tree'])
        lic, t = arbres[repo, br]
        lic = lic_lue[0] if lic_lue else lic
        for e in t:
            if e['type'] == 'blob' and (e['path'] == pre or (pre.endswith('/') and e['path'].startswith(pre))) \
                    and e['path'].lower().endswith(('.step', '.stp', '.stl', '.dae', '.pdf')):
                taches.append((repo, br, e['path'], dossier, raison, lic))
        lic_f = next((e['path'] for e in t if e['path'].upper() in ('LICENSE', 'LICENSE.TXT', 'LICENSE.MD')), None)
        if lic_f and (repo, br, lic_f, dossier, 'licence', lic) not in taches:
            taches.append((repo, br, lic_f, dossier, 'licence', lic))
    def un(x):
        repo, br, p, dossier, raison, lic = x
        dest = os.path.join(RAC, dossier, os.path.basename(p) if raison != 'licence' else 'LICENSE_' + repo.split('/')[0])
        n = fichier(f'https://raw.githubusercontent.com/{repo}/{br}/{urllib.parse.quote(p)}', dest)
        note(f'{dossier}/{os.path.basename(dest)}', source=f'https://github.com/{repo}/blob/{br}/{p}', licence=lic,
             raison=raison, octets=n)
        return p
    executer(taches, un)

# ---------------------------------------------------------------- KiCad packages3D (CC-BY-SA 4.0 + exception), STEP
# Composants réels de l'électronique de puissance, pour l'intérieur du variateur et de l'armoire (labo 6).
KICAD = {
    'Transistor_Power_Module': ['Infineon_EasyPIM-2B', 'ST_ACEPACK-2-CIB', 'ST_SDIP-25L'],       # modules IGBT (pont redresseur + onduleur + hacheur de freinage)
    'Package_TO_SOT_THT': ['TO-247-3_Vertical', 'TO-220-3_Vertical'],                            # transistors de puissance discrets
    'Capacitor_THT': ['CP_Radial_D35.0mm_P10.00mm_SnapIn', 'CP_Radial_D30.0mm_P10.00mm_SnapIn'],   # condensateurs du bus continu
    'Heatsink': ['Heatsink_125x35x50mm_3xFixationM3', 'Heatsink_AAVID_Extruded_531202B00000G_34.9x12.7mm_H50.8mm'],
    'Sensor_Current': ['LEM_LA25-NP', 'LEM_HO8-NP', 'LEM_LTSR-NP'],                                # capteurs de courant de phase (effet Hall)
    'TerminalBlock_Phoenix': ['TerminalBlock_Phoenix_MKDS-3-3-5.08_1x03_P5.08mm_Horizontal',
                              'TerminalBlock_Phoenix_MKDS-3-6-5.08_1x06_P5.08mm_Horizontal'],
    'Connector_Phoenix_MSTB': ['PhoenixContact_MSTBA_2,5_6-G-5,08_1x06_P5.08mm_Horizontal'],
    'Relay_THT': ['Relay_DPDT_Finder_40.52', 'Relay_SPDT_Finder_40.31'],
    'Fuse': ['Fuseholder_Cylinder-5x20mm_Schurter_0031_8201_Horizontal_Open'],
    'Varistor': ['RV_Disc_D15.5mm_W5mm_P7.5mm'],
    'Package_DIP': ['DIP-8_W7.62mm'],                                                              # optocoupleur de commande de grille
}

def lot_kicad():
    base = 'https://gitlab.com/kicad/libraries/kicad-packages3D/-/raw/master/'
    def un(t):
        d, nom = t
        rel = f'{d}.3dshapes/{nom}.step'
        n = fichier(base + urllib.parse.quote(rel), os.path.join(RAC, 'electronique_kicad', d, nom + '.step'))
        note(f'electronique_kicad/{d}/{nom}.step', source='https://gitlab.com/kicad/libraries/kicad-packages3D/-/blob/master/' + rel,
             licence='CC-BY-SA-4.0 avec exception KiCad (LICENSE.md du dépôt)', octets=n)
        return nom
    executer([(d, n) for d, l in KICAD.items() for n in l], un)
    fichier(base + 'LICENSE.md', os.path.join(RAC, 'electronique_kicad', 'LICENSE_KiCad.md'))

# ----------------------------------------------------------------
def executer(taches, f):
    ok = err = 0
    with ThreadPoolExecutor(4) as ex:
        for t, r in zip(taches, ex.map(lambda t: _sur(f, t), taches)):
            if r is None:
                err += 1
            else:
                ok += 1
    print(f'   {ok} ok, {err} erreurs')

def _sur(f, t):
    try:
        return f(t)
    except Exception as e:
        print('   ERREUR', t, e)
        return None

LOTS = {'ph_modeles': lot_ph_modeles, 'hdri': lot_hdri, 'ph_textures': lot_ph_textures, 'ambientcg': lot_ambientcg, 'ambientcg_choix': lot_ambientcg_choix,
        'fuel': lot_fuel, 'freecad': lot_freecad, 'github': lot_github, 'kicad': lot_kicad}

if __name__ == '__main__':
    os.makedirs(RAC, exist_ok=True)
    if os.path.exists(MANIF):
        manif.update(json.load(open(MANIF, encoding='utf-8')))
    for nom in (sys.argv[1:] or list(LOTS)):
        print('==', nom, flush=True)
        try:
            LOTS[nom]()
        except Exception as e:
            print('   LOT EN ÉCHEC', e)
        json.dump(manif, open(MANIF, 'w', encoding='utf-8'), ensure_ascii=False, indent=1, sort_keys=True)
    tot = sum(v.get('octets', 0) for v in manif.values())
    print(f'Fini : {len(manif)} éléments, {tot / 1e6:.0f} Mo dans {RAC}')
