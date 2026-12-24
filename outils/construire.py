"""Construit l'atelier à partir des sources de src/, en deux livraisons qui partagent tout le code :

  - le fichier autonome atelier_autonome.html : un seul fichier, s'ouvre en double-clic sans serveur, modèles allégés
    (glb_atelier/atelier_modeles.glb) et décor embarqués en base64 ;
  - le site (--site) : dist/index.html + dist/modeles/… (modèles en pleine qualité de glb_site/, un fichier par modèle et par
    niveau, lus par fetch, les organes internes à la demande) + dist/decor/decor.bin. Servi par GitHub Pages ou, en local, par
    « python -m http.server » lancé dans dist/ (fetch ne marche pas en file://).

    py -3.12 outils/construire.py              # écrit atelier_autonome.html à la racine
    py -3.12 outils/construire.py -o autre.html
    py -3.12 outils/construire.py --controle   # n'écrit rien : code 1 si atelier_autonome.html n'est pas à jour
    py -3.12 outils/construire.py --site       # écrit le site dans dist/ (--site _site : ailleurs)

Gabarit : src/page.html. Quatre directives, chacune seule sur sa ligne :
    <!-- @inclure chemin -->          remplacée par le fichier src/chemin (texte UTF-8, fins de ligne LF, un saut de ligne final)
    <!-- @donnees -->                 remplacée, sur une seule ligne, par le sommaire des données (window.DONNEES) ; lu par src/app/09_donnees.js
    <!-- @octets -->                  après le script principal. Fichier autonome : les octets des données, en base64, dans des blocs inertes
                                      <script type="application/octet-stream" id="don-NOM"> (ni analysés ni exécutés : la page s'affiche et
                                      démarre avant qu'ils soient lus). Site : rien (fichiers à côté de la page)
    <!-- @base64 NOM chemin -->       remplacée par « window.NOM = '<base64 du fichier chemin>'; » (chemin depuis la racine)
Tout le reste du gabarit est recopié tel quel. Les fichiers de src/ sont concaténés dans l'ordre du gabarit : un seul <script>
principal, donc une seule portée globale (const, let et fonctions se voient d'un fichier à l'autre). Python standard seulement.
Construction déterministe : mêmes sources, mêmes octets.
"""
import argparse, base64, filecmp, hashlib, json, os, re, shutil, struct, sys, time

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(RACINE, 'src')
DIRECTIVE = re.compile(r'^<!-- @(inclure|base64|donnees|octets) ?([^>]*?) -->$')
MATIERES = os.path.join('glb_site', 'matieres')     # cartes des matières photo (outils/modeles/matieres_photo.py) : non versionnées, la page s'en passe si elles manquent
MATIERES_BIN = os.path.join('glb_atelier', 'matieres.bin')
AUTONOME_MAX = 50e6                   # le fichier autonome reste sous 50 Mo : les cartes des matières n'y entrent que s'il y a la place
OCTETS = []                           # fichier autonome : blocs inertes des données (écrits par donnees, posés par la directive @octets)
DECOR = 'glb_decor/decor.bin'
DECOR_NET = 'glb_decor/decor_net.bin'   # site : les images nettes du décor, lues en tâche de fond ; la page s'en passe si elles manquent
# Fichier autonome : un seul GLB (tous les modèles, qualité allégée), tout au niveau « atelier » (lu avant la construction de la scène)
AUTONOME = [('modeles', 'glb_atelier/atelier_modeles.glb', 'atelier', 'glb'), ('decor', DECOR, 'decor', 'decor')]
# Site : glb_site/sommaire.json (écrit par outils/modeles/faire_atelier_glb.py --qualite site) liste ses fichiers
SITE = os.path.join(RACINE, 'glb_site')
WIKI = os.path.join(RACINE, 'annexes', 'wiki')   # pages animées du glossaire, chacune en un seul fichier : copiées telles quelles dans wiki/ (leurs noms servent d'adresses, ne pas les changer)
SITE_MAX = 50e6                       # aucun fichier du site au-delà (GitHub refuse 100 Mo et avertit dès 50 Mo)


def rel(p):
    try: return os.path.relpath(p, RACINE)
    except ValueError: return p                                    # autre disque


def entete_decor(chemin):
    """En-tête JSON du pack DCR1 du décor (magique, longueur n en uint32, JSON) et position des données (8 + n)."""
    with open(chemin, 'rb') as f:
        t = f.read(8)
        if t[:4] != b'DCR1': sys.exit(f'{rel(chemin)} : ce n\'est pas un pack DCR1 (outils/modeles/faire_decor.py)')
        n = struct.unpack('<I', t[4:8])[0]
        return json.loads(f.read(n).decode('utf-8')), 8 + n


