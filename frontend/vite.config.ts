import { defineConfig } from "vite";
import { visualizer } from "rollup-plugin-visualizer";
import viteCompression from "vite-plugin-compression";

// Utilisation de la variable d'environnement pour le proxy
const backendUrl = process.env.VITE_BACKEND_URL || "http://localhost:3000";

export default defineConfig({
  root: ".",
  build: {
    outDir: "dist",
    assetsDir: "assets",
    sourcemap: false, // true pour debug, false pour prod
    minify: "esbuild",
    cssCodeSplit: true,
    rollupOptions: {
      input: {
        main: "./index.html",
        participant: "./src/participant.ts",
      },
      output: {
        entryFileNames: (chunkInfo) => {
          if (chunkInfo.name === "participant") return "assets/participant.js";
          return "assets/[name]-[hash].js";
        },
        manualChunks: {
          // Exemple de split: vendor: ['tmi.js']
        },
      },
      plugins: [
        visualizer({
          filename: "./dist/stats.html",
          open: false,
          gzipSize: true,
          brotliSize: true,
        }),
      ],
    },
  },
  server: {
    open: true,
    port: 3001,
    host: true,
    strictPort: true,
    proxy: {
      "/api": backendUrl,
      "/media": backendUrl,
      "/socket.io": {
        target: backendUrl,
        ws: true,
      },
    },
  },
  preview: {
    port: 4173,
  },
  optimizeDeps: {
    include: [], // Ajoute ici les libs à pré-optimiser si besoin
  },
  plugins: [viteCompression({ algorithm: "brotliCompress" })],
});
