import { Router } from "express";
import { validateBody, validateParams, validateQuery } from "../../../middleware/validate.js";
import { catchAsync } from "../../../utils/catchAsync.utils.js";
import authMiddleware from "../../../middleware/auth/authenticate.middleware.js";
import { authorize } from "../../../middleware/auth/rbac.middleware.js";
import { MatchController } from "../controller/match.controller.js";
import {
  changeStageODT,
  listMatchesQueryODT,
  matchIdParamsODT,
} from "../validator/match.validator.js";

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

/**
 * PATCH /api/matches/:id/stage { stage, expectedStage }: move the application.
 *   recruiter: MATCHED → SCREENING → INTERVIEW → OFFER → HIRED (forward, may skip), or → REJECTED
 *   candidate: → WITHDRAWN.   HIRED / REJECTED / WITHDRAWN are final (chat becomes read-only).
 * The other side is notified (STAGE_CHANGED). 200 { match }
 * 403 your role can't set that stage · 404 not a participant · 409 not allowed from the current
 * stage, or expectedStage is stale (someone else changed it) · 422 invalid body
 */
router.patch(
  "/:id/stage",
  authorize("match", "update"),
  validateParams(matchIdParamsODT),
  validateBody(changeStageODT),
  catchAsync(MatchController.changeStage),
);

export default router;
