import { Router } from "express";
import { validateBody, validateParams } from "../../../middleware/validate.js";
import { catchAsync } from "../../../utils/catchAsync.utils.js";
import authMiddleware from "../../../middleware/auth/authenticate.middleware.js";
import { authorize } from "../../../middleware/auth/rbac.middleware.js";
import { CompanyController } from "../controller/company.controller.js";
import {
  companySlugParamsODT,
  createCompanyODT,
  updateCompanyODT,
} from "../validator/company.validator.js";

const router = Router();

router.post(
  "/",
  authMiddleware(),
  authorize("company", "create"),
  validateBody(createCompanyODT),
  catchAsync(CompanyController.create),
);
router.get(
  "/me",
  authMiddleware(),
  authorize("company", "read"),
  catchAsync(CompanyController.getMine),
);
router.patch(
  "/me",
  authMiddleware(),
  authorize("company", "update"),
  validateBody(updateCompanyODT),
  catchAsync(CompanyController.updateMine),
);
// Public company page. Registered after /me so "me" is never read as a slug.
router.get("/:slug", validateParams(companySlugParamsODT), catchAsync(CompanyController.getPublic));

export default router;
