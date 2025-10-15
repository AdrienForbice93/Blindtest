// Copyright (c) 2025 Didead/AdrienForbice. Tous droits réservés.
// Licence : MIT

/**
 * server.ts
 * ----------------
 * Point d'entrée principal du backend Node.js pour la grille Twitch interactive.
 * Gère l'API REST, les WebSockets, la logique de tokens, la communication Twitch, la persistance et la sécurité.
 */

// --- Imports et initialisation ---
// Préparation de blindtests en avance

import fs from "fs";
import express from "express";
import http from "http";
import { Server as SocketIOServer, Socket } from "socket.io";
import cors from "cors";
import path from "path";
import dotenv from "dotenv";
import { TwitchBot } from "./twitch/twitchBot.js";
import { fileURLToPath } from "url";
import { setupBlindtestLockSync } from "./twitch/twitchBot.js";
import blindtestApi from "./blindtest/api-blindtest.js";
import BlindtestManager from "./blindtest/blindtestManager.js";
import fetch from "node-fetch";
import { checkBlindtestAnswer } from "./blindtest/blindtestUtils.js";

dotenv.config();

// --- Initialisation Express, HTTP et Socket.io ---
const app = express();
const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

// --- Vérification de la présence de yt-dlp.exe (Windows) ---
const ytDlpPath = path.join(process.cwd(), "yt-dlp.exe");
if (!fs.existsSync(ytDlpPath)) {
  console.error("❌ yt-dlp.exe est manquant à la racine du projet !");
  console.error(
    "Télécharge la dernière version sur : https://github.com/yt-dlp/yt-dlp/releases/latest"
  );
  process.exit(1);
}

// --- Middlewares globaux et statiques ---

// Middleware CORS pour autoriser les requêtes depuis n'importe quelle origine
app.use(cors());
// Middleware pour parser le corps des requêtes en JSON
app.use(express.json());

// Middleware de log global pour toutes les requêtes
// app.use((req, res, next) => {
//   console.log(`[API] ${req.method} ${req.originalUrl} | body:`, req.body);
//   next();
// });

// Middleware pour servir des fichiers statiques (ex: index.html, assets, etc.)

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const mediaPath = path.join(__dirname, "../../data");
console.log("[DEBUG] Static /media path:", mediaPath);
// Sert les fichiers statiques du build Vite (frontend/dist)
app.use(express.static(path.join(__dirname, "../../frontend/dist")));
app.use("/media", express.static(mediaPath));
app.use(express.static(path.join(__dirname, "public")));

// --- API Blindtest ---
app.use("/api/blindtest", blindtestApi);

const twitchBot = new TwitchBot(io);
setupBlindtestLockSync(io, twitchBot);

// --- Interface pour l'état du blindtest par section ---
interface SectionLeaderboard {
  [username: string]: number;
}

interface SectionBlindtestState {
  leaderboard: SectionLeaderboard;
  currentWinners: string[];
  answers: string[];
  answer: string;
}

// Map pour stocker l'état du blindtest par section
const sectionBlindtestStates = new Map<number, SectionBlindtestState>();

// Exposer globalement pour l'API
(globalThis as any).sectionBlindtestStates = sectionBlindtestStates;

// Créer le gestionnaire de blindtest
const blindtestManager = new BlindtestManager(io);
(globalThis as any).blindtestManager = blindtestManager;

// Fonction helper pour obtenir l'état d'une section
function getSectionState(sectionId: number): SectionBlindtestState {
  if (!sectionBlindtestStates.has(sectionId)) {
    sectionBlindtestStates.set(sectionId, {
      leaderboard: {},
      currentWinners: [],
      answers: [],
      answer: "",
    });
  }
  return sectionBlindtestStates.get(sectionId)!;
}

// Fonction helper pour émettre des événements spécifiques à une section
function emitToSection(sectionId: number, event: string, data: any) {
  io.emit(`${event}-section-${sectionId}`, data);
}

