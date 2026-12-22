"""Fabrique des composants : du générateur de fiche au modèle contrôlé (et intégré), en une commande, sans refaire ce qui est à jour.

    outils/.venv/Scripts/python.exe outils/modeles/fabriquer.py etat
    outils/.venv/Scripts/python.exe outils/modeles/fabriquer.py <fiche.json | nom de fiche | clé du registre | tout> [...]
            [--apercu captures/<date>_<sujet>] [--finesse 1|2|tout] [--force] [--taches N] [--sans-generer]
            [--integrer] [--chaine] [--verifier]

Ce que la commande enchaîne, pour chaque fiche demandée :
  1. générateur : les scripts de specs/generateurs/ sont lancés dans une copie temporaire de specs/ ; une fiche qui n'est plus celle
     que son générateur écrit est réécrite (--sans-generer : seulement signalée) ;
  2. construction : faire_composant.py pour chaque finesse (1 : fichier autonome ; 2 : site, sauf « finesse_site »: 1 au registre),
     un Blender par tâche, --taches en parallèle. Une finesse déjà construite depuis la même fiche, les mêmes scripts et la même
     table des matières n'est pas refaite (empreinte <nom>_empreinte.json à côté du GLB) ; --force refait tout ;
  3. aperçus (--apercu) : rendus Cycles de la finesse 1, puis une planche planche_<nom>.png qui les réunit (à regarder en premier).
     Plusieurs fiches : un sous-dossier par fiche ;
  4. --integrer : integrer_composant.py pour chaque clé du registre qui cite la fiche, avec les choix déjà au registre (famille,
     niveau, site seul, repli, finesse du site). Une fiche encore hors du registre s'intègre une première fois à la main
     (integrer_composant.py : --cle, --famille sont des décisions) ;
  5. --chaine : realiser_glb.py pour toutes les clés touchées, puis faire_atelier_glb.py pour les deux qualités, une seule fois, puis
     auditer_modeles.py (le relevé docs/AUDIT_MODELES_3D.md cite chaque GLB : test_verif_audit le contrôle) ;
  6. --verifier : outils/verifier.py.
Rien n'est intégré ni vérifié si le contrôle d'un composant du registre échoue (l'échec d'une fiche d'essai, hors du registre, est
rapporté sans bloquer les autres). Code de sortie : 0 si tout est vert, 1 sinon.

« etat » ne construit rien : pour chaque fiche, son générateur (à jour ou non), ses deux finesses (à jour, à refaire, absente, contrôle
en échec), ses clés au registre et si la chaîne (glb/interieurs/proceduraux*/) a bien la dernière construction.
"""
import argparse
import concurrent.futures
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(os.path.dirname(ICI))
SPECS = os.path.join(ICI, 'specs')
REGISTRE = os.path.join(ICI, 'organes_atelier.json')
SORTIES = {1: os.path.join(RACINE, 'glb', 'interieurs', 'composants'), 2: os.path.join(RACINE, 'glb', 'interieurs', 'composants_site')}
CHAINE = {1: os.path.join(RACINE, 'glb', 'interieurs', 'proceduraux'), 2: os.path.join(RACINE, 'glb', 'interieurs', 'proceduraux_site')}
# Ce dont dépend un modèle, en plus de sa fiche et de la table des matières : le constructeur et le contrôle. apercu.py n'y est pas (les
# aperçus ont leur propre règle : la planche doit être plus récente que le GLB).
CODE = ('faire_composant.py', 'controler_composant.py', 'visserie.py', 'glbio.py', 'blender/depuis_spec.py', 'blender/meca_blender.py',
        'blender/spec_composant.py', 'blender/denture_s.py', 'blender/circuit.py', 'blender/police_trait.json')
ORDRE_VUES = ('sortie', 'entree', 'eclate', 'ecorche', 'coupe')


