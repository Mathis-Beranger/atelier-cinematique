"""Adresse de l'atelier pour les scripts de captures : le fichier autonome (file://) ou le site (dist/, servi en HTTP local, car fetch
ne lit pas les fichiers en file://). Le site doit être construit : py -3.12 outils/construire.py --site."""
import atexit, os, sys

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(os.path.dirname(ICI))


_SERVEURS = {}


def adresse(html=None, site=False):
    """html : chemin d'une copie du fichier autonome (atelier_autonome.html par défaut), ou « site »."""
    if site or html == 'site':
        dossier = os.path.normcase(os.path.abspath(os.path.join(RACINE, 'dist')))
        base = _SERVEURS.get(dossier)
        if base is None:
            if os.path.dirname(ICI) not in sys.path:
                sys.path.insert(0, os.path.dirname(ICI))
            from serveur_local import servir
            cm = servir(dossier)
            base = cm.__enter__()
            atexit.register(cm.__exit__, None, None, None)
            _SERVEURS[dossier] = base
        return base + 'index.html'
    return 'file:///' + os.path.abspath(html or os.path.join(RACINE, 'atelier_autonome.html')).replace(os.sep, '/')


def attendre(pg, robot=None, calme=True, delai=120000):
    """La page est construite, et plus rien n'y est en cours. À appeler après l'ouverture, puis après chaque action qui peut faire lire
    ou construire quelque chose (selectRobot, écorché, inspecteur) : l'atelier ne lit et ne construit au départ que le robot affiché,
    les autres suivent en tâche de fond, et les organes internes d'un robot (site) ne sont lus que pour le robot affiché, ou à l'ouverture
    de son écorché ou de son inspecteur (src/app/09_donnees.js).
      - window.atelierPret : données du robot de départ lues, scène prête (src/app/14_demarrage.js) ;
      - robot : identifiant d'un robot qu'on vient de choisir, attendu construit et complet (robotPret, ses fichiers passent devant) ;
      - calme : attendre aussi window.atelierCalme (plus aucune lecture, aucun décodage, aucune construction différée, et ce qui a été
        construit est dessiné : les robots sont là, les organes internes du robot affiché aussi). La boucle d'images passe d'abord deux
        fois (donPasses) : c'est elle qui voit une variable changée à la main (ecorche = true) et lance la lecture des organes.
        calme=False : ne pas l'attendre (mesure de ce qui suit le chargement).
    Une ancienne copie du fichier autonome n'a ni robotPret ni atelierCalme : tout y est construit avant atelierPret."""
    pg.wait_for_function('() => window.atelierPret === true', timeout=delai)
    if robot:
        pg.evaluate("(id) => typeof robotPret === 'function' ? robotPret(id).then(() => true) : true", robot)
    if calme:
        pg.evaluate("() => typeof donPasses === 'function' ? donPasses().then(() => true) : true")
        pg.wait_for_function('() => window.atelierCalme !== false', timeout=delai)
