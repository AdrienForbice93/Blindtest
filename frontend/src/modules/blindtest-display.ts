// Afficheur de blindtest côté frontend - Ne gère QUE l'affichage
import { ws } from "./ws";

interface BlindtestQuestion {
  id?: string;
  answers: string[] | string;
  mediaType: string;
  mediaFile: string;
  poster?: string;
  category?: string;
}

class BlindtestDisplay {
  private sectionId: number;
  private phase: "countdown" | "question" | "answer" | "finished" = "countdown";

  constructor(sectionId: number = 0) {
    this.sectionId = sectionId;
    this.setupEventListeners();
    this.initializeLeaderboard();
  }

  private initializeLeaderboard(): void {
    // Masquer le classement au début (aucun score)
    const leaderboardDiv = document.getElementById("blindtest-leaderboard");
    if (leaderboardDiv) {
      leaderboardDiv.style.display = "none";
    }
  }

  private setupEventListeners(): void {
    console.log(
      `[BlindtestDisplay] Configuration des écouteurs pour section ${this.sectionId}`
    );

    // Écouter les événements du BlindtestManager côté serveur
    ws.on(`blindtest-timer-section-${this.sectionId}`, (data) => {
      console.log(`[BlindtestDisplay] Reçu blindtest-timer:`, data);
      this.updateTimer(data.phase, data.remaining);
    });

    ws.on(`blindtest-question-start-section-${this.sectionId}`, (data) => {
      console.log(`[BlindtestDisplay] Reçu blindtest-question-start:`, data);
      this.showQuestion(data.question, data.index);
    });

    ws.on(`blindtest-answer-reveal-section-${this.sectionId}`, (data) => {
      console.log(`[BlindtestDisplay] Reçu blindtest-answer-reveal:`, data);
      this.showAnswer(data.question, data.winners);
    });

    ws.on(`blindtest-good-answer-section-${this.sectionId}`, (data) => {
      console.log(`[BlindtestDisplay] 🎉 Reçu blindtest-good-answer:`, data);
      console.log(
        `[BlindtestDisplay] 🏆 Affichage notification pour ${data.user}: ${data.answer}`
      );
      this.showCorrectAnswer(data.user, data.answer);
    });

    ws.on(`blindtest-leaderboard-section-${this.sectionId}`, (data) => {
      console.log(`[BlindtestDisplay] Reçu blindtest-leaderboard:`, data);
      this.updateLeaderboard(data.leaderboard);
    });

    ws.on(`blindtest-finished-section-${this.sectionId}`, (data) => {
      console.log(`[BlindtestDisplay] 🏁 RÉCEPTION blindtest-finished:`, data);
      console.log(`[BlindtestDisplay] 📊 Leaderboard reçu:`, data.leaderboard);
      this.showFinalResults(data.leaderboard);
    });

    ws.on(`blindtest-stopped-section-${this.sectionId}`, () => {
      console.log(`[BlindtestDisplay] Reçu blindtest-stopped`);
      this.reset();
    });
  }

  private updateTimer(phase: string, remaining: number): void {
    this.phase = phase as any;
    // Stocker remaining même si pas affiché pour éviter l'erreur lint
    console.log(`[BlindtestDisplay] Timer: ${phase} - ${remaining}s (caché)`);

    // Timer caché temporairement
    const countdownDiv = document.getElementById("blindtest-countdown");
    if (countdownDiv) {
      countdownDiv.style.display = "none"; // Caché
    }
  }

