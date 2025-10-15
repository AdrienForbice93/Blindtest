// Utilitaires de préparation et sélection de questions blindtest
import * as fs from "fs";
import * as path from "path";
import { spawn } from "child_process";
import * as crypto from "crypto";
import Database from "better-sqlite3";

// --- Constantes pour le nombre de blindtests préparés ---
// À adapter selon le besoin métier
export const NB_MIN_READY = 3; // nombre minimum de blindtests prêts
export const NB_PREPARED = 10; // nombre maximum de blindtests préparés

// --- Utilitaires communs ---
/**
 * Normalise un nom de dossier (sans accents, espaces, apostrophes, etc.)
 */
function normalizeFolderName(str: string): string {
  return (
    str
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "") // retire les accents
      .replace(/[''`]/g, "_") // apostrophes diverses
      .replace(/[^a-zA-Z0-9-_]/g, "_") // tout le reste non alphanum
      .replace(/_+/g, "_") // pas de double underscore
      .replace(/^_+|_+$/g, "") // pas d'underscore en début/fin
      .slice(0, 40) || // limite la longueur
    "autre"
  );
}

/**
 * Extrait l'ID YouTube depuis une URL
 */
function extractYouTubeId(url: string): string {
  const match = url.match(/[?&]v=([\w-]{11})/);
  return match ? match[1] : crypto.createHash("md5").update(url).digest("hex");
}

// --- Configuration base de données ---
const dbPath = path.join(process.cwd(), "data/grid.db");
const db = new Database(dbPath, { readonly: true });

const FAILED_VID_PATH = path.join(process.cwd(), "data/failedVid.json");
type FailedVidEntry = { url: string; reason: string };

function loadFailedVid(): FailedVidEntry[] {
  try {
    const arr = JSON.parse(fs.readFileSync(FAILED_VID_PATH, "utf-8"));
    if (Array.isArray(arr)) return arr.filter((e) => e && e.url && e.reason);
  } catch {}
  return [];
}

function addFailedVid(url: string, reason: string) {
  const arr = loadFailedVid();
  if (!arr.some((e) => e.url === url && e.reason === reason)) {
    arr.push({ url, reason });
    fs.writeFileSync(FAILED_VID_PATH, JSON.stringify(arr, null, 2));
  }
}

const VIDEO_STOCK_DIR = path.join(process.cwd(), "data/videos");

// --- Gestion blacklist vidéos échouées (YouTube bloqué, etc.) ---
/**
 * Prépare une question individuelle (stocke la vidéo complète si besoin, extrait le média demandé, retourne les infos pour la BDD)
 * @param params { category, subcategory, mediaType, youtubeUrl, answers, poster }
 * @returns {Promise<{ category, subcategory, mediaType, mediaFile, answers, poster, folder, timestamp }>}
 */
export async function prepareQuestion(params: {
  category: string;
  subcategory: string;
  mediaType: "video" | "audio" | "image";
  youtubeUrl: string;
  answers: string[];
  poster?: string;
}): Promise<{
  category: string;
  subcategory: string;
  mediaType: string;
  mediaFile: string;
  answers: string[];
  poster?: string;
  folder: string;
  timestamp: number;
}> {
  const { category, subcategory, mediaType, youtubeUrl, answers, poster } =
    params;
  // Normalisation des dossiers
  function normalizeFolderName(str: string): string {
    return (
      str
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[’'`]/g, "_")
        .replace(/[^a-zA-Z0-9-_]/g, "_")
        .replace(/_+/g, "_")
        .replace(/^_+|_+$/g, "")
        .slice(0, 40) || "autre"
    );
  }
  const normCategory = normalizeFolderName(category);
  const normSubcategory = normalizeFolderName(subcategory);
  const folder = path.join(VIDEO_STOCK_DIR, normCategory, normSubcategory);
  if (!fs.existsSync(folder)) fs.mkdirSync(folder, { recursive: true });
  // Génération du nom de fichier média
  const titre =
    answers && answers[0]
      ? String(answers[0])
          .replace(/[^a-zA-Z0-9-_ ]/g, "")
          .replace(/\s+/g, "_")
          .slice(0, 40)
      : "question";
  const ytIdMatch = youtubeUrl.match(/[?&]v=([\w-]{11})/);
  const ytId = ytIdMatch
    ? ytIdMatch[1]
    : crypto.createHash("md5").update(youtubeUrl).digest("hex");
  const ext =
    mediaType === "audio" ? "mp3" : mediaType === "video" ? "mp4" : "jpg";
  // Dossier pour l'extrait (jamais dans le même dossier que la vidéo source)
  const extraitDir = path.join(
    process.cwd(),
    "data/extrait",
    normCategory,
    normSubcategory
  );
  if (!fs.existsSync(extraitDir)) fs.mkdirSync(extraitDir, { recursive: true });
  const extraitFile = path.join(extraitDir, `${ytId}_${titre}.${ext}`);

  if (mediaType === "audio" || mediaType === "video") {
    await extractMedia(youtubeUrl, mediaType, extraitFile, {
      category,
      subcategory,
      answers,
    });
  } else if (mediaType === "image") {
    throw new Error("Extraction d'image non implémentée");
  }
  return {
    category,
    subcategory,
    mediaType,
    mediaFile: extraitFile,
    answers,
    poster,
    folder,
    timestamp: Date.now(),
  };
}
// ...existing code...

