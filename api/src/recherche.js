// Appels HTTP au microservice de recherche (Flask).
// L'API ne calcule aucun vecteur : elle demande a un autre service.
const URL = process.env.RECHERCHE_URL || 'http://localhost:5001';

async function appeler(chemin, options = {}) {
  const rep = await fetch(`${URL}${chemin}`, { ...options, signal: AbortSignal.timeout(15000) });
  if (!rep.ok) throw new Error(`recherche ${rep.status}`);
  return rep.json();
}

export const rechercher = (q, k, categorie) => appeler('/recherche', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ q, k, categorie }),
});
export const stats = () => appeler('/stats');
export const similarite = (a, b) => appeler(`/similarite?a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}`);
export const vecteur = (texte) => appeler(`/vecteur?texte=${encodeURIComponent(texte)}`);
