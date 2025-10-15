// Copyright (c) 2025 Didead/AdrienForbice. Tous droits réservés.
// Gestionnaire des catégories et sous-catégories

// Module de gestion des catégories et sous-catégories pour le blindtest

/**
 * Récupère la liste des catégories depuis l'API
 */
export async function fetchCategories(): Promise<string[]> {
  const res = await fetch("/api/blindtest/categories");
  if (!res.ok) return [];
  return await res.json();
}

/**
 * Récupère la liste des sous-catégories pour une catégorie donnée
 */
export async function fetchSubcategories(category: string): Promise<string[]> {
  const res = await fetch(
    `/api/blindtest/subcategories?category=${encodeURIComponent(category)}`
  );
  if (!res.ok) return [];
  return await res.json();
}

/**
 * Affiche les catégories avec le nombre total de réponses à côté
 */
export function renderCategoriesWithCounts(
  categories: string[],
  counts: Record<string, number>,
  selectCategory: (cat: string) => void
) {
  const ul = document.getElementById("categories-list");
  if (!ul) return;
  ul.innerHTML = "";
  categories.forEach((cat) => {
    const li = document.createElement("li");
    li.className =
      "list-group-item list-group-item-action d-flex justify-content-between align-items-center";
    li.style.cursor = "pointer";
    li.onclick = () => selectCategory(cat);
    // Nom de la catégorie
    const spanCat = document.createElement("span");
    spanCat.textContent = cat;
    li.appendChild(spanCat);
    // Badge du nombre
    const badge = document.createElement("span");
    badge.className = "badge bg-primary rounded-pill";
    badge.textContent = (counts[cat] || 0).toString();
    li.appendChild(badge);
    ul.appendChild(li);
  });
}

/**
 * Affiche les sous-catégories avec le nombre de questions à côté (si counts fourni)
 */
export function renderSubcategories(
  subcategories: string[],
  selectedSubcategories: Set<string>,
  selectSubcategory: (sub: string) => void,
  onSubcategorySelectionChange: () => void,
  counts?: Record<string, number>,
  category?: string
) {
  const ul = document.getElementById("subcategories-list");
  if (!ul) return;
  ul.innerHTML = "";
  subcategories.forEach((sub) => {
    const li = document.createElement("li");
    li.className =
      "list-group-item list-group-item-action d-flex justify-content-between align-items-center";
    li.style.cursor = "pointer";

    // Checkbox multi-sélection (pour CRUD)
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
    li.appendChild(spanSub);

    // Badge du nombre si counts fourni
    if (counts) {
      const badge = document.createElement("span");
      badge.className = "badge bg-secondary rounded-pill";
      badge.textContent = (counts[sub] || 0).toString();
      li.appendChild(badge);
    }

    // Clic sur la ligne (hors checkbox/bouton) pour la sélection
    li.addEventListener("click", (e) => {
      if (
        (e.target as HTMLElement).tagName !== "INPUT" &&
        (e.target as HTMLElement).tagName !== "BUTTON"
      ) {
        selectSubcategory(sub);
      }
    });
    ul.appendChild(li);
  });

  // Bouton unique "Gérer questions" en bas de la liste
  const crudBtn = document.createElement("button");
  crudBtn.className = "btn btn-outline-secondary mt-3 w-100";
  crudBtn.textContent = "Gérer questions";
  crudBtn.style.fontSize = "1em";
  crudBtn.onclick = async (e) => {
    e.stopPropagation();
    // Ouvre la modal et le CRUD blindtest pour la catégorie et la sous-catégorie active (en violet)
    const { renderBlindtestCrudList } = await import(
      "./blindtest-questions-crud.js"
    );
    const modal = document.getElementById("blindtest-crud-modal");
    if (modal) {
      modal.style.display = "block";
      // Attacher les événements de fermeture à chaque ouverture
      const closeModalBtn = document.getElementById(
        "close-blindtest-crud-modal"
      );
      const closeModalBtnFooter = document.getElementById(
        "close-blindtest-crud-modal-footer"
      );
      if (closeModalBtn) {
        closeModalBtn.onclick = () => {
          modal.style.display = "none";
        };
      }
      if (closeModalBtnFooter) {
        closeModalBtnFooter.onclick = () => {
          modal.style.display = "none";
        };
      }
      modal.onclick = (evt) => {
        if (evt.target === modal) modal.style.display = "none";
      };
      // Trouver la sous-catégorie active (celle dont le <li> a la classe 'active')
      let activeSub = null;
      ul.querySelectorAll(".list-group-item").forEach((li) => {
        if (li.classList.contains("active")) {
          const span = li.querySelector("span");
          if (span) activeSub = span.textContent;
        }
      });
      await renderBlindtestCrudList(category || "", activeSub || "");
    }
  };
  ul.parentElement?.appendChild(crudBtn);
}
