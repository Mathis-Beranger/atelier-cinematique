// Organes de l'écorché et de l'inspecteur : un nœud du GLB par modèle (une taille réelle, échelle 1), rangé dans une famille. La famille choisit
// l'animation (ecoOrgane, mecaSetup), les fiches des pièces, la vue éclatée et les sous-ensembles ; le modèle donne ses cotes et ce qui lui est propre.
// Écrit par outils/modeles/integrer_composant.py d'après outils/modeles/organes_atelier.json : ne pas modifier ici (relancer le script).
//   f : famille ; ref : référence du fabricant ; z : [début, fin] le long de l'axe du modèle (mm) ; r : rayon hors tout ; appui : z de la face de montage
//   (axe()) ; eu : unité de la vue éclatée (mm) ; L : course de sortie hors du robot (mm) ; meca : rapport et paramètres de l'animation (MECA de la famille
//   complété) ; kind : genre d'animation par pièce (MECA_KIND) ; fi : fiche de chaque pièce ; ex : éclaté par pièce ; fiches : FICHES propres ;
//   subs : sous-ensembles (INSP_SUBS) ; l1 : fiches de carter (INSP_L1). Alias (taille d'attente d'un composant pas encore livré) : n, nœud du GLB
//   partagé ; s, échelle uniforme.
const ORG = {
  servo: {"f": "servo"},
  hd: {"f": "hd"},
  rv: {"f": "rv"},
  vis: {"f": "vis"},
  hd20: {"f": "hd", "n": "hd", "ref": "CSF-20-30-2UH", "z": [-15, 30.73], "r": 46.5, "L": 52, "note": "réducteur harmonique CSF-20-30-2UH (modèle Blender d’après le catalogue Harmonic Drive), à l’échelle 1"},
  servo60: {"f": "servo", "n": "servo", "s": 0.7143, "z": [-34.29, 93.57], "r": 42.43, "appui": -8.57, "L": 108.0, "note": "servomoteur générique ramené à la bride carrée de 60 (échelle uniforme) en attendant le FANUC βiS □60"},
  servo40: {"f": "servo", "n": "servo", "s": 0.4762, "z": [-22.86, 62.38], "r": 28.28, "appui": -5.71, "L": 72.0, "note": "servomoteur générique ramené à la bride carrée de 40 (échelle uniforme) en attendant le FANUC βiS □40"},
  hd14: {"f": "hd", "n": "hd", "s": 0.7, "z": [-10.5, 21.51], "r": 32.55, "L": 36, "note": "réducteur harmonique de taille 14 en attente de sa fiche : le CSF-20-30-2UH à l’échelle uniforme 0,7"},
};
