// Un seul client Redis pour toute l'API : la file, l'etat d'indexation, le journal.
import { createClient } from 'redis';

export const redis = createClient({ url: process.env.REDIS_URL || 'redis://localhost:6379' });
redis.on('error', (e) => console.error('[redis]', e.message));

export async function connecter() {
  if (!redis.isOpen) await redis.connect();
}

// Une ligne dans le journal partage (lu par la page Coulisses).
export async function journal(message) {
  const ligne = { heure: new Date().toLocaleTimeString('fr-FR'), service: 'api', message };
  await redis.lPush('journal', JSON.stringify(ligne));
  await redis.lTrim('journal', 0, 49);
  console.log(`[api] ${message}`);
}

export async function etatIndexation(id) {
  const h = await redis.hGetAll(`indexation:${id}`);
  return h.etat ? h : { etat: 'inconnu' };
}

export async function marquerEnAttente(ids) {
  const heure = new Date().toLocaleTimeString('fr-FR');
  for (const id of ids) await redis.hSet(`indexation:${id}`, { etat: 'en_attente', maj: heure });
}
