# glb/ : modèles 3D d'origine (données d'entrée, ne pas modifier à la main)

Liste complète, dimensions, source et licence de chaque fichier : `catalogue.json` (refait par `outils/modeles/faire_catalogue.py`).
Licences : un dossier `_licences/` à côté des modèles concernés. Les chemins sont lus par `annexes/galerie.html` et `outils/modeles/*.py` : ne rien renommer.

| Dossier | Contenu |
|---|---|
| `robots_articules/` (`4axes_palettiseur`, `6axes`, `double_bras`, `scara`) | robots en GLB, **un nœud par liaison**, + `.joints.json` (axes, butées) |
| `robots_urdf/` | robots convertis d'URDF (`outils/modeles/urdf2glb.py`) |
| `outils/` | **effecteurs** (pinces, ventouses, visseuses, broches, soudage, changeurs d'outil) ; rien à voir avec `../outils/` (les scripts Python) |
| `postes/` | équipements de cellule : convoyeurs, palettisation, peinture, presse, soudage, supports, usinage |
| `pieces/` | objets à saisir (jeu YCB) |
| `sketchfab/` | modèles Sketchfab en CC BY 4.0, rangés par sujet (`armoire`, `cellules`, `interieurs`, `tour`, `atelier`…), un `CREDITS.md` par dossier (auteur, lien, licence) ; échelles disparates : voir `docs/RESSOURCES.md` |
| `interieurs/` | organes pour l'écorché : 4 vrais CAO + `proceduraux/` (6 organes générés par `outils/modeles/interieurs_proceduraux.py`, chacun en `_entier`, `_ecorche` et `.json` de cotes) + `complet/` |

Chaîne : `glb/` → `outils/modeles/realiser_glb.py` → `glb_realiste/` (mêmes noms, normales + PBR) → `outils/modeles/faire_atelier_glb.py` → `glb_atelier/`.

## Ajouts du 2026-12-07 (catalogue botrail, CC0-1.0)

`cellule/` (vision, capteurs, securite, manutention), `postes/soudage/` (DAIHEN, `-r2` = révision fine), `pieces/`,
`outils/visseuses/`, `outils/changeurs/` : téléchargés par `outils/telechargement/telecharger_botrail.py`, licences dans `_licences/`.

## Ajouts du 2026-12-07 (Sketchfab par Objaverse, CC BY 4.0)

`sketchfab/` : 84 modèles téléchargés sans jeton par `outils/telechargement/telecharger_objaverse.py` (copies du jeu de données
public Objaverse 1.0). Les 28 modèles absents d'Objaverse restent à prendre avec `telecharger_sketchfab.py` et le jeton.
Citer l'auteur (CC BY) avant d'embarquer un modèle : `CREDITS.md` du dossier, puis `CREDITS.md` à la racine.
