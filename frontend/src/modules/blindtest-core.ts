// BlindtestCore : gestion complète du blindtest (préchargement, séquence, points, relance)

import { isGlobalBlindtestPaused, addPauseCallback } from "./countdown.js";

// On adapte BlindtestItem pour supporter plusieurs réponses possibles
export type BlindtestItem = {
  type: "audio" | "image" | "video";
  src: string;
  answers: string[];
  category?: string;
  poster?: string;
};

export type Leaderboard = Record<string, number>;

export class BlindtestCore {
  questionPromises: Promise<BlindtestItem>[] = [];

  playlist: BlindtestItem[] = [];
  leaderboard: Leaderboard = {};
  currentIndex = 0;
  currentWinners: string[] = [];
  isAnswerRevealed = false;
  timers: number[] = [];
  hasStarted = false;
  sectionId: number = 0; // ID de la section pour les événements WebSocket isolés
  sendWebSocketEvents: boolean = true; // Contrôle l'envoi d'événements WebSocket

  constructor(sectionId: number = 0, sendWebSocketEvents: boolean = true) {
    this.sectionId = sectionId;
    this.sendWebSocketEvents = sendWebSocketEvents;
  }

  /**
   * Timer qui respecte la pause globale du blindtest
   */
  private pausableTimeout(callback: () => void, delay: number): number {
    let remainingTime = delay;
    let startTime = Date.now();
    let timeoutId: number;
    let pauseStart: number | null = null;

    const tick = () => {
      if (isGlobalBlindtestPaused()) {
        // En pause, mémoriser le moment d'entrée en pause
        if (pauseStart === null) pauseStart = Date.now();
        timeoutId = window.setTimeout(tick, 200);
        return;
      }
      // Si on sort de pause, ajuster startTime pour ne pas décrémenter le temps restant
      if (pauseStart !== null) {
        const pauseDuration = Date.now() - pauseStart;
        startTime += pauseDuration;
        pauseStart = null;
      }
      // Calculer le temps écoulé depuis le dernier tick
      const now = Date.now();
      const elapsed = now - startTime;
      remainingTime -= elapsed;
      startTime = now;

      if (remainingTime <= 0) {
        callback();
      } else {
        timeoutId = window.setTimeout(tick, Math.min(remainingTime, 1000));
      }
    };

    timeoutId = window.setTimeout(tick, Math.min(remainingTime, 1000));
    return timeoutId;
  }

  preloadQuestionsAsync(count: number): Promise<BlindtestItem>[] {
    console.log(
      "[Blindtest] Début du préchargement asynchrone des questions..."
    );
    const promises: Promise<BlindtestItem>[] = [];
    for (let i = 0; i < count; i++) {
      promises.push(
        new Promise(async (resolve) => {
          let tries = 0;
          while (tries < 10) {
            try {
              const res = await fetch("/api/blindtest/random");
              const q = await res.json();
              // On tente tous les youtubeLinks de la question
              let mediaOk = false;
              let media = null;
              let youtubeLinks: string[] = [];
              try {
                youtubeLinks = Array.isArray(q.youtubeLinks)
                  ? q.youtubeLinks
                  : JSON.parse(q.youtubeLinks || "[]");
              } catch {}
              // Mélange aléatoire des liens
              if (youtubeLinks.length > 1) {
                for (let i = youtubeLinks.length - 1; i > 0; i--) {
                  const j = Math.floor(Math.random() * (i + 1));
                  [youtubeLinks[i], youtubeLinks[j]] = [
                    youtubeLinks[j],
                    youtubeLinks[i],
                  ];
                }
              }
              if (youtubeLinks.length > 0) {
                for (const yt of youtubeLinks) {
                  try {
                    const mediaRes = await fetch(
                      `/api/blindtest/media/${q.id}?yt=${encodeURIComponent(
                        yt
                      )}`
                    );
                    media = await mediaRes.json();
                    if (media && media.url) {
                      mediaOk = true;
                      break;
                    }
                  } catch (err) {
                    console.error(err);
                  }
                }
              } else {
                // fallback : on tente le média par défaut
                try {
                  const mediaRes = await fetch(`/api/blindtest/media/${q.id}`);
                  media = await mediaRes.json();
                  if (media && media.url) mediaOk = true;
                } catch (err) {
                  console.error(err);
                }
              }
              // On récupère answers comme tableau (compatibilité ancienne structure)
              let answers: string[] = [];
              if (Array.isArray(q.answers)) {
                answers = q.answers;
              } else if (typeof q.answer === "string") {
                answers = [q.answer];
              } else if (typeof q.answers === "string") {
                try {
                  answers = JSON.parse(q.answers);
                } catch {
                  answers = [q.answers];
                }
              }
              const poster = q.poster || (media && media.poster) || "";
              if (!answers.length || !poster || !mediaOk) {
                console.log(
                  `[Blindtest] Question ignorée (incomplète ou aucun média valide): id=${q.id}, answers=${answers}, poster=${poster}`
                );
                tries++;
                continue;
              }
              const item: BlindtestItem = {
                type: media.type,
                src: media.url,
                answers,
                category: q.category,
                poster,
              };
              console.log(
                `[Blindtest] Question préchargée: id=${q.id}, type=${media.type}, url=${media.url}, answers=${answers}, poster=${poster}`
              );
              resolve(item);
              return;
            } catch (e) {
              tries++;
            }
          }
          // Si on n'a pas réussi après 10 essais, on met un placeholder
          resolve({ type: "image", src: "", answers: [], poster: "" });
        })
      );
    }
    return promises;
  }

