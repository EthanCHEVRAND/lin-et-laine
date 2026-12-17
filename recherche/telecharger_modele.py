"""Telecharge le modele d'embedding dans le volume partage, une seule fois.

Lance par le service "modele" de docker compose. Les services recherche et
indexeur attendent qu'il ait fini, puis lisent le meme dossier /modeles.
"""
import time

import embedding

debut = time.perf_counter()
print(f"[modele] {embedding.MODELE} -> {embedding.DOSSIER_MODELES}", flush=True)
v = embedding.vectoriser(["bonjour"])[0]
print(f"[modele] pret : {len(v)} dimensions, {time.perf_counter() - debut:.1f} s", flush=True)