def rel(chemin):
    try:
        return os.path.relpath(chemin, RACINE).replace(os.sep, '/')
    except ValueError:                                       # Windows : l'interpréteur et le dépôt sur deux disques
        return chemin.replace(os.sep, '/')


def sha(chemin):
    h = hashlib.sha256()
    with open(chemin, 'rb') as f:
        for bloc in iter(lambda: f.read(1 << 20), b''):
            h.update(bloc)
    return h.hexdigest()


def lire_json(chemin):
    with open(chemin, encoding='utf-8') as f:
        return json.load(f)


def identite(chemin):
    """(nom des fichiers, clé de l'organe) d'une fiche."""
    i = lire_json(chemin)['identite']
    return i['nom'], i['cle']


# ---------------------------------------------------------------------------------------------------------------- générateurs

def generateurs(specs=SPECS):
    """{fiche.json: {'generateur': script, 'a_jour': bool, 'texte': contenu écrit par le générateur}}.
    Les générateurs écrivent à côté d'eux (specs/ = dossier parent du script) : on les lance dans une copie temporaire de specs/, l'un après
    l'autre, et on relève les fiches que chacun réécrit. Rien n'est touché dans le dépôt."""
    G = {}
    with tempfile.TemporaryDirectory() as t:
        copie = os.path.join(t, 'specs')
        shutil.copytree(specs, copie, ignore=shutil.ignore_patterns('__pycache__'))
        gen = os.path.join(copie, 'generateurs')
        env = dict(os.environ, PYTHONIOENCODING='utf-8', PYTHONDONTWRITEBYTECODE='1')
        fiches = lambda: {f: os.stat(os.path.join(copie, f)).st_mtime_ns for f in os.listdir(copie) if f.endswith('.json')}
        for g in sorted(f for f in os.listdir(gen) if f.endswith('.py')) if os.path.isdir(gen) else ():
            avant = fiches()
            r = subprocess.run([sys.executable, os.path.join(gen, g)], capture_output=True, text=True, encoding='utf-8', errors='replace',
                               env=env, cwd=t)
            if r.returncode:
                raise SystemExit(f'générateur {g} en échec :\n' + (r.stdout + r.stderr)[-2000:])
            for f, m in fiches().items():
                if avant.get(f) != m:
                    with open(os.path.join(copie, f), encoding='utf-8', newline='') as h:
                        texte = h.read()
                    vrai = os.path.join(specs, f)
                    actuel = None
                    if os.path.exists(vrai):
                        with open(vrai, encoding='utf-8', newline='') as h:
                            actuel = h.read()
                    G[f] = {'generateur': g, 'a_jour': actuel == texte, 'texte': texte}
    return G


def regenerer(G, fiches, specs=SPECS):
    """Réécrit les fiches demandées qui ne sont plus celles de leur générateur ; rend leurs noms."""
    faites = []
    for f in fiches:
        g = G.get(os.path.basename(f))
        if g and not g['a_jour']:
            with open(os.path.join(specs, os.path.basename(f)), 'w', encoding='utf-8', newline='') as h:
                h.write(g['texte'])
            g['a_jour'] = True
            faites.append(os.path.basename(f))
    return faites


# ----------------------------------------------------------------------------------------------------------------- empreintes

_MAT = None


def matieres():
    global _MAT
    if _MAT is None:
        sys.path.insert(0, ICI)
        from interieurs_proceduraux import MAT
        _MAT = json.dumps(MAT, sort_keys=True, ensure_ascii=False)
    return _MAT


def empreinte(fiche, finesse, code=None, mat=None):
    """Empreinte de tout ce qui fait le modèle : la fiche, la finesse, le constructeur, le contrôle, la table des matières."""
    h = hashlib.sha256()
    h.update(f'finesse {finesse}\n'.encode())
    for c in [fiche] + [os.path.join(ICI, *c.split('/')) for c in (CODE if code is None else code)]:
        with open(c, 'rb') as f:
            h.update(os.path.basename(c).encode() + b'\n' + f.read().replace(b'\r\n', b'\n') + b'\n')
    h.update((matieres() if mat is None else mat).encode())
    return h.hexdigest()


