"""Construit les pages du glossaire : une page autonome par article, dans annexes/wiki/, depuis annexes/wiki/source/.

    py -3.12 annexes/wiki/source/construire.py                 # écrit toutes les pages
    py -3.12 annexes/wiki/source/construire.py ros2            # une seule
    py -3.12 annexes/wiki/source/construire.py --controle      # n'écrit rien : code 1 si une page n'est pas à jour ou trop lourde

Une page de source/ garde son contenu et son calcul. Directives, chacune seule sur sa ligne :
    /* @polices */            les polices de l'atelier (src/vendor/polices.css), réduites à ce que les pages écrivent
    /* @commun */             commun.css
    // @commun                commun.js
    // @inclure chemin        un fichier JavaScript (chemin depuis la racine du dépôt), tel quel
    // @base64 NOM chemin     const NOM = '<octets du fichier en base64>';
    /* @base64 --nom chemin */  propriété CSS --nom:url(data:…), à placer dans une règle
Python standard seulement. Mêmes sources, mêmes octets.
"""
import base64, os, re, sys

ICI = os.path.dirname(os.path.abspath(__file__))
WIKI = os.path.dirname(ICI)
RACINE = os.path.dirname(os.path.dirname(WIKI))
POLICES = os.path.join(RACINE, 'src', 'vendor', 'polices.css')
# Poids admis de chaque page, en octets. Le moteur embarque three.js et ses modèles 3D ; les autres visent 300 Ko.
PAGES = {'moteur-asynchrone': 6_000_000, 'correcteur-pid': 500_000, 'os-temps-reel': 500_000, 'systemes-communication': 500_000, 'ros2': 500_000}
MIME = {'webp': 'image/webp', 'png': 'image/png', 'jpg': 'image/jpeg', 'svg': 'image/svg+xml'}


def lire(chemin):
    with open(chemin, encoding='utf-8') as f:
        return f.read()


def en64(chemin):
    with open(os.path.join(RACINE, chemin), 'rb') as f:
        return base64.b64encode(f.read()).decode('ascii')


def polices():
    """Atkinson Hyperlegible Next (latin) pour le texte, Inter pour le grec et pour les chiffres (zéro sans barre, comme dans l'atelier)."""
    out = []
    for bloc in re.findall(r'@font-face\s*{(.*?)}', lire(POLICES), re.S):
        famille, plage = re.search(r"font-family:\s*'([^']+)'", bloc).group(1), re.search(r'unicode-range:\s*([^;]+)', bloc).group(1)
        src = re.search(r'src:\s*url\([^)]+\)[^;]*', bloc).group(0)
        latin, grec = plage.startswith('U+0000'), plage.startswith('U+0370')
        poser = lambda nom, p: out.append(f"@font-face{{font-family:{nom};font-weight:400 700;font-display:swap;{src};unicode-range:{p.strip()}}}")
        if famille == 'Atkinson Hyperlegible Next' and latin:
            poser(f"'{famille}'", plage)
        elif famille == 'Inter' and latin:
            poser('Chiffres', 'U+30-39')
        elif famille == 'Inter' and grec:
            poser('Inter', plage)
    assert len(out) == 3, 'src/vendor/polices.css a changé'
    return '\n'.join(out)


def construire(nom):
    """Le texte de la page nom."""
    page = lire(os.path.join(ICI, nom + '.html'))
    commun = {'/* @polices */': polices, '/* @commun */': lambda: lire(os.path.join(ICI, 'commun.css')), '// @commun': lambda: lire(os.path.join(ICI, 'commun.js'))}
    out = []
    for ligne in page.split('\n'):
        l = ligne.strip()
        if l in commun:
            out.append(commun.pop(l)().strip())
        elif m := re.fullmatch(r'// @inclure (\S+)', l):
            out.append(lire(os.path.join(RACINE, m[1])).strip())
        elif m := re.fullmatch(r'// @base64 (\w+) (\S+)', l):
            out.append(f"const {m[1]} = '{en64(m[2])}';")
        elif m := re.fullmatch(r'/\* @base64 (--[\w-]+) (\S+) \*/', l):
            out.append(f"{m[1]}:url(data:{MIME[m[2].rsplit('.', 1)[1]]};base64,{en64(m[2])});")
        else:
            out.append(ligne)
    assert not commun, f'{nom} : il manque {list(commun)}'
    oubli = [l.strip()[:90] for l in out if re.search(r'(/\*|//) @(base64|inclure|commun|polices)\b', l[:4000])]
    assert not oubli, f'{nom} : directive à mettre seule sur sa ligne : {oubli}'
    return '\n'.join(out)


def main(args):
    controle, noms, faux = '--controle' in args, [a for a in args if not a.startswith('--')], 0
    for nom in noms or PAGES:
        if not os.path.isfile(os.path.join(ICI, nom + '.html')):
            print(f'{nom} : source absente'); faux = 1; continue
        page, cible = construire(nom), os.path.join(WIKI, nom + '.html')
        poids = len(page.encode('utf-8'))
        if controle:
            ok = os.path.isfile(cible) and lire(cible) == page
        else:
            with open(cible, 'w', encoding='utf-8', newline='\n') as f:
                f.write(page)
            ok = True
        ok = ok and poids <= PAGES[nom]
        faux |= not ok
        print(f"{nom}.html : {poids / 1000:.0f} Ko{'' if ok else '  À REFAIRE'}")
    return int(faux)


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
