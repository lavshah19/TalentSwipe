export const MATCH_MESSAGES = {
  title: "It's a match!",
  forCandidate: (company: string, job: string) => `${company} is interested in you for ${job}.`,
  forRecruiters: (candidate: string, job: string) => `${candidate} matched with ${job}.`,
  stageTitle: "Application update",
  forCandidateStage: (job: string, stage: string) =>
    `Your application for ${job} moved to ${stage}.`,
  forRecruitersWithdrawn: (candidate: string, job: string) => `${candidate} withdrew from ${job}.`,
} as const;
