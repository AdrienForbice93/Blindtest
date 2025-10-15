// Vue de sélection des sections pour les participants
import { ws } from "../modules/ws";

export function renderSectionSelection() {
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

    <div class="glass section-selection-container" style="max-width: 800px; margin: 2em auto; padding: 2em;">
      <!-- Titre pour la sélection des sections (masqué initialement) -->
      <h1 id="sections-title" style="text-align: center; color: #65fdfe; margin-bottom: 2em; display: none;">🎵 Rejoindre une Section</h1>
      
      <!-- Avatar avec pseudo SVG pendant saisie -->
      <div id="avatar-container" style="display: flex; flex-direction: column; align-items: center; justify-content: center; position: relative; width: 180px; height: 180px; margin: 0 auto 2em auto;">
        <svg id="avatar-svg" width="180" height="180" style="position: absolute; top: 0; left: 0; pointer-events: none; z-index: 1;">
          <defs>
            <path id="pseudo-arc" d="M90,150 a60,60 0 1,1 0,-120 a60,60 0 1,1 0,120" fill="none" />
          </defs>
          <text id="avatar-pseudo-svg" fill="#65fdfe" font-size="24" font-family="'Orbitron', 'Rajdhani', Arial, sans-serif" font-weight="bold" letter-spacing="2" text-shadow="0 0 8px #65fdfe">
            <textPath xlink:href="#pseudo-arc" startOffset="50%" text-anchor="middle" dominant-baseline="middle" alignment-baseline="middle"></textPath>
          </text>
        </svg>
        <img id="avatar-img" src="public/profil.png" alt="avatar" style="width: 100px; height: 100px; border-radius: 50%; cursor: pointer; border: 4px solid #65fdfe; box-shadow: 0 0 16px #65fdfe; position: absolute; top: 40px; left: 40px; background: #222;" title="Changer de pseudo" />
      </div>

      <!-- Pseudo input -->
      <div id="pseudo-section" class="participant-input-group" style="text-align: center; margin-bottom: 2em;">
        <label for="pseudo-input">Votre pseudo</label>
        <div style="display: flex; gap: 0.5em; justify-content: center; margin-top: 0.5em;">
          <input type="text" id="pseudo-input" maxlength="20" placeholder="Entrez votre pseudo" autocomplete="off" style="width: 200px;" />
          <button id="valider-pseudo-btn">Valider</button>
        </div>
      </div>

      <!-- Sections disponibles -->
      <div id="sections-container" style="display: none;">
        <h2 style="color: #65fdfe; text-align: center; margin-bottom: 1.5em;">Sections disponibles</h2>
        
        <!-- Bouton créer partie privée -->
        <div style="text-align: center; margin-bottom: 2em;">
          <button id="create-private-btn" class="btn-primary" style="
            padding: 1em 2em; 
            font-size: 1.1em; 
            background: linear-gradient(45deg, #65fdfe, #9147ff); 
            border: none; 
            border-radius: 8px; 
            color: white; 
            cursor: pointer; 
            transition: all 0.3s ease;
            box-shadow: 0 4px 15px rgba(101, 253, 254, 0.3);
          ">
            ✨ Créer une partie privée
          </button>
        </div>
        
        <div id="sections-list" style="display: grid; gap: 1em; grid-template-columns: repeat(auto-fit, minmax(350px, 1fr));"></div>
        
        <div id="no-sections" style="text-align: center; color: #ccc; display: none;">
          <p style="font-size: 1.1em;">🚫 Aucune section disponible pour le moment</p>
          <p>Les streamers peuvent créer des sections depuis l'interface principale.</p>
        </div>
      </div>

      <!-- Loading state -->
      <div id="loading" style="text-align: center; color: #65fdfe;">
        <p>🔄 Chargement des sections...</p>
      </div>
    </div>
  `;

  initSectionSelection();
}

function initSectionSelection() {
  const pseudoInput = document.getElementById(
    "pseudo-input"
  ) as HTMLInputElement;
  const validerPseudoBtn = document.getElementById(
    "valider-pseudo-btn"
  ) as HTMLButtonElement;
  const pseudoSection = document.getElementById(
    "pseudo-section"
  ) as HTMLDivElement;
  const avatarImg = document.getElementById("avatar-img") as HTMLImageElement;
  const sectionsContainer = document.getElementById(
    "sections-container"
  ) as HTMLDivElement;
  const sectionsTitle = document.getElementById(
    "sections-title"
  ) as HTMLHeadingElement;
  const loadingDiv = document.getElementById("loading") as HTMLDivElement;

  // Fonction pour mettre à jour le pseudo SVG autour de l'avatar
  function updatePseudoSVG(val: string) {
    const avatarPseudoSVG = document.querySelector(
      "#avatar-pseudo-svg textPath"
    ) as SVGTextPathElement | null;
    if (avatarPseudoSVG) avatarPseudoSVG.textContent = val;
  }

  // Vérifier si pseudo existe déjà
  const existingPseudo = localStorage.getItem("pseudo");
  if (existingPseudo) {
    pseudoInput.value = existingPseudo;
    updatePseudoSVG(existingPseudo);
    showSections();
  } else {
    loadingDiv.style.display = "none";
  }

  // Mise à jour du pseudo SVG au fur et à mesure de la frappe
  pseudoInput.addEventListener("input", () => {
    updatePseudoSVG(pseudoInput.value.trim());
  });

  // Click sur avatar pour changer pseudo
  if (avatarImg) {
    avatarImg.addEventListener("click", function () {
      const currentPseudoValue = localStorage.getItem("pseudo") || "";
      pseudoInput.value = currentPseudoValue;
      updatePseudoSVG(currentPseudoValue);

      // Afficher la section de saisie du pseudo
      pseudoSection.style.display = "block";
      sectionsTitle.style.display = "none";
      sectionsContainer.style.display = "none";
      loadingDiv.style.display = "none";

      // Focus sur l'input
      setTimeout(() => {
        pseudoInput.focus();
        pseudoInput.select();
      }, 100);
    });
  }

  // Valider pseudo
  validerPseudoBtn.addEventListener("click", () => {
    const pseudo = pseudoInput.value.trim();
    if (pseudo.length >= 2) {
      localStorage.setItem("pseudo", pseudo);
      updatePseudoSVG(pseudo);
      showSections();
    } else {
      alert("Le pseudo doit contenir au moins 2 caractères");
    }
  });

  // Enter key sur pseudo input
  pseudoInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
      validerPseudoBtn.click();
    }
  });

  function showSections() {
    pseudoSection.style.display = "none";
    sectionsTitle.style.display = "block";
    sectionsContainer.style.display = "block";
    loadingDiv.style.display = "block";

    // Ajouter le gestionnaire pour le bouton "Créer une partie privée"
    const createPrivateBtn = document.getElementById(
      "create-private-btn"
    ) as HTMLButtonElement;
    if (createPrivateBtn) {
      createPrivateBtn.addEventListener("click", () => {
        // Rediriger vers la vue de création de partie privée
        window.history.pushState({}, "", "/create-private");
        (window as any).route();
      });
    }

    loadSections();
  }

  async function loadSections() {
    try {
      const response = await fetch("/api/blindtest/sections");
      const sections = await response.json();

      loadingDiv.style.display = "none";
      renderSectionsList(sections);

      // Écouter les mises à jour en temps réel
      setupWebSocketListeners();
    } catch (error) {
      console.error("Erreur lors du chargement des sections:", error);
      loadingDiv.innerHTML = `<p style="color: #ff6b6b;">❌ Erreur de connexion au serveur</p>`;
    }
  }

  function renderSectionsList(sections: any[]) {
    const sectionsListDiv = document.getElementById(
      "sections-list"
    ) as HTMLDivElement;
    const noSectionsDiv = document.getElementById(
      "no-sections"
    ) as HTMLDivElement;

    if (sections.length === 0) {
      sectionsListDiv.style.display = "none";
      noSectionsDiv.style.display = "block";
      return;
    }

    noSectionsDiv.style.display = "none";
    sectionsListDiv.style.display = "grid";

    sectionsListDiv.innerHTML = sections
      .map((section) => {
        const blindtestState = getBlindtestStatus(section);
        const participantCount = section.participants?.length || 0;
        const isPrivate = section.isPrivate;
        const creator = section.creator;

        return `
        <div class="section-card glass" style="
          padding: 1.5em; 
          border: 2px solid ${
            isPrivate ? "rgba(255, 107, 107, 0.4)" : "rgba(101, 253, 254, 0.3)"
          }; 
          border-radius: 12px; 
          cursor: pointer; 
          transition: all 0.3s ease;
          background: rgba(20, 20, 40, 0.8);
          ${isPrivate ? "box-shadow: 0 0 15px rgba(255, 107, 107, 0.2);" : ""}
        " 
        onmouseover="this.style.borderColor='${
          isPrivate ? "rgba(255, 107, 107, 0.8)" : "rgba(101, 253, 254, 0.8)"
        }'; this.style.boxShadow='0 0 20px ${
          isPrivate ? "rgba(255, 107, 107, 0.3)" : "rgba(101, 253, 254, 0.3)"
        }'" 
        onmouseout="this.style.borderColor='${
          isPrivate ? "rgba(255, 107, 107, 0.4)" : "rgba(101, 253, 254, 0.3)"
        }'; this.style.boxShadow='${
          isPrivate ? "0 0 15px rgba(255, 107, 107, 0.2)" : "none"
        }'"
        onclick="joinSection(${section.id})">
          
          <div style="display: flex; justify-content: between; align-items: flex-start; margin-bottom: 1em;">
            <h3 style="color: ${
              isPrivate ? "#ff6b6b" : "#65fdfe"
            }; margin: 0; flex: 1;">
              ${isPrivate ? "🔒 " : ""}${section.nom}
            </h3>
            <div class="section-status" style="
              padding: 0.3em 0.8em; 
              border-radius: 20px; 
              font-size: 0.8em; 
              font-weight: bold;
              background: ${blindtestState.color}; 
              color: white;
            ">${blindtestState.text}</div>
          </div>
          
          <div style="color: #ccc; margin-bottom: 0.8em;">
            <p style="margin: 0.2em 0;"><strong>📂 Catégorie:</strong> ${
              section.categorie
            }</p>
            <p style="margin: 0.2em 0;"><strong>🎯 Sous-catégories:</strong> ${
              section.sousCategories?.join(", ") || "Toutes"
            }</p>
            <p style="margin: 0.2em 0;"><strong>👥 Participants:</strong> ${participantCount}</p>
            ${
              isPrivate && creator
                ? `<p style="margin: 0.2em 0;"><strong>👤 Créateur:</strong> ${creator}</p>`
                : ""
            }
            ${
              isPrivate
                ? `<p style="margin: 0.2em 0; color: #ff6b6b;"><strong>🔒 Section privée</strong></p>`
                : ""
            }
          </div>
          
          <div style="text-align: center; margin-top: 1em;">
            <button class="join-section-btn" style="
              background: ${
                isPrivate
                  ? "linear-gradient(45deg, #ff6b6b, #ff8e53)"
                  : "linear-gradient(45deg, #9147ff, #65fdfe)"
              }; 
              color: white; 
              border: none; 
              padding: 0.8em 1.5em; 
              border-radius: 25px; 
              font-weight: bold; 
              cursor: pointer;
              transition: transform 0.2s ease;
            " 
            onmouseover="this.style.transform='scale(1.05)'" 
            onmouseout="this.style.transform='scale(1)'"
            onclick="event.stopPropagation(); joinSection(${section.id})">
              🎵 Rejoindre
            </button>
          </div>
        </div>
      `;
      })
      .join("");
  }

  function getBlindtestStatus(section: any) {
    // Cette logique peut être améliorée en récupérant l'état réel du blindtest
    if (section.running) {
      return { text: "🎵 En cours", color: "#51cf66" };
    } else if (section.participants?.length > 0) {
      return { text: "⏳ En attente", color: "#ffd43b" };
    } else {
      return { text: "🆕 Nouvelle", color: "#868e96" };
    }
  }

  function setupWebSocketListeners() {
    // Écouter les mises à jour des sections
    ws.on("sections-updated", () => {
      loadSections(); // Recharger la liste
    });

    ws.on("section-participant-joined", (data: any) => {
      // Mettre à jour le compteur de participants en temps réel
      const sectionCard = document.querySelector(
        `[onclick="joinSection(${data.sectionId})"]`
      );
      if (sectionCard) {
        loadSections(); // Recharger pour simplicité
      }
    });
  }

  // Fonction globale pour rejoindre une section
  (window as any).joinSection = (sectionId: number) => {
    const pseudo = localStorage.getItem("pseudo");
    if (!pseudo) {
      alert("Erreur: pseudo manquant");
      return;
    }

    // Rediriger vers la page participant de la section
    window.location.href = `/participant/${sectionId}`;
  };
}
