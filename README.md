# Lin & Laine : l'exercice

Une boutique de mode avec une recherche en langage naturel, en six services.
Le sujet complet est dans `exercice-lin-et-laine.pdf` (sur Moodle).

## Lancer

```sh
docker compose up -d --build
```

Puis ouvrir http://localhost:3000. Si le port 3000 est déjà pris :

```sh
API_PORT=3100 docker compose up -d --build
```

Le premier lancement télécharge le modèle d'embedding (1 Go) dans un volume Docker.
Connexion lente ? Prenez le petit modèle (220 Mo, résultats moins bons) :

```sh
MODELE_EMBEDDING=sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2 docker compose up -d --build
```

## Ce qui est donné, ce qui est à faire

| Dossier | Donné | À faire |
|---|---|---|
| `docker-compose.yml` | complet | rien |
| `donnees/produits.json` | 48 produits | rien |
| `api/` (Node + EJS) | pages, routes, SQLite, recherche par mots-clés | `src/evenements.js` : publier les événements dans la file |
| `recherche/` (Flask) | `/sante`, `/vecteur`, `/similarite`, `embedding.py` | `vecteurs.py`, `/stats`, `/recherche` |
| `indexeur/` (Celery) | Dockerfile, dépendances, `embedding.py`, `celery_app.py` | `tasks.py` en entier, la tâche planifiée |

Chaque fichier à compléter contient des `TODO` qui disent quoi écrire.

## Commandes utiles

```sh
docker compose logs -f indexeur          # ce que fait l'indexeur
docker compose logs -f api recherche     # les deux autres
docker compose up -d --build indexeur    # reconstruire un seul service après une modification
docker compose exec redis redis-cli LLEN indexation   # messages en attente dans la file
docker compose down -v                   # tout arrêter ET effacer les volumes (base, index)
```

## C'est fini quand

1. La page **Coulisses** affiche 48 produits et 48 vecteurs.
2. Les boutons de la page **Recherche** donnent des résultats dans la colonne de droite.
3. **Ajouter un produit** → « Exemple : Parka Grand Froid Mouthe » : les quatre étapes passent au vert,
   puis la parka sort 1re sur « manteau pour affronter moins quinze degrés ».
4. Supprimer ce produit dans le **Catalogue** : il disparaît de la recherche par le sens.
