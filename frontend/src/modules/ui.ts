
// Copyright (c) 2025 Didead/AdrienForbice. Tous droits réservés.
// Licence : MIT

// Gestionnaire de l'interface utilisateur (nettoyé, logique grille supprimée)
// import { notifications } from "./notifications";

import { initStarBackground } from "./starts-animation";

/**
 * Initialise l'UI principale du blindtest (fond étoilé, listeners, etc.)
 * @param ws WebSocket manager global
 * @param setupBackToAccueil Fonction pour le bouton retour
 * @param setupBlindtest Fonction pour la logique blindtest
 */
export function initUI(
  ws: any,
  setupBackToAccueil: () => void,
  setupBlindtest: () => void
) {
  const canvas = document.getElementById("sky-bg") as HTMLCanvasElement;
  if (canvas) {
    initStarBackground(canvas);
  }
  (window as any).ws = ws;
  setupBackToAccueil();
  setupBlindtest();
}

export class UIManager {
  // Ajoutez ici la logique d'UI pour le blindtest uniquement
}