// Fonction exportée pour réinitialiser les gagnants de la question courante
export function resetCurrentWinners(sectionId: number) {
  const sectionState = getSectionState(sectionId);
  console.log(
    `[BLINDTEST][SYNC] 🔄 Réinitialisation currentWinners section ${sectionId} (avant: ${sectionState.currentWinners})`
  );
  sectionState.currentWinners = [];

  // Rétrocompatibilité pour section par défaut
  if (sectionId === 0) {
    twitchBot.blindtestCurrentWinners = [];
  }

  console.log(
    `[BLINDTEST][SYNC] ✅ currentWinners section ${sectionId} réinitialisés`
  );
}

// Fonction pour réinitialiser le leaderboard d'une section (nouveau blindtest)
export function resetSectionLeaderboard(sectionId: number): void {
  const sectionState = getSectionState(sectionId);
  const beforeScores = { ...sectionState.leaderboard };

  sectionState.leaderboard = {};
  sectionState.currentWinners = [];

  console.log(
    `[BLINDTEST][SYNC] 🔄 Réinitialisation leaderboard section ${sectionId} (avant: ${JSON.stringify(
      beforeScores
    )})`
  );
  console.log(
    `[BLINDTEST][SYNC] ✅ leaderboard section ${sectionId} réinitialisé`
  );
}

// Fonction pour récupérer le leaderboard d'une section
export function getSectionLeaderboard(sectionId: number): {
  [username: string]: number;
} {
  const sectionState = getSectionState(sectionId);
  return { ...sectionState.leaderboard };
}

