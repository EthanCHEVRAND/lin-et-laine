"""La base vectorielle partagee avec le service de recherche."""
import os

import chromadb

COLLECTION = "produits"


def collection():
    hote = os.environ.get("CHROMA_HOTE", "localhost")
    port = int(os.environ.get("CHROMA_PORT", "8000"))
    client = chromadb.HttpClient(host=hote, port=port)
    return client.get_or_create_collection(
        name=COLLECTION,
        configuration={"hnsw": {"space": "cosine"}},
        embedding_function=None,
    )
