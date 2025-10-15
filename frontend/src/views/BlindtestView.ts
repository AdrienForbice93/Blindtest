// Vue Blindtest refactorisée - Utilise BlindtestDisplay pour affichage seulement
import { ws } from "../modules/ws";
import BlindtestDisplay from "../modules/blindtest-display";

export function renderBlindtest() {
  // Variables pour la gestion de l'affichage
  let blindtestDisplay: BlindtestDisplay | null = null;

  // Synchronisation du timer et de la pause globale (rétrocompatibilité)
  ws.on("blindtest-timer", ({ phase, remaining, paused, question }) => {
    // Affichage piloté par la phase et l'index reçus du backend
    const countdownDiv = document.getElementById("blindtest-countdown");
    if (phase === "countdown" && countdownDiv) {
      countdownDiv.innerHTML = `<span style='color:#9147ff;font-size:0.5em;display:block;margin-bottom:0.2em;'>Blindtest</span>${remaining}`;
    } else if (countdownDiv) {
      countdownDiv.innerHTML = "";
    }
    // Affichage de la question synchronisée
    const playerDiv = document.getElementById("blindtest-player");
    if (playerDiv && question) {
      // Affiche le média et les infos de la question courante
      let html = "";
      if (question.type === "audio") {
        html = `<audio src='${question.src}' controls autoplay></audio>`;
      } else if (question.type === "video") {
        html = `<video src='${question.src}' controls autoplay poster='${
          question.poster || ""
        }'></video>`;
      } else if (question.type === "image") {
        html = `<img src='${question.src}' alt='Question' style='max-width:100%;max-height:40vh;' />`;
      }
      playerDiv.innerHTML = html;
    }
    // Pause globale synchronisée
    import("../modules/countdown").then(({ setGlobalBlindtestPause }) => {
      setGlobalBlindtestPause(paused);
    });
  });

  const app = document.getElementById("app");
  if (!app) return;

  app.innerHTML = `
    <div id="blindtest-section" class="active">
      <div id="countdown" class="countdown" style="display:none;"></div>
      <div id="blindtest-countdown" class="blindtest-countdown" style="display:none;"></div>
      
      <!-- Disposition en 3 colonnes équilibrées sur toute la largeur -->
      <div class="blindtest-container" style="
        display: flex; 
        width: 100vw; 
        height: calc(100vh - 120px);
        gap: 1em; 
        padding: 1em;
        box-sizing: border-box;
        align-items: flex-start;
      ">
        <!-- Interface de participation à gauche (1/3 de l'écran) -->
        <div id="participant-interface" class="glass participant-container" style="
          flex: 1; 
          width: 33.33%;
          margin: 0;
          height: fit-content;
        ">
          <div class="participant-input-group" id="reponse-group" style="display: none">
            <label for="reponse">Votre réponse</label>
            <div style="display: flex; gap: 0.5em; flex-direction: column;">
              <input type="text" id="reponse" maxlength="100" placeholder="Tapez votre réponse ici" autocomplete="off" inputmode="none" readonly />
              <button id="envoyer-btn" disabled>Envoyer</button>
            </div>
            <div id="custom-keyboard" style="display: none; margin-top: 1em"></div>
          </div>
          <div id="participant-status" class="text-center" style="margin-top: 1em; color: #65fdfe;">
            <span id="participant-pseudo"></span>
            <div id="participant-score" style="margin-top: 0.5em; font-weight: bold;"></div>
          </div>
        </div>
        
        <!-- Lecteur média au centre (1/3 de l'écran) -->
        <div id="blindtest-player" class="blindtest-player" style="
          flex: 1; 
          width: 33.33%;
          display: flex;
          justify-content: center;
          align-items: center;
          min-height: 300px;
        "></div>
        
        <!-- Classement à droite (1/3 de l'écran) -->
        <div id="blindtest-leaderboard" class="blindtest-leaderboard" style="
          flex: 1; 
          width: 33.33%;
          margin: 0;
          height: fit-content;
        "></div>
      </div>
      
      <button id="pause-countdown-btn" class="pause-btn" style="display:none;">⏸️ Pause Blindtest</button>
    </div>
  `;

  // Réinitialisation locale à chaque affichage de section
  let blindtestRunning = false;

  // Détecte l'URL /blindtest/:sectionId
  const match = window.location.pathname.match(/^\/blindtest\/(\w+)/);
  const sectionId = match ? match[1] : "0"; // Section par défaut si pas de match
  const sectionIdNumber = parseInt(sectionId, 10);

  let apiUrl = "/api/blindtest/status";
  if (match) {
    apiUrl = `/api/blindtest/section/${sectionId}/status`;
    // Demande le pseudo si non présent en localStorage
    let pseudo = localStorage.getItem("pseudo");
    if (!pseudo) {
      pseudo = prompt("Entrez votre pseudo pour participer à la section :");
      if (pseudo) localStorage.setItem("pseudo", pseudo);
    }
    if (pseudo) {
      fetch(`/api/blindtest/section/${sectionId}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pseudo }),
      })
        .then((r) => r.json())
        .then(() => {
          fetch(apiUrl)
            .then((r) => (r.ok ? r.json() : { running: false, questions: [] }))
            .then((data) => {
              initializeBlindtest(data);
            });
        });
    } else {
      if (app) {
        app.innerHTML = `<div class='glass text-center' style='padding:4em 2em;max-width:600px;margin:4em auto;'><h2>Vous devez entrer un pseudo pour participer au blindtest de cette section.</h2></div>`;
      }
      return;
    }
  } else {
    fetch(apiUrl)
      .then((r) => (r.ok ? r.json() : { running: false, questions: [] }))
      .then((data) => {
        initializeBlindtest(data);
      });
  }

  // Créer l'instance d'affichage pour cette section
  blindtestDisplay = new BlindtestDisplay(sectionIdNumber);

  // Système de heartbeat pour indiquer que le participant est toujours actif
  const pseudo = localStorage.getItem("pseudo");
  if (pseudo) {
    // Envoyer un heartbeat immédiatement
    ws.emit("participant-heartbeat", { pseudo, sectionId: sectionIdNumber });

    // Puis envoyer un heartbeat toutes les 30 secondes
    setInterval(() => {
      ws.emit("participant-heartbeat", { pseudo, sectionId: sectionIdNumber });
    }, 30000);
  }

  // Synchronisation WebSocket : écoute l'événement spécifique à la section
  if (match) {
    ws.on(`blindtest-status-section-${sectionId}`, (data) => {
      initializeBlindtest(data);
    });

    // Écouter la fermeture de section
    ws.on(`section-closed-${sectionId}`, () => {
      if (app) {
        app.innerHTML = `
          <div class="glass text-center" style="padding: 4em 2em; margin: 4em auto; max-width: 600px;">
            <h1 class="twitch-font" style="font-size: 2.5em; color: #ff6b6b;">Section fermée</h1>
            <p class="mb-4" style="font-size: 1.2em; color: #fff;">Cette section a été fermée car aucun participant n'était actif.<br>Retournez à l'accueil pour rejoindre une autre section.</p>
          </div>
        `;
      }
    });
  }

  function initializeBlindtest(data: any) {
    const { running, isManaged } = data;

    if (!running) {
      if (app) {
        app.innerHTML = `
          <div class="glass text-center" style="padding: 4em 2em; margin: 4em auto; max-width: 600px;">
            <h1 class="twitch-font" style="font-size: 2.5em; color: #65fdfe;">Aucun blindtest en cours</h1>
            <p class="mb-4" style="font-size: 1.2em; color: #fff;">Le maître du jeu n'a pas encore lancé de blindtest.<br>Revenez plus tard ou consultez le calendrier des sessions.</p>
          </div>
        `;
      }
      blindtestRunning = false;
      if (blindtestDisplay) {
        blindtestDisplay.reset();
      }
      return;
    }

    blindtestRunning = true;

    if (isManaged) {
      // Le blindtest est géré par BlindtestManager côté serveur
      console.log(
        `[BlindtestView] Section ${sectionIdNumber}: Blindtest géré côté serveur`
      );

      // Afficher les contrôles de base (cachés pour l'instant)
      const pauseBtn = document.getElementById("pause-countdown-btn");
      if (pauseBtn) {
        pauseBtn.style.display = "none"; // Caché temporairement
        // pauseBtn.textContent = "⏸️ Pause Blindtest";
        // pauseBtn.onclick = () => {
        //   ws.emit("blindtest-set-pause", {
        //     paused: true,
        //     sectionId: sectionIdNumber,
        //   });
        // };
      }

      // L'affichage sera géré automatiquement par BlindtestDisplay qui écoute les événements du serveur
    } else {
      // Fallback vers l'ancien système (pour rétrocompatibilité)
      console.log(
        `[BlindtestView] Section ${sectionIdNumber}: Fallback vers ancien système`
      );
      if (app) {
        app.innerHTML += `<div class='text-center mt-4'><p style="color: orange;">⚠️ Mode de compatibilité - Rechargez la page si le blindtest ne démarre pas</p></div>`;
      }
    }

    // Écouter les réponses des participants (commun aux deux modes)
    setupAnswerHandling();
  }

  function setupAnswerHandling() {
    const reponseInput = document.getElementById("reponse") as HTMLInputElement;
    const envoyerBtn = document.getElementById(
      "envoyer-btn"
    ) as HTMLButtonElement;
    const reponseGroup = document.getElementById(
      "reponse-group"
    ) as HTMLDivElement;
    const participantPseudo = document.getElementById(
      "participant-pseudo"
    ) as HTMLSpanElement;
    const participantScore = document.getElementById(
      "participant-score"
    ) as HTMLSpanElement;

    if (!reponseInput || !envoyerBtn || !reponseGroup) return;

    const pseudo = localStorage.getItem("pseudo");
    if (pseudo && participantPseudo) {
      participantPseudo.textContent = `Joueur: ${pseudo}`;
    }

    // Fonction pour mettre à jour l'état du bouton
    function updateBtnState() {
      envoyerBtn.disabled = !reponseInput.value.trim() || !blindtestRunning;
    }

    // Événements pour la saisie de réponse
    reponseInput.addEventListener("input", updateBtnState);

    reponseInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !envoyerBtn.disabled) {
        envoyerBtn.click();
      }
    });

    // Envoi de la réponse
    envoyerBtn.addEventListener("click", () => {
      const reponse = reponseInput.value.trim();
      if (!reponse || !pseudo || !blindtestRunning) {
        console.log(
          `[BlindtestView] ERREUR - Envoi impossible: reponse="${reponse}", pseudo="${pseudo}", blindtestRunning=${blindtestRunning}`
        );
        return;
      }

      console.log(
        `[BlindtestView] 📤 ENVOI REPONSE - Joueur: ${pseudo}, Réponse: "${reponse}", Section: ${sectionIdNumber}`
      );

      // Envoyer via WebSocket
      ws.emit("blindtest-answer", {
        user: pseudo,
        answer: reponse,
        sectionId: sectionIdNumber,
      });

      reponseInput.value = "";
      updateBtnState();
      console.log(`[BlindtestView] ✅ Réponse envoyée avec succès`);
    });

    // Afficher/masquer l'interface selon l'état du blindtest
    ws.on(`blindtest-question-start-section-${sectionIdNumber}`, () => {
      if (reponseGroup) reponseGroup.style.display = "block";
      if (reponseInput) {
        reponseInput.removeAttribute("readonly");
        reponseInput.focus();
      }
      updateBtnState();
    });

    ws.on(`blindtest-answer-reveal-section-${sectionIdNumber}`, () => {
      if (reponseGroup) reponseGroup.style.display = "none";
      if (reponseInput) reponseInput.setAttribute("readonly", "readonly");
    });

    // Gérer les scores des participants
    ws.on(`blindtest-leaderboard-section-${sectionIdNumber}`, (data) => {
      console.log(
        `[BlindtestView] 📊 LEADERBOARD REÇU pour section ${sectionIdNumber}:`,
        data
      );
      if (participantScore && data.leaderboard && pseudo) {
        const playerData = data.leaderboard.find((p: any) => p.user === pseudo);
        if (playerData) {
          console.log(
            `[BlindtestView] 🎯 MON SCORE - Joueur: ${pseudo}, Score: ${playerData.score} points`
          );
          participantScore.textContent = `Score: ${playerData.score} points`;
        } else {
          console.log(
            `[BlindtestView] ❌ Joueur ${pseudo} non trouvé dans leaderboard:`,
            Object.keys(data.leaderboard)
          );
        }
      }
    });

    // Écouter les bonnes réponses
    ws.on(`blindtest-good-answer-section-${sectionIdNumber}`, (data) => {
      console.log(
        `[BlindtestView] 🎉 BONNE RÉPONSE - Joueur: ${data.user}, Réponse: "${data.answer}"`
      );
      if (data.user === pseudo) {
        console.log(`[BlindtestView] 🏆 C'EST MOI QUI AI TROUVÉ !`);
      }
    });

    // Écouter les points attribués
    ws.on(`blindtest-points-section-${sectionIdNumber}`, (data) => {
      console.log(
        `[BlindtestView] 💰 POINTS ATTRIBUÉS - Joueur: ${data.user}, Points: ${data.points}`
      );
      if (data.user === pseudo) {
        console.log(`[BlindtestView] 🎊 J'AI GAGNÉ ${data.points} POINTS !`);
      }
    });

    // Initialiser l'état
    updateBtnState();
  }
}
