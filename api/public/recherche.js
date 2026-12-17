// Page Recherche : la meme question envoyee aux deux recherches, cote a cote.
const $ = (s) => document.querySelector(s);
let mode = 'phrase';

const echapper = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function carte(p, rang, score) {
  const jauge = score === undefined ? '' : `
    <span class="score"><span class="jauge"><i style="width:${Math.max(0, score) * 100}%"></i></span>${score.toFixed(2)}</span>`;
  return `<div class="produit">
    <div class="ligne1"><span><span class="rang">${rang}.</span> <span class="nom">${echapper(p.nom)}</span></span>${jauge}</div>
    <div class="meta">${echapper(p.categorie)} · ${echapper(p.couleur || '')} · ${Number(p.prix).toFixed(0)} €</div>
    <div class="desc">${echapper(p.description)}</div>
  </div>`;
}

async function chercherMotsCles(q, k) {
  const r = await fetch(`/api/recherche/mots-cles?q=${encodeURIComponent(q)}&mode=${mode}&k=${k}`).then((x) => x.json());
  $('#sql').textContent = r.sql;
  const bilan = $('#bilan-sql');
  bilan.textContent = r.total === 0 ? 'Aucun résultat.' : `${r.total} produit(s) trouvé(s), sans aucun ordre de pertinence.`;
  bilan.className = `bilan${r.total === 0 ? ' vide' : ''}`;
  $('#res-sql').innerHTML = r.resultats.map((p, i) => carte(p, i + 1)).join('');
}

async function chercherSens(q, k) {
  $('#bilan-sens').textContent = 'Recherche…';
  $('#res-sens').innerHTML = '';
  const rep = await fetch(`/api/recherche?q=${encodeURIComponent(q)}&k=${k}`);
  const r = await rep.json();
  if (!rep.ok) {
    $('#bilan-sens').innerHTML = `<div class="erreur">${echapper(r.erreur)}</div>`;
    $('#duree').textContent = '';
    return;
  }
  $('#bilan-sens').textContent = `Les ${r.resultats.length} produits les plus proches du sens de la question.`;
  $('#duree').textContent = `embedding ${r.duree_ms.embedding} ms · recherche ${r.duree_ms.recherche} ms`;
  $('#res-sens').innerHTML = r.resultats.map((p, i) => carte(p, i + 1, p.score)).join('');
}

function lancer() {
  const q = $('#q').value.trim();
  if (!q) return;
  const k = $('#k').value;
  history.replaceState(null, '', `/?q=${encodeURIComponent(q)}`);
  chercherMotsCles(q, k);
  chercherSens(q, k);
}

$('#formulaire').addEventListener('submit', (e) => { e.preventDefault(); lancer(); });
$('#k').addEventListener('change', lancer);
document.querySelectorAll('.puces button').forEach((b) => b.addEventListener('click', () => {
  $('#q').value = b.dataset.q;
  lancer();
}));
document.querySelectorAll('.bascule button').forEach((b) => b.addEventListener('click', () => {
  mode = b.dataset.mode;
  document.querySelectorAll('.bascule button').forEach((x) => x.classList.toggle('actif', x === b));
  if ($('#q').value.trim()) chercherMotsCles($('#q').value.trim(), $('#k').value);
}));

if ($('#q').value.trim()) lancer();
