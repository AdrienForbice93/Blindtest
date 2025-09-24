#!/usr/bin/env node

// Copyright (c) 2025 Didead/AdrienForbice. Tous droits réservés.
// Licence : MIT

import Database from "better-sqlite3";
import fs from "fs";
import path from "path";

/**
 * DatabaseMaintenance
 * -------------------
 * Script de maintenance pour la base de données SQLite de Grille Twitch.
 * Permet de vérifier, sauvegarder, restaurer, exporter, importer, réparer et afficher des statistiques sur la base.
 * Usage : node maintenance.js <commande> [options]
 */
class DatabaseMaintenance {
  /** Chemin vers la base de données principale */
  dbPath: string;
  /** Dossier de sauvegarde des backups */
  backupDir: string;

  /**
   * Initialise les chemins de la base et du dossier de backup.
   */
  constructor() {
    this.dbPath = "./data/grid.db";
    this.backupDir = "./data/backups";
  }

  /**
   * Point d'entrée principal : analyse les arguments et exécute la commande demandée.
   */
  async run() {
    const args = process.argv.slice(2);
    const command = args[0];
    try {
      switch (command) {
        case "check":
          await this.checkDatabase();
          break;
        case "backup":
          await this.createBackup();
          break;
        case "restore":
          await this.restoreBackup(args[1]);
          break;
        case "stats":
          await this.showStats();
          break;
        case "integrity":
          await this.checkIntegrity();
          break;
        case "repair":
          await this.repairDatabase();
          break;
        case "export":
          await this.exportToJson(args[1]);
          break;
        case "import":
          await this.importFromJson(args[1]);
          break;
        default:
          this.showHelp();
      }
    } catch (error: any) {
      console.error("❌ Erreur:", error.message);
      process.exit(1);
    }
  }

  /**
   * Vérifie l'intégrité de la base, la structure et affiche un résumé des lots.
   */
  async checkDatabase() {
    console.log("🔍 Vérification de la base de données...\n");
    if (!fs.existsSync(this.dbPath)) {
      console.log("❌ Base de données introuvable:", this.dbPath);
      return;
    }
    const db = new Database(this.dbPath);
    // Vérifier l'intégrité SQLite
    const integrity = db.prepare("PRAGMA integrity_check").get() as {
      integrity_check: string;
    };
    if (integrity.integrity_check !== "ok") {
      console.log("❌ Erreur d'intégrité SQLite:", integrity.integrity_check);
      db.close();
      throw new Error("Intégrité SQLite échouée");
    }
    console.log("✅ Intégrité SQLite: OK");
    // Vérifier la structure des tables
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table'")
      .all() as { name: string }[];
    console.log("📋 Tables trouvées:", tables.map((t) => t.name).join(", "));
    // Vérifier le contenu
    const row = db
      .prepare("SELECT COUNT(*) as count FROM revealed_cases")
      .get() as { count: number };
    console.log(`📊 Cases révélées: ${row.count}`);
    // Statistiques par type
    const stats = db
      .prepare(
        `SELECT prize_type, COUNT(*) as count, GROUP_CONCAT(DISTINCT username) as users FROM revealed_cases GROUP BY prize_type ORDER BY count DESC`
      )
      .all() as { prize_type: string; count: number; users: string }[];
    console.log("\n🎁 Répartition des lots:");
    stats.forEach((stat) => {
      const usersList = stat.users.split(",").slice(0, 3).join(", ");
      const moreUsers = stat.users.split(",").length > 3 ? "..." : "";
      console.log(
        `  ${stat.prize_type}: ${stat.count} (${usersList}${moreUsers})`
      );
    });
    db.close();
  }

  /**
   * Crée une sauvegarde de la base de données dans le dossier backups.
   */
  async createBackup() {
    console.log("💾 Création d'une sauvegarde...\n");
    if (!fs.existsSync(this.backupDir)) {
      fs.mkdirSync(this.backupDir, { recursive: true });
    }
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const backupPath = path.join(this.backupDir, `grid-backup-${timestamp}.db`);
    try {
      fs.copyFileSync(this.dbPath, backupPath);
      console.log(`✅ Sauvegarde créée: ${backupPath}`);
      const stats = fs.statSync(backupPath);
      console.log(`📏 Taille: ${Math.round(stats.size / 1024)} KB`);
      const backups = fs
        .readdirSync(this.backupDir)
        .filter((f) => f.startsWith("grid-backup-"))
        .sort()
        .reverse()
        .slice(0, 5);
      console.log("\n📚 Dernières sauvegardes:");
      backups.forEach((backup, index) => {
        console.log(`  ${index + 1}. ${backup}`);
      });
    } catch (error: any) {
      console.error("❌ Erreur lors de la sauvegarde:", error.message);
    }
  }

