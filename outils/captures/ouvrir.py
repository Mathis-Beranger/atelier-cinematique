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


def attendre(pg):
    """La page est construite (données lues, scène prête) : window.atelierPret (src/app/14_demarrage.js)."""
    pg.wait_for_function('() => window.atelierPret === true', timeout=120000)
