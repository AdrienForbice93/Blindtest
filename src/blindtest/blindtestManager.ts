// Gestionnaire de blindtest côté serveur pour synchronisation multi-participants
import type { Server as SocketIOServer } from "socket.io";
import {
  resetCurrentWinners,
  resetSectionLeaderboard,
  getSectionLeaderboard,
} from "../server.js";

interface BlindtestQuestion {
  id?: string;
  answers: string[] | string;
  mediaType: string;
  mediaFile: string;
  poster?: string;
  category?: string;
}

interface BlindtestState {
  isRunning: boolean;
  questions: BlindtestQuestion[];
  currentIndex: number;
  phase: "countdown" | "question" | "answer" | "finished";
  timer: number; // Temps restant en secondes
  startedAt: number;
  leaderboard: { [username: string]: number };
  answers: string[];
  currentWinners: string[];
}

class BlindtestManager {
  private sectionStates = new Map<number, BlindtestState>();
  private timers = new Map<number, NodeJS.Timeout>();
  private io: SocketIOServer;

  constructor(io: SocketIOServer) {
    this.io = io;
  }

  // Démarrer un blindtest pour une section
  startBlindtest(sectionId: number, questions: BlindtestQuestion[]): boolean {
    if (
      this.sectionStates.has(sectionId) &&
      this.sectionStates.get(sectionId)!.isRunning
    ) {
      console.log(
        `[BlindtestManager] Section ${sectionId} a déjà un blindtest en cours`
      );
      return false;
    }

    // Réinitialiser le leaderboard pour le nouveau blindtest
    resetSectionLeaderboard(sectionId);

    const state: BlindtestState = {
      isRunning: true,
      questions,
      currentIndex: 0,
      phase: "countdown",
      timer: 5, // 5 secondes de countdown
      startedAt: Date.now(),
      leaderboard: {},
      answers: [],
      currentWinners: [],
    };

    this.sectionStates.set(sectionId, state);
    this.startCountdown(sectionId);

    console.log(
      `[BlindtestManager] Blindtest démarré pour section ${sectionId} avec ${questions.length} questions`
    );
    return true;
  }

  // Obtenir l'état d'une section
  getState(sectionId: number): BlindtestState | null {
    return this.sectionStates.get(sectionId) || null;
  }

  // Arrêter un blindtest
  stopBlindtest(sectionId: number): void {
    const timer = this.timers.get(sectionId);
    if (timer) {
      clearInterval(timer);
      this.timers.delete(sectionId);
    }

    if (this.sectionStates.has(sectionId)) {
      const state = this.sectionStates.get(sectionId)!;
      state.isRunning = false;
      state.phase = "finished";
      this.emitToSection(sectionId, "blindtest-stopped", { state });
    }
  }

  // Traiter une réponse d'un participant
  handleAnswer(sectionId: number, username: string, answer: string): boolean {
    const state = this.sectionStates.get(sectionId);
    if (!state || !state.isRunning || state.phase !== "question") {
      return false;
    }

    const currentQuestion = state.questions[state.currentIndex];
    if (!currentQuestion) return false;

    // Vérifier la réponse
    let answers: string[] = [];
    if (Array.isArray(currentQuestion.answers)) {
      answers = currentQuestion.answers;
    } else if (typeof currentQuestion.answers === "string") {
      try {
        const parsed = JSON.parse(currentQuestion.answers);
        answers = Array.isArray(parsed) ? parsed : [currentQuestion.answers];
      } catch {
        answers = [currentQuestion.answers];
      }
    }

    console.log(
      `[BlindtestManager] 🔍 VÉRIF RÉPONSE Section ${sectionId} - "${answer}" vs`,
      answers
    );

    const isCorrect = answers.some(
      (correctAnswer) =>
        answer.toLowerCase().trim() === correctAnswer.toLowerCase().trim()
    );

    if (isCorrect) {
      // Ajouter des points
      if (!state.leaderboard[username]) {
        state.leaderboard[username] = 0;
      }
      state.leaderboard[username] += 1;
      state.currentWinners.push(username);

      this.emitToSection(sectionId, "blindtest-correct-answer", {
        username,
        answer,
        leaderboard: state.leaderboard,
      });

      console.log(
        `[BlindtestManager] Section ${sectionId}: ${username} a trouvé la bonne réponse: ${answer}`
      );
      return true;
    }

    return false;
  }

