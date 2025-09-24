// Animation du fond étoilé (identique à la page principale)
import { initStarBackground } from "./modules/starts-animation";
window.addEventListener("DOMContentLoaded", () => {
  // Affiche le pseudo en arc de cercle autour de l'avatar si déjà défini
  const avatarPseudoSVG = document.querySelector(
    "#avatar-pseudo-svg textPath"
  ) as SVGTextPathElement | null;
  if (avatarPseudoSVG && pseudo) avatarPseudoSVG.textContent = pseudo;
  const canvas = document.getElementById("sky-bg") as HTMLCanvasElement;
  if (canvas) initStarBackground(canvas);
});
// Script TypeScript pour la page /participant (mobile)
import { io, Socket } from "socket.io-client";

import { createVirtualKeyboard } from "./modules/clavier";
// Clavier virtuel mobile (affichage et gestion)
function isMobile() {
  return /Android|iPhone|iPad|iPod|Opera Mini|IEMobile|WPDesktop/i.test(
    navigator.userAgent
  );
}

window.addEventListener("DOMContentLoaded", () => {
  const kb = document.getElementById("custom-keyboard");
  if (isMobile()) {
    if (reponseInput && kb) {
      reponseInput.setAttribute("readonly", "readonly");
      kb.style.display = "flex";
      kb.style.flexWrap = "wrap";
      kb.style.justifyContent = "center";
      createVirtualKeyboard({ input: reponseInput, container: kb, envoyerBtn });
    }
  } else {
    // Sur PC : champ réponse classique, clavier virtuel caché
    if (reponseInput) reponseInput.removeAttribute("readonly");
    if (kb) kb.style.display = "none";
  }
});

const pseudoInput = document.getElementById("pseudo") as HTMLInputElement;
const validerPseudoBtn = document.getElementById(
  "valider-pseudo-btn"
) as HTMLButtonElement;
const reponseInput = document.getElementById("reponse") as HTMLInputElement;
const envoyerBtn = document.getElementById("envoyer-btn") as HTMLButtonElement;
const pseudoGroup = document.getElementById("pseudo-group");
const reponseGroup = document.getElementById("reponse-group");
const avatarContainer = document.getElementById("avatar-container");
const avatarImg = document.getElementById("avatar-img");

let pseudo: string = localStorage.getItem("participant-pseudo") || "";
let pseudoValide = !!pseudo;
let socket: Socket | null = null;

// Met à jour dynamiquement le pseudo en SVG
function updatePseudoSVG(val: string) {
  const avatarPseudoSVG = document.querySelector(
    "#avatar-pseudo-svg textPath"
  ) as SVGTextPathElement | null;
  if (avatarPseudoSVG) avatarPseudoSVG.textContent = val;
}

function updateBtnState() {
  envoyerBtn.disabled = !pseudoValide || !reponseInput.value.trim();
  // Ne pas désactiver pseudoInput ni validerPseudoBtn ici : c'est géré par lockPseudoField
  if (validerPseudoBtn) validerPseudoBtn.disabled = !pseudoInput.value.trim();
  reponseInput.disabled = !pseudoValide;
}

pseudoInput.value = pseudo;
// Met à jour le pseudo SVG à chaque saisie
pseudoInput.addEventListener("input", () => {
  updateBtnState();
  updatePseudoSVG(pseudoInput.value.trim());
});

// Ne pas désactiver le champ pseudo au chargement : il ne sera désactivé que lors d'un blindtest actif

if (validerPseudoBtn) {
  validerPseudoBtn.addEventListener("click", () => {
    const val = pseudoInput.value.trim();
    if (!val) return;
    pseudo = val;
    pseudoValide = true;
    localStorage.setItem("participant-pseudo", pseudo);
    updateBtnState();
    updatePseudoSVG(pseudo); // Met à jour le SVG avec le pseudo validé
    if (!socket) connectSocket();
    // Notifie le backend de la connexion du participant
    socket!.emit("participant-join", { pseudo });
    // Affichage progressif : passe à la partie réponse
    if (pseudoGroup) pseudoGroup.style.display = "none";
    if (reponseGroup) reponseGroup.style.display = "";
    if (avatarContainer) avatarContainer.style.display = "";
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
    // Plein écran sur mobile : on force sur l'élément principal du document
    if (isMobile()) {
      const el = document.documentElement;
      if (el.requestFullscreen) el.requestFullscreen();
      else if ((el as any).webkitRequestFullscreen)
        (el as any).webkitRequestFullscreen();
      else if ((el as any).msRequestFullscreen)
        (el as any).msRequestFullscreen();
    }
  });
}

// Retour à la saisie du pseudo si on clique sur l'avatar
if (avatarImg) {
  avatarImg.addEventListener("click", function () {
    if (pseudoGroup) pseudoGroup.style.display = "";
    if (reponseGroup) reponseGroup.style.display = "none";
    if (avatarContainer) avatarContainer.style.display = "none";
    updatePseudoSVG(""); // Vide le pseudo SVG
    setTimeout(() => {
      pseudoInput?.focus();
      // Cache le clavier virtuel si mobile
      if (isMobile()) {
        const kb = document.getElementById("custom-keyboard");
        if (kb) kb.style.display = "none";
      }
    }, 100);
  });
}

reponseInput.addEventListener("input", updateBtnState);
// Permettre la validation avec Entrée
reponseInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !envoyerBtn.disabled) {
    envoyerBtn.click();
  }
});

// Gestion du verrouillage du pseudo pendant un blindtest
function lockPseudoField(lock: boolean) {
  pseudoInput.disabled = lock;
  if (validerPseudoBtn)
    validerPseudoBtn.disabled = lock || !pseudoInput.value.trim();
}

function connectSocket() {
  // Détection dynamique de l'IP/host pour la connexion Socket.io
  let url: string | undefined = undefined;
  if (location.port === "3001") {
    // En dev, reconstruit l'URL avec le même host mais port 3000
    url = `${location.protocol}//${location.hostname}:3000`;
  }
  socket = io(url);
  socket.on("connect", () => {
    console.log("[Participant] Connecté au serveur Socket.io");
  });
  // Abonnement aux événements de verrouillage du pseudo
  socket.on("blindtest-start", () => {
    lockPseudoField(true);
  });
  socket.on("blindtest-end", () => {
    lockPseudoField(false);
  });
}

envoyerBtn.addEventListener("click", () => {
  const reponse = reponseInput.value.trim();
  if (!pseudoValide || !pseudo || !reponse) return;
  if (!socket) connectSocket();
  socket!.emit("blindtest-answer", { user: pseudo, answer: reponse });
  reponseInput.value = "";
  updateBtnState();
});

// Connexion auto au chargement
connectSocket();
updateBtnState();

// Affichage initial selon présence pseudo
window.addEventListener("DOMContentLoaded", () => {
  if (pseudoValide) {
    if (pseudoGroup) pseudoGroup.style.display = "none";
    if (reponseGroup) reponseGroup.style.display = "";
    if (avatarContainer) avatarContainer.style.display = "";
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
  } else {
    if (pseudoGroup) pseudoGroup.style.display = "";
    if (reponseGroup) reponseGroup.style.display = "none";
    if (avatarContainer) avatarContainer.style.display = "none";
    const kb = document.getElementById("custom-keyboard");
    if (kb) kb.style.display = "none";
    if (reponseInput) reponseInput.removeAttribute("readonly");
  }
});
