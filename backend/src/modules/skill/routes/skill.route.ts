import { Router } from "express";
import { validateQuery } from "../../../middleware/validate.js";
import { catchAsync } from "../../../utils/catchAsync.utils.js";
import authMiddleware from "../../../middleware/auth/authenticate.middleware.js";
import { SkillController } from "../controller/skill.controller.js";
import { searchSkillsODT } from "../validator/skill.validator.js";

const router = Router();

// Autocomplete for the job form and the profile editor: any signed-in user.
router.get(
  "/",
  authMiddleware(),
  validateQuery(searchSkillsODT),
  catchAsync(SkillController.search),
);

export default router;
