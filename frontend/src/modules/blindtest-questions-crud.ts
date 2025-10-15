// Copyright (c) 2025 Didead/AdrienForbice. Tous droits réservés.
// Module de gestion CRUD des questions blindtest (table blindtest_questions)

/**
 * Configuration du gestionnaire de questions blindtest pour une catégorie/sous-catégorie
 */
export function setupBlindtestQuestionsCrud(
  category: string,
  subcategory: string
) {
  const btnManage = document.querySelector(
    `[data-blindtest-manage="${category}-${subcategory}"]`
  ) as HTMLButtonElement;

  const modal = document.getElementById("blindtest-crud-modal");
  const closeModalBtn = document.getElementById("close-blindtest-crud-modal");
  const closeModalBtnFooter = document.getElementById(
    "close-blindtest-crud-modal-footer"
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
      await renderBlindtestCrudList(category, subcategory);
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
 * Affiche la liste CRUD des questions blindtest
 */
export async function renderBlindtestCrudList(
  category: string,
  subcategory: string
) {
  const listDiv = document.getElementById("blindtest-crud-list");
  if (!listDiv) return;

  listDiv.innerHTML = "Chargement...";

  try {
    const antiCache = `&_t=${Date.now()}`;
    const res = await fetch(
      `/api/blindtest/questions?category=${encodeURIComponent(
        category
      )}&subcategory=${encodeURIComponent(subcategory)}${antiCache}`
    );
    const data = await res.json();

    if (!Array.isArray(data) || !data.length) {
      listDiv.innerHTML = `
        <div class='text-muted mb-3'>Aucune question pour cette catégorie/sous-catégorie.</div>
        <button class="btn btn-primary" id="add-new-question-btn">
          ➕ Ajouter une question
        </button>
      `;
      setupAddQuestionButton(category, subcategory);
      return;
    }

    // Stocker les données pour le filtrage
    (window as any).blindtestQuestionsData = data;
    (window as any).currentBlindtestCategory = category;
    (window as any).currentBlindtestSubcategory = subcategory;

    listDiv.innerHTML = `
      <!-- Barre de recherche -->
      <div class="mb-3 d-flex gap-2">
        <input 
          type="text" 
          id="search-blindtest-questions" 
          class="form-control form-control-custom" 
          placeholder="🔍 Rechercher par réponse principale..."
          style="background: rgba(101, 253, 254, 0.1); border: 2px solid var(--accent-cyan); color: white; flex: 1;"
        >
        <button class="btn btn-primary" id="add-new-question-btn">
          ➕ Ajouter
        </button>
      </div>
      <!-- Tableau des questions -->
      <div id="blindtest-questions-table-container" style="overflow-x:auto;">
        ${generateBlindtestQuestionsTable(data)}
      </div>
    `;

    // Ajouter l'événement de recherche
    const searchInput = document.getElementById(
      "search-blindtest-questions"
    ) as HTMLInputElement;
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        const searchTerm = (e.target as HTMLInputElement).value.toLowerCase();
        const filteredData = (window as any).blindtestQuestionsData.filter(
          (q: any) => {
            const mainAnswer = Array.isArray(q.answers)
              ? q.answers[0]?.toLowerCase() || ""
              : "";
            return mainAnswer.includes(searchTerm);
          }
        );

        const tableContainer = document.getElementById(
          "blindtest-questions-table-container"
        );
        if (tableContainer) {
          tableContainer.innerHTML =
            generateBlindtestQuestionsTable(filteredData);
          setupBlindtestTableActions();
        }
      });
    }

    setupAddQuestionButton(category, subcategory);
    setupBlindtestTableActions();
  } catch (e) {
    listDiv.innerHTML = `<span class='text-danger'>Erreur lors du chargement.</span>`;
  }
}

/**
 * Génère le HTML du tableau des questions blindtest
 */
