"""Configuration Celery : ou est la file, et quelle tache revient a intervalle regulier."""
import os

from celery import Celery

FILE = os.environ.get("CELERY_QUEUE", "indexation")

celery_app = Celery("indexeur", broker=os.environ.get("CELERY_BROKER_URL", "redis://redis:6379/0"))
celery_app.conf.update(
    task_default_queue=FILE,
    task_ignore_result=True,          # l'etat de chaque produit est ecrit dans Redis par la tache
    worker_prefetch_multiplier=1,     # un message a la fois : l'ordre d'arrivee est respecte
    broker_connection_retry_on_startup=True,
    beat_schedule={
        "reconcilier-periodiquement": {
            "task": "reconcilier",
            "schedule": float(os.environ.get("RECONCILIATION_MINUTES", "30")) * 60,
            "options": {"queue": FILE},
        },
    },
)
