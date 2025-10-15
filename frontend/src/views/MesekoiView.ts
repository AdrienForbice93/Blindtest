// Vue principale pour Mésékoi
// Copyright (c) 2025 Didead/AdrienForbice. Tous droits réservés.

export function renderMesekoi() {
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

    <div class="glass mesekoi-container" style="max-width: 1200px; margin: 2em auto; padding: 2em;">
      <!-- Logo principal -->
      <div style="text-align: center; margin-bottom: 2em;">
        <img src="Titre.png" alt="Logo du programme" style="
          max-width: 400px; 
          width: 100%; 
          height: auto;
          filter: drop-shadow(0 0 20px rgba(101, 253, 254, 0.5));
        " />
      </div>
      
      <p style="text-align: center; color: #ccc; margin-bottom: 3em; font-size: 1.2em;">
        Choisissez votre mode de jeu préféré
      </p>

      <!-- Grille d'options de jeu -->
      <div class="options-grid" style="
        display: grid; 
        grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); 
        gap: 2em; 
        margin-bottom: 3em;
      ">
        
        <!-- Option Blindtest Classique -->
        <div class="option-card glass" style="
          padding: 2em; 
          text-align: center; 
          cursor: pointer; 
          transition: all 0.3s ease;
          border: 2px solid rgba(101, 253, 254, 0.3);
        " onclick="navigateToBlindtest()">
          <div style="font-size: 4em; margin-bottom: 0.5em;">🎵</div>
          <h3 style="color: #65fdfe; margin-bottom: 1em;">Blindtest Classique</h3>
          <p style="color: #ccc; margin-bottom: 1.5em;">
            Devinez les titres de films, séries, musiques et plus encore !
          </p>
          <button class="btn-primary" style="width: 100%;">Jouer maintenant</button>
        </div>

        <!-- Option Multijoueur -->
        <div class="option-card glass" style="
          padding: 2em; 
          text-align: center; 
          cursor: pointer; 
          transition: all 0.3s ease;
          border: 2px solid rgba(101, 253, 254, 0.3);
        " onclick="navigateToSections()">
          <div style="font-size: 4em; margin-bottom: 0.5em;">👥</div>
          <h3 style="color: #65fdfe; margin-bottom: 1em;">Rejoindre une Section</h3>
          <p style="color: #ccc; margin-bottom: 1.5em;">
            Participez à des blindtests en multijoueur
          </p>
          <button class="btn-primary" style="width: 100%;">Rejoindre</button>
        </div>

      </div>

      <!-- Section des statistiques/infos -->
      <div class="stats-section glass" style="
        padding: 2em; 
        text-align: center;
        border: 1px solid rgba(101, 253, 254, 0.2);
      ">
        <h3 style="color: #65fdfe; margin-bottom: 1em;">📊 Statistiques du Serveur</h3>
        <div style="display: flex; justify-content: space-around; flex-wrap: wrap; gap: 2em;">
          <div>
            <div style="font-size: 2em; color: #ffd700;">∞</div>
            <p style="color: #ccc;">Questions disponibles</p>
          </div>
          <div>
            <div style="font-size: 2em; color: #ffd700;" id="active-sections">0</div>
            <p style="color: #ccc;">Sections actives</p>
          </div>
          <div>
            <div style="font-size: 2em; color: #ffd700;" id="total-players">0</div>
            <p style="color: #ccc;">Joueurs connectés</p>
          </div>
        </div>
      </div>

    </div>
  `;

  // Charger les statistiques
  loadServerStats();

  // Ajouter les styles CSS
  addMesekoiStyles();
}

function loadServerStats() {
  // Charger les statistiques des sections actives
  fetch("/api/blindtest/sections")
    .then((response) => response.json())
    .then((data) => {
      const activeSectionsElement = document.getElementById("active-sections");
      if (activeSectionsElement) {
        activeSectionsElement.textContent = data.length.toString();
      }
    })
    .catch((error) =>
      console.log("Erreur lors du chargement des stats:", error)
    );
}

function addMesekoiStyles() {
  const style = document.createElement("style");
  style.textContent = `
    .option-card:hover {
      transform: translateY(-5px);
      border-color: rgba(101, 253, 254, 0.6) !important;
      box-shadow: 0 10px 30px rgba(101, 253, 254, 0.3);
    }
    
    .btn-primary {
      background: linear-gradient(45deg, #65fdfe, #9147ff);
      border: none;
      padding: 0.8em 2em;
      border-radius: 25px;
      color: white;
      font-weight: bold;
      cursor: pointer;
      transition: all 0.3s ease;
    }
    
    .btn-primary:hover {
      transform: scale(1.05);
      box-shadow: 0 5px 20px rgba(101, 253, 254, 0.4);
    }
    
    .btn-secondary {
      background: rgba(101, 253, 254, 0.2);
      border: 1px solid rgba(101, 253, 254, 0.4);
      padding: 0.8em 2em;
      border-radius: 25px;
      color: #65fdfe;
      font-weight: bold;
      cursor: not-allowed;
    }
    
    .mesekoi-container {
      animation: fadeInUp 0.8s ease-out;
    }
    
    @keyframes fadeInUp {
      from {
        opacity: 0;
        transform: translateY(30px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }
  `;
  document.head.appendChild(style);
}

// Fonctions de navigation
(window as any).navigateToBlindtest = function () {
  window.history.pushState({}, "", "/");
  (window as any).route();
};

(window as any).navigateToSections = function () {
  window.history.pushState({}, "", "/sections");
  (window as any).route();
};
