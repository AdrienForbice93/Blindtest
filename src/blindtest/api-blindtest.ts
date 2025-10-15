// import { Router } from "express"; // déjà importé plus bas
// --- État des blindtests par section (isolation complète) ---
type BlindtestState = {
  running: boolean;
  questions: any[];
  startedAt?: number; // Timestamp de démarrage
  currentIndex?: number; // Index de la question actuelle
};
const blindtestStates = new Map<number, BlindtestState>(); // sectionId -> état

// Utilitaires pour gérer l'état par section
export function getBlindtestState(sectionId: number): BlindtestState {
  if (!blindtestStates.has(sectionId)) {
    blindtestStates.set(sectionId, {
      running: false,
      questions: [],
      startedAt: undefined,
      currentIndex: 0,
    });
  }
  return blindtestStates.get(sectionId)!;
}

export function setBlindtestState(
  sectionId: number,
  state: BlindtestState
): void {
  blindtestStates.set(sectionId, state);
}
// const router = Router(); // déjà déclaré plus bas
// GET /api/blindtest/status (doit être après la déclaration de router)
// ...
import {
  selectBalancedQuestions,
  selectTestQuestion,
} from "./blindtestPreparer.js";
// Imports principaux et initialisation
import { Router } from "express";
import {
  createSection,
  listSections,
  joinSection,
  closeSection,
} from "./sections.js";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import { spawn } from "child_process";
import express from "express";
import crypto from "crypto";

import {
  NB_MIN_READY,
  NB_PREPARED,
  prepareQuestion,
} from "./blindtestPreparer.js";

const router = Router();
// --- API REST sections de blindtest ---
// Créer une section
router.post("/section", (req, res) => {
  const { nom, categorie, sousCategorie, sousCategories, creator, isPrivate } =
    req.body;
  // Sécurise le champ sousCategories : tableau ou undefined
  const sousCats = Array.isArray(sousCategories) ? sousCategories : undefined;
  const section = createSection({
    nom,
    categorie,
    sousCategorie,
    sousCategories: sousCats,
    creator,
    isPrivate,
  });
  if (!section) {
    return res.status(409).json({
      error: "Section déjà ouverte pour cette catégorie/sous-catégorie.",
    });
  }

  // Notifier tous les participants qu'une nouvelle section est disponible
  const io = (globalThis as any).io as import("socket.io").Server | undefined;
  if (io) {
    io.emit("sections-updated");
  }

  res.json(section);
});

// Lister les sections ouvertes
router.get("/sections", (req, res) => {
  res.json(listSections());
});

// Rejoindre une section
router.post("/section/:id/join", (req, res) => {
  const id = parseInt(req.params.id, 10);
  const { pseudo } = req.body;
  joinSection(id, pseudo)
    .then((section) => {
      if (!section) {
        return res
          .status(404)
          .json({ error: "Section non trouvée ou fermée." });
      }

      // Si le blindtest vient de démarrer (section.running = true et questions disponibles)
      if (section.running && section.questions) {
        // Utiliser le BlindtestManager pour gérer le blindtest côté serveur
        const blindtestManager = (globalThis as any).blindtestManager;
        if (blindtestManager) {
          const started = blindtestManager.startBlindtest(
            id,
            section.questions
          );
          if (started) {
            console.log(
              `[BLINDTEST] Section ${id} : blindtest démarré automatiquement par BlindtestManager pour ${pseudo}`
            );
          } else {
            console.log(
              `[BLINDTEST] Section ${id} : blindtest déjà en cours via BlindtestManager`
            );
          }
        }

        // Fallback : Mettre à jour l'état isolé du blindtest
        setBlindtestState(id, {
          running: true,
          questions: section.questions,
          startedAt: Date.now(),
          currentIndex: 0,
        });

        // Émettre l'événement WebSocket spécifique à la section
        const io = (globalThis as any).io as
          | import("socket.io").Server
          | undefined;
        if (io) {
          io.emit(`blindtest-status-section-${id}`, {
            running: true,
            questions: section.questions,
            phase: "started",
            message: "Blindtest démarré automatiquement",
          });
        }
      }

      res.json(section);
    })
    .catch((e) => {
      console.error("[SECTION JOIN ERROR]", e);
      res
        .status(500)
        .json({ error: "Erreur lors de la génération des questions" });
    });
});

// Fermer une section
router.patch("/section/:id/close", (req, res) => {
  const id = parseInt(req.params.id, 10);
  const section = closeSection(id);
  if (!section) {
    return res.status(404).json({ error: "Section non trouvée." });
  }
  res.json(section);
});
// ...
// GET /api/blindtest/status (blindtest global - pour compatibilité)
router.get("/status", (req, res) => {
  // Pour le blindtest global, on retourne l'état de la première section en cours
  const runningSection = Array.from(blindtestStates.entries()).find(
    ([_, state]) => state.running
  );
  if (runningSection) {
    res.json(runningSection[1]);
  } else {
    res.json({ running: false, questions: [] });
  }
});
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PREPARED_DIR = path.join(__dirname, "../../../data/blindtest_prepared");

// GET /api/blindtest/categories
router.get("/categories", (req, res) => {
  try {
    const rows = db
      .prepare("SELECT DISTINCT category FROM blindtest_questions")
      .all();
    const categories = rows.map((r: any) => r.category);
    res.json(categories);
  } catch (e) {
    res
      .status(500)
      .json({ error: "Erreur lors de la récupération des catégories" });
  }
});

// GET /api/blindtest/subcategories?category=...
router.get("/subcategories", (req, res) => {
  const { category } = req.query;
  if (!category) return res.status(400).json({ error: "Catégorie manquante" });
  try {
    const rows = db
      .prepare(
        "SELECT DISTINCT subcategory FROM blindtest_questions WHERE category = ?"
      )
      .all(category);
    const subcategories = rows.map((r: any) => r.subcategory);
    res.json(subcategories);
  } catch (e) {
    res
      .status(500)
      .json({ error: "Erreur lors de la récupération des sous-catégories" });
  }
});

// GET /api/blindtest/count-by-category
// Retourne le nombre total de questions pour chaque catégorie
router.get("/count-by-category", (req, res) => {
  try {
    const rows = db
      .prepare(
        "SELECT category, COUNT(*) as count FROM blindtest_questions GROUP BY category"
      )
      .all();
    // Format : [{category: ..., count: ...}, ...]
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: "Erreur lors du comptage par catégorie" });
  }
});

