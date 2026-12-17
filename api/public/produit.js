// Page Ajouter / Modifier : on enregistre, puis on suit l'indexation en direct.
const $ = (s) => document.querySelector(s);
const formulaire = $('#formulaire');
let question = '';

document.querySelectorAll('[data-exemple]').forEach((b) => b.addEventListener('click', () => {
  const e = window.EXEMPLES[Number(b.dataset.exemple)];
  for (const champ of ['nom', 'categorie', 'couleur', 'prix', 'description']) $(`#${champ}`).value = e[champ];
  question = e.question;
}));

function pastille(n, classe) {
  $(`#e${n}`).className = `pastille ${classe}`;
  $(`#e${n}`).textContent = classe === 'ok' ? '✓' : n;
}

async function suivre(id) {
  const debut = Date.now();
  const tour = async () => {
    const { etat, maj } = await fetch(`/api/produits/${id}/indexation`).then((r) => r.json());
    const badge = $('#etat');
    badge.className = `badge ${etat}`;
    badge.textContent = { en_attente: 'en attente dans la file', en_cours: 'en cours', indexe: `indexé à ${maj}` }[etat] || etat;
    if (etat === 'indexe') {
      pastille(3, 'ok');
      pastille(4, 'ok');
      const secondes = ((Date.now() - debut) / 1000).toFixed(1);
      const lien = question
        ? `<a class="bouton principal" href="/?q=${encodeURIComponent(question)}">Chercher : « ${question} »</a>`
        : '<a class="bouton principal" href="/">Aller à la recherche</a>';
      $('#suite').innerHTML = `Trouvable ${secondes} s après le clic. ${lien}`;
      return;
    }
    pastille(3, 'attente');
    setTimeout(tour, 400);
  };
  tour();
}

formulaire.addEventListener('submit', async (e) => {
  e.preventDefault();
  [1, 2, 3, 4].forEach((n) => pastille(n, ''));
  $('#suite').textContent = '';
  const donnees = Object.fromEntries(new FormData(formulaire));
  const id = formulaire.dataset.id;
  const rep = await fetch(id ? `/api/produits/${id}` : '/api/produits', {
    method: id ? 'PUT' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(donnees),
  });
  const produit = await rep.json();
  if (!rep.ok) {
    $('#suite').innerHTML = `<span class="erreur">${produit.erreur}</span>`;
    return;
  }
  pastille(1, 'ok');
  pastille(2, 'ok');
  suivre(produit.id);
});