  // Démarrer le compte à rebours
  private startCountdown(sectionId: number): void {
    const state = this.sectionStates.get(sectionId);
    if (!state) return;

    const timer = setInterval(() => {
      if (state.timer > 0) {
        state.timer--;
        this.emitToSection(sectionId, "blindtest-timer", {
          phase: state.phase,
          remaining: state.timer,
          sectionId,
        });
      } else {
        clearInterval(timer);
        this.timers.delete(sectionId);

        if (state.phase === "countdown") {
          this.startQuestion(sectionId);
        } else if (state.phase === "question") {
          this.showAnswer(sectionId);
        } else if (state.phase === "answer") {
          this.nextQuestion(sectionId);
        }
      }
    }, 1000);

    this.timers.set(sectionId, timer);
  }

  // Démarrer une question
  private startQuestion(sectionId: number): void {
    const state = this.sectionStates.get(sectionId);
    if (!state || state.currentIndex >= state.questions.length) {
      this.finishBlindtest(sectionId);
      return;
    }

    state.phase = "question";
    state.timer = 30; // 30 secondes par question
    state.currentWinners = [];

    const currentQuestion = state.questions[state.currentIndex];

    // Synchroniser les réponses avec le serveur principal
    console.log(
      `[BlindtestManager] 📤 SYNC RÉPONSES Section ${sectionId}:`,
      currentQuestion.answers
    );

    // Réinitialiser les gagnants de la question précédente
    resetCurrentWinners(sectionId);

    // Émettre pour les clients de la section
    this.emitToSection(sectionId, "blindtest-current-question", {
      index: state.currentIndex,
      type: currentQuestion.mediaType || "audio",
      answers: currentQuestion.answers,
      category: currentQuestion.category || "",
      sectionId,
    });

    // Émettre aussi pour la synchronisation avec le serveur principal (sans suffixe de section)
    this.io.emit("blindtest-current-question", {
      index: state.currentIndex,
      type: currentQuestion.mediaType || "audio",
      answers: currentQuestion.answers,
      category: currentQuestion.category || "",
      sectionId,
    });

    this.emitToSection(sectionId, "blindtest-question-start", {
      question: currentQuestion,
      index: state.currentIndex,
      phase: state.phase,
      timer: state.timer,
      sectionId,
    });

    this.startCountdown(sectionId);
    console.log(
      `[BlindtestManager] Section ${sectionId}: Question ${
        state.currentIndex + 1
      } démarrée`
    );
  }

  // Afficher la réponse
  private showAnswer(sectionId: number): void {
    const state = this.sectionStates.get(sectionId);
    if (!state) return;

    state.phase = "answer";
    state.timer = 10; // 10 secondes pour voir la réponse (comme l'ancien système)

    const currentQuestion = state.questions[state.currentIndex];

    this.emitToSection(sectionId, "blindtest-answer-reveal", {
      question: currentQuestion,
      winners: state.currentWinners,
      leaderboard: state.leaderboard,
      phase: state.phase,
      timer: state.timer,
      sectionId,
    });

    // Vérifier la présence de participants actifs à chaque révélation
    this.checkActiveParticipants(sectionId);

    this.startCountdown(sectionId);
  }

  // Passer à la question suivante
  private nextQuestion(sectionId: number): void {
    const state = this.sectionStates.get(sectionId);
    if (!state) return;

    state.currentIndex++;

    if (state.currentIndex >= state.questions.length) {
      this.finishBlindtest(sectionId);
    } else {
      this.startQuestion(sectionId);
    }
  }

  // Terminer le blindtest
  private finishBlindtest(sectionId: number): void {
    const state = this.sectionStates.get(sectionId);
    if (!state) return;

    state.isRunning = false;
    state.phase = "finished";

    // Récupérer le leaderboard réel depuis server.ts (avec les vrais points)
    const realLeaderboard = getSectionLeaderboard(sectionId);

    this.emitToSection(sectionId, "blindtest-finished", {
      leaderboard: realLeaderboard,
      sectionId,
    });

    console.log(`[BlindtestManager] Section ${sectionId}: Blindtest terminé`);
    console.log(
      `[BlindtestManager] 📊 Leaderboard final envoyé:`,
      realLeaderboard
    );

    // Vérifier la présence de participants actifs et décider de relancer ou supprimer
    setTimeout(() => {
      this.handleBlindtestEnd(sectionId);
    }, 5000); // Attendre 5 secondes pour laisser voir le classement final
  }

