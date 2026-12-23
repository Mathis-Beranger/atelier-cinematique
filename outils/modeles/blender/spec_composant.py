"""Fiche de composant (format « fiche-composant/1 ») : lecture, validation, évaluation sûre des expressions, et résolution en un
plan numérique que depuis_spec.py construit dans Blender.

Pur Python (avec numpy) : le module se charge aussi bien dans Blender que dans outils/.venv (tests, contrôles, extraits
d'intégration). Le format est décrit dans docs/MODELISER_UN_COMPOSANT.md ; en bref, une fiche JSON porte :
  identite   : clé, nom de fichier, titre, fabricant, référence, type, demande d'origine ;
  sources    : documents (fabricant, article, brevet, norme) avec leur adresse, leur fichier ou, pour un manuel que le
               fabricant remet à ses clients sans le publier, son numéro de document (« document ») ;
  cotes      : {nom: {valeur | expr, unite, source + ou | deduite}} : toute grandeur a sa source ou sa justification ;
  groupes    : arbre des groupes (nœuds vides) et leur rôle ;
  pieces     : nom, groupe, matière (clé de MAT), rôle, animation (genre MECA_KIND), éclaté, fiche, et la construction :
               une forme de base puis des opérations (percer, unir, deformer, lisser), et ses exemplaires (copies
               placées ailleurs, nommées <nom>_2, <nom>_3… comme l'atelier les lit) ;
  rapports, integration, fiches, sous_ensembles, apercu, controle, budget, coherence.
Les expressions sont de l'arithmétique sur les noms de cotes (+ − × / // % **, fonctions math courantes) : elles sont lues
par l'arbre syntaxique de Python et évaluées nœud par nœud, jamais par eval().
"""
import ast
import json
import math
import operator
import os
import re
import sys

import numpy as np

try:
    import denture_s as ds                     # denture « S » du réducteur harmonique (numpy seul), même dossier
except ImportError:
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import denture_s as ds
import circuit as ci                           # cartes électroniques (numpy seul), même dossier

FORMAT = 'fiche-composant/1'
TAU = 2 * math.pi
DEBORD = 0.05            # mm : un outil de perçage dépasse les faces qu'il traverse (faces confondues : booléen incertain)
CORDE = 0.02             # mm : écart de corde des révolutions par défaut (segments ajustés au rayon)
# Finesse : 1 = fichier autonome (écart de corde CORDE ≈ 0,02 mm), 2 = site (segments doublés : écart de corde divisé par 4,
# ≈ 0,005 mm), comme n_() de blender/reducteur_harmonique.py. Les nombres de segments écrits dans la fiche sont multipliés par
# la finesse ; un cercle de moins de N_FORME côtés est une forme voulue (carré, hexagone) et reste tel quel.
FINESSES = (1, 2)
N_FORME = 12

NATURES = ('fabricant', 'article', 'brevet', 'norme')
# Genres d'animation : les valeurs de MECA_KIND dans src/inspecteur/meca.js (lues à chaque import : la liste suit l'atelier), plus
# « fixe » (pièce absente de la table). Repli si le fichier est introuvable ou illisible (le test vérifie que la lecture aboutit).
MECA_JS = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))),
                       'src', 'inspecteur', 'meca.js')
GENRES_REPLI = ('fixe', 'out', 'in', 'half', 'flex', 'cone', 'crank', 'disc', 'ring', 'cage', 'balls')


def genres_meca(chemin=MECA_JS):
    """(genres, origine) : les valeurs de MECA_KIND lues dans meca.js, ou GENRES_REPLI et l'origine « repli »."""
    try:
        with open(chemin, encoding='utf-8') as h:
            js = h.read()
    except OSError:
        return GENRES_REPLI, 'repli'
    m = re.search(r'const MECA_KIND\s*=\s*\{(.*?)\n\};', js, re.S)
    vals = sorted(set(re.findall(r":\s*'([a-z]+)'", m.group(1)))) if m else []
    if not vals:
        return GENRES_REPLI, 'repli'
    return tuple(['fixe'] + vals), chemin


GENRES, GENRES_ORIGINE = genres_meca()
CATS = ('struct', 'act', 'energie', 'intel', 'capteur')                       # fiches.js : INSP_CAT
UNITES = ('mm', 'deg', '-', 'kN', 'N', 'N·m', 'kg', 'g', 'µm', 'tr/min', 'mm³', 'g/cm³', 'kg/m', 'kg·m²', 'kg·m²/mm')
LITTERAUX_PERMIS = (0, 0.5, 1, 2, 90, 180, 360)  # facteurs et angles droits ; toute autre valeur géométrique doit être une cote

# ISO 261, pas gros : diamètre nominal -> pas (perçage avant taraudage = d − p)
PAS_ISO = {2: 0.4, 2.5: 0.45, 3: 0.5, 4: 0.7, 5: 0.8, 6: 1.0, 8: 1.25, 10: 1.5, 12: 1.75, 16: 2.0}
# ISO 4762, vis à tête cylindrique à six pans creux : d -> (dk, k, s)
ISO_4762 = {1.6: (3.0, 1.6, 1.5), 2: (3.8, 2.0, 1.5), 2.5: (4.5, 2.5, 2.0), 3: (5.5, 3.0, 2.5), 4: (7.0, 4.0, 3.0), 5: (8.5, 5.0, 4.0), 6: (10.0, 6.0, 5.0),
            8: (13.0, 8.0, 6.0), 10: (16.0, 10.0, 8.0), 12: (18.0, 12.0, 10.0)}
# ISO 4762 : profondeur minimale de l'empreinte (t)
CREUX_4762 = {1.6: 0.7, 2: 1.0, 2.5: 1.1, 3: 1.3, 4: 2.0, 5: 2.5, 6: 3.0, 8: 4.0, 10: 5.0, 12: 6.0}
# ISO 7045, vis à tête cylindrique bombée large, empreinte cruciforme H : d -> (dk, k, largeur m de l'empreinte en surface)
ISO_7045 = {1.6: (3.2, 1.3, 1.7), 2: (4.0, 1.6, 1.9), 2.5: (5.0, 2.1, 2.7), 3: (5.6, 2.4, 3.0), 4: (8.0, 3.1, 4.4), 5: (9.5, 3.7, 4.9)}


class ErreurFiche(ValueError):
    pass


# =====================================================================================================================
# Expressions
FONCTIONS = {'sqrt': math.sqrt, 'sin': math.sin, 'cos': math.cos, 'tan': math.tan, 'asin': math.asin, 'acos': math.acos,
             'atan': math.atan, 'atan2': math.atan2, 'hypot': math.hypot, 'radians': math.radians, 'degrees': math.degrees,
             'min': min, 'max': max, 'abs': abs, 'floor': math.floor, 'ceil': math.ceil, 'round': round}
CONSTANTES = {'pi': math.pi, 'tau': TAU}
LONGUEUR_MAX = 400


def _puissance(a, b):
    if abs(b) > 16 or abs(a) > 1e6:
        raise ErreurFiche(f'puissance hors limites : {a} ** {b}')
    return a ** b


_OPS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv,
        ast.Mod: operator.mod, ast.FloorDiv: operator.floordiv, ast.Pow: _puissance}


def _arbre(expr):
    if not isinstance(expr, str):
        raise ErreurFiche(f'expression attendue (texte ou nombre), pas {type(expr).__name__}')
    if len(expr) > LONGUEUR_MAX:
        raise ErreurFiche(f'expression trop longue ({len(expr)} caractères)')
    try:
        return ast.parse(expr.strip(), mode='eval').body
    except (SyntaxError, RecursionError, ValueError) as e:
        raise ErreurFiche(f'expression illisible « {expr} » : {getattr(e, "msg", e)}')


def _ev(n, env, expr):
    if isinstance(n, ast.Constant):
        if isinstance(n.value, bool) or not isinstance(n.value, (int, float)):
            raise ErreurFiche(f'constante interdite dans « {expr} » : {n.value!r}')
        return float(n.value)
    if isinstance(n, ast.Name):
        if n.id in env:
            return float(env[n.id])
        if n.id in CONSTANTES:
            return CONSTANTES[n.id]
        raise ErreurFiche(f'nom inconnu « {n.id} » dans « {expr} »')
    if isinstance(n, ast.UnaryOp) and isinstance(n.op, (ast.USub, ast.UAdd)):
        v = _ev(n.operand, env, expr)
        return -v if isinstance(n.op, ast.USub) else v
    if isinstance(n, ast.BinOp) and type(n.op) in _OPS:
        a, b = _ev(n.left, env, expr), _ev(n.right, env, expr)
        try:
            v = _OPS[type(n.op)](a, b)
        except ZeroDivisionError:
            raise ErreurFiche(f'division par zéro dans « {expr} »')
        except OverflowError:
            raise ErreurFiche(f'dépassement dans « {expr} »')
        if isinstance(v, complex) or not math.isfinite(v):
            raise ErreurFiche(f'résultat non réel dans « {expr} »')
        return float(v)
    if isinstance(n, ast.Call) and isinstance(n.func, ast.Name) and n.func.id in FONCTIONS and not n.keywords:
        args = [_ev(a, env, expr) for a in n.args]
        try:
            v = FONCTIONS[n.func.id](*args)
        except (ValueError, TypeError, OverflowError) as e:
            raise ErreurFiche(f'{n.func.id}() impossible dans « {expr} » : {e}')
        return float(v)
    raise ErreurFiche(f'élément interdit dans « {expr} » : {type(n).__name__}')


def evaluer(expr, env=None):
    """Valeur d'une expression (texte) ou d'un nombre ; env : {nom: valeur}. Seuls nombres, noms, + − * / // % **, parenthèses
    et les fonctions de FONCTIONS sont admis ; tout le reste (attributs, indices, appels libres, textes…) est refusé."""
    if isinstance(expr, bool):
        raise ErreurFiche('booléen à la place d’un nombre')
    if isinstance(expr, (int, float)):
        if not math.isfinite(expr):
            raise ErreurFiche('nombre non fini')
        return float(expr)
    return _ev(_arbre(expr), env or {}, expr)


def noms(expr):
    """Noms (de cotes) lus par une expression."""
    if isinstance(expr, (int, float)):
        return set()
    a = _arbre(expr)
    fonctions = {id(n.func) for n in ast.walk(a) if isinstance(n, ast.Call)}
    return {n.id for n in ast.walk(a) if isinstance(n, ast.Name) and n.id not in CONSTANTES and id(n) not in fonctions}


def litteraux(expr):
    """Nombres écrits en clair dans une expression (ou le nombre lui-même)."""
    if isinstance(expr, bool):
        return []
    if isinstance(expr, (int, float)):
        return [float(expr)]
    return [float(n.value) for n in ast.walk(_arbre(expr)) if isinstance(n, ast.Constant) and isinstance(n.value, (int, float))]


def nombre_fr(v, dec=3, significatifs=False):
    """3,5 · 0,62 · 95 (virgule décimale, zéros inutiles retirés). Avec `significatifs`, une petite valeur (inertie en kg·m²) garde
    3 chiffres significatifs (0,0000185) au lieu de s'arrondir à 0."""
    if significatifs and v and abs(v) < 0.5 * 10 ** -dec:
        dec = min(15, 2 - math.floor(math.log10(abs(v))))
    s = f'{v:.{dec}f}'
    s = s.rstrip('0').rstrip('.') if '.' in s else s   # 40 reste 40 (dec = 0)
    return ('−' + s[1:] if s.startswith('-') else s).replace('.', ',') if s not in ('-0', '') else '0'


# =====================================================================================================================
# Géométrie pure (2D)
def segments_auto(r, corde=CORDE, multiple=4, mini=12):
    """Nombre de segments d'une révolution de rayon r pour un écart de corde ≤ corde (mm)."""
    if r <= corde:
        return mini
    n = math.ceil(math.pi / math.acos(max(-1.0, 1 - corde / r)))
    return max(mini, int(math.ceil(n / multiple) * multiple))


def _arc(c, R, a0, a1, k):
    return [(c[0] + R * math.cos(a), c[1] + R * math.sin(a)) for a in np.linspace(a0, a1, k)]


def _coin(P0, P1, P2, opts, corde):
    """Coin P1 entre P0 et P2 : chanfrein (deux points à c du coin) ou congé (arc tangent de rayon R)."""
    u = np.subtract(P0, P1, dtype=float)
    v = np.subtract(P2, P1, dtype=float)
    lu, lv = np.hypot(*u), np.hypot(*v)
    if lu < 1e-12 or lv < 1e-12:
        raise ErreurFiche('coin sur deux points confondus')
    u, v = u / lu, v / lv
    if 'chanfrein' in opts:
        c = opts['chanfrein']
        if c <= 0 or c >= lu or c >= lv:
            raise ErreurFiche(f'chanfrein {c} trop grand pour les côtés ({lu:.3f}, {lv:.3f})')
        return [tuple(P1 + c * u), tuple(P1 + c * v)]
    R = opts['conge']
    th = math.acos(max(-1.0, min(1.0, float(u @ v))))            # angle intérieur du coin
    if th < 1e-6 or abs(th - math.pi) < 1e-6:
        raise ErreurFiche('congé sur un coin plat')
    t = R / math.tan(th / 2)
    if R <= 0 or t >= lu or t >= lv:
        raise ErreurFiche(f'congé R{R} trop grand pour les côtés ({lu:.3f}, {lv:.3f})')
    A, B = P1 + t * u, P1 + t * v
    bis = (u + v) / np.hypot(*(u + v))
    C = P1 + bis * (R / math.sin(th / 2))
    a0, a1 = math.atan2(*(A - C)[::-1]), math.atan2(*(B - C)[::-1])
    da = (a1 - a0 + math.pi) % TAU - math.pi                     # arc court
    k = max(2, math.ceil(abs(da) / (2 * math.acos(max(-1.0, 1 - corde / R)))) + 1) if R > corde else 2
    k = opts.get('pas') or k
    return _arc(C, R, a0, a0 + da, int(k))


def aire(P):
    P = np.asarray(P, float)
    return 0.5 * float(np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1]))


def _se_coupent(a, b, c, d):
    def o(p, q, r):
        return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
    d1, d2, d3, d4 = o(c, d, a), o(c, d, b), o(a, b, c), o(a, b, d)
    return ((d1 > 1e-12 and d2 < -1e-12) or (d1 < -1e-12 and d2 > 1e-12)) and ((d3 > 1e-12 and d4 < -1e-12) or (d3 < -1e-12 and d4 > 1e-12))


def auto_intersections(P):
    """Paires de côtés (non voisins) qui se croisent dans un contour fermé."""
    P = [tuple(p) for p in P]
    n, out = len(P), []
    for i in range(n):
        a, b = P[i], P[(i + 1) % n]
        for j in range(i + 2, n):
            if i == 0 and j == n - 1:
                continue
            if _se_coupent(a, b, P[j], P[(j + 1) % n]):
                out.append((i, j))
    return out


# =====================================================================================================================
# Transformations 4 × 4
def _rot(axe, a):
    c, s = math.cos(a), math.sin(a)
    M = np.eye(4)
    i, j = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[axe]
    M[i, i], M[i, j], M[j, i], M[j, j] = c, -s, s, c
    return M


def _tr(x, y, z):
    M = np.eye(4)
    M[:3, 3] = (x, y, z)
    return M


def onde_place(r, t, a, rn=None):
    """Place (x, y, β) du point (r, t) d'un anneau ovalisé d'une amplitude radiale a au grand axe (θ = 0, axe x). Avec rn :
    anneau à fibre neutre inextensible de rayon rn, même loi que meca_blender.anneau_souple et meca.js (w = a cos 2θ,
    v = −(a/2) sin 2θ, section tournée de β = (3a / 2rn) sin 2θ) ; sans rn : déplacement radial seul (pièce rigide ovale)."""
    c2, s2 = math.cos(2 * t), math.sin(2 * t)
    if rn is None:
        R = r + a * c2
        return R * math.cos(t), R * math.sin(t), 0.0
    b = 1.5 * a / rn * s2
    R, s = r + a * c2, -0.5 * a * s2 + (r - rn) * b
    return R * math.cos(t) - s * math.sin(t), R * math.sin(t) + s * math.cos(t), b


def appliquer(M, V):
    V = np.asarray(V, float)
    if M is None:
        return V
    M = np.asarray(M, float)
    return V @ M[:3, :3].T + M[:3, 3]


