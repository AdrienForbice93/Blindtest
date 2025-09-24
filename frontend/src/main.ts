import { initUI } from "./modules/ui";
// Copyright (c) 2025 Didead/AdrienForbice. Tous droits réservés.
// Licence : MIT

// Point d'entrée principal de l'application frontend.

import { BlindtestCore } from "./modules/blindtest-core";
import { ws } from "./modules/ws";
import { notifications } from "./modules/notifications";
import {
  fetchCategories,
  fetchSubcategories,
  renderCategoriesWithCounts,
  renderSubcategories,
} from "./modules/category-manager";
import { renderParams } from "./modules/params-manager";

// --- BLINDTEST PRÉPARÉ ---
let blindtest: BlindtestCore | null = null;
let blindtestRunning = false;
let preparedQuestions: any[] = [];

// Variables globales pour la gestion de la préparation (pour annulation)
let continuous: boolean = false;
let stopRequested: boolean = false;

// Réglage du volume de la musique d'ambiance à 80%
window.addEventListener("DOMContentLoaded", () => {
  const ambianceAudio = document.getElementById(
    "ambiance-audio"
  ) as HTMLAudioElement | null;
  if (ambianceAudio) {
    ambianceAudio.volume = 0.1;
  }
});

// Affiche une notification quand un participant se connecte (événement envoyé par le backend)
ws.on("participant-connected", ({ pseudo }) => {
  notifications.info(`👤 ${pseudo} vient de se connecter !`, 4000);
});

// Gestion du bouton retour à l'accueil (retour à l'interface de lancement du blindtest)
function setupBackToAccueil() {
  const btn = document.getElementById("back-to-accueil-btn");
  if (!btn) return;
  btn.addEventListener("click", () => {
    // Affiche la section de lancement (grille-section), masque la section blindtest
    const grilleSection = document.getElementById("grille-section");
    const blindtestSection = document.getElementById("blindtest-section");
    if (grilleSection) grilleSection.style.display = "block";
    if (blindtestSection) blindtestSection.style.display = "none";
    // Réinitialise le leaderboard DOM et l'instance blindtest
    const leaderboardDiv = document.getElementById("blindtest-leaderboard");
    if (leaderboardDiv) leaderboardDiv.innerHTML = "";
    if (blindtest) blindtest.reset();
    blindtest = null;
    blindtestRunning = false;
    // Demande au backend de réinitialiser le leaderboard global
    ws.emit && ws.emit("reset-leaderboard");
  });
}

// Sous-catégories sélectionnées (multi-sélection)
const selectedSubcategories: Set<string> = new Set();
// ...
import { showBlindtestCountdown } from "./modules/countdown";

function setupBlindtest() {
  const btnPrepare = document.getElementById(
    "start-blindtest-btn"
  ) as HTMLButtonElement | null;
  if (!btnPrepare) return;

  btnPrepare.addEventListener("click", async () => {
    // Nouvelle logique : initialisation équilibrée multi-sous-catégories
    if (!selectedCategory || selectedSubcategories.size === 0) {
      alert(
        "Veuillez sélectionner une catégorie et au moins une sous-catégorie."
      );
      return;
    }
    // DEBUG: log à chaque appel du bouton Préparer
    console.log(
      "[DEBUG] Bouton Préparer cliqué, selectedCategory:",
      selectedCategory,
      "selectedSubcategories:",
      Array.from(selectedSubcategories)
    );
    btnPrepare.disabled = true;
    try {
      const res = await fetch("/api/blindtest/init-blindtest-multi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: selectedCategory,
          subcategories: Array.from(selectedSubcategories),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.questions)) {
        preparedQuestions = data.questions;
        // Lancer directement le blindtest avec la playlist équilibrée
        startPreparedBlindtest();
      } else {
        alert(
          "Erreur lors de la préparation : " +
            (data.error || "Réponse invalide")
        );
        btnPrepare.disabled = false;
      }
    } catch (e) {
      alert("Erreur réseau lors de la préparation : " + e);
      btnPrepare.disabled = false;
    }
  });

  // Le bouton 'Débuter le blindtest' et la logique associée sont désactivés dans la nouvelle logique BDD

  // Gestion des réponses viewers (exemple via ws)
  ws.on("blindtest-answer", ({ user, answer }) => {
    if (blindtest && blindtestRunning) {
      blindtest.handleAnswer(user, answer);
    }
  });

  // Synchronisation du leaderboard depuis le backend Twitch
  ws.on("blindtest-leaderboard", ({ leaderboard }) => {
    console.log("[WS] Leaderboard reçu:", leaderboard);
    if (blindtest && blindtestRunning && leaderboard) {
      blindtest.leaderboard = leaderboard;
      blindtest.updateLeaderboard();
    }
  });
}

