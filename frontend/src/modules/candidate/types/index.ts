import type { ResumeSummary } from "@/modules/resume/types";

export type WorkMode = "ONSITE" | "REMOTE" | "HYBRID";
export type ExperienceLevel = "INTERN" | "JUNIOR" | "MID" | "SENIOR" | "LEAD" | "EXECUTIVE";
export type Source = "AI" | "MANUAL";

// Mirrors GET /api/candidates/me (backend candidate.route.ts). Dates are ISO strings.
export interface CandidateProfile {
  id: string;
  headline: string | null;
  summary: string | null;
  location: string | null;
  experienceLevel: ExperienceLevel | null;
  preferredWorkMode: WorkMode | null;
  openToWork: boolean;
  yearsOfExperience: number | null;
  skills: { id: string; name: string; slug: string; yearsOfExperience: number | null; source: Source }[];
  experiences: {
    id: string;
    company: string;
    title: string;
    location: string | null;
    startDate: string | null;
    endDate: string | null;
    description: string | null;
  }[];
  educations: {
    id: string;
    institution: string;
    degree: string | null;
    fieldOfStudy: string | null;
    startDate: string | null;
    endDate: string | null;
    grade: string | null;
  }[];
  activeResumeId: string | null;
  activeResume: ResumeSummary | null;
  latestResume: ResumeSummary | null;
}

export type ProfileBasicsInput = Partial<Pick<CandidateProfile, "location" | "preferredWorkMode" | "openToWork">>;
