// Copyright (c) 2025 Didead/AdrienForbice. Tous droits réservés.
// Licence : MIT

/**
 * twitchConfig.ts
 * ----------------
 * Fournit la configuration du client TMI (tmi.js) à partir des variables d'environnement.
 * Permet de centraliser la configuration du bot Twitch (identité, canaux, options).
 */

/**
 * Retourne la configuration du client tmi.js pour se connecter à Twitch.
 * Les valeurs sont lues depuis les variables d'environnement ou des valeurs par défaut.
 * @returns Objet de configuration tmi.js
 */
export function getTmiClientConfig() {
  return {
    options: { debug: true },
    connection: {
      reconnect: true,
      secure: true,
    },
    identity: {
      username: process.env.TWITCH_BOT_USERNAME || "votre_bot_username",
      password: process.env.TWITCH_OAUTH_TOKEN || "oauth:votre_token",
    },
    channels: [process.env.TWITCH_CHANNEL || "#votre_channel"],
  };
}