# =====================================================================================================================
# Fiche
_NOM = re.compile(r'^[A-Za-z_][A-Za-z0-9_]*$')
_FICHIER = re.compile(r'^[a-z0-9_]+$')
_PLACE = re.compile(r'\{([^{}]+)\}')
_IGNORES = ('note', 'notes', '_note', 'commentaire')


class Fiche:
    """Fiche lue, validée et résolue. erreurs : liste de textes (fiche refusée s'il y en a) ; avertissements : à relire.
    Après résolution : cotes {nom: valeur}, pieces [dict avec ops numériques], groupes, rapports, etc."""

    def __init__(self, data, matieres=None, chemin=None, finesse=1):
        self.data, self.chemin = data, chemin
        self.finesse = int(finesse)
        self.matieres = set(matieres) if matieres is not None else None
        self.erreurs, self.avertissements = [], []
        self.cotes, self.cotes_info = {}, {}
        self.sources = {}
        self.groupes, self.pieces = [], []
        self.coherence = []
        self.identite, self.cle, self.nom = {}, '', ''
        self._noms_groupes, self.noms_pieces, self.noms_objets = set(), [], []
        self.rapports, self.fiches, self.sous_ensembles, self.integration = {}, {}, [], {}
        self.apercu = {'facteur_eclate': 2.0, 'eclate_mm': {}, 'gros_plans': [], 'coupes': []}
        self.controle = {'tolerance': 0.05, 'boite': {}, 'mesures': [], 'contacts_serres': []}
        self._circuits = {}
        self.budget_total, self.budget_piece, self.budget_pieces = 150000, 40000, {}
        self.budget, self.corde = {}, CORDE
        if not isinstance(data, dict):
            self.erreurs.append('la fiche doit être un objet JSON')
            return
        if data.get('format') != FORMAT:
            self.erreurs.append(f'format : « {FORMAT} » attendu, lu « {data.get("format")} »')
        self.budget = data.get('budget', {}) or {}
        if self.finesse not in FINESSES:
            self.erreurs.append(f'finesse : {self.finesse} lue, {" ou ".join(map(str, FINESSES))} attendue')
            self.finesse = 1
        self.corde = self._reglage(self.budget.get('corde', CORDE), 'budget.corde')
        site = self.budget.get('site') or {}
        # site : « mini », le plus petit nombre de côtés d'un cercle (petits trous, billes, vis comprises), de près en 4K les pans s'y voient ; moitié pour la section d'un fil
        self.mini = int(site.get('mini', 0)) if self.finesse > 1 else 0
        if self.finesse > 1:            # site : corde propre (budget.site.corde) ou corde ÷ finesse² (segments × finesse)
            self.corde = self._reglage(site['corde'], 'budget.site.corde') if 'corde' in site else self.corde / self.finesse ** 2
        for etape in (self._identite, self._sources, self._cotes, self._groupes, self._pieces, self._rapports, self._coherence,
                      self._fiches, self._sous_ensembles, self._integration, self._apercu, self._controle, self._budget):
            try:
                etape()
            except ErreurFiche as e:
                self.erreurs.append(str(e))

    # ----- outils -----
    def _err(self, ou, msg):
        self.erreurs.append(f'{ou} : {msg}')

    def _warn(self, ou, msg):
        self.avertissements.append(f'{ou} : {msg}')

    def _reglage(self, x, ou):
        try:
            return evaluer(x, self.cotes)
        except ErreurFiche as e:
            self._err(ou, str(e))
            return 0.0

    def v(self, x, ou, geo=True):
        """Valeur d'une expression géométrique ; un nombre écrit en clair (hors LITTERAUX_PERMIS) est signalé."""
        try:
            val = evaluer(x, self.cotes)
        except ErreurFiche as e:
            raise ErreurFiche(f'{ou} : {e}')
        if geo:
            for c in litteraux(x):
                if not any(abs(abs(c) - p) < 1e-12 for p in LITTERAUX_PERMIS):
                    self._warn(ou, f'valeur écrite en clair {nombre_fr(c, 6)} : en faire une cote nommée (avec sa source ou « deduite »)')
        return val

    def texte(self, s, ou):
        """Texte avec des {expressions} remplacées par leur valeur (virgule décimale)."""
        if not isinstance(s, str):
            self._err(ou, 'texte attendu')
            return ''

        def rempl(m):
            try:
                return nombre_fr(evaluer(m.group(1), self.cotes))
            except ErreurFiche as e:
                self._err(ou, str(e))
                return m.group(0)
        return _PLACE.sub(rempl, s)

    def _cles(self, d, permises, ou, requises=()):
        if not isinstance(d, dict):
            raise ErreurFiche(f'{ou} : objet attendu')
        for k in d:
            if k not in permises and k not in _IGNORES:
                self._err(ou, f'clé inconnue « {k} » (permises : {", ".join(sorted(permises))})')
        for k in requises:
            if k not in d:
                self._err(ou, f'clé « {k} » manquante')

    # ----- identité et sources -----
    def _identite(self):
        d = self.data.get('identite')
        self._cles(d, {'cle', 'nom', 'titre', 'fabricant', 'reference', 'type', 'demande'}, 'identite',
                   ('cle', 'nom', 'titre', 'fabricant', 'reference', 'type'))
        self.identite = d
        if not _NOM.match(str(d.get('cle', ''))):
            self._err('identite.cle', 'identifiant JavaScript attendu (lettres, chiffres, _)')
        if not _FICHIER.match(str(d.get('nom', ''))):
            self._err('identite.nom', 'nom de fichier en minuscules, chiffres et _ attendu')
        self.cle, self.nom = d.get('cle', ''), d.get('nom', '')

    def _sources(self):
        L = self.data.get('sources')
        if not isinstance(L, list) or not L:
            raise ErreurFiche('sources : liste non vide attendue (documents du fabricant, articles, brevets, normes)')
        for i, s in enumerate(L):
            ou = f'sources[{i}]'
            self._cles(s, {'id', 'titre', 'editeur', 'nature', 'url', 'fichier', 'document', 'consulte', 'pages'}, ou,
                       ('id', 'titre', 'editeur', 'nature'))
            sid = s.get('id')
            if not sid or sid in self.sources:
                self._err(ou, f'identifiant absent ou en double : {sid!r}')
            if s.get('nature') not in NATURES:
                self._err(ou, f'nature « {s.get("nature")} » refusée : seulement {", ".join(NATURES)} (pas de photos, forums, sites grand public)')
            if 'url' in s and not str(s['url']).startswith(('https://', 'http://')):
                self._err(ou, 'adresse http(s) attendue')
            if 'document' in s:
                # manuel remis par le fabricant à ses clients : cité par son numéro, sans lien vers une copie tierce
                if s.get('nature') != 'fabricant':
                    self._err(ou, 'numéro de document (document) réservé à une source de nature « fabricant »')
                if not isinstance(s['document'], str) or len(s['document'].strip()) < 4:
                    self._err(ou, 'numéro de document du fabricant attendu (texte, 4 caractères au moins)')
            if 'url' not in s and 'fichier' not in s and 'document' not in s:
                self._err(ou, 'adresse (url), fichier ou numéro de document du fabricant attendu : la source doit pouvoir '
                              'être retrouvée')
            self.sources[sid] = s

    def _source_ou_deduite(self, d, ou, quoi='cote'):
        """Une grandeur cite sa source (id connu + emplacement) ou se déclare déduite (avec justification)."""
        if 'source' in d and 'deduite' in d:
            self._err(ou, f'{quoi} : « source » ou « deduite », pas les deux')
        elif 'source' in d:
            if d['source'] not in self.sources:
                self._err(ou, f'source inconnue « {d["source"]} »')
            if not str(d.get('ou', '')).strip():
                self._err(ou, f'{quoi} : préciser où dans la source (« ou » : page, tableau, figure, colonne)')
        elif 'deduite' in d:
            if len(str(d['deduite']).strip()) < 12:
                self._err(ou, f'{quoi} déduite : justification trop courte')
        else:
            self._err(ou, f'{quoi} sans source ni justification (« source » + « ou », ou « deduite »)')

    # ----- cotes -----
    def _cotes(self):
        C = self.data.get('cotes')
        if not isinstance(C, dict) or not C:
            raise ErreurFiche('cotes : objet non vide attendu')
        deps = {}
        for nom, d in C.items():
            ou = f'cotes.{nom}'
            if not _NOM.match(nom) or nom in FONCTIONS or nom in CONSTANTES:
                self._err(ou, 'nom de cote invalide (identifiant, hors noms de fonctions et pi, tau)')
                continue
            self._cles(d, {'valeur', 'expr', 'unite', 'source', 'ou', 'deduite'}, ou, ('unite',))
            if ('valeur' in d) == ('expr' in d):
                self._err(ou, '« valeur » (nombre) ou « expr » (expression), l’un des deux')
                continue
            if d.get('unite') not in UNITES:
                self._err(ou, f'unité « {d.get("unite")} » inconnue ({", ".join(UNITES)})')
            self._source_ou_deduite(d, ou)
            if 'valeur' in d:
                if isinstance(d['valeur'], bool) or not isinstance(d['valeur'], (int, float)):
                    self._err(ou, 'valeur : nombre attendu')
                    continue
                deps[nom] = set()
            else:
                try:
                    deps[nom] = noms(d['expr'])
                except ErreurFiche as e:
                    self._err(ou, str(e))
        # ordre de calcul : passes successives ; une cote en erreur n'arrête pas les autres
        for n, ds in deps.items():
            for m in sorted(ds - set(deps)):
                self._err(f'cotes.{n}', f'cote inconnue « {m} »')
        reste, ratees = {n for n in deps if deps[n] <= set(deps)}, set()
        while reste:
            prets = [n for n in reste if deps[n] <= set(self.cotes)]
            if not prets:
                break
            for n in prets:
                reste.discard(n)
                d = C[n]
                try:
                    self.cotes[n] = evaluer(d['valeur'] if 'valeur' in d else d['expr'], self.cotes)
                except ErreurFiche as e:
                    ratees.add(n)
                    self._err(f'cotes.{n}', str(e))
        for n in sorted(reste):
            bloquees = sorted(m for m in deps[n] if m not in self.cotes)
            if any(m in ratees for m in bloquees):
                self._err(f'cotes.{n}', f'dépend de cotes en erreur : {", ".join(bloquees)}')
            else:
                self._err(f'cotes.{n}', f'dépendance circulaire avec {", ".join(bloquees)}')
        self.cotes_info = {n: C[n] for n in deps if n in self.cotes}

    # ----- groupes -----
    def _groupes(self):
        L = self.data.get('groupes')
        if not isinstance(L, list) or not L:
            raise ErreurFiche('groupes : liste non vide attendue (le premier est la racine de l’organe)')
        vus = {}
        for i, g in enumerate(L):
            ou = f'groupes[{i}]'
            self._cles(g, {'nom', 'parent', 'role'}, ou, ('nom', 'role'))
            n, p = g.get('nom'), g.get('parent')
            if not n or not _NOM.match(n) or n in vus or n == 'racine':
                self._err(ou, f'nom de groupe invalide ou en double : {n!r}')
                continue
            if p is not None and p not in vus:
                self._err(ou, f'parent « {p} » inconnu (déclarer les parents avant leurs enfants)')
            vus[n] = g
            self.groupes.append({'nom': n, 'parent': p, 'role': self.texte(g.get('role', ''), ou + '.role')})
        self._noms_groupes = set(vus)

    # ----- pièces -----
    def _pieces(self):
        L = self.data.get('pieces')
        if not isinstance(L, list) or not L:
            raise ErreurFiche('pieces : liste non vide attendue')
        vus = set()
        for i, p in enumerate(L):
            ou = f'pieces[{i}]'
            self._cles(p, {'nom', 'groupe', 'matiere', 'matiere_source', 'role', 'animation', 'eclate', 'fiche', 'carter',
                           'detail', 'construction', 'exemplaires'}, ou, ('nom', 'groupe', 'matiere', 'matiere_source', 'role', 'construction'))
            nom = p.get('nom', '')
            ou = f'pieces[{i}] ({nom})'
            if not _NOM.match(nom) or nom in vus or nom in getattr(self, '_noms_groupes', ()):
                self._err(ou, 'nom de pièce invalide ou en double (pièces et groupes ont des noms uniques)')
            if re.search(r'_\d+$', nom):
                self._err(ou, 'un nom de pièce ne finit pas par _<chiffres> (l’atelier y lit un numéro d’exemplaire : '
                              'déclarer la copie dans « exemplaires » de la pièce d’origine)')
            vus.add(nom)
            if p.get('groupe') not in getattr(self, '_noms_groupes', ()):
                self._err(ou, f'groupe « {p.get("groupe")} » inconnu')
            if self.matieres is not None and p.get('matiere') not in self.matieres:
                self._err(ou, f'matière « {p.get("matiere")} » inconnue de MAT (interieurs_proceduraux.py)')
            ms = p.get('matiere_source')
            if isinstance(ms, dict):
                self._cles(ms, {'source', 'ou', 'deduite'}, ou + '.matiere_source')
                self._source_ou_deduite(ms, ou + '.matiere_source', 'matière')
            if str(p.get('matiere')).startswith('graisse') and not (isinstance(ms, dict) and 'source' in ms):
                self._err(ou, 'graisse : sa quantité et ses emplacements suivent le document du fabricant (manuel de '
                              'lubrification) : matiere_source.source obligatoire, pas de « deduite »')
            anim = p.get('animation', 'fixe')
            if anim not in GENRES:
                self._err(ou, f'animation « {anim} » inconnue ({", ".join(GENRES)} : MECA_KIND de meca.js)')
            ecl = p.get('eclate')
            if ecl is not None and ecl != 'z' and not (isinstance(ecl, list) and 1 <= len(ecl) <= 2):
                self._err(ou, 'eclate : [axial] ou [axial, radial] (unités u de l’organe), ou "z"')
            piece = {'nom': nom, 'groupe': p.get('groupe'), 'matiere': p.get('matiere'), 'role': self.texte(p.get('role', ''), ou + '.role'),
                     'animation': anim, 'eclate': None, 'fiche': p.get('fiche'), 'carter': bool(p.get('carter')),
                     'detail': bool(p.get('detail')), 'ops': [], 'exemplaires': []}
            if isinstance(ecl, list):
                try:
                    piece['eclate'] = [evaluer(x, self.cotes) for x in ecl]
                except ErreurFiche as e:
                    self._err(ou + '.eclate', str(e))
            elif ecl == 'z':
                piece['eclate'] = 'z'
            ex = p.get('exemplaires') or []
            if not isinstance(ex, list):
                self._err(ou, 'exemplaires : liste de {groupe, rotation, translation, echelle} attendue')
                ex = []
            for k, e in enumerate(ex):
                oe = f'{ou}.exemplaires[{k}]'
                try:
                    if not isinstance(e, dict):
                        raise ErreurFiche(f'{oe} : objet attendu')
                    g = e.get('groupe', piece['groupe'])
                    if g not in getattr(self, '_noms_groupes', ()):
                        self._err(oe, f'groupe « {g} » inconnu')
                    mx = e.get('matiere', piece['matiere'])        # matière propre de la copie (aimants nord / sud alternés)
                    if self.matieres is not None and mx not in self.matieres:
                        self._err(oe, f'matière « {mx} » inconnue de MAT (interieurs_proceduraux.py)')
                    piece['exemplaires'].append({'nom': f'{nom}_{k + 2}', 'groupe': g, 'matiere': mx,
                                                 'M': self._transfo(e, oe, ('groupe', 'matiere')).tolist()})
                except ErreurFiche as x:
                    self.erreurs.append(str(x))
            C = p.get('construction')
            if not isinstance(C, list) or not C:
                self._err(ou, 'construction : liste non vide attendue (une forme de base, puis des opérations)')
            else:
                for j, op in enumerate(C):
                    try:
                        piece['ops'].append(self._op(op, f'{ou}.construction[{j}]', base=(j == 0)))
                    except ErreurFiche as e:
                        self.erreurs.append(str(e))
            self.pieces.append(piece)
        self.noms_pieces = [p['nom'] for p in self.pieces]
        self.noms_objets = [o['nom'] for o in self.objets()]
        prises = set(self.noms_pieces) | set(getattr(self, '_noms_groupes', ()))
        for p in self.pieces:
            for e in p['exemplaires']:
                if e['nom'] in prises:
                    self._err(f'pieces ({p["nom"]}).exemplaires', f'« {e["nom"]} » est déjà le nom d’une pièce ou d’un groupe')

    # ----- opérations -----
    def _op(self, op, ou, base):
        if not isinstance(op, dict):
            raise ErreurFiche(f'{ou} : objet attendu')
        cles = [k for k in op if k not in _IGNORES]
        if base:
            if len(cles) == 1 and cles[0] in ('vis_iso4762', 'vis_iso7045'):
                return self._vis(cles[0], op[cles[0]], ou + '.' + cles[0])
            return {'op': 'forme', 'forme': self.forme(op, ou)}
        if len(cles) != 1 and not (len(cles) == 2 and 'solveur' in cles):
            raise ErreurFiche(f'{ou} : une opération par élément (percer, unir, deformer, lisser)')
        k = [c for c in cles if c != 'solveur'][0]
        solveur = op.get('solveur', 'EXACT')
        if solveur not in ('EXACT', 'MANIFOLD', 'FAST', 'FLOAT'):
            raise ErreurFiche(f'{ou} : solveur « {solveur} » inconnu (EXACT, MANIFOLD, FAST)')
        solveur = 'FAST' if solveur == 'FLOAT' else solveur        # ancien nom du solveur rapide (Blender 4.5 : FAST)
        if k in ('percer', 'unir'):
            L = op[k] if isinstance(op[k], list) else [op[k]]
            return {'op': k, 'formes': [self.forme(f, f'{ou}.{k}[{i}]') for i, f in enumerate(L)], 'solveur': solveur}
        if k == 'deformer':
            d = op[k]
            self._cles(d, {'d', 'rmin', 'rmax', 'poids_z', 'rn'}, ou + '.deformer', ('d',))
            r = {'op': 'deformer', 'd': self.v(d['d'], ou + '.deformer.d')}
            if 'rmin' in d or 'rmax' in d:
                if 'rmax' not in d:
                    raise ErreurFiche(f'{ou}.deformer : « rmax » avec « rmin » (bande de rayons déformée)')
                r['rmin'], r['rmax'] = self.v(d.get('rmin', 0), ou + '.deformer.rmin'), self.v(d['rmax'], ou + '.deformer.rmax')
            if 'poids_z' in d:
                r['poids_z'] = [self.v(x, ou + '.deformer.poids_z') for x in d['poids_z']]
            if 'rn' in d:                           # anneau à fibre neutre inextensible (meca_blender.anneau_souple), lu par meca.js
                r['rn'] = self.v(d['rn'], ou + '.deformer.rn')
                if r['rn'] <= 0:
                    raise ErreurFiche(f'{ou}.deformer : rn > 0 (rayon de la fibre neutre, mm)')
            return r
        if k == 'lisser':
            self._cles(op[k], {'angle'}, ou + '.lisser')
            return {'op': 'lisser', 'angle': evaluer(op[k].get('angle', 30), {})}
        raise ErreurFiche(f'{ou} : opération « {k} » inconnue (percer, unir, deformer, lisser)')

    def _vis(self, norme, d, ou):
        """Vis complètes (tête, empreinte, tige filetée), têtes en appui sur z_appui, tige vers « sens » ; « pose » {rotation, translation} : le tout est
        ensuite déplacé (vis d'un flanc)."""
        self._cles(d, {'d', 'L', 'z_appui', 'sens', 'cercle', 'centres', 'segments', 'filet', 'classe', 'dk', 'k', 'pose', 'partie'}, ou, ('d', 'L', 'z_appui'))
        sens = d.get('sens', 1)
        if sens not in (1, -1):
            raise ErreurFiche(f'{ou} : sens +1 (tige vers +z) ou −1')
        forme = self._f_vis({'norme': norme, **{a: x for a, x in d.items() if a in ('d', 'L', 'segments', 'filet', 'classe', 'dk', 'k', 'partie')}}, ou)
        dn = self.v(d['d'], ou + '.d')
        z, pose = self.v(d['z_appui'], ou + '.z_appui'), self._transfo(d['pose'], ou + '.pose') if 'pose' in d else np.eye(4)
        formes = []
        for i, (x, y) in enumerate(self._centres(d, ou)):         # chaque vis a fini de tourner où elle a pu : angle d'or, d'une vis à la suivante
            M = _tr(x, y, z) @ (_rot('x', math.pi) if sens < 0 else np.eye(4)) @ _rot('z', math.radians(137.508 * i + 11))
            formes.append(self._compose(forme, pose @ M))
        return {'op': norme, 'd': dn, 'L': self.v(d['L'], ou + '.L'), 'z_appui': z, 'sens': sens, 'centres': self._centres(d, ou),
                'forme': {'type': 'fusion', 'formes': formes, 'M': None}}

    def _f_vis(self, d, ou):
        """Une vis à l'origine : tête vers −z (dessous de tête en z = 0), tige vers +z. norme : vis_iso4762 (six pans creux) ou vis_iso7045 (bombée, cruciforme) ;
        filet : vrai par défaut à la finesse 2 (site) seulement ; classe : marquage de la tête (« 12.9 ») ; dk, k : cotes de tête mesurées.
        partie : « corps » (tête et noyau lisse, pour la pièce que lisent toutes les machines) ou « filets » (filet et marquage, pour une pièce de détail
        qui le recouvre) ; sans elle, la vis entière."""
        self._cles(d, {'norme', 'd', 'L', 'segments', 'filet', 'classe', 'dk', 'k', 'partie'}, ou, ('d', 'L'))
        dn, norme = self.v(d['d'], ou + '.d'), d.get('norme', 'vis_iso4762')
        table = {'vis_iso4762': ISO_4762, 'vis_iso7045': ISO_7045}.get(norme)
        if table is None:
            raise ErreurFiche(f'{ou} : norme vis_iso4762 ou vis_iso7045')
        if dn not in table:
            raise ErreurFiche(f'{ou} : M{nombre_fr(dn)} absent de la table {norme[4:7].upper()} {norme[7:]} ({", ".join(nombre_fr(k) for k in table)})')
        L, filet = self.v(d['L'], ou + '.L'), bool(d.get('filet', self.finesse > 1))
        dk, k = (self.v(d[a], f'{ou}.{a}') if a in d else table[dn][i] for i, a in enumerate(('dk', 'k')))
        n = self._n(d['segments']) if 'segments' in d else (12 if dn < 4 else 16) if self.finesse == 1 else (16 if dn < 4 else 24)
        n = self._tour(n)
        if L <= PAS_ISO.get(dn, 0.35):
            raise ErreurFiche(f'{ou} : L trop court')
        tete = tete_chc(dn, dk, k, filet) if norme == 'vis_iso4762' else tete_croix(dn, dk, k, table[dn][2], filet)
        p, partie = PAS_ISO.get(dn, 0.35), d.get('partie')
        if partie not in (None, 'corps', 'filets'):
            raise ErreurFiche(f'{ou} : partie corps ou filets')
        zf = max(3 * p if L > 4 * dn else p, L - 2 * dn - 12)
        if partie == 'corps':                                                     # noyau au diamètre du fond du filet, sous la pièce « filets »
            corps = [tete, tige_filetee(dn - 1.3 * p, p, -0.01 * k, L - 0.3 * p, n, False)]
        else:
            corps = ([tete] if partie is None else []) + [tige_filetee(dn, p, -0.01 * k if partie is None else 0, L, n, filet or partie == 'filets', z_filet=zf)]
        formes = [{'type': 'maillage', 'V': V.tolist(), 'F': F, 'M': None} for V, F in corps]
        if d.get('classe') and partie != 'corps' and (self.finesse > 1 or filet or partie == 'filets'):
            e = ISO_4762[dn][2] / math.sqrt(3) if norme == 'vis_iso4762' else dk / 4
            h = min(0.62 * (dk / 2 * 0.86 - e), 1.6)
            lettres, larg = texte_contours(str(d['classe']))
            M = _tr(0, 0, -k + 0.012) @ _rot('x', math.pi) @ _tr(-larg * h / 14, e + 0.52 * (dk / 2 * 0.9 - e) - h / 2, 0) @ np.diag([h / 7, h / 7, 1, 1])
            formes += [{'type': 'prisme', 'contours': [{'type': 'points', 'points': [list(p) for p in c]} for c in lettre],
                        'couches': [{'z': 0, 'chanfrein': None}, {'z': 0.05, 'chanfrein': None}], 'M': M.tolist()} for lettre in lettres]
        return {'type': 'fusion', 'formes': formes, 'M': None}

    def _f_filetage(self, d, ou):
        """Tige filetée {d, z [a, b], pas (ISO 261 par défaut), segments, filet} : goujon, axe fileté, embout."""
        self._cles(d, {'d', 'z', 'pas', 'segments', 'filet', 'centre'}, ou, ('d', 'z'))
        dn = self.v(d['d'], ou + '.d')
        z0, z1 = sorted(self.v(z, ou + '.z') for z in d['z'])
        pas = self.v(d['pas'], ou + '.pas') if 'pas' in d else PAS_ISO.get(dn, 0.35)
        n = self._tour(self._n(d['segments']) if 'segments' in d else 16 * self.finesse)
        V, F = tige_filetee(dn, pas, z0, z1, n, bool(d.get('filet', True)), z_filet=z0 + 0.6 * pas, chanfrein_bas=True)
        return self._place({'type': 'maillage', 'V': V.tolist(), 'F': F, 'M': None}, d, ou)

    def _centres(self, d, ou):
        if 'cercle' in d:
            c = d['cercle']
            self._cles(c, {'nombre', 'rayon', 'depart', 'pas'}, ou + '.cercle', ('nombre', 'rayon'))
            n = int(round(self.v(c['nombre'], ou + '.cercle.nombre')))
            R = self.v(c['rayon'], ou + '.cercle.rayon')
            a0 = math.radians(self.v(c.get('depart', 0), ou + '.cercle.depart'))
            pas = math.radians(self.v(c['pas'], ou + '.cercle.pas')) if 'pas' in c else TAU / max(n, 1)
            return [(R * math.cos(a0 + k * pas), R * math.sin(a0 + k * pas)) for k in range(n)]
        if 'centres' in d:
            return [(self.v(p[0], ou + '.centres'), self.v(p[1], ou + '.centres')) for p in d['centres']]
        raise ErreurFiche(f'{ou} : « cercle » ou « centres » attendu')

    # ----- formes -----
    def forme(self, f, ou):
        """Forme résolue : {'type': 'revolution' | 'prisme' | 'fusion', …, 'M': matrice 4 × 4 ou None}."""
        if not isinstance(f, dict):
            raise ErreurFiche(f'{ou} : forme attendue (objet)')
        cles = [k for k in f if k not in _IGNORES]
        if len(cles) != 1:
            raise ErreurFiche(f'{ou} : une forme par objet, lu {cles}')
        k = cles[0]
        meth = getattr(self, '_f_' + k, None)
        if meth is None:
            raise ErreurFiche(f'{ou} : forme « {k} » inconnue (revolution, prisme, galbe, abattu, cylindre, boite, hexagone, sphere, tore, helice, '
                              f'trou, taraudage, lamage, motif, transformer, fusion, graisse_denture, graisse_anneau, tube, texte, vis, filetage, circuit, bobine)')
        return meth(f[k], f'{ou}.{k}')

    def _n(self, n):
        """Nombre de segments écrit dans la fiche, à la finesse demandée (inchangé à 1)."""
        return int(n) * self.finesse

    def _tour(self, n, part=1):
        """Nombre de côtés d'un cercle, au moins budget.site.mini (÷ part) à la finesse 2 ; multiple de 4 : un cercle garde ses points sur les axes."""
        m = self.mini // part
        return n if n >= m else 4 * math.ceil(m / 4)

    def _segments(self, d, rmax, ou):
        s = d.get('segments', 'auto')
        if s == 'auto':
            return self._tour(segments_auto(rmax, self.corde))
        n = self._tour(self._n(evaluer(s, {})))
        if n < 3:
            raise ErreurFiche(f'{ou} : au moins 3 segments')
        return n

    def trace(self, pts, ou, corde=None):
        """Contour fermé [[a, b], [a, b, {chanfrein | conge}], {arc: …}, …] -> liste de points (2D)."""
        if not isinstance(pts, list) or len(pts) < 3:
            raise ErreurFiche(f'{ou} : au moins trois points')
        corde = corde or self.corde
        brut = []                      # (point, options) ; un arc donne une suite de points sans options
        for i, p in enumerate(pts):
            o = f'{ou}[{i}]'
            if isinstance(p, dict):
                self._cles(p, {'arc'}, o)
                a = p['arc']
                self._cles(a, {'centre', 'rayon', 'de', 'a', 'pas'}, o + '.arc', ('centre', 'rayon', 'de', 'a'))
                c = (self.v(a['centre'][0], o), self.v(a['centre'][1], o))
                R = self.v(a['rayon'], o + '.rayon')
                a0, a1 = math.radians(self.v(a['de'], o + '.de')), math.radians(self.v(a['a'], o + '.a'))
                k = self._n(a['pas']) if 'pas' in a else max(2, math.ceil(abs(a1 - a0) / (2 * math.acos(max(-1.0, 1 - corde / R)))) + 1)
                brut += [(q, None) for q in _arc(c, R, a0, a1, k)]
            elif isinstance(p, list) and len(p) in (2, 3):
                q = (self.v(p[0], o), self.v(p[1], o))
                opts = None
                if len(p) == 3:
                    self._cles(p[2], {'chanfrein', 'conge', 'pas'}, o)
                    opts = {k: (self.v(x, o + '.' + k) if k != 'pas' else self._n(x)) for k, x in p[2].items() if k not in _IGNORES}
                    if ('chanfrein' in opts) == ('conge' in opts):
                        raise ErreurFiche(f'{o} : « chanfrein » ou « conge »')
                brut.append((q, opts))
            else:
                raise ErreurFiche(f'{o} : point [a, b], [a, b, {{chanfrein|conge}}] ou {{arc}} attendu')
        # points confondus consécutifs retirés
        net = []
        for q, o in brut:
            if net and math.dist(net[-1][0], q) < 1e-9:
                if o:
                    net[-1] = (q, o)
                continue
            net.append((q, o))
        if math.dist(net[0][0], net[-1][0]) < 1e-9:
            net.pop()
        out = []
        n = len(net)
        for i, (q, o) in enumerate(net):
            if o:
                try:
                    out += _coin(np.array(net[i - 1][0]), np.array(q), np.array(net[(i + 1) % n][0]), o, corde)
                except ErreurFiche as e:
                    raise ErreurFiche(f'{ou} : point {i} : {e}')
            else:
                out.append(q)
        X = auto_intersections(out)
        if X:
            raise ErreurFiche(f'{ou} : le contour se recoupe (côtés {X[0][0]} et {X[0][1]})')
        if abs(aire(out)) < 1e-9:
            raise ErreurFiche(f'{ou} : contour d’aire nulle')
        return out

    def _f_revolution(self, d, ou):
        self._cles(d, {'profil', 'segments', 'depart'}, ou, ('profil',))
        P = self.trace(d['profil'], ou + '.profil')
        if min(p[0] for p in P) < -1e-9:
            raise ErreurFiche(f'{ou} : rayon négatif dans le profil')
        P = [(max(0.0, r), z) for r, z in P]
        if aire(P) < 0:
            P = P[::-1]
        rmax = max(p[0] for p in P)
        return {'type': 'revolution', 'profil': P, 'segments': self._segments(d, rmax, ou),
                'depart': math.radians(self.v(d.get('depart', 0), ou + '.depart')), 'M': None}

    def _contour(self, c, ou):
        if not isinstance(c, dict) or len([k for k in c if k not in _IGNORES]) != 1:
            raise ErreurFiche(f'{ou} : contour attendu ({{"cercle"}}, {{"polygone"}}, {{"rectangle"}}, {{"developpante"}}, '
                              f'{{"denture_s"}}, {{"entoure"}}, {{"crantee"}}, {{"repete"}})')
        k = [x for x in c if x not in _IGNORES][0]
        d = c[k]
        if k == 'cercle':
            self._cles(d, {'r', 'n', 'ovale', 'centre'}, ou + '.cercle', ('r',))
            r = self.v(d['r'], ou + '.cercle.r')
            n = (int(d['n']) if int(d['n']) < N_FORME else self._tour(self._n(d['n']))) if 'n' in d else self._tour(segments_auto(r, self.corde))
            cx, cy = (self.v(d['centre'][0], ou), self.v(d['centre'][1], ou)) if 'centre' in d else (0.0, 0.0)
            ov = self.v(d.get('ovale', 0), ou + '.cercle.ovale')
            t = np.arange(n) * TAU / n
            rr = r + ov * np.cos(2 * t)
            return {'type': 'points', 'points': np.c_[cx + rr * np.cos(t), cy + rr * np.sin(t)].tolist()}
        if k == 'polygone':
            return {'type': 'points', 'points': [list(p) for p in self.trace(d, ou + '.polygone')]}
        if k == 'rectangle':
            self._cles(d, {'x', 'y'}, ou + '.rectangle', ('x', 'y'))
            x0, x1 = sorted(self.v(x, ou + '.rectangle.x') for x in d['x'])
            y0, y1 = sorted(self.v(y, ou + '.rectangle.y') for y in d['y'])
            return {'type': 'points', 'points': [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]}
        if k == 'developpante':
            self._cles(d, {'N', 'm', 'phase', 'add', 'ded', 'jeu', 'alpha', 'deform', 'nf', 'adoucir'}, ou + '.developpante', ('N', 'm'))
            r = {'type': 'developpante', 'N': int(round(self.v(d['N'], ou + '.N'))), 'm': self.v(d['m'], ou + '.m')}
            for a, defaut in (('phase', 0), ('add', 1.0), ('ded', 1.25), ('jeu', 0), ('deform', 0)):
                r[a] = self.v(d.get(a, defaut), f'{ou}.{a}') if a in d else float(defaut)
            r['alpha'] = math.radians(self.v(d['alpha'], ou + '.alpha')) if 'alpha' in d else math.radians(20)
            r['nf'], r['adoucir'] = self._n(d.get('nf', 4)), int(d.get('adoucir', 1))
            if r['N'] < 8:
                raise ErreurFiche(f'{ou} : au moins 8 dents')
            return r
        if k == 'denture_s':
            N, m, cote, kw = self._denture_s(d, ou + '.denture_s', {'relief'})
            return {'type': 'points', 'points': ds.profil(N, m, cote, **kw).tolist()}
        if k == 'entoure':
            self._cles(d, {'cercles', 'n'}, ou + '.entoure', ('cercles',))
            C = d['cercles']
            if not (isinstance(C, list) and len(C) >= 2 and all(isinstance(c, list) and len(c) == 3 for c in C)):
                raise ErreurFiche(f'{ou}.entoure : au moins deux cercles [x, y, r]')
            C = [[self.v(x, ou + '.entoure.cercles') for x in c] for c in C]
            if any(c[2] <= 0 for c in C):
                raise ErreurFiche(f'{ou}.entoure : rayons > 0')
            return {'type': 'points', 'points': entourer(C, self._n(d['n']) if 'n' in d else None, self.corde).tolist()}
        if k == 'crantee':
            return {'type': 'points', 'points': self._crantee(d, ou + '.crantee').tolist()}
        if k == 'repete':
            return {'type': 'points', 'points': self._repete(d, ou + '.repete')}
        raise ErreurFiche(f'{ou} : contour « {k} » inconnu')

    def _repete(self, d, ou):
        """Contour d'un motif répété en tournant autour de l'axe : motif (points et arcs d'un polygone, une période), nombre, depart (°) :
        encoches d'un stator, six pans, moletage. Congés et chanfreins valent aussi à la jonction de deux périodes."""
        self._cles(d, {'motif', 'nombre', 'depart'}, ou, ('motif', 'nombre'))
        n, a0 = int(round(self.v(d['nombre'], ou + '.nombre'))), self.v(d.get('depart', 0), ou + '.depart')
        if n < 2 or not isinstance(d['motif'], list) or not d['motif']:
            raise ErreurFiche(f'{ou} : motif (liste de points) et nombre ≥ 2')
        v, L = lambda x: self.v(x, ou + '.motif'), []
        lus = [{'arc': {k: [v(x) for x in q] if k == 'centre' else q if k == 'pas' else v(q) for k, q in p['arc'].items()}} if isinstance(p, dict)
               else [v(p[0]), v(p[1])] + [{k: q if k == 'pas' else v(q) for k, q in o.items()} for o in p[2:]] for p in d['motif']]
        for i in range(n):
            a = a0 + 360 * i / n
            c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
            tour = lambda x, y: [c * x - s * y, s * x + c * y]
            for p in lus:
                if isinstance(p, dict):
                    q = p['arc']
                    L.append({'arc': dict(q, centre=tour(*q['centre']), de=q['de'] + a, a=q['a'] + a)})
                else:
                    L.append(tour(p[0], p[1]) + p[2:])
        k = len(self.avertissements)
        P = self.trace(L, ou)
        del self.avertissements[k:]                       # nombres déjà lus (et signalés) ci-dessus : ceux-ci sont calculés
        return [list(p) for p in P]

    def _crantee(self, d, ou):
        """Poulie ou courroie crantée : {cercles [[x, y, R primitif]…] (sens direct), dents, profil [[u, h]…] (une période, de
        u = −pas/2 à +pas/2, h = 0 aux deux bouts, h > 0 vers l'intérieur), decalage (ligne primitive → fond plat), angle (°),
        pas (nominal), poulie (indice du cercle : creux de cette poulie, calés sur les dents de la courroie)}."""
        self._cles(d, {'cercles', 'dents', 'profil', 'decalage', 'angle', 'pas', 'poulie'}, ou, ('cercles', 'dents', 'profil'))
        C = d['cercles']
        if not (isinstance(C, list) and C and all(isinstance(c, list) and len(c) == 3 for c in C)):
            raise ErreurFiche(f'{ou} : cercles [[x, y, R], …] attendus')
        C = [[self.v(x, ou + '.cercles') for x in c] for c in C]
        if any(c[2] <= 0 for c in C):
            raise ErreurFiche(f'{ou} : rayons primitifs > 0')
        Z = int(round(self.v(d['dents'], ou + '.dents')))
        prof = d['profil']
        if not (isinstance(prof, list) and len(prof) >= 3):
            raise ErreurFiche(f'{ou}.profil : au moins trois points [u, h]')
        u0, u1 = self.v(prof[0][0], ou + '.profil'), self.v(prof[-1][0], ou + '.profil')
        if not u1 > u0:
            raise ErreurFiche(f'{ou}.profil : u croissant attendu, de −pas/2 à +pas/2')
        # contour fermé par une semelle sous h = 0 (congés et chanfreins de trace), puis semelle retirée
        # semelle de 1 mm sous le fond plat (expressions du profil reprises)
        P = np.array(self.trace(list(prof) + [[prof[-1][0], -1], [prof[0][0], -1]], ou + '.profil'))
        if aire(P.tolist()) < 0:
            P = P[::-1]
        i0 = int(np.argmin(np.hypot(P[:, 0] - u0, P[:, 1])))
        P = np.roll(P, -i0, axis=0)
        if P[1, 1] < -1e-9:
            P = np.roll(P[::-1], 1, axis=0)
        i1 = int(np.argmin(np.hypot(P[:, 0] - u1, P[:, 1])))
        P = P[:i1 + 1]
        if P[:, 1].min() < -1e-9:
            raise ErreurFiche(f'{ou}.profil : h ≥ 0 attendu (h > 0 vers l’intérieur de la boucle)')
        try:
            Q = cranter(C, Z, P, self.v(d.get('decalage', 0), ou + '.decalage'),
                        math.radians(self.v(d.get('angle', 0), ou + '.angle')),
                        self.v(d['pas'], ou + '.pas') if 'pas' in d else None,
                        int(self.v(d['poulie'], ou + '.poulie')) if 'poulie' in d else None, self.corde)
        except ValueError as x:
            raise ErreurFiche(f'{ou} : {x}')
        X = recoupements(Q)
        if X:
            raise ErreurFiche(f'{ou} : le contour se recoupe (côtés {X[0][0]} et {X[0][1]}) : décalage ou dents trop grands')
        return Q

    def _denture_s(self, d, ou, en_plus=frozenset()):
        """Paramètres communs de denture_s.profil / denture_s.graisse : N, m, cote, puis jeu, fond, k, phase (radians, comme
        developpante) et les clés propres à l'appelant."""
        self._cles(d, {'N', 'm', 'cote', 'jeu', 'fond', 'k', 'phase'} | set(en_plus), ou, ('N', 'm', 'cote'))
        N, m = int(round(self.v(d['N'], ou + '.N'))), self.v(d['m'], ou + '.m')
        if d['cote'] not in ('ext', 'int'):
            raise ErreurFiche(f'{ou} : cote « ext » (dents vers l’extérieur : flexspline) ou « int » (creux de la couronne)')
        if N < 8 or m <= 0:
            raise ErreurFiche(f'{ou} : au moins 8 dents, module > 0')
        kw = {a: self.v(d[a], f'{ou}.{a}') for a in ({'jeu', 'fond', 'phase'} | set(en_plus)) if a in d}
        kw['k'] = self._n(d.get('k', 7))            # points par flanc (denture_s.profil, k = 7 par défaut)
        return N, m, d['cote'], kw

    def _f_prisme(self, d, ou):
        self._cles(d, {'contours', 'couches', 'axe'}, ou, ('contours', 'couches'))
        C = [self._contour(c, f'{ou}.contours[{i}]') for i, c in enumerate(d['contours'])]
        couches = []
        for i, c in enumerate(d['couches']):
            o = f'{ou}.couches[{i}]'
            self._cles(c, {'z', 'chanfrein_radial'}, o, ('z',))
            ch = None
            if 'chanfrein_radial' in c:
                q = c['chanfrein_radial']
                self._cles(q, {'c', 'rin', 'rout', 'vers_axe'}, o + '.chanfrein_radial', ('c', 'rin', 'rout'))
                ch = {'c': self.v(q['c'], o), 'rin': self.v(q['rin'], o), 'rout': self.v(q['rout'], o), 'vers_axe': bool(q.get('vers_axe', True))}
            couches.append({'z': self.v(c['z'], o + '.z'), 'chanfrein': ch})
        if len(couches) < 2 or any(couches[i + 1]['z'] <= couches[i]['z'] for i in range(len(couches) - 1)):
            raise ErreurFiche(f'{ou} : au moins deux couches, z croissants')
        axe = d.get('axe', 'z')
        if axe not in ('x', 'y', 'z'):
            raise ErreurFiche(f'{ou} : axe x, y ou z')
        # axe x : contour tracé dans le plan (y, z), couches le long de +x ; axe y : contour dans le plan (x, z), couches le long
        # de −y (rotations : l'orientation des faces est gardée)
        M = None if axe == 'z' else np.array([[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 1.0]]) if axe == 'x' else \
            np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1.0]])
        return {'type': 'prisme', 'contours': C, 'couches': couches, 'M': None if M is None else M.tolist()}

    def _f_cylindre(self, d, ou):
        self._cles(d, {'r', 'z', 'centre', 'segments'}, ou, ('r', 'z'))
        r = self.v(d['r'], ou + '.r')
        z0, z1 = sorted(self.v(z, ou + '.z') for z in d['z'])
        f = {'type': 'revolution', 'profil': [(0, z0), (r, z0), (r, z1), (0, z1)], 'segments': self._segments(d, r, ou), 'depart': 0.0, 'M': None}
        return self._place(f, d, ou)

    def _place(self, f, d, ou):
        if 'centre' in d:
            x, y = self.v(d['centre'][0], ou + '.centre'), self.v(d['centre'][1], ou + '.centre')
            f['M'] = _tr(x, y, 0).tolist()
        return f

    def _f_boite(self, d, ou):
        self._cles(d, {'x', 'y', 'z'}, ou, ('x', 'y', 'z'))
        z0, z1 = sorted(self.v(z, ou + '.z') for z in d['z'])
        c = self._contour({'rectangle': {'x': d['x'], 'y': d['y']}}, ou)
        return {'type': 'prisme', 'contours': [c], 'couches': [{'z': z0, 'chanfrein': None}, {'z': z1, 'chanfrein': None}], 'M': None}

    def _f_galbe(self, d, ou):
        """Corps de fonderie : enveloppe de cercles [[x, y, r]…] (comme « entoure »), décalée de dr à chaque hauteur ; couches [[z, dr]…] de bas en haut :
        dépouille, congé au pied, bourrelet du joint de moule, arêtes rondes."""
        self._cles(d, {'cercles', 'couches', 'n'}, ou, ('cercles', 'couches'))
        C = [[self.v(x, ou + '.cercles') for x in c] for c in d['cercles']]
        L = [[self.v(x, ou + '.couches') for x in c] for c in d['couches']]
        if len(L) < 2 or any(b[0] < a[0] - 1e-9 for a, b in zip(L, L[1:])) or min(c[2] for c in C) + min(q[1] for q in L) <= 0:
            raise ErreurFiche(f'{ou} : au moins deux couches, z croissants, rayons décalés > 0')
        P = entourer(C, self._n(d['n']) if 'n' in d else None, self.corde)
        c = [min(C, key=lambda k: abs(math.dist(k[:2], p) - k[2])) for p in P]                      # le cercle qui porte ce point : la normale est son rayon
        N = np.array([(p - np.array(k[:2])) / k[2] for p, k in zip(P, c)])
        R, m = [np.c_[P + dr * N, np.full(len(P), z)] for z, dr in L], P.mean(0)
        V, F = peau(R, [*m, L[0][0]], [*m, L[-1][0]])
        return {'type': 'maillage', 'V': V.tolist(), 'F': F, 'M': None}

    def _f_abattu(self, d, ou):
        """Bloc aux arêtes abattues : contour étoilé autour de l'origine, reculé de « retrait » à chaque hauteur ; couches [[z, retrait]…] de bas en haut.
        Chaque côté recule parallèlement à lui-même : les chanfreins sont plans."""
        self._cles(d, {'contour', 'couches'}, ou, ('contour', 'couches'))
        P = np.array(self._contour(d['contour'], ou + '.contour')['points'], float)
        P = P if aire(P.tolist()) > 0 else P[::-1]
        L = [[self.v(x, ou + '.couches') for x in c] for c in d['couches']]
        if len(L) < 2 or any(b[0] <= a[0] for a, b in zip(L, L[1:])):
            raise ErreurFiche(f'{ou} : au moins deux couches, z croissants')
        t = np.roll(P, -1, 0) - P
        n1 = np.c_[t[:, 1], -t[:, 0]] / np.hypot(*t.T)[:, None]                 # normale sortante du côté qui part de chaque point
        n0 = np.roll(n1, 1, 0)                                                 # celle du côté qui y arrive
        m = (n0 + n1) / (1 + (n0 * n1).sum(1))[:, None]                        # où se coupent les deux côtés reculés d'une unité
        V, F = peau([np.c_[P - r * m, np.full(len(P), z)] for z, r in L], [0, 0, L[0][0]], [0, 0, L[-1][0]])
        return {'type': 'maillage', 'V': V.tolist(), 'F': F, 'M': None}

    def _f_hexagone(self, d, ou):
        self._cles(d, {'s', 'z', 'centre', 'angle'}, ou, ('s', 'z'))
        R = self.v(d['s'], ou + '.s') / math.sqrt(3)
        a = math.radians(self.v(d.get('angle', 0), ou + '.angle'))
        z0, z1 = sorted(self.v(z, ou + '.z') for z in d['z'])
        pts = [[R * math.cos(a + k * TAU / 6), R * math.sin(a + k * TAU / 6)] for k in range(6)]
        return self._place({'type': 'prisme', 'contours': [{'type': 'points', 'points': pts}],
                            'couches': [{'z': z0, 'chanfrein': None}, {'z': z1, 'chanfrein': None}], 'M': None}, d, ou)

    def _f_sphere(self, d, ou):
        self._cles(d, {'r', 'centre', 'segments'}, ou, ('r',))
        r = self.v(d['r'], ou + '.r')
        n = self._segments(d, r, ou)
        k = max(4, n // 2 + 1)
        prof = [(0.0, -r)] + _arc((0, 0), r, -math.pi / 2, math.pi / 2, k)[1:-1] + [(0.0, r)]
        f = {'type': 'revolution', 'profil': prof, 'segments': n, 'depart': 0.0, 'M': None}
        if 'centre' in d:
            c = [self.v(x, ou + '.centre') for x in d['centre']]
            f['M'] = _tr(*c).tolist()
        return f

    def _f_helice(self, d, ou):
        """Tube de section circulaire (r_section) le long d'une hélice de rayon r et de pas « pas » (mm par tour ; négatif : hélice
        à gauche), de z[0] à z[1], bouts fermés. Gorge d'une vis à billes (outil de « percer »), chemin de billes, ressort."""
        self._cles(d, {'r', 'pas', 'z', 'r_section', 'depart', 'segments', 'segments_section'}, ou, ('r', 'pas', 'z', 'r_section'))
        r, pas, rs = self.v(d['r'], ou + '.r'), self.v(d['pas'], ou + '.pas'), self.v(d['r_section'], ou + '.r_section')
        z0, z1 = (self.v(x, ou + '.z') for x in d['z'])
        if not (r > rs > 0) or pas == 0 or z1 <= z0:
            raise ErreurFiche(f'{ou} : r > r_section > 0, pas non nul, z[0] < z[1]')
        n = self._tour(self._n(d['segments']) if 'segments' in d else segments_auto(r + rs, self.corde))
        k = self._tour(self._n(d['segments_section']) if 'segments_section' in d else max(8, segments_auto(rs, self.corde, 2, 8)), 2)
        V, F = helice(r, pas, z0, z1, rs, n, k, math.radians(self.v(d.get('depart', 0), ou + '.depart')))
        return {'type': 'maillage', 'V': V.tolist(), 'F': F, 'M': None}

    def _f_tube(self, d, ou):
        """Tube plein de rayon r le long d'un chemin de points [x, y, z], plié au rayon « pli » à chaque point intermédiaire, bouts
        fermés : fil, câble, durite. « pas » : segments par pli (écart de corde par défaut)."""
        self._cles(d, {'chemin', 'r', 'pli', 'segments_section', 'pas'}, ou, ('chemin', 'r'))
        P = [[self.v(x, ou + '.chemin') for x in p] for p in d['chemin']]
        rs = self.v(d['r'], ou + '.r')
        pli = self.v(d['pli'], ou + '.pli') if 'pli' in d else 0.0
        k = self._tour(self._n(d['segments_section']) if 'segments_section' in d else max(8, segments_auto(rs, self.corde, 2, 8)), 2)
        try:
            V, F = tube(P, rs, pli, k, self._n(d['pas']) if 'pas' in d else None, self.corde)
        except ValueError as x:
            raise ErreurFiche(f'{ou} : {x}')
        return {'type': 'maillage', 'V': V.tolist(), 'F': F, 'M': None}

    def _f_texte(self, d, ou):
        """Texte en relief (police_trait.json, un prisme par caractère) : t, h (hauteur des capitales), z [a, b], centre [x, y] (milieu du
        texte) ou place [x, y] (début de la ligne de base), largeur (facultative : le texte est resserré ou élargi à cette largeur).
        arc: R : le texte suit un cercle de rayon R d'une face plane, haut des lettres vers l'extérieur, son milieu en +y. cylindre: R : il fait le tour d'un
        cylindre d'axe z, haut des lettres vers +z, son milieu en +x ; z [a, b] est alors compté depuis R, vers l'extérieur. gras : vrai pour un trait épaissi."""
        self._cles(d, {'t', 'h', 'z', 'centre', 'place', 'largeur', 'arc', 'cylindre', 'gras'}, ou, ('t', 'h', 'z'))
        z0, z1 = sorted(self.v(z, ou + '.z') for z in d['z'])
        try:
            L, larg = texte_contours(self.texte(d['t'], ou + '.t'), bool(d.get('gras')))
        except ValueError as x:
            raise ErreurFiche(f'{ou} : {x}')
        e = self.v(d['h'], ou + '.h') / H_LETTRE
        ex = self.v(d['largeur'], ou + '.largeur') / larg if 'largeur' in d else e
        c = [self.v(x, ou) for x in d.get('place', d.get('centre', [0, 0]))]
        dx, dy = (c[0], c[1]) if 'place' in d else (c[0] - ex * larg / 2, c[1] - e * H_LETTRE / 2)
        L, M = [[[[dx + ex * x, dy + e * y] for x, y in q] for q in lettre] for lettre in L], [None] * len(L)
        if 'arc' in d:
            R = self.v(d['arc'], ou + '.arc')
            L = [[[[(R + y) * math.sin(x / R), (R + y) * math.cos(x / R)] for x, y in q] for q in lettre] for lettre in L]
        elif 'cylindre' in d:                       # chaque lettre est plate, tangente au cylindre en son milieu
            R = self.v(d['cylindre'], ou + '.cylindre')
            for i, lettre in enumerate(L):
                xm = (min(x for x, _ in lettre[0]) + max(x for x, _ in lettre[0])) / 2
                s, k = math.sin(xm / R), math.cos(xm / R)
                L[i], M[i] = [[[x - xm, y] for x, y in q] for q in lettre], [[-s, 0, k, R * k], [k, 0, s, R * s], [0, 1, 0, 0], [0, 0, 0, 1]]
        return {'type': 'fusion', 'M': None, 'formes': [
            {'type': 'prisme', 'contours': [{'type': 'points', 'points': q} for q in lettre],
             'couches': [{'z': z0, 'chanfrein': None}, {'z': z1, 'chanfrein': None}], 'M': m} for lettre, m in zip(L, M)]}

    def _f_circuit(self, d, ou):
        """Une matière (« partie ») d'une carte électronique décrite dans « circuits » de la fiche (circuit.py) : {"nom", "partie"}."""
        self._cles(d, {'nom', 'partie'}, ou, ('nom', 'partie'))
        if d['partie'] not in ci.PARTIES:
            raise ErreurFiche(f'{ou} : partie {", ".join(ci.PARTIES)}')
        if d['nom'] not in self._circuits:
            c, oc = (self.data.get('circuits') or {}).get(d['nom']), f'circuits.{d["nom"]}'
            if c is None:
                raise ErreurFiche(f'{ou} : circuit « {d["nom"]} » absent de « circuits »')
            self._cles(c, {'z', 'e', 'contours', 'composants', 'textes', 'traces', 'vias', 'routage', 'graine', 'portee', 'largeur_piste', 'h_repere', 'deduite'}, oc,
                       ('z', 'e', 'contours', 'composants', 'deduite'))
            v = lambda x: self.v(x, oc, geo=False)                                   # implantation : places justifiées ensemble par « deduite »
            opt = lambda o: {a: (v(x) if not isinstance(x, (list, bool)) else x) for a, x in o.items()}
            C = {a: v(c[a]) for a in ('z', 'e', 'graine', 'portee', 'largeur_piste', 'h_repere') if a in c}
            C.update(contours=[self._contour(k, oc)['points'] for k in c['contours']], routage=c.get('routage', True),
                     composants=[[k[0], v(k[1]), v(k[2]), v(k[3]) if len(k) > 3 else 0, k[4] if len(k) > 4 else '', opt(k[5]) if len(k) > 5 else {}] for k in c['composants']],
                     textes=[{'t': t['t'], 'h': v(t['h']), 'centre': [v(x) for x in t['centre']], 'angle': v(t.get('angle', 0))} for t in c.get('textes', [])],
                     traces=[{'points': [[v(x) for x in p] for p in t['points']], 'w': v(t['w'])} for t in c.get('traces', [])], vias=[[v(x) for x in p] for p in c.get('vias', [])])
            try:
                self._circuits[d['nom']] = ci.Circuit(C, self.finesse, texte_contours)
            except ValueError as x:
                raise ErreurFiche(f'{oc} : {x}')
        formes = self._circuits[d['nom']].partie(d['partie'])
        if not formes:
            raise ErreurFiche(f'{ou} : rien en « {d["partie"]} » sur cette carte')
        return {'type': 'fusion', 'formes': formes, 'M': None, 'circuit': d['nom']}

    def _f_bobine(self, d, ou):
        """Bobine d'un stator à bobinage concentré : spires jointives autour d'une dent d'axe x. x [a, b] ; y : demi-largeur intérieure ; z [a, b] : ouverture ;
        r : rayon intérieur des coins ; epaisseur [[x, e]…] : épaisseur bobinée le long de la dent ; d_fil : diamètre du fil émaillé ; tete : épaisseur des têtes, rapportée
        à celle des flancs (le fil y foisonne) ; fil : spires dessinées (par défaut, à la finesse 2 seulement)."""
        self._cles(d, {'x', 'y', 'z', 'r', 'epaisseur', 'd_fil', 'graine', 'tete', 'fil'}, ou, ('x', 'y', 'z', 'r', 'epaisseur', 'd_fil'))
        x0, x1 = (self.v(x, ou + '.x') for x in d['x'])
        z0, z1 = (self.v(x, ou + '.z') for x in d['z'])
        ep = [[self.v(x, ou + '.epaisseur') for x in p] for p in d['epaisseur']]
        V, F = bobine(x0, x1, self.v(d['y'], ou + '.y'), z0, z1, self.v(d['r'], ou + '.r'), ep, self.v(d['d_fil'], ou + '.d_fil'), int(d.get('graine', 1)), bool(d.get('fil', self.finesse > 1)),
                      self.v(d.get('tete', 1), ou + '.tete'))
        return {'type': 'maillage', 'V': V.tolist(), 'F': F, 'M': None}

    def _f_graisse_denture(self, d, ou):
        """Graisse au fond des creux d'une denture S (denture_s.graisse) : un prisme par creux, de z[0] à z[1], rempli sur
        « niveau » modules depuis le fond ; irregulier (0 à 1) : film d'épaisseur inégale (denture_s.graisse_film), graine : son tirage.
        Matière « graisse » : quantité d'après le document du fabricant (voir _pieces)."""
        dd = {a: x for a, x in d.items() if a not in ('niveau', 'z', 'na', 'irregulier', 'graine')}
        N, m, cote, kw = self._denture_s(dd, ou)
        self._cles(d, {'N', 'm', 'cote', 'jeu', 'fond', 'k', 'phase', 'niveau', 'z', 'na', 'irregulier', 'graine'}, ou, ('niveau', 'z'))
        niveau = self.v(d['niveau'], ou + '.niveau')
        z0, z1 = (self.v(x, ou + '.z') for x in d['z'])
        if niveau <= 0 or z1 <= z0:
            raise ErreurFiche(f'{ou} : niveau > 0 (modules), z[0] < z[1]')
        if 'irregulier' in d:
            V, F = ds.graisse_film(N, m, cote, niveau, z0, z1, self.v(d['irregulier'], ou + '.irregulier'), int(d.get('graine', 1)), na=int(d.get('na', 4)), **kw)
            return {'type': 'maillage', 'V': V.tolist(), 'F': F, 'M': None}
        C = ds.graisse(N, m, cote, niveau, na=int(d.get('na', 4)), **kw)
        return {'type': 'fusion', 'M': None, 'formes': [
            {'type': 'prisme', 'contours': [{'type': 'points', 'points': c.tolist()}],
             'couches': [{'z': z0, 'chanfrein': None}, {'z': z1, 'chanfrein': None}], 'M': None} for c in C]}

    def _f_graisse_anneau(self, d, ou):
        """Graisse bourrée entre deux bagues (denture_s.graisse_bourrelet) : R, l (demi-largeur), z [base, surface], creux du ménisque,
        irregulier (part du creux), graine, segments."""
        self._cles(d, {'R', 'l', 'z', 'creux', 'irregulier', 'graine', 'segments'}, ou, ('R', 'l', 'z', 'creux'))
        z0, z1 = (self.v(x, ou + '.z') for x in d['z'])
        V, F = ds.graisse_bourrelet(self.v(d['R'], ou + '.R'), self.v(d['l'], ou + '.l'), z0, z1, self.v(d['creux'], ou + '.creux'),
                                    self.v(d.get('irregulier', 0.4), ou + '.irregulier'), int(d.get('graine', 1)), self._n(d.get('segments', 144)))
        return {'type': 'maillage', 'V': V.tolist(), 'F': F, 'M': None}

    def _f_tore(self, d, ou):
        self._cles(d, {'R', 'r', 'z', 'segments', 'segments_section'}, ou, ('R', 'r'))
        R, r = self.v(d['R'], ou + '.R'), self.v(d['r'], ou + '.r')
        z = self.v(d.get('z', 0), ou + '.z')
        if r >= R:
            raise ErreurFiche(f'{ou} : r < R attendu')
        k = self._tour(self._n(d['segments_section']) if 'segments_section' in d else max(8, segments_auto(r, self.corde, 2, 8)), 2)
        prof = [(R + r * math.cos(a), z + r * math.sin(a)) for a in np.arange(k) * TAU / k]
        return {'type': 'revolution', 'profil': prof, 'segments': self._segments(d, R + r, ou), 'depart': 0.0, 'M': None}

    def _trou(self, r, z0, z1, ch_bas, ch_haut, fond, n, centre=None):
        """Profil d'un perçage de rayon r de z0 à z1 (z0 < z1), chanfreins à 45° aux bouts, fond plat, conique (118°) ou débouchant."""
        e, pointe = DEBORD, r / math.tan(math.radians(59))       # pointe de foret à 118°
        if fond == 'conique_bas':
            P = [(0.0, z0 - pointe), (r, z0)]
        elif ch_bas:
            P = [(0.0, z0 - e), (r + ch_bas + e, z0 - e), (r, z0 + ch_bas)]
        else:
            P = [(0.0, z0 - e), (r, z0 - e)]
        if fond == 'conique_haut':
            P += [(r, z1), (0.0, z1 + pointe)]
        elif ch_haut:
            P += [(r, z1 - ch_haut), (r + ch_haut + e, z1 + e), (0.0, z1 + e)]
        else:
            P += [(r, z1 + e), (0.0, z1 + e)]
        f = {'type': 'revolution', 'profil': [(float(a), float(b)) for a, b in P], 'segments': n, 'depart': 0.0, 'M': None}
        if centre is not None:
            f['M'] = _tr(centre[0], centre[1], 0).tolist()
        return f

    def _f_trou(self, d, ou):
        """Perçage : d, z [de, à] (faces traversées), centre, chanfrein_bas / chanfrein_haut, fond : debouchant | conique_bas | conique_haut."""
        self._cles(d, {'d', 'z', 'centre', 'chanfrein_bas', 'chanfrein_haut', 'fond', 'segments'}, ou, ('d', 'z'))
        r = self.v(d['d'], ou + '.d') / 2
        z0, z1 = sorted(self.v(z, ou + '.z') for z in d['z'])
        fond = d.get('fond', 'debouchant')
        if fond not in ('debouchant', 'conique_bas', 'conique_haut'):
            raise ErreurFiche(f'{ou} : fond debouchant, conique_bas ou conique_haut')
        cb = self.v(d['chanfrein_bas'], ou + '.chanfrein_bas') if 'chanfrein_bas' in d else 0
        chh = self.v(d['chanfrein_haut'], ou + '.chanfrein_haut') if 'chanfrein_haut' in d else 0
        c = (self.v(d['centre'][0], ou), self.v(d['centre'][1], ou)) if 'centre' in d else None
        return self._trou(r, z0, z1, cb, chh, fond, self._segments(d, r, ou), c)

    def _f_taraudage(self, d, ou):
        """Trou taraudé M d (ISO 261, pas gros) : perçage d − p, fraisé à 90° jusqu'au diamètre nominal sur les faces ouvertes."""
        self._cles(d, {'M', 'z', 'centre', 'fond', 'segments'}, ou, ('M', 'z'))
        M = self.v(d['M'], ou + '.M')
        if M not in PAS_ISO:
            raise ErreurFiche(f'{ou} : M{nombre_fr(M)} absent de la table ISO 261 ({", ".join(nombre_fr(k) for k in PAS_ISO)})')
        p = PAS_ISO[M]
        r = (M - p) / 2
        z0, z1 = sorted(self.v(z, ou + '.z') for z in d['z'])
        fond = d.get('fond', 'debouchant')
        c = (self.v(d['centre'][0], ou), self.v(d['centre'][1], ou)) if 'centre' in d else None
        return self._trou(r, z0, z1, 0 if fond == 'conique_bas' else p / 2, 0 if fond == 'conique_haut' else p / 2, fond,
                          self._segments(d, M / 2, ou), c)

    def _f_lamage(self, d, ou):
        """Trou lamé : perçage d de z [de, à], lamage D × profondeur sur la face « cote » (haut ou bas)."""
        self._cles(d, {'d', 'D', 'profondeur', 'z', 'cote', 'centre', 'chanfrein', 'segments'}, ou, ('d', 'D', 'profondeur', 'z'))
        r, R = self.v(d['d'], ou + '.d') / 2, self.v(d['D'], ou + '.D') / 2
        h = self.v(d['profondeur'], ou + '.profondeur')
        z0, z1 = sorted(self.v(z, ou + '.z') for z in d['z'])
        c = self.v(d['chanfrein'], ou + '.chanfrein') if 'chanfrein' in d else 0
        e = DEBORD
        if d.get('cote', 'haut') == 'haut':
            P = [(0, z0 - e), (r, z0 - e), (r, z1 - h), (R, z1 - h), (R, z1 - c)] + ([(R + c + e, z1 + e)] if c else [(R, z1 + e)]) + [(0, z1 + e)]
        else:
            P = [(0, z0 - e)] + ([(R + c + e, z0 - e), (R, z0 + c)] if c else [(R, z0 - e)]) + [(R, z0 + h), (r, z0 + h), (r, z1 + e), (0, z1 + e)]
        f = {'type': 'revolution', 'profil': [(float(a), float(b)) for a, b in P], 'segments': self._segments(d, R, ou), 'depart': 0.0, 'M': None}
        return self._place(f, d, ou)

    def _transfo(self, d, ou, autres=()):
        """{echelle: [sx, sy, sz] (d'abord), rotation: [{axe, angle}…] (appliquées dans l'ordre), translation: [x, y, z]} -> matrice."""
        self._cles(d, {'rotation', 'translation', 'echelle'} | set(autres), ou)
        M = np.eye(4)
        if 'echelle' in d:
            e = d['echelle']
            if not (isinstance(e, list) and len(e) == 3):
                raise ErreurFiche(f'{ou}.echelle : [sx, sy, sz]')
            sx, sy, sz = (self.v(x, ou + '.echelle') for x in e)
            if min(sx, sy, sz) <= 0:
                raise ErreurFiche(f'{ou}.echelle : facteurs > 0 (un miroir retournerait les faces)')
            M = np.diag([sx, sy, sz, 1.0])
        for i, r in enumerate(d.get('rotation', [])):
            self._cles(r, {'axe', 'angle'}, f'{ou}.rotation[{i}]', ('axe', 'angle'))
            if r['axe'] not in ('x', 'y', 'z'):
                raise ErreurFiche(f'{ou}.rotation[{i}] : axe x, y ou z')
            M = _rot(r['axe'], math.radians(self.v(r['angle'], f'{ou}.rotation[{i}].angle'))) @ M
        if 'translation' in d:
            t = [self.v(x, ou + '.translation') for x in d['translation']]
            M = _tr(*t) @ M
        return M

    def _compose(self, f, M):
        M0 = np.eye(4) if f.get('M') is None else np.asarray(f['M'])
        g = dict(f)
        g['M'] = (M @ M0).tolist()
        return g

    def _f_transformer(self, d, ou):
        self._cles(d, {'forme', 'rotation', 'translation', 'echelle'}, ou, ('forme',))
        return self._compose(self.forme(d['forme'], ou + '.forme'), self._transfo(d, ou, ('forme',)))

    def _f_fusion(self, L, ou):
        if not isinstance(L, list) or not L:
            raise ErreurFiche(f'{ou} : liste de formes attendue')
        return {'type': 'fusion', 'formes': [self.forme(f, f'{ou}[{i}]') for i, f in enumerate(L)], 'M': None}

    def _f_motif(self, d, ou):
        """Copies d'une forme sur un cercle : nombre, rayon, depart (°), pas (°, 360/nombre par défaut), z, dz (montée en z d'une
        copie à la suivante : copies sur une hélice, billes d'une vis), tourner (la copie tourne avec sa place, vrai par défaut),
        variantes (transformations appliquées à tour de rôle avant la mise en place), onde {d, rn} (places prises sur l'anneau
        ovalisé d'amplitude d, onde_place : billes du roulement souple d'un générateur d'onde, qui restent rondes)."""
        self._cles(d, {'forme', 'nombre', 'rayon', 'depart', 'pas', 'z', 'dz', 'tourner', 'variantes', 'onde'}, ou, ('forme', 'nombre'))
        f = self.forme(d['forme'], ou + '.forme')
        n = int(round(self.v(d['nombre'], ou + '.nombre')))
        if n < 1:
            raise ErreurFiche(f'{ou} : nombre ≥ 1')
        R = self.v(d.get('rayon', 0), ou + '.rayon')
        a0 = math.radians(self.v(d.get('depart', 0), ou + '.depart'))
        pas = math.radians(self.v(d['pas'], ou + '.pas')) if 'pas' in d else TAU / n
        z = self.v(d.get('z', 0), ou + '.z')
        dz = self.v(d.get('dz', 0), ou + '.dz')
        var = [self._transfo(v, f'{ou}.variantes[{i}]') for i, v in enumerate(d.get('variantes', []))] or [np.eye(4)]
        onde = d.get('onde')
        if onde is not None:
            self._cles(onde, {'d', 'rn'}, ou + '.onde', ('d',))
            o_d = self.v(onde['d'], ou + '.onde.d')
            o_rn = self.v(onde['rn'], ou + '.onde.rn') if 'rn' in onde else None
            if o_rn is not None and o_rn <= 0:
                raise ErreurFiche(f'{ou}.onde : rn > 0')
        out = []
        for k in range(n):
            a = a0 + k * pas
            if onde is not None:
                x, y, b = onde_place(R, a, o_d, o_rn)
                M = _tr(x, y, z + k * dz) @ _rot('z', a + b if d.get('tourner', True) else 0) @ var[k % len(var)]
            elif d.get('tourner', True):
                M = _rot('z', a) @ _tr(R, 0, z + k * dz) @ var[k % len(var)]
            else:
                M = _tr(R * math.cos(a), R * math.sin(a), z + k * dz) @ var[k % len(var)]
            out.append(self._compose(f, M))
        return {'type': 'fusion', 'formes': out, 'M': None}

    # ----- rapports, cohérence -----
    def _rapports(self):
        R = self.data.get('rapports', {}) or {}
        self.rapports = {}
        for k, r in R.items():
            ou = f'rapports.{k}'
            self._cles(r, {'entree', 'sortie', 'fixe', 'rapport', 'sens'}, ou, ('entree', 'sortie', 'rapport'))
            for g in ('entree', 'sortie', 'fixe'):
                if g in r and r[g] not in self._noms_groupes:
                    self._err(ou, f'{g} : groupe « {r[g]} » inconnu')
            if r.get('sens', 'meme') not in ('meme', 'inverse'):
                self._err(ou, 'sens : meme ou inverse')
            x = dict(r)
            x['rapport'] = self._reglage(r['rapport'], ou + '.rapport')
            self.rapports[k] = x

    def _coherence(self):
        """Contrôles croisés entre documents ou entre une cote et un calcul : {titre, a, b, tol (relative ou mm), relative}."""
        for i, c in enumerate(self.data.get('coherence', []) or []):
            ou = f'coherence[{i}]'
            self._cles(c, {'titre', 'a', 'b', 'tol', 'relative', 'comparaison'}, ou, ('titre', 'a', 'b', 'tol'))
            try:
                a, b = evaluer(c['a'], self.cotes), evaluer(c['b'], self.cotes)
            except ErreurFiche as e:
                self._err(ou, str(e))
                continue
            tol = evaluer(c['tol'], {})
            comp = c.get('comparaison', 'egal')
            k = abs(b) if c.get('relative') else 1.0
            if comp == 'egal':
                ecart = abs(a - b) / k
            elif comp == 'inferieur':                     # a ≤ b (+ tol)
                ecart = max(0.0, (a - b) / k)
            elif comp == 'superieur':                     # a ≥ b (− tol)
                ecart = max(0.0, (b - a) / k)
            else:
                self._err(ou, 'comparaison : egal, inferieur ou superieur')
                continue
            ok = ecart <= tol
            self.coherence.append({'titre': c['titre'], 'a': a, 'b': b, 'ecart': ecart, 'tol': tol, 'relative': bool(c.get('relative')), 'ok': ok,
                                   'expr_a': c['a'], 'expr_b': c['b'], 'comparaison': comp})
            if not ok:
                self._warn(ou, f'{c["titre"]} : écart {nombre_fr(ecart, 4)} > {nombre_fr(tol, 4)}')

    # ----- atelier : fiches, sous-ensembles, intégration -----
    def _fiches(self):
        F = self.data.get('fiches', {}) or {}
        self.fiches = {}
        for k, f in F.items():
            ou = f'fiches.{k}'
            if not _NOM.match(k):
                self._err(ou, 'clé de fiche : identifiant')
            self._cles(f, {'t', 'cat', 's', 'r', 'c', 'm', 'n', 'k', 'e'}, ou, ('t', 'cat', 'r'))
            if f.get('cat') not in CATS:
                self._err(ou, f'cat : {", ".join(CATS)}')
            x = {}
            for a in ('t', 'cat', 's', 'r', 'c', 'm', 'k', 'e'):
                if a in f:
                    x[a] = self.texte(f[a], f'{ou}.{a}') if a != 'cat' else f[a]
            if 'n' in f:
                x['n'] = [[self.texte(a, ou + '.n'), self.texte(b, ou + '.n')] for a, b in f['n']]
            self.fiches[k] = x
        for p in self.pieces:
            if p['fiche'] and p['fiche'] not in self.fiches:
                self._warn(f'pieces ({p["nom"]})', f'fiche « {p["fiche"]} » absente de « fiches » (elle doit déjà exister dans fiches.js)')

    def _sous_ensembles(self):
        self.sous_ensembles = []
        for i, s in enumerate(self.data.get('sous_ensembles', []) or []):
            ou = f'sous_ensembles[{i}]'
            self._cles(s, {'id', 't', 'cat', 'pieces', 'r', 'c', 'phys'}, ou, ('id', 't', 'cat', 'pieces', 'r'))
            for n in s.get('pieces', []):
                if n not in self.noms_pieces:
                    self._err(ou, f'pièce « {n} » inconnue')
            if s.get('cat') not in CATS:
                self._err(ou, f'cat : {", ".join(CATS)}')
            x = {k: (self.texte(v, f'{ou}.{k}') if k in ('t', 'r', 'c') else v) for k, v in s.items() if k not in _IGNORES}
            self.sous_ensembles.append(x)

    def _integration(self):
        d = self.data.get('integration', {}) or {}
        self._cles(d, {'titre', 'titre_de', 'u', 'ao', 'lmin', 'tourne', 'enveloppe', 'longueur_eclate', 'mobiles', 'pivots',
                       'absentes', 'meca', 'appui'}, 'integration')
        self.integration = dict(d)
        if 'tourne' in d and 'mobiles' in d:
            self._err('integration', '« tourne » ou « mobiles », pas les deux (tourne = mobiles {"tourne": [...]})')
        if 'tourne' in d:
            for g in d['tourne']:
                if g not in self._noms_groupes:
                    self._err('integration.tourne', f'groupe « {g} » inconnu')
        mob = d.get('mobiles') or {}
        if not isinstance(mob, dict):
            self._err('integration.mobiles', '{nom dans l’atelier: [groupes de la fiche]} attendu')
            mob = {}
        for k, L in mob.items():
            if not _NOM.match(k) or not isinstance(L, list) or not L:
                self._err('integration.mobiles', f'« {k} » : nom simple et liste non vide de groupes')
                continue
            for g in L:
                if g not in self._noms_groupes:
                    self._err(f'integration.mobiles.{k}', f'groupe « {g} » inconnu')
        piv = {}
        for k, p in (d.get('pivots') or {}).items():
            if k not in mob:
                self._err('integration.pivots', f'« {k} » n’est pas un groupe mobile (integration.mobiles)')
            elif not (isinstance(p, list) and len(p) == 3):
                self._err('integration.pivots', f'« {k} » : [x, y, z] (mm, repère de l’organe)')
            else:
                piv[k] = [self.v(x, 'integration.pivots.' + k) for x in p]
        self.integration['pivots'] = piv
        for n in d.get('absentes') or []:
            if n not in self.noms_objets:
                self._err('integration.absentes', f'pièce « {n} » inconnue (pièce ou exemplaire)')
        meca = {}
        for k, x in (d.get('meca') or {}).items():
            if k in ('N', 'sens', 'rn'):
                self._err('integration.meca', f'« {k} » se déduit de la fiche (rapports, deformer.rn) : ne pas l’écrire ici')
            elif not _NOM.match(k):
                self._err('integration.meca', f'clé « {k} » invalide')
            else:
                try:
                    meca[k] = [self.v(y, 'integration.meca.' + k) for y in x] if isinstance(x, list) else self.v(x, 'integration.meca.' + k)
                except ErreurFiche as e:
                    self.erreurs.append(str(e))
        self.integration['meca'] = meca
        if 'enveloppe' in d:
            e = d['enveloppe']
            self._cles(e, {'r', 'z'}, 'integration.enveloppe', ('r', 'z'))
        if 'appui' in d:   # face de montage (moteur : face d'appui de la bride), z en mm dans le repère du modèle
            self.integration['appui'] = self.v(d['appui'], 'integration.appui')

    def _apercu(self):
        d = self.data.get('apercu', {}) or {}
        self._cles(d, {'centre', 'dist', 'eclate_mm', 'facteur_eclate', 'gros_plans', 'coupes', 'z_bas'}, 'apercu')
        a = {'facteur_eclate': float(d.get('facteur_eclate', 2.0)), 'eclate_mm': {}, 'gros_plans': [], 'coupes': []}
        for i, c in enumerate(d.get('coupes', []) or []):
            ou = f'apercu.coupes[{i}]'
            self._cles(c, {'boite', 'vues'}, ou, ('boite', 'vues'))
            if not (isinstance(c.get('boite'), list) and len(c['boite']) == 6):
                self._err(ou, 'boite : [x0, y0, x1, y1, z0, z1] (mm), la partie enlevée')
                continue
            vues = []
            for j, v in enumerate(c.get('vues', [])):
                self._cles(v, {'nom', 'cible', 'azimut', 'elevation', 'distance', 'focale'}, f'{ou}.vues[{j}]', ('nom', 'cible', 'azimut', 'elevation', 'distance'))
                vues.append({'nom': v['nom'], 'cible': [self._reglage(x, ou) for x in v['cible']], 'azimut': self._reglage(v['azimut'], ou),
                             'elevation': self._reglage(v['elevation'], ou), 'distance': self._reglage(v['distance'], ou),
                             'focale': self._reglage(v.get('focale', 85), ou)})
            a['coupes'].append({'boite': [self._reglage(x, ou + '.boite') for x in c['boite']], 'vues': vues})
        for k in ('centre', 'dist', 'z_bas'):
            if k in d:
                a[k] = [self._reglage(x, 'apercu.' + k) for x in d[k]] if k == 'centre' else self._reglage(d[k], 'apercu.' + k)
        for n, x in (d.get('eclate_mm') or {}).items():
            if n not in self.noms_objets:
                self._err('apercu.eclate_mm', f'pièce « {n} » inconnue')
            a['eclate_mm'][n] = self._reglage(x, 'apercu.eclate_mm.' + n)
        for i, g in enumerate(d.get('gros_plans', []) or []):
            ou = f'apercu.gros_plans[{i}]'
            self._cles(g, {'z', 'vues'}, ou, ('z', 'vues'))
            vues = []
            for j, v in enumerate(g.get('vues', [])):
                self._cles(v, {'nom', 'cible', 'azimut', 'elevation', 'distance', 'focale'}, f'{ou}.vues[{j}]', ('nom', 'cible', 'azimut', 'elevation', 'distance'))
                vues.append({'nom': v['nom'], 'cible': [self._reglage(x, ou) for x in v['cible']], 'azimut': self._reglage(v['azimut'], ou),
                             'elevation': self._reglage(v['elevation'], ou), 'distance': self._reglage(v['distance'], ou),
                             'focale': self._reglage(v.get('focale', 85), ou)})
            a['gros_plans'].append({'z': self._reglage(g['z'], ou + '.z'), 'vues': vues})
        self.apercu = a

    def _controle(self):
        d = self.data.get('controle', {}) or {}
        self._cles(d, {'tolerance', 'boite', 'mesures', 'contacts_serres', 'masse'}, 'controle')
        c = {'tolerance': self._reglage(d.get('tolerance', 0.05), 'controle.tolerance'), 'boite': {}, 'mesures': [], 'contacts_serres': [], 'masse': None}
        if 'masse' in d:
            m = d['masse']
            self._cles(m, {'attendu', 'tol', 'masses_volumiques', 'exclure'}, 'controle.masse', ('attendu', 'tol', 'masses_volumiques'))
            exclure = m.get('exclure') or []          # pièces hors de la masse publiée (fiches de câble, graisse…)
            for n in exclure:
                if n not in self.noms_pieces:
                    self._err('controle.masse.exclure', f'pièce « {n} » inconnue')
            mv = {}
            for k, x in (m.get('masses_volumiques') or {}).items():
                if self.matieres is not None and k not in self.matieres:
                    self._err('controle.masse', f'matière « {k} » inconnue')
                mv[k] = self._reglage(x, 'controle.masse.' + k)
            c['masse'] = {'attendu': self._reglage(m['attendu'], 'controle.masse.attendu'), 'expr': m['attendu'],
                          'tol': self._reglage(m['tol'], 'controle.masse.tol'), 'masses_volumiques': mv, 'exclure': list(exclure)}
        MES = ('rayon_min', 'rayon_max', 'z_min', 'z_max', 'x_min', 'x_max', 'y_min', 'y_max', 'composantes', 'volume')
        for k, x in (d.get('boite') or {}).items():
            if k not in MES[:8]:
                self._err('controle.boite', f'mesure « {k} » inconnue')
                continue
            c['boite'][k] = {'attendu': self._reglage(x, 'controle.boite.' + k), 'expr': x}
        for i, m in enumerate(d.get('mesures', []) or []):
            ou = f'controle.mesures[{i}]'
            self._cles(m, set(MES) | {'piece', 'tol'}, ou, ('piece',))
            if m.get('piece') not in self.noms_objets:
                self._err(ou, f'pièce « {m.get("piece")} » inconnue')
            for k, x in m.items():
                if k in MES:
                    c['mesures'].append({'piece': m.get('piece'), 'mesure': k, 'attendu': self._reglage(x, f'{ou}.{k}'), 'expr': x,
                                         'tol': self._reglage(m.get('tol', c['tolerance']), ou + '.tol')})
        for i, p in enumerate(d.get('contacts_serres', []) or []):
            tri = lambda x: [n for n in self.noms_objets if n == x or n.startswith(x[:-1]) and x.endswith('*')]          # « codeur_fils* » : la pièce et ses exemplaires
            if not (isinstance(p, list) and len(p) == 2 and all(isinstance(x, str) and tri(x) for x in p)):
                self._err(f'controle.contacts_serres[{i}]', 'paire de pièces connues attendue')
            else:
                c['contacts_serres'] += [sorted((a, b)) for a in tri(p[0]) for b in tri(p[1]) if a != b]
        cartes = {}                                                                  # une carte et ses soudures : un seul objet, ses pièces se touchent
        def circuits_de(f):
            return ({f['circuit']} if f.get('circuit') else set()).union(*(circuits_de(g) for g in f.get('formes', ())))
        for p in self.pieces:
            for o in p['ops'][:1]:
                for c_ in circuits_de(o.get('forme') or {}):
                    cartes.setdefault(c_, []).append(p['nom'])
        c['contacts_serres'] += [sorted((a, b)) for L in cartes.values() for a in L for b in L if a < b]
        c['soudes'] = [n for L in cartes.values() for n in L]
        self.controle = c

    def _budget(self):
        b = self.budget
        self._cles(b, {'corde', 'triangles', 'piece', 'pieces', 'site'}, 'budget')
        site = b.get('site') or {}
        self._cles(site, {'corde', 'mini', 'triangles', 'piece', 'pieces'}, 'budget.site')
        # finesse 2 (site) : budget.site, sinon le budget du fichier autonome × 4 (segments doublés dans les deux sens)
        f2 = self.finesse ** 2
        self.budget_total = int(b.get('triangles', 150000))
        self.budget_piece = int(b.get('piece', 40000))
        self.budget_pieces = {}
        for cle, src in (('budget', b), ('budget.site', site)):
            for n in (src.get('pieces') or {}):
                if n not in self.noms_pieces:
                    self._err(cle + '.pieces', f'pièce « {n} » inconnue')
        for n, x in (b.get('pieces') or {}).items():
            self.budget_pieces[n] = int(x)
        if self.finesse > 1:
            self.budget_total = int(site['triangles']) if 'triangles' in site else self.budget_total * f2
            self.budget_piece = int(site['piece']) if 'piece' in site else self.budget_piece * f2
            self.budget_pieces = {n: x * f2 for n, x in self.budget_pieces.items()}
            self.budget_pieces.update({n: int(x) for n, x in (site.get('pieces') or {}).items()})

    # ----- accès -----
    def budget_de(self, nom):
        return self.budget_pieces.get(nom, self.budget_piece)

    def objets(self):
        """Pièces et exemplaires, tels qu'on les trouve dans le GLB : [{nom, groupe, matiere, base}] (base : pièce d'origine)."""
        out = []
        for p in self.pieces:
            out.append({'nom': p['nom'], 'groupe': p['groupe'], 'matiere': p['matiere'], 'base': p['nom']})
            out += [{'nom': e['nom'], 'groupe': e['groupe'], 'matiere': e.get('matiere', p['matiere']), 'base': p['nom']}
                    for e in p.get('exemplaires', [])]
        return out

    def rn_pieces(self):
        """{pièce: rayon de fibre neutre} des pièces déformées en anneau inextensible (deformer.rn) : MECA.<clé>.rn de meca.js."""
        out = {}
        for p in self.pieces:
            for op in p['ops']:
                if op.get('op') == 'deformer' and 'rn' in op:
                    out[p['nom']] = op['rn']
        return out

    def eclate_mm(self):
        """Décalage de chaque pièce (et de ses exemplaires) le long de l'axe pour la vue éclatée des aperçus (mm)."""
        u = float(self.integration.get('u', 10))
        out = {}
        for o in self.objets():
            p = self.pieces[self.noms_pieces.index(o['base'])]
            if o['nom'] in self.apercu['eclate_mm']:
                out[o['nom']] = self.apercu['eclate_mm'][o['nom']]
            elif o['base'] in self.apercu['eclate_mm']:
                out[o['nom']] = self.apercu['eclate_mm'][o['base']]
            elif isinstance(p['eclate'], list):
                out[o['nom']] = p['eclate'][0] * u * self.apercu['facteur_eclate']
        return out

    def resume_sources(self):
        """(nombre de cotes sourcées, nombre de cotes déduites, {source: [cotes]})."""
        par = {}
        n_src = n_ded = 0
        for n, d in self.cotes_info.items():
            if 'source' in d:
                n_src += 1
                par.setdefault(d['source'], []).append(n)
            else:
                n_ded += 1
        return n_src, n_ded, par


def helice(r, pas, z0, z1, rs, n, k, a0=0.0):
    """(V, F) d'un tube de rayon rs autour de l'hélice (r cos t, r sin t, z0 + pas·t/2π), de z0 à z1 ; n segments par tour, k
    sur la section, bouts fermés par des éventails ; triangles seulement. Faces tournées vers l'extérieur (volume positif)."""
    tours = (z1 - z0) / abs(pas)
    m = max(2, int(math.ceil(tours * n)))
    t = a0 + np.sign(pas) * np.linspace(0, tours * TAU, m + 1)
    c, s = np.cos(t), np.sin(t)
    C = np.c_[r * c, r * s, z0 + (t - a0) * pas / TAU]
    T = np.c_[-r * s, r * c, np.full_like(t, pas / TAU)]
    T /= np.linalg.norm(T, axis=1)[:, None]
    N = np.c_[c, s, np.zeros_like(t)]
    B = np.cross(T, N)
    f = np.arange(k) * TAU / k
    V = (C[:, None, :] + rs * (np.cos(f)[None, :, None] * N[:, None, :] + np.sin(f)[None, :, None] * B[:, None, :])).reshape(-1, 3)
    # triangles (pas de quadrilatères gauches : le booléen et le contrôle des restes doivent voir la même surface)
    F = [t for i in range(m) for j in range(k) for t in ((i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k),
                                                        (i * k + j, (i + 1) * k + (j + 1) % k, (i + 1) * k + j))]
    a, b = len(V), len(V) + 1
    V = np.r_[V, C[:1], C[-1:]]
    F += [(a, (j + 1) % k, j) for j in range(k)] + [(b, m * k + j, m * k + (j + 1) % k) for j in range(k)]
    # sens des faces : volume signé positif (la base N, B, T peut être indirecte selon le signe du pas)
    P = V[np.array([q[:3] for q in F])]
    vol = np.einsum('ij,ij->i', P[:, 0], np.cross(P[:, 1], P[:, 2])).sum()
    if vol < 0:
        F = [tuple(q[::-1]) for q in F]
    return V, F


# ----- vis complètes : une seule peau par corps, tournée de proche en proche (pas de booléen) -----
def peau(R, bas, haut):
    """(V, F) d'un corps fermé dont les anneaux R (listes de n points [x, y, z], même ordre) vont du point bas au point haut, faces vers l'extérieur.
    Sommets confondus soudés, faces sans aire retirées."""
    n = len(R[0])
    V = np.concatenate([np.asarray(r, float) for r in R] + [np.asarray([bas, haut], float)])
    a, b = len(V) - 2, len(V) - 1
    F = [(a, (j + 1) % n, j) for j in range(n)]
    for i in range(len(R) - 1):
        for j in range(n):
            k = (j + 1) % n
            F += [(i * n + j, i * n + k, (i + 1) * n + k), (i * n + j, (i + 1) * n + k, (i + 1) * n + j)]
    m = (len(R) - 1) * n
    F += [(b, m + j, m + (j + 1) % n) for j in range(n)]
    return souder(V, F)


def souder(V, F):
    _, i0, inv = np.unique(np.round(V, 5) + 0.0, axis=0, return_index=True, return_inverse=True)
    inv = inv.ravel()
    F = [tuple(int(inv[v]) for v in q) for q in F]
    F = [q for q in F if len(set(q)) == 3]
    V = V[i0]
    P = V[np.array(F)]
    if np.einsum('ij,ij->i', P[:, 0], np.cross(P[:, 1], P[:, 2])).sum() < 0:
        F = [q[::-1] for q in F]
    return V, F


def _anneau(r, z, t):
    r, z = np.broadcast_to(np.asarray(r, float), t.shape), np.broadcast_to(np.asarray(z, float), t.shape)
    return np.c_[r * np.cos(t), r * np.sin(t), z]


def tete_chc(d, dk, k, fin=True):
    """Tête ISO 4762 : six pans creux à entrée chanfreinée et fond conique (foret du brochage), arête du dessus arrondie, fût moleté droit."""
    s, prof, rk = ISO_4762[d][2], CREUX_4762[d], dk / 2
    n = 12 * max(3, round(TAU * rk / (0.7 if d < 5 else 0.85) / 6)) if fin else 24                # deux points par cran du moletage
    t = np.arange(n) * TAU / n
    hexa = s / 2 / np.cos((t + math.pi / 6) % (math.pi / 3) - math.pi / 6)
    rm, c, zh = s / math.sqrt(3) * 1.04, 0.09 * dk, -k + prof
    cran = np.where(np.arange(n) % 2, rk, rk - (0.13 if d < 5 else 0.17)) if fin else rk
    R = [_anneau(s / 2 * 0.96, zh, t), _anneau(hexa, zh, t), _anneau(hexa, -k + (rm - hexa) * 0.6, t), _anneau(rm, -k, t), _anneau(rk - c, -k, t)]
    R += [_anneau(rk - c + c * math.sin(a), -k + c - c * math.cos(a), t) for a in ((math.pi / 6, math.pi / 3) if fin else (math.pi / 4,))]
    R += [_anneau(rk, -k + c, t)] + ([_anneau(cran, -k + c + 0.15, t), _anneau(cran, -0.12 * k - 0.12, t), _anneau(rk, -0.12 * k, t)] if fin else [])
    R += [_anneau(rk, -0.05 * k, t), _anneau(rk - 0.05 * k, 0, t)]
    return peau(R, (0, 0, zh + 0.27 * s), (0, 0, 0))


def tete_croix(d, dk, k, m, fin=True):
    """Tête ISO 7045 : cylindrique bombée, empreinte cruciforme (quatre ailes qui se resserrent vers le fond)."""
    rk, w, rm = dk / 2, 0.145 * m, m / 2
    q = math.atan2(w, math.sqrt(rm * rm - w * w))
    coins = [0, q * 0.98, q * 1.02, (q + math.pi / 4) / 2, math.pi / 4]
    t = np.array([sg * a + i * math.pi / 2 for i in range(4) for sg, a in [(-1, coins[3]), (-1, coins[2]), (-1, coins[1]), (1, 0), (1, coins[1]), (1, coins[2]), (1, coins[3]), (1, coins[4])]])
    if fin:                                # points intermédiaires : un fût rond
        t = np.sort(np.r_[t, [i * math.pi / 2 + sg * (coins[3] * f + coins[b] * (1 - f)) for i in range(4) for sg in (-1, 1) for f, b in ((0.5, 4), (0.5, 2))]])
    f = np.abs((t + math.pi / 4) % (math.pi / 2) - math.pi / 4)
    croix = np.minimum(rm, w / np.maximum(np.sin(f), 1e-6))
    dome = lambda r: -k + 0.62 * k * (np.asarray(r, float) / rk) ** 2.4                                    # dessus bombé : le bord descend à 0,38 k
    p = min(0.62 * k, 0.55 * m)
    fond = np.minimum(croix, 0.42 * rm + 0 * croix)
    R = [_anneau(0.55 * fond, -k + p, t), _anneau(0.9 * fond, -k + 0.92 * p, t), _anneau(croix * 0.93, -k + 0.32 * p, t), _anneau(croix, dome(croix), t)]
    R += [_anneau(np.maximum(rm + (rk - rm) * x, croix * 1.001), dome(np.maximum(rm + (rk - rm) * x, croix * 1.001)), t) for x in ((0.12, 0.4, 0.66, 0.86, 0.96) if fin else (0.3, 0.8))]
    R += [_anneau(rk, dome(rk) + 0.06 * k, t), _anneau(rk, -0.06 * k, t), _anneau(rk - 0.05 * k, 0, t)]
    return peau(R, (0, 0, -k + 1.08 * p), (0, 0, 0))


def tige_filetee(d, p, z0, z1, n, filet=True, z_filet=None, chanfrein_bas=False):
    """Tige de z0 à z1, filetée au pas p de z_filet à son bout (filet ISO 68-1 : hauteur 0,6134 p, sommets tronqués à p / 8), bout chanfreiné à 45°.
    Les rangées de points suivent l'hélice : un tour plus loin, la rangée i devient la rangée i + r (r rangées par pas)."""
    R, h = d / 2, 0.6134 * p
    t = np.arange(n) * TAU / n
    zf = z0 if z_filet is None else min(max(z_filet, z0), z1 - 1.5 * p)
    bas = [_anneau(R - h if chanfrein_bas else R, z0, t)] + ([_anneau(R, z0 + h, t)] if chanfrein_bas and zf > z0 + h + 1e-6 else [])
    if not filet:
        return peau(bas + [_anneau(R, z1 - h, t), _anneau(R - h, z1, t)], (0, 0, z0), (0, 0, z1))
    prof = [(0.0, 0.0), (0.125, 0.0), (0.5625, h)] if d >= 4 else [(0.0, 0.0), (0.5, h)]               # une période : (place / pas, creux)
    r = len(prof)
    m = int(math.ceil((z1 - zf) / p)) + 2
    lignes = [(i // r + prof[i % r][0] - 1, prof[i % r][1]) for i in range(m * r + 1)]                  # (tours, creux)
    Z = np.array([[min(max(zf + (a + j / n) * p, zf), z1) for j in range(n + 1)] for a, _ in lignes])   # colonne n : la colonne 0 une rangée de filets plus loin
    C = np.array([[c for _ in range(n + 1)] for _, c in lignes])
    T = np.arange(n + 1) * TAU / n
    Q = np.minimum(R - C * np.clip((Z - zf) / (0.8 * p), 0, 1), R - h + (z1 - Z) * 1.0)                 # le filet naît en un tour, le chanfrein coupe les derniers
    V = np.stack([Q * np.cos(T), Q * np.sin(T), Z], 2).reshape(-1, 3)
    k = n + 1
    F = [f for i in range(len(lignes) - 1) for j in range(n) for f in ((i * k + j, i * k + j + 1, (i + 1) * k + j + 1), (i * k + j, (i + 1) * k + j + 1, (i + 1) * k + j))]
    o = len(V)
    B = np.concatenate(bas)
    V = np.r_[V, B, [[0, 0, z0], [0, 0, z1]]]
    F += [(o + len(B), o + (j + 1) % n, o + j) for j in range(n)]
    nb = len(bas)
    for i in range(nb - 1):
        F += [f for j in range(n) for f in ((o + i * n + j, o + i * n + (j + 1) % n, o + (i + 1) * n + (j + 1) % n), (o + i * n + j, o + (i + 1) * n + (j + 1) % n, o + (i + 1) * n + j))]
    if zf > z0 + 1e-6:                     # fût lisse, du dernier anneau à la naissance du filet
        i = nb - 1
        F += [f for j in range(n) for f in ((o + i * n + j, o + i * n + (j + 1) % n, j + 1), (o + i * n + j, j + 1, j))]
    fin = (len(lignes) - 1) * k
    F += [(o + len(B) + 1, fin + j, fin + j + 1) for j in range(n)]
    return souder(V, F)


def bobine(x0, x1, y, z0, z1, r, epaisseur, d, graine=1, spires=True, tete=1.0):
    """(V, F) d'une bobine : anneau fermé autour d'une dent, dont la peau extérieure montre chaque spire de la dernière couche (posées à la machine : à quelques
    centièmes près) ; sans « spires », un seul gradin par point d'épaisseur."""
    E = np.array(sorted(epaisseur), float)
    e_ = lambda x: float(np.interp(x, E[:, 0], E[:, 1]))
    alea = np.random.default_rng(graine)
    rangs = []                                                                       # (x, épaisseur) de la peau extérieure
    if spires:
        n = max(2, round((x1 - x0) / d))
        p = (x1 - x0) / n
        for i in range(n):
            x, e = x0 + (i + 0.5) * p, e_(x0 + (i + 0.5) * p) + float(alea.normal(0, 0.05)) * d
            e = min(e, e_(x))
            rangs += [(x - 0.47 * p, e - 0.36 * d), (x - 0.25 * p, e - 0.07 * d), (x + 0.25 * p, e - 0.07 * d), (x + 0.47 * p, e - 0.36 * d)]
    else:
        rangs = [(x0, E[0, 1])] + [(x, e) for x, e in E if x0 < x < x1] + [(x1, E[-1, 1])]
    rangs = [(x0, 0.0), (x0, rangs[0][1])] * (not spires) + ([(x0, 0.0)] if spires else []) + rangs[(0 if spires else 1):] + [(x1, 0.0)]
    k = 5 if spires else 3
    A = np.concatenate([np.linspace(0, math.pi / 2, k) + c * math.pi / 2 for c in range(4)])
    sy, sz = np.repeat([1, -1, -1, 1], k), np.repeat([1, 1, -1, -1], k)
    V = []
    for x, e in rangs:
        R = r + e
        V.append(np.c_[np.full(len(A), x), sy * (y - r) + R * np.cos(A), np.where(sz > 0, z1 - r, z0 + r) + (r + e * tete) * np.sin(A)])
    m, n = len(V), len(A)
    F = [f for i in range(m) for j in range(n) for a, b, c_, e in [(i * n + j, i * n + (j + 1) % n, ((i + 1) % m) * n + (j + 1) % n, ((i + 1) % m) * n + j)] for f in ((a, b, c_), (a, c_, e))]
    V = np.concatenate(V)
    P = V[np.array(F)]
    if np.einsum('ij,ij->i', P[:, 0], np.cross(P[:, 1], P[:, 2])).sum() < 0:
        F = [f[::-1] for f in F]
    return V, F


def tube(P, rs, pli, k, pas=None, corde=CORDE):
    """(V, F) d'un tube plein de rayon rs le long de la ligne brisée P, dont chaque coin est remplacé par un arc de rayon pli ; k points
    sur la section, repère transporté sans torsion, bouts fermés par des éventails ; triangles, faces vers l'extérieur."""
    P = [np.asarray(p, float) for p in P]
    if len(P) < 2 or rs <= 0 or any(np.linalg.norm(b - a) < 1e-9 for a, b in zip(P, P[1:])):
        raise ValueError('tube : au moins deux points distincts et r > 0')
    C, T, reste = [P[0]], [(P[1] - P[0]) / np.linalg.norm(P[1] - P[0])], np.linalg.norm(P[1] - P[0])
    for i in range(1, len(P) - 1):
        u, v = P[i] - P[i - 1], P[i + 1] - P[i]
        lv = np.linalg.norm(v)
        u, v = u / np.linalg.norm(u), v / lv
        a = math.acos(max(-1.0, min(1.0, float(u @ v))))
        if a < 1e-6:
            reste += lv
            continue
        t = pli * math.tan(a / 2)
        if pli <= rs or t > reste + 1e-9 or t > lv + 1e-9 or a > math.pi - 1e-3:
            raise ValueError(f'tube : pli de rayon {pli:.3f} impossible au point {i} (r {rs:.3f}, longueurs {reste:.3f} et {lv:.3f}, il en faut {t:.3f})')
        n = np.cross(u, v)
        n /= np.linalg.norm(n)
        centre = P[i] - t * u + pli * np.cross(n, u)
        m = pas or max(2, math.ceil(a / (2 * math.acos(max(-1.0, 1 - corde / (pli + rs))))))
        for b in np.linspace(0, a, m + 1):
            w = math.cos(b) * u + math.sin(b) * np.cross(n, u)                     # tangente
            q = centre + pli * (math.sin(b) * u - math.cos(b) * np.cross(n, u))
            if np.linalg.norm(q - C[-1]) > 1e-9:
                C.append(q)
                T.append(w)
        reste = lv - t
    if np.linalg.norm(P[-1] - C[-1]) > 1e-9:
        C.append(P[-1])
        T.append((P[-1] - P[-2]) / np.linalg.norm(P[-1] - P[-2]))
    N = np.cross(T[0], [1.0, 0, 0] if abs(T[0][0]) < 0.9 else [0, 1.0, 0])
    N /= np.linalg.norm(N)
    f, V = np.arange(k) * TAU / k, []
    for c, t in zip(C, T):
        N = N - (N @ t) * t                                                        # transport de proche en proche : plis de quelques degrés
        N /= np.linalg.norm(N)
        V.append(c + rs * (np.outer(np.cos(f), N) + np.outer(np.sin(f), np.cross(t, N))))
    m, V = len(C) - 1, np.concatenate(V + [C[0][None], C[-1][None]])
    a, b = len(V) - 2, len(V) - 1
    F = [q for i in range(m) for j in range(k) for q in ((i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k),
                                                        (i * k + j, (i + 1) * k + (j + 1) % k, (i + 1) * k + j))]
    F += [(a, (j + 1) % k, j) for j in range(k)] + [(b, m * k + j, m * k + (j + 1) % k) for j in range(k)]
    return V, F


# Police des textes en relief (forme « texte ») : contours calculés par outils/modeles/police_trait.py (trait constant, capitales de 7 de haut), {caractère: {"l": largeur,
# "c": [[contour extérieur, trou…], …]}} : une lettre par corps séparé (le point du i).
H_LETTRE, _INTER, _ESPACE = 7.0, 1.15, 2.6
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'police_trait.json'), encoding='utf-8') as _h:
    LETTRES = json.load(_h)
LETTRES_GRAS = LETTRES.pop('gras')               # même table à trait épaissi (option « gras » de la forme « texte »)


def texte_contours(t, gras=False):
    """(lettres, largeur) d'un texte de la police, début de la ligne de base en (0, 0) : une lettre = [contour, trous…]. gras : écriture à trait épaissi."""
    out, x, T = [], 0.0, LETTRES_GRAS if gras else LETTRES
    for c in t:
        if c == ' ':
            x += _ESPACE
            continue
        if c not in T:
            raise ValueError(f'texte : caractère « {c} » absent de la police ({"".join(LETTRES)})')
        out += [[[(x + px, py) for px, py in q] for q in lettre] for lettre in T[c]['c']]
        x += T[c]['l'] + _INTER
    if not out:
        raise ValueError('texte vide')
    return out, x - _INTER


def entourer(cercles, n=None, corde=CORDE):
    """Enveloppe convexe de cercles [(x, y, r)] (courroie autour de ses poulies, carter de deux paliers) : contour direct."""
    P = []
    for x, y, r in cercles:
        k = n or segments_auto(r, corde)
        t = np.arange(k) * TAU / k
        P.append(np.c_[x + r * np.cos(t), y + r * np.sin(t)])
    P = np.unique(np.round(np.concatenate(P), 9), axis=0)
    P = P[np.lexsort((P[:, 1], P[:, 0]))]

    def demi(Q):
        h = []
        for p in Q:
            while len(h) >= 2 and np.cross(h[-1] - h[-2], p - h[-2]) <= 0:
                h.pop()
            h.append(p)
        return h
    bas, haut = demi(P), demi(P[::-1])
    return np.array(bas[:-1] + haut[:-1])


def chemin_courroie(cercles):
    """Ligne primitive d'une courroie autour de cercles [(x, y, R)] pris dans l'ordre, sens direct (chaque cercle sur
    l'enveloppe) : liste de morceaux ('arc', s0, longueur, (cx, cy, R, θ0)) et ('droite', s0, longueur, (A, u, m)), où m est la
    normale extérieure du brin ; et la longueur totale. Un seul cercle : la poulie seule (un arc de 2π)."""
    n = len(cercles)
    if n == 1:
        cx, cy, R = cercles[0]
        return [('arc', 0.0, TAU * R, (cx, cy, R, 0.0))], TAU * R
    psi = []                                    # angle de la normale extérieure du brin i -> i + 1
    for i in range(n):
        (x0, y0, r0), (x1, y1, r1) = cercles[i], cercles[(i + 1) % n]
        D = math.hypot(x1 - x0, y1 - y0)
        if D <= abs(r0 - r1):
            raise ValueError(f'cercles {i} et {(i + 1) % n} : l’un contient l’autre')
        psi.append(math.atan2(y1 - y0, x1 - x0) - math.pi / 2 + math.asin((r0 - r1) / D))
    M, s = [], 0.0
    for i in range(n):
        cx, cy, R = cercles[i]
        a_in, a_out = psi[i - 1], psi[i]
        da = (a_out - a_in) % TAU
        M.append(('arc', s, R * da, (cx, cy, R, a_in)))
        s += R * da
        m = np.array([math.cos(a_out), math.sin(a_out)])
        x1, y1, r1 = cercles[(i + 1) % n]
        A, B = np.array([cx, cy]) + R * m, np.array([x1, y1]) + r1 * m
        L = float(np.linalg.norm(B - A))
        M.append(('droite', s, L, (A, (B - A) / L, m)))
        s += L
    return M, s


def _sur_chemin(M, L, s):
    """Point de la ligne primitive à l'abscisse s, et normale vers l'intérieur de la boucle."""
    s %= L
    for genre, s0, l, p in M:
        if s0 <= s <= s0 + l + 1e-12:
            if genre == 'arc':
                cx, cy, R, a0 = p
                a = a0 + (s - s0) / R
                c = np.array([math.cos(a), math.sin(a)])
                return np.array([cx, cy]) + R * c, -c
            A, u, m = p
            return A + (s - s0) * u, -m
    return _sur_chemin(M, L, 0.0)


def cranter(cercles, Z, profil, decalage=0.0, angle=0.0, pas=None, poulie=None, corde=CORDE):
    """Contour d'une courroie crantée (face intérieure, dents vers les poulies) ou d'une poulie crantée (creux) : la période
    `profil` [(u, h)] (u le long de la ligne primitive, de −p/2 à +p/2 ; h vers l'intérieur, compté depuis le fond plat, lui-même
    à `decalage` sous la ligne primitive) est posée Z fois le long de la ligne primitive, une dent centrée à l'angle `angle` du
    cercle 0. Courroie : p = longueur primitive / Z (contrôlé contre `pas` à 1 % près). `poulie` = i : contour de la poulie i
    seule, N = 2π R / p creux, calés sur les dents de la courroie posées sur cet arc."""
    profil = np.asarray(profil, float)
    M, L = chemin_courroie(cercles)
    p = L / Z
    if pas is not None and abs(p - pas) > 0.01 * pas:
        raise ValueError(f'longueur primitive {L:.3f} / {Z} dents = pas de {p:.4f} au lieu de {pas:g} : entraxe ou dents à revoir')
    # abscisse de la dent de référence : angle `angle` sur l'arc du cercle 0
    genre, s0, l, (cx, cy, R, a0) = M[0]
    da = (angle - a0) % TAU
    if len(cercles) > 1 and R * da > l + 1e-9:
        raise ValueError(f'angle {math.degrees(angle):.1f}° hors de l’arc enroulé du cercle 0 '
                         f'({math.degrees(a0):.1f}° à {math.degrees(a0 + l / R):.1f}°)')
    s_ref = s0 + R * da
    if poulie is not None:
        if not 0 <= poulie < len(cercles):
            raise ValueError(f'poulie {poulie} : indice de cercle inconnu')
        k = [i for i, m in enumerate(M) if m[0] == 'arc'][poulie]
        genre, s0, l, (cx, cy, R, a0) = M[k]
        N = int(round(TAU * R / p))
        if abs(TAU * R / N - p) > 0.01 * p:
            raise ValueError(f'poulie {poulie} : 2π R / p = {TAU * R / p:.3f} creux, pas entier')
        j = round((s0 + l / 2 - s_ref) / p)     # dent de la courroie au milieu de cet arc (l'écart de pas s'y partage)
        a = a0 + (s_ref + j * p - s0) / R
        return cranter([[cx, cy, R]], N, profil, decalage, a, None, None, corde)
    # période rééchelonnée au pas réel ; segments du profil recoupés pour suivre les arcs (écart de corde)
    u = profil[:, 0] - (profil[0, 0] + profil[-1, 0]) / 2
    u = u * p / (profil[-1, 0] - profil[0, 0])
    Rmin = min(c[2] for c in cercles) - decalage - profil[:, 1].max()
    if Rmin <= 0:
        raise ValueError('décalage et profondeur plus grands que le plus petit rayon primitif')
    ds = math.sqrt(8 * Rmin * corde)
    U, H = [u[0]], [profil[0, 1]]
    for i in range(1, len(u)):
        k = max(1, math.ceil(abs(u[i] - u[i - 1]) / ds))
        for t in range(1, k + 1):
            U.append(u[i - 1] + (u[i] - u[i - 1]) * t / k)
            H.append(profil[i - 1, 1] + (profil[i, 1] - profil[i - 1, 1]) * t / k)
    U, H = np.array(U[:-1]), np.array(H[:-1])     # le dernier point est le premier de la période suivante
    Q = []
    for j in range(Z):
        for uj, hj in zip(U, H):
            P, nrm = _sur_chemin(M, L, s_ref + j * p + uj)
            Q.append(P + nrm * (decalage + hj))
    return np.array(Q)


def recoupements(Q):
    """auto_intersections, vectorisé (contours de plusieurs milliers de points : courroies crantées)."""
    Q = np.asarray(Q, float)
    A, B = Q, np.roll(Q, -1, axis=0)
    n, out = len(Q), []

    def orient(p, q, r):
        return (q[..., 0] - p[..., 0]) * (r[..., 1] - p[..., 1]) - (q[..., 1] - p[..., 1]) * (r[..., 0] - p[..., 0])
    for i in range(n - 2):
        j = np.arange(i + 2, n if i else n - 1)
        if not len(j):
            continue
        c, d = A[j], B[j]
        o1, o2 = orient(A[i], B[i], c), orient(A[i], B[i], d)
        o3, o4 = orient(c, d, A[i]), orient(c, d, B[i])
        k = np.nonzero((o1 * o2 < 0) & (o3 * o4 < 0))[0]
        out += [(i, int(j[x])) for x in k]
        if out:
            break
    return out


def lire_json(chemin):
    with open(chemin, encoding='utf-8') as f:
        return json.load(f)


def charger(chemin, matieres=None, strict=True, finesse=1):
    """Fiche lue et validée, résolue à la finesse demandée (1 : fichier autonome, 2 : site) ; ErreurFiche (toutes les erreurs)
    si elle est refusée et strict."""
    try:
        data = lire_json(chemin)
    except (OSError, json.JSONDecodeError) as e:
        raise ErreurFiche(f'{chemin} : illisible ({e})')
    f = Fiche(data, matieres, chemin, finesse)
    if f.erreurs and strict:
        raise ErreurFiche(f'{chemin} : fiche refusée ({len(f.erreurs)} erreur(s))\n  - ' + '\n  - '.join(f.erreurs))
    return f