// GET /api/blindtest/count-by-category-subcategory?category=Films%20d’animation
// Retourne le nombre de questions pour chaque sous-catégorie d'une catégorie (ou toutes si non précisé)
router.get("/count-by-category-subcategory", (req, res) => {
  try {
    const { category } = req.query;
    let sql =
      "SELECT category, subcategory, COUNT(*) as count FROM blindtest_questions";
    const params: any[] = [];
    if (category) {
      sql += " WHERE category = ?";
      params.push(category);
    }
    sql += " GROUP BY category, subcategory ORDER BY category, count DESC";
    const rows = db.prepare(sql).all(...params);
    // Format : [{category: ..., subcategory: ..., count: ...}, ...]
    res.json(rows);
  } catch (e) {
    res
      .status(500)
      .json({ error: "Erreur lors du comptage par sous-catégorie" });
  }
});

// GET /api/blindtest/prepared-count-by-subcategory-format?category=...
// Retourne le nombre de questions préparées pour chaque sous-catégorie et format (audio, image, video)
router.get("/prepared-count-by-subcategory-format", (req, res) => {
  try {
    const { category } = req.query;
    if (!category) {
      return res.status(400).json({ error: "Catégorie manquante" });
    }
    const sql = `
      SELECT subcategory, mediaType, COUNT(*) as count
      FROM prepared_questions
      WHERE category = ?
      GROUP BY subcategory, mediaType
      ORDER BY subcategory, mediaType
    `;
    const rows = dbPrepared.prepare(sql).all(category);
    res.json(rows);
  } catch (e) {
    res.status(500).json({
      error:
        "Erreur lors du comptage des questions préparées par sous-catégorie et format",
    });
  }
});

// --- Endpoint pour modifier une question préparée ---
/**
 * PUT /api/blindtest/prepared-questions/:id
 * Permet de modifier une question préparée (answers, mediaFile, etc.)
 * Body: { category?, subcategory?, mediaType?, mediaFile?, answers?, poster?, folder? }
 */
router.put("/prepared-questions/:id", (req, res) => {
  try {
    const id = req.params.id;
    const fields = [
      "category",
      "subcategory",
      "mediaType",
      "mediaFile",
      "answers",
      "poster",
      "folder",
    ];
    const updates = [];
    const params: any[] = [];
    for (const field of fields) {
      if (req.body[field] !== undefined) {
        updates.push(`${field} = ?`);
        if (field === "answers") {
          params.push(JSON.stringify(req.body[field]));
        } else {
          params.push(req.body[field]);
        }
      }
    }
    if (!updates.length) {
      return res.status(400).json({ error: "Aucun champ à mettre à jour" });
    }
    params.push(id);
    const sql = `UPDATE prepared_questions SET ${updates.join(
      ", "
    )} WHERE id = ?`;
    const result = dbPrepared.prepare(sql).run(...params);
    if (result.changes === 0) {
      return res.status(404).json({ error: "Question préparée introuvable" });
    }
    // Retourner la question modifiée
    const row = dbPrepared
      .prepare("SELECT * FROM prepared_questions WHERE id = ?")
      .get(id);
    (row as any).answers = JSON.parse((row as any).answers);
    res.json(row);
  } catch (e) {
    res.status(500).json({
      error: "Erreur lors de la modification de la question préparée",
      details: e instanceof Error ? e.message : String(e),
    });
  }
});

// POST /api/blindtest/init-blindtest-multi
// Body: { category: string, subcategories: string[] }
router.post("/init-blindtest-multi", (req, res) => {
  const { category, subcategories } = req.body;
  if (
    !category ||
    !Array.isArray(subcategories) ||
    subcategories.length === 0
  ) {
    return res
      .status(400)
      .json({ error: "Catégorie ou sous-catégories manquantes" });
  }
  try {
    const questions = selectBalancedQuestions(category, subcategories);
    console.log("[DEBUG] /init-blindtest-multi", {
      category,
      subcategories,
      nbQuestions: questions.length,
      questions: questions.map((q) => ({
        id: q.id,
        subcategory: q.subcategory,
        mediaType: q.mediaType,
        mainAnswer: q.mainAnswer,
      })),
    });
    // Met à jour l’état courant du blindtest
    const sectionId = req.body.sectionId || 0; // Section par défaut si non spécifiée
    setBlindtestState(sectionId, {
      running: true,
      questions,
      startedAt: Date.now(),
      currentIndex: 0,
    });
    // Émettre l’état du blindtest à tous les clients
    const io = (globalThis as any).io as import("socket.io").Server | undefined;
    if (io) {
      io.emit(`blindtest-status-section-${sectionId}`, {
        running: true,
        questions,
      });
    }
    res.json({ success: true, questions });
  } catch (e) {
    console.error("[DEBUG] /init-blindtest-multi ERROR", e);
    res.status(500).json({
      success: false,
      error: "Erreur lors de la sélection des questions",
      details: e instanceof Error ? e.message : String(e),
    });
  }
});

/**
 * DELETE /api/blindtest/prepared-questions/:id
 * Permet de supprimer une question préparée par son id et son fichier média associé
 */
router.delete("/prepared-questions/:id", (req, res) => {
  try {
    const id = req.params.id;
    // Récupérer le chemin du média et le type avant suppression
    const row = dbPrepared
      .prepare(
        "SELECT mediaFile, mediaType FROM prepared_questions WHERE id = ?"
      )
      .get(id);
    const result = dbPrepared
      .prepare("DELETE FROM prepared_questions WHERE id = ?")
      .run(id);
    if (result.changes === 0) {
      return res.status(404).json({ error: "Question préparée introuvable" });
    }
    // Supprimer le fichier média si présent et pertinent
    if (row && (row as any).mediaFile) {
      try {
        const mediaFile = (row as any).mediaFile;
        const mediaType = (row as any).mediaType;
        // Sécurité : ne supprimer que dans le dossier blindtest_prepared, extrait ou cache
        const allowed = ["blindtest_prepared", "extrait", "blindtest_cache"];
        if (allowed.some((dir) => mediaFile.includes(dir))) {
          // Pour audio/video, supprimer l'extrait de 25s
          if (mediaType === "audio" || mediaType === "video") {
            if (fs.existsSync(mediaFile)) {
              fs.unlinkSync(mediaFile);
            }
          }
          // Pour image, on ne supprime rien (image d'origine)
        }
      } catch (err) {
        // On ignore l'erreur de suppression fichier
      }
    }
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({
      error: "Erreur lors de la suppression de la question préparée",
      details: e instanceof Error ? e.message : String(e),
    });
  }
});