function startPreparedBlindtest() {
  // Toujours reset l'ancien blindtest pour vider scores et timers
  if (blindtest) blindtest.reset();
  // Vider le leaderboard du DOM si présent
  const leaderboardDiv = document.getElementById("blindtest-leaderboard");
  if (leaderboardDiv) leaderboardDiv.innerHTML = "";
  // Demande au backend de réinitialiser le leaderboard global
  ws.emit && ws.emit("reset-leaderboard");
  blindtest = new BlindtestCore();
  blindtestRunning = true;
  // Met à jour le bouton pour permettre le retour
  const btnDebuter = document.getElementById(
    "debuter-blindtest-btn"
  ) as HTMLButtonElement | null;
  if (btnDebuter) {
    btnDebuter.textContent = "Retour au blindtest";
    btnDebuter.disabled = false;
  }
  // Suppression de toute désactivation d'animation liée à la grille
  // Afficher la section blindtest, masquer la grille si besoin
  const grille = document.getElementById("grille-section");
  const blindtestSection = document.getElementById("blindtest-section");
  if (grille) grille.style.display = "none";
  if (blindtestSection) blindtestSection.style.display = "block";
  // Adapter les questions au format BlindtestItem
  console.log(preparedQuestions[0]);
  // Log la structure de la première question pour debug
  // Log debug pour vérifier l'appel de la fonction
  console.log("[DEBUG] startPreparedBlindtest appelé", preparedQuestions);
  if (preparedQuestions && preparedQuestions.length > 0) {
    console.log("[DEBUG] Structure question:", preparedQuestions[0]);
  }
  const formattedQuestions = preparedQuestions.map((q) => {
    let answers = q.answers;
    if (typeof answers === "string") {
      try {
        answers = JSON.parse(answers);
      } catch {
        answers = [answers];
      }
    }
    if (!Array.isArray(answers)) answers = [String(answers)];
    return {
      type: q.mediaType,
      src: q.mediaFile,
      answers,
      poster: q.poster,
      category: q.category,
    };
  });
  // Mélange aléatoirement les questions pour éviter les séquences par type
  for (let i = formattedQuestions.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [formattedQuestions[i], formattedQuestions[j]] = [
      formattedQuestions[j],
      formattedQuestions[i],
    ];
  }

  // Compte à rebours stylé Twitch avant le lancement du blindtest
  showBlindtestCountdown(10, () => {
    // Cache le bouton pause dès le lancement
    const pauseBtn = document.getElementById("pause-countdown-btn");
    if (pauseBtn) pauseBtn.style.display = "none";
    if (blindtest) {
      console.log("FORMATTED QUESTION 0", formattedQuestions[0]);
      console.log(
        "[main.ts] Appel de blindtest.startBlindtest avec :",
        formattedQuestions
      );
      blindtest.startBlindtest(formattedQuestions, async () => {
        console.log(
          "[BLINDTEST] Callback de fin de blindtest appelée (après 1 min d'affichage du gagnant)"
        );
        // Prépare un nouveau blindtest avec les mêmes sous-catégories, sans relancer le compte à rebours
        if (selectedCategory && selectedSubcategories.size > 0) {
          try {
            const res = await fetch("/api/blindtest/init-blindtest-multi", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                category: selectedCategory,
                subcategories: Array.from(selectedSubcategories),
              }),
            });
            const data = await res.json();
            if (res.ok && data.success && Array.isArray(data.questions)) {
              preparedQuestions = data.questions;
              startPreparedBlindtest();
            } else {
              alert("Erreur lors de la préparation du nouveau blindtest.");
            }
          } catch (e) {
            alert("Erreur réseau lors de la préparation du nouveau blindtest.");
          }
        } else {
          alert("Impossible de relancer : aucune sous-catégorie sélectionnée.");
        }
      });
    }
  });
}


