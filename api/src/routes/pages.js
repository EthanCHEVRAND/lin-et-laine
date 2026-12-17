// Les pages EJS. Elles affichent le squelette ; le JavaScript de chaque page appelle /api.
import { Router } from 'express';
import * as db from '../db.js';

export const pages = Router();

// Les phrases des boutons de demonstration : un clic remplit la recherche.
const EXEMPLES_RECHERCHE = [
  "une tenue chaude pour l'hiver à la montagne",
  'des chaussures pour marcher toute la journée sans avoir mal',
  'rester au sec sous la pluie',
  "tenue pour un entretien d'embauche",
  'un cadeau pour mon père',
  'habits pour traîner à la maison le dimanche',
  'aller au bureau à vélo',
  'je vais à la plage en août',
  'manteau pour affronter moins quinze degrés',
];

// Les produits de demonstration : un clic remplit le formulaire.
const EXEMPLES_PRODUIT = [
  {
    nom: 'Parka Grand Froid Mouthe', categorie: 'Manteaux', couleur: 'Noir', prix: 229,
    description: 'Longue parka garnie de duvet, capuche bordée de fausse fourrure et poignets coupe-vent. '
      + 'Pensée pour les hivers du Haut-Doubs, quand le thermomètre descend sous moins vingt.',
    question: 'manteau pour affronter moins quinze degrés',
  },
  {
    nom: 'Kimono de Plage Lagune', categorie: 'Chemises', couleur: 'Blanc', prix: 59,
    description: "Voile de coton léger et ample, à enfiler par-dessus un maillot. On le porte au bord de l'eau "
      + "pendant les vacances d'été pour se protéger du soleil.",
    question: 'je vais à la plage en août',
  },
];

const CATEGORIES = ['Manteaux', 'Pulls', 'Robes', 'Chemises', 'Pantalons', 'Chaussures', 'Accessoires', 'Sport'];

pages.get('/', (req, res) => res.render('recherche', {
  titre: 'Recherche', exemples: EXEMPLES_RECHERCHE, q: req.query.q || '',
}));

pages.get('/catalogue', (req, res) => res.render('catalogue', { titre: 'Catalogue', produits: db.tous() }));

pages.get('/produits/nouveau', (req, res) => res.render('produit', {
  titre: 'Nouveau produit', produit: null, exemples: EXEMPLES_PRODUIT, categories: CATEGORIES,
}));

pages.get('/produits/:id/modifier', (req, res) => {
  const produit = db.parId(Number(req.params.id));
  if (!produit) return res.status(404).send('Produit introuvable');
  return res.render('produit', { titre: 'Modifier un produit', produit, exemples: [], categories: CATEGORIES });
});

pages.get('/coulisses', (req, res) => res.render('coulisses', { titre: 'Coulisses' }));

pages.get('/labo', (req, res) => res.render('labo', { titre: 'Labo' }));
