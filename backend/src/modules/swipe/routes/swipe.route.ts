import { Router } from "express";
import { validateBody } from "../../../middleware/validate.js";
import { catchAsync } from "../../../utils/catchAsync.utils.js";
import authMiddleware from "../../../middleware/auth/authenticate.middleware.js";
import { authorize } from "../../../middleware/auth/rbac.middleware.js";
import { SwipeController } from "../controller/swipe.controller.js";
import { swipeODT } from "../validator/swipe.validator.js";

const router = Router();
router.use(authMiddleware());

/**
 * POST /api/swipes: like (RIGHT) or pass (LEFT).
 *   job seeker: { jobId, direction }            recruiter: { jobId, candidateId, direction }
 * Swiping again changes the direction. Both sides RIGHT → a match.
 * 200 { matched: boolean, matchId? }
 * 403 recruiter without company · 404 job/candidate not found (or not your job) · 409 job not
 * open / candidate not open to work · 422 invalid body or wrong fields for your role
 */
router.post(
  "/",
  authorize("swipe", "create"),
  validateBody(swipeODT),
  catchAsync(SwipeController.swipe),
);

export default router;
