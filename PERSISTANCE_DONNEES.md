# 🛡️ Gestion de la Persistance des Données - GrilleTwitch (2025)

## 📝 Résumé

Le système de persistance de GrilleTwitch est désormais totalement asynchrone, robuste et synchronisé :

- ✅ Sauvegarde automatique en base SQLite à chaque révélation
- ✅ Rechargement automatique de toutes les cases révélées au démarrage
- ✅ Synchronisation mémoire/SQLite lors de l'arrêt du serveur (shutdown propre)
- ✅ Sauvegarde d'urgence en cas de crash
- ✅ Vérification d'intégrité périodique (mémoire vs base)
- ✅ Outils de maintenance et de réparation (suppression des doublons, vacuum)
- ✅ Architecture frontend/backend moderne (Vite, modules ES, API REST)
- ✅ Récupération dynamique des lots spéciaux (consoles) via `/api/grid/special-prizes`

## 🏗️ Architecture de la persistance

### 1. Double stockage (hybride RAM + SQLite)

```
Révélation d'une case
    ↓
    [Mémoire RAM] ← Accès ultra-rapide pour l'affichage temps réel
    ↓
  [Base SQLite] ← Persistance permanente
    ↑
  [API REST] ← Exposition dynamique des lots spéciaux (consoles)
```

### 2. Rechargement et synchronisation

Au démarrage du serveur :

```js
// 1. Création des tables (si besoin)
// 2. Rechargement de toutes les cases révélées depuis la base
// 3. Reconstruction du cache mémoire
// 4. Vérification d'intégrité mémoire/base
```

À chaque révélation :

```js
// 1. Ajout immédiat en mémoire
// 2. Insertion asynchrone en base SQLite
```

À l'arrêt du serveur (shutdown ou crash) :

```js
// 1. Sauvegarde d'urgence de toutes les cases en mémoire vers la base
// 2. Fermeture propre de la base
```

## 🚀 Utilisation & démarrage

### Démarrage sécurisé (recommandé)

```bash
# Démarrage avec vérifications automatiques
node start.js
```

Le script `start.js` effectue :

1. ✅ Vérification de l'existence de la base
2. 🔍 Contrôle d'intégrité des données
3. 💾 Sauvegarde automatique
4. 🚀 Démarrage du serveur

### Démarrage direct (manuel)

```bash
# Démarrage direct (moins sûr)
node server.js
```

## 🌐 API et synchronisation frontend

- Les positions des consoles et lots spéciaux ne sont plus codées en dur dans le frontend.
- Le frontend récupère dynamiquement la liste à jour via l’API :

```js
fetch("/api/grid/special-prizes").then((r) => r.json());
```

Cela garantit la cohérence entre le backend et l’interface web, même en cas de modification des lots spéciaux.

## 🛠️ Outils de maintenance

### Vérification de l'état

```bash
# Vérifier l'état de la base de données
node maintenance.js check

# Statistiques détaillées
node maintenance.js stats
```

### Sauvegardes manuelles

```bash
# Créer une sauvegarde manuelle
node maintenance.js backup

# Les sauvegardes sont dans : ./data/backups/
```

### Export / import

```bash
# Exporter vers JSON
node maintenance.js export mon-export.json

# Importer depuis JSON (si implémenté)
node maintenance.js import mon-export.json
```

## ⚡ Fonctionnalités de sécurité

### 1. Vérifications périodiques

Le serveur vérifie automatiquement l'intégrité toutes les **5 minutes** :

```javascript
// Dans server.js
setInterval(() => {
  gridManager.checkDataIntegrity();
}, 5 * 60 * 1000);
```

### 2. Arrêt propre

Quand vous arrêtez le serveur (Ctrl+C) :

```
🛑 Arrêt du serveur demandé...
🚨 Sauvegarde d'urgence en cours...
✅ 1337 cases sauvées.
✅ Base de données fermée proprement.
```

### 3. Gestion des crashes

En cas de crash inattendu :

```javascript
process.on("uncaughtException", (error) => {
  console.log("🚨 Tentative de sauvegarde d'urgence...");
  gridManager.emergencyBackup();
});
```

## 📊 Monitoring & logs

### Logs de démarrage

