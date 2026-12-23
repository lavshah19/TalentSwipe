export type SwipeDirection = "LEFT" | "RIGHT";

// POST /api/swipes: job seekers send { jobId }, recruiters { jobId, candidateId }.
export interface SwipeInput {
  jobId: string;
  candidateId?: string;
  direction: SwipeDirection;
}

export interface SwipeResult {
  matched: boolean;
  matchId?: string;
}
