import { Router } from "express";
import { validateParams, validateQuery } from "../../../middleware/validate.js";
import { catchAsync } from "../../../utils/catchAsync.utils.js";
import authMiddleware from "../../../middleware/auth/authenticate.middleware.js";
import { authorize } from "../../../middleware/auth/rbac.middleware.js";
import { MatchController } from "../controller/match.controller.js";
import { listMatchesQueryODT, matchIdParamsODT } from "../validator/match.validator.js";

const router = Router();
router.use(authMiddleware());

/**
 * GET /api/matches?jobId=&stage=: a job seeker's matches, or a recruiter's company matches.
 * Latest conversation first. 200 { matches: Match[] } where Match =
 *   { id, stage, stageChangedAt, score, matchedAt, lastMessageAt,
 *     job: { id, title, status, company: { name, slug, logoKey } },
 *     candidate: { id, fullName, headline, location, experienceLevel } }
 * 403 recruiter without company · 422 bad filter
 */
router.get(
  "/",
  authorize("match", "list"),
  validateQuery(listMatchesQueryODT),
  catchAsync(MatchController.list),
);

/**
 * GET /api/matches/:id: one match, plus explanation { score, matchedSkills, missingSkills }.
 * 200 { match } · 404 not found or not a participant
 */
router.get(
  "/:id",
  authorize("match", "read"),
  validateParams(matchIdParamsODT),
  catchAsync(MatchController.getById),
);

export default router;