  private showQuestion(question: BlindtestQuestion, index: number): void {
    console.log(
      `[BlindtestDisplay] Affichage question ${index + 1}:`,
      question
    );

    const playerDiv = document.getElementById("blindtest-player");
    if (playerDiv && question) {
      // Correction du chemin média pour HTTP
      let src = question.mediaFile;
      if (typeof src === "string") {
        src = src.replace(/^file:\/\//, "");
        const match = src.replace(/\\/g, "/").match(/extrait\/.*$/);
        if (match) {
          src = "/media/" + match[0];
        }
      }

      // PENDANT LA QUESTION : Afficher SEULEMENT le média, PAS le poster
      let html = "";
      if (question.mediaType === "audio") {
        html = `<audio controls autoplay src='${src}' class="blindtest-media-audio"></audio>`;
      } else if (question.mediaType === "video") {
        html = `<video controls autoplay src='${src}' class="blindtest-media-video"></video>`;
      } else if (question.mediaType === "image") {
        html = `<img src='${src}' alt='Question' class="blindtest-media-image" style='max-width:100%;max-height:40vh;' />`;
      }

      playerDiv.innerHTML = html;
    }

    // Afficher les contrôles pour cette question
    this.showQuestionControls();
  }

  private showAnswer(question: BlindtestQuestion, winners: string[]): void {
    console.log(`[BlindtestDisplay] Affichage réponse:`, question, winners);

    let answers: string[] = [];
    if (Array.isArray(question.answers)) {
      answers = question.answers;
    } else if (typeof question.answers === "string") {
      try {
        const parsed = JSON.parse(question.answers);
        answers = Array.isArray(parsed) ? parsed : [question.answers];
      } catch {
        answers = [question.answers];
      }
    }

    const playerDiv = document.getElementById("blindtest-player");
    if (playerDiv) {
      // PENDANT LA RÉVÉLATION : Afficher le poster + la réponse (comme l'ancien système)
      let html = "";

      if (question.poster) {
        html += `<img src="${question.poster}" class="blindtest-media-poster" />`;
      }

      // Affiche la première réponse avec le style cosmique (comme l'ancien système)
      html += `<div class='text-center mt-3'><span class='blindtest-answer-cosmique'>Réponse : ${answers[0]}</span></div>`;

      // Afficher les gagnants s'il y en a
      if (winners.length > 0) {
        html += `<div class='text-center mt-2'><span style="color: #51cf66;">🎉 Gagnants: ${winners.join(
          ", "
        )}</span></div>`;
      }

      playerDiv.innerHTML = html;
    }
  }

  private showCorrectAnswer(username: string, answer: string): void {
    console.log(`[BlindtestDisplay] ${username} a trouvé: ${answer}`);

    // Afficher une notification
    const notification = document.createElement("div");
    notification.innerHTML = `🎉 ${username} a trouvé: ${answer}`;
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: #51cf66;
      color: white;
      padding: 1em;
      border-radius: 8px;
      z-index: 1000;
      animation: slideIn 0.3s ease-out;
    `;
    document.body.appendChild(notification);

    setTimeout(() => {
      document.body.removeChild(notification);
    }, 3000);
  }

  private updateLeaderboard(leaderboard: { [username: string]: number }): void {
    const leaderboardDiv = document.getElementById("blindtest-leaderboard");
    if (leaderboardDiv) {
      const sortedPlayers = Object.entries(leaderboard)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 10);

      // Si aucun score, masquer complètement le classement
      if (
        sortedPlayers.length === 0 ||
        sortedPlayers.every(([, score]) => score === 0)
      ) {
        leaderboardDiv.style.display = "none";
        return;
      }

      // Afficher le classement s'il y a des scores
      leaderboardDiv.style.display = "block";

      let html = `
        <div class="leaderboard-container">
          <div class="leaderboard-header">
            <span class="leaderboard-title">📊 Classement</span>
          </div>
          <div class="leaderboard-content">
            <ol>`;

      sortedPlayers.forEach(([name, score]) => {
        html += `<li>${name}: ${score} point${score > 1 ? "s" : ""}</li>`;
      });

      html += `
            </ol>
          </div>
        </div>
        <style>
          .leaderboard-container {
            background: rgba(0, 0, 0, 0.3);
            border-radius: 8px;
            overflow: hidden;
            margin: 1em 0;
            border: 1px solid rgba(101, 253, 254, 0.3);
          }
          .leaderboard-header {
            background: rgba(101, 253, 254, 0.1);
            padding: 0.8em 1em;
            color: #65fdfe;
            font-size: 1em;
            font-weight: bold;
            text-align: center;
          }
          .leaderboard-content {
            padding: 1em;
            background: rgba(0, 0, 0, 0.2);
            max-height: 300px;
            overflow-y: auto;
          }
          .leaderboard-content ol {
            margin: 0;
            padding-left: 1.5em;
          }
          .leaderboard-content li {
            margin: 0.5em 0;
            color: #fff;
          }
          .leaderboard-content li:first-child {
            color: #ffd700;
            font-weight: bold;
          }
          .leaderboard-content li:nth-child(2) {
            color: #c0c0c0;
            font-weight: bold;
          }
          .leaderboard-content li:nth-child(3) {
            color: #cd7f32;
            font-weight: bold;
          }
        </style>
      `;

      leaderboardDiv.innerHTML = html;
    }
  }

  private showFinalResults(leaderboard: { [username: string]: number }): void {
    console.log(
      `[BlindtestDisplay] 🏁 showFinalResults appelé avec:`,
      leaderboard
    );
    this.updateLeaderboard(leaderboard);

    const playerDiv = document.getElementById("blindtest-player");
    if (playerDiv) {
      const sortedPlayers = Object.entries(leaderboard)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 5);

      console.log(
        `[BlindtestDisplay] 🏆 Joueurs triés pour podium:`,
        sortedPlayers
      );

      let html = `
        <div class="blindtest-final-results" style="text-align: center; padding: 2em;">
          <h2 style="color: #ffd43b; margin-bottom: 1em;">🏆 Blindtest Terminé ! 🏆</h2>
          
          <div class="podium-container" style="margin: 2em 0;">
            <button id="podium-toggle" class="podium-toggle" onclick="this.parentElement.classList.toggle('collapsed')" 
                    style="background: rgba(255, 212, 59, 0.1); border: 1px solid #ffd43b; color: #ffd43b; padding: 0.8em 1.5em; border-radius: 8px; cursor: pointer; font-size: 1.1em; font-weight: bold; width: 100%; margin-bottom: 1em; display: flex; justify-content: space-between; align-items: center; transition: background 0.2s;">
              <span>🏆 Voir le Podium</span>
              <span class="podium-icon" style="transition: transform 0.3s ease;">▼</span>
            </button>
            
            <div class="podium-content" style="transition: all 0.3s ease; max-height: 400px; overflow: hidden;">
      `;

      if (sortedPlayers.length > 0) {
        html += `<div class="podium-list" style="background: rgba(0, 0, 0, 0.3); border-radius: 8px; padding: 1.5em; margin-top: 1em;">`;

        sortedPlayers.forEach(([name, score], index) => {
          const medals = ["🥇", "🥈", "🥉", "🏅", "🏅"];
          const colors = [
            "#ffd700",
            "#c0c0c0",
            "#cd7f32",
            "#65fdfe",
            "#65fdfe",
          ];
          html += `
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.8em; margin: 0.5em 0; background: rgba(255, 255, 255, 0.05); border-radius: 6px; color: ${
              colors[index]
            }; font-size: 1.1em;">
              <span style="font-weight: bold;">
                ${medals[index]} ${index + 1}. ${name}
              </span>
              <span style="font-weight: bold;">
                ${score} point${score > 1 ? "s" : ""}
              </span>
            </div>
          `;
        });

        html += `</div>`;
      } else {
        html += `<p style="color: #888; font-style: italic; padding: 2em;">Aucun participant n'a marqué de points</p>`;
      }

      html += `
            </div>
            
            <style>
              .podium-toggle:hover {
                background: rgba(255, 212, 59, 0.2) !important;
              }
              .podium-container.collapsed .podium-content {
                max-height: 0;
                overflow: hidden;
              }
              .podium-container.collapsed .podium-icon {
                transform: rotate(-90deg);
              }
            </style>
          </div>
          
          <p style="color: #65fdfe; margin-top: 2em; font-size: 1.1em;">
            Merci d'avoir participé ! 🎵
          </p>
        </div>
      `;

      playerDiv.innerHTML = html;
    }

