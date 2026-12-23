import type { ExperienceLevel } from "@/modules/candidate/types";

export type ResumeStatus = "UPLOADED" | "PROCESSING" | "PROCESSED" | "FAILED";

export interface ResumeSummary {
  id: string;
  fileName: string;
  sizeBytes: number;
  status: ResumeStatus;
  error: string | null;
  createdAt: string;
  processedAt: string | null;
}

// What the AI read from the resume (GET …/resumes/:id/draft). Dates are "YYYY-MM" or null.
export interface ResumeDraft {
  headline: string | null;
  summary: string | null;
  location: string | null;
  yearsOfExperience: number | null;
  experienceLevel: ExperienceLevel | null;
  skills: { name: string; slug: string; years: number | null }[];
  experiences: {
    company: string;
    title: string;
    location: string | null;
    startDate: string | null;
    endDate: string | null;
    description: string | null;
  }[];
  educations: {
    institution: string;
    degree: string | null;
    fieldOfStudy: string | null;
    startDate: string | null;
    endDate: string | null;
    grade: string | null;
  }[];
}