/**
 * Initialisation automatique de l'application et des animations au chargement du DOM.
 */
// === Préparation dynamique des catégories/sous-catégories/paramètres ===

let selectedCategory: string | null = null;
let selectedSubcategory: string | null = null;

async function selectCategory(cat: string) {
  // Annule toute action de préparation en cours
  if (typeof stopRequested !== "undefined") stopRequested = true;
  if (typeof continuous !== "undefined") continuous = false;
  selectedCategory = cat;
  selectedSubcategory = null;
  // Réinitialise la sélection multi-sous-catégories
  selectedSubcategories.clear();
  // Highlight sélection (corrigé pour ne comparer que le texte du span)
  document
    .querySelectorAll("#categories-list .list-group-item")
    .forEach((el) => {
      const span = el.querySelector("span");
      el.classList.toggle("active", !!(span && span.textContent === cat));
    });
  // Charger les sous-catégories et les counts
  const [subcats, countRows] = await Promise.all([
    fetchSubcategories(cat),
    fetch(
      `/api/blindtest/count-by-category-subcategory?category=${encodeURIComponent(
        cat
      )}`
    ).then((r) => (r.ok ? r.json() : [])),
  ]);
  // Construire un mapping { subcategory: count }
  const counts: Record<string, number> = {};
  for (const row of countRows) {
    counts[row.subcategory] = row.count;
  }
  renderSubcategories(
    subcats,
    selectedSubcategories,
    selectSubcategory,
    onSubcategorySelectionChange,
    counts
  );
  // Après le rendu, coche toutes les checkboxes et sélectionne tout
  subcats.forEach((sub: string) => selectedSubcategories.add(sub));
  // Coche toutes les checkboxes dans le DOM
  setTimeout(() => {
    document
      .querySelectorAll('#subcategories-list input[type="checkbox"]')
      .forEach((cb) => {
        (cb as HTMLInputElement).checked = true;
      });
    onSubcategorySelectionChange();
  }, 0);
  // Effacer les params
  const paramsDiv = document.getElementById("question-params");
  if (paramsDiv) paramsDiv.innerHTML = "";
}

function selectSubcategory(sub: string) {
  // Annule toute action de préparation en cours
  if (typeof stopRequested !== "undefined") stopRequested = true;
  if (typeof continuous !== "undefined") continuous = false;
  selectedSubcategory = sub;
  // Highlight sélection (corrigé pour ne comparer que le texte du span)
  document
    .querySelectorAll("#subcategories-list .list-group-item")
    .forEach((el) => {
      const span = el.querySelector("span");
      el.classList.toggle("active", !!(span && span.textContent === sub));
    });
  if (selectedCategory && selectedSubcategory) {
    renderParams(selectedCategory, selectedSubcategory);
  }
}

// Active/désactive le bouton "Préparer" selon la sélection multi-sélection
function onSubcategorySelectionChange() {
  const btnPrepare = document.getElementById(
    "start-blindtest-btn"
  ) as HTMLButtonElement | null;
  btnPrepare &&
    (btnPrepare.disabled =
      !selectedCategory || selectedSubcategories.size === 0);
}

// Initialisation du panneau de préparation au chargement du DOM
// Au chargement, on récupère les catégories ET les counts
document.addEventListener("DOMContentLoaded", async () => {
  const [categories, countRows] = await Promise.all([
    fetchCategories(),
    fetch("/api/blindtest/count-by-category").then((r) =>
      r.ok ? r.json() : []
    ),
  ]);
  // On construit un objet {cat: count}
  const counts: Record<string, number> = {};
  for (const row of countRows) {
    counts[row.category] = row.count;
  }
  renderCategoriesWithCounts(categories, counts, selectCategory);
  initUI(ws, setupBackToAccueil, setupBlindtest);
});
