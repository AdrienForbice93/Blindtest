## 🎵 Intégration du mode Blindtest (Frontend)

Pour activer le mode Blindtest côté interface :

1. **Masquer la grille et les éléments inutiles**

   - Cacher le canvas de la grille et les sections liées (statistiques, révélations, lots spéciaux).
   - Utiliser des classes CSS ou le style `display: none` en JS pour masquer/afficher dynamiquement.

2. **Afficher le lecteur et le classement**

   - Ajouter une section dédiée au lecteur audio/vidéo (ex : `<audio>` ou `<video>` HTML5).
   - Ajouter une section à droite pour le classement des joueurs (ex : `<div id="blindtest-leaderboard"></div>`).

3. **Structure HTML recommandée**

   ```html
   <div id="grille-section">...</div>
   <div id="blindtest-section" style="display:none;">
     <h2>Blindtest</h2>
     <div id="blindtest-player"></div>
     <div>
       <input
         id="blindtest-answer-input"
         type="text"
         placeholder="Votre réponse..."
       />
       <button id="blindtest-answer-btn">Valider</button>
     </div>
     <div id="blindtest-leaderboard"></div>
     <button id="back-to-grille-btn">Retour à la grille</button>
   </div>
   ```

4. **Exemple de switch d’interface en JS**

   ```js
   function switchToBlindtest() {
     document.getElementById("grille-section").style.display = "none";
     document.getElementById("blindtest-section").style.display = "block";
     // Initialiser le blindtest ici
   }
   function switchToGrille() {
     document.getElementById("blindtest-section").style.display = "none";
     document.getElementById("grille-section").style.display = "block";
     // Réinitialiser la grille ici
   }
   ```

5. **À prévoir côté JS**
   - Un module `blindtest-core.js` pour gérer la logique du blindtest (playlist, réponses, classement).
   - Un appel à `switchToBlindtest()` pour activer le mode, et à `switchToGrille()` pour revenir à la grille.

Cette base permet de démarrer le front du blindtest sans casser la structure existante, tout en gardant la possibilité de revenir à la grille à tout moment.

# Structure Modulaire TypeScript & Vite - Grille Twitch

## 📁 Organisation des fichiers (2025)

### `src/modules/config.ts`

**Configuration globale et constantes**

- `CONFIG` - Paramètres de la grille, zoom, révélations
- `THEMES` - Définition des thèmes visuels
- `PRIZE_ICONS` - Icônes par type de prix
- **Lots spéciaux (consoles) récupérés dynamiquement via l’API `/api/grid/special-prizes`**

### `src/modules/notifications.ts`

**Système de notifications**

- `NotificationManager` - Classe pour gérer les notifications
- Méthodes : `show()`, `success()`, `error()`, `info()`, `warning()`
- Instance globale : `notifications`

### `src/modules/grid-core.ts`, `grid-rendering.ts`, `grid-animations.ts`

**Gestionnaire de la grille et rendu Canvas**

- `GridManager` - Classe principale pour la grille
- Rendu de la grille, cases spéciales, animations
- Gestion des interactions (zoom, déplacement)
- Méthodes principales :
  - `draw()` - Rendu principal
  - `centerViewOnCase()` - Centrage automatique
  - `goToConsoles()` - Navigation vers les consoles

### `src/modules/ui.ts`

**Interface utilisateur et interactions**

- `UIManager` - Classe pour gérer l'UI
- Mise à jour des statistiques, liste des révélations
- Gestion des prix spéciaux (affichage dynamique)
- Fonctions de test et contrôles
- Méthodes principales :
  - `updateStatsDisplay()` - MAJ des statistiques
  - `updateRevelationsList()` - MAJ de la liste
  - `updateSpecialPrizesDisplay()` - MAJ des prix spéciaux

### `src/modules/websocket.ts`

**Communication WebSocket**

- `WebSocketManager` - Classe pour Socket.io
- Gestion des événements en temps réel
- Synchronisation avec le serveur
- Événements gérés :
  - `connect/disconnect` - Connexion
  - `gridState` - État initial
  - `caseRevealed` - Nouvelle révélation
  - `gridReset` - Réinitialisation

### `src/modules/music-display.ts`, `music-sync.ts`

**Gestion et synchronisation de la musique SoundCloud**

- Contrôle du widget SoundCloud via l’API officielle
- Animation de l’interface selon l’état de la musique

### `src/main.ts`

**Point d'entrée principal**

- `GrilleTwitchApp` - Classe principale de l'application
- Initialisation de tous les composants (UI, grille, WebSocket, musique)
- Gestion de l'état global (`window.gameState`)

## 🌐 Variables globales

- `window.gameState` - État principal de l'application
- `window.grid` - Instance du gestionnaire de grille
- `window.ui` - Instance du gestionnaire UI
- `wsManager` - Instance du gestionnaire WebSocket
- `notifications` - Instance du gestionnaire de notifications

## 🎯 Avantages de cette structure

✅ **Modulaire** - Chaque fichier a une responsabilité claire  
✅ **Maintenable** - Code organisé et facile à modifier  
✅ **Réutilisable** - Composants indépendants  
✅ **Debuggable** - Erreurs localisées plus facilement  
✅ **Professionnel** - Structure standard pour les applications web modernes  
✅ **Extensible** - Facile d'ajouter de nouvelles fonctionnalités  
✅ **Synchronisé** - Cohérence front/back grâce à l’API REST

**Point d'entrée principal**

- `GrilleTwitchApp` - Classe principale de l'application
- Initialisation de tous les composants
- Gestion de l'état global (`window.gameState`)

## 🔄 Flux de données

1. **Initialisation** (`main.js`)

   - Création de l'état global
   - Instanciation des gestionnaires
   - Chargement des données initiales

2. **Événements temps réel** (`websocket.js`)

   - Réception des événements serveur
   - Mise à jour de l'état global
   - Déclenchement des mises à jour UI/Grid

3. **Rendu** (`grid.js`)

   - Lecture de l'état global
   - Rendu Canvas optimisé
   - Gestion des animations

4. **Interface** (`ui.js`)
   - Lecture de l'état global
   - Mise à jour des éléments DOM
   - Gestion des interactions utilisateur

## 🌐 Variables globales

- `window.gameState` - État principal de l'application
- `window.grid` - Instance du gestionnaire de grille
- `window.ui` - Instance du gestionnaire UI
- `wsManager` - Instance du gestionnaire WebSocket
- `notifications` - Instance du gestionnaire de notifications

## 🎯 Avantages de cette structure

✅ **Modulaire** - Chaque fichier a une responsabilité claire  
✅ **Maintenable** - Code organisé et facile à modifier  
✅ **Réutilisable** - Composants indépendants  
✅ **Debuggable** - Erreurs localisées plus facilement  
✅ **Professionnel** - Structure standard pour les applications web  
✅ **Extensible** - Facile d'ajouter de nouvelles fonctionnalités
