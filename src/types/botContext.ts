export interface BotContext {
  sendMessage: (channel: string, message: string) => void;
  blindtestLeaderboard: Record<string, number>;
  blindtestAnswers?: string[];
  blindtestAnswer?: string;
  blindtestWinners?: string[];
  blindtestCurrentWinners?: string[];
  isBlindtestLocked?: () => boolean;
  lockBlindtest?: () => void;
  io?: any;
  // Nouvelles propriétés pour le multi-section
  getSectionBlindtestData?: (sectionId: number) => {
    answers: string[];
    answer: string;
    leaderboard: Record<string, number>;
    currentWinners: string[];
    isLocked: boolean;
  };
  updateSectionLeaderboard?: (
    sectionId: number,
    username: string,
    points: number
  ) => void;
  getCurrentSection?: () => number; // Section active
  setCurrentSection?: (sectionId: number) => void;
}
