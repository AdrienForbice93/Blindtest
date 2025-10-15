// Copyright (c) 2025 Didead/AdrienForbice. Tous droits réservés.
// Licence : MIT

/**
 * twitchBot.ts
 * ----------------
 * Gère l'interaction avec l'API Twitch (tmi.js) et traite les événements du chat.
 * Centralise la logique de communication, de gestion des tokens et de synchronisation overlay.
 */

import tmi from "tmi.js";
import { handleChatMessage, getTmiClientConfig } from "./index.js";

// Instance globale pour accès dans les fonctions utilitaires
let twitchBotInstance: any = null;

/**
 * Classe principale du bot Twitch.
 * Gère la connexion, les événements, la communication overlay et la logique du blindtest.
 */
export class TwitchBot {
  isBlindtestLocked?: () => boolean;
  io: any;
  client: any;
  connected: boolean;
  clientConfig: any;
  // Réponse attendue du blindtest en cours (pour la validation des réponses)
  blindtestAnswer?: string;
  // Tableau de réponses acceptées (pour la validation multi-réponses)
  blindtestAnswers?: string[];
  blindtestLeaderboard: any = {};
  blindtestCurrentWinners: any[] = [];

  /**
   * Verrouille le blindtest côté backend (bloque les réponses des participants)
   * Peut être appelé après 5 gagnants ou manuellement.
   */
  lockBlindtest(): void {
    if (this.io) {
      this.io.emit("blindtest-lock");
    }
    this.isBlindtestLocked = () => true;
    // Optionnel : log
    console.log(
      "[BLINDTEST] lockBlindtest() appelé : blindtest verrouillé côté backend"
    );
  }

  /**
   * Constructeur du bot Twitch.
   */

  constructor(socketIo: any) {
    this.io = socketIo; // Instance Socket.io pour la communication overlay
    this.client = null; // Instance tmi.Client
    this.connected = false; // État de connexion
    this.clientConfig = getTmiClientConfig(); // Configuration du client tmi.js
    this.blindtestCurrentWinners = []; // Tableau des gagnants actuels du blindtest
    twitchBotInstance = this; // Référence globale pour accès externe
  }

  /**
   * Connexion au chat Twitch (ou démarre la simulation si config absente).
   */
  connect(): void {
    if (!process.env.TWITCH_BOT_USERNAME || !process.env.TWITCH_OAUTH_TOKEN) {
      console.log(
        "⚠️  Configuration Twitch manquante. Créez un fichier .env avec:"
      );
      console.log("   TWITCH_BOT_USERNAME=votre_bot");
      console.log("   TWITCH_OAUTH_TOKEN=oauth:votre_token");
      console.log("   TWITCH_CHANNEL=#votre_channel");
      console.log("");
      console.log("🔧 Mode simulation activé pour les tests.");
      return;
    }

    // Création du client TMI à partir de la configuration
    this.client = new tmi.Client(this.clientConfig);

    // Événements de connexion
    this.client.on("connected", (addr: any, port: any) => {
      console.log(`🤖 Bot Twitch connecté à ${addr}:${port}`);
      this.connected = true;
      // Envoi d'un message automatique dans le chat pour confirmer la connexion
      this.client.say(
        process.env.TWITCH_CHANNEL || "#" + this.client.getChannels()[0],
        "🤖 Le bot est bien connecté au chat !"
      );
    });

    // Événements de déconnexion
    this.client.on("disconnected", (reason: any) => {
      console.log(`❌ Bot Twitch déconnecté: ${reason}`);
      this.connected = false;
    });

    // Gestion des messages du chat
    this.client.on(
      "message",
      (channel: any, tags: any, message: any, self: any) => {
        if (self) return; // Ignorer les messages du bot lui-même
        handleChatMessage(
          {
            ...this,
            tmiClient: this.client,
            sendMessage: this.sendMessage.bind(this),
          },
          channel,
          tags,
          message
        );
      }
    );

    // Connexion
    this.client.connect().catch(console.error);
  }

  /**
   * Envoie un message dans le chat Twitch (ou log en mode simulation).
   * @param channel Nom du channel Twitch
   * @param message Message à envoyer
   */
  sendMessage(channel: string, message: string): void {
    if (this.client && this.connected) {
      this.client.say(channel, message);
    } else {
      console.log(`[SIMULATION] Message: ${message}`);
    }
  }

  /**
   * Vérifie si le bot est connecté à Twitch.
   * @returns true si connecté, false sinon
   */
  isConnected(): boolean {
    return this.connected;
  }

  /**
   * Déconnecte le client Twitch proprement.
   */
  disconnect(): void {
    if (this.client) {
      this.client.disconnect();
    }
  }

  /**
   * (Stub) Simule un message (à implémenter si besoin).
   */
  simulateMessage(msg: any, arg1: any) {
    throw new Error("Method not implemented.");
  }
}

// Section BLINDTEST LOCK SYNC

// Sert au verrouillage du blindtest (frontend -> backend)
// Pour que les viewers ne puissent pas repondre quand le blindtest est verrouillé

// --- Synchronisation du verrouillage blindtest (frontend -> backend) ---
let blindtestLocked = false;
// Map pour stocker l'état de verrouillage par section
let sectionBlindtestLocks: Map<number, boolean> | null = null;

/**
 * Configure la synchronisation du verrouillage du blindtest via Socket.io
 * Le bot Twitch met à jour son état isBlindtestLocked en fonction des événements reçus
 * @param io Instance Socket.io
 * @param botInstance
 * @returns
 */
export function setupBlindtestLockSync(io: any, botInstance: any) {
  if (!io) return;
  io.on("connection", (socket: any) => {
    // Gestion du verrouillage global (rétrocompatibilité)
    socket.on("blindtest-lock", () => {
      blindtestLocked = true;
      if (botInstance) botInstance.isBlindtestLocked = () => true;
      console.log(
        "[BLINDTEST][SYNC] blindtestLocked = true (verrouillé par le front - global)"
      );
    });
    socket.on("blindtest-unlock", () => {
      blindtestLocked = false;
      if (botInstance) botInstance.isBlindtestLocked = () => false;
      console.log(
        "[BLINDTEST][SYNC] blindtestLocked = false (déverrouillé par le front - global)"
      );
    });

    // Gestion du verrouillage par section
    socket.on(
      "blindtest-lock-section",
      ({ sectionId }: { sectionId: number }) => {
        if (!sectionBlindtestLocks) sectionBlindtestLocks = new Map();
        sectionBlindtestLocks.set(sectionId, true);
        console.log(
          `[BLINDTEST][SYNC] Section ${sectionId} verrouillée par le front`
        );
      }
    );
    socket.on(
      "blindtest-unlock-section",
      ({ sectionId }: { sectionId: number }) => {
        if (!sectionBlindtestLocks) sectionBlindtestLocks = new Map();
        sectionBlindtestLocks.set(sectionId, false);
        console.log(
          `[BLINDTEST][SYNC] Section ${sectionId} déverrouillée par le front`
        );
      }
    );
  });
}

// Fonction fallback pour le contexte (utilisée dans handleChatMessage)
// si setupBlindtestLockSync n'a pas été appelé retourne false
export function isBlindtestLocked() {
  return !!blindtestLocked;
}

// Fonction pour vérifier si une section spécifique est verrouillée
export function isSectionBlindtestLocked(sectionId: number = 0): boolean {
  if (sectionId === 0) {
    return isBlindtestLocked(); // Section par défaut utilise le verrou global
  }
  return sectionBlindtestLocks?.get(sectionId) ?? false;
}
