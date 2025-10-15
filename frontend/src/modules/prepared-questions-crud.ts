// Copyright (c) 2025 Didead/AdrienForbice. Tous droits réservés.
// Module de gestion CRUD des questions préparées pour le blindtest

/**
 * Prévisualise un média selon son type
 */
async function previewMedia(id: string): Promise<void> {
  try {
    const res = await fetch(`/api/blindtest/prepared-questions/${id}`);
    const question = await res.json();

    console.log("Question récupérée:", question);

    if (!question || !question.mediaFile) {
      alert("Aucun média à prévisualiser pour cette question.");
      return;
    }

    const mediaFile = question.mediaFile;
    const mediaType = question.mediaType || "";
    const mainAnswer = Array.isArray(question.answers)
      ? question.answers[0]
      : "";

    console.log("MediaFile brut:", mediaFile);
    console.log("MediaType:", mediaType);

    // Extraire le chemin relatif depuis 'data/'
    let relativePath = mediaFile;
    if (mediaFile.includes("\\data\\") || mediaFile.includes("/data/")) {
      // Chemin Windows ou Unix - extraire la partie après 'data/'
      const parts = mediaFile.replace(/\\/g, "/").split("/data/");
      if (parts.length > 1) {
        relativePath = parts[1];
      }
    }

    console.log("Chemin relatif:", relativePath);

    // Construire l'URL du média selon le type
    let mediaUrl;
    if (
      mediaType.toLowerCase().includes("image") ||
      relativePath.toLowerCase().match(/\.(jpg|jpeg|png|gif|webp)$/)
    ) {
      // Les images sont servies directement sans préfixe
      mediaUrl = relativePath;
    } else {
      // Audio et vidéo utilisent le préfixe /media
      mediaUrl = `/media/${relativePath}`;
    }
    console.log("URL du média:", mediaUrl);

    // Créer ou récupérer la modal de prévisualisation
    let modal = document.getElementById("media-preview-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "media-preview-modal";
      modal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background-color: rgba(0, 0, 0, 0.8);
        z-index: 9999;
        display: flex;
        align-items: center;
        justify-content: center;
      `;
      document.body.appendChild(modal);
    }

    const modalContent = document.createElement("div");
    modalContent.className = "modal-content";

    // Bouton fermer
    const closeBtn = document.createElement("button");
    closeBtn.innerHTML = "❌";
    closeBtn.className = "close-btn";
    closeBtn.addEventListener("click", () => {
      modal!.style.display = "none";
    });

    // Titre
    const title = document.createElement("h4");
    title.textContent = `Prévisualisation: ${mainAnswer}`;

    // Info du fichier
    const fileInfo = document.createElement("div");
    fileInfo.className = "file-info";
    fileInfo.innerHTML = `
      <strong>Fichier:</strong> ${mediaFile}<br>
      <strong>Type:</strong> ${mediaType}<br>
      <strong>URL:</strong> <a href="${mediaUrl}" target="_blank" style="color: #65fefe;">${mediaUrl}</a>
    `;

    // Créer l'élément média selon le type
    let mediaElement: HTMLElement;

    if (
      mediaType.toLowerCase().includes("audio") ||
      mediaFile.toLowerCase().match(/\.(mp3|wav|ogg|m4a)$/)
    ) {
      // Audio
      console.log("Création d'un élément audio pour:", mediaUrl);
      const audio = document.createElement("audio");
      audio.controls = true;
      audio.style.width = "100%";
      audio.src = mediaUrl;
      audio.onloadstart = () => console.log("Audio: Début du chargement");
      audio.oncanplay = () => console.log("Audio: Prêt à être lu");
      audio.onerror = (e) => {
        console.error("Erreur de chargement audio:", mediaUrl, e);
        const errorMsg = document.createElement("p");
        errorMsg.style.color = "#ff6666";
        errorMsg.textContent =
          "❌ Erreur: Fichier audio introuvable ou inaccessible";
        audio.parentElement?.appendChild(errorMsg);
      };
      mediaElement = audio;
    } else if (
      mediaType.toLowerCase().includes("video") ||
      mediaFile.toLowerCase().match(/\.(mp4|webm|avi|mov)$/)
    ) {
      // Vidéo
      console.log("Création d'un élément vidéo pour:", mediaUrl);
      const video = document.createElement("video");
      video.controls = true;
      video.style.maxWidth = "100%";
      video.style.maxHeight = "500px";
      video.src = mediaUrl;
      video.onloadstart = () => console.log("Vidéo: Début du chargement");
      video.oncanplay = () => console.log("Vidéo: Prête à être lue");
      video.onerror = (e) => {
        console.error("Erreur de chargement vidéo:", mediaUrl, e);
        const errorMsg = document.createElement("p");
        errorMsg.style.color = "#ff6666";
        errorMsg.textContent =
          "❌ Erreur: Fichier vidéo introuvable ou inaccessible";
        video.parentElement?.appendChild(errorMsg);
      };
      mediaElement = video;
    } else if (
      mediaType.toLowerCase().includes("image") ||
      mediaFile.toLowerCase().match(/\.(jpg|jpeg|png|gif|webp)$/)
    ) {
      // Image
      console.log("Création d'un élément image pour:", mediaUrl);
      const img = document.createElement("img");
      img.style.maxWidth = "100%";
      img.style.maxHeight = "500px";
      img.style.objectFit = "contain";
      img.src = mediaUrl;
      img.onload = () => console.log("Image: Chargée avec succès");
      img.onerror = (e) => {
        console.error("Erreur de chargement image:", mediaUrl, e);
        const errorMsg = document.createElement("p");
        errorMsg.style.color = "#ff6666";
        errorMsg.textContent = "❌ Erreur: Image introuvable ou inaccessible";
        img.parentElement?.appendChild(errorMsg);
      };
      mediaElement = img;
    } else {
      // Type non reconnu - créer un div avec plusieurs liens de test
      const testDiv = document.createElement("div");
      testDiv.innerHTML = `
        <p style="color: #ffa500;">Type de média non reconnu. Essayez ces liens :</p>
        <p><a href="${mediaUrl}" target="_blank" style="color: #65fefe;">1. ${mediaUrl}</a></p>
        <p><a href="/media/extrait/${mediaFile}" target="_blank" style="color: #65fefe;">2. /media/extrait/${mediaFile}</a></p>
        <p><a href="/media/videos/${mediaFile}" target="_blank" style="color: #65fefe;">3. /media/videos/${mediaFile}</a></p>
      `;
      mediaElement = testDiv;
    }

    // Assembler la modal
    modalContent.appendChild(closeBtn);
    modalContent.appendChild(title);
    modalContent.appendChild(fileInfo);
    modalContent.appendChild(mediaElement);

    modal.innerHTML = "";
    modal.appendChild(modalContent);
    modal.style.display = "flex";

    // Fermer si clic en dehors
    modal.addEventListener("click", (e) => {
      if (e.target === modal) {
        modal!.style.display = "none";
      }
    });
  } catch (error) {
    console.error("Erreur lors de la prévisualisation:", error);
    alert("Erreur lors du chargement du média.");
  }
}

/**
 * Génère le HTML du tableau des questions
 */
function generateQuestionsTable(data: any[]): string {
  if (!data.length) {
    return `<div class='text-muted'>Aucune question trouvée.</div>`;
  }

  return `<table class="table table-sm table-bordered align-middle" style="background:#23284a;color:#fff;min-width:700px;">
    <thead style='background:#181c2b;'>
      <tr>
        <th>ID</th>
        <th>Média</th>
        <th>Réponse principale</th>
        <th>Type</th>
        <th>Actions</th>
      </tr>
    </thead>
    <tbody>
      ${data
        .map(
          (q: any) => `
        <tr>
          <td>${q.id}</td>
          <td style='max-width:260px;word-break:break-all;'>
            <span style="font-size:0.9em;">${
              q.mediaFile ? q.mediaFile.split("/").pop() : ""
            }</span>
          </td>
          <td style='max-width:180px;word-break:break-all;'>
            ${Array.isArray(q.answers) ? q.answers[0] : ""}
          </td>
          <td>${q.mediaType}</td>
          <td>
            <button class="btn btn-sm btn-outline-info" data-preview-id="${
              q.id
            }" ${!q.mediaFile ? "disabled" : ""} title="Prévisualiser le média">
              👁️
            </button>
            <button class="btn btn-sm btn-outline-primary" data-edit-id="${
              q.id
            }" title="Éditer la question">✏️</button>
            <button class="btn btn-sm btn-outline-danger" data-del-id="${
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
function setupTableActions(): void {
  const listDiv = document.getElementById("prepared-crud-list");
  if (!listDiv) return;

  // Actions édition/suppression
  listDiv.querySelectorAll("[data-edit-id]").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const id = (e.currentTarget as HTMLElement).getAttribute("data-edit-id");
      if (id) {
        await editPreparedQuestion(id);
      }
    });
  });

  listDiv.querySelectorAll("[data-del-id]").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const id = (e.currentTarget as HTMLElement).getAttribute("data-del-id");
      if (id && confirm("Supprimer cette question ?")) {
        try {
          await fetch(`/api/blindtest/prepared-questions/${id}`, {
            method: "DELETE",
          });
          // Recharger la liste après suppression
          const savedCategory = (window as any).currentCrudCategory || "";
          const savedSubcategory = (window as any).currentCrudSubcategory || "";
          if (savedCategory && savedSubcategory) {
            await renderPreparedCrudList(savedCategory, savedSubcategory);
          }
        } catch (error) {
          console.error("Erreur lors de la suppression:", error);
        }
      }
    });
  });

  // Actions de prévisualisation
  listDiv.querySelectorAll("[data-preview-id]").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const id = (e.currentTarget as HTMLElement).getAttribute(
        "data-preview-id"
      );
      if (id) {
        await previewMedia(id);
      }
    });
  });
}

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

    // Stocker les données pour le filtrage et les paramètres
    (window as any).crudQuestionsData = data;
    (window as any).currentCrudCategory = category;
    (window as any).currentCrudSubcategory = subcategory;

    listDiv.innerHTML = `
      <!-- Barre de recherche -->
      <div class="mb-3">
        <input 
          type="text" 
          id="search-questions" 
          class="form-control form-control-custom" 
          placeholder="🔍 Rechercher par réponse principale..."
          style="background: rgba(101, 253, 254, 0.1); border: 2px solid var(--accent-cyan); color: white;"
        >
      </div>
      <!-- Tableau des questions -->
      <div id="questions-table-container" style="overflow-x:auto;">
        ${generateQuestionsTable(data)}
      </div>
    `;

    // Ajouter l'événement de recherche
    const searchInput = document.getElementById(
      "search-questions"
    ) as HTMLInputElement;
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        const searchTerm = (e.target as HTMLInputElement).value.toLowerCase();
        const filteredData = (window as any).crudQuestionsData.filter(
          (q: any) => {
            const mainAnswer = Array.isArray(q.answers)
              ? q.answers[0]?.toLowerCase() || ""
              : "";
            return mainAnswer.includes(searchTerm);
          }
        );

        const tableContainer = document.getElementById(
          "questions-table-container"
        );
        if (tableContainer) {
          tableContainer.innerHTML = generateQuestionsTable(filteredData);
          setupTableActions(); // Réattacher les événements
        }
      });
    }

    setupTableActions();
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
