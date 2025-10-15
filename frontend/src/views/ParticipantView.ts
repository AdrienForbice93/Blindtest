// Vue participant
import { createVirtualKeyboard } from "../modules/clavier";
import { io, Socket } from "socket.io-client";

export function renderParticipant() {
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
    <div class="glass participant-container">
      <button id="fullscreen-btn" style="display: none; margin-bottom: 1em">🖵 Plein écran</button>
      <div id="avatar-container" style="display: flex; margin-bottom: 1em; flex-direction: column; align-items: center; justify-content: center; position: relative; width: 180px; height: 180px;">
        <svg id="avatar-svg" width="180" height="180" style="position: absolute; top: 0; left: 0; pointer-events: none; z-index: 1;">
          <defs>
            <path id="pseudo-arc" d="M90,150 a60,60 0 1,1 0,-120 a60,60 0 1,1 0,120" fill="none" />
          </defs>
          <text id="avatar-pseudo-svg" fill="#65fdfe" font-size="24" font-family="'Orbitron', 'Rajdhani', Arial, sans-serif" font-weight="bold" letter-spacing="2" text-shadow="0 0 8px #65fdfe">
            <textPath xlink:href="#pseudo-arc" startOffset="50%" text-anchor="middle" dominant-baseline="middle" alignment-baseline="middle"></textPath>
          </text>
        </svg>
        <img id="avatar-img" src="/public/profil.png" alt="avatar" style="width: 100px; height: 100px; border-radius: 50%; border: 4px solid #65fdfe; box-shadow: 0 0 16px #65fdfe; position: absolute; top: 40px; left: 40px; background: #222;" />
      </div>
      <div class="participant-input-group" id="reponse-group">
        <label for="reponse">Votre réponse</label>
        <div style="display: flex; gap: 0.5em">
          <input type="text" id="reponse" maxlength="100" placeholder="Tapez votre réponse ici" autocomplete="off" inputmode="none" readonly />
          <button id="envoyer-btn" disabled>Envoyer</button>
        </div>
        <div id="custom-keyboard" style="display: none; margin-top: 1em"></div>
      </div>
    </div>
  `;

  initParticipantLogic();
}

// --- Logique métier du participant ---
function initParticipantLogic() {
  // Détecte l'URL /participant/:sectionId pour les sections spécifiques
  const match = window.location.pathname.match(/^\/participant\/(\w+)/);
  const sectionId = match ? parseInt(match[1], 10) : 0;

  // Récupère le pseudo depuis localStorage (doit être défini depuis /sections)
  const pseudo: string = localStorage.getItem("pseudo") || "";

  // Si pas de pseudo, rediriger vers /sections
  if (!pseudo.trim()) {
    alert(
      "Vous devez d'abord choisir un pseudo depuis la page de sélection des sections."
    );
    window.location.href = "/sections";
    return;
  }

  let socket: Socket | null = null;
  const reponseInput = document.getElementById("reponse") as HTMLInputElement;
  const envoyerBtn = document.getElementById(
    "envoyer-btn"
  ) as HTMLButtonElement;

  function updatePseudoSVG(val: string) {
    const avatarPseudoSVG = document.querySelector(
      "#avatar-pseudo-svg textPath"
    ) as SVGTextPathElement | null;
    if (avatarPseudoSVG) avatarPseudoSVG.textContent = val;
  }

  function updateBtnState() {
    envoyerBtn.disabled = !reponseInput.value.trim();
  }

  function isMobile() {
    return /Android|iPhone|iPad|iPod|Opera Mini|IEMobile|WPDesktop/i.test(
      navigator.userAgent
    );
  }

  function connectSocket() {
    let url: string | undefined = undefined;
    if (location.port === "3001") {
      url = `${location.protocol}//${location.hostname}:3000`;
    }
    socket = io(url);
    socket.on("connect", () => {
      console.log("[Participant] Connecté au serveur Socket.io");
    });
  }

  // Initialisation
  updatePseudoSVG(pseudo);

  // Connecter au WebSocket
  connectSocket();

  // Rejoindre la section une fois connecté
  setTimeout(() => {
    if (socket) {
      socket.emit("participant-join", { pseudo, sectionId });
    }
  }, 100);

  // Initialiser le clavier virtuel si nécessaire
  setTimeout(() => {
    reponseInput?.focus();
    const kb = document.getElementById("custom-keyboard");
    if (isMobile()) {
      if (reponseInput && kb) {
        reponseInput.setAttribute("readonly", "readonly");
        kb.style.display = "flex";
        kb.style.flexWrap = "wrap";
        kb.style.justifyContent = "center";
        createVirtualKeyboard({
          input: reponseInput,
          container: kb,
          envoyerBtn,
        });
      }
    } else {
      if (reponseInput) reponseInput.removeAttribute("readonly");
      if (kb) kb.style.display = "none";
    }
  }, 100);

  // Plein écran pour mobile
  if (isMobile()) {
    const el = document.documentElement;
    if (el.requestFullscreen) el.requestFullscreen();
    else if ((el as any).webkitRequestFullscreen)
      (el as any).webkitRequestFullscreen();
    else if ((el as any).msRequestFullscreen) (el as any).msRequestFullscreen();
  }

  // Gestion des événements de réponse
  reponseInput.addEventListener("input", updateBtnState);
  reponseInput.addEventListener("keydown", (e: KeyboardEvent) => {
    if (e.key === "Enter" && !envoyerBtn.disabled) {
      envoyerBtn.click();
    }
  });

  envoyerBtn.addEventListener("click", () => {
    const reponse = reponseInput.value.trim();
    if (!reponse || !socket) return;
    socket.emit("participant-response", {
      pseudo,
      sectionId,
      reponse,
    });
    reponseInput.value = "";
    updateBtnState();
  });

  updateBtnState();
}
