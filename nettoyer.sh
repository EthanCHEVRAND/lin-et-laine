#!/usr/bin/env bash
# Arrête la démo Lin & Laine, supprime ses conteneurs et ses images.
#   ./nettoyer.sh          garde les volumes (modèle 1 Go, catalogue, index)
#   ./nettoyer.sh --tout   supprime aussi les volumes : tout repart de zéro
# Ne touche à aucun autre projet Docker de la machine.
set -euo pipefail
cd "$(dirname "$0")"

if [ "${1:-}" = "--tout" ]; then
  echo "Arrêt, suppression des conteneurs, des images et des volumes…"
  docker compose down --rmi all --volumes --remove-orphans
else
  echo "Arrêt, suppression des conteneurs et des images (volumes gardés)…"
  docker compose down --rmi all --remove-orphans
fi

echo
echo "Restant pour ce projet :"
docker ps -a --filter "label=com.docker.compose.project=demo-lin-et-laine" --format "  conteneur {{.Names}}"
docker volume ls --filter "label=com.docker.compose.project=demo-lin-et-laine" --format "  volume {{.Name}}"
echo "Pour relancer : docker compose up -d --build"
