#!/usr/bin/env node

import fs from "fs";
import { spawn } from "child_process";
import DatabaseMaintenance from "./maintenance.js";

class SafeStart {
  private maintenance: DatabaseMaintenance;
  constructor() {
    this.maintenance = new DatabaseMaintenance();
  }

  async start() {
    console.log("🚀 DÉMARRAGE SÉCURISÉ DE GRILLE TWITCH\n");
    try {
      await this.checkDatabaseExists();
      await this.checkIntegrity();
      await this.createAutoBackup();
      await this.startServer();
    } catch (error: any) {
      console.error("❌ Erreur lors du démarrage:", error.message);
      console.log("\n🔧 Solutions possibles:");
      console.log("  - Vérifier la base avec: node maintenance.js check");
      console.log("  - Créer une sauvegarde: node maintenance.js backup");
      console.log("  - Réparer la base: node maintenance.js repair");
      process.exit(1);
    }
  }

  async checkDatabaseExists() {
    console.log("📋 1. Vérification de l'existence de la base...");
    if (!fs.existsSync("./data/grid.db")) {
      console.log(
        "⚠️  Base de données introuvable, elle sera créée au premier démarrage."
      );
    } else {
      const stats = fs.statSync("./data/grid.db");
      console.log(
        `✅ Base de données trouvée (${Math.round(stats.size / 1024)} KB)`
      );
    }
  }

  async checkIntegrity() {
    console.log("\n🔍 2. Vérification de l'intégrité...");
    if (fs.existsSync("./data/grid.db")) {
      try {
        await this.maintenance.checkDatabase();
        console.log("✅ Intégrité vérifiée avec succès.");
      } catch (error: any) {
        console.warn("⚠️  Problème détecté:", error.message);
        console.log("ℹ️  Le serveur tentera de réparer automatiquement.");
      }
    } else {
      console.log("ℹ️  Nouvelle installation, pas de vérification nécessaire.");
    }
  }

  async createAutoBackup() {
    console.log("\n💾 3. Sauvegarde automatique...");
    if (fs.existsSync("./data/grid.db")) {
      const stats = fs.statSync("./data/grid.db");
      if (stats.size > 0) {
        try {
          await this.maintenance.createBackup();
          console.log("✅ Sauvegarde automatique créée.");
        } catch (error: any) {
          console.warn("⚠️  Impossible de créer la sauvegarde:", error.message);
        }
      } else {
        console.log("ℹ️  Base vide, pas de sauvegarde nécessaire.");
      }
    } else {
      console.log("ℹ️  Pas de base existante à sauvegarder.");
    }
  }

  async startServer() {
    console.log("\n🚀 4. Démarrage du serveur...\n");
    const serverProcess = spawn("node", ["server.js"], {
      stdio: "inherit",
      cwd: process.cwd(),
    });
    process.on("SIGINT", () => {
      console.log("\n🛑 Arrêt demandé...");
      serverProcess.kill("SIGINT");
    });
    process.on("SIGTERM", () => {
      console.log("\n🛑 Arrêt demandé...");
      serverProcess.kill("SIGTERM");
    });
    serverProcess.on("exit", (code) => {
      if (code === 0) {
        console.log("✅ Serveur arrêté proprement.");
      } else {
        console.log(`⚠️  Serveur arrêté avec le code: ${code}`);
      }
      process.exit(code ?? 0);
    });
    serverProcess.on("error", (error: any) => {
      console.error("❌ Erreur serveur:", error.message);
      process.exit(1);
    });
  }
}

// Démarrage si appelé directement
if (import.meta.url === `file://${process.argv[1]}`) {
  const safeStart = new SafeStart();
  safeStart.start();
}

export default SafeStart;
