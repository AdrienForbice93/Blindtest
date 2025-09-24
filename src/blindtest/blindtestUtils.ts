// Copyright (c) 2025 Didead/AdrienForbice. Tous droits réservés.
// Licence : MIT

/**
 * blindtestUtils.ts
 * ------------------
 * Fonctions utilitaires partagées pour la validation des réponses blindtest,
 * la normalisation, le scoring et la gestion du leaderboard (Twitch + Web).
 */

export function normalize(str: string): string {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[:,\-]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/s\b/g, "")
    .replace(/[^a-z0-9 ]/g, "")
    .trim();
}

export function levenshtein(a: string, b: string): number {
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
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }
  return matrix[b.length][a.length];
}

export interface BlindtestValidationResult {
  isGood: boolean;
  points: number;
  winnerIndex: number;
}

/**
 * Valide une réponse utilisateur et gère le scoring/leaderboard.
 * @param userAnswer Réponse utilisateur
 * @param answersArray Réponses attendues (array)
 * @param currentWinners Liste des pseudos déjà gagnants pour cette question
 * @returns BlindtestValidationResult
 */
export function checkBlindtestAnswer(
  userAnswer: string,
  answersArray: string[],
  currentWinners: string[]
): BlindtestValidationResult {
  const normUser = normalize(userAnswer);
  let isGood = false;
  let winnerIndex = -1;
  for (const ans of answersArray) {
    const normAnswer = normalize(ans || "");
    if (normUser === normAnswer || levenshtein(normUser, normAnswer) <= 2) {
      isGood = true;
      break;
    }
  }
  if (isGood) {
    // Si déjà dans les 5 premiers, ignorer
    winnerIndex = currentWinners.indexOf(userAnswer);
    if (winnerIndex !== -1) {
      return { isGood: false, points: 0, winnerIndex };
    }
    // Attribuer des points dégressifs aux 5 premiers
    winnerIndex = currentWinners.length;
    let points = 1;
    if (winnerIndex === 0) points = 5;
    else if (winnerIndex === 1) points = 4;
    else if (winnerIndex === 2) points = 3;
    else if (winnerIndex === 3) points = 2;
    else if (winnerIndex === 4) points = 1;
    else return { isGood: false, points: 0, winnerIndex };
    return { isGood: true, points, winnerIndex };
  }
  return { isGood: false, points: 0, winnerIndex };
}