function generateBlindtestQuestionsTable(data: any[]): string {
  if (!data.length) {
    return `<div class='text-muted'>Aucune question trouvée.</div>`;
  }

  return `<table class="table table-sm table-bordered align-middle" style="background:#23284a;color:#fff;min-width:700px;">
    <thead style='background:#181c2b;'>
      <tr>
        <th>ID</th>
        <th>Réponse principale</th>
        <th>Images</th>
        <th>YouTube Links</th>
        <th>Actions</th>
      </tr>
    </thead>
    <tbody>
      ${data
        .map(
          (q: any) => `
        <tr>
          <td>${q.id}</td>
          <td style='max-width:200px;word-break:break-all;'>
            <strong>${Array.isArray(q.answers) ? q.answers[0] : ""}</strong>
            ${
              Array.isArray(q.answers) && q.answers.length > 1
                ? `<br><small class="text-muted">(+${
                    q.answers.length - 1
                  } autres)</small>`
                : ""
            }
          </td>
          <td style='max-width:150px;'>
            <small>${
              Array.isArray(q.images) ? q.images.length : 0
            } images</small>
          </td>
          <td style='max-width:150px;'>
            <small>${
              Array.isArray(q.youtubeLinks) ? q.youtubeLinks.length : 0
            } liens</small>
          </td>
          <td>
            <button class="btn btn-sm btn-outline-primary" data-blindtest-edit-id="${
              q.id
            }" title="Éditer la question">✏️</button>
            <button class="btn btn-sm btn-outline-danger" data-blindtest-del-id="${
              q.id
            }" title="Supprimer la question">🗑️</button>
          </td>
        </tr>
      `
        )
        .join("")}
    </tbody>
  </table>`;
}

/**
 * Configure les événements des boutons d'action du tableau
 */
function setupBlindtestTableActions(): void {
  const listDiv = document.getElementById("blindtest-crud-list");
  if (!listDiv) return;

  // Actions édition/suppression
  listDiv.querySelectorAll("[data-blindtest-edit-id]").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const id = (e.currentTarget as HTMLElement).getAttribute(
        "data-blindtest-edit-id"
      );
      if (id) {
        await editBlindtestQuestion(id);
      }
    });
  });

  listDiv.querySelectorAll("[data-blindtest-del-id]").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const id = (e.currentTarget as HTMLElement).getAttribute(
        "data-blindtest-del-id"
      );
      if (id && confirm("Supprimer cette question ?")) {
        try {
          await fetch(`/api/blindtest/questions/${id}`, {
            method: "DELETE",
          });
          // Recharger la liste après suppression
          const savedCategory = (window as any).currentBlindtestCategory || "";
          const savedSubcategory =
            (window as any).currentBlindtestSubcategory || "";
          if (savedCategory && savedSubcategory) {
            await renderBlindtestCrudList(savedCategory, savedSubcategory);
          }
        } catch (error) {
          console.error("Erreur lors de la suppression:", error);
        }
      }
    });
  });
}

/**
 * Configure le bouton d'ajout de question
 */
function setupAddQuestionButton(category: string, subcategory: string): void {
  const addBtn = document.getElementById("add-new-question-btn");
  if (addBtn) {
    addBtn.addEventListener("click", () => {
      showBlindtestQuestionForm(null, category, subcategory);
    });
  }
}

/**
 * Affiche le formulaire d'édition d'une question blindtest
 */
async function editBlindtestQuestion(id: string) {
  try {
    const res = await fetch(`/api/blindtest/questions/${id}`);
    const question = await res.json();

    if (!question || !question.id) {
      alert("Question introuvable.");
      return;
    }

    showBlindtestQuestionForm(
      question,
      question.category,
      question.subcategory
    );
  } catch (e) {
    alert("Erreur lors du chargement de la question.");
  }
}

/**
 * Affiche le formulaire de création/édition d'une question
 */
