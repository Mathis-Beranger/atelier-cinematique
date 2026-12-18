"""Carte des sources de l'atelier (src/), dans l'ordre où outils/construire.py les assemble.

    py -3.12 outils/carte.py                    # plan : chaque fichier de src/, sa taille et ses sections (bannières // ===== …)
    py -3.12 outils/carte.py build6R WORKS      # où sont définies ces fonctions / constantes (nom contenant un des mots, casse ignorée)
    py -3.12 outils/carte.py -l 9123            # ligne 9123 de atelier_autonome.html (erreur de console…) → fichier:ligne de src/
    py -3.12 outils/carte.py -g motif           # recherche dans src/ (bibliothèques de src/vendor/ exclues), lignes coupées à 200 car.

Les numéros donnés sont ceux des fichiers de src/ : Read avec offset = numéro. Ne jamais lire atelier_autonome.html (31 Mo).
"""
import os, re, sys

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(RACINE, 'src')
DIRECTIVE = re.compile(r'^<!-- @(inclure|base64|donnees) ?([^>]*?) -->$')
BANDEAU = re.compile(r'^//\s*=+\s*$')
SECT = re.compile(r'^(?://|/\*)\s*=+\s*(.+?)\s*=*\s*(?:\*/)?$')
DEF = re.compile(r'^(?:async\s+)?(?:function\s*\*?\s*([A-Za-z_$][\w$]*)\s*\(|(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=)')


def ordre():
    """[(chemin relatif à src/ ou None pour une ligne du gabarit, n° de ligne du gabarit)] dans l'ordre de construction."""
    r = []
    with open(os.path.join(SRC, 'page.html'), encoding='utf-8') as f:
        lignes = f.read().split('\n')[:-1]
    for n, l in enumerate(lignes, 1):
        m = DIRECTIVE.match(l)
        if m and m.group(1) == 'inclure':
            r.append((m.group(2), n))
        elif m:
            r.append(('@' + (m.group(2) or m.group(1)), n))
        else:
            r.append((None, n))
    return r


def lire(rel):
    with open(os.path.join(SRC, rel), encoding='utf-8') as f:
        return f.read().split('\n')[:-1]


def fichiers():
    return [f for f, _ in ordre() if f and not f.startswith('@')]


def plan():
    for f in fichiers():
        L = lire(f)
        ko = sum(len(x) for x in L) // 1024
        print(f'src/{f}  ({len(L)} lignes, {ko} Ko)' + ('  — bibliothèque / données : NE PAS LIRE' if f.startswith('vendor/') else ''))
        if f.startswith('vendor/'): continue
        for i, t in enumerate(L):
            if BANDEAU.match(t) and i + 1 < len(L) and L[i + 1].startswith('//') and not BANDEAU.match(L[i + 1]):
                print(f'    {i + 2:5d}  {L[i + 1][2:].strip()[:110]}')
            elif not BANDEAU.match(t) and SECT.match(t) and (i == 0 or not BANDEAU.match(L[i - 1])):
                print(f'    {i + 1:5d}  {SECT.match(t).group(1)[:110]}')


def definitions(mots):
    for f in fichiers():
        if f.startswith('vendor/'): continue
        for i, t in enumerate(lire(f), 1):
            m = DEF.match(t)
            if m:
                nom = m.group(1) or m.group(2)
                if any(x in nom.lower() for x in mots):
                    print(f'src/{f}:{i}  {t.strip()[:150]}')


def chercher(motif):
    motif = motif.lower()
    for f in fichiers():
        if f.startswith('vendor/'): continue
        for i, t in enumerate(lire(f), 1):
            if motif in t.lower():
                print(f'src/{f}:{i}  {t.strip()[:200]}')


_LIGNES = {}


def _nb_lignes(rel):
    p = os.path.join(SRC, rel)
    mt = os.path.getmtime(p)
    c = _LIGNES.get(rel)
    if c and c[0] == mt:
        return c[1]
    n = len(lire(rel))
    _LIGNES[rel] = (mt, n)
    return n


def ligne_html(cible):
    """Ligne du HTML construit → fichier de src/ et ligne."""
    n = 0
    for f, g in ordre():
        k = 1 if (f is None or f.startswith('@')) else _nb_lignes(f)
        if n < cible <= n + k:
            if f is None: return f'src/page.html:{g}'
            if f.startswith('@'): return f'src/page.html:{g} (données {f[1:]} : NE PAS LIRE)'
            return f'src/{f}:{cible - n}'
        n += k
    return 'au-delà de la fin du fichier'


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    a = sys.argv[1:]
    if a[:1] == ['-g']: chercher(' '.join(a[1:]))
    elif a[:1] == ['-l']: [print(f'{x} → {ligne_html(int(x))}') for x in a[1:]]
    elif a: definitions([x.lower() for x in a])
    else: plan()
