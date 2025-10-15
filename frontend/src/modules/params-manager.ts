// Copyright (c) 2025 Didead/AdrienForbice. Tous droits réservés.
// Module de gestion du panneau de préparation (params)

import { setupPreparedQuestionsCrud } from "./prepared-questions-crud";
import { setupBlindtestQuestionsCrud } from "./blindtest-questions-crud.js";

// Ajout du typage global pour éviter les erreurs TS sur window.continuous et window.stopRequested
declare global {
  interface Window {
    continuous: boolean;
    stopRequested: boolean;
  }
}

/**
 * Affiche et gère le panneau de préparation (params) pour une catégorie/sous-catégorie
 */
export async function renderParams(category: string, subcategory: string) {
  const paramsDiv = document.getElementById("question-params");
  if (!paramsDiv) return;
  // Récupérer les compteurs préparés pour cette sous-catégorie
  let counts: Record<string, number> = {};
  try {
    const res = await fetch(
      `/api/blindtest/prepared-count-by-subcategory-format?category=${encodeURIComponent(
        category
      )}`
    );
    if (res.ok) {
      const rows = await res.json();
      for (const row of rows) {
        if (row.subcategory === subcategory) {
          counts[row.mediaType] = row.count;
        }
      }
    }
  } catch {}
  // Générer le HTML du panneau de paramètres (hors CRUD)
  paramsDiv.innerHTML = `
    <div class="mb-3">
      <label class="form-label">Type de média à préparer :</label>
      <select id="media-type-select" class="form-select">
        <option value="video">Vidéo${
          counts["video"] !== undefined ? ` (${counts["video"]})` : ""
        }</option>
        <option value="audio">Audio${
          counts["audio"] !== undefined ? ` (${counts["audio"]})` : ""
        }</option>
        <option value="image">Image${
          counts["image"] !== undefined ? ` (${counts["image"]})` : ""
        }</option>
      </select>
    </div>
    <div class="d-flex gap-2">
      <button id="prepare-question-btn" class="btn btn-cosmique">Préparer une question</button>
      <button id="prepare-continuous-btn" class="btn btn-cosmique">Préparer en continu</button>
      <button id="manage-prepared-btn" class="btn btn-outline-secondary">Gérer questions préparées</button>
    </div>
    <div id="prepare-question-result" class="mt-3"></div>
    <div id="prepared-crud-modal" class="modal" tabindex="-1" style="display:none; position:absolute; inset:0; width:100%; height:100%; z-index:2000; background:rgba(24,28,43,0.97);">
      <div class="modal-dialog" style="max-width:98%; min-width:60%; min-height:70vh; margin:2vh auto;">
        <div class="modal-content" style="height:75vh; display:flex; flex-direction:column; box-shadow:0 0 24px #000a;">
          <div class="modal-header" style="background:#181c2b; color:#fff; align-items:center;">
            <h5 class="modal-title" style="flex:1;">Questions préparées <span style='font-size:0.8em;opacity:0.7;'>(${category} / ${subcategory})</span></h5>
            <button type="button" class="btn-close" id="close-prepared-crud-modal" style="filter:invert(1);"></button>
          </div>
          <div class="modal-body" style="flex:1; overflow-y:auto; background:#23284a;">
            <div id="prepared-crud-list"></div>
          </div>
          <div class="modal-footer" style="background:#181c2b;">
            <button type="button" class="btn btn-secondary" id="close-prepared-crud-modal-footer">Fermer</button>
          </div>
        </div>
      </div>
    </div>
    
    <!-- Modal pour les questions blindtest -->
    <div id="blindtest-crud-modal" class="modal" tabindex="-1" style="display:none; position:absolute; inset:0; width:100%; height:100%; z-index:2001; background:rgba(24,28,43,0.97);">
      <div class="modal-dialog" style="max-width:98%; min-width:60%; min-height:70vh; margin:2vh auto;">
        <div class="modal-content" style="height:75vh; display:flex; flex-direction:column; box-shadow:0 0 24px #000a;">
          <div class="modal-header" style="background:#181c2b; color:#fff; align-items:center;">
            <h5 class="modal-title" style="flex:1;">Questions Blindtest <span style='font-size:0.8em;opacity:0.7;'>(Catégorie / Sous-catégorie)</span></h5>
            <button type="button" class="btn-close" id="close-blindtest-crud-modal" style="filter:invert(1);"></button>
          </div>
          <div class="modal-body" style="flex:1; overflow-y:auto; background:#23284a;">
            <div id="blindtest-crud-list"></div>
          </div>
          <div class="modal-footer" style="background:#181c2b;">
            <button type="button" class="btn btn-secondary" id="close-blindtest-crud-modal-footer">Fermer</button>
          </div>
        </div>
      </div>
    </div>
  `;
  // Déplacer les modales dans le body pour garantir l'affichage au-dessus de tout
  const modal = document.getElementById("prepared-crud-modal");
  if (modal && modal.parentElement !== document.body) {
    document.body.appendChild(modal);
  }

  const blindtestModal = document.getElementById("blindtest-crud-modal");
  if (blindtestModal && blindtestModal.parentElement !== document.body) {
    document.body.appendChild(blindtestModal);
  }
  // Initialiser la gestion CRUD via le module dédié
  setupPreparedQuestionsCrud(category, subcategory);

  // Configuration du CRUD des questions blindtest
  setupBlindtestQuestionsCrud(category, subcategory);

  // Configuration du bouton "Gérer questions"
  setupBlindtestButton(category, subcategory);

  const btn = document.getElementById(
    "prepare-question-btn"
  ) as HTMLButtonElement | null;
  const btnCont = document.getElementById(
    "prepare-continuous-btn"
  ) as HTMLButtonElement | null;
  // Utilise les variables globales continuous/stopRequested pour garantir l'arrêt global
  if (btn) {
    btn.addEventListener("click", async () => {
      if (btn.disabled) return;
      const mediaType = (
        document.getElementById("media-type-select") as HTMLSelectElement
      ).value;
      btn.setAttribute("disabled", "true");
      btnCont?.setAttribute("disabled", "true");
      btn.textContent = "Préparation en cours...";
      const resultDiv = document.getElementById("prepare-question-result");
      // Affichage de l'avancement des étapes
      resultDiv!.innerHTML = `<span class='text-info'>Étape 1/4 : Sélection de la question...</span>`;
      try {
        // Petite pause visuelle
        await new Promise((r) => setTimeout(r, 300));
        resultDiv!.innerHTML = `<span class='text-info'>Étape 2/4 : Sélection du lien YouTube...</span>`;
        await new Promise((r) => setTimeout(r, 300));
        resultDiv!.innerHTML = `<span class='text-info'>Étape 3/4 : Téléchargement et extraction du média...</span>`;
        // Appel à l'API qui prépare une question aléatoire pour la catégorie/sous-catégorie/mediaType
        const res = await fetch("/api/blindtest/prepare-random-question", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ category, subcategory, mediaType }),
        });
        resultDiv!.innerHTML = `<span class='text-info'>Étape 4/4 : Insertion en base de données...</span>`;
        await new Promise((r) => setTimeout(r, 200));
        const data = await res.json();
        if (res.ok) {
          resultDiv!.innerHTML = `<span class='text-success'>✅ Question préparée !</span>`;
        } else {
          resultDiv!.innerHTML = `<span class='text-danger'>❌ Erreur : ${
            data.error || "Erreur inconnue"
          }</span>`;
        }
      } catch (e) {
        resultDiv!.innerHTML = `<span class='text-danger'>❌ Erreur réseau</span>`;
      }
      btn.removeAttribute("disabled");
      btnCont?.removeAttribute("disabled");
      btn.textContent = "Préparer une question";
      // Rafraîchir les compteurs et l'état des boutons
      await renderParams(category, subcategory);
    });
  }
  // Préparation continue
  if (btnCont) {
    btnCont.addEventListener("click", async () => {
      if (btnCont.disabled) return;
      const mediaType = (
        document.getElementById("media-type-select") as HTMLSelectElement
      ).value;
      const resultDiv = document.getElementById("prepare-question-result");
      // Variables globales à manipuler depuis main.ts
      // @ts-ignore
      if (typeof window.continuous === "undefined") window.continuous = false;
      // @ts-ignore
      if (typeof window.stopRequested === "undefined")
        window.stopRequested = false;
      // @ts-ignore
      let continuous = window.continuous;
      // @ts-ignore
      let stopRequested = window.stopRequested;
      if (!continuous) {
        // @ts-ignore
        window.continuous = true;
        // @ts-ignore
        window.stopRequested = false;
        btnCont.textContent = "Arrêter";
        btnCont.classList.remove("btn-outline-cosmique");
        btnCont.classList.add("btn-danger");
        btnCont.disabled = true;
        btn?.setAttribute("disabled", "true");
        setTimeout(() => {
          btnCont.disabled = false;
        }, 500); // anti double-clic
        let count = 0;
        let rateLimitErrors = 0;
        while (window.continuous && !window.stopRequested) {
          btnCont.disabled = true;
          btn?.setAttribute("disabled", "true");
          btnCont.textContent = `Préparation... (Arrêter)`;
          let shouldBreak = false;
          // Affichage de l'avancement des étapes pour chaque itération
          resultDiv!.innerHTML = `<span class='text-info'>Étape 1/4 : Sélection de la question...</span>`;
          try {
            await new Promise((r) => setTimeout(r, 300));
            resultDiv!.innerHTML = `<span class='text-info'>Étape 2/4 : Sélection du lien YouTube...</span>`;
            await new Promise((r) => setTimeout(r, 300));
            resultDiv!.innerHTML = `<span class='text-info'>Étape 3/4 : Téléchargement et extraction du média...</span>`;
            const res = await fetch("/api/blindtest/prepare-random-question", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ category, subcategory, mediaType }),
            });
            resultDiv!.innerHTML = `<span class='text-info'>Étape 4/4 : Insertion en base de données...</span>`;
            await new Promise((r) => setTimeout(r, 200));
            const data = await res.json();
            if (res.ok) {
              count++;
              rateLimitErrors = 0;
              resultDiv!.innerHTML = `<span class='text-success'>✅ ${count} question(s) préparée(s)...</span>`;
            } else {
              // Affichage d'un message explicite si le backend signale un rate limit
              if (
                data.error &&
                typeof data.error === "string" &&
                data.error.includes("Rate limit YouTube")
              ) {
                rateLimitErrors++;
                resultDiv!.innerHTML = `<span class='text-danger'>❌ ${data.error} (erreur ${rateLimitErrors}/3)</span>`;
                if (rateLimitErrors >= 3) {
                  resultDiv!.innerHTML += `<br><span class='text-warning'>⏸️ Arrêt automatique après 3 erreurs de rate-limit consécutives.</span>`;
                  shouldBreak = true;
                }
              } else {
                resultDiv!.innerHTML = `<span class='text-warning'>Fin : ${
                  data.error || "Plus de questions à préparer."
                }</span>`;
                shouldBreak = true;
              }
            }
          } catch (e) {
            resultDiv!.innerHTML = `<span class='text-danger'>❌ Erreur réseau</span>`;
            shouldBreak = true;
          }
          await new Promise((resolve) => setTimeout(resolve, 25000)); // 25 secondes même en cas d'erreur
          btnCont.disabled = false;
          if (shouldBreak) break;
          btn?.removeAttribute("disabled");
        }
        // @ts-ignore
        window.continuous = false;
        // @ts-ignore
        window.stopRequested = false;
        btnCont.textContent = "Préparer en continu";
        btnCont.classList.remove("btn-danger");
        btnCont.classList.add("btn-outline-cosmique");
        btn?.removeAttribute("disabled");
        // Rafraîchir les compteurs et l'état des boutons
        await renderParams(category, subcategory);
      } else {
        // Arrêt demandé
        // @ts-ignore
        window.stopRequested = true;
        btnCont.disabled = true;
        btnCont.textContent = "Arrêt en cours...";
        setTimeout(() => {
          btnCont.disabled = false;
          btnCont.textContent = "Préparer en continu";
          btnCont.classList.remove("btn-danger");
          btnCont.classList.add("btn-outline-cosmique");
          btn?.removeAttribute("disabled");
        }, 800);
      }
    });
    // Annuler toute préparation en cours lors d'un changement de catégorie/sous-catégorie ou d'un rafraîchissement
    window.addEventListener("beforeunload", () => {
      // @ts-ignore
      window.stopRequested = true;
      // @ts-ignore
      window.continuous = false;
    });
  }
}

/**
 * Configure le bouton "Gérer questions" pour ouvrir le CRUD des questions blindtest
 */
function setupBlindtestButton(category: string, subcategory: string) {
  const btnManage = document.getElementById(
    "manage-blindtest-btn"
  ) as HTMLButtonElement | null;
  const modal = document.getElementById("blindtest-crud-modal");
  const closeModalBtn = document.getElementById("close-blindtest-crud-modal");
  const closeModalBtnFooter = document.getElementById(
    "close-blindtest-crud-modal-footer"
  );

  if (btnManage && modal && closeModalBtn && closeModalBtnFooter) {
    btnManage.addEventListener("click", async () => {
      modal.style.display = "block";
      // Afficher directement la liste CRUD
      const { renderBlindtestCrudList } = await import(
        "./blindtest-questions-crud.js"
      );
      await renderBlindtestCrudList(category, subcategory);
    });

    closeModalBtn.addEventListener("click", () => {
      modal.style.display = "none";
    });

    closeModalBtnFooter.addEventListener("click", () => {
      modal.style.display = "none";
    });

    // Fermer aussi en cliquant sur l'arrière-plan
    modal.addEventListener("click", (e) => {
      if (e.target === modal) {
        modal.style.display = "none";
      }
    });
  }
}
