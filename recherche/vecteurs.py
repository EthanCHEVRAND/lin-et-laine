"""La base vectorielle : Chroma, qui tourne dans son propre conteneur (service "chroma").

On lui donne nous-memes les vecteurs (embedding_function=None) :
c'est notre modele qui calcule, Chroma ne fait que ranger et chercher.
"""
import os

import chromadb

COLLECTION = "produits"


def collection():
    """Renvoie la collection Chroma "produits" (la cree si elle n'existe pas)."""
    hote = os.environ.get("CHROMA_HOTE", "localhost")
    port = int(os.environ.get("CHROMA_PORT", "8000"))
    client = chromadb.HttpClient(host=hote, port=port)
    return client.get_or_create_collection(
        name=COLLECTION,
        configuration={"hnsw": {"space": "cosine"}},
        embedding_function=None,
    )