/**
 * Sélectionne une seule question aléatoire parmi les sous-catégories (pour test rapide)
 */
export function selectTestQuestion(
  category: string,
  subcategories: string[],
  dbInstance?: Database.Database
): any[] {
  const dbUsed = dbInstance || db;
  const placeholders = subcategories.map(() => "?").join(",");
  const rows: any[] = dbUsed
    .prepare(
      `SELECT * FROM prepared_questions WHERE category = ? AND subcategory IN (${placeholders})`
    )
    .all(category, ...subcategories);
  // Décoder answers, injecter mainAnswer et corriger mediaFile pour HTTP
  for (const q of rows) {
    try {
      const arr = JSON.parse(q.answers);
      q.mainAnswer = Array.isArray(arr) ? arr[0] : undefined;
    } catch {
      q.mainAnswer = undefined;
    }
    if (typeof q.mediaFile === "string") {
      const match = q.mediaFile.replace(/\\/g, "/").match(/extrait\/.*$/);
      if (match) {
        q.mediaFile = "/media/" + match[0];
      }
    }
  }
  if (rows.length === 0) return [];
  // Mélange et retourne une seule question
  const idx = Math.floor(Math.random() * rows.length);
  return [rows[idx]];
}

/**
 * Extrait 25s d'une vidéo YouTube, en réutilisant la vidéo complète si déjà téléchargée.
 * Stocke la vidéo dans data/videos/<category>/<subcategory>/<ID>_<titre>.mp4
 * @param ytUrl URL YouTube
 * @param mediaType "audio" ou "video"
 * @param outFile Fichier de sortie (extrait)
 * @param q Question complète (pour category, subcategory, titre)
 */
