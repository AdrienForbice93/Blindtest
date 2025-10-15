// Copyright (c) 2025 Didead/AdrienForbice. Tous droits réservés.
// Licence : MIT

/**
 * blindtestUtils.ts
 * ------------------
 * Fonctions utilitaires partagées pour la validation des réponses blindtest,
 * la normalisation, le scoring et la gestion du leaderboard (Twitch + Web).
 */

export function normalize(str: string): string {
  const steps = [
    { step: "original", value: str },
    { step: "lowercase", value: str.toLowerCase() },
    { step: "nfd", value: str.toLowerCase().normalize("NFD") },
    {
      step: "accents",
      value: str
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, ""),
    },
    {
      step: "punctuation",
      value: str
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[:,\-]/g, " "),
    },
    {
      step: "spaces",
      value: str
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[:,\-]/g, " ")
        .replace(/\s+/g, " "),
    },
    {
      step: "plurals",
      value: str
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[:,\-]/g, " ")
        .replace(/\s+/g, " ")
        .replace(/s\b/g, ""),
    },
    {
      step: "clean",
      value: str
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[:,\-]/g, " ")
        .replace(/\s+/g, " ")
        .replace(/s\b/g, "")
        .replace(/[^a-z0-9 ]/g, ""),
    },
  ];

  const result = str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[:,\-]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/s\b/g, "")
    .replace(/[^a-z0-9 ]/g, "")
    .trim();

  // Log seulement si il y a une transformation significative
  if (str !== result) {
    console.log(`[NORMALIZE] "${str}" → "${result}"`);
  }

  return result;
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
  console.log(`[VALIDATION] 📝 ENTRÉE - Réponse utilisateur: "${userAnswer}"`);
  console.log(
    `[VALIDATION] 🎯 RÉPONSES ATTENDUES: [${answersArray
      .map((a) => `"${a}"`)
      .join(", ")}]`
  );

  const normUser = normalize(userAnswer);
  console.log(`[VALIDATION] 🔄 NORMALISÉ: "${userAnswer}" → "${normUser}"`);

  let isGood = false;
  let winnerIndex = -1;
  let bestMatch = { answer: "", distance: Infinity };

  for (const ans of answersArray) {
    const normAnswer = normalize(ans || "");
    const distance = levenshtein(normUser, normAnswer);
    const exactMatch = normUser === normAnswer;
    const tolerantMatch = distance <= 2;

    console.log(
      `[VALIDATION] 📊 "${ans}" → "${normAnswer}" | Distance: ${distance} | Exact: ${exactMatch} | Toléré: ${tolerantMatch}`
    );

    if (distance < bestMatch.distance) {
      bestMatch = { answer: ans, distance };
    }

    if (exactMatch || tolerantMatch) {
      isGood = true;
      console.log(
        `[VALIDATION] ✅ MATCH TROUVÉ avec "${ans}" (distance: ${distance})`
      );
      break;
    }
  }

  if (!isGood) {
    console.log(
      `[VALIDATION] ❌ AUCUN MATCH - Meilleure tentative: "${bestMatch.answer}" (distance: ${bestMatch.distance})`
    );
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