function showBlindtestQuestionForm(
  question: any = null,
  category: string,
  subcategory: string
) {
  const listDiv = document.getElementById("blindtest-crud-list");
  if (!listDiv) return;

  const isEdit = question !== null;
  const answers = isEdit ? question.answers : [""];
  const images = isEdit ? question.images : [""];
  const youtubeLinks = isEdit ? question.youtubeLinks : [""];

  listDiv.innerHTML = `
    <form id="blindtest-question-form">
      <h5>${isEdit ? "Éditer" : "Ajouter"} une question</h5>
      
      <div class="mb-3">
        <label class="form-label">Catégorie:</label>
        <input type="text" class="form-control" name="category" value="${category}" readonly />
      </div>
      
      <div class="mb-3">
        <label class="form-label">Sous-catégorie:</label>
        <input type="text" class="form-control" name="subcategory" value="${subcategory}" readonly />
      </div>
      
      <div class="mb-3">
        <label class="form-label">Réponses acceptées:</label>
        <div id="answers-container">
          ${answers
            .map(
              (answer: string, index: number) => `
            <div class="input-group mb-2">
              <input type="text" class="form-control" name="answers[]" value="${answer}" placeholder="Réponse ${
                index + 1
              }" />
              ${
                index > 0
                  ? '<button type="button" class="btn btn-outline-danger remove-answer">❌</button>'
                  : ""
              }
            </div>
          `
            )
            .join("")}
        </div>
        <button type="button" class="btn btn-sm btn-outline-primary" id="add-answer-btn">➕ Ajouter une réponse</button>
      </div>
      
      <div class="mb-3">
        <label class="form-label">Images (URLs):</label>
        <div id="images-container">
          ${images
            .map(
              (image: string, index: number) => `
            <div class="input-group mb-2">
              <input type="text" class="form-control" name="images[]" value="${image}" placeholder="URL de l'image ${
                index + 1
              }" />
              ${
                index > 0
                  ? '<button type="button" class="btn btn-outline-danger remove-image">❌</button>'
                  : ""
              }
            </div>
          `
            )
            .join("")}
        </div>
        <button type="button" class="btn btn-sm btn-outline-primary" id="add-image-btn">➕ Ajouter une image</button>
      </div>
      
      <div class="mb-3">
        <label class="form-label">Poster (URL):</label>
        <input type="text" class="form-control" name="poster" value="${
          isEdit ? question.poster : ""
        }" placeholder="URL du poster" />
      </div>
      
      <div class="mb-3">
        <label class="form-label">Liens YouTube:</label>
        <div id="youtube-container">
          ${youtubeLinks
            .map(
              (link: string, index: number) => `
            <div class="input-group mb-2">
              <input type="text" class="form-control" name="youtubeLinks[]" value="${link}" placeholder="Lien YouTube ${
                index + 1
              }" />
              ${
                index > 0
                  ? '<button type="button" class="btn btn-outline-danger remove-youtube">❌</button>'
                  : ""
              }
            </div>
          `
            )
            .join("")}
        </div>
        <button type="button" class="btn btn-sm btn-outline-primary" id="add-youtube-btn">➕ Ajouter un lien</button>
      </div>
      
      <div class="d-flex gap-2">
        <button type="submit" class="btn btn-primary">${
          isEdit ? "Mettre à jour" : "Créer"
        }</button>
        <button type="button" class="btn btn-secondary" id="cancel-form-btn">Annuler</button>
      </div>
    </form>
  `;

  setupBlindtestFormHandlers(question, category, subcategory);
}

/**
 * Configure les gestionnaires d'événements du formulaire
 */
function setupBlindtestFormHandlers(
  question: any,
  category: string,
  subcategory: string
) {
  const form = document.getElementById(
    "blindtest-question-form"
  ) as HTMLFormElement;
  const cancelBtn = document.getElementById("cancel-form-btn");

  // Boutons d'ajout/suppression dynamiques
  setupDynamicFields();

  // Annulation
  cancelBtn?.addEventListener("click", () => {
    renderBlindtestCrudList(category, subcategory);
  });

  // Soumission du formulaire
  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    await saveBlindtestQuestion(question, category, subcategory);
  });
}