  /**
   * Affiche des statistiques détaillées sur les révélations et les gagnants.
   */
  async showStats() {
    console.log("📊 Statistiques détaillées\n");
    if (!fs.existsSync(this.dbPath)) {
      console.log("❌ Base de données introuvable:", this.dbPath);
      return;
    }
    const db = new Database(this.dbPath);
    // Stats générales
    const general = db
      .prepare(
        `SELECT COUNT(*) as total, COUNT(DISTINCT username) as unique_users, MIN(revealed_at) as first_reveal, MAX(revealed_at) as last_reveal FROM revealed_cases`
      )
      .get() as {
      total: number;
      unique_users: number;
      first_reveal: string | null;
      last_reveal: string | null;
    };
    console.log("🎯 Statistiques générales:");
    console.log(`  Total cases révélées: ${general.total}`);
    console.log(`  Utilisateurs uniques: ${general.unique_users}`);
    console.log(
      `  Première révélation: ${
        general.first_reveal
          ? new Date(general.first_reveal).toLocaleString("fr-FR")
          : "N/A"
      }`
    );
    console.log(
      `  Dernière révélation: ${
        general.last_reveal
          ? new Date(general.last_reveal).toLocaleString("fr-FR")
          : "N/A"
      }`
    );

    // Top des gagnants
    const topWinners = db
      .prepare(
        `SELECT username, COUNT(*) as wins FROM revealed_cases GROUP BY username ORDER BY wins DESC LIMIT 10`
      )
      .all();
    console.log("\n🏆 Top 10 des gagnants:");
    topWinners.forEach((winner: any, index: number) => {
      console.log(`  ${index + 1}. ${winner.username}: ${winner.wins} lots`);
    });
    // Lots spéciaux
    const special = db
      .prepare(
        `SELECT * FROM revealed_cases WHERE prize_type IN ('console', 'jackpot') ORDER BY revealed_at DESC`
      )
      .all();
    console.log("\n⭐ Lots spéciaux gagnés:");
    if (special.length === 0) {
      console.log("  Aucun lot spécial gagné pour le moment.");
    } else {
      special.forEach((prize: any) => {
        console.log(
          `  🎮 ${prize.username} → ${prize.prize_value} (case ${prize.case_number})`
        );
      });
    }
    db.close();
  }

  /**
   * Restaure la base de données à partir d'un fichier de sauvegarde.
   * @param fileName Nom du fichier de sauvegarde à restaurer
   */
  async restoreBackup(fileName?: string) {
    if (!fileName) {
      console.error(
        "❌ Veuillez spécifier le fichier de sauvegarde à restaurer."
      );
      return;
    }
    const backupPath = path.resolve(this.backupDir, fileName);
    if (!fs.existsSync(backupPath)) {
      console.error("❌ Fichier de sauvegarde introuvable:", backupPath);
      return;
    }
    // Sauvegarde de la base actuelle avant restauration
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const currentBackup = path.join(
      this.backupDir,
      `grid-before-restore-${timestamp}.db`
    );
    fs.copyFileSync(this.dbPath, currentBackup);
    fs.copyFileSync(backupPath, this.dbPath);
    console.log(`✅ Base restaurée depuis ${backupPath}`);
    console.log(`📁 Sauvegarde précédente enregistrée sous: ${currentBackup}`);
  }

  /**
   * Vérifie l'intégrité logique des données (doublons, valeurs incohérentes, etc.)
   */
  async checkIntegrity() {
    if (!fs.existsSync(this.dbPath)) {
      console.log("❌ Base de données introuvable:", this.dbPath);
      return;
    }
    const db = new Database(this.dbPath);
    // Vérification des doublons de case_number
    const dups = db
      .prepare(
        `SELECT case_number, COUNT(*) as c FROM revealed_cases GROUP BY case_number HAVING c > 1`
      )
      .all() as { case_number: number; c: number }[];
    if (dups.length > 0) {
      console.log("❌ Doublons détectés sur les cases:");
      dups.forEach((dup) =>
        console.log(`  Case ${dup.case_number}: ${dup.c} entrées`)
      );
    } else {
      console.log("✅ Aucun doublon de case_number détecté.");
    }
    // Vérification des usernames vides
    const emptyUsers = db
      .prepare(
        `SELECT COUNT(*) as c FROM revealed_cases WHERE username IS NULL OR username = ''`
      )
      .get() as { c: number };
    if (emptyUsers.c > 0) {
      console.log(`❌ ${emptyUsers.c} entrées avec username vide.`);
    } else {
      console.log("✅ Aucun username vide.");
    }
    db.close();
  }