  /**
   * Lance un blindtest à partir d'un tableau de questions préparées (mode blindtest préparé)
   * ou d'un nombre (mode random classique).
   */
  startBlindtest(
    questionsOrCount: BlindtestItem[] | number,
    onFinish: () => void
  ) {
    this.reset();
    const player = document.getElementById("blindtest-player");
    if (Array.isArray(questionsOrCount)) {
      // Mode blindtest préparé : on utilise directement le tableau
      console.log(
        "[BlindtestCore.startBlindtest] Appel avec :",
        questionsOrCount
      );
      // Vérification du contenu du tableau de questions
      console.log(
        "[BlindtestCore.startBlindtest] Tableau complet:",
        questionsOrCount
      );
      for (let i = 0; i < questionsOrCount.length; i++) {
        if (!questionsOrCount[i]) {
          console.warn(
            `[BlindtestCore.startBlindtest] Question undefined à l'index ${i}`
          );
        }
      }
      this.playlist = questionsOrCount;
      this.hasStarted = true;
      if (player) player.innerHTML = "";
      this.currentIndex = 0;
      this.leaderboard = {};
      this.questionPromises = questionsOrCount.map((q) => Promise.resolve(q));
      console.log(
        "[BlindtestCore.startBlindtest] questionPromises:",
        this.questionPromises
      );
      console.log(
        "[BlindtestCore.startBlindtest] Playlist initialisée, lancement playNextQuestion"
      );
      this.playNextQuestion(this.playlist.length, onFinish);
    } else {
      // Mode random classique (préchargement asynchrone)
      const count = questionsOrCount;
      console.log(
        "[Blindtest] Lancement du blindtest : préchargement asynchrone des questions..."
      );
      if (player)
        player.innerHTML = `<div class='text-center my-5'><div class='spinner-border text-warning' role='status'></div><div class='mt-3'>Préchargement des questions...</div></div>`;
      this.playlist = new Array(count).fill(null);
      this.questionPromises = this.preloadQuestionsAsync(count);
      this.hasStarted = false;
      this.timers.push(
        window.setTimeout(() => {
          this.currentIndex = 0;
          this.leaderboard = {};
          this.hasStarted = true;
          if (player) player.innerHTML = "";
          console.log(
            "[Blindtest] Timer 30s écoulé, démarrage du blindtest même si toutes les questions ne sont pas prêtes."
          );
          this.playNextQuestion(count, onFinish);
        }, 30000)
      );
    }
  }

  async playNextQuestion(count: number, onFinish: () => void) {
    console.log(
      `[BlindtestCore.playNextQuestion] APPELÉE - Section ${this.sectionId}, Index ${this.currentIndex}/${count}`
    );
    if (this.currentIndex >= count) {
      this.showWinner(onFinish);
      return;
    }
    this.isAnswerRevealed = false;
    this.currentWinners = [];
    // Attendre que la question soit préchargée
    const player = document.getElementById("blindtest-player");
    const item = await this.questionPromises[this.currentIndex];
    console.log(
      `[BlindtestCore.playNextQuestion] item à l'index ${this.currentIndex}:`,
      item
    );
    if (!item || !item.src || !item.answers || !item.answers.length) {
      console.warn(
        `[BlindtestCore.playNextQuestion] Question invalide à l'index ${this.currentIndex}:`,
        item
      );
      if (player)
        player.innerHTML = `<div class='alert alert-danger text-center my-5'>Impossible de précharger la question ${
          this.currentIndex + 1
        }.\nEssayez de relancer le blindtest.</div>`;
      return;
    }
    this.playlist[this.currentIndex] = item;
    this.showQuestion();
    console.log(
      `[Blindtest] Timer de 30s lancé pour répondre à la question ${
        this.currentIndex + 1
      }.`
    );
    // 30s pour répondre (avec gestion de la pause)
    this.timers.push(
      this.pausableTimeout(() => {
        this.revealAnswer();
        console.log(
          `[Blindtest] Fin des 30s, affichage du poster/réponse pour 10s (question ${
            this.currentIndex + 1
          }).`
        );
        // 10s d'affichage du poster (avec gestion de la pause)
        this.timers.push(
          this.pausableTimeout(() => {
            this.currentIndex++;
            console.log(
              `[Blindtest] 10s écoulées, passage à la question suivante (${
                this.currentIndex + 1
              }).`
            );
            this.playNextQuestion(count, onFinish);
          }, 10000)
        );
      }, 30000)
    );
  }