  // Vérifier la présence de participants actifs
  private checkActiveParticipants(sectionId: number): void {
    import("./sections.js").then(({ hasActiveParticipants }) => {
      const hasActive = hasActiveParticipants(sectionId);
      if (!hasActive) {
        console.log(
          `[BlindtestManager] Section ${sectionId}: Aucun participant actif pendant la révélation`
        );
        // On pourrait arrêter le blindtest ici, mais laissons-le finir normalement
        // L'action sera prise à la fin du blindtest
      }
    });
  }

  // Gérer la fin du blindtest : relancer ou supprimer la section
  private handleBlindtestEnd(sectionId: number): void {
    import("./sections.js").then(
      async ({ hasActiveParticipants, removeSection, listSections }) => {
        const hasActive = hasActiveParticipants(sectionId);

        if (hasActive) {
          // Des participants sont encore actifs, relancer un nouveau blindtest
          console.log(
            `[BlindtestManager] Section ${sectionId}: Participants actifs détectés, relance d'un nouveau blindtest`
          );

          // Récupérer les infos de la section pour relancer avec les mêmes catégories
          const sections = listSections();
          const section = sections.find((s) => s.id === sectionId);

          if (section) {
            const { selectBalancedQuestions } = await import(
              "./blindtestPreparer.js"
            );
            const { default: Database } = await import("better-sqlite3");
            const db = new Database("data/grid.db");

            const newQuestions = selectBalancedQuestions(
              section.categorie,
              section.sousCategories,
              db
            );

            // Remettre à zéro les scores pour le nouveau blindtest
            this.sectionStates.delete(sectionId);

            // Relancer un nouveau blindtest
            const relaunched = this.startBlindtest(sectionId, newQuestions);
            if (relaunched) {
              console.log(
                `[BlindtestManager] Section ${sectionId}: Nouveau blindtest relancé automatiquement`
              );
            }

            db.close();
          }
        } else {
          // Aucun participant actif, supprimer la section
          console.log(
            `[BlindtestManager] Section ${sectionId}: Aucun participant actif, suppression de la section`
          );

          // Nettoyer l'état du blindtest
          this.sectionStates.delete(sectionId);
          const timer = this.timers.get(sectionId);
          if (timer) {
            clearInterval(timer);
            this.timers.delete(sectionId);
          }

          // Supprimer la section
          removeSection(sectionId);

          // Émettre un événement de fermeture de section
          this.io.emit(`section-closed-${sectionId}`, {
            reason: "Aucun participant actif",
            sectionId,
          });
        }
      }
    );
  }

  // Émettre un événement à une section spécifique
  private emitToSection(sectionId: number, event: string, data: any): void {
    this.io.emit(`${event}-section-${sectionId}`, data);
  }

  // Obtenir les réponses attendues pour la question actuelle d'une section
  getCurrentAnswers(sectionId: number): string[] {
    const state = this.sectionStates.get(sectionId);
    if (!state || !state.isRunning) {
      return [];
    }

    const currentQuestion = state.questions[state.currentIndex];
    if (!currentQuestion) {
      return [];
    }

    console.log(`[BlindtestManager] 🔍 DEBUG ANSWERS - Question:`, {
      id: currentQuestion.id,
      answersType: typeof currentQuestion.answers,
      answersValue: currentQuestion.answers,
      answersLength: Array.isArray(currentQuestion.answers)
        ? currentQuestion.answers.length
        : "N/A",
    });

    // Si c'est une string JSON, la parser
    if (typeof currentQuestion.answers === "string") {
      try {
        const parsed = JSON.parse(currentQuestion.answers);
        if (Array.isArray(parsed)) {
          console.log(`[BlindtestManager] ✅ PARSED JSON answers:`, parsed);
          return parsed;
        } else {
          console.log(
            `[BlindtestManager] ⚠️ PARSED JSON but not array:`,
            parsed
          );
          return [currentQuestion.answers];
        }
      } catch (e) {
        console.log(`[BlindtestManager] ❌ JSON PARSE ERROR:`, e);
        return [currentQuestion.answers];
      }
    }

    if (Array.isArray(currentQuestion.answers)) {
      console.log(
        `[BlindtestManager] ✅ DIRECT ARRAY:`,
        currentQuestion.answers
      );
      return currentQuestion.answers;
    }

    console.log(
      `[BlindtestManager] ⚠️ UNKNOWN FORMAT:`,
      currentQuestion.answers
    );
    return [];
  }

  // Obtenir l'état d'une section
  getSectionState(sectionId: number): BlindtestState | undefined {
    return this.sectionStates.get(sectionId);
  }
}

export default BlindtestManager;
