"""Le microservice de recherche (Flask).

Il ne connait ni SQLite, ni Redis, ni Celery. Il sait faire une chose :
une phrase entre, les K produits les plus proches sortent.

  GET  /sante                     le service repond                       (donne)
  GET  /vecteur?texte=...         a quoi ressemble un embedding           (donne)
  GET  /similarite?a=...&b=...    la similarite cosinus entre deux phrases (donne)
  GET  /stats                     nombre de vecteurs, modele, dimension
  POST /recherche   {q, k}        les K plus proches voisins

L'API Node appelle /recherche, /stats, /vecteur et /similarite (voir api/src/recherche.js).
"""
import math
import time

from flask import Flask, jsonify, request

import embedding
import vecteurs

app = Flask(__name__)


@app.get("/sante")
def sante():
    return jsonify(ok=True, service="recherche")


@app.get("/stats")
def stats():
    collection = vecteurs.collection()
    dimension = len(embedding.vectoriser(["dimension"])[0])
    return jsonify(vecteurs=collection.count(), modele=embedding.MODELE, dimension=dimension)


@app.post("/recherche")
def recherche():
    corps = request.get_json(silent=True) or {}
    q = (corps.get("q") or "").strip()
    k = max(1, min(int(corps.get("k", 5)), 20))
    if not q:
        return jsonify(erreur="le champ q est obligatoire"), 400

    categorie = (corps.get("categorie") or "").strip()

    debut_embedding = time.perf_counter()
    vecteur = embedding.vectoriser([q])[0]
    fin_embedding = time.perf_counter()

    arguments = {
        "query_embeddings": [vecteur],
        "n_results": k,
        "include": ["metadatas", "distances"],
    }
    if categorie:
        arguments["where"] = {"categorie": categorie}

    debut_recherche = time.perf_counter()
    reponse = vecteurs.collection().query(**arguments)
    fin_recherche = time.perf_counter()

    resultats = []
    for identifiant, metadonnees, distance in zip(
        reponse["ids"][0],
        reponse["metadatas"][0],
        reponse["distances"][0],
    ):
        resultats.append({
            "id": int(identifiant),
            "score": round(1 - distance, 3),
            **(metadonnees or {}),
        })

    return jsonify(
        q=q,
        k=k,
        resultats=resultats,
        duree_ms={
            "embedding": round((fin_embedding - debut_embedding) * 1000, 1),
            "recherche": round((fin_recherche - debut_recherche) * 1000, 1),
        },
    )


@app.get("/vecteur")
def vecteur():
    texte = request.args.get("texte", "")
    v = embedding.vectoriser([texte])[0]
    return jsonify(texte=texte, dimension=len(v), debut=[round(x, 3) for x in v[:8]])


@app.get("/similarite")
def similarite():
    a, b = request.args.get("a", ""), request.args.get("b", "")
    va, vb = embedding.vectoriser([a, b])
    produit_scalaire = sum(x * y for x, y in zip(va, vb))
    normes = math.sqrt(sum(x * x for x in va)) * math.sqrt(sum(y * y for y in vb))
    return jsonify(a=a, b=b, similarite=round(produit_scalaire / normes, 3))


# Charger le modele au demarrage plutot qu'a la premiere requete.
embedding.modele()

# Evite un avertissement "import inutilise" tant que /recherche n'est pas ecrit.
_ = (time, vecteurs)
