// Vue de création de partie privée
import {
  fetchCategories,
  fetchSubcategories,
  renderCategoriesWithCounts,
} from "../modules/category-manager";

export function renderCreatePrivate() {
  const app = document.getElementById("app");
  if (!app) return;

  app.innerHTML = `
    <video id="bg-video" autoplay loop muted playsinline style="position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; object-fit: cover; z-index: -2; pointer-events: none;">
      <source src="public/Cosmique.mp4" type="video/mp4" />
      Votre navigateur ne supporte pas la vidéo de fond.
    </video>
    <div class="decorative-border-left"></div>
    <div class="decorative-border-right"></div>
    <div class="decorative-border-top"></div>
    <div class="decorative-border-bottom"></div>

    <div class="glass create-private-container" style="max-width: 1000px; margin: 2em auto; padding: 2em;">
      <!-- Header avec titre et bouton retour -->
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 2em;">
        <button id="back-to-sections-btn" style="
          padding: 0.5em 1em; 
          background: rgba(101, 253, 254, 0.2); 
          border: 1px solid #65fdfe; 
          border-radius: 5px; 
          color: #65fdfe; 
          cursor: pointer;
          transition: all 0.3s ease;
        ">
          ← Retour aux sections
        </button>
        <h1 style="color: #65fdfe; margin: 0; text-align: center; flex: 1;">✨ Créer une partie privée</h1>
        <div style="width: 120px;"></div> <!-- Spacer pour centrer le titre -->
      </div>
      
      <p style="text-align: center; color: #ccc; margin-bottom: 3em; font-size: 1.1em;">
        Choisissez vos catégories et sous-catégories pour créer votre propre section de blindtest
      </p>

      <!-- Sélection des catégories et sous-catégories -->
      <div class="row" style="display: grid; grid-template-columns: 1fr 1fr; gap: 2em; margin-bottom: 2em;">
        <div class="panel panel-categories p-3 glass">
          <h5 style="color: #65fdfe; margin-bottom: 1em; text-align: center;">📁 Catégories</h5>
          <ul id="categories-list" class="list-group" style="list-style: none; padding: 0;"></ul>
        </div>
        <div class="panel panel-subcategories p-3 glass">
          <h5 style="color: #65fdfe; margin-bottom: 1em; text-align: center;">📂 Sous-catégories</h5>
          <ul id="subcategories-list" class="list-group" style="list-style: none; padding: 0;"></ul>
        </div>
      </div>

      <!-- Configuration de la partie -->
      <div class="glass" style="padding: 1.5em; margin-bottom: 2em;">
        <h5 style="color: #65fdfe; margin-bottom: 1em; text-align: center;">⚙️ Configuration</h5>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 2em;">
          <div>
            <label for="section-name" style="color: #65fdfe; display: block; margin-bottom: 0.5em;">Nom de la section</label>
            <input type="text" id="section-name" maxlength="30" placeholder="Ma partie privée" style="
              width: 100%; 
              padding: 0.8em; 
              border: 1px solid #65fdfe; 
              border-radius: 5px; 
              background: rgba(0,0,0,0.3); 
              color: white;
            " />
          </div>
          <div>
            <label for="section-access" style="color: #65fdfe; display: block; margin-bottom: 0.5em;">Type d'accès</label>
            <select id="section-access" style="
              width: 100%; 
              padding: 0.8em; 
              border: 1px solid #65fdfe; 
              border-radius: 5px; 
              background: rgba(0,0,0,0.3); 
              color: white;
            ">
              <option value="public">🌐 Public</option>
              <option value="private" selected>🔒 Privé</option>
            </select>
          </div>
        </div>
      </div>

      <!-- Boutons d'action -->
      <div style="text-align: center;">
        <button id="create-section-btn" disabled style="
          padding: 1em 3em; 
          font-size: 1.2em; 
          background: linear-gradient(45deg, #65fdfe, #9147ff); 
          border: none; 
          border-radius: 8px; 
          color: white; 
          cursor: pointer; 
          transition: all 0.3s ease;
          box-shadow: 0 4px 15px rgba(101, 253, 254, 0.3);
        ">
          🚀 Créer la section et rejoindre
        </button>
      </div>
    </div>
  `;

  initCreatePrivate();
}

// Fonction spéciale pour afficher les sous-catégories sans le bouton "Gérer questions"
function renderSubcategoriesForPrivate(
  subcategories: string[],
  selectedSubcategories: Set<string>,
  onSubcategorySelectionChange: () => void
) {
  const ul = document.getElementById("subcategories-list");
  if (!ul) return;
  ul.innerHTML = "";

  subcategories.forEach((sub) => {
    const li = document.createElement("li");
    li.className =
      "list-group-item list-group-item-action d-flex justify-content-between align-items-center";
    li.style.cursor = "pointer";
    li.style.background = "rgba(0,0,0,0.3)";
    li.style.border = "1px solid rgba(101, 253, 254, 0.3)";
    li.style.color = "#ccc";
    li.style.marginBottom = "0.5em";
    li.style.borderRadius = "5px";

    // Checkbox multi-sélection
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "form-check-input me-2";
    checkbox.checked = selectedSubcategories.has(sub);
    checkbox.addEventListener("change", (e) => {
      e.stopPropagation();
      if (checkbox.checked) {
        selectedSubcategories.add(sub);
      } else {
        selectedSubcategories.delete(sub);
      }
      if (typeof onSubcategorySelectionChange === "function") {
        onSubcategorySelectionChange();
      }
    });
    li.appendChild(checkbox);

    // Nom de la sous-catégorie
    const spanSub = document.createElement("span");
    spanSub.textContent = sub;
    spanSub.style.flex = "1";
    li.appendChild(spanSub);

    // Clic sur la ligne pour toggle la checkbox
    li.addEventListener("click", (e) => {
      if ((e.target as HTMLElement).tagName !== "INPUT") {
        checkbox.checked = !checkbox.checked;
        checkbox.dispatchEvent(new Event("change"));
      }
    });

    ul.appendChild(li);
  });
}

