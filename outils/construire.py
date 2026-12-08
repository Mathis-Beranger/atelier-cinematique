"""Construit atelier_autonome.html (un seul fichier autonome, s'ouvre en double-clic) à partir des sources de src/.

    py -3.12 outils/construire.py              # écrit atelier_autonome.html à la racine
    py -3.12 outils/construire.py -o dist/index.html
    py -3.12 outils/construire.py --controle   # n'écrit rien : code 1 si atelier_autonome.html n'est pas à jour

Gabarit : src/page.html. Deux directives, chacune seule sur sa ligne :
    <!-- @inclure chemin -->          remplacée par le fichier src/chemin (texte UTF-8, fins de ligne LF, un saut de ligne final)
    <!-- @base64 NOM chemin -->       remplacée par « window.NOM = '<base64 du fichier chemin>'; » (chemin depuis la racine)
Tout le reste du gabarit est recopié tel quel. Les fichiers de src/ sont concaténés dans l'ordre du gabarit : un seul <script>
principal, donc une seule portée globale (const, let et fonctions se voient d'un fichier à l'autre). Python standard seulement.
"""
import argparse, base64, hashlib, os, re, sys, time

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(RACINE, 'src')
DIRECTIVE = re.compile(r'^<!-- @(inclure|base64) ([^>]+?) -->$')


def rel(p):
    try: return os.path.relpath(p, RACINE)
    except ValueError: return p                                    # autre disque


def construire():
    """Renvoie (texte du HTML, liste des fichiers lus)."""
    gabarit = open(os.path.join(SRC, 'page.html'), encoding='utf-8', newline='').read()
    if '\r' in gabarit: sys.exit('src/page.html contient des fins de ligne CRLF : le repasser en LF')
    sortie, lus = [], []
    for n, ligne in enumerate(gabarit.split('\n')[:-1], 1):
        m = DIRECTIVE.match(ligne)
        if not m:
            sortie.append(ligne + '\n'); continue
        genre, arg = m.groups()
        if genre == 'inclure':
            chemin = os.path.join(SRC, arg)
            if not os.path.isfile(chemin): sys.exit(f'src/page.html:{n} : fichier introuvable src/{arg}')
            texte = open(chemin, encoding='utf-8', newline='').read()
            if '\r' in texte: sys.exit(f'src/{arg} contient des fins de ligne CRLF : le repasser en LF')
            if not texte.endswith('\n') or texte.endswith('\n\n'):
                sys.exit(f'src/{arg} doit finir par exactement un saut de ligne (les lignes vides vont dans src/page.html)')
            sortie.append(texte); lus.append('src/' + arg)
        else:
            nom, rel = arg.split(' ', 1)
            chemin = os.path.join(RACINE, rel)
            if not os.path.isfile(chemin): sys.exit(f'src/page.html:{n} : données introuvables {rel} (voir docs/MODELES_3D.md, chaîne des modèles)')
            sortie.append(f"window.{nom} = '" + base64.b64encode(open(chemin, 'rb').read()).decode('ascii') + "';\n"); lus.append(rel)
    return ''.join(sortie), lus


def main():
    if hasattr(sys.stdout, 'reconfigure'): sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('-o', '--sortie', default=os.path.join(RACINE, 'atelier_autonome.html'))
    ap.add_argument('--controle', action='store_true', help="ne rien écrire ; code 1 si la sortie n'est pas à jour")
    a = ap.parse_args()
    t0 = time.time()
    html, lus = construire()
    octets = html.encode('utf-8')
    if a.controle:
        actuel = open(a.sortie, 'rb').read() if os.path.isfile(a.sortie) else b''
        if actuel == octets:
            print(f'{rel(a.sortie)} est à jour'); return 0
        print(f'{rel(a.sortie)} n\'est PAS à jour : lancer py -3.12 outils/construire.py'); return 1
    os.makedirs(os.path.dirname(os.path.abspath(a.sortie)), exist_ok=True)
    tmp = a.sortie + '.tmp'
    open(tmp, 'wb').write(octets)
    os.replace(tmp, a.sortie)
    print(f'{rel(a.sortie)} : {len(octets) / 1e6:.1f} Mo, {len(lus)} fichiers, '
          f'sha256 {hashlib.sha256(octets).hexdigest()[:12]}, {time.time() - t0:.1f} s')
    return 0


if __name__ == '__main__':
    sys.exit(main())
