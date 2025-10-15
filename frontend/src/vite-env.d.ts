// Déclaration globale pour la navigation SPA
interface Window {
  route?: () => void;
  renderBlindtest?: () => void;
}
/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_BACKEND_URL?: string;
  // Ajoutez ici d'autres variables si besoin
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
