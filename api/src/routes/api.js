// Les routes JSON. Le front (EJS + un peu de JavaScript) ne passe que par elles.
import { Router } from 'express';
import * as db from '../db.js';
import * as evenements from '../evenements.js';
import * as recherche from '../recherche.js';
import { redis, etatIndexation } from '../redis.js';

export const api = Router();

const CHAMPS = ['nom', 'categorie', 'prix', 'description'];

function valider(corps) {
  const manquants = CHAMPS.filter((c) => corps[c] === undefined || String(corps[c]).trim() === '');
  if (manquants.length) return `champs obligatoires manquants : ${manquants.join(', ')}`;
  if (Number.isNaN(Number(corps.prix))) return 'prix doit etre un nombre';
  return null;
}

// ---------------------------------------------------------------- catalogue (SQLite)
api.get('/produits', (req, res) => res.json(db.tous()));

api.get('/produits/:id', (req, res) => {
  const p = db.parId(Number(req.params.id));
  return p ? res.json(p) : res.status(404).json({ erreur: 'produit introuvable' });
});

api.post('/produits', async (req, res) => {
  const erreur = valider(req.body);
  if (erreur) return res.status(400).json({ erreur });
  const produit = db.creer({ ...req.body, prix: Number(req.body.prix) });
  await evenements.produitAjoute(produit);          // l'API ne vectorise rien : elle previent
  return res.status(201).json(produit);
});

api.put('/produits/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!db.parId(id)) return res.status(404).json({ erreur: 'produit introuvable' });
  const erreur = valider(req.body);
  if (erreur) return res.status(400).json({ erreur });
  const produit = db.modifier(id, { ...req.body, prix: Number(req.body.prix) });
  await evenements.produitModifie(produit);
  return res.json(produit);
});

api.delete('/produits/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!db.supprimer(id)) return res.status(404).json({ erreur: 'produit introuvable' });
  await evenements.produitSupprime(id);
  return res.status(204).end();
});

api.get('/produits/:id/indexation', async (req, res) => res.json(await etatIndexation(req.params.id)));

api.post('/indexation/catalogue', async (req, res) => {
  const produits = db.tous();
  await evenements.catalogueAIndexer(produits);
  res.status(202).json({ produits: produits.length });
});

// ---------------------------------------------------------------- recherche
// Recherche semantique : on delegue au microservice Flask.
api.get('/recherche', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.status(400).json({ erreur: 'parametre q obligatoire' });
  try {
    return res.json(await recherche.rechercher(q, Number(req.query.k) || 5, req.query.categorie));
  } catch (e) {
    // Le service de recherche est tombe : le reste de la boutique continue de marcher.
    return res.status(503).json({ erreur: `service de recherche indisponible (${e.message})` });
  }
});

// Recherche "classique" avec SQL LIKE, pour comparer.
api.get('/recherche/mots-cles', (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.status(400).json({ erreur: 'parametre q obligatoire' });
  res.json(db.rechercheMotsCles(q, req.query.mode === 'mots' ? 'mots' : 'phrase', Number(req.query.k) || 5));
});

// ---------------------------------------------------------------- labo et coulisses
api.get('/labo/similarite', async (req, res) => {
  try {
    const [sim, va, vb] = await Promise.all([
      recherche.similarite(req.query.a || '', req.query.b || ''),
      recherche.vecteur(req.query.a || ''),
      recherche.vecteur(req.query.b || ''),
    ]);
    res.json({ ...sim, vecteur_a: va, vecteur_b: vb });
  } catch (e) {
    res.status(503).json({ erreur: `service de recherche indisponible (${e.message})` });
  }
});

api.get('/coulisses', async (req, res) => {
  let index = null;
  try { index = await recherche.stats(); } catch { /* service indisponible */ }
  const journal = (await redis.lRange('journal', 0, 14)).map((l) => JSON.parse(l));
  res.json({
    produits: db.nombre(),
    file: await evenements.tailleFile(),
    index,
    journal,
  });
});
