// Vue Options et Sections Blindtest
import { ws } from "../modules/ws";
import { initUI } from "../modules/ui";
import {
  fetchCategories,
  fetchSubcategories,
  renderCategoriesWithCounts,
  renderSubcategories,
} from "../modules/category-manager";
import { initThemeMusic } from "../main";
import { setupBackToAccueil, setupBlindtest } from "../main";
import {
  selectedCategory,
  selectedSubcategories,
  selectCategory,
  selectSubcategory,
  onSubcategorySelectionChange,
} from "../main";

// --- Section Blindtest : gestion des sections ---
function renderSections() {
  const container = document.getElementById("sections-panel");
  if (!container) return;
  container.innerHTML = `<div class="text-center mb-2"><strong>Sections Blindtest</strong></div><div id="sections-list"></div>`;
  fetch("/api/blindtest/sections")
    .then((r) => (r.ok ? r.json() : []))
    .then((sections: any[]) => {
      const list = document.getElementById("sections-list");
      if (!list) return;
      if (!sections.length) {
        list.innerHTML = `<div class='text-muted'>Aucune section ouverte</div>`;
        return;
      }
      list.innerHTML = sections
        .map(
          (s: any) => `<div class='section-item mb-2 p-2 glass'>
            <strong>${s.nom}</strong> <span class='badge bg-info'>${
            s.categorie
          } / ${s.sousCategorie}</span>
            <span class='ms-2'>${
              s.participants?.length || 0
            } participant(s)</span>
            <button class='btn btn-sm btn-success ms-2' data-action='join' data-id='${
              s.id
            }'>Rejoindre</button>
            <button class='btn btn-sm btn-danger ms-2' data-action='close' data-id='${
              s.id
            }'>Fermer</button>
            <button class='btn btn-sm btn-cosmique ms-2' data-action='goto' data-id='${
              s.id
            }'>Accéder au blindtest</button>
          </div>`
        )
        .join("");
    });
  // Gestion rejoindre/fermer (listener local sur le container)
  container.onclick = (e) => {
    const target = e.target as HTMLElement;
    if (target && target.dataset.action === "join") {
      const id = target.dataset.id;
      const pseudo = prompt("Votre pseudo ?");
      if (!pseudo) return;
      fetch(`/api/blindtest/section/${id}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pseudo }),
      })
        .then((r) => r.json())
        .then(() => renderSections());
    }
    if (target && target.dataset.action === "close") {
      const id = target.dataset.id;
      fetch(`/api/blindtest/section/${id}/close`, { method: "PATCH" })
        .then((r) => r.json())
        .then(() => renderSections());
    }
    if (target && target.dataset.action === "goto") {
      const id = target.dataset.id;
      window.history.pushState({}, "", `/blindtest/${id}`);
      // Appeler la fonction de rendu SPA pour afficher le blindtest de la section
      if (typeof window.route === "function") window.route();
      else if (typeof window.renderBlindtest === "function")
        window.renderBlindtest();
    }
  };
}

function setupCreateSectionBtn() {
  const btn = document.getElementById("create-section-btn");
  if (!btn) return;
  // Création d'une section (listener unique, anti-double envoi)
  const createSectionBtn = document.getElementById(
    "create-section-btn"
  ) as HTMLButtonElement | null;
  if (createSectionBtn) {
    createSectionBtn.onclick = null;
    let isCreating = false;
    createSectionBtn.onclick = async () => {
      if (isCreating) return;
      isCreating = true;
      createSectionBtn.disabled = true;
      // Nom, catégorie et sous-catégorie automatiques
      const nom = selectedCategory;
      const categorie = selectedCategory;
      const sousCategories = Array.from(selectedSubcategories);
      if (!nom || !categorie || sousCategories.length === 0) {
        alert("Sélectionnez une catégorie et au moins une sous-catégorie.");
        isCreating = false;
        createSectionBtn.disabled = false;
        return;
      }
      try {
        const res = await fetch("/api/blindtest/section", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nom,
            categorie,
            sousCategorie: sousCategories[0],
            sousCategories,
          }),
        });
        if (res.ok) {
          alert("Section créée !");
          renderSections();
        } else {
          const data = await res.json();
          alert(data.error || "Erreur lors de la création");
        }
      } catch (e) {
        alert("Erreur réseau");
      }
      isCreating = false;
      createSectionBtn.disabled = false;
    };
  }
}

export function renderOption() {
  const app = document.getElementById("app");
  if (!app) return;
  app.innerHTML = `
   <!-- Boutons globaux -->
    <button id=\"music-toggle-btn\"></button>

    <!-- Header avec logo et stats -->
    <header class=\"row mb-12\">
      <div class=\"col-lg-12\">
        <div class=\"stats-container header-title\">
          <div class=\"d-flex align-items-center justify-content-center\">
            <div class=\"d-flex align-items-center\">
              <div class=\"text-center\">
                <img id=\"main-title\" src=\"Titre.png\" alt=\"GRILLE TWITCH\" class=\"title-image floating me-3\" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>

    <!-- Section Blindtest (masquée par défaut) -->
    <div id=\"blindtest-section\">
      <div class=\"row content-row-spaced\">
        <div class=\"col-lg-9 d-flex flex-column align-items-center justify-content-center blindtest-main-col\">
          <div id=\"blindtest-player\"></div>
          <div class=\"text-center mt-4\">
            <button id=\"back-to-accueil-btn\"></button>
          </div>
        </div>
        <div class=\"col-lg-3\">
          <div class=\"stats-container revelation-container mb-3\">
            <h5 class=\"text-center mb-2\">Classement Blindtest</h5>
            <div id=\"blindtest-leaderboard\"></div>
          </div>
        </div>
      </div>
    </div>

    <!-- Contenu principal : Grille + Colonnes latérales (tout dans grille-section) -->
    <div id="grille-section"> 
      <div class="row content-row-spaced">
        <div class="col-lg-12">
          <div class="row" id="preparation-panel">
            <div class="col-md-4">
              <div class="panel panel-categories p-3 glass">
                <h5 class="twitch-font mb-3">Catégories</h5>
                <ul id="categories-list" class="list-group"></ul>
              </div>
            </div>
            <div class="col-md-4">
              <div class="panel panel-subcategories p-3 glass">
                <h5 class="twitch-font mb-3">Sous-catégories</h5>
                <ul id="subcategories-list" class="list-group"></ul>
              </div>
            </div>
            <div class="col-md-4">
              <div class="panel panel-params p-3 glass">
                <h5 class="twitch-font mb-3">Paramètres de préparation</h5>
                <div id="question-params"></div>
              </div>
            </div>
          </div>
          <div class="controls-panel mt-3">
            <div class="d-flex justify-content-center gap-4">
              <div class="text-center my-3">
                <button id="create-section-btn" class="btn btn-cosmique">Créer une section Blindtest</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Zone Sections Blindtest -->
    <div id="sections-panel" class="mb-4"></div>

    <!-- Notifications -->
    <div id=\"notifications\" class=\"position-fixed top-0 end-0 p-3 notifications-container\"></div>

    <!-- Main Application -->
    <audio id=\"ambiance-audio\" src=\"Pixel Dreams (Cover).mp3\" loop></audio>
  `;
  // Initialisation de la musique d'ambiance à chaque affichage
  initThemeMusic();
  // Initialisation dynamique des catégories, grille, leaderboard, etc. à chaque affichage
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
    // Initialisation du panneau de sous-catégories et paramètres
    if (selectedCategory) {
      fetchSubcategories(selectedCategory).then((subcats) => {
        renderSubcategories(
          subcats,
          selectedSubcategories,
          selectSubcategory,
          onSubcategorySelectionChange,
          {},
          selectedCategory || undefined
        );
      });
    }
    initUI(ws, setupBackToAccueil, setupBlindtest);
    renderSections();
    setupCreateSectionBtn();
  });
}
