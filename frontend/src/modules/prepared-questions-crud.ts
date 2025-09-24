// Copyright (c) 2025 Didead/AdrienForbice. Tous droits réservés.
// Module de gestion CRUD des questions préparées pour le blindtest

/**
 * Initialise la gestion CRUD des questions préparées (modale, édition, suppression)
 * @param category Catégorie sélectionnée
 * @param subcategory Sous-catégorie sélectionnée
 */
export function setupPreparedQuestionsCrud(
  category: string,
  subcategory: string
) {
  const btnManage = document.getElementById(
    "manage-prepared-btn"
  ) as HTMLButtonElement | null;
  const modal = document.getElementById("prepared-crud-modal");
  const closeModalBtn = document.getElementById("close-prepared-crud-modal");
  const closeModalBtnFooter = document.getElementById(
    "close-prepared-crud-modal-footer"
  );
  // Déplacer la modale dans #preparation-panel si possible
  if (modal) {
    const prepPanel = document.getElementById("preparation-panel");
    if (prepPanel && modal.parentElement !== prepPanel) {
      prepPanel.appendChild(modal);
    }
  }
  if (btnManage && modal && closeModalBtn && closeModalBtnFooter) {
    btnManage.addEventListener("click", async () => {
      modal.style.display = "block";
      await renderPreparedCrudList(category, subcategory);
    });
    closeModalBtn.addEventListener("click", () => {
      modal.style.display = "none";
    });
    closeModalBtnFooter.addEventListener("click", () => {
      modal.style.display = "none";
    });
    // Fermer la modale si clic en dehors du contenu
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.style.display = "none";
    });
  }
}

/**
 * Affiche la liste CRUD filtrée des questions préparées
 */
export async function renderPreparedCrudList(
  category: string,
  subcategory: string
) {
  const listDiv = document.getElementById("prepared-crud-list");
  if (!listDiv) return;
  listDiv.innerHTML = "Chargement...";
  try {
    // Ajout d'un paramètre anti-cache pour forcer le rafraîchissement
    const antiCache = `&_t=${Date.now()}`;
    const res = await fetch(
      `/api/blindtest/prepared-questions?category=${encodeURIComponent(
        category
      )}&subcategory=${encodeURIComponent(subcategory)}${antiCache}`
    );
    const data = await res.json();
    if (!Array.isArray(data) || !data.length) {
      listDiv.innerHTML = `<div class='text-muted'>Aucune question préparée pour cette catégorie/sous-catégorie.</div>`;
      return;
    }
    listDiv.innerHTML = `<div style="overflow-x:auto;"><table class="table table-sm table-bordered align-middle" style="background:#23284a;color:#fff;min-width:700px;">
      <thead style='background:#181c2b;'><tr><th>ID</th><th>Média</th><th>Réponse principale</th><th>Type</th><th>Actions</th></tr></thead><tbody>
      ${data
        .map(
          (q: any) => `
        <tr>
          <td>${q.id}</td>
          <td style='max-width:260px;word-break:break-all;'><span style="font-size:0.9em;">${
            q.mediaFile ? q.mediaFile.split("/").pop() : ""
          }</span></td>
          <td style='max-width:180px;word-break:break-all;'>${
            Array.isArray(q.answers) ? q.answers[0] : ""
          }</td>
          <td>${q.mediaType}</td>
          <td>
            <button class="btn btn-sm btn-outline-primary" data-edit-id="${
              q.id
            }">✏️</button>
            <button class="btn btn-sm btn-outline-danger" data-del-id="${
              q.id
            }">🗑️</button>
          </td>
        </tr>
      `
        )
        .join("")}
    </tbody></table></div>`;
    // Actions édition/suppression
    listDiv.querySelectorAll("[data-edit-id]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        const id = (e.currentTarget as HTMLElement).getAttribute(
          "data-edit-id"
        );
        if (!id) return;
        await editPreparedQuestion(id);
      });
    });
    listDiv.querySelectorAll("[data-del-id]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        const id = (e.currentTarget as HTMLElement).getAttribute("data-del-id");
        if (!id) return;
        if (!confirm("Supprimer cette question préparée ?")) return;
        await fetch(`/api/blindtest/prepared-questions/${id}`, {
          method: "DELETE",
        });
        await renderPreparedCrudList(category, subcategory);
      });
    });
  } catch (e) {
    listDiv.innerHTML = `<span class='text-danger'>Erreur lors du chargement.</span>`;
  }
}

/**
 * Affiche le formulaire d'édition d'une question préparée
 */
export async function editPreparedQuestion(id: string) {
  const listDiv = document.getElementById("prepared-crud-list");
  if (!listDiv) return;
  listDiv.innerHTML = "Chargement...";
  try {
    const res = await fetch(`/api/blindtest/prepared-questions/${id}`);
    const q = await res.json();
    if (!q || !q.id) {
      listDiv.innerHTML = `<span class='text-danger'>Question introuvable.</span>`;
      return;
    }
    // Formulaire d'édition minimal (réponse principale et mediaFile)
    listDiv.innerHTML = `
      <form id="edit-prepared-form">
        <div class="mb-2"><b>ID :</b> ${q.id}</div>
        <div class="mb-2">
          <label>Média :</label>
          <input type="text" class="form-control" name="mediaFile" value="${
            q.mediaFile || ""
          }" />
        </div>
        <div class="mb-2">
          <label>Réponse principale :</label>
          <input type="text" class="form-control" name="mainAnswer" value="${
            Array.isArray(q.answers) ? q.answers[0] : ""
          }" />
        </div>
        <div class="mb-2">
          <label>Type :</label>
          <input type="text" class="form-control" name="mediaType" value="${
            q.mediaType || ""
          }" />
        </div>
        <button type="submit" class="btn btn-primary">Enregistrer</button>
        <button type="button" class="btn btn-secondary ms-2" id="cancel-edit-btn">Annuler</button>
      </form>
    `;
    document
      .getElementById("cancel-edit-btn")
      ?.addEventListener("click", () =>
        renderPreparedCrudList(q.category, q.subcategory)
      );
    document
      .getElementById("edit-prepared-form")
      ?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const form = e.target as HTMLFormElement;
        const mediaFile = (
          form.elements.namedItem("mediaFile") as HTMLInputElement
        ).value;
        const mainAnswer = (
          form.elements.namedItem("mainAnswer") as HTMLInputElement
        ).value;
        const mediaType = (
          form.elements.namedItem("mediaType") as HTMLInputElement
        ).value;
        // On ne modifie que la réponse principale (answers[0]) et mediaFile/type
        const answers = Array.isArray(q.answers)
          ? [mainAnswer, ...q.answers.slice(1)]
          : [mainAnswer];
        await fetch(`/api/blindtest/prepared-questions/${q.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mediaFile, answers, mediaType }),
        });
        await renderPreparedCrudList(q.category, q.subcategory);
      });
  } catch (e) {
    listDiv.innerHTML = `<span class='text-danger'>Erreur lors de l'édition.</span>`;
  }
}
