// Copyright (c) 2025 Didead/AdrienForbice. Tous droits réservés.
// Licence : MIT

// Gestion des notifications
/**
 * NotificationManager
 * -------------------
 * Classe utilitaire pour afficher des notifications temporaires dans l'interface.
 * Permet d'afficher des messages de différents types (info, succès, erreur, avertissement)
 * avec auto-suppression après un délai configurable.
 */
class NotificationManager {
  /** Conteneur DOM des notifications */
  container: HTMLElement | null;

  /**
   * Initialise le gestionnaire en récupérant le conteneur DOM.
   */
  constructor() {
    this.container = document.getElementById("notifications");
  }

  /**
   * Affiche une notification de type donné, puis la supprime automatiquement.
   * @param message Message à afficher
   * @param type Type de notification (info, success, error, warning)
   * @param duration Durée d'affichage en ms (défaut 6000)
   * @returns L'élément DOM de la notification
   */
  show(
    message: string,
    type: string = "info",
    duration: number = 6000
  ): HTMLElement {
    const notification = document.createElement("div");
    notification.className = `notification ${type}`;
    notification.textContent = message;
    if (this.container) {
      this.container.appendChild(notification);
    }

    // Auto-suppression après la durée
    setTimeout(() => {
      if (notification.parentNode) {
        notification.parentNode.removeChild(notification);
      }
    }, duration);

    return notification;
  }

  /**
   * Affiche une notification de succès.
   * @param message Message à afficher
   * @param duration Durée d'affichage en ms
   */
  success(message: string, duration: number = 6000): HTMLElement {
    return this.show(message, "success", duration);
  }

  /**
   * Affiche une notification d'erreur.
   * @param message Message à afficher
   * @param duration Durée d'affichage en ms
   */
  error(message: string, duration: number = 6000): HTMLElement {
    return this.show(message, "error", duration);
  }

  /**
   * Affiche une notification d'information.
   * @param message Message à afficher
   * @param duration Durée d'affichage en ms
   */
  info(message: string, duration: number = 6000): HTMLElement {
    return this.show(message, "info", duration);
  }

  /**
   * Affiche une notification d'avertissement.
   * @param message Message à afficher
   * @param duration Durée d'affichage en ms
   */
  warning(message: string, duration: number = 6000): HTMLElement {
    return this.show(message, "warning", duration);
  }
}

// Instance globale exportée pour utilisation dans toute l'application
export const notifications = new NotificationManager();
