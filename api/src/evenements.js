// Publier un evenement = deposer une tache dans la file Celery "indexation".
//
// Rappel de la seance 2 : une file Celery sur Redis est une LISTE Redis.
// Deposer une tache = LPUSH d'un message JSON au format "protocole v2" de Celery.
// Le worker Python (indexeur) fait BRPOP sur la meme liste.
//
// Les routes (routes/api.js) appellent ces fonctions pour publier les evenements.
import { randomUUID } from 'node:crypto';
import { redis, journal, marquerEnAttente } from './redis.js';

const FILE = process.env.CELERY_QUEUE || 'indexation';

// Le format d'un message Celery (donne : c'est le protocole publie par Celery).
// tache : le nom de la tache Python, ex. 'indexer_produit'
// args  : la liste des arguments, ex. [produit]
function messageCelery(tache, args) {
  const id = randomUUID();
  const corps = Buffer
    .from(JSON.stringify([args, {}, { callbacks: null, errbacks: null, chain: null, chord: null }]))
    .toString('base64');
  return {
    body: corps,
    'content-encoding': 'utf-8',
    'content-type': 'application/json',
    headers: {
      lang: 'py', task: tache, id, root_id: id, parent_id: null, group: null,
      argsrepr: JSON.stringify(args).slice(0, 200), kwargsrepr: '{}',
      origin: 'lin-et-laine-api@node', retries: 0, eta: null, expires: null, timelimit: [null, null],
    },
    properties: {
      correlation_id: id, reply_to: randomUUID(), delivery_mode: 2,
      delivery_info: { exchange: '', routing_key: FILE },
      priority: 0, body_encoding: 'base64', delivery_tag: randomUUID(),
    },
  };
}

// Deposer une tache Celery dans la liste Redis.
async function deposer(tache, args) {
  const message = JSON.stringify(messageCelery(tache, args));
  await redis.lPush(FILE, message);
}

export async function produitAjoute(produit) {
  await marquerEnAttente([produit.id]);
  await deposer('indexer_produit', [produit]);
  await journal(`produit ajoute (${produit.id}) : indexer_produit publie`);
}

export async function produitModifie(produit) {
  await marquerEnAttente([produit.id]);
  await deposer('indexer_produit', [produit]);
  await journal(`produit modifie (${produit.id}) : indexer_produit publie`);
}

export async function produitSupprime(id) {
  await deposer('supprimer_produit', [id]);
  await journal(`produit supprime (${id}) : supprimer_produit publie`);
}

export async function catalogueAIndexer(produits) {
  await marquerEnAttente(produits.map((produit) => produit.id));
  await deposer('indexer_catalogue', [produits]);
  await journal(`indexation du catalogue (${produits.length} produits) demandee`);
}

// Donne : le nombre de messages en attente dans la file (affiche par la page Coulisses).
export async function tailleFile() {
  return redis.lLen(FILE);
}

void messageCelery;
