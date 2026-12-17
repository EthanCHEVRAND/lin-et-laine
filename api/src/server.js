// Point d'entree de l'API Lin & Laine.
import express from 'express';
import { fileURLToPath } from 'node:url';
import * as db from './db.js';
import * as evenements from './evenements.js';
import { connecter, journal } from './redis.js';
import { api } from './routes/api.js';
import { pages } from './routes/pages.js';

const racine = fileURLToPath(new URL('..', import.meta.url));
const app = express();
app.set('view engine', 'ejs');
app.set('views', `${racine}views`);
app.use(express.json());
app.use(express.static(`${racine}public`));
app.use('/api', api);
app.use('/', pages);

await connecter();

// Premier demarrage : on remplit SQLite, puis on demande l'indexation de tout le catalogue.
const inseres = db.initialiser(process.env.DONNEES_PATH || '../donnees/produits.json');
if (inseres.length > 0) {
  await journal(`premier demarrage : ${inseres.length} produits inseres dans SQLite`);
  await evenements.catalogueAIndexer(inseres);
}

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => console.log(`[api] Lin & Laine sur http://localhost:${PORT}`));