  showQuestion() {
    const item = this.playlist[this.currentIndex];
    const player = document.getElementById("blindtest-player");
    console.log(
      `[BlindtestCore.showQuestion] APPELÉE - Section ${this.sectionId}, Index ${this.currentIndex}, Item:`,
      item?.answers
    );
    console.log("[BlindtestCore.showQuestion] player:", player);

    // Synchronisation backend : déverrouille le blindtest côté serveur SEULEMENT si autorisé
    if (this.sendWebSocketEvents) {
      try {
        import("./ws").then(({ ws }) => {
          if (this.sectionId === 0) {
            // Section par défaut - événements globaux pour rétrocompatibilité
            ws.emit("blindtest-unlock");
            ws.emit("blindtest-current-question", {
              index: this.currentIndex,
              type: item.type,
              answers: item.answers,
              category: item.category,
            });
          } else {
            // Section spécifique - événements isolés
            ws.emit("blindtest-unlock-section", { sectionId: this.sectionId });
            ws.emit("blindtest-current-question", {
              index: this.currentIndex,
              type: item.type,
              answers: item.answers,
              category: item.category,
              sectionId: this.sectionId,
            });
          }
        });
      } catch (e) {
        console.warn(
          "[BlindtestCore] Impossible d'émettre la question courante au backend:",
          e
        );
      }
    } else {
      console.log(
        `[BlindtestCore.showQuestion] Événements WebSocket désactivés pour cette instance (section ${this.sectionId})`
      );
    }
    if (!item || !player) {
      console.warn("[BlindtestCore.showQuestion] Pas d'item ou de player DOM");
      return;
    }
    // Gestion de la musique d'ambiance : pause si audio, play sinon
    const ambianceAudio = document.getElementById(
      "ambiance-audio"
    ) as HTMLAudioElement | null;
    if (ambianceAudio) {
      if (item.type === "audio") {
        ambianceAudio.pause();
      } else {
        // Ne relance que si elle n'est pas déjà en lecture
        if (ambianceAudio.paused) {
          ambianceAudio.play().catch(() => {});
        }
      }
    }
    if (item.type === "image") {
      player.innerHTML = `<img src="${item.src}" class="blindtest-media-image" />`;
    } else if (item.type === "audio") {
      player.innerHTML = `<audio controls autoplay src="${item.src}" class="blindtest-media-audio"></audio>`;

      // Ajouter la gestion de la pause globale pour l'audio
      setTimeout(() => {
        const audio = player.querySelector("audio") as HTMLAudioElement;
        if (audio) {
          const handlePause = () => {
            if (isGlobalBlindtestPaused()) {
              audio.pause();
            } else {
              audio.play().catch(() => {}); // Ignore les erreurs d'autoplay
            }
          };

          // Écouter les changements de pause globale
          addPauseCallback(handlePause);

          // Appliquer l'état actuel
          if (isGlobalBlindtestPaused()) {
            audio.pause();
          }
        }
      }, 100);
    } else if (item.type === "video") {
      player.innerHTML = `<video controls autoplay src="${item.src}" class="blindtest-media-video"></video>`;

      // Ajouter la gestion de la pause globale pour la vidéo
      setTimeout(() => {
        const video = player.querySelector("video") as HTMLVideoElement;
        if (video) {
          const handlePause = () => {
            if (isGlobalBlindtestPaused()) {
              video.pause();
            } else {
              video.play().catch(() => {}); // Ignore les erreurs d'autoplay
            }
          };

          // Écouter les changements de pause globale
          addPauseCallback(handlePause);

          // Appliquer l'état actuel
          if (isGlobalBlindtestPaused()) {
            video.pause();
          }
        }
      }, 100);
    }
    console.log("[BlindtestCore.showQuestion] HTML généré:", player.innerHTML);
  }

