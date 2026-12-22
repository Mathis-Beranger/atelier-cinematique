"""Petit serveur HTTP local pour le site de l'atelier (dist/) : fetch ne lit pas les fichiers en file://.

    with servir('dist') as base:          # base = 'http://127.0.0.1:<port>/'
        ...                               # le serveur tourne dans un fil, sur un port libre, et s'arrête à la sortie du bloc

    py -3.12 outils/serveur_local.py [dossier] [port]       # à la main (comme python -m http.server, sans journal de chaque requête)
Utilisé par outils/verifier.py et les scripts de captures (--site). Python standard seulement.
"""
import contextlib, functools, http.server, os, sys, threading

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Discret(http.server.SimpleHTTPRequestHandler):
    extensions_map = dict(http.server.SimpleHTTPRequestHandler.extensions_map, **{'.glb': 'model/gltf-binary', '.webp': 'image/webp',
                                                                                  '.bin': 'application/octet-stream'})

    def log_message(self, *a):
        pass


class Serveur(http.server.ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 128       # 5 par défaut : sous Windows, une connexion de plus est refusée quand la page lit beaucoup de fichiers à la fois

    def handle_error(self, request, client_address):
        if not isinstance(sys.exc_info()[1], ConnectionError):      # le navigateur a fermé la connexion (page quittée) : sans gravité
            super().handle_error(request, client_address)


@contextlib.contextmanager
def servir(dossier, port=0):
    if not os.path.isfile(os.path.join(dossier, 'index.html')):
        raise SystemExit(f'{dossier}/index.html introuvable : py -3.12 outils/construire.py --site')
    srv = Serveur(('127.0.0.1', port), functools.partial(Discret, directory=dossier))
    fil = threading.Thread(target=srv.serve_forever, daemon=True)
    fil.start()
    try:
        yield f'http://127.0.0.1:{srv.server_address[1]}/'
    finally:
        srv.shutdown(); srv.server_close()


if __name__ == '__main__':
    d = sys.argv[1] if len(sys.argv) > 1 else os.path.join(RACINE, 'dist')
    p = int(sys.argv[2]) if len(sys.argv) > 2 else 8000
    with servir(d, p) as base:
        print(f'site : {base}index.html  (Ctrl + C pour arrêter)')
        try:
            threading.Event().wait()
        except KeyboardInterrupt:
            pass
