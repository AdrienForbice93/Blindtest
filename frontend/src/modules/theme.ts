// Module de gestion de la musique d'ambiance pour le Blindtest
// Copyright (c) 2025 Didead/AdrienForbice. Tous droits réservés.
// Licence : MIT

export class ThemeMusic {
  private audio: HTMLAudioElement | null;
  private btn: HTMLElement | null;
  private readonly MUSIC_STATE_KEY = "blindtest-music-enabled";

  constructor(audioId: string, btnId: string) {
    this.audio = document.getElementById(audioId) as HTMLAudioElement | null;
    this.btn = document.getElementById(btnId);
    this.init();
  }

  private getMusicEnabled(): boolean {
    const saved = localStorage.getItem(this.MUSIC_STATE_KEY);
    return saved === null ? true : saved === "true";
  }

  private saveMusicState(enabled: boolean) {
    localStorage.setItem(this.MUSIC_STATE_KEY, enabled.toString());
  }

  private updateUI(isPlaying: boolean) {
    if (this.btn) {
      this.btn.classList.toggle("playing", isPlaying);
    }
  }

  private setupListeners() {
    if (!this.audio || !this.btn) return;

    this.btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      if (this.audio!.paused) {
        this.saveMusicState(true);
        try {
          await this.audio!.play();
          this.updateUI(true);
        } catch {
          this.updateUI(false);
        }
      } else {
        this.audio!.pause();
        this.updateUI(false);
        this.saveMusicState(false);
      }
    });

    this.audio.addEventListener("play", () => {
      if (!this.getMusicEnabled()) {
        this.audio!.pause();
        this.updateUI(false);
      } else {
        this.updateUI(true);
      }
    });

    this.audio.addEventListener("pause", () => {
      this.updateUI(false);
    });
  }

  private init() {
    if (this.audio) {
      this.audio.volume = 0.1;
      const musicEnabled = localStorage.getItem(this.MUSIC_STATE_KEY);
      if (musicEnabled === null || musicEnabled === "true") {
        this.audio.play().catch(() => {});
      }
    }
    this.updateUI(this.getMusicEnabled());
    this.setupListeners();
  }
}
