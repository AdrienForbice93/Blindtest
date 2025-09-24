// --- Gestion du blocage rate limit YouTube global ---
let ytRateLimitCount = 0;
let ytRateLimitBlockedUntil = 0;
const YT_RATE_LIMIT_MAX = 3;
const YT_RATE_LIMIT_BLOCK_MS = 60 * 60 * 1000; // 1h

import express, { Request, Response, Router } from "express";
import path from "path";
import fs from "fs";
import { spawn } from "child_process";
// @ts-ignore
import db from "../../data/grid.db"; // Adapter selon ton accès DB

const router: Router = express.Router();

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function getTempFilename(ext: string = "mp3"): string {
  return path.join(
    __dirname,
    "../../data/",
    `blindtest_${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`
  );
}

router.get("/media/:questionId", async (req: Request, res: Response) => {
  // Si blocage global actif, refuser immédiatement
  if (ytRateLimitBlockedUntil > Date.now()) {
    return res
      .status(429)
      .json({
        error: "Rate limit YouTube détecté. Attendez 1h avant de réessayer.",
      });
  }
  try {
    const questionId = req.params.questionId;
    // Récupérer la question depuis la base
    const question = db
      .prepare("SELECT * FROM blindtest_questions WHERE id = ?")
      .get(questionId);
    if (!question)
      return res.status(404).json({ error: "Question introuvable" });

    let images: string[] = [];
    let youtubeLinks: string[] = [];
    try {
      images = JSON.parse(question.images);
    } catch {}
    try {
      youtubeLinks = JSON.parse(question.youtubeLinks);
    } catch {}

    const mode = Math.random() < 0.5 ? "image" : "video";

    if (mode === "image" && images.length > 0) {
      const img = pickRandom(images);
      return res.json({ type: "image", url: img });
    }

    if (youtubeLinks.length === 0) {
      if (images.length > 0) {
        const img = pickRandom(images);
        return res.json({ type: "image", url: img });
      }
      return res.status(404).json({ error: "Aucun média disponible" });
    }

    const ytUrl = pickRandom(youtubeLinks);
    const mediaType = Math.random() < 0.5 ? "audio" : "video";
    const ext = mediaType === "audio" ? "mp3" : "mp4";
    const tempFile = getTempFilename(ext);

    // Récupérer la durée de la vidéo
    const probe = spawn("yt-dlp", ["--get-duration", ytUrl]);
    let probeErr = "";
    let duration = 0;
    let probeData = "";
    probe.stdout.on("data", (d: Buffer) => {
      probeData += d.toString();
    });
    probe.stderr.on("data", (d: Buffer) => {
      probeErr += d.toString();
    });
    probe.on("close", () => {
      const afterProbe = async () => {
        // Détection rate limit dans la sortie d'erreur
        if (probeErr.includes("rate-limited by YouTube")) {
          ytRateLimitCount++;
          if (ytRateLimitCount >= YT_RATE_LIMIT_MAX) {
            ytRateLimitBlockedUntil = Date.now() + YT_RATE_LIMIT_BLOCK_MS;
            ytRateLimitCount = 0;
            return res
              .status(429)
              .json({
                error:
                  "Rate limit YouTube détecté 3 fois de suite. Blocage 1h.",
              });
          }
          return res
            .status(429)
            .json({ error: "Rate limit YouTube détecté. Pause temporaire." });
        } else {
          ytRateLimitCount = 0;
        }
        const parts = probeData.trim().split(":").map(Number);
        if (parts.length === 3)
          duration = parts[0] * 3600 + parts[1] * 60 + parts[2];
        else if (parts.length === 2) duration = parts[0] * 60 + parts[1];
        else duration = Number(parts[0]);
        if (!duration || duration < 21) duration = 60;
        const start = Math.floor(Math.random() * (duration - 20));
        let ffmpegArgs: string[];
        if (mediaType === "audio") {
          ffmpegArgs = [
            "-ss",
            start.toString(),
            "-i",
            ytUrl,
            "-t",
            "20",
            "-vn",
            "-acodec",
            "mp3",
            "-y",
            tempFile,
          ];
        } else {
          ffmpegArgs = [
            "-ss",
            start.toString(),
            "-i",
            ytUrl,
            "-t",
            "20",
            "-an",
            "-vcodec",
            "libx264",
            "-y",
            tempFile,
          ];
        }
        const ffmpeg = spawn("ffmpeg", ffmpegArgs);
        ffmpeg.on("close", async (code: number) => {
          await new Promise((resolve) => setTimeout(resolve, 25000)); // 25s même en cas d'erreur
          if (code !== 0)
            return res.status(500).json({ error: "Erreur ffmpeg" });
          const fileUrl = `/blindtest/tmp/${path.basename(tempFile)}`;
          res.json({ type: mediaType, url: fileUrl });
          setTimeout(() => {
            fs.unlink(tempFile, () => {});
          }, 5 * 60 * 1000);
        });
      };
      afterProbe();
    });
  } catch (e: any) {
    res.status(500).json({ error: "Erreur serveur", details: e.message });
  }
});

router.use("/tmp", express.static(path.join(__dirname, "../../data")));

export default router;
