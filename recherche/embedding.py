"""Le modele d'embedding : un texte entre, une liste de nombres sort.

Ce fichier est IDENTIQUE dans recherche/ et dans indexeur/.
Regle d'or : la requete et les produits doivent passer par le MEME modele.
Deux modeles differents produisent des vecteurs qui ne se comparent pas.
"""
import glob
import os
import warnings
from functools import lru_cache

from fastembed import TextEmbedding

MODELE = os.environ.get("MODELE_EMBEDDING", "sentence-transformers/paraphrase-multilingual-mpnet-base-v2")
DOSSIER_MODELES = os.environ.get("DOSSIER_MODELES", "/modeles")


warnings.filterwarnings("ignore", message=".*mean pooling.*")


@lru_cache(maxsize=1)
def modele():
    # Charge une seule fois par processus (quelques secondes, puis tout est en memoire).
    # Si le service "modele" l'a deja telecharge, on le lit directement sur le disque :
    # aucun acces reseau, la demo marche meme sans internet.
    local = glob.glob(f"{DOSSIER_MODELES}/models--*--{MODELE.split('/')[-1]}/snapshots/*/")
    if local:
        return TextEmbedding(MODELE, cache_dir=DOSSIER_MODELES, specific_model_path=local[0])
    return TextEmbedding(MODELE, cache_dir=DOSSIER_MODELES)


def vectoriser(textes):
    """Liste de textes -> liste de vecteurs (listes de float)."""
    return [v.tolist() for v in modele().embed(list(textes))]


def texte_produit(produit):
    """Le texte qu'on donne au modele pour un produit : nom, categorie, description."""
    return f"{produit['nom']}. {produit['categorie']}. {produit['description']}"