// --- Endpoint pour préparer une question aléatoire selon catégorie/sous-catégorie/mediaType ---
/**
 * POST /api/blindtest/prepare-random-question
 * Body attendu : { category, subcategory, mediaType }
 * Tire une question au hasard dans blindtest_questions, sélectionne un youtubeLink, prépare et insère la question
 */
router.post("/prepare-random-question", async (req, res) => {
  try {
    const { category, subcategory, mediaType } = req.body;
    if (!category || !subcategory || !mediaType) {
      return res.status(400).json({ error: "Champs obligatoires manquants" });
    }
    // Charger la liste des vidéos échouées
    // failedVid devient un tableau d'objets { url, reason }
    let failedVid: { url: string; reason: string }[] = [];
    const failedVidPath = path.join(__dirname, "../../../data/failedVid.json");
    try {
      if (fs.existsSync(failedVidPath)) {
        const raw = fs.readFileSync(failedVidPath, "utf-8");
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          // Migration auto si ancien format (array de string)
          if (parsed.length > 0 && typeof parsed[0] === "string") {
            failedVid = parsed.map((url: string) => ({
              url,
              reason: "inconnue",
            }));
          } else {
            failedVid = parsed;
          }
        }
      }
    } catch {}
    // Récupérer toutes les questions candidates (ordre aléatoire)
    const questions = db
      .prepare(
        "SELECT * FROM blindtest_questions WHERE category = ? AND subcategory = ? ORDER BY RANDOM()"
      )
      .all(category, subcategory) as any[];
    if (!questions.length) {
      return res.status(404).json({
        error: "Aucune question trouvée pour cette catégorie/sous-catégorie",
      });
    }
    // Récupérer les réponses principales déjà préparées pour ce type de média
    const preparedRows = dbPrepared
      .prepare(
        "SELECT answers, mediaType FROM prepared_questions WHERE category = ? AND subcategory = ? AND mediaType = ?"
      )
      .all(category, subcategory, mediaType) as any[];
    const usedAnswers = new Set(
      preparedRows.map((q) => {
        try {
          const arr = Array.isArray(q.answers)
            ? q.answers
            : JSON.parse(q.answers || "[]");
          return arr[0]?.toString().trim().toLowerCase() || "";
        } catch {
          return "";
        }
      })
    );
    // Parcours des questions candidates
    for (const row of questions) {
      let answers: string[] = Array.isArray(row.answers)
        ? row.answers
        : JSON.parse(row.answers || "[]");
      const mainAnswer = answers[0]?.toString().trim().toLowerCase() || "";
      if (usedAnswers.has(mainAnswer) && mainAnswer) continue;
      const poster = row.poster || null;
      if (mediaType === "image") {
        // Images
        let images: string[] = [];
        try {
          images = Array.isArray(row.images)
            ? row.images
            : JSON.parse(row.images || "[]");
        } catch {}
        if (!images.length) continue;
        const imageUrl = images[Math.floor(Math.random() * images.length)];
        // Prépare la question image
        const question = {
          category,
          subcategory,
          mediaType,
          mediaFile: imageUrl,
          answers,
          poster,
          folder: null,
          timestamp: Date.now(),
        };
        // Insertion en BDD
        const insert = dbPrepared.prepare(`
                INSERT INTO prepared_questions (category, subcategory, mediaType, mediaFile, answers, poster, folder, timestamp)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
              `);
        const result = insert.run(
          question.category,
          question.subcategory,
          question.mediaType,
          question.mediaFile,
          JSON.stringify(question.answers),
          question.poster || null,
          question.folder,
          question.timestamp
        );
        return res.json({ id: result.lastInsertRowid, ...question });
      } else {
        // Vidéo ou son : on essaie chaque youtubeLink de la question
        let youtubeLinks: string[] = [];
        try {
          youtubeLinks = JSON.parse(
            row.youtubeLinks || row.youtubeLink || "[]"
          );
        } catch {}
        // Filtrer les liens échoués
        youtubeLinks = youtubeLinks.filter(
          (url) => !failedVid.some((f) => f.url === url)
        );
        // On mélange les liens pour éviter toujours le même ordre
        youtubeLinks = youtubeLinks.sort(() => Math.random() - 0.5);
        for (const youtubeUrl of youtubeLinks) {
          try {
            const question = await prepareQuestion({
              category,
              subcategory,
              mediaType,
              youtubeUrl,
              answers,
              poster,
            });
            // Insertion en BDD
            const insert = dbPrepared.prepare(`
                    INSERT INTO prepared_questions (category, subcategory, mediaType, mediaFile, answers, poster, folder, timestamp)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                  `);
            const result = insert.run(
              question.category,
              question.subcategory,
              question.mediaType,
              question.mediaFile,
              JSON.stringify(question.answers),
              question.poster || null,
              question.folder,
              question.timestamp
            );
            return res.json({ id: result.lastInsertRowid, ...question });
          } catch (err) {
            // Si extraction impossible, on ajoute le lien à failedVid.json avec la raison
            try {
              const reason = err instanceof Error ? err.message : String(err);
              if (!failedVid.some((f) => f.url === youtubeUrl)) {
                failedVid.push({ url: youtubeUrl, reason });
                fs.writeFileSync(
                  failedVidPath,
                  JSON.stringify(failedVid, null, 2),
                  "utf-8"
                );
              }
            } catch {}
            // On tente le lien suivant
            continue;
          }
        }
        // Aucun youtubeLink n'a fonctionné pour cette question, on passe à la suivante
      }
    }
    // Si on arrive ici, tout a été tenté sans succès
    return res.status(404).json({
      error:
        "Aucune question disponible ou tous les médias ont déjà été préparés pour ce format, ou tous les liens YouTube sont invalides.",
    });
  } catch (e) {
    res.status(500).json({
      error: "Erreur lors de la préparation aléatoire de la question",
      details: e instanceof Error ? e.message : String(e),
    });
  }
});

// POST /api/blindtest/init-blindtest-test
router.post("/init-blindtest-test", (req, res) => {
  const { category, subcategories } = req.body;
  if (
    !category ||
    !Array.isArray(subcategories) ||
    subcategories.length === 0
  ) {
    return res
      .status(400)
      .json({ error: "Catégorie ou sous-catégories manquantes" });
  }
  try {
    const questions = selectTestQuestion(category, subcategories);
    res.json({ success: true, questions });
  } catch (e) {
    res.status(500).json({
      success: false,
      error: "Erreur lors de la sélection de la question de test",
    });
  }
});

