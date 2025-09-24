// Copyright (c) 2025 Didead/AdrienForbice. Tous droits réservés.
// Licence : MIT

// index.ts du module Twitch
// Centralise et ré-exporte toutes les fonctions, classes et types importants du dossier Twitch
// Facilite l'importation unique dans le reste du projet

export * from "./twitchHandlers.js";
export * from "./twitchBot.js";
export * from "./twitchConfig.js";

// Si certains types ou fonctions ne doivent pas être exposés globalement, préférez des exports nommés ou explicites :
export { TwitchBot, setupBlindtestLockSync } from "./twitchBot.js";
