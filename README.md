# � BlindTest Musical - Application Web

Une application de BlindTest musical avec interface web, extraction audio YouTube, gestion des participants et intégration Twitch.

## � Fonctionnalités

- **BlindTest musical** avec extraits audio aléatoires
- **Extraction automatique d’extraits audio YouTube** (yt-dlp + ffmpeg)
- **Interface web responsive** (mobile & desktop)
- **Clavier virtuel customisé pour mobile**
- **Gestion des participants** (pseudo, avatar, réponses)
- **Intégration Twitch** (chat, événements)
- **WebSocket pour la synchronisation temps réel**
- **Stockage local des médias et réponses**
- **Configuration par variables d’environnement**

## �️ Installation

1. Installe les dépendances :
   ```bash
   npm install
   ```
2. Configure le backend et le frontend :
   - Copie `.env.example` vers `.env` et renseigne les variables (voir section Configuration).

## � Lancement

- **Frontend** :
  ```bash
  cd frontend
  npm run dev
  ```
- **Backend** :
  ```bash
  npm run start
  ```

## 🎤 Extraction d’extraits audio YouTube

Utilise le script :

```bash
node tools/extract-youtube-audio.js <url_youtube> <nom_fichier_sortie.mp3>
```

Nécessite `yt-dlp` et `ffmpeg` installés sur le système.

## ⚙️ Configuration

- `.env` (frontend) :
  ```
  VITE_BACKEND_URL=http://localhost:3000
  ```
- `.env` (backend) :
  ```
  TWITCH_BOT_USERNAME=...
  TWITCH_OAUTH_TOKEN=...
  TWITCH_CHANNEL=...
  PORT=3000
  ```

## 📁 Structure du projet

```
├── frontend/
│   ├── index.html
│   ├── participant.html
│   ├── public/
│   ├── src/
│   └── styles.css
├── backend/
│   ├── server.ts
│   └── ...
├── tools/
│   └── extract-youtube-audio.js
├── data/
│   ├── grid.db
│   └── extrait/
├── .env
├── package.json
└── README.md
```

## 📝 Bonnes pratiques

- Pas d’IP codée en dur : tout passe par les variables d’environnement
- Les médias et données locales sont ignorés par Git (`.gitignore`)
- Sécurité et confidentialité respectées

## 🤝 Contribution

Les contributions sont les bienvenues !  
Ouvre une issue ou une pull request pour toute suggestion.

## 📄 Licence

MIT License

---
