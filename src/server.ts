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

// --- Blindtest : synchronisation de la réponse attendue ---
// --- Synchronisation blindtest : la gestion du verrouillage est maintenant assurée par setupBlindtestLockSync ---
io.on("connection", (socket) => {
  // Réinitialisation du leaderboard global sur demande du client
  socket.on("reset-leaderboard", () => {
    twitchBot.blindtestLeaderboard = {};
    io.emit("blindtest-leaderboard", { leaderboard: {} });
    console.log("[BLINDTEST][RESET] Leaderboard réinitialisé par un client.");
  });
  // Attribution de points aux viewers pour le blindtest (points de participation)
  socket.on("blindtest-points", ({ user, points }) => {
    // Ici, on peut loguer ou brancher une API externe si besoin
    console.log(`[BLINDTEST] +${points} points pour ${user}`);
  });

  // Synchronisation de la question courante (frontend → backend)
  socket.on("blindtest-current-question", (data) => {
    // data: { index, type, answers, category }
    if (Array.isArray(data.answers)) {
      twitchBot.blindtestAnswers = data.answers;
      twitchBot.blindtestAnswer = data.answers[0] || "";
    } else if (typeof data.answers === "string") {
      twitchBot.blindtestAnswers = [data.answers];
      twitchBot.blindtestAnswer = data.answers;
    } else {
      twitchBot.blindtestAnswers = [];
      twitchBot.blindtestAnswer = "";
    }
    twitchBot.blindtestCurrentWinners = [];
    // Optionnel : log pour debug
    console.log(
      `[BLINDTEST][SYNC] Question courante synchronisée. Réponses attendues:`,
      twitchBot.blindtestAnswers
    );
    // Émet un événement de début de blindtest (verrouille le pseudo)
    io.emit("blindtest-start");
  });

  // Liste des pseudos déjà connectés sur cette socket
  let participantPseudo: string | null = null;

  // Écoute l'événement participant-join (émis dès validation du pseudo)
  socket.on("participant-join", ({ pseudo }) => {
    if (!participantPseudo && pseudo) {
      participantPseudo = pseudo;
      io.emit("participant-connected", { pseudo });
      console.log(`[BLINDTEST][CONNEXION] Participant connecté : ${pseudo}`);
    }
  });

  socket.on("blindtest-answer", ({ user, answer }) => {
    console.log(`[BLINDTEST][REPONSE] ${user} a répondu : ${answer}`);
    // Validation mutualisée avec Twitch
    const answersArray = Array.isArray(twitchBot.blindtestAnswers)
      ? twitchBot.blindtestAnswers
      : twitchBot.blindtestAnswer
      ? [twitchBot.blindtestAnswer]
      : [];
    if (!twitchBot.blindtestLeaderboard) twitchBot.blindtestLeaderboard = {};
    if (!twitchBot.blindtestCurrentWinners)
      twitchBot.blindtestCurrentWinners = [];
    // Vérifier si le blindtest est verrouillé (plus de réponses acceptées)
    if (twitchBot.isBlindtestLocked && twitchBot.isBlindtestLocked()) {
      socket.emit("blindtest-locked", {});
      return;
    }
    const result = checkBlindtestAnswer(
      answer,
      answersArray,
      twitchBot.blindtestCurrentWinners
    );
    if (answersArray.length && result.isGood) {
      // Si déjà dans les 5 premiers, ignorer
      if (twitchBot.blindtestCurrentWinners.includes(user)) return;
      // Mettre à jour le leaderboard global
      twitchBot.blindtestLeaderboard[user] =
        (twitchBot.blindtestLeaderboard[user] || 0) + result.points;
      twitchBot.blindtestCurrentWinners.push(user);
      // Émettre l'événement Socket.io pour le frontend (classement)
      io.emit("blindtest-points", {
        user,
        points: result.points,
      });
      io.emit("blindtest-leaderboard", {
        leaderboard: twitchBot.blindtestLeaderboard,
      });
      io.emit("blindtest-good-answer", {
        user,
        answer,
      });
      // Si 5 gagnants, bloquer la question automatiquement
      if (twitchBot.blindtestCurrentWinners.length >= 5) {
        if (typeof twitchBot.lockBlindtest === "function") {
          twitchBot.lockBlindtest();
        } else {
          // Fallback : verrouillage manuel si la méthode n'existe pas
          twitchBot.isBlindtestLocked = () => true;
          if (io) io.emit("blindtest-lock");
        }
      }
    } else if (answersArray.length) {
      // Réponse incorrecte : notifier le participant (optionnel)
      socket.emit("blindtest-bad-answer", {});
    }
  });

  socket.on("blindtest-new-question", async () => {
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
    // Si c'est la première question d'un nouveau blindtest, reset le leaderboard
    if (
      !twitchBot.blindtestLeaderboard ||
      Object.keys(twitchBot.blindtestLeaderboard).length > 0
    ) {
      twitchBot.blindtestLeaderboard = {};
      console.log(
        "[BLINDTEST][RESET] Leaderboard réinitialisé pour un nouveau blindtest."
      );
    }
    twitchBot.blindtestAnswer = question.answer;
    console.log(
      `[BLINDTEST][SYNC] Nouvelle question : réponse attendue = '${question.answer}'`
    );
    twitchBot.blindtestCurrentWinners = [];
    // Émettre la question à tous les clients connectés (broadcast)
    io.emit("blindtest-question", question);
    // Émet un événement de fin de blindtest (déverrouille le pseudo)
    io.emit("blindtest-end");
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
