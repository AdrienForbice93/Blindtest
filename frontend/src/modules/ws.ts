// Gestion centralisée du WebSocket (socket.io)
import { io, Socket } from "socket.io-client";

export type EventCallback = (data: any) => void;

class WSManager {
  private socket: Socket;

  constructor() {
    // Utilise la variable d'environnement VITE_BACKEND_URL ou localhost par défaut
    const backendUrl =
      import.meta.env && import.meta.env.VITE_BACKEND_URL
        ? import.meta.env.VITE_BACKEND_URL
        : "http://localhost:3000";
    this.socket = io(backendUrl);
  }

  on(event: string, callback: EventCallback) {
    this.socket.on(event, callback);
  }

  off(event: string, callback: EventCallback) {
    this.socket.off(event, callback);
  }

  emit(event: string, data?: any) {
    this.socket.emit(event, data);
  }

  disconnect() {
    this.socket.disconnect();
  }
}

export const ws = new WSManager();
