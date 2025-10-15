import { initUI } from "./modules/ui";
import { ThemeMusic } from "./modules/theme";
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
import { renderOption } from "./views/OptionView";
import { renderParticipant } from "./views/ParticipantView";
import { renderSectionSelection } from "./views/SectionSelectionView";
import { renderMesekoi } from "./views/MesekoiView";
import { renderError404 } from "./views/Error404View";
import { renderBlindtest } from "./views/BlindtestView";
import { renderCreatePrivate } from "./views/CreatePrivateView";

// --- BLINDTEST PRÉPARÉ ---
let blindtest: BlindtestCore | null = null;
let blindtestRunning = false;

// Variables globales pour la gestion de la préparation (pour annulation)
let continuous: boolean = false;
let stopRequested: boolean = false;

// Initialisation de la musique d'ambiance via le module ThemeMusic
export function initThemeMusic() {
  new ThemeMusic("ambiance-audio", "music-toggle-btn");
}

// Affiche une notification quand un participant se connecte (événement envoyé par le backend)
ws.on("participant-connected", ({ pseudo }) => {
  notifications.info(`👤 ${pseudo} vient de se connecter !`, 4000);
});

// --- Routage basique entre /, /participant et /sections ---
function route() {
  let app = document.getElementById("app");
  if (!app) {
    app = document.createElement("div");
    app.id = "app";
    document.body.appendChild(app);
  }
  const path = window.location.pathname;
  console.log(`[ROUTING] Navigating to: ${path}`); // Debug log

  if (path === "/" || path === "") {
    // Rediriger automatiquement vers la  page principale
    window.history.replaceState({}, "", "/");
    renderMesekoi();
  } else if (path === "/") {
    // Page principale
    renderMesekoi();
  } else if (path === "/mesekoi/option" || path === "/mésékoi/option") {
    // Interface d'administration (gestion des questions/catégories)
    renderOption();
  } else if (path === "/sections") {
    renderSectionSelection();
  } else if (path === "/create-private") {
    renderCreatePrivate();
  } else if (path === "/participant") {
    // Rediriger vers la sélection des sections
    window.location.href = "/sections";
  } else if (/^\/participant\/(\w+)/.test(path)) {
    renderParticipant();
  } else if (path === "/blindtest" || /^\/blindtest\/(\w+)/.test(path)) {
    renderBlindtest();
  } else {
    renderError404();
  }
}

// Expose les fonctions globales pour la navigation SPA
(window as any).route = route;
(window as any).renderBlindtest = renderBlindtest;

window.addEventListener("popstate", route);
// ...existing code...
// --- Fonctions de rendu de vues dynamiques ---

// --- Initialisation : affichage de la vue Accueil au démarrage ---
// (Listener DOMContentLoaded supprimé, la logique SPA est gérée plus bas)

// La logique de gestion de la musique est maintenant dans le module ThemeMusic

// Gestion du bouton retour à l'accueil (retour à l'interface de lancement du blindtest)
export function setupBackToAccueil() {
  const btn = document.getElementById("back-to-accueil-btn");
  if (!btn) return;
  btn.addEventListener("click", () => {
    // Affiche la section de lancement (grille-section), masque la section blindtest
    const grilleSection = document.getElementById("grille-section");
    const blindtestSection = document.getElementById("blindtest-section");
    const header = document.querySelector("header");
    if (grilleSection) grilleSection.style.display = "block";
    if (blindtestSection) blindtestSection.classList.remove("active");
    if (header) header.style.display = "block"; // Réaffiche le titre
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
export const selectedSubcategories: Set<string> = new Set();
// ...

export function setupBlindtest() {
  const btnPrepare = document.getElementById(
    "start-blindtest-btn"
  ) as HTMLButtonElement | null;
  if (!btnPrepare) return;

  // Met à jour l'intitulé du bouton selon l'état du blindtest
  function updateBlindtestButtonLabel() {
    if (!btnPrepare) return;
    btnPrepare.textContent = blindtestRunning
      ? "Redémarrer les Blindtests"
      : "Initialiser les Blindtests";
  }
  updateBlindtestButtonLabel();

  // Met à jour le label à chaque navigation ou démarrage/fin de blindtest
  window.addEventListener("popstate", updateBlindtestButtonLabel);
  ws.on("blindtest-end", () => {
    blindtestRunning = false;
    updateBlindtestButtonLabel();
  });

  btnPrepare.addEventListener("click", async () => {
    // Nouvelle logique : initialisation équilibrée multi-sous-catégories
    if (!selectedCategory || selectedSubcategories.size === 0) {
      alert(
        "Veuillez sélectionner une catégorie et au moins une sous-catégorie."
      );
      return;
    }
    btnPrepare.disabled = true;
    updateBlindtestButtonLabel();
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
        // Navigation SPA vers /blindtest, annule l'ancien blindtest
        blindtestRunning = true;
        updateBlindtestButtonLabel();
        window.history.pushState({}, "", "/blindtest");
        route();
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
  function onBlindtestAnswer({
    user,
    answer,
  }: {
    user: string;
    answer: string;
  }) {
    if (blindtest && blindtestRunning) {
      blindtest.handleAnswer(user, answer);
    }
  }
  ws.off && ws.off("blindtest-answer", onBlindtestAnswer);
  ws.on("blindtest-answer", onBlindtestAnswer);

  // Synchronisation du leaderboard depuis le backend Twitch
  function onBlindtestLeaderboard({ leaderboard }: { leaderboard: any }) {
    console.log("[WS] Leaderboard reçu:", leaderboard);
    if (blindtest && blindtestRunning && leaderboard) {
      blindtest.leaderboard = leaderboard;
      blindtest.updateLeaderboard();
    }
  }
  ws.off && ws.off("blindtest-leaderboard", onBlindtestLeaderboard);
  ws.on("blindtest-leaderboard", onBlindtestLeaderboard);
}

/**
 * Initialisation automatique de l'application et des animations au chargement du DOM.
 */
// === Préparation dynamique des catégories/sous-catégories/paramètres ===

export let selectedCategory: string | null = null;
export let selectedSubcategory: string | null = null;

export async function selectCategory(cat: string) {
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
    counts,
    selectedCategory || undefined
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

export function selectSubcategory(sub: string) {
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
export function onSubcategorySelectionChange() {
  const btnPrepare = document.getElementById(
    "start-blindtest-btn"
  ) as HTMLButtonElement | null;
  btnPrepare &&
    (btnPrepare.disabled =
      !selectedCategory || selectedSubcategories.size === 0);
}

// Initialisation du panneau de préparation et de la musique au chargement SPA
window.addEventListener("DOMContentLoaded", () => {
  route();
  initThemeMusic();
  // Initialisation du panneau de préparation uniquement sur la page d'accueil
  if (window.location.pathname === "/") {
    Promise.all([
      fetchCategories(),
      fetch("/api/blindtest/count-by-category").then((r) =>
        r.ok ? r.json() : []
      ),
    ]).then(([categories, countRows]) => {
      const counts: Record<string, number> = {};
      for (const row of countRows) {
        counts[row.category] = row.count;
      }
      renderCategoriesWithCounts(categories, counts, selectCategory);
      initUI(ws, setupBackToAccueil, setupBlindtest);
    });
  }
});

window.addEventListener("DOMContentLoaded", route);