function initCreatePrivate() {
  // Variables pour la sélection
  let selectedCategory: string | null = null;
  const selectedSubcategories: Set<string> = new Set();

  // Éléments DOM
  const backBtn = document.getElementById(
    "back-to-sections-btn"
  ) as HTMLButtonElement;
  const sectionNameInput = document.getElementById(
    "section-name"
  ) as HTMLInputElement;
  const createBtn = document.getElementById(
    "create-section-btn"
  ) as HTMLButtonElement;

  // Retour aux sections
  backBtn.addEventListener("click", () => {
    window.history.pushState({}, "", "/sections");
    (window as any).route();
  });

  // Fonction de sélection de catégorie
  function selectCategory(cat: string) {
    selectedCategory = cat;
    selectedSubcategories.clear();

    // Highlight sélection
    document
      .querySelectorAll("#categories-list .list-group-item")
      .forEach((el) => {
        const span = el.querySelector("span");
        el.classList.toggle("active", !!(span && span.textContent === cat));
      });

    // Charger les sous-catégories
    fetchSubcategories(cat).then((subcats) => {
      renderSubcategoriesForPrivate(
        subcats,
        selectedSubcategories,
        updateCreateButton
      );

      // Auto-sélectionner toutes les sous-catégories
      subcats.forEach((sub: string) => selectedSubcategories.add(sub));
      setTimeout(() => {
        document
          .querySelectorAll('#subcategories-list input[type="checkbox"]')
          .forEach((cb) => {
            (cb as HTMLInputElement).checked = true;
          });
        updateCreateButton();
      }, 100);
    });

    updateCreateButton();
  }

  // Mettre à jour l'état du bouton créer
  function updateCreateButton() {
    const hasCategory = !!selectedCategory;
    const hasSubcategories = selectedSubcategories.size > 0;
    const hasName = sectionNameInput.value.trim().length > 0;

    createBtn.disabled = !(hasCategory && hasSubcategories && hasName);

    if (createBtn.disabled) {
      createBtn.style.opacity = "0.5";
      createBtn.style.cursor = "not-allowed";
    } else {
      createBtn.style.opacity = "1";
      createBtn.style.cursor = "pointer";
    }
  }

  // Écouteurs d'événements
  sectionNameInput.addEventListener("input", updateCreateButton);

  // Créer la section
  createBtn.addEventListener("click", async () => {
    if (!selectedCategory || selectedSubcategories.size === 0) {
      alert(
        "Veuillez sélectionner une catégorie et au moins une sous-catégorie."
      );
      return;
    }

    const sectionName = sectionNameInput.value.trim();
    if (!sectionName) {
      alert("Veuillez entrer un nom pour votre section.");
      return;
    }

    createBtn.disabled = true;
    createBtn.textContent = "🔄 Création en cours...";

    try {
      const pseudo = localStorage.getItem("pseudo");
      const response = await fetch("/api/blindtest/section", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nom: sectionName,
          categorie: selectedCategory,
          sousCategorie: Array.from(selectedSubcategories)[0],
          sousCategories: Array.from(selectedSubcategories),
          creator: pseudo,
          isPrivate: true,
        }),
      });

      if (response.ok) {
        const section = await response.json();

        // Rejoindre automatiquement la section créée
        if (pseudo) {
          await fetch(`/api/blindtest/section/${section.id}/join`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ pseudo }),
          });
        }

        // Rediriger vers la section de blindtest
        window.history.pushState({}, "", `/participant/${section.id}`);
        (window as any).route();
      } else {
        const data = await response.json();
        alert(data.error || "Erreur lors de la création de la section");
        createBtn.disabled = false;
        createBtn.textContent = "🚀 Créer la section et rejoindre";
      }
    } catch (error) {
      alert("Erreur réseau lors de la création");
      createBtn.disabled = false;
      createBtn.textContent = "🚀 Créer la section et rejoindre";
    }
  });

  // Charger les catégories
  Promise.all([
    fetchCategories(),
    fetch("/api/blindtest/count-by-category-subcategory").then((r) =>
      r.ok ? r.json() : []
    ),
  ]).then(([categories, countRows]) => {
    const counts: Record<string, number> = {};
    // Calculer le total par catégorie en additionnant les sous-catégories
    for (const row of countRows) {
      if (!counts[row.category]) {
        counts[row.category] = 0;
      }
      counts[row.category] += row.count;
    }
    renderCategoriesWithCounts(categories, counts, selectCategory);
  });
}
