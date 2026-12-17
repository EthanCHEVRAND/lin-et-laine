#!/usr/bin/env bash
# Construit les images de la démo Lin & Laine et lance tous les conteneurs.
#   ./start.sh                  sur http://localhost:3000
#   API_PORT=3100 ./start.sh    si le port 3000 est déjà pris
# Premier lancement : le service modele télécharge le modèle (1 Go), compter quelques minutes.
set -euo pipefail
cd "$(dirname "$0")"
PORT="${API_PORT:-3000}"

if ! docker info >/dev/null 2>&1; then
  if [ "$(id -u)" -ne 0 ]; then
    echo "Le daemon Docker n'est pas démarré. Relancez avec : sudo ./start.sh" >&2
    exit 1
  fi
  echo "Démarrage du service Docker…"
  systemctl start docker
fi

echo "Construction des images et démarrage des conteneurs…"
DOCKER_BUILDKIT=0 docker compose up -d --build

echo
echo "Attente de l'indexation du catalogue…"
for _ in $(seq 1 60); do
  etat=$(curl -s --max-time 3 "http://localhost:$PORT/api/coulisses" || true)
  produits=$(printf '%s' "$etat" | sed -nE 's/.*"produits":([0-9]+).*/\1/p')
  vecteurs=$(printf '%s' "$etat" | sed -nE 's/.*"vecteurs":([0-9]+).*/\1/p')
  if [ -n "$produits" ] && [ "$produits" = "$vecteurs" ]; then
    echo "Prêt : $produits produits, $vecteurs vecteurs."
    break
  fi
  sleep 3
done
if [ -z "${produits:-}" ] || [ "$produits" != "${vecteurs:-}" ]; then
  echo "Pas encore prêt (produits : ${produits:-?}, vecteurs : ${vecteurs:-?}). Voir : docker compose logs indexeur"
fi

echo
docker compose ps --format "  {{.Service}}  {{.Status}}"
echo
echo "Boutique : http://localhost:$PORT"