```
🚀 DÉMARRAGE SÉCURISÉ DE GRILLE TWITCH

📋 1. Vérification de l'existence de la base...
✅ Base de données trouvée (245 KB)

🔍 2. Vérification de l'intégrité...
📊 Intégrité des données:
   Mémoire: 0 cases
   Base de données: 1337 cases
🔄 Rechargement de 1337 cases révélées depuis la base de données...
🎮 Consoles rechargées: StreamerPro→🎮 PlayStation 5 (case 500000)
✅ 1337 cases révélées rechargées en mémoire.

💾 3. Sauvegarde automatique...
✅ Sauvegarde automatique créée.

🚀 4. Démarrage du serveur...
```

### Surveillance en temps réel

```bash
# Surveiller les logs du serveur
tail -f logs/server.log

# Vérifications périodiques
node maintenance.js check
```

## 🔧 Récupération d'urgence

### Si la base est corrompue

```bash
# 1. Vérifier l'état
node maintenance.js check

# 2. Créer une sauvegarde de l'état actuel
node maintenance.js backup

# 3. Tenter la réparation
node maintenance.js repair

# 4. Si tout échoue, restaurer depuis sauvegarde
node maintenance.js restore data/backups/grid-backup-YYYY-MM-DD.db
```

### Si les données ne se rechargent pas

```bash
# Forcer la resynchronisation
node maintenance.js integrity

# Vérifier les permissions
ls -la data/grid.db

# Recréer la base si nécessaire
rm data/grid.db
node server.js  # Recréera la base automatiquement
```

## 📂 Structure des fichiers

```
GrilleTwitch/
├── data/
│   ├── grid.db              # Base de données principale
│   └── backups/             # Sauvegardes automatiques
│       ├── grid-backup-2025-08-04T18-30-00.db
│       └── grid-backup-2025-08-04T19-00-00.db
├── server.js                # Serveur principal
├── start.js                 # Démarrage sécurisé
└── maintenance.js           # Outils de maintenance
```

## 🎯 Cas d'usage typiques

### Redémarrage après maintenance serveur

```bash
# 1. Arrêt propre
Ctrl+C

# 2. Maintenance système...

# 3. Redémarrage sécurisé
node start.js
```

### Migration vers un nouveau serveur

```bash
# Sur l'ancien serveur
node maintenance.js backup
node maintenance.js export migration-data.json

# Sur le nouveau serveur
# Copier data/grid.db ou
node maintenance.js import migration-data.json
node start.js
```

### Récupération après crash

```bash
# Le serveur redémarre automatiquement
node start.js

# Vérification manuelle si nécessaire
node maintenance.js check
node maintenance.js stats
```

## ⚠️ Bonnes pratiques

### 1. Sauvegardes régulières

```bash
# Script cron pour sauvegarde quotidienne
0 2 * * * cd /path/to/GrilleTwitch && node maintenance.js backup
```

### 2. Surveillance des logs

```bash
# Surveiller les erreurs
grep "ERROR\|❌" logs/server.log | tail -20

# Surveiller les sauvegardes d'urgence
grep "🚨\|emergency" logs/server.log
```

### 3. Tests périodiques

```bash
# Test mensuel de récupération
node maintenance.js backup
# Simuler un crash et vérifier la récupération
```

## 🔍 Dépannage

### Problème : "Base de données verrouillée"

```bash
# Vérifier les processus qui utilisent la base
lsof data/grid.db

# Attendre que tous les processus se ferment proprement
```

### Problème : "Données manquantes après redémarrage"

```bash
# Vérifier si la base contient les données
node maintenance.js stats

# Si oui, problème de rechargement
# Redémarrer avec debug
DEBUG=* node server.js
```

### Problème : "Performance dégradée"

```bash
# Vérifier la taille de la base
ls -lh data/grid.db

# Optimiser la base
sqlite3 data/grid.db "VACUUM;"
```

---

## 🔒 Sécurité des pseudos et des entrées utilisateur

- Toutes les requêtes SQL utilisent des requêtes préparées (protection SQLi)
- Tous les pseudos et valeurs utilisateur sont échappés côté frontend (protection XSS), même en local
- Aucun pseudo ou contenu utilisateur ne peut compromettre la base ou l'affichage

## 🛡️ Bonnes pratiques & sécurité

- **Jamais d'adresse IP ou d'URL codée en dur** : tout passe par les variables d'environnement
- **Centralisation de la configuration** : `.env` pour le backend, chargement dynamique pour le frontend
- **Sauvegardes régulières** de la base dans `data/backups/`

---

Maintenant vos données sont **100% sécurisées** ! 🛡️
