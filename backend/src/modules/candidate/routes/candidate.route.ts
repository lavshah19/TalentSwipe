import { Router } from "express";
import { validateBody } from "../../../middleware/validate.js";
import { catchAsync } from "../../../utils/catchAsync.utils.js";
import authMiddleware from "../../../middleware/auth/authenticate.middleware.js";
import { authorize } from "../../../middleware/auth/rbac.middleware.js";
import { CandidateController } from "../controller/candidate.controller.js";
import { updateCandidateProfileODT } from "../validator/candidate.validator.js";
import { confirmProfileODT } from "../validator/confirmProfile.validator.js";

const router = Router();
router.use(authMiddleware());

/**
 * GET /api/candidates/me: the signed-in job seeker's profile.
 * 200 { success, data: { profile } }, where profile is:
 *   id, userId, headline, summary, location, experienceLevel, preferredWorkMode, openToWork,
 *   yearsOfExperience: number | null,
 *   skills: { id, name, slug, yearsOfExperience: number | null, source: "AI" | "MANUAL" }[]  (A→Z)
 *   experiences: WorkExperience[]  (current job first, then newest)
 *   educations: Education[]        (same order)
 *   activeResumeId, activeResume: ResumeSummary | null   (the confirmed resume used for matching)
 *   latestResume: ResumeSummary | null                    (the newest upload, any status)
 *   embeddedAt, createdAt, updatedAt
 * ResumeSummary = { id, fileName, status: UPLOADED|PROCESSING|PROCESSED|FAILED, error,
 *                   createdAt, processedAt }
 * 404 for a user without a candidate profile (e.g. a recruiter).
 */
router.get("/me", authorize("candidate", "read"), catchAsync(CandidateController.getMe));

/**
 * PATCH /api/candidates/me: edit the profile basics. Body (all optional, at least one;
 * null clears a field): headline, summary, location, preferredWorkMode, experienceLevel,
 * openToWork. Skills, experiences and educations change through confirm (below).
 * 200 → same shape as GET. 403 for recruiters, 422 for invalid input.
 */
router.patch(
  "/me",
  authorize("candidate", "update"),
  validateBody(updateCandidateProfileODT),
  catchAsync(CandidateController.updateMe),
);

/**
 * POST /api/candidates/me/profile/confirm: make reviewed resume data the live profile.
 * Body: the draft from GET /api/candidates/me/resumes/:id/draft, edited, plus `resumeId` and an
 * optional `edited: boolean` per skill/experience/education (true → source MANUAL, else AI).
 * Replaces all skills, experiences and educations, updates headline, summary, location,
 * yearsOfExperience, experienceLevel and sets activeResumeId, in one transaction.
 * 200 { profile } (same shape as GET /me) · 404 resume not found · 409 not processed · 422
 */
router.post(
  "/me/profile/confirm",
  authorize("candidate", "update"),
  validateBody(confirmProfileODT),
  catchAsync(CandidateController.confirmProfile),
);

export default router;
