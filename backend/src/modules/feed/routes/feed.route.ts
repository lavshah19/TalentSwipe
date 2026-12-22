import { Router } from "express";
import { validateParams, validateQuery } from "../../../middleware/validate.js";
import { catchAsync } from "../../../utils/catchAsync.utils.js";
import authMiddleware from "../../../middleware/auth/authenticate.middleware.js";
import { authorize } from "../../../middleware/auth/rbac.middleware.js";
import { FeedController } from "../controller/feed.controller.js";
import { jobIdParamsODT } from "../../job/validator/job.validator.js";
import { jobFeedQueryODT } from "../validator/feed.validator.js";

const router = Router();
router.use(authMiddleware());

/**
 * GET /api/feed/jobs?workMode=&experienceLevel=&location=: the job seeker's deck, best first
 * (up to 20). Swiped jobs never come back, so fetching again gives the next cards.
 * 200 { items: { job, score (0-100), matchedSkills: string[], missingSkills: string[] }[] }
 *   job = { id, title, description, employmentType, workMode, experienceLevel, location,
 *           salaryMin, salaryMax, currency, publishedAt, company: { name, slug, logoKey } }
 *   missingSkills = required skills the candidate doesn't have
 * 404 not a job seeker · 422 bad filter
 */
router.get(
  "/jobs",
  authorize("job", "list"),
  validateQuery(jobFeedQueryODT),
  catchAsync(FeedController.jobs),
);

// Mounted at /api/jobs (next to the job routes), so the URL reads as part of the job.
export const jobFeedRouter = Router();
jobFeedRouter.use(authMiddleware());

/**
 * GET /api/jobs/:id/feed: candidates for one of the recruiter's own OPEN jobs, best first (up
 * to 20). Candidates who already swiped right come first. Only open-to-work candidates with a
 * confirmed resume; no names (shown after a match).
 * 200 { items: { candidate, score, matchedSkills, missingSkills, interestedInYou }[] }
 *   candidate = { id, headline, summary, location, experienceLevel, yearsOfExperience,
 *                 preferredWorkMode, skills: string[], experiences: (last 3) }
 * 403 no company · 404 not your job · 409 job isn't OPEN
 */
jobFeedRouter.get(
  "/:id/feed",
  authorize("candidate", "read"),
  validateParams(jobIdParamsODT),
  catchAsync(FeedController.candidates),
);

export default router;
