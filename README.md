# 🎯 GrilleTwitch - Grille Interactive de 1 Million de Cases

Une application interactive pour Twitch permettant aux abonnés et donateurs de révéler des cases sur une grille de 1 million de cases et de gagner des lots.

## 🚀 Fonctionnalités

- **Grille de 1 000 000 de cases** (1000x1000) avec visualisation interactive
- **Intégration Twitch complète** : abonnements, donations, chat
- **Système de lots** avec différentes raretés (common, uncommon, rare, epic, legendary)
- **Interface web temps réel** avec zoom, navigation et mises à jour instantanées
- **Base de données persistante** pour sauvegarder l'état de la grille
- **Mode simulation** pour les tests sans configuration Twitch

## 🛠️ Installation et Configuration

### 1. Installation des dépendances ()

```bash
npm install
```

### 2. Configuration Twitch

1. Copiez le fichier `.env.example` vers `.env`
2. Obtenez un token OAuth Twitch sur [https://twitchapps.com/tmi/](https://twitchapps.com/tmi/)
3. Remplissez vos informations dans le fichier `.env` :

```env
TWITCH_BOT_USERNAME=votre_bot_username
TWITCH_OAUTH_TOKEN=oauth:votre_token_ici
TWITCH_CHANNEL=#votre_channel
PORT=3000
```

### 3. Lancement

**Mode développement (avec rechargement automatique ) "frontend" :**

```bash
npm run build && npm run dev
```

**Mode production "racine" :**

```bash
npm run build && npm start
```

L'application sera accessible sur `http://localhost:3001`

## 🎮 Utilisation

## 💬 Commandes Twitch Chat

Voici la liste complète des commandes disponibles dans le chat Twitch :

| Commande             | Description                                                               | Condition         |
| -------------------- | ------------------------------------------------------------------------- | ----------------- |
| `!reveal <numéro>`   | Révèle la case du numéro donné (si vous avez un token)                    | 1 token requis    |
| `!reveal? <numéro>`  | Affiche l'état d'une case (révélée ou non, par qui, prix, console proche) | Libre             |
| `!random`            | Révèle une case aléatoire (si vous avez un token)                         | 1 token requis    |
| `!stats`             | Affiche les statistiques de la grille (nombre de cases révélées)          | Libre             |
| `!coins`             | Récupère 25 coins toutes les 5 minutes (ou 100 à la première utilisation) | Libre             |
| `!give`              | Échange 1000 coins contre 1 token de révélation                           | 1000 coins requis |
| `!tokens`            | Affiche le nombre de tokens de révélation que vous possédez               | Libre             |
| `!lagrille`          | Explique le concept de la grille et comment obtenir des tokens            | Libre             |
| `!addtoken <pseudo>` | (admin) Ajoute 1 token à un utilisateur dans la liste failedTokens        | Admin seulement   |

**En mode simulation uniquement** :

| Commande         | Description                             |
| ---------------- | --------------------------------------- |
| `!pause`         | Met en pause la simulation d'événements |
| `!resume`        | Reprend la simulation                   |
| `!case <numéro>` | Révèle une case spécifique (test)       |
| `!grille`        | Affiche l'état de la grille (test)      |

---

### Événements automatiques

- **Abonnements** : Révélation automatique d'une case
- **Renouvellements** : Révélation automatique d'une case
- **Donations** (100+ bits) : Révélation automatique d'une case

### Interface Web

- **Zoom** : Molette de souris ou boutons de zoom
- **Navigation** : Cliquer-glisser pour se déplacer dans la grille
- **Panneau des révélations** : Historique des dernières révélations en temps réel

## 📊 Système de Lots

La grille contient :

- **3 consoles à gagner** (lots spéciaux, placés à des cases précises) :
  - Xbox Series X
  - PlayStation 5
  - Nintendo Switch 2
- **Coins** :
  - 100 coins (environ 30% des cases)
  - 500 coins (environ 15% des cases)
  - 1000 coins (environ 7% des cases)
- **Cases vides** : environ 37% des cases

| Type    | Quantité approx. | Exemple/valeur      |
| ------- | ---------------- | ------------------- |
| Console | 3                | Xbox, PS5, Switch 2 |
| Coins   | 299 997          | 100 coins           |
| Coins   | 149 000          | 500 coins           |
| Coins   | 72 000           | 1000 coins          |
| Vide    | 479 000          | Aucun lot           |

Les consoles sont uniques et attribuées à des cases secrètes. Les autres lots sont répartis aléatoirement sur la grille.

<!-- Titre déjà présent en haut, section supprimée pour éviter le double H1 -->

## 🚀 Fonctionnalités principales

- Grille de 1 000 000 cases (1000x1000) affichée en temps réel
- Révélation automatique de cases via événements Twitch (abonnements, dons, etc.)
- Système de lots avec raretés et jackpots
- Interface web réactive (zoom, navigation, notifications, musique)
- Mises à jour instantanées via WebSocket
- Stockage persistant (SQLite)
- Configuration centralisée via variables d'environnement (aucune IP codée en dur)

## 🏗️ Architecture technique

### Backend (Node.js + Express)

- Serveur Express (API REST, WebSocket via Socket.io)
- Intégration Twitch (TMI.js)
- Persistance : SQLite (création auto dans `data/`)
- Gestion de la grille : `src/gridManager.js`
- Bot Twitch : `src/twitchBot.js`

### Frontend (HTML5 + JS + Canvas)

- Visualisation de la grille (Canvas)
- Modules JS pour l'UI, la grille, la musique, les notifications, etc. (`public/js/`)
- WebSocket natif pour la synchro temps réel
- Configuration dynamique via variables d'environnement (voir ci-dessous)

### Structure réelle des fichiers

```
├── server.js                # Serveur principal Express/Socket.io
├── src/
│   ├── gridManager.js       # Gestion de la grille et des lots (backend)
│   └── twitchBot.js         # Bot Twitch et gestion des événements (backend)
├── public/
│   ├── index.html           # Interface web
│   ├── styles.css           # Styles principaux
│   └── js/                  # Modules JS frontend (voir détails ci-dessous)
├── data/
│   ├── grid.db              # Base SQLite (créée automatiquement)
│   └── backups/             # Sauvegardes automatiques
├── .env                     # Variables d'environnement backend
├── package.json             # Dépendances et scripts
└── README.md
```

#### Détail des modules frontend (`public/js/`)

- `main.js` : Point d'entrée, initialisation
- `grid-core.js` : Logique de la grille
- `grid-rendering.js` : Affichage Canvas
- `grid-animations.js` : Animations de révélation
- `grid-interactions.js` : Navigation, zoom, clics
- `notifications.js` : Affichage des notifications
- `music-display.js`, `music-sync.js` : Contrôle musical
- `websocket.js` : Connexion WebSocket
- `config.js` : Chargement dynamique de l'URL backend

## ⚙️ Configuration & variables d'environnement

### Backend (`.env` à la racine)

- `PORT` : Port du serveur (défaut : 3000)
- `TWITCH_BOT_USERNAME` : Nom du bot Twitch
- `TWITCH_OAUTH_TOKEN` : Token OAuth Twitch (préfixe `oauth:`)
- `TWITCH_CHANNEL` : Nom du canal Twitch (préfixe `#`)

### Frontend

- L'URL du backend est chargée dynamiquement via la variable d'environnement et le module `config.js`.
- **Aucune IP ou URL n'est codée en dur** dans le code frontend ou backend.

## 🛠️ Commandes disponibles

- `npm install` : Installe les dépendances
- `npm run dev` : Démarre le serveur en mode développement (avec hot reload)
- `npm start` : Démarre le serveur en mode production

## 🧪 Mode test / simulation

Si la configuration Twitch est absente, le serveur démarre en mode simulation :

- Génération automatique d'événements de test
- Interface de test accessible via l'overlay web
- Révélation manuelle de cases possible

## 📝 Bonnes pratiques & sécurité

- **Jamais d'adresse IP ou d'URL codée en dur** : tout passe par les variables d'environnement
- **Centralisation de la configuration** : `.env` pour le backend, chargement dynamique pour le frontend
- **Sauvegardes régulières** de la base dans `data/backups/`

## 📝 TODO / améliorations futures

- [ ] Authentification pour l'administration
- [ ] Statistiques avancées et analytics
- [ ] Intégration Twitch EventSub
- [ ] Thèmes personnalisables pour l'overlay
- [ ] Support multi-langues
- [ ] API pour intégrations tierces

## 🤝 Contribution

Les contributions sont les bienvenues ! Merci d'ouvrir une issue ou une pull request pour toute suggestion ou amélioration.

## 📄 Licence

MIT License — voir le fichier LICENSE pour plus de détails.

---

Créé avec ❤️ pour la communauté Twitch
