// Copyright (c) 2025 Didead/AdrienForbice. Tous droits réservés.
// Licence : MIT

// npm install tmi.js obs-websocket-js socket.io-client

/**
 * obs-scene-switcher.js
 * ---------------------
 * Script Node.js pour piloter automatiquement les scènes OBS en fonction des événements de la grille Twitch.
 * Se connecte à OBS via obs-websocket, à Twitch via tmi.js, et à la grille via socket.io.
 * Permet de basculer entre la scène "Grille" (révélation) et "Jeu" (retour) de façon automatisée.
 */

import tmi from "tmi.js";
import OBSWebSocket from "obs-websocket-js";
import { io as socketio } from "socket.io-client";
import "dotenv/config";

/**
 * Paramètres de connexion OBS et scènes à piloter.
 */

// Toutes les informations sensibles doivent être définies dans le fichier .env
const OBS_IP = process.env.OBS_IP || "";
const OBS_PORT = process.env.OBS_PORT ? Number(process.env.OBS_PORT) : 0;
const OBS_PASSWORD = process.env.OBS_PASSWORD || "";
const SCENE_GRILLE = process.env.SCENE_GRILLE || "";
const SCENE_JEU = process.env.SCENE_JEU || "";

const TWITCH_CHANNEL = process.env.TWITCH_CHANNEL || "";

const BACKEND_URL = process.env.BACKEND_URL || "";

const obs = new OBSWebSocket();

/**
 * Change la scène active dans OBS Studio.
 * @param {string} sceneName - Nom de la scène à activer
 */
async function switchScene(sceneName) {
  try {
    await obs.call("SetCurrentProgramScene", { sceneName });
    console.log(`[OBS] Scène changée : ${sceneName}`);
  } catch (err) {
    console.error("[OBS] Erreur changement de scène :", err);
  }
}

/**
 * Fonction principale : connecte à OBS, Twitch et la grille, puis écoute les événements.
 */
async function main() {
  // Connexion à OBS
  try {
    await obs.connect(`ws://${OBS_IP}:${OBS_PORT}`, OBS_PASSWORD);
    console.log("[OBS] Connecté à OBS WebSocket");
  } catch (err) {
    console.error("[OBS] Connexion échouée :", err);
    process.exit(1);
  }

  // Connexion à Twitch (pour debug, pas obligatoire pour le switch auto)
  const client = new tmi.Client({
    identity: {
      username: process.env.TWITCH_BOT_USERNAME,
      password: process.env.TWITCH_OAUTH_TOKEN,
    },
    channels: [process.env.TWITCH_CHANNEL],
  });
  client.connect();

  client.on("message", (channel, tags, message, self) => {
    if (self) return;
    const msg = message.trim().toLowerCase();
    if (msg === "!random" || msg === "!reveal") {
      console.log(`[Twitch] Commande ${msg} détectée`);
      // Ne rien faire ici, le pilotage se fait via socket.io
    }
  });

  // Connexion à la grille via socket.io pour écouter la fin d'animation
  const GRID_WS_URL = BACKEND_URL;
  const socket = socketio(GRID_WS_URL);

  socket.on("connect", () => {
    console.log("[Grille] Connecté à la grille via socket.io");
  });

  /**
   * À la révélation d'une case, bascule sur la scène "Grille".
   */
  socket.on("caseRevealed", (msg) => {
    console.log("[Grille] Révélation détectée, passage en scène Grille");
    switchScene(SCENE_GRILLE);
  });

  /**
   * À la fin de l'animation de révélation, retour à la scène "Jeu".
   */
  socket.on("revealAnimationEnd", (msg) => {
    console.log(
      "[Grille] Animation de révélation terminée, retour à la scène Jeu"
    );
    switchScene(SCENE_JEU);
  });

  socket.on("disconnect", () => {
    console.log("[Grille] Déconnecté de la grille");
  });
}

main();
