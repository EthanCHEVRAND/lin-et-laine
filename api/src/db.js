// La base metier : les produits de la boutique, dans SQLite.
// C'est la SOURCE DE VERITE. L'index vectoriel n'est qu'une copie, rangee autrement.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';

const db = new DatabaseSync(process.env.SQLITE_PATH || 'boutique.sqlite');

db.exec(`
  CREATE TABLE IF NOT EXISTS produits (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    nom         TEXT NOT NULL,
    categorie   TEXT NOT NULL,
    couleur     TEXT,
    prix        REAL NOT NULL,
    description TEXT NOT NULL,
    maj_le      TEXT NOT NULL DEFAULT (datetime('now'))
  )
`);

const COLONNES = 'id, nom, categorie, couleur, prix, description, maj_le';

// Premier demarrage : la table est vide, on la remplit avec le jeu de donnees.
// Renvoie la liste inseree (vide si la base etait deja remplie).
export function initialiser(cheminJson) {
  const { n } = db.prepare('SELECT count(*) AS n FROM produits').get();
  if (n > 0) return [];
  const produits = JSON.parse(readFileSync(cheminJson, 'utf8'));
  const inserer = db.prepare(
    'INSERT INTO produits (id, nom, categorie, couleur, prix, description) VALUES (?, ?, ?, ?, ?, ?)');
  for (const p of produits) inserer.run(p.id, p.nom, p.categorie, p.couleur, p.prix, p.description);
  return tous();
}

export function tous() {
  return db.prepare(`SELECT ${COLONNES} FROM produits ORDER BY id`).all();
}

export function parId(id) {
  return db.prepare(`SELECT ${COLONNES} FROM produits WHERE id = ?`).get(id);
}

export function creer({ nom, categorie, couleur, prix, description }) {
  const { lastInsertRowid } = db.prepare(
    'INSERT INTO produits (nom, categorie, couleur, prix, description) VALUES (?, ?, ?, ?, ?)',
  ).run(nom, categorie, couleur || '', prix, description);
  return parId(Number(lastInsertRowid));
}

export function modifier(id, { nom, categorie, couleur, prix, description }) {
  db.prepare(`UPDATE produits SET nom = ?, categorie = ?, couleur = ?, prix = ?, description = ?,
              maj_le = datetime('now') WHERE id = ?`).run(nom, categorie, couleur || '', prix, description, id);
  return parId(id);
}

export function supprimer(id) {
  return db.prepare('DELETE FROM produits WHERE id = ?').run(id).changes > 0;
}

// La recherche "classique" : ce qu'on ferait avec SQL seul.
// mode "phrase" : la phrase entiere doit apparaitre telle quelle.
// mode "mots"   : au moins un des mots apparait (OR).
export function rechercheMotsCles(q, mode = 'phrase', limite = 10) {
  const termes = mode === 'mots'
    ? q.toLowerCase().split(/[^a-zà-ÿ0-9]+/i).filter((m) => m.length > 2)
    : [q];
  if (termes.length === 0) return { sql: '', total: 0, resultats: [] };
  const condition = termes.map(() => 'nom || \' \' || description LIKE ?').join(' OR ');
  const lignes = db.prepare(`SELECT ${COLONNES} FROM produits WHERE ${condition}`)
    .all(...termes.map((t) => `%${t}%`));
  // La meme requete, ecrite en clair pour l'afficher a l'ecran.
  const sql = `SELECT * FROM produits\nWHERE ${termes.map((t) => `texte LIKE '%${t}%'`).join('\n   OR ')}`;
  return { sql, total: lignes.length, resultats: lignes.slice(0, limite) };
}

export function nombre() {
  return db.prepare('SELECT count(*) AS n FROM produits').get().n;
}