function extractMedia(
  ytUrl: string,
  mediaType: "audio" | "video",
  outFile: string,
  q?: any
): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    console.log(
      `[extractMedia] Début extraction: ${ytUrl} (${mediaType}) → ${outFile}`
    );
    // Organisation du stockage : catégorie/sous-catégorie/nom lisible
    // Recherche intelligente des champs de catégorie et sous-catégorie
    // Fonction utilitaire pour normaliser les noms de dossier (sans accents, espaces, apostrophes, etc.)
    function normalizeFolderName(str: string): string {
      return (
        str
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "") // retire les accents
          .replace(/[’'`]/g, "_") // apostrophes diverses
          .replace(/[^a-zA-Z0-9-_]/g, "_") // tout le reste non alphanum
          .replace(/_+/g, "_") // pas de double underscore
          .replace(/^_+|_+$/g, "") // pas d'underscore en début/fin
          .slice(0, 40) || // limite la longueur
        "autre"
      );
    }
    let category =
      q?.category || q?.categorie || q?.theme || q?.thematique || "autre";
    let subcategory =
      q?.subcategory ||
      q?.souscategorie ||
      q?.sous_categorie ||
      q?.sousTheme ||
      q?.sous_theme ||
      "autre";
    category = normalizeFolderName(String(category).trim());
    subcategory = normalizeFolderName(String(subcategory).trim());
    let titre =
      Array.isArray(q?.answers) && q.answers.length > 0
        ? q.answers[0]
        : q?.answers || "";
    titre = String(titre)
      .replace(/[^a-zA-Z0-9-_ ]/g, "")
      .replace(/\s+/g, "_")
      .slice(0, 40);
    const ytIdMatch = ytUrl.match(/[?&]v=([\w-]{11})/);
    const ytId = ytIdMatch
      ? ytIdMatch[1]
      : crypto.createHash("md5").update(ytUrl).digest("hex");
    const videoDir = path.join(VIDEO_STOCK_DIR, category, subcategory);
    if (!fs.existsSync(videoDir)) fs.mkdirSync(videoDir, { recursive: true });
    const stockVideoPath = path.join(videoDir, `${ytId}_${titre}.mp4`);

    const ytDlpCmd =
      process.platform === "win32"
        ? path.join(process.cwd(), "yt-dlp.exe")
        : "yt-dlp";
    const ffmpegCmd =
      process.platform === "win32"
        ? path.join(process.cwd(), "ffmpeg.exe")
        : "ffmpeg";

    // 1. Récupérer la durée
    console.log(`[extractMedia] Lancement yt-dlp --get-duration...`);
    const probe = spawn(ytDlpCmd, [
      "--cookies",
      "cookies.txt",
      "--get-duration",
      ytUrl,
    ]);
    probe.on("spawn", () => {
      console.log(`[extractMedia] yt-dlp --get-duration lancé.`);
    });
    let duration = 0;
    let probeData = "";
    let probeErr = "";
    probe.stdout.on("data", (d: Buffer) => {
      probeData += d.toString();
      process.stdout.write(`[yt-dlp][stdout] ${d}`);
    });
    probe.stderr.on("data", (d: Buffer) => {
      probeErr += d.toString();
      process.stderr.write(`[yt-dlp][stderr] ${d}`);
    });
    probe.on("close", (probeCode: number) => {
      console.log(`[extractMedia] yt-dlp terminé (code ${probeCode})`);
      if (probeCode !== 0) {
        try {
          addFailedVid(
            ytUrl,
            `yt-dlp --get-duration fail (code ${probeCode}): ${
              probeErr || probeData
            }`
          );
        } catch {}
        return reject(
          new Error(
            `yt-dlp --get-duration fail (code ${probeCode}): ${
              probeErr || probeData
            }`
          )
        );
      }
      const parts = probeData.trim().split(":").map(Number);
      if (parts.length === 3)
        duration = parts[0] * 3600 + parts[1] * 60 + parts[2];
      else if (parts.length === 2) duration = parts[0] * 60 + parts[1];
      else duration = Number(parts[0]);
      if (!duration || duration < 21) duration = 60;
      const start = Math.floor(Math.random() * (duration - 20));

      // 2. Vérifier si la vidéo complète existe déjà
      const useVideo = () => {
        let ffmpegArgs: string[];
        if (mediaType === "audio") {
          ffmpegArgs = [
            "-ss",
            start.toString(),
            "-i",
            stockVideoPath,
            "-t",
            "25",
            "-vn",
            "-acodec",
            "mp3",
            "-y",
            outFile,
          ];
        } else {
          ffmpegArgs = [
            "-ss",
            start.toString(),
            "-i",
            stockVideoPath,
            "-t",
            "25",
            "-an",
            "-vcodec",
            "libx264",
            "-y",
            outFile,
          ];
        }
        let ffmpegErr = "";
        console.log(
          `[extractMedia] Lancement ffmpeg: ${ffmpegCmd} ${ffmpegArgs.join(
            " "
          )}`
        );
        const ffmpeg = spawn(ffmpegCmd, ffmpegArgs);
        ffmpeg.on("spawn", () => {
          console.log(`[extractMedia] ffmpeg lancé.`);
        });
        ffmpeg.stderr.on("data", (d: Buffer) => {
          ffmpegErr += d.toString();
          process.stderr.write(`[ffmpeg][stderr] ${d}`);
        });
        ffmpeg.on("close", (code: number) => {
          console.log(`[extractMedia] ffmpeg terminé (code ${code})`);
          if (code !== 0) {
            try {
              addFailedVid(ytUrl, `ffmpeg fail (code ${code}): ${ffmpegErr}`);
            } catch {}
            return reject(
              new Error(`ffmpeg fail (code ${code}): ${ffmpegErr}`)
            );
          }
          resolve();
        });
      };

      if (fs.existsSync(stockVideoPath)) {
        useVideo();
      } else {
        // Ajout des options pour privilégier la piste audio française si disponible
        const ytDlpArgs = [
          "--cookies",
          "cookies.txt",
          "--audio-multistreams",
          "-f",
          "ba[language=fr]+bv*+b[ext=mp4]/b[ext=mp4]",
          "--remux-video",
          "mp4",
          "-o",
          stockVideoPath,
          ytUrl,
        ];
        let dlErr = "";
        console.log(
          `[extractMedia] Lancement yt-dlp download: ${ytDlpCmd} ${ytDlpArgs.join(
            " "
          )}`
        );
        const dl = spawn(ytDlpCmd, ytDlpArgs);
        dl.on("spawn", () => {
          console.log(`[extractMedia] yt-dlp download lancé.`);
        });
        dl.stderr.on("data", (d: Buffer) => {
          dlErr += d.toString();
          process.stderr.write(`[yt-dlp][stderr] ${d}`);
        });
        dl.on("close", (dlCode: number) => {
          console.log(
            `[extractMedia] yt-dlp download terminé (code ${dlCode})`
          );
          if (dlCode !== 0 || !fs.existsSync(stockVideoPath)) {
            try {
              addFailedVid(
                ytUrl,
                `yt-dlp download fail (code ${dlCode}): ${dlErr}`
              );
            } catch {}
            return reject(
              new Error(`yt-dlp download fail (code ${dlCode}): ${dlErr}`)
            );
          }
          useVideo();
        });
      }
    });
  });
}
// ...existing code...