// --- Blindtest : synchronisation de la réponse attendue ---
// --- Synchronisation blindtest : la gestion du verrouillage est maintenant assurée par setupBlindtestLockSync ---
io.on("connection", (socket) => {
  // Réinitialisation du leaderboard d'une section spécifique
  socket.on("reset-leaderboard", ({ sectionId = 0 }) => {
    const sectionState = getSectionState(sectionId);
    sectionState.leaderboard = {};
    // Aussi nettoyer le leaderboard global pour rétrocompatibilité
    if (sectionId === 0) {
      twitchBot.blindtestLeaderboard = {};
    }
    emitToSection(sectionId, "blindtest-leaderboard", { leaderboard: {} });
    console.log(
      `[BLINDTEST][RESET] Leaderboard section ${sectionId} réinitialisé par un client.`
    );
  });
  // Attribution de points aux viewers pour le blindtest (points de participation)
  socket.on("blindtest-points", ({ user, points, sectionId = 0 }) => {
    // Ici, on peut loguer ou brancher une API externe si besoin
    console.log(
      `[BLINDTEST] +${points} points pour ${user} dans section ${sectionId}`
    );
  });

  // Synchronisation de la question courante (frontend → backend)
  socket.on("blindtest-current-question", (data) => {
    // data: { index, type, answers, category, sectionId }
    const { sectionId = 0 } = data;
    const sectionState = getSectionState(sectionId);

    console.log(`[SERVER] 🔄 SYNC QUESTION Section ${sectionId}:`, {
      index: data.index,
      answers: data.answers,
      category: data.category,
    });

    if (Array.isArray(data.answers)) {
      sectionState.answers = data.answers;
      sectionState.answer = data.answers[0] || "";
      // Rétrocompatibilité pour section par défaut
      if (sectionId === 0) {
        twitchBot.blindtestAnswers = data.answers;
        twitchBot.blindtestAnswer = data.answers[0] || "";
      }
    } else if (typeof data.answers === "string") {
      sectionState.answers = [data.answers];
      sectionState.answer = data.answers;
      // Rétrocompatibilité pour section par défaut
      if (sectionId === 0) {
        twitchBot.blindtestAnswers = [data.answers];
        twitchBot.blindtestAnswer = data.answers;
      }
    } else {
      sectionState.answers = [];
      sectionState.answer = "";
      // Rétrocompatibilité pour section par défaut
      if (sectionId === 0) {
        twitchBot.blindtestAnswers = [];
        twitchBot.blindtestAnswer = "";
      }
    }
    sectionState.currentWinners = [];
    // Rétrocompatibilité pour section par défaut
    if (sectionId === 0) {
      twitchBot.blindtestCurrentWinners = [];
    }
    // Optionnel : log pour debug
    console.log(
      `[BLINDTEST][SYNC] Question section ${sectionId} synchronisée. Réponses attendues:`,
      sectionState.answers
    );
    // Émet un événement de début de blindtest spécifique à la section
    emitToSection(sectionId, "blindtest-start", {});
  });

  // Liste des pseudos déjà connectés sur cette socket par section
  const participantPseudos = new Map<number, string>();

  // Écoute l'événement participant-join (émis dès validation du pseudo)
  socket.on("participant-join", ({ pseudo, sectionId = 0 }) => {
    if (!participantPseudos.has(sectionId) && pseudo) {
      participantPseudos.set(sectionId, pseudo);
      emitToSection(sectionId, "participant-connected", { pseudo });
      console.log(
        `[BLINDTEST][CONNEXION] Participant connecté section ${sectionId} : ${pseudo}`
      );
    }
  });

  socket.on("blindtest-answer", ({ user, answer, sectionId = 0 }) => {
    console.log(
      `[BLINDTEST][REPONSE] 📥 RÉCEPTION - ${user} a répondu : "${answer}" dans section ${sectionId}`
    );

    const sectionState = getSectionState(sectionId);
    console.log(`[BLINDTEST][REPONSE] État section ${sectionId}:`, {
      answers: sectionState.answers,
      currentWinners: sectionState.currentWinners,
      leaderboard: sectionState.leaderboard,
    });

    // Récupérer les réponses directement du BlindtestManager
    let answersArray = blindtestManager.getCurrentAnswers(sectionId);

    // Fallback pour la rétrocompatibilité avec la section 0 (ancien système)
    if (answersArray.length === 0 && sectionId === 0) {
      if (Array.isArray(twitchBot.blindtestAnswers)) {
        answersArray = twitchBot.blindtestAnswers;
      } else if (twitchBot.blindtestAnswer) {
        answersArray = [twitchBot.blindtestAnswer];
      }
    }

    console.log(
      `[BLINDTEST][REPONSE] 🔍 VÉRIFICATION - Réponses attendues:`,
      answersArray
    );
    console.log(
      `[BLINDTEST][REPONSE] 📋 SOURCE - BlindtestManager pour section ${sectionId}:`,
      blindtestManager.getCurrentAnswers(sectionId)
    );

    // Vérifier si le blindtest est verrouillé (plus de réponses acceptées)
    if (twitchBot.isBlindtestLocked && twitchBot.isBlindtestLocked()) {
      console.log(
        `[BLINDTEST][REPONSE] 🔒 Blindtest verrouillé pour section ${sectionId}`
      );
      socket.emit(`blindtest-locked-section-${sectionId}`, {});
      return;
    }

    const result = checkBlindtestAnswer(
      answer,
      answersArray,
      sectionState.currentWinners
    );

    console.log(`[BLINDTEST][REPONSE] ✅ RÉSULTAT VÉRIFICATION:`, {
      user,
      answer,
      isGood: result.isGood,
      points: result.points,
      alreadyWon: sectionState.currentWinners.includes(user),
    });

    if (answersArray.length && result.isGood) {
      // Si déjà dans les 5 premiers, ignorer
      if (sectionState.currentWinners.includes(user)) {
        console.log(
          `[BLINDTEST][REPONSE] ❌ ${user} a déjà gagné pour cette question`
        );
        return;
      }

      console.log(
        `[BLINDTEST][REPONSE] 🎯 BONNE RÉPONSE ! ${user} gagne ${result.points} points`
      );

      // Mettre à jour le leaderboard de la section
      const oldScore = sectionState.leaderboard[user] || 0;
      sectionState.leaderboard[user] = oldScore + result.points;
      sectionState.currentWinners.push(user);

      console.log(
        `[BLINDTEST][REPONSE] 📈 SCORE MIS À JOUR - ${user}: ${oldScore} → ${sectionState.leaderboard[user]} (+${result.points})`
      );
      console.log(
        `[BLINDTEST][REPONSE] 🏆 Gagnants actuels:`,
        sectionState.currentWinners
      );

      // Aussi mettre à jour le leaderboard global pour rétrocompatibilité (section 0 seulement)
      if (sectionId === 0) {
        if (!twitchBot.blindtestLeaderboard)
          twitchBot.blindtestLeaderboard = {};
        if (!twitchBot.blindtestCurrentWinners)
          twitchBot.blindtestCurrentWinners = [];
        twitchBot.blindtestLeaderboard[user] =
          (twitchBot.blindtestLeaderboard[user] || 0) + result.points;
        twitchBot.blindtestCurrentWinners.push(user);
      }

      // Émettre les événements spécifiques à la section
      console.log(
        `[BLINDTEST][REPONSE] 📤 ÉMISSION ÉVÉNEMENTS pour section ${sectionId}`
      );

      emitToSection(sectionId, "blindtest-points", {
        user,
        points: result.points,
      });
      console.log(`[BLINDTEST][REPONSE] ✅ Événement blindtest-points émis`);

      emitToSection(sectionId, "blindtest-leaderboard", {
        leaderboard: sectionState.leaderboard,
      });
      console.log(
        `[BLINDTEST][REPONSE] ✅ Événement blindtest-leaderboard émis:`,
        sectionState.leaderboard
      );

      emitToSection(sectionId, "blindtest-good-answer", { user, answer });
      console.log(
        `[BLINDTEST][REPONSE] ✅ Événement blindtest-good-answer émis`
      );

      // Si 5 gagnants, bloquer la question automatiquement
      if (sectionState.currentWinners.length >= 5) {
        if (typeof twitchBot.lockBlindtest === "function") {
          twitchBot.lockBlindtest();
        } else {
          // Fallback : verrouillage manuel si la méthode n'existe pas
          twitchBot.isBlindtestLocked = () => true;
          emitToSection(sectionId, "blindtest-lock", {});
        }
      }
    } else if (answersArray.length) {
      // Réponse incorrecte : notifier le participant (optionnel)
      socket.emit(`blindtest-bad-answer-section-${sectionId}`, {});
    }
  });

  socket.on("blindtest-new-question", async ({ sectionId = 0 }) => {
    // 1. Récupérer une question aléatoire (pour obtenir un id)
    const res = await fetch("http://localhost:3000/api/blindtest/random");
    if (!res.ok) return;
    const questionMeta = await res.json();
    // 2. Récupérer le média associé (image, audio ou vidéo)
    const resMedia = await fetch(
      `http://localhost:3000/api/blindtest/media/${questionMeta.id}`
    );
    if (!resMedia.ok) return;
    const question = await resMedia.json();
    // Ajouter les infos de réponse et catégorie
    question.answer = questionMeta.answer;
    if (questionMeta.poster) question.poster = questionMeta.poster;

    const sectionState = getSectionState(sectionId);

    // Si c'est la première question d'un nouveau blindtest, reset le leaderboard de la section
    if (Object.keys(sectionState.leaderboard).length > 0) {
      sectionState.leaderboard = {};
      console.log(
        `[BLINDTEST][RESET] Leaderboard section ${sectionId} réinitialisé pour un nouveau blindtest.`
      );
    }

    sectionState.answer = question.answer;
    sectionState.currentWinners = [];

    // Rétrocompatibilité pour section par défaut
    if (sectionId === 0) {
      if (
        !twitchBot.blindtestLeaderboard ||
        Object.keys(twitchBot.blindtestLeaderboard).length > 0
      ) {
        twitchBot.blindtestLeaderboard = {};
        console.log(
          "[BLINDTEST][RESET] Leaderboard global réinitialisé pour un nouveau blindtest."
        );
      }
      twitchBot.blindtestAnswer = question.answer;
      twitchBot.blindtestCurrentWinners = [];
    }

    console.log(
      `[BLINDTEST][SYNC] Nouvelle question section ${sectionId} : réponse attendue = '${question.answer}'`
    );

    // Émettre la question spécifiquement à la section
    emitToSection(sectionId, "blindtest-question", question);
    // Émet un événement de fin de blindtest (déverrouille le pseudo) pour la section
    emitToSection(sectionId, "blindtest-end", {});
  });

  // Heartbeat pour tracker l'activité des participants
  socket.on("participant-heartbeat", ({ pseudo, sectionId = 0 }) => {
    if (pseudo && sectionId !== undefined) {
      import("./blindtest/sections.js").then(
        ({ updateParticipantActivity }) => {
          const updated = updateParticipantActivity(sectionId, pseudo);
          if (updated) {
            // Optionnel: log seulement en mode debug
            // console.log(`[HEARTBEAT] ${pseudo} actif dans section ${sectionId}`);
          }
        }
      );
    }
  });
});

