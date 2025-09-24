// Script d'import des questions blindtest dans SQLite à partir d'un fichier JSON
// Usage : node script/import_blindtest_questions.js

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import Database from "better-sqlite3";

// Correction ES module pour __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Chemins
const dbPath = path.join(__dirname, "../data/grid.db");
const files = [
  path.join(__dirname, "../src/blindtest/data/filmanimation/questions-bluesky.json"),
  path.join(__dirname, "../src/blindtest/data/filmanimation/questions-disney.json"),
  path.join(__dirname, "../src/blindtest/data/filmanimation/questions-dreamworks.json"),
  path.join(__dirname, "../src/blindtest/data/filmanimation/questions-ghibli.json"),
  path.join(__dirname, "../src/blindtest/data/filmanimation/questions-pixar.json"),
  path.join(__dirname, "../src/blindtest/data/filmanimation/questions-sonypictures.json"),
];

// Charger tous les fichiers JSON et concaténer les questions
let questions = [];
for (const file of files) {
  if (fs.existsSync(file)) {
    questions = questions.concat(JSON.parse(fs.readFileSync(file, "utf8")));
  } else {
    console.warn(`Fichier non trouvé : ${file}`);
  }
}

// Ouvrir la base
const db = new Database(dbPath);

// Créer la table si besoin

// Création ou ajout de la colonne youtubeLinks si besoin
db.prepare(
  `CREATE TABLE IF NOT EXISTS blindtest_questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    answers TEXT NOT NULL,
    images TEXT NOT NULL,
    poster TEXT NOT NULL,
    youtubeLinks TEXT
  )`
).run();

try {
  db.prepare("ALTER TABLE blindtest_questions ADD COLUMN answers TEXT").run();
} catch (e) {}

// Création ou ajout des colonnes category et subcategory si besoin
try {
  db.prepare("ALTER TABLE blindtest_questions ADD COLUMN category TEXT").run();
} catch (e) {}
try {
  db.prepare(
    "ALTER TABLE blindtest_questions ADD COLUMN subcategory TEXT"
  ).run();
} catch (e) {}

// Nettoyer la table (optionnel)
db.prepare("DELETE FROM blindtest_questions").run();

// Préparer l'insertion

const insert = db.prepare(
  "INSERT INTO blindtest_questions (answers, images, poster, youtubeLinks, category, subcategory) VALUES (?, ?, ?, ?, ?, ?)"
);

let count = 0;

for (const q of questions) {
  // On attend answers (tableau), images (tableau), poster (string)
  if (
    !q.answers ||
    !Array.isArray(q.answers) ||
    !q.answers.length ||
    !q.images ||
    !q.poster
  )
    continue;
  const ytLinks = q.youtubeLinks
    ? JSON.stringify(q.youtubeLinks)
    : JSON.stringify([]);
  insert.run(
    JSON.stringify(q.answers),
    JSON.stringify(q.images),
    q.poster,
    ytLinks,
    q.category || "autre",
    q.subcategory || "autre"
  );
  count++;
}

console.log(`Import terminé : ${count} questions insérées.`);
db.close();
