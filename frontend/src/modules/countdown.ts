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
  // Gestion du bouton pause
  let pauseBtn = document.getElementById(
    "pause-countdown-btn"
  ) as HTMLButtonElement | null;
  let isPaused = false;
  if (!pauseBtn) {
    pauseBtn = document.createElement("button");
    pauseBtn.id = "pause-countdown-btn";
    pauseBtn.textContent = "⏸️ Pause";
    pauseBtn.className = "btn btn-cosmique";
    // Place le bouton à côté du bouton retour à l'accueil
    const backBtn = document.getElementById("back-to-accueil-btn");
    if (backBtn && backBtn.parentElement) {
      backBtn.parentElement.insertBefore(pauseBtn, backBtn.nextSibling);
    } else {
      document.body.appendChild(pauseBtn);
    }
  }
  pauseBtn.textContent = "⏸️ Pause";
  isPaused = false;
  pauseBtn.onclick = () => {
    isPaused = !isPaused;
    pauseBtn.textContent = isPaused ? "▶️ Reprendre" : "⏸️ Pause";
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
    if (isPaused) {
      setTimeout(tick, 200); // Vérifie toutes les 200ms si on reprend
      return;
    }
    countdown--;
    if (countdown > 0) {
      if (countdownDiv) {
        countdownDiv.innerHTML = `<span style='color:#9147ff;font-size:0.5em;display:block;margin-bottom:0.2em;'>Blindtest</span>${countdown}`;
      }
      setTimeout(tick, 1000);
    } else if (countdown === 0) {
      if (countdownDiv) {
        countdownDiv.innerHTML = `<span style='color:#9147ff;font-size:0.5em;display:block;margin-bottom:0.2em;'>Blindtest</span><span style='color:#fff;font-size:1.2em;'>Go !</span>`;
      }
      setTimeout(tick, 1000);
    } else {
      if (countdownDiv) countdownDiv.remove();
      if (pauseBtn) pauseBtn.style.display = "none";
      onFinish();
    }
  }
  tick();
}
