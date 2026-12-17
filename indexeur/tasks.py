"""Les taches d'indexation Celery.

L'API Node depose un message dans la file Redis "indexation" a chaque evenement.
Ce worker le lit et met Chroma a jour. Les noms des taches doivent etre EXACTEMENT
ceux que l'API utilise (voir api/src/evenements.js) :

  indexer_produit(produit)       produit = dict {id, nom, categorie, couleur, prix, description}
  supprimer_produit(produit_id)  produit_id = int
  indexer_catalogue(produits)    produits = liste de dict
  reconcilier()                  tache planifiee (etape 5)

Pour chaque produit, ecrire son etat dans Redis, cle  indexation:<id>  (un hash) :
  {"etat": "en_cours" | "indexe", "maj": "HH:MM:SS"}
L'API ecrit deja "en_attente" ; la page Ajouter un produit lit cette cle toutes les 400 ms.

Pour que la page Coulisses affiche ce que fait l'indexeur, ajouter des lignes au journal :
  LPUSH journal '{"heure": "HH:MM:SS", "service": "indexeur", "message": "..."}'   puis LTRIM journal 0 49

Ce dont vous disposez :
  - embedding.py : vectoriser(textes) et texte_produit(produit)  (identique au service recherche)
  - celery_app.py : l'objet celery_app
  - le module redis (installe avec celery[redis])
  - pour Chroma : faites comme dans recherche/vecteurs.py (vous pouvez copier le fichier ici)

Variables d'environnement utiles (docker-compose.yml) :
  REDIS_URL, API_URL, DELAI_INDEXATION_S, CHROMA_HOTE, CHROMA_PORT
"""
import os
import time
from datetime import datetime

import requests
from redis import Redis

import embedding
from celery_app import celery_app  # noqa: F401
import vecteurs

REDIS_URL = os.environ.get("REDIS_URL", "redis://localhost:6379/0")
API_URL = os.environ.get("API_URL", "http://localhost:3000")
DELAI_INDEXATION_S = float(os.environ.get("DELAI_INDEXATION_S", "3"))
redis = Redis.from_url(REDIS_URL, decode_responses=True)


def heure():
    return datetime.now().strftime("%H:%M:%S")


def journal(message):
    import json

    ligne = json.dumps({"heure": heure(), "service": "indexeur", "message": message})
    redis.lpush("journal", ligne)
    redis.ltrim("journal", 0, 49)


def mettre_etat(produit_id, etat):
    redis.hset(f"indexation:{produit_id}", mapping={"etat": etat, "maj": heure()})


def ranger(produits):
    if not produits:
        return
    textes = [embedding.texte_produit(produit) for produit in produits]
    embeddings = embedding.vectoriser(textes)
    metadonnees = [
        {
            "nom": produit["nom"],
            "categorie": produit["categorie"],
            "couleur": produit.get("couleur") or "",
            "prix": float(produit["prix"]),
            "description": produit["description"],
        }
        for produit in produits
    ]
    vecteurs.collection().upsert(
        ids=[str(produit["id"]) for produit in produits],
        embeddings=embeddings,
        documents=textes,
        metadatas=metadonnees,
    )


@celery_app.task(name="indexer_produit")
def indexer_produit(produit):
    produit_id = produit["id"]
    mettre_etat(produit_id, "en_cours")
    journal(f"produit {produit_id} : indexation en cours")
    if DELAI_INDEXATION_S > 0:
        time.sleep(DELAI_INDEXATION_S)
    ranger([produit])
    mettre_etat(produit_id, "indexe")
    journal(f"produit {produit_id} : indexe")


@celery_app.task(name="supprimer_produit")
def supprimer_produit(produit_id):
    identifiant = str(produit_id)
    vecteurs.collection().delete(ids=[identifiant])
    redis.delete(f"indexation:{identifiant}")
    journal(f"produit {identifiant} : vecteur supprime")


@celery_app.task(name="indexer_catalogue")
def indexer_catalogue(produits):
    if not produits:
        journal("catalogue vide : aucun vecteur a indexer")
        return
    for produit in produits:
        mettre_etat(produit["id"], "en_cours")
    if DELAI_INDEXATION_S > 0:
        time.sleep(DELAI_INDEXATION_S)
    ranger(produits)
    for produit in produits:
        mettre_etat(produit["id"], "indexe")
    journal(f"catalogue indexe : {len(produits)} vecteurs")


@celery_app.task(name="reconcilier")
def reconcilier():
    reponse = requests.get(f"{API_URL}/api/produits", timeout=10)
    reponse.raise_for_status()
    produits = reponse.json()
    produits_par_id = {str(produit["id"]): produit for produit in produits}

    collection = vecteurs.collection()
    ids_chroma = {str(identifiant) for identifiant in collection.get(include=[])["ids"]}

    ids_manquants = set(produits_par_id) - ids_chroma
    if ids_manquants:
        ranger([produits_par_id[identifiant] for identifiant in ids_manquants])
        for identifiant in ids_manquants:
            mettre_etat(identifiant, "indexe")

    ids_en_trop = ids_chroma - set(produits_par_id)
    if ids_en_trop:
        collection.delete(ids=list(ids_en_trop))

    journal(
        f"reconciliation : {len(ids_manquants)} ajoutes, "
        f"{len(ids_en_trop)} supprimes"
    )