// --- Démarrage du serveur, du bot et vérification périodique d'intégrité ---
// Démarrer le bot Twitch avec protection anti-crash
try {
  twitchBot.connect();
} catch (err) {
  console.error("[TWITCH] Erreur lors de la connexion du bot :", err);
  // On ne quitte pas le serveur, on log seulement
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Serveur démarré sur le port ${PORT}`);
  console.log(`📺 Interface web: http://localhost:${PORT}`);
  console.log(
    `🤖 Bot Twitch: ${
      twitchBot.isConnected() ? "Connecté" : "En attente de connexion"
    }`
  );
});

// --- Gestion de l'arrêt propre du serveur (SIGINT/SIGTERM) ---
// Gestion de l'arrêt propre du serveur
process.on("SIGINT", () => {
  console.log("\n🛑 Arrêt du serveur demandé...");

  // Fermer le serveur HTTP
  server.close(() => {
    console.log("✅ Serveur HTTP fermé.");
  });

  // Déconnecter le bot Twitch
  if (twitchBot) {
    twitchBot.disconnect();
  }

  // Forcer l'arrêt après 5 secondes si quelque chose bloque
  setTimeout(() => {
    console.log("⚠️ Arrêt forcé après timeout.");
    process.exit(0);
  }, 5000);
});

process.on("SIGTERM", () => {
  console.log("\n🛑 Signal SIGTERM reçu, arrêt propre...");

  // Même logique que SIGINT
  server.close(() => {
    console.log("✅ Serveur HTTP fermé.");
  });

  if (twitchBot) {
    twitchBot.disconnect();
  }

  setTimeout(() => {
    process.exit(0);
  }, 5000);
});

// --- Gestion des erreurs non capturées et sauvegarde d'urgence ---
// Gestion des erreurs non capturées
process.on("uncaughtException", (error) => {
  console.error("💥 Erreur non capturée:", error);
  if (error && typeof error === "object") {
    if (error.stack) {
      console.error("Stack:", error.stack);
    }
    try {
      console.error(
        "Props:",
        JSON.stringify(error, Object.getOwnPropertyNames(error), 2)
      );
    } catch (e) {
      // ignore
    }
  }

  setTimeout(() => {
    process.exit(1);
  }, 2000);
});

// Gestion des promesses rejetées non gérées
process.on("unhandledRejection", (reason) => {
  console.error("💥 Promise rejetée non gérée:", reason);
});