/**
 * Sélectionne 15 questions équilibrées (5 vidéos, 5 sons, 5 images) parmi plusieurs sous-catégories,
 * en évitant les doublons d'answer et en répartissant équitablement selon le nombre de sous-catégories.
 * @param category La catégorie principale
 * @param subcategories Tableau de sous-catégories sélectionnées
 * @param dbInstance Instance de la base (optionnel, sinon readonly)
 * @returns Tableau de questions sélectionnées
 */
export function selectBalancedQuestions(
  category: string,
  subcategories: string[],
  dbInstance?: Database.Database
): any[] {
  const dbUsed = dbInstance || db;
  // Récupérer toutes les questions préparées des sous-catégories
  const placeholders = subcategories.map(() => "?").join(",");
  const rows: any[] = dbUsed
    .prepare(
      `SELECT * FROM prepared_questions WHERE category = ? AND subcategory IN (${placeholders})`
    )
    .all(category, ...subcategories);
  // Décoder answers, injecter mainAnswer et corriger mediaFile pour HTTP
  for (const q of rows) {
    try {
      const arr = JSON.parse(q.answers);
      q.mainAnswer = Array.isArray(arr) ? arr[0] : undefined;
    } catch {
      q.mainAnswer = undefined;
    }
    // Mapping chemin local -> URL HTTP
    if (typeof q.mediaFile === "string") {
      // Cherche le sous-chemin extrait/...
      const match = q.mediaFile.replace(/\\/g, "/").match(/extrait\/.*$/);
      if (match) {
        q.mediaFile = "/media/" + match[0];
      }
    }
  }
  // Grouper par mediaType
  const byType: Record<string, any[]> = { video: [], audio: [], image: [] };
  for (const q of rows) {
    if (byType[q.mediaType]) byType[q.mediaType].push(q);
  }
  // Mélanger chaque type
  function shuffle(arr: any[]) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  shuffle(byType.video);
  shuffle(byType.audio);
  shuffle(byType.image);
  // Répartition équitable par sous-catégorie
  const n = subcategories.length;
  const perSub = (total: number) => Math.max(1, Math.floor(total / n));
  const result: any[] = [];
  const usedAnswers = new Set<string>();
  // Pour chaque type, répartir équitablement
  for (const type of ["video", "audio", "image"]) {
    let pool = byType[type].filter(
      (q) => q.mainAnswer && !usedAnswers.has(q.mainAnswer)
    );
    // Répartition par sous-catégorie
    let perType = 5;
    let perSubcat = perSub(perType);
    let taken = 0;
    for (const sub of subcategories) {
      const subPool = pool.filter((q) => q.subcategory === sub);
      let toTake = Math.min(perSubcat, perType - taken);
      for (const q of subPool) {
        if (toTake <= 0 || taken >= perType) break;
        if (!usedAnswers.has(q.mainAnswer)) {
          result.push(q);
          usedAnswers.add(q.mainAnswer);
          toTake--;
          taken++;
        }
      }
    }
    // Si pas assez, compléter avec le reste du pool (autres sous-catégories)
    if (taken < perType) {
      for (const q of pool) {
        if (taken >= perType) break;
        if (!usedAnswers.has(q.mainAnswer)) {
          result.push(q);
          usedAnswers.add(q.mainAnswer);
          taken++;
        }
      }
    }
  }
  // Mélanger le résultat final
  shuffle(result);
  return result.slice(0, 15);
}
