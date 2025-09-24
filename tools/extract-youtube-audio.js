// Script Node.js pour extraire un extrait audio aléatoire de 20s d'une vidéo YouTube
// Nécessite : yt-dlp (https://github.com/yt-dlp/yt-dlp) et ffmpeg installés sur le système
// Usage : node extract-youtube-audio.js <url_youtube> <nom_fichier_sortie.mp3>

const { execSync } = require("child_process");
const fs = require("fs");

if (process.argv.length < 4) {
  console.log(
    "Usage : node extract-youtube-audio.js <url_youtube> <nom_fichier_sortie.mp3>"
  );
  process.exit(1);
}

const url = process.argv[2];
const output = process.argv[3];
const tmpAudio = "tmp_full_audio.mp3";

// 1. Télécharger l'audio complet
console.log("Téléchargement de l'audio...");
execSync(
  `yt-dlp -f bestaudio --extract-audio --audio-format mp3 -o "${tmpAudio}" "${url}"`,
  { stdio: "inherit" }
);

// 2. Récupérer la durée totale de l'audio
const ffprobe = require("ffprobe-sync");
const info = ffprobe(tmpAudio);
const duration = info.streams[0].duration;
if (!duration || duration < 21) {
  console.error("Audio trop court pour un extrait de 20s.");
  fs.renameSync(tmpAudio, output); // On garde tout de même l'audio complet
  process.exit(0);
}

// 3. Choisir un point de départ aléatoire
const start = Math.floor(Math.random() * (duration - 20));
console.log(`Découpage de l\'extrait : début à ${start}s`);

// 4. Découper l'extrait de 20s
execSync(
  `ffmpeg -y -i "${tmpAudio}" -ss ${start} -t 20 -acodec copy "${output}"`,
  { stdio: "inherit" }
);

// 5. Nettoyer
fs.unlinkSync(tmpAudio);
console.log("Extrait audio prêt :", output);