/**
 * Configure les champs dynamiques (ajout/suppression)
 */
function setupDynamicFields() {
  // Ajouter une réponse
  document.getElementById("add-answer-btn")?.addEventListener("click", () => {
    const container = document.getElementById("answers-container");
    if (container) {
      const div = document.createElement("div");
      div.className = "input-group mb-2";
      div.innerHTML = `
        <input type="text" class="form-control" name="answers[]" placeholder="Nouvelle réponse" />
        <button type="button" class="btn btn-outline-danger remove-answer">❌</button>
      `;
      container.appendChild(div);
      setupRemoveHandlers();
    }
  });

  // Ajouter une image
  document.getElementById("add-image-btn")?.addEventListener("click", () => {
    const container = document.getElementById("images-container");
    if (container) {
      const div = document.createElement("div");
      div.className = "input-group mb-2";
      div.innerHTML = `
        <input type="text" class="form-control" name="images[]" placeholder="URL de l'image" />
        <button type="button" class="btn btn-outline-danger remove-image">❌</button>
      `;
      container.appendChild(div);
      setupRemoveHandlers();
    }
  });

  // Ajouter un lien YouTube
  document.getElementById("add-youtube-btn")?.addEventListener("click", () => {
    const container = document.getElementById("youtube-container");
    if (container) {
      const div = document.createElement("div");
      div.className = "input-group mb-2";
      div.innerHTML = `
        <input type="text" class="form-control" name="youtubeLinks[]" placeholder="Lien YouTube" />
        <button type="button" class="btn btn-outline-danger remove-youtube">❌</button>
      `;
      container.appendChild(div);
      setupRemoveHandlers();
    }
  });

  setupRemoveHandlers();
}

/**
 * Configure les gestionnaires de suppression
 */
function setupRemoveHandlers() {
  document.querySelectorAll(".remove-answer").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      (e.target as HTMLElement).closest(".input-group")?.remove();
    });
  });

  document.querySelectorAll(".remove-image").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      (e.target as HTMLElement).closest(".input-group")?.remove();
    });
  });

  document.querySelectorAll(".remove-youtube").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      (e.target as HTMLElement).closest(".input-group")?.remove();
    });
  });
}

/**
 * Sauvegarde une question (création ou modification)
 */
async function saveBlindtestQuestion(
  existingQuestion: any,
  category: string,
  subcategory: string
) {
  try {
    const form = document.getElementById(
      "blindtest-question-form"
    ) as HTMLFormElement;
    const formData = new FormData(form);

    // Collecter les données
    const answers = Array.from(formData.getAll("answers[]"))
      .map((answer) => (answer as string).trim())
      .filter((answer) => answer.length > 0);

    const images = Array.from(formData.getAll("images[]"))
      .map((image) => (image as string).trim())
      .filter((image) => image.length > 0);

    const youtubeLinks = Array.from(formData.getAll("youtubeLinks[]"))
      .map((link) => (link as string).trim())
      .filter((link) => link.length > 0);

    const poster = (formData.get("poster") as string).trim();

    if (answers.length === 0) {
      alert("Au moins une réponse est requise.");
      return;
    }

    if (images.length === 0) {
      alert("Au moins une image est requise.");
      return;
    }

    if (!poster) {
      alert("Le poster est requis.");
      return;
    }

    const data = {
      answers,
      images,
      poster,
      youtubeLinks,
      category,
      subcategory,
    };

    const isEdit = existingQuestion !== null;
    const url = isEdit
      ? `/api/blindtest/questions/${existingQuestion.id}`
      : "/api/blindtest/questions";

    const method = isEdit ? "PUT" : "POST";

    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      throw new Error("Erreur lors de la sauvegarde");
    }

    // Retourner à la liste
    await renderBlindtestCrudList(category, subcategory);
  } catch (error) {
    console.error("Erreur lors de la sauvegarde:", error);
    alert("Erreur lors de la sauvegarde de la question.");
  }
}
