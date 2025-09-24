# Instructions Copilot pour GrilleTwitch

Ce projet est une application de grille interactive Twitch avec les caractéristiques suivantes :

## Architecture du projet
- **Backend**: Node.js avec Express et Socket.io
- **Frontend**: HTML5 Canvas pour la visualisation de la grille
- **Base de données**: SQLite pour la persistance
- **Intégration Twitch**: TMI.js pour le chat et les événements

## Composants principaux
1. **GridManager** (`src/gridManager.js`) - Gestion de la grille de 1 million de cases
2. **TwitchBot** (`src/twitchBot.js`) - Intégration avec l'API Twitch et gestion des événements
3. **Interface web** (`public/`) - Visualisation temps réel de la grille

## Fonctionnalités
- Grille de 1 000 000 de cases (1000x1000)
- Révélation automatique lors d'abonnements/dons Twitch
- Système de lots avec différentes raretés
- Interface web temps réel avec zoom et navigation
- Stockage persistent des révélations

## Conventions de code
- Utiliser des commentaires explicites en français
- Privilégier la lisibilité et la maintenabilité
- Gérer les erreurs de manière appropriée
- Utiliser des événements WebSocket pour les mises à jour temps réel

## Configuration
- Les variables d'environnement sont dans `.env`
- La base de données SQLite est créée automatiquement dans `data/`
