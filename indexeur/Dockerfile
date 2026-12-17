FROM python:3.12-slim

WORKDIR /indexeur
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Pas de port : le worker ne recoit aucune requete HTTP, il lit la file.
# -B : le meme processus lance aussi le planificateur (celery beat) pour la tache periodique.
CMD ["celery", "-A", "tasks", "worker", "-B", "--loglevel=INFO", "--concurrency=1", "--queues=indexation"]
