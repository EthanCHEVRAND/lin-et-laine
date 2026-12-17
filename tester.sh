#!/usr/bin/env bash
set -euo pipefail

API_URL="${API_URL:-http://localhost:3000}"

echo "1/4 - Vérification des services"
curl --noproxy '*' --fail --silent --show-error "$API_URL/api/coulisses" >/tmp/lin-coulisses.json
python3 - <<'PY'
import json
with open("/tmp/lin-coulisses.json", encoding="utf-8") as f:
    data = json.load(f)
print(f"  produits SQLite: {data['produits']}")
print(f"  vecteurs Chroma: {data['index']['vecteurs']}")
print(f"  modele: {data['index']['modele']}")
assert data["produits"] == 48
assert data["index"]["vecteurs"] == 48
PY

echo "2/4 - Ajout du produit de test"
produit=$(curl --noproxy '*' --fail --silent --show-error \
  -X POST "$API_URL/api/produits" \
  -H "Content-Type: application/json" \
  -d '{"nom":"Parka Grand Froid Mouthe","categorie":"Manteaux","couleur":"bleu","prix":289,"description":"Manteau parka grand froid pour affronter moins quinze degres en montagne, neige profonde, hiver extreme et temps glacial"}')
id=$(python3 -c 'import json,sys; print(json.loads(sys.argv[1])["id"])' "$produit")
echo "  produit cree: $id"

echo "3/4 - Attente de l'indexation"
etat=""
for _ in $(seq 1 30); do
  etat=$(curl --noproxy '*' --fail --silent --show-error "$API_URL/api/produits/$id/indexation")
  echo "  $etat"
  if [[ "$etat" == *'"etat":"indexe"'* ]]; then
    break
  fi
  sleep 1
done
[[ "$etat" == *'"etat":"indexe"'* ]] || {
  echo "  échec: le produit n'a pas été indexé"
  exit 1
}

echo "4/4 - Recherche puis suppression"
curl --noproxy '*' --fail --silent --show-error \
  "$API_URL/api/recherche?q=manteau%20pour%20affronter%20moins%20quinze%20degres&k=5" \
  >/tmp/lin-recherche.json
python3 - "$id" <<'PY'
import json
import sys

produit_id = int(sys.argv[1])
with open("/tmp/lin-recherche.json", encoding="utf-8") as f:
    resultats = json.load(f)["resultats"]
print("  premiers produits:")
for index, resultat in enumerate(resultats, 1):
    print(f"    {index}. {resultat['nom']} ({resultat['score']})")
if not any(resultat["id"] == produit_id for resultat in resultats):
    raise SystemExit("  échec: la Parka n'apparait pas dans les résultats")
PY

curl --noproxy '*' --fail --silent --show-error \
  -X DELETE "$API_URL/api/produits/$id" >/dev/null

for _ in $(seq 1 20); do
  curl --noproxy '*' --fail --silent --show-error "$API_URL/api/coulisses" >/tmp/lin-coulisses.json
  count=$(python3 -c 'import json; print(json.load(open("/tmp/lin-coulisses.json"))["index"]["vecteurs"])')
  if [[ "$count" -eq 48 ]]; then
    echo "  suppression vérifiée: retour à 48 vecteurs"
    exit 0
  fi
  sleep 1
done

echo "  échec: le vecteur de test n'a pas été supprimé"
exit 1