  /**
   * Tente de réparer la base de données (suppression des doublons, vacuum).
   */
  async repairDatabase() {
    if (!fs.existsSync(this.dbPath)) {
      console.log("❌ Base de données introuvable:", this.dbPath);
      return;
    }
    const db = new Database(this.dbPath);
    // Suppression des doublons de case_number (garde la plus ancienne)
    const dups = db
      .prepare(
        `SELECT case_number FROM revealed_cases GROUP BY case_number HAVING COUNT(*) > 1`
      )
      .all() as { case_number: number }[];
    let totalDeleted = 0;
    for (const dup of dups) {
      const ids = db
        .prepare(
          `SELECT id FROM revealed_cases WHERE case_number = ? ORDER BY revealed_at ASC`
        )
        .all(dup.case_number) as { id: number }[];
      // Garde le premier, supprime les autres
      const toDelete = ids.slice(1).map((row) => row.id);
      if (toDelete.length > 0) {
        const stmt = db.prepare(
          `DELETE FROM revealed_cases WHERE id IN (${toDelete
            .map(() => "?")
            .join(",")})`
        );
        stmt.run(...toDelete);
        totalDeleted += toDelete.length;
      }
    }
    if (totalDeleted > 0) {
      console.log(`🧹 ${totalDeleted} doublons supprimés.`);
    } else {
      console.log("✅ Aucun doublon à supprimer.");
    }
    // Vacuum
    db.prepare("VACUUM").run();
    db.close();
    console.log("✅ Base de données optimisée (VACUUM).\n");
  }

  /**
   * Importe des révélations depuis un fichier JSON (remplace la table revealed_cases).
   * @param fileName Chemin du fichier JSON à importer
   */
  async importFromJson(fileName?: string) {
    if (!fileName) {
      console.error("❌ Veuillez spécifier le fichier JSON à importer.");
      return;
    }
    const jsonPath = path.resolve(fileName);
    if (!fs.existsSync(jsonPath)) {
      console.error("❌ Fichier JSON introuvable:", jsonPath);
      return;
    }
    const data = JSON.parse(fs.readFileSync(jsonPath, "utf-8"));
    if (!data.cases || !Array.isArray(data.cases)) {
      console.error("❌ Format JSON invalide: champ 'cases' manquant.");
      return;
    }
    // Sauvegarde de la base actuelle avant import
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const backupPath = path.join(
      this.backupDir,
      `grid-before-import-${timestamp}.db`
    );
    fs.copyFileSync(this.dbPath, backupPath);
    const db = new Database(this.dbPath);
    // Remplacement de la table
    db.prepare("DELETE FROM revealed_cases").run();
    const insert = db.prepare(
      `INSERT INTO revealed_cases (id, case_number, username, prize_type, prize_value, revealed_at) VALUES (@id, @case_number, @username, @prize_type, @prize_value, @revealed_at)`
    );
    const insertMany = db.transaction((cases: any[]) => {
      for (const c of cases) insert.run(c);
    });
    insertMany(data.cases);
    db.close();
    console.log(`✅ Import terminé: ${data.cases.length} cases importées.`);
    console.log(`📁 Sauvegarde précédente enregistrée sous: ${backupPath}`);
  }

  /**
   * Exporte toutes les révélations vers un fichier JSON.
   * @param outputPath Chemin du fichier de sortie (optionnel)
   */
  async exportToJson(outputPath?: string) {
    const output = outputPath || `./data/grid-export-${Date.now()}.json`;
    console.log(`📤 Export vers ${output}...\n`);
    if (!fs.existsSync(this.dbPath)) {
      console.log("❌ Base de données introuvable:", this.dbPath);
      return;
    }
    const db = new Database(this.dbPath);
    const rows = db
      .prepare("SELECT * FROM revealed_cases ORDER BY case_number")
      .all();
    const exportData = {
      exportDate: new Date().toISOString(),
      totalCases: rows.length,
      cases: rows,
    };
    fs.writeFileSync(output, JSON.stringify(exportData, null, 2));
    console.log(`✅ Export terminé: ${rows.length} cases exportées`);
    console.log(`📁 Fichier: ${output}`);
    db.close();
  }

  /**
   * Affiche l'aide et la liste des commandes disponibles.
   */
  showHelp() {
    console.log("🛠️  GRILLE TWITCH - MAINTENANCE DE LA BASE DE DONNÉES\n");
    console.log("Commandes disponibles:");
    console.log("  check           - Vérifier l'état de la base de données");
    console.log("  backup          - Créer une sauvegarde");
    console.log("  restore <file>  - Restaurer depuis une sauvegarde");
    console.log("  stats           - Afficher les statistiques détaillées");
    console.log("  integrity       - Vérifier l'intégrité des données");
    console.log("  repair          - Réparer la base de données");
    console.log("  export [file]   - Exporter vers JSON");
    console.log("  import <file>   - Importer depuis JSON");
    console.log("\nExemples:");
    console.log("  node maintenance.js check");
    console.log("  node maintenance.js backup");
    console.log("  node maintenance.js stats");
    console.log("  node maintenance.js export my-export.json");
  }
}

// Exécuter si appelé directement
if (import.meta.url === `file://${process.argv[1]}`) {
  const maintenance = new DatabaseMaintenance();
  maintenance.run();
}

export default DatabaseMaintenance;