def chemins(fiche, finesse, sorties=SORTIES):
    nom = identite(fiche)[0]
    d = sorties[finesse]
    return os.path.join(d, nom + '_entier.glb'), os.path.join(d, nom + '_empreinte.json'), os.path.join(d, nom + '_controle.md')


def etat_finesse(fiche, finesse, sorties=SORTIES, **k):
    """'absente', 'a_refaire', 'ok' ou 'echec' (construite depuis cette fiche, contrôle en échec)."""
    glb, marque, _ = chemins(fiche, finesse, sorties)
    if not os.path.exists(glb):
        return 'absente'
    try:
        m = lire_json(marque)
    except (OSError, ValueError):
        return 'a_refaire'
    if m.get('entree') != empreinte(fiche, finesse, **k) or m.get('glb') != sha(glb):
        return 'a_refaire'
    return 'ok' if m.get('verdict') else 'echec'


def marquer(fiche, finesse, verdict, resume='', sorties=SORTIES, **k):
    glb, marque, _ = chemins(fiche, finesse, sorties)
    with open(marque, 'w', encoding='utf-8', newline='\n') as f:
        json.dump({'entree': empreinte(fiche, finesse, **k), 'glb': sha(glb), 'verdict': bool(verdict), 'resume': resume}, f,
                  ensure_ascii=False, indent=1)
        f.write('\n')


# ---------------------------------------------------------------------------------------------------------------- construction

def construire(fiche, finesse, apercu=None):
    """Lance faire_composant.py (un Blender) ; rend (verdict ou None si rien n'a été construit, résumé, lignes à montrer, durée)."""
    glb, marque, _ = chemins(fiche, finesse)
    avant = os.stat(glb).st_mtime_ns if os.path.exists(glb) else None
    t0 = time.time()
    cmd = [sys.executable, os.path.join(ICI, 'faire_composant.py'), fiche, '--finesse', str(finesse)] + (['--apercu', apercu] if apercu else [])
    r = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace', cwd=RACINE,
                       env=dict(os.environ, PYTHONIOENCODING='utf-8'))
    lignes = (r.stdout + r.stderr).splitlines()
    resume = next((l.strip() for l in reversed(lignes) if l.startswith(('contrôle :', 'fiche refusée'))), 'Blender a échoué')
    garder = [l for l in lignes if re.match(r'\s+(ERREUR|ÉCHEC|ATTENTION|attention)\b', l) or 'Traceback' in l]
    if not os.path.exists(glb) or (avant is not None and os.stat(glb).st_mtime_ns == avant):  # fiche refusée, Blender en échec : l'ancien GLB n'est pas celui de la fiche
        if os.path.exists(marque):
            os.remove(marque)
        return None, resume, garder or lignes[-25:], time.time() - t0
    marquer(fiche, finesse, r.returncode == 0, resume)
    return r.returncode == 0, resume, garder, time.time() - t0


