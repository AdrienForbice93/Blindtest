// Copyright (c) 2025 Didead/AdrienForbice. Tous droits réservés.
// Licence : MIT

/**
 * twitchHandlers.ts
 * -----------------
 * Centralise tous les handlers d'événements Twitch (abonnements, resub, bits, messages, etc.).
 * Permet de séparer la logique métier de la gestion du bot principal.
 */

import type { BotContext, TwitchTags } from "../types/index.js";

/**
 * Handler principal pour les messages du chat Twitch.
 * Gère toutes les commandes utilisateurs et les interactions liées au blindtest.
 * @param context Contexte du bot (this)
 * @param channel Nom du channel Twitch
 * @param tags Tags utilisateur Twitch
 * @param message Message reçu
 */
export function handleChatMessage(
  context: BotContext,
  channel: string,
  tags: TwitchTags,
  message: string
): void {
  const username: string = tags["display-name"] || tags.username || "";
  const { sendMessage } = context;

  // --- BLINDTEST : gestion de la commande ! <réponse> OU !bt <réponse> ---
  if (message.startsWith("! ") || message.startsWith("!bt ")) {
    // On récupère la réponse utilisateur
    const userAnswer = message.startsWith("! ")
      ? message.slice(2).trim()
      : message.slice(4).trim();
    // On attend maintenant un tableau de réponses possibles dans context.blindtestAnswers
    const answersArray = Array.isArray(context.blindtestAnswers)
      ? context.blindtestAnswers
      : context.blindtestAnswer
      ? [context.blindtestAnswer]
      : [];
    console.log(
      `[BLINDTEST][RESPONSE] ${username} propose : '${userAnswer}' | Réponses attendues : '${answersArray.join(
        " | "
      )}'`
    );

    // Fonction utilitaire pour normaliser la réponse (casse, accents, espaces, pluriels)
    function normalize(str: string): string {
      return str
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[:,\-]/g, " ") // remplace ':', ',' et '-' par un espace
        .replace(/\s+/g, " ")
        .replace(/s\b/g, "") // retire les 's' finaux (pluriels)
        .replace(/[^a-z0-9 ]/g, "") // retire la ponctuation restante
        .trim();
    }

    // Fonction de calcul de la distance de Levenshtein (fautes de frappe tolérées)
    function levenshtein(a: string, b: string): number {
      const matrix = [];
      let i;
      for (i = 0; i <= b.length; i++) matrix[i] = [i];
      let j;
      for (j = 0; j <= a.length; j++) matrix[0][j] = j;
      for (i = 1; i <= b.length; i++) {
        for (j = 1; j <= a.length; j++) {
          if (b.charAt(i - 1) === a.charAt(j - 1)) {
            matrix[i][j] = matrix[i - 1][j - 1];
          } else {
            matrix[i][j] = Math.min(
              matrix[i - 1][j - 1] + 1, // substitution
              matrix[i][j - 1] + 1, // insertion
              matrix[i - 1][j] + 1 // suppression
            );
          }
        }
      }
      return matrix[b.length][a.length];
    }

    // Initialiser le leaderboard blindtest global si absent
    if (!context.blindtestLeaderboard) {
      context.blindtestLeaderboard = {};
      context.blindtestWinners = [];
    }
    // Initialiser la liste des gagnants pour la question courante si absente
    if (!context.blindtestCurrentWinners) {
      context.blindtestCurrentWinners = [];
    }
    // Vérifier si le blindtest est déjà verrouillé (plus de réponses acceptées)
    if (context.isBlindtestLocked && context.isBlindtestLocked()) {
      sendMessage.call(
        context,
        channel,
        `⏰ Désolé @${username}, c'est trop tard ! La réponse a déjà été révélée.`
      );
      return;
    }

    // On tolère une distance de Levenshtein <= 2 (2 fautes de frappe)
    const normUser = normalize(userAnswer);
    let isGood = false;
    for (const ans of answersArray) {
      const normAnswer = normalize(ans || "");
      if (normUser === normAnswer || levenshtein(normUser, normAnswer) <= 2) {
        isGood = true;
        break;
      }
    }

    if (answersArray.length && isGood) {
      // Si déjà dans les 5 premiers, ignorer
      if (context.blindtestCurrentWinners.includes(username)) return;
      // Attribuer des points dégressifs aux 5 premiers
      let points = 1;
      const n = context.blindtestCurrentWinners.length;
      if (n === 0) points = 5;
      else if (n === 1) points = 4;
      else if (n === 2) points = 3;
      else if (n === 3) points = 2;
      else if (n === 4) points = 1;
      else return; // Plus de points au-delà du 5e

      // Mettre à jour le leaderboard global
      context.blindtestLeaderboard[username] =
        (context.blindtestLeaderboard[username] || 0) + points;
      context.blindtestCurrentWinners.push(username);

      // Émettre l'événement Socket.io pour le frontend (classement)
      if (context.io) {
        context.io.emit("blindtest-points", {
          user: username,
          points: points,
        });
        // Log explicite avant émission du leaderboard
        console.log(
          "[SOCKET][EMIT] blindtest-leaderboard:",
          context.blindtestLeaderboard
        );
        context.io.emit("blindtest-leaderboard", {
          leaderboard: context.blindtestLeaderboard,
        });
      }
      sendMessage.call(
        context,
        channel,
        `🎉 Bravo @${username} ! Bonne réponse pour le blindtest ! (+${points} pts)`
      );
      // Optionnel : émettre aussi l'événement "blindtest-good-answer" pour compatibilité
      if (context.io) {
        context.io.emit("blindtest-good-answer", {
          user: username,
          answer: userAnswer,
        });
      }
      // Supprimer le message du viewer si possible (nécessite tmi.js et privilèges modération)
      // Suppression automatique des messages désactivée à la demande de l'utilisateur
      // Si 5 gagnants, bloquer la question (optionnel)
      if (context.blindtestCurrentWinners.length >= 5) {
        if (typeof context.lockBlindtest === "function") {
          context.lockBlindtest();
        }
      }
    } else if (answersArray.length) {
      // Réponse incorrecte : prévenir dans le chat
      sendMessage.call(
        context,
        channel,
        `❌ Désolé @${username}, ce n'est pas la bonne réponse ! Essaie encore.`
      );
    }
    return;
  }
}