    console.log(`[BlindtestDisplay] Blindtest terminé`);
  }

  private showQuestionControls(): void {
    // Contrôles cachés temporairement
    const pauseBtn = document.getElementById("pause-countdown-btn");
    if (pauseBtn) {
      pauseBtn.style.display = "none"; // Caché
    }
  }

  // Envoyer une réponse au serveur
  sendAnswer(answer: string): void {
    const pseudo = localStorage.getItem("pseudo");
    if (pseudo && this.phase === "question") {
      ws.emit("blindtest-answer", {
        user: pseudo,
        answer: answer,
        sectionId: this.sectionId,
      });

      // Envoyer aussi un heartbeat pour marquer l'activité
      ws.emit("participant-heartbeat", { pseudo, sectionId: this.sectionId });
    }
  }

  // Réinitialiser l'affichage
  reset(): void {
    this.phase = "countdown";

    const playerDiv = document.getElementById("blindtest-player");
    if (playerDiv) {
      playerDiv.innerHTML = "";
    }

    const countdownDiv = document.getElementById("blindtest-countdown");
    if (countdownDiv) {
      countdownDiv.innerHTML = "";
    }

    const leaderboardDiv = document.getElementById("blindtest-leaderboard");
    if (leaderboardDiv) {
      leaderboardDiv.innerHTML = "";
    }

    console.log(`[BlindtestDisplay] Affichage réinitialisé`);
  }
}

export default BlindtestDisplay;
