// Copyright (c) 2025 Didead/AdrienForbice. Tous droits réservés.
// Licence : MIT

// Permet de gérer la communication en temps réel avec le serveur
import { ws } from "./ws";
import { notifications } from "./notifications";


/**
 * WebSocketManager
 * ----------------
 * Gère la communication temps réel avec le serveur via WebSocket.
 * - Gère la file d'attente des révélations pour un affichage séquentiel
 * - Met à jour l'interface et l'état global à chaque événement
 * - Synchronise les animations de révélation et la gestion des grands prix
 */
export class WebSocketManager {

  /**
   * Initialise les écouteurs d'événements WebSocket (connexion, révélations, reset, etc.).
   */
  initEventListeners(): void {
    ws.on("connect", () => {
      console.log("🔌 Connecté au serveur");
      notifications.success("Connexion établie avec le serveur", 4000);
    });

    ws.on("disconnect", () => {
      console.log("❌ Déconnecté du serveur");
      notifications.error("Connexion perdue avec le serveur", 4000);
    });

    // --- Blindtest : gestion des bonnes réponses ---
    ws.on("blindtest-good-answer", (data: { user: string; answer: string }) => {
      console.log("🎤 Bonne réponse blindtest reçue:", data);
      if (
        (window as any).blindtest &&
        typeof (window as any).blindtest.handleAnswer === "function"
      ) {
        (window as any).blindtest.handleAnswer(data.user, data.answer);
      }
    });
  }
}