def planche(dossier, cle, nom, colonnes=3, largeur=560):
    """Réunit les aperçus <cle>_*.png du dossier en une image planche_<nom>.png ; rend son chemin (None sans aperçu)."""
    from PIL import Image, ImageDraw, ImageFont
    rang = lambda f: (ORDRE_VUES.index(f[len(cle) + 1:-4]) if f[len(cle) + 1:-4] in ORDRE_VUES else len(ORDRE_VUES), f)
    vues = sorted((f for f in os.listdir(dossier) if f.startswith(cle + '_') and f.endswith('.png')), key=rang)
    if not vues:
        return None
    try:
        police = ImageFont.load_default(size=22)
    except TypeError:                                                                 # Pillow d'avant 10.1
        police = ImageFont.load_default()
    haut, bande, marge = int(largeur * 0.75), 34, 10
    colonnes = min(colonnes, len(vues))
    lignes = -(-len(vues) // colonnes)
    P = Image.new('RGB', (marge + colonnes * (largeur + marge), marge + lignes * (haut + bande + marge)), (246, 244, 240))
    d = ImageDraw.Draw(P)
    for i, f in enumerate(vues):
        with Image.open(os.path.join(dossier, f)) as im:
            im = im.convert('RGB')
            im.thumbnail((largeur, haut), Image.LANCZOS)
            x = marge + (i % colonnes) * (largeur + marge)
            y = marge + (i // colonnes) * (haut + bande + marge)
            P.paste(im, (x + (largeur - im.width) // 2, y + (haut - im.height) // 2))
        d.text((x + 4, y + haut + 4), f[len(cle) + 1:-4].replace('_', ' '), fill=(40, 40, 40), font=police)
    sortie = os.path.join(dossier, f'planche_{nom}.png')
    P.save(sortie, optimize=True)
    return sortie


def apercus_a_jour(dossier, nom, glb):
    p = os.path.join(dossier, f'planche_{nom}.png')
    return os.path.exists(p) and os.path.exists(glb) and os.path.getmtime(p) >= os.path.getmtime(glb)


# -------------------------------------------------------------------------------------------------------------------- registre

def cles_registre(R=None):
    """{fiche (chemin relatif à la racine): [clés du registre]}."""
    R = R or lire_json(REGISTRE)
    C = {}
    for k, e in R['organes'].items():
        if e.get('fiche'):
            C.setdefault(e['fiche'], []).append(k)
    return C


def finesses(fiche, choix, R):
    if choix in ('1', '2'):
        return (int(choix),)
    cles = cles_registre(R).get(rel(fiche), [])
    if choix is None and cles and all(R['organes'][k].get('finesse_site') == 1 for k in cles):
        return (1,)                                                                   # le site prend aussi la finesse 1 (petit organe)
    return (1, 2)


def resoudre(args, R=None, specs=SPECS):
    """Fiches désignées par un chemin, un nom de fiche, une clé du registre ou « tout »."""
    R = R or lire_json(REGISTRE)
    toutes = sorted(os.path.join(specs, f) for f in os.listdir(specs) if f.endswith('.json'))
    F = []
    for a in args:
        if a == 'tout':
            F += toutes
        elif os.path.isfile(a):
            F.append(os.path.abspath(a))
        elif os.path.isfile(os.path.join(specs, a if a.endswith('.json') else a + '.json')):
            F.append(os.path.join(specs, a if a.endswith('.json') else a + '.json'))
        elif R['organes'].get(a, {}).get('fiche'):
            F.append(os.path.join(RACINE, *R['organes'][a]['fiche'].split('/')))
        else:
            raise SystemExit(f'« {a} » : ni une fiche de {rel(specs)}/, ni une clé du registre qui a une fiche ('
                             + ', '.join(k for k, e in R['organes'].items() if e.get('fiche')) + ')')
    return list(dict.fromkeys(F))


# ------------------------------------------------------------------------------------------------------------------------ état

MOTS = {'ok': 'à jour', 'echec': 'ÉCHEC', 'a_refaire': 'à refaire', 'absente': 'absente'}


def etat():
    R = lire_json(REGISTRE)
    G = generateurs()
    C = cles_registre(R)
    lignes = []
    for f in resoudre(['tout'], R):
        nom = identite(f)[0]
        g = G.get(os.path.basename(f))
        cles = C.get(rel(f), [])
        fs = finesses(f, None, R)
        e = {n: etat_finesse(f, n) for n in fs}
        livre = '-'
        if cles:                                                                      # la chaîne a-t-elle la dernière construction ?
            ok = []
            for n in fs:
                src = chemins(f, n)[0]
                sh = sha(src) if os.path.exists(src) else None
                for k in cles:
                    dst = os.path.join(CHAINE[n], R['organes'][k]['fichier'])
                    ok.append(sh is not None and os.path.exists(dst) and sh == sha(dst))
            livre = 'à jour' if all(ok) else 'en retard'
        lignes.append((nom, ('-' if not g else g['generateur'][:-3] + ('' if g['a_jour'] else ' : FICHE PÉRIMÉE')), MOTS[e[1]],
                       MOTS[e[2]] if 2 in e else 'finesse 1', ', '.join(cles) or '-', livre))
    titres = ('fiche', 'générateur', 'finesse 1', 'finesse 2 (site)', 'clés du registre', 'chaîne')
    L = [max(len(str(x[i])) for x in lignes + [titres]) for i in range(len(titres))]
    for x in [titres] + lignes:
        print('  '.join(str(v).ljust(L[i]) for i, v in enumerate(x)).rstrip())
    reste = [x[0] for x in lignes if 'PÉRIMÉE' in x[1] or x[2] != 'à jour' or x[3] not in ('à jour', 'finesse 1') or x[5] == 'en retard']
    print(f'\n{len(lignes)} fiches, {len(lignes) - len(reste)} entièrement à jour' + (f' ; à voir : {", ".join(reste)}' if reste else ''))
    return 0


# ------------------------------------------------------------------------------------------------------------------- principal

def lancer(cmd):
    print('$', ' '.join(rel(c) if os.path.isabs(c) else c for c in cmd), flush=True)
    t0 = time.time()
    code = subprocess.run(cmd, cwd=RACINE).returncode
    print(f'  [{time.time() - t0:.0f} s' + (f', code {code}]' if code else ']'), flush=True)
    return code


def principal(argv=None):
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    ap = argparse.ArgumentParser(description='Du générateur de fiche au composant contrôlé et intégré, sans refaire ce qui est à jour.')
    ap.add_argument('quoi', nargs='+', help='etat, tout, ou des fiches (chemin, nom de fiche, clé du registre)')
    ap.add_argument('--apercu', help='dossier des aperçus Cycles et de la planche (captures/<date>_<sujet>)')
    ap.add_argument('--finesse', choices=('1', '2', 'tout'), help='par défaut : les deux, sauf « finesse_site »: 1 au registre')
    ap.add_argument('--force', action='store_true', help='reconstruire même ce qui est à jour')
    ap.add_argument('--taches', type=int, default=3, help='constructions Blender en parallèle (3 par défaut)')
    ap.add_argument('--sans-generer', action='store_true', help='ne pas réécrire une fiche que son générateur ne donne plus')
    ap.add_argument('--integrer', action='store_true', help='réintégrer les clés du registre qui citent ces fiches')
    ap.add_argument('--chaine', action='store_true', help='avec --integrer : realiser_glb.py puis faire_atelier_glb.py (deux qualités)')
    ap.add_argument('--verifier', action='store_true', help='finir par outils/verifier.py')
    a = ap.parse_args(argv)
    if a.quoi == ['etat']:
        return etat()
    debut = time.time()
    R = lire_json(REGISTRE)
    fiches = resoudre(a.quoi, R)

    # 1. générateurs
    G = generateurs()
    perimees = [os.path.basename(f) for f in fiches if G.get(os.path.basename(f)) and not G[os.path.basename(f)]['a_jour']]
    if perimees and a.sans_generer:
        print('fiches qui ne sont plus celles de leur générateur (non réécrites) : ' + ', '.join(perimees))
    else:
        for f in regenerer(G, fiches):
            print(f'fiche réécrite par {G[f]["generateur"]} : {f}')

    # 2. constructions à faire
    plusieurs = len(fiches) > 1
    dossier = lambda f: os.path.join(os.path.abspath(a.apercu), identite(f)[0]) if plusieurs else os.path.abspath(a.apercu)
    taches, verdicts = [], {}
    for f in fiches:
        for n in finesses(f, a.finesse, R):
            e = etat_finesse(f, n)
            vues = dossier(f) if a.apercu and n == 1 else None
            if a.force or e in ('absente', 'a_refaire') or (vues and not apercus_a_jour(vues, identite(f)[0], chemins(f, 1)[0])):
                taches.append((f, n, vues))
            else:
                verdicts[(f, n)] = (e == 'ok', 'déjà à jour' + ('' if e == 'ok' else ' : contrôle en échec, voir ' + rel(chemins(f, n)[2])))
    print(f'{len(fiches)} fiche(s) : {len(taches)} construction(s) à faire, {len(verdicts)} à jour', flush=True)

    # 3. un Blender par tâche, en parallèle
    if taches:
        matieres()                                                                    # charge la table avant les threads
    with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, a.taches)) as ex:
        futurs = {ex.submit(construire, f, n, vues): (f, n, vues) for f, n, vues in taches}
        for fut in concurrent.futures.as_completed(futurs):
            f, n, vues = futurs[fut]
            v, resume, lignes, duree = fut.result()
            verdicts[(f, n)] = (bool(v), resume)
            print(f'  {identite(f)[0]} (finesse {n}) : {resume} [{duree:.0f} s]')
            for l in lignes:
                print('     ', l.strip())
            if vues and v is not None:
                p = planche(vues, identite(f)[1], identite(f)[0])
                print(f'      planche : {rel(p)}' if p else '      (aucun aperçu rendu)')
            sys.stdout.flush()

    echecs = sorted({identite(f)[0] for (f, n), (v, _) in verdicts.items() if not v})
    print(f'\nconstruction : {"TOUT EST VERT" if not echecs else "ÉCHEC : " + ", ".join(echecs)} ({time.time() - debut:.0f} s)')
    for (f, n), (v, resume) in sorted(verdicts.items()):
        if not v and resume.startswith('déjà'):
            print(f'  {identite(f)[0]} (finesse {n}) : {resume}')
    # 4 à 6. intégration, chaîne, vérification : seul l'échec d'un composant de l'atelier (au registre) les arrête ; celui d'une fiche
    # d'essai, hors du registre, est rapporté (code 1) sans rien bloquer
    C = cles_registre(R)
    bloquants = sorted({identite(f)[0] for (f, n), (v, _) in verdicts.items() if not v and C.get(rel(f))})
    if bloquants and (a.integrer or a.verifier):
        print('rien n\'est intégré ni vérifié : ' + ', '.join(bloquants) + ' en échec')
    if bloquants or (echecs and not (a.integrer or a.verifier)):
        return 1
    code = 1 if echecs else 0
    if a.integrer:
        cles = []
        for f in fiches:
            if not C.get(rel(f)):
                print(f'  {identite(f)[0]} : hors du registre, à intégrer une première fois avec integrer_composant.py (--cle, --famille)')
            for k in C.get(rel(f), []):
                if lancer([sys.executable, os.path.join(ICI, 'integrer_composant.py'), f, '--cle', k]):
                    return 1
                cles.append(k)
        if a.chaine and cles:
            R = lire_json(REGISTRE)
            site = [k + '_site' for k in cles if os.path.exists(os.path.join(CHAINE[2], R['organes'][k]['fichier']))]
            for cmd in ([sys.executable, os.path.join(ICI, 'realiser_glb.py')] + cles + site, [sys.executable, os.path.join(ICI, 'faire_atelier_glb.py')],
                        [sys.executable, os.path.join(ICI, 'faire_atelier_glb.py'), '--qualite', 'site'], [sys.executable, os.path.join(ICI, 'auditer_modeles.py')]):
                if lancer(cmd):
                    return 1
    if a.verifier:
        py = ['py', '-3.12'] if shutil.which('py') else [shutil.which('python3') or sys.executable]
        code = lancer(py + [os.path.join(RACINE, 'outils', 'verifier.py')]) or code
    return 1 if code else 0


if __name__ == '__main__':
    sys.exit(principal())
