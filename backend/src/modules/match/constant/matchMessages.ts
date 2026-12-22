export const MATCH_MESSAGES = {
  title: "It's a match!",
  forCandidate: (company: string, job: string) => `${company} is interested in you for ${job}.`,
  forRecruiters: (candidate: string, job: string) => `${candidate} matched with ${job}.`,
} as const;