def sommaire_site():
    s = os.path.join(SITE, 'sommaire.json')
    if not os.path.isfile(s): sys.exit(f'{rel(s)} introuvable : outils/.venv/Scripts/python.exe outils/modeles/faire_atelier_glb.py --qualite site')
    with open(s, encoding='utf-8') as f:
        return json.load(f)


def cartes_matieres():
    """Sommaire des cartes des matières photo (glb_site/matieres/cartes.json), ou None si elles n'ont pas été calculées."""
    p = os.path.join(RACINE, MATIERES, 'cartes.json')
    if not os.path.isfile(p): return None
    with open(p, encoding='utf-8') as f:
        return json.load(f)


def empreinte(chemin):
    """« ?v=… » : début du sha256 du fichier. Ajouté à son adresse dans la page du site : un fichier qui change change d'adresse, et une page neuve ne peut pas lire
    l'ancien dans le cache du navigateur (GitHub Pages y laisse les fichiers dix minutes). Le fichier, lui, garde son nom."""
    with open(chemin, 'rb') as f:
        return '?v=' + hashlib.file_digest(f, 'sha256').hexdigest()[:10]


def js(v):
    """JSON compact, sûr dans un <script> (pas de « </ »)."""
    return json.dumps(v, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')


def donnees(site):
    """Ligne qui remplace <!-- @donnees --> et liste des fichiers lus ; site : aussi [(source, chemin dans le site)] à copier."""
    entete, base = entete_decor(os.path.join(RACINE, DECOR))
    if not site:
        fichiers, b64 = {}, {}
        for nom, chemin, niveau, genre in AUTONOME:
            p = os.path.join(RACINE, chemin)
            if not os.path.isfile(p): sys.exit(f'données introuvables {chemin} (voir docs/MODELES_3D.md, chaîne des modèles)')
            with open(p, 'rb') as f:
                octets = f.read()
            fichiers[nom] = {'niveau': niveau, 'genre': genre, 'octets': len(octets), 'b64': nom}
            b64[nom] = base64.b64encode(octets).decode('ascii')
        D = {'livraison': 'autonome', 'fichiers': fichiers, 'decor': {'fichier': 'decor', 'entete': entete, 'base': base}}
        M, p = cartes_matieres(), os.path.join(RACINE, MATIERES_BIN)
        if M and os.path.isfile(p):
            with open(p, 'rb') as f:
                octets = f.read()
            place = AUTONOME_MAX - 3e6 - sum(map(len, b64.values()))      # 3 Mo : le code de la page
            if len(octets) * 4 / 3 <= place:
                fichiers['matieres'] = {'niveau': 'matieres', 'genre': 'matieres', 'octets': len(octets), 'b64': 'matieres'}
                b64['matieres'] = base64.b64encode(octets).decode('ascii')
                D['matieres'] = {'ordre': M['ordre'], 'cartes': M['autonome']}
            else:
                print(f'matières photo laissées hors du fichier autonome : il dépasserait {AUTONOME_MAX / 1e6:.0f} Mo', file=sys.stderr)
        # Octets : un bloc inerte par fichier, posé après le script principal (directive @octets). En littéral JavaScript, le moteur devait
        # analyser 47 Mo avant de lancer la page (0,3 s, 1,3 s sur un processeur quatre fois plus lent).
        OCTETS[:] = [f'<script type="application/octet-stream" id="don-{k}">{v}</script>\n' for k, v in b64.items()]
        ligne = 'window.DONNEES = ' + js(D) + ';\n'
        return ligne, [c for _, c, _, _ in AUTONOME], []
    S = sommaire_site()
    fichiers, copies = {}, []
    for f in S['fichiers']:
        p = os.path.join(SITE, f['chemin'])
        if not os.path.isfile(p): sys.exit(f'{rel(p)} introuvable (listé par glb_site/sommaire.json)')
        url = 'modeles/' + f['chemin']
        fichiers[url] = {k: v for k, v in f.items() if k != 'chemin'} | {'octets': os.path.getsize(p), 'url': url + empreinte(p)}
        copies.append((p, url))
    fichiers['decor/decor.bin'] = {'niveau': 'decor', 'genre': 'decor', 'octets': os.path.getsize(os.path.join(RACINE, DECOR)), 'url': 'decor/decor.bin' + empreinte(os.path.join(RACINE, DECOR))}
    copies.append((os.path.join(RACINE, DECOR), 'decor/decor.bin'))
    D = {'livraison': 'site', 'fichiers': fichiers, 'decor': {'fichier': 'decor/decor.bin', 'entete': entete, 'base': base}}
    p = os.path.join(RACINE, DECOR_NET)
    if os.path.isfile(p):
        N, base = entete_decor(p)
        if any(e['i'] >= len(entete['images']) for e in N['images']): sys.exit(f'{DECOR_NET} ne va pas avec {DECOR} : outils/modeles/faire_decor.py')
        fichiers['decor/decor_net.bin'] = {'niveau': 'decor-net', 'genre': 'nettes', 'octets': os.path.getsize(p), 'url': 'decor/decor_net.bin' + empreinte(p)}
        copies.append((p, 'decor/decor_net.bin')); D['decor']['net'] = {'fichier': 'decor/decor_net.bin', 'images': N['images'], 'vues': N['vues'], 'base': base}
    M = cartes_matieres()
    if M:                                                   # lues à la demande, une carte à la fois, sur une machine forte seulement (09_matieres_photo.js)
        D['matieres'] = {'ordre': M['ordre'], 'cartes': {n: c | {'url': f'modeles/matieres/{n}.webp' + empreinte(os.path.join(RACINE, MATIERES, n + '.webp'))} for n, c in M['site'].items()}}
        copies += [(os.path.join(RACINE, MATIERES, n + '.webp'), f'modeles/matieres/{n}.webp') for n in M['ordre']]
    return 'window.DONNEES = ' + js(D) + ';\n', ['glb_site/sommaire.json', DECOR], copies


def sans_commentaires(texte):
    """JavaScript du site : les lignes de commentaire (// en tête de ligne) sont vidées, soit un dixième de la page en moins à télécharger. Les
    lignes restent à leur place : un numéro de ligne de la page se ramène toujours à src/ (carte.py). Le code n'est pas touché (dans un programme
    d'ombrage écrit en chaîne, une telle ligne est un commentaire aussi)."""
    return re.sub(r'(?m)^[ \t]*//.*$', '', texte)


def construire(site=False):
    """Renvoie (texte du HTML, liste des fichiers lus, fichiers à copier à côté de la page [(source, chemin)] pour le site)."""
    with open(os.path.join(SRC, 'page.html'), encoding='utf-8', newline='') as f:
        gabarit = f.read()
    if '\r' in gabarit: sys.exit('src/page.html contient des fins de ligne CRLF : le repasser en LF')
    if not gabarit.endswith('\n'): sys.exit('src/page.html doit finir par un saut de ligne LF')
    sortie, lus, copies = [], [], []
    OCTETS.clear()
    for n, ligne in enumerate(gabarit.split('\n')[:-1], 1):
        m = DIRECTIVE.match(ligne)
        if not m:
            if '"@ligne"' in ligne: ligne = ligne.replace('@ligne', str(sum(s.count('\n') for s in sortie) + 1))      # son numéro dans la page (labosLire)
            sortie.append(ligne + '\n'); continue
        genre, arg = m.groups()
        if genre == 'inclure':
            chemin = os.path.join(SRC, arg)
            if not os.path.isfile(chemin): sys.exit(f'src/page.html:{n} : fichier introuvable src/{arg}')
            with open(chemin, encoding='utf-8', newline='') as f:
                texte = f.read()
            if '\r' in texte: sys.exit(f'src/{arg} contient des fins de ligne CRLF : le repasser en LF')
            if not texte.endswith('\n') or texte.endswith('\n\n'):
                sys.exit(f'src/{arg} doit finir par exactement un saut de ligne (les lignes vides vont dans src/page.html)')
            if site and arg.endswith('.js') and not arg.startswith('vendor/'): texte = sans_commentaires(texte)
            sortie.append(texte); lus.append('src/' + arg)
        elif genre == 'donnees':
            l, f, copies = donnees(site)
            sortie.append(l); lus += f
        elif genre == 'octets':
            sortie.append(''.join(OCTETS))
        else:
            nom, chemin_rel = arg.split(' ', 1)
            chemin = os.path.join(RACINE, chemin_rel)
            if not os.path.isfile(chemin): sys.exit(f'src/page.html:{n} : données introuvables {chemin_rel} (voir docs/MODELES_3D.md, chaîne des modèles)')
            with open(chemin, 'rb') as f:
                raw = f.read()
            sortie.append(f"window.{nom} = '" + base64.b64encode(raw).decode('ascii') + "';\n"); lus.append(chemin_rel)
    return ''.join(sortie), lus, copies


def ecrire(chemin, octets):
    os.makedirs(os.path.dirname(os.path.abspath(chemin)), exist_ok=True)
    tmp = chemin + '.tmp'
    with open(tmp, 'wb') as f:
        f.write(octets)
    os.replace(tmp, chemin)


def pages_wiki(dossier):
    """Copie annexes/wiki/*.html dans dossier/wiki/ et retire celles qui n'existent plus. Renvoie [(nom, octets)]."""
    noms = sorted(f for f in os.listdir(WIKI) if f.endswith('.html')) if os.path.isdir(WIKI) else []
    for f in noms:
        with open(os.path.join(WIKI, f), 'rb') as h: ecrire(os.path.join(dossier, 'wiki', f), h.read())
    d = os.path.join(dossier, 'wiki')
    for f in os.listdir(d) if os.path.isdir(d) else []:
        if f.endswith('.html') and f not in noms: os.remove(os.path.join(d, f))
    return [(f, os.path.getsize(os.path.join(WIKI, f))) for f in noms]


def construire_site(dossier):
    """dossier/index.html, dossier/modeles/…, dossier/decor/decor.bin et dossier/wiki/ (pages du glossaire). Les fichiers de dossier/modeles/ que le sommaire ne liste plus
    sont retirés (un modèle renommé ne traîne pas) ; rien d'autre n'est effacé."""
    html, lus, copies = construire(site=True)
    octets = html.encode('utf-8')
    ecrire(os.path.join(dossier, 'index.html'), octets)
    total, gros = len(octets), []
    for src, dst in copies:
        d = os.path.join(dossier, *dst.split('/'))
        os.makedirs(os.path.dirname(d), exist_ok=True)
        if not (os.path.isfile(d) and os.path.getsize(d) == os.path.getsize(src) and filecmp.cmp(src, d, shallow=False)):
            shutil.copyfile(src, d)
        total += os.path.getsize(src)
        if os.path.getsize(src) > SITE_MAX: gros.append(dst)
    voulus = {os.path.normcase(os.path.join(dossier, *dst.split('/'))) for _, dst in copies}
    for r, _, fs in os.walk(os.path.join(dossier, 'modeles')):
        for f in fs:
            if os.path.normcase(os.path.join(r, f)) not in voulus: os.remove(os.path.join(r, f))
    if gros: sys.exit(f'fichiers du site au-delà de {SITE_MAX / 1e6:.0f} Mo : {", ".join(gros)}')
    wiki = pages_wiki(dossier)
    return octets, len(copies) + len(wiki), total + sum(n for _, n in wiki), lus


def main():
    if hasattr(sys.stdout, 'reconfigure'): sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('-o', '--sortie', default=os.path.join(RACINE, 'atelier_autonome.html'))
    ap.add_argument('--controle', action='store_true', help="ne rien écrire ; code 1 si la sortie n'est pas à jour")
    ap.add_argument('--site', nargs='?', const=os.path.join(RACINE, 'dist'), default=None, metavar='DOSSIER',
                    help='construire le site (page + modèles à part) dans DOSSIER (par défaut dist/)')
    a = ap.parse_args()
    t0 = time.time()
    if a.site:
        octets, n, total, lus = construire_site(a.site)
        print(f'{rel(os.path.join(a.site, "index.html"))} : {len(octets) / 1e6:.2f} Mo + {n} fichiers de données, '
              f'{total / 1e6:.1f} Mo en tout, sha256 {hashlib.sha256(octets).hexdigest()[:12]}, {time.time() - t0:.1f} s')
        return 0
    html, lus, _ = construire()
    octets = html.encode('utf-8')
    if a.controle:
        if os.path.isfile(a.sortie):
            with open(a.sortie, 'rb') as f:
                actuel = f.read()
        else:
            actuel = b''
        if actuel == octets:
            print(f'{rel(a.sortie)} est à jour'); return 0
        print(f'{rel(a.sortie)} n\'est PAS à jour : lancer py -3.12 outils/construire.py'); return 1
    ecrire(a.sortie, octets)
    print(f'{rel(a.sortie)} : {len(octets) / 1e6:.1f} Mo, {len(lus)} fichiers, '
          f'sha256 {hashlib.sha256(octets).hexdigest()[:12]}, {time.time() - t0:.1f} s')
    return 0


if __name__ == '__main__':
    sys.exit(main())
