import type { ExperienceLevel, WorkMode } from "@/constant/enums";
import type { EmploymentType } from "@/modules/job/types";

interface Scored {
  score: number; // 0–100
  matchedSkills: string[];
  missingSkills: string[]; // required skills the candidate lacks
}

// GET /api/feed/jobs
export interface JobFeedItem extends Scored {
  job: {
    id: string;
    title: string;
    description: string;
    employmentType: EmploymentType;
    workMode: WorkMode;
    experienceLevel: ExperienceLevel;
    location: string | null;
    salaryMin: number | null;
    salaryMax: number | null;
    currency: string | null;
    company: { name: string; slug: string; logoKey: string | null };
  };
}

// GET /api/jobs/:id/feed (no name until there's a match)
export interface CandidateFeedItem extends Scored {
  interestedInYou: boolean;
  candidate: {
    id: string;
    headline: string | null;
    summary: string | null;
    location: string | null;
    experienceLevel: ExperienceLevel | null;
    yearsOfExperience: number | null;
    preferredWorkMode: WorkMode | null;
    skills: string[];
    experiences: { title: string; company: string; startDate: string | null; endDate: string | null }[];
  };
}

export interface JobFeedFilters {
  workMode?: WorkMode;
  experienceLevel?: ExperienceLevel;
  location?: string;
}
