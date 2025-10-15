// Chargement unique de la base et du module path
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.join(__dirname, "../../../data/grid.db");
const db = new Database(dbPath);
// Gestion typée des sections de blindtest
export type SectionBlindtest = {
  id: number;
  nom: string;
  categorie: string;
  sousCategorie: string; // pour compatibilité affichage
  sousCategories: string[]; // toutes les sous-catégories sélectionnées
  etat: "ouverte" | "fermée";
  participants: string[];
  participantActivity: Map<string, number>; // pseudo -> timestamp dernière activité
  questions?: any[];
  running?: boolean;
  creator?: string; // créateur de la section (pour sections privées)
  isPrivate?: boolean; // si la section est privée
};

let sections: SectionBlindtest[] = [];
let nextId = 1;

export function createSection({
  nom,
  categorie,
  sousCategorie,
  sousCategories,
  creator,
  isPrivate,
}: {
  nom: string;
  categorie: string;
  sousCategorie: string;
  sousCategories?: string[];
  creator?: string;
  isPrivate?: boolean;
}): SectionBlindtest | null {
  // Par défaut, si sousCategories non fourni, on utilise [sousCategorie]
  const sousCats =
    sousCategories && sousCategories.length ? sousCategories : [sousCategorie];

  // Pour les sections publiques, empêche doublon sur la même combinaison catégorie/sous-catégories
  // Pour les sections privées, on permet les doublons car elles sont créées par des utilisateurs différents
  if (
    !isPrivate &&
    sections.find(
      (s) =>
        s.categorie === categorie &&
        JSON.stringify(s.sousCategories) === JSON.stringify(sousCats) &&
        s.etat === "ouverte" &&
        !s.isPrivate
    )
  ) {
    return null;
  }

  const section: SectionBlindtest = {
    id: nextId++,
    nom,
    categorie,
    sousCategorie,
    sousCategories: sousCats,
    etat: "ouverte",
    participants: [],
    participantActivity: new Map(),
    creator,
    isPrivate: !!isPrivate,
  };
  sections.push(section);
  return section;
}

export function listSections(): SectionBlindtest[] {
  return sections.filter((s) => s.etat === "ouverte");
}

// Mettre à jour l'activité d'un participant
export function updateParticipantActivity(
  sectionId: number,
  pseudo: string
): boolean {
  const section = sections.find(
    (s) => s.id === sectionId && s.etat === "ouverte"
  );
  if (!section || !section.participants.includes(pseudo)) return false;

  section.participantActivity.set(pseudo, Date.now());
  return true;
}

// Vérifier si des participants sont actifs (activité < 60 secondes)
export function hasActiveParticipants(sectionId: number): boolean {
  const section = sections.find(
    (s) => s.id === sectionId && s.etat === "ouverte"
  );
  if (!section) return false;

  const now = Date.now();
  const activeThreshold = 60 * 1000; // 60 secondes

  for (const [pseudo, lastActivity] of section.participantActivity.entries()) {
    if (now - lastActivity < activeThreshold) {
      console.log(
        `[SECTION] Participant actif dans section ${sectionId}: ${pseudo} (${Math.round(
          (now - lastActivity) / 1000
        )}s ago)`
      );
      return true;
    }
  }

  console.log(`[SECTION] Aucun participant actif dans section ${sectionId}`);
  return false;
}

// Supprimer une section
export function removeSection(sectionId: number): boolean {
  const index = sections.findIndex((s) => s.id === sectionId);
  if (index === -1) return false;

  sections.splice(index, 1);
  console.log(`[SECTION] Section ${sectionId} supprimée`);

  // Notifier les participants de la fermeture
  const io = (globalThis as any).io as import("socket.io").Server | undefined;
  if (io) {
    io.emit("sections-updated");
    io.emit(`section-closed-${sectionId}`);
  }

  return true;
}

export async function joinSection(
  id: number,
  pseudo: string
): Promise<SectionBlindtest | null> {
  const section = sections.find((s) => s.id === id && s.etat === "ouverte");
  if (!section) return null;
  if (!section.participants.includes(pseudo)) {
    section.participants.push(pseudo);

    // Notifier les mises à jour de sections
    const io = (globalThis as any).io as import("socket.io").Server | undefined;
    if (io) {
      io.emit("sections-updated");
      io.emit("section-participant-joined", { sectionId: id, pseudo });
    }
  }

  // Mettre à jour l'activité du participant
  section.participantActivity.set(pseudo, Date.now());

  // Récupérer l'état isolé du blindtest pour cette section
  const { getBlindtestState, setBlindtestState } = await import(
    "./api-blindtest.js"
  );
  const blindtestState = getBlindtestState(id);

  // Si le blindtest n'est pas encore lancé ET qu'il n'y a pas de questions, on lance automatiquement
  // Utiliser l'état isolé comme source de vérité
  if (
    !blindtestState.running &&
    blindtestState.questions.length === 0 &&
    section.participants.length > 0
  ) {
    const { selectBalancedQuestions } = await import("./blindtestPreparer.js");
    const questions = selectBalancedQuestions(
      section.categorie,
      section.sousCategories,
      db
    );

    // Mettre à jour l'état isolé
    setBlindtestState(id, { running: true, questions });

    // Synchronisation avec l'objet section pour compatibilité
    section.questions = questions;
    section.running = true;
  } else if (blindtestState.running && blindtestState.questions.length > 0) {
    // Si le blindtest est déjà en cours, synchroniser l'objet section
    section.questions = blindtestState.questions;
    section.running = true;
  }

  return section ?? null;
}

export function closeSection(id: number): SectionBlindtest | null {
  const section = sections.find((s) => s.id === id);
  if (!section) return null;
  section.etat = "fermée";
  return section;
}

export function getSectionsRaw() {
  return sections;
}
