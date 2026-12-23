#!/usr/bin/env bash
# Vérification en une seule commande (Git Bash sous Windows, ou bash sous Linux).
#   ./check.sh            suite complète : tests Python des outils (outils/**/test_*.py, y compris la relecture de
#                         tous les GLB de la bibliothèque), puis outils/verifier.py (reconstruit le fichier autonome et
#                         le site, lance ?debug&test dans Chromium sur les deux : 226 tests, écart nœud outil / MGD,
#                         erreurs console ; site : chargement à la demande des organes internes)
#   ./check.sh <filtre>   seulement les tests Python dont le nom contient <filtre> (unittest -k), sans le navigateur
# Code de sortie : 0 si tout passe, 1 sinon.
set -u
cd "$(dirname "$0")" || exit 1

VENV=outils/.venv/Scripts/python.exe                                # Windows
[ -x "$VENV" ] || VENV=outils/.venv/bin/python                      # Linux
if [ ! -x "$VENV" ]; then
  echo "ÉCHEC : environnement outils/.venv introuvable (voir outils/requirements.txt)"
  exit 1
fi
if command -v py >/dev/null 2>&1; then PY312=(py -3.12); else PY312=(python3); fi

echec=0
filtre=()
[ $# -gt 0 ] && filtre=(-k "$1")

journal=$(mktemp)
trap 'rm -f "$journal"' EXIT

etape() {
  local nom=$1; shift
  echo "== $nom"
  local debut=$SECONDS code
  "$@" 2>&1 | tee "$journal"
  code=${PIPESTATUS[0]}
  if [ $code -eq 0 ]; then
    echo "-- $nom : OK ($((SECONDS - debut)) s)"
  elif [ $code -eq 5 ] && [ ${#filtre[@]} -gt 0 ] && grep -q "^NO TESTS RAN" "$journal"; then
    # unittest (Python 3.12) rend 5 quand aucun test n'a tourné : avec un filtre, ce dossier n'a aucun test de ce nom. Mais il
    # rend 5 aussi quand un setUpClass échoue (aucun test n'a tourné, « FAILED (errors=…) ») : seul « NO TESTS RAN » compte.
    echo "-- $nom : aucun test pour ce filtre"
  else
    echo "-- $nom : ÉCHEC (code $code, $((SECONDS - debut)) s)"
    echec=1
  fi
}

# Tests Python : un dossier d'outils à la fois (chaque fichier de test ajoute son dossier au chemin d'import).
for d in $(find outils -path outils/.venv -prune -o -name 'test_*.py' -print | xargs -n1 dirname | sort -u); do
  etape "tests Python de $d" "$VENV" -B -m unittest discover -s "$d" -p 'test_*.py' "${filtre[@]}"
done

if [ $# -eq 0 ]; then
  etape "verifier.py (fichier autonome et site, tests intégrés dans Chromium)" "${PY312[@]}" outils/verifier.py
fi

echo
if [ $echec -eq 0 ]; then echo "check.sh : TOUT EST VERT"; else echo "check.sh : ÉCHEC"; fi
exit $echec
