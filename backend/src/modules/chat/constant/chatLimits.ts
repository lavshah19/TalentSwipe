import { MatchStage } from "../../../generated/prisma/client.js";

export const MESSAGE_MAX_CHARS = 4000;
export const HISTORY_PAGE_SIZE = 30;
export const RATE_LIMIT = { messages: 20, windowSeconds: 10 } as const;

// A rejected or withdrawn match keeps its history, but nobody can write anymore.
export const READ_ONLY_STAGES: MatchStage[] = [MatchStage.REJECTED, MatchStage.WITHDRAWN];

export const matchRoom = (matchId: string) => `match:${matchId}`;
export const PREVIEW_CHARS = 120;