// --- Endpoint pour préparer une question individuelle ---
/**
 * Prépare une question (stocke la vidéo complète si besoin, extrait le média, insère en BDD)
 * Body attendu : { category, subcategory, mediaType, youtubeUrl, answers, poster }
 * Retourne la question créée (avec chemin du média, timestamp, etc.)
 */
router.post("/prepare-question", async (req, res) => {
  try {
    const { category, subcategory, mediaType, youtubeUrl, answers, poster } =
      req.body;
    if (!category || !subcategory || !mediaType || !youtubeUrl || !answers) {
      return res.status(400).json({ error: "Champs obligatoires manquants" });
    }
    // Préparation du média et des infos pour la BDD
    const question = await prepareQuestion({
      category,
      subcategory,
      mediaType,
      youtubeUrl,
      answers,
      poster,
    });
    // Insertion en BDD
    const insert = dbPrepared.prepare(`
      INSERT INTO prepared_questions (category, subcategory, mediaType, mediaFile, answers, poster, folder, timestamp)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = insert.run(
      question.category,
      question.subcategory,
      question.mediaType,
      question.mediaFile,
      JSON.stringify(question.answers),
      question.poster || null,
      question.folder,
      question.timestamp
    );
    // Retourne la question créée avec son id
    res.json({ id: result.lastInsertRowid, ...question });
  } catch (e) {
    res.status(500).json({
      error: "Erreur lors de la préparation de la question",
      details: e instanceof Error ? e.message : String(e),
    });
  }
});

// --- Endpoint pour lister les questions préparées ---
/**
 * GET /api/blindtest/prepared-questions
 * Permet de lister les questions préparées, avec filtres optionnels :
 *   ?category=...&subcategory=...&mediaType=...
 */
router.get("/prepared-questions", (req, res) => {
  try {
    const { category, subcategory, mediaType } = req.query;
    let sql = "SELECT * FROM prepared_questions WHERE 1=1";
    const params: any[] = [];
    if (category) {
      sql += " AND category = ?";
      params.push(category);
    }
    if (subcategory) {
      sql += " AND subcategory = ?";
      params.push(subcategory);
    }
    if (mediaType) {
      sql += " AND mediaType = ?";
      params.push(mediaType);
    }
    sql += " ORDER BY timestamp DESC";
    const rows = dbPrepared.prepare(sql).all(...params);
    // answers est stocké en JSON
    const result = rows.map((q: any) => ({
      ...q,
      answers: JSON.parse(q.answers),
    }));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      error: "Erreur lors de la récupération des questions préparées",
      details: e instanceof Error ? e.message : String(e),
    });
  }
});

/**
 * GET /api/blindtest/prepared-questions/:id
 * Permet de consulter une question préparée par son id
 */
router.get("/prepared-questions/:id", (req, res) => {
  try {
    const id = req.params.id;
    const row = dbPrepared
      .prepare("SELECT * FROM prepared_questions WHERE id = ?")
      .get(id);
    if (!row) {
      return res.status(404).json({ error: "Question préparée introuvable" });
    }
    (row as any).answers = JSON.parse((row as any).answers);
    res.json(row);
  } catch (e) {
    res.status(500).json({
      error: "Erreur lors de la récupération de la question préparée",
      details: e instanceof Error ? e.message : String(e),
    });
  }
});

// --- Endpoint pour générer dynamiquement un blindtest équilibré ---
/**
 * POST /api/blindtest/start
 * Body attendu : { categories: [..], subcategories: [..], formats: ["video","audio","image"], count: 15 }
 * Retourne un blindtest équilibré (au mieux) selon les critères
 */
router.post("/start", (req, res) => {
  try {
    const { categories, subcategories, formats, count } = req.body;
    const nbQuestions = typeof count === "number" && count > 0 ? count : 15;
    if (
      !Array.isArray(categories) ||
      !Array.isArray(subcategories) ||
      !Array.isArray(formats) ||
      formats.length === 0
    ) {
      return res
        .status(400)
        .json({ error: "Paramètres manquants ou invalides" });
    }
    // Récupérer toutes les questions préparées correspondant aux critères
    const rows = dbPrepared
      .prepare(
        `
      SELECT * FROM prepared_questions
      WHERE category IN (${categories.map(() => "?").join(",")})
        AND subcategory IN (${subcategories.map(() => "?").join(",")})
        AND mediaType IN (${formats.map(() => "?").join(",")})
      ORDER BY RANDOM()
    `
      )
      .all(...categories, ...subcategories, ...formats) as any[];
    // Répartition équilibrée par format et sous-catégorie
    const byFormat: Record<string, any[]> = {};
    for (const fmt of formats) byFormat[fmt] = [];
    for (const q of rows) {
      if (!byFormat[q.mediaType]) byFormat[q.mediaType] = [];
      byFormat[q.mediaType].push(q);
    }
    // On essaie d'équilibrer le nombre de questions par format
    const perFormat = Math.floor(nbQuestions / formats.length);
    let selected: any[] = [];
    for (const fmt of formats) {
      selected = selected.concat(byFormat[fmt].splice(0, perFormat));
    }
    // Compléter si besoin (si pas assez dans certains formats)
    let rest = rows.filter((q) => !selected.includes(q));
    while (selected.length < nbQuestions && rest.length > 0) {
      selected.push(rest.shift());
    }
    // Mélanger le résultat
    selected = selected.sort(() => Math.random() - 0.5).slice(0, nbQuestions);
    // answers est stocké en JSON
    selected = selected.map((q: any) => ({
      ...q,
      answers: JSON.parse(q.answers),
    }));
    res.json({ questions: selected });
  } catch (e) {
    res.status(500).json({
      error: "Erreur lors de la génération du blindtest",
      details: e instanceof Error ? e.message : String(e),
    });
  }
});

// --- Création de la table prepared_questions si elle n'existe pas ---
// À placer au démarrage du serveur ou dans un script d'init séparé
const dbPathPrepared = path.join(__dirname, "../../../data/grid.db");
const dbPrepared = new Database(dbPathPrepared);
dbPrepared.exec(`
  CREATE TABLE IF NOT EXISTS prepared_questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL,
    subcategory TEXT NOT NULL,
    mediaType TEXT NOT NULL, -- 'video', 'audio', 'image'
    mediaFile TEXT NOT NULL, -- chemin du fichier extrait
    answers TEXT NOT NULL,   -- JSON.stringify([])
    poster TEXT,             -- optionnel
    folder TEXT,             -- dossier de stockage
    timestamp INTEGER NOT NULL -- Date.now() à l'insertion
  );
`);

// GET /api/blindtest/categories
// Retourne la liste des catégories et sous-catégories disponibles dans la base
type QuestionRow = { category: string; subcategory: string };
router.get("/categories", (req, res) => {
  try {
    const rows = db
      .prepare("SELECT category, subcategory FROM blindtest_questions")
      .all() as QuestionRow[];
    // Regroupement par catégorie
    const map = new Map();
    for (const { category, subcategory } of rows) {
      if (!map.has(category)) map.set(category, new Set());
      map.get(category).add(subcategory);
    }
    const result = Array.from(map.entries()).map(([category, subcats]) => ({
      category,
      subcategories: Array.from(subcats),
    }));
    res.json(result);
  } catch (e) {
    res
      .status(500)
      .json({ error: "Erreur lors de la récupération des catégories" });
  }
});

// Route statique pour servir les fichiers des blindtests préparés
router.use(
  "/prepared",
  express.static(path.join(__dirname, "../../../data/blindtest_prepared"))
);

// Vérifie si NB_MIN_READY blindtests sont prêts (pour activer le bouton "débuter")
router.get("/prepared-status", (req, res) => {
  try {
    // On ne compte que les dossiers avec un blindtest.json de 15 questions
    const dirs = fs
      .readdirSync(PREPARED_DIR)
      .filter((f) => fs.lstatSync(path.join(PREPARED_DIR, f)).isDirectory())
      .filter((d) => {
        const jp = path.join(PREPARED_DIR, d, "blindtest.json");
        if (!fs.existsSync(jp)) return false;
        try {
          const arr = JSON.parse(fs.readFileSync(jp, "utf-8"));
          return Array.isArray(arr) && arr.length === 15;
        } catch {
          return false;
        }
      });
    res.json({
      ready: dirs.length >= NB_MIN_READY,
      count: dirs.length,
      min: NB_MIN_READY,
      max: NB_PREPARED,
    });
  } catch (e) {
    res.status(500).json({
      ready: false,
      error: e instanceof Error ? e.message : String(e),
    });
  }
});

// Lance le premier blindtest préparé (appelé quand on clique sur "débuter")
router.post("/start-prepared", (req, res) => {
  try {
    const dirs = fs
      .readdirSync(PREPARED_DIR)
      .filter((f) => fs.lstatSync(path.join(PREPARED_DIR, f)).isDirectory())
      .sort();
    if (dirs.length === 0)
      return res.status(400).json({ error: "Aucun blindtest prêt." });
    const first = dirs[0];
    const blindtestPath = path.join(PREPARED_DIR, first, "blindtest.json");
    if (!fs.existsSync(blindtestPath))
      return res.status(404).json({ error: "blindtest.json manquant." });
    let questions = JSON.parse(fs.readFileSync(blindtestPath, "utf-8"));
    // Ajoute le champ 'folder' à chaque question pour le front
    questions = questions.map((q: any) => ({ ...q, folder: first }));

    // Réponse envoyée AVANT toute suppression pour garantir la dispo du blindtest courant
    res.json({ success: true, questions });
  } catch (e) {
    res.status(500).json({
      success: false,
      error: e instanceof Error ? e.message : String(e),
    });
  }
});
// ...imports, router, __dirname déjà déclarés plus haut...
const dbPath = path.join(__dirname, "../../../data/grid.db");
const db = new Database(dbPath, { readonly: true });
const dbWrite = new Database(dbPath); // Instance en écriture pour les CRUD operations

// GET /api/blindtest/random
router.get("/random", (req, res) => {
  const row = db
    .prepare(
      "SELECT id, answers, images, poster FROM blindtest_questions ORDER BY RANDOM() LIMIT 1"
    )
    .get() as
    | { id: number; answers: string; images: string; poster: string }
    | undefined;
  if (!row) return res.status(404).json({ error: "Aucune question trouvée" });
  // images et answers sont stockés en JSON stringifié
  const result = {
    ...row,
    images: JSON.parse(row.images),
    answers: JSON.parse(row.answers),
  };
  res.json(result);
});

// === CRUD QUESTIONS BLINDTEST ===

// GET /api/blindtest/questions - Récupérer les questions par catégorie/sous-catégorie
router.get("/questions", (req, res) => {
  try {
    const { category, subcategory } = req.query;

    if (!category || !subcategory) {
      return res
        .status(400)
        .json({ error: "Catégorie et sous-catégorie requises" });
    }

    const rows = dbWrite
      .prepare(
        `SELECT id, answers, images, poster, youtubeLinks, category, subcategory 
         FROM blindtest_questions 
         WHERE category = ? AND subcategory = ? 
         ORDER BY id DESC`
      )
      .all(category, subcategory);

    const questions = rows.map((row: any) => ({
      ...row,
      answers: JSON.parse(row.answers || "[]"),
      images: JSON.parse(row.images || "[]"),
      youtubeLinks: JSON.parse(row.youtubeLinks || "[]"),
    }));

    res.json(questions);
  } catch (e) {
    console.error("Erreur lors de la récupération des questions:", e);
    res
      .status(500)
      .json({ error: "Erreur lors de la récupération des questions" });
  }
});

// GET /api/blindtest/questions/:id - Récupérer une question spécifique
router.get("/questions/:id", (req, res) => {
  try {
    const { id } = req.params;

    const row = dbWrite
      .prepare(
        `SELECT id, answers, images, poster, youtubeLinks, category, subcategory 
         FROM blindtest_questions 
         WHERE id = ?`
      )
      .get(id);

    if (!row) {
      return res.status(404).json({ error: "Question introuvable" });
    }

    const question = {
      ...row,
      answers: JSON.parse((row as any).answers || "[]"),
      images: JSON.parse((row as any).images || "[]"),
      youtubeLinks: JSON.parse((row as any).youtubeLinks || "[]"),
    };

    res.json(question);
  } catch (e) {
    console.error("Erreur lors de la récupération de la question:", e);
    res
      .status(500)
      .json({ error: "Erreur lors de la récupération de la question" });
  }
});

// POST /api/blindtest/questions - Créer une nouvelle question
router.post("/questions", (req, res) => {
  try {
    const { answers, images, poster, youtubeLinks, category, subcategory } =
      req.body;

    if (!answers || !Array.isArray(answers) || answers.length === 0) {
      return res
        .status(400)
        .json({ error: "Au moins une réponse est requise" });
    }

    if (!images || !Array.isArray(images)) {
      return res.status(400).json({ error: "Images requises (tableau)" });
    }

    if (!poster || typeof poster !== "string") {
      return res.status(400).json({ error: "Poster requis" });
    }

    if (!category || !subcategory) {
      return res
        .status(400)
        .json({ error: "Catégorie et sous-catégorie requises" });
    }

    const insert = dbWrite.prepare(
      `INSERT INTO blindtest_questions (answers, images, poster, youtubeLinks, category, subcategory) 
       VALUES (?, ?, ?, ?, ?, ?)`
    );

    const result = insert.run(
      JSON.stringify(answers),
      JSON.stringify(images),
      poster,
      JSON.stringify(youtubeLinks || []),
      category,
      subcategory
    );

    res.status(201).json({
      id: result.lastInsertRowid,
      message: "Question créée avec succès",
    });
  } catch (e) {
    console.error("Erreur lors de la création de la question:", e);
    res
      .status(500)
      .json({ error: "Erreur lors de la création de la question" });
  }
});

// PUT /api/blindtest/questions/:id - Modifier une question
router.put("/questions/:id", (req, res) => {
  try {
    const { id } = req.params;
    const { answers, images, poster, youtubeLinks, category, subcategory } =
      req.body;

    // Vérifier que la question existe
    const existingQuestion = dbWrite
      .prepare("SELECT id FROM blindtest_questions WHERE id = ?")
      .get(id);

    if (!existingQuestion) {
      return res.status(404).json({ error: "Question introuvable" });
    }

    // Construire la requête de mise à jour dynamiquement
    const updateFields: string[] = [];
    const updateValues: any[] = [];

    if (answers && Array.isArray(answers)) {
      updateFields.push("answers = ?");
      updateValues.push(JSON.stringify(answers));
    }

    if (images && Array.isArray(images)) {
      updateFields.push("images = ?");
      updateValues.push(JSON.stringify(images));
    }

    if (poster && typeof poster === "string") {
      updateFields.push("poster = ?");
      updateValues.push(poster);
    }

    if (youtubeLinks && Array.isArray(youtubeLinks)) {
      updateFields.push("youtubeLinks = ?");
      updateValues.push(JSON.stringify(youtubeLinks));
    }

    if (category && typeof category === "string") {
      updateFields.push("category = ?");
      updateValues.push(category);
    }

    if (subcategory && typeof subcategory === "string") {
      updateFields.push("subcategory = ?");
      updateValues.push(subcategory);
    }

    if (updateFields.length === 0) {
      return res.status(400).json({ error: "Aucun champ à mettre à jour" });
    }

    updateValues.push(id);

    const update = dbWrite.prepare(
      `UPDATE blindtest_questions SET ${updateFields.join(", ")} WHERE id = ?`
    );

    update.run(...updateValues);

    res.json({ message: "Question mise à jour avec succès" });
  } catch (e) {
    console.error("Erreur lors de la mise à jour de la question:", e);
    res
      .status(500)
      .json({ error: "Erreur lors de la mise à jour de la question" });
  }
});

// DELETE /api/blindtest/questions/:id - Supprimer une question
router.delete("/questions/:id", (req, res) => {
  try {
    const { id } = req.params;

    const deleteStmt = dbWrite.prepare(
      "DELETE FROM blindtest_questions WHERE id = ?"
    );
    const result = deleteStmt.run(id);

    if (result.changes === 0) {
      return res.status(404).json({ error: "Question introuvable" });
    }

    res.json({ message: "Question supprimée avec succès" });
  } catch (e) {
    console.error("Erreur lors de la suppression de la question:", e);
    res
      .status(500)
      .json({ error: "Erreur lors de la suppression de la question" });
  }
});

// --- API REST : démarrer un blindtest pour une section ---
// POST /api/blindtest/section/:id/start
router.post("/section/:id/start", (req, res) => {
  const id = parseInt(req.params.id, 10);
  // Récupérer la section
  const section = listSections().find((s) => s.id === id);
  if (!section) {
    return res.status(404).json({ error: "Section non trouvée" });
  }
  // Sélectionne les questions pour toutes les sous-catégories sélectionnées
  try {
    const { selectBalancedQuestions } = require("./blindtestPreparer.js");
    const questions = selectBalancedQuestions(
      section.categorie,
      section.sousCategories
    );
    section.questions = questions;
    section.running = true;
    // Isoler l'état du blindtest par section
    setBlindtestState(id, {
      running: true,
      questions,
      startedAt: Date.now(),
      currentIndex: 0,
    });
    // Synchronisation WebSocket : événement spécifique à la section
    const io = (globalThis as any).io as import("socket.io").Server | undefined;
    if (io) {
      io.emit(`blindtest-status-section-${id}`, { running: true, questions });
    }
    res.json({ success: true, questions });
  } catch (e) {
    res
      .status(500)
      .json({ error: "Erreur lors de la génération des questions" });
  }
});

// --- API REST : récupérer l'état/questions d'une section ---
// GET /api/blindtest/section/:id/status
router.get("/section/:id/status", (req, res) => {
  const id = parseInt(req.params.id, 10);
  const section = listSections().find((s) => s.id === id);
  if (!section) {
    return res.status(404).json({ error: "Section non trouvée" });
  }
  // Utiliser l'état isolé par section comme source de vérité
  const blindtestState = getBlindtestState(id);

  // Vérifier si le BlindtestManager a des informations plus récentes
  const blindtestManager = (globalThis as any).blindtestManager;
  let managerState = null;
  if (blindtestManager) {
    managerState = blindtestManager.getState(id);
  }

  // Synchroniser l'objet section avec l'état le plus récent
  if (managerState && managerState.isRunning) {
    section.running = true;
    section.questions = managerState.questions;

    res.json({
      running: true,
      questions: managerState.questions,
      startedAt: managerState.startedAt,
      currentIndex: managerState.currentIndex,
      phase: managerState.phase,
      timer: managerState.timer,
      isNewlyStarted:
        managerState.startedAt && Date.now() - managerState.startedAt < 10000,
      isManaged: true, // Indique que c'est géré par le BlindtestManager
      section: {
        id: section.id,
        nom: section.nom,
        categorie: section.categorie,
        participants: section.participants,
      },
    });
  } else {
    // Fallback vers l'ancien système
    section.running = blindtestState.running;
    section.questions = blindtestState.questions;

    res.json({
      running: blindtestState.running,
      questions: blindtestState.questions,
      startedAt: blindtestState.startedAt,
      currentIndex: blindtestState.currentIndex || 0,
      isNewlyStarted:
        blindtestState.startedAt &&
        Date.now() - blindtestState.startedAt < 10000,
      isManaged: false, // Indique que c'est l'ancien système
      section: {
        id: section.id,
        nom: section.nom,
        categorie: section.categorie,
        participants: section.participants,
      },
    });
  }
});

// --- API REST : gestion des leaderboards par section ---
// GET /api/blindtest/section/:id/leaderboard
router.get("/section/:id/leaderboard", (req, res) => {
  const id = parseInt(req.params.id, 10);
  const section = listSections().find((s) => s.id === id);
  if (!section) {
    return res.status(404).json({ error: "Section non trouvée" });
  }

  // Récupérer le leaderboard depuis le serveur principal (via import)
  const sectionStates = (globalThis as any).sectionBlindtestStates;
  const sectionState = sectionStates?.get(id);

  if (sectionState) {
    res.json({
      leaderboard: sectionState.leaderboard || {},
      currentWinners: sectionState.currentWinners || [],
    });
  } else {
    res.json({ leaderboard: {}, currentWinners: [] });
  }
});

// POST /api/blindtest/section/:id/leaderboard/reset
router.post("/section/:id/leaderboard/reset", (req, res) => {
  const id = parseInt(req.params.id, 10);
  const section = listSections().find((s) => s.id === id);
  if (!section) {
    return res.status(404).json({ error: "Section non trouvée" });
  }

  // Réinitialiser le leaderboard de la section via WebSocket
  const io = (globalThis as any).io as import("socket.io").Server | undefined;
  if (io) {
    io.emit(`reset-leaderboard-section-${id}`, { sectionId: id });
  }

  res.json({
    success: true,
    message: "Leaderboard de la section réinitialisé",
  });
});

// --- UTILITAIRES POUR LES MÉDIAS ---
// Utilitaire pour tirer au hasard dans un tableau
function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function getTempFilename(ext: string = "mp3"): string {
  return path.join(
    __dirname,
    "../../../data/",
    `blindtest_${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`
  );
}

// Route statique pour servir les fichiers temporaires
router.use("/tmp", express.static(path.join(__dirname, "../../../data")));
// Route statique pour servir les fichiers du cache
router.use(
  "/cache",
  express.static(path.join(__dirname, "../../../data/blindtest_cache"))
);

// Map globale pour les IDs opaques des médias (évite de révéler les noms de fichiers)
if (!(global as any).mediaMap) {
  (global as any).mediaMap = new Map<string, string>();
}

// Fonction pour générer un ID opaque et l'associer à un chemin de fichier
function generateOpaqueMediaId(filePath: string): string {
  const mediaMap = (global as any).mediaMap;
  const opaqueId = crypto
    .createHash("md5")
    .update(filePath + Date.now())
    .digest("hex");
  mediaMap.set(opaqueId, filePath);
  return opaqueId;
}

// GET /api/blindtest/media/:id
router.get("/media/:id", async (req, res) => {
  try {
    const questionId = req.params.id;
    // On récupère toutes les infos utiles (images, youtubeLinks, poster, answer)
    const row = db
      .prepare(
        "SELECT id, images, youtubeLinks, poster, answers FROM blindtest_questions WHERE id = ?"
      )
      .get(questionId) as
      | {
          id: number;
          images: string;
          youtubeLinks: string;
          poster: string;
          answers: string;
        }
      | undefined;
    if (!row) {
      console.log(`[Blindtest] Question introuvable: ${questionId}`);
      return res.status(404).json({ error: "Question introuvable" });
    }

    let images: string[] = [];
    let youtubeLinks: string[] = [];
    try {
      images = JSON.parse(row.images);
    } catch {
      console.log(
        `[Blindtest] Erreur parsing images pour question ${questionId}`
      );
    }
    try {
      youtubeLinks = JSON.parse(row.youtubeLinks);
    } catch {
      console.log(
        `[Blindtest] Erreur parsing youtubeLinks pour question ${questionId}`
      );
    }
    const poster = row.poster;
    let answers: string[] = [];
    try {
      answers = JSON.parse(row.answers);
    } catch {}

    console.log(`[Blindtest] images:`, images);
    console.log(`[Blindtest] youtubeLinks:`, youtubeLinks);

    const mode = Math.random() < 0.5 ? "image" : "video";
    console.log(`[Blindtest] Mode tiré:`, mode);

    if (mode === "image" && images.length > 0) {
      const img = pickRandom(images);
      console.log(`[Blindtest] Image tirée:`, img);
      // Générer un ID opaque pour l'image aussi (masquer l'URL originale)
      const opaqueId = generateOpaqueMediaId(img);
      const secureUrl = `/api/blindtest/secure-media/${opaqueId}`;
      return res.json({ type: "image", url: secureUrl, poster, answers });
    }

    if (youtubeLinks.length === 0) {
      if (images.length > 0) {
        const img = pickRandom(images);
        console.log(`[Blindtest] Fallback image:`, img);
        // Générer un ID opaque pour l'image de fallback aussi
        const opaqueId = generateOpaqueMediaId(img);
        const secureUrl = `/api/blindtest/secure-media/${opaqueId}`;
        return res.json({ type: "image", url: secureUrl, poster, answers });
      }
      console.log(
        `[Blindtest] Aucun média disponible pour question ${questionId}`
      );
      // Log détaillé sur la question
      console.error("[Blindtest][DEBUG] Question sans youtubeLinks:", {
        id: questionId,
        images,
        youtubeLinks: row.youtubeLinks,
        poster,
        answers,
      });
      return res.status(404).json({ error: "Aucun média disponible" });
    }

    const ytUrl = pickRandom(youtubeLinks);
    console.log(`[Blindtest] Lien YouTube tiré:`, ytUrl);
    const mediaType = Math.random() < 0.5 ? "audio" : "video";
    console.log(`[Blindtest] Mode vidéo/audio tiré:`, mediaType);
    const ext = mediaType === "audio" ? "mp3" : "mp4";
    const tempFile = getTempFilename(ext);
    // Système de cache local
    const cacheDir = path.join(__dirname, "../../../data/blindtest_cache");
    if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });
    const hash = crypto
      .createHash("md5")
      .update(ytUrl + mediaType)
      .digest("hex");
    const cachedFile = path.join(cacheDir, `${hash}.${ext}`);
    // Vidéo locale complète
    const videoHash = crypto.createHash("md5").update(ytUrl).digest("hex");
    const videoDir = path.join(__dirname, "../../../data/blindtest_videos");
    const fullVideoFile = path.join(videoDir, `${videoHash}.mp4`);
    if (fs.existsSync(cachedFile)) {
      // Utiliser l'extrait déjà généré avec ID opaque
      const opaqueId = generateOpaqueMediaId(cachedFile);
      const fileUrl = `/api/blindtest/secure-media/${opaqueId}`;
      console.log(
        `[Blindtest][CACHE] Utilisation du média déjà extrait avec ID opaque:`,
        fileUrl
      );
      return res.json({ type: mediaType, url: fileUrl, poster, answers });
    }
    if (!fs.existsSync(fullVideoFile)) {
      // Vidéo complète absente, impossible d'extraire
      console.error(
        `[Blindtest][CACHE] Vidéo complète absente:`,
        fullVideoFile
      );
      return res.status(404).json({
        error:
          "Vidéo source absente. Lance le script de téléchargement d'abord.",
      });
    }
    // Log détaillé sur le choix du média
    console.log("[Blindtest][DEBUG] Extraction depuis vidéo locale:", {
      id: questionId,
      ytUrl,
      mediaType,
      tempFile,
      fullVideoFile,
      cachedFile,
    });
    // Utilisation explicite de ffmpeg.exe si présent (Windows)
    const ffmpegCmd =
      process.platform === "win32"
        ? path.join(process.cwd(), "ffmpeg.exe")
        : "ffmpeg";
    // 1. Récupérer la durée de la vidéo locale
    const ffprobeCmd =
      process.platform === "win32"
        ? path.join(process.cwd(), "ffprobe.exe")
        : "ffprobe";
    const probe = spawn(ffprobeCmd, [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      fullVideoFile,
    ]);
    let duration = 0;
    let probeData = "";
    probe.stdout.on("data", (d) => {
      probeData += d.toString();
    });
    probe.on("close", () => {
      duration = Math.floor(Number(probeData.trim()));
      if (!duration || duration < 21) duration = 60;
      const start = Math.floor(Math.random() * (duration - 20));
      console.log(
        `[Blindtest] Durée vidéo (locale):`,
        duration,
        `Départ:`,
        start
      );
      // 2. Extraire le segment avec ffmpeg
      let ffmpegArgs: string[];
      if (mediaType === "audio") {
        ffmpegArgs = [
          "-ss",
          start.toString(),
          "-i",
          fullVideoFile,
          "-t",
          "25",
          "-vn",
          "-acodec",
          "mp3",
          "-y",
          tempFile,
        ];
      } else {
        ffmpegArgs = [
          "-ss",
          start.toString(),
          "-i",
          fullVideoFile,
          "-t",
          "25",
          "-an",
          "-vcodec",
          "libx264",
          "-y",
          tempFile,
        ];
      }
      console.log(`[Blindtest] ffmpeg args:`, ffmpegArgs);
      const ffmpeg = spawn(ffmpegCmd, ffmpegArgs);
      ffmpeg.on("error", (err) => {
        console.error(`[Blindtest][ffmpeg] Erreur lors du spawn ffmpeg:`, err);
        return res
          .status(500)
          .json({ error: "Erreur ffmpeg (spawn)", details: err.message });
      });
      ffmpeg.on("close", (code: number) => {
        console.log(`[Blindtest] ffmpeg terminé, code:`, code);
        if (code !== 0) {
          console.log(`[Blindtest] Erreur ffmpeg pour ${fullVideoFile}`);
          // Log détaillé
          console.error("[Blindtest][DEBUG] ffmpeg failed:", {
            fullVideoFile,
            tempFile,
            ffmpegArgs,
            code,
          });
          return res.status(500).json({ error: "Erreur ffmpeg" });
        }
        // Copier le fichier généré dans le cache
        try {
          fs.copyFileSync(tempFile, cachedFile);
          console.log(
            `[Blindtest][CACHE] Média copié dans le cache:`,
            cachedFile
          );
        } catch (e) {
          console.error(
            "[Blindtest][CACHE] Erreur lors de la copie dans le cache:",
            e
          );
        }
        // Générer un ID opaque pour masquer le nom de fichier
        const opaqueId = generateOpaqueMediaId(cachedFile);
        const fileUrl = `/api/blindtest/secure-media/${opaqueId}`;
        console.log(`[Blindtest] Fichier généré avec ID opaque:`, fileUrl);
        res.json({ type: mediaType, url: fileUrl, poster, answers });
        setTimeout(() => {
          fs.unlink(tempFile, () => {});
        }, 5 * 60 * 1000);
      });
    });
  } catch (e: any) {
    console.log(`[Blindtest] Erreur serveur:`, e);
    res.status(500).json({ error: "Erreur serveur", details: e.message });
  }
});

// --- Route pour servir les médias avec ID opaque (masque les noms de fichiers) ---
router.get("/secure-media/:id", (req, res) => {
  try {
    const mediaId = req.params.id;
    const mediaMap = (global as any).mediaMap;

    if (!mediaMap || !mediaMap.has(mediaId)) {
      return res.status(404).json({ error: "Média introuvable" });
    }

    const filePath = mediaMap.get(mediaId);

    // Si c'est une URL (image externe), faire un redirect
    if (filePath.startsWith("http://") || filePath.startsWith("https://")) {
      return res.redirect(filePath);
    }

    // Si c'est un fichier local, le servir
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: "Fichier média introuvable" });
    }

    // Déterminer le type MIME selon l'extension
    const ext = path.extname(filePath).toLowerCase();
    let contentType = "application/octet-stream";
    if (ext === ".mp3") contentType = "audio/mpeg";
    else if (ext === ".mp4") contentType = "video/mp4";
    else if (ext === ".jpg" || ext === ".jpeg") contentType = "image/jpeg";
    else if (ext === ".png") contentType = "image/png";

    res.setHeader("Content-Type", contentType);
    res.sendFile(path.resolve(filePath));
  } catch (e) {
    console.error("[Blindtest] Erreur lors du service du média sécurisé:", e);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

export default router;