  revealAnswer() {
    const item = this.playlist[this.currentIndex];
    const player = document.getElementById("blindtest-player");
    this.isAnswerRevealed = true; // Bloque toute réponse dès l'appel, même si item ou player est manquant
    // Synchronisation backend : verrouille le blindtest côté serveur APRÈS 8 secondes (décalage live)
    setTimeout(() => {
      try {
        import("./ws").then(({ ws }) => {
          const eventName =
            this.sectionId === 0
              ? "blindtest-lock"
              : `blindtest-lock-section-${this.sectionId}`;
          ws.emit(eventName);
        });
      } catch (e) {
        console.warn("[BlindtestCore] Impossible d'émettre blindtest-lock:", e);
      }
    }, 4000);
    if (!item || !player) return;
    let html = "";
    if (item.poster) {
      html += `<img src="${item.poster}" class="blindtest-media-poster" />`;
    }
    // Affiche uniquement la première réponse avec le style cosmique
    html += `<div class='text-center mt-3'><span class='blindtest-answer-cosmique'>Réponse : ${item.answers[0]}</span></div>`;
    player.innerHTML = html;
  }

  handleAnswer(user: string, answer: string) {
    // Log pour debug du blocage des réponses
    console.log(
      `[DEBUG][handleAnswer] user=${user}, answer='${answer}', isAnswerRevealed=`,
      this.isAnswerRevealed
    );
    if (!this.hasStarted) {
      console.warn(
        `[Blindtest] Réponse ignorée : le blindtest n'a pas commencé.`
      );
      return;
    }
    if (this.isAnswerRevealed) {
      console.warn(
        `[Blindtest] Réponse ignorée : trop tard, la réponse a déjà été révélée (isAnswerRevealed = true)`
      );
      return;
    }
    const item = this.playlist[this.currentIndex];
    if (!item) return;
    // Vérifie si la réponse correspond à l'une des réponses possibles (insensible à la casse et aux espaces)
    const normalized = answer.trim().toLowerCase();
    const isCorrect = item.answers.some(
      (ans) => normalized === ans.trim().toLowerCase()
    );
    if (isCorrect) {
      if (this.currentWinners.includes(user)) return;
      let points = 1;
      if (this.currentWinners.length === 0) points = 5;
      else if (this.currentWinners.length === 1) points = 4;
      else if (this.currentWinners.length === 2) points = 3;
      else if (this.currentWinners.length === 3) points = 2;
      else if (this.currentWinners.length === 4) points = 1;
      else return;
      this.leaderboard[user] = (this.leaderboard[user] || 0) + points;
      this.currentWinners.push(user);
      this.updateLeaderboard();
    }
  }

  showWinner(onFinish: () => void) {
    const player = document.getElementById("blindtest-player");
    const classement = Object.entries(this.leaderboard).sort(
      (a, b) => b[1] - a[1]
    );
    let html = "";
    if (classement.length > 0) {
      html = `<div class='text-center mt-4'><span class='badge bg-warning fs-3'>🏆 Grand gagnant : ${classement[0][0]} (${classement[0][1]} pts)</span></div>`;
      html += `<div class='mt-4'><h5>Classement complet :</h5>`;
      html += classement
        .map(
          ([user, score], i) =>
            `<div class='d-flex justify-content-between px-2 py-1${
              i === 0 ? " fw-bold text-warning" : ""
            }'><span>${i + 1}. ${user}</span><span>${score} pts</span></div>`
        )
        .join("");
      html += `</div>`;
    } else {
      html = `<div class='text-center mt-4'><span class='badge bg-secondary fs-4'>Aucun gagnant pour ce blindtest</span></div>`;
    }
    if (player) player.innerHTML = html;
    console.log(
      "[Blindtest] Affichage du gagnant/leaderboard pour 30 secondes."
    );
    // 30 secondes d'affichage puis callback relance
    this.timers.push(
      window.setTimeout(() => {
        // Efface le gagnant avant de relancer
        if (player) player.innerHTML = "";
        console.log(
          "[Blindtest] Préchargement pour le prochain blindtest relancé automatiquement."
        );
        onFinish();
      }, 30000)
    );
  }

  updateLeaderboard() {
    // Affiche uniquement le top 5
    const classement = Object.entries(this.leaderboard)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    const html = classement.length
      ? classement
          .map(
            ([user, score], i) =>
              `<div class='d-flex justify-content-between px-2 py-1${
                i === 0 ? " fw-bold text-warning" : ""
              }'><span>${i + 1}. ${user}</span><span>${score} pts</span></div>`
          )
          .join("")
      : "<div class='text-muted text-center'>Aucun point pour l'instant</div>";
    const leaderboard = document.getElementById("blindtest-leaderboard");
    if (leaderboard) leaderboard.innerHTML = html;
  }

  reset() {
    this.timers.forEach((t) => clearTimeout(t));
    this.timers = [];
    this.playlist = [];
    this.leaderboard = {};
    this.currentIndex = 0;
    this.currentWinners = [];
    this.isAnswerRevealed = false;
    this.hasStarted = false;
    // Vide le leaderboard du DOM
    const leaderboard = document.getElementById("blindtest-leaderboard");
    if (leaderboard) leaderboard.innerHTML = "";
  }
}
