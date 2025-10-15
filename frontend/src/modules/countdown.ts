// État global de pause du blindtest
let globalBlindtestPaused = false;
let globalPauseCallbacks: (() => void)[] = [];

/**
 * Gestionnaire de pause globale du blindtest
 */
export function setGlobalBlindtestPause(paused: boolean) {
  globalBlindtestPaused = paused;
  // Notifier tous les callbacks enregistrés
  globalPauseCallbacks.forEach((callback) => callback());

  // Afficher/masquer l'indicateur de pause
  showPauseIndicator(paused);

  // Pause/reprendre les médias audio/vidéo
  const mediaContainer = document.getElementById("blindtest-player");
  if (mediaContainer) {
    const audio = mediaContainer.querySelector("audio");
    const video = mediaContainer.querySelector("video");

    if (audio) {
      if (paused) {
        audio.pause();
      } else {
        audio.play().catch(() => {}); // Ignore les erreurs d'autoplay
      }
    }

    if (video) {
      if (paused) {
        video.pause();
      } else {
        video.play().catch(() => {}); // Ignore les erreurs d'autoplay
      }
    }
  }
}

/**
 * Affiche ou masque l'indicateur de pause
 */
function showPauseIndicator(show: boolean) {
  const indicatorId = "pause-indicator";
  let indicator = document.getElementById(indicatorId);

  if (show) {
    if (!indicator) {
      indicator = document.createElement("div");
      indicator.id = indicatorId;
      indicator.style.cssText = `
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: rgba(0, 0, 0, 0.8);
        color: #65fdfe;
        padding: 20px 40px;
        border-radius: 15px;
        border: 2px solid #65fdfe;
        font-size: 24px;
        font-weight: bold;
        z-index: 10000;
        text-align: center;
        box-shadow: 0 0 30px rgba(101, 253, 254, 0.5);
        animation: pulse 2s infinite;
      `;
      indicator.innerHTML = `
        <div style="font-size: 48px; margin-bottom: 10px;">⏸️</div>
        <div>BLINDTEST EN PAUSE</div>
        <div style="font-size: 16px; margin-top: 10px; opacity: 0.8;">Cliquez sur "▶️ Reprendre" pour continuer</div>
      `;
      document.body.appendChild(indicator);

      // Ajouter l'animation CSS
      const style = document.createElement("style");
      style.textContent = `
        @keyframes pulse {
          0%, 100% { opacity: 0.8; transform: translate(-50%, -50%) scale(1); }
          50% { opacity: 1; transform: translate(-50%, -50%) scale(1.05); }
        }
      `;
      document.head.appendChild(style);
    }
    indicator.style.display = "block";
  } else {
    if (indicator) {
      indicator.style.display = "none";
    }
  }
}

/**
 * Vérifie si le blindtest est en pause globalement
 */
export function isGlobalBlindtestPaused(): boolean {
  return globalBlindtestPaused;
}

/**
 * Ajoute un callback qui sera appelé lors des changements de pause
 */
export function addPauseCallback(callback: () => void) {
  globalPauseCallbacks.push(callback);
}

/**
 * Affiche un compte à rebours stylé Twitch dans le conteneur média.
 * @param seconds Nombre de secondes du compte à rebours
 * @param onFinish Callback à appeler à la fin
 */
export function showBlindtestCountdown(seconds: number, onFinish: () => void) {
  let countdown = seconds;
  const countdownId = "blindtest-countdown";
  let countdownDiv = document.getElementById(countdownId);
  const mediaContainer = document.getElementById("blindtest-player");

  // Gestion du bouton pause global
  let pauseBtn = document.getElementById(
    "pause-countdown-btn"
  ) as HTMLButtonElement | null;

  if (!pauseBtn) {
    pauseBtn = document.createElement("button");
    pauseBtn.id = "pause-countdown-btn";
    pauseBtn.textContent = "⏸️ Pause Blindtest";
    pauseBtn.className = "btn btn-cosmique";
    pauseBtn.style.cssText = `
      position: fixed;
      top: 20px;
      right: 120px;
      z-index: 1001;
      padding: 8px 16px;
      font-size: 14px;
      background: linear-gradient(135deg, #9147ff, #772ce8);
      border: 2px solid #65fdfe;
      color: white;
      border-radius: 8px;
      box-shadow: 0 0 15px rgba(101, 253, 254, 0.5);
      display: block;
    `;

    // Place le bouton à côté du bouton retour à l'accueil
    const backBtn = document.getElementById("back-to-accueil-btn");
    if (backBtn && backBtn.parentElement) {
      backBtn.parentElement.insertBefore(pauseBtn, backBtn.nextSibling);
    } else {
      document.body.appendChild(pauseBtn);
    }
  }
  // Toujours afficher le bouton pause pendant le countdown
  if (pauseBtn) pauseBtn.style.display = "block";

  // Mise à jour du texte selon l'état global
  function updatePauseButtonText() {
    if (pauseBtn) {
      pauseBtn.textContent = globalBlindtestPaused
        ? "▶️ Reprendre Blindtest"
        : "⏸️ Pause Blindtest";
    }
  }

  updatePauseButtonText();

  pauseBtn.onclick = () => {
    setGlobalBlindtestPause(!globalBlindtestPaused);
    updatePauseButtonText();
    console.log(
      `[BLINDTEST] ${
        globalBlindtestPaused ? "Mis en pause" : "Repris"
      } globalement`
    );
  };
  if (!countdownDiv) {
    countdownDiv = document.createElement("div");
    countdownDiv.id = countdownId;
    countdownDiv.className = "blindtest-countdown";
    if (mediaContainer) {
      mediaContainer.appendChild(countdownDiv);
    } else {
      document.body.appendChild(countdownDiv);
    }
  }
  if (countdownDiv) {
    countdownDiv.innerHTML = `<span style='color:#9147ff;font-size:0.5em;display:block;margin-bottom:0.2em;'>Blindtest</span>${countdown}`;
  }
  function tick() {
    if (globalBlindtestPaused) {
      setTimeout(tick, 200); // Vérifie toutes les 200ms si on reprend
      // Toujours afficher le bouton pause pendant la pause
      if (pauseBtn) pauseBtn.style.display = "block";
      return;
    }
    countdown--;
    if (countdown > 0) {
      if (countdownDiv) {
        countdownDiv.innerHTML = `<span style='color:#9147ff;font-size:0.5em;display:block;margin-bottom:0.2em;'>Blindtest</span>${countdown}`;
      }
      if (pauseBtn) pauseBtn.style.display = "block";
      setTimeout(tick, 1000);
    } else if (countdown === 0) {
      if (countdownDiv) {
        countdownDiv.innerHTML = `<span style='color:#9147ff;font-size:0.5em;display:block;margin-bottom:0.2em;'>Blindtest</span><span style='color:#fff;font-size:1.2em;'>Go !</span>`;
      }
      if (pauseBtn) pauseBtn.style.display = "block";
      setTimeout(tick, 1000);
    } else {
      if (countdownDiv) countdownDiv.remove();
      if (pauseBtn) pauseBtn.style.display = "none";
      // Réinitialiser la pause globale à la fin
      globalBlindtestPaused = false;
      onFinish();
    }
  }
  tick();
}
