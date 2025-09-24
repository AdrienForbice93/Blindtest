// Copyright (c) 2025 Didead/AdrienForbice. Tous droits réservés.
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
  counts?: Record<string, number>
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

    // Clic sur toute la ligne (hors checkbox) pour la préparation
    li.addEventListener("click", (e) => {
      if ((e.target as HTMLElement).tagName !== "INPUT") {
        selectSubcategory(sub);
      }
    });
    ul.appendChild(li);
  });
}
