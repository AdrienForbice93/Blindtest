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
}
