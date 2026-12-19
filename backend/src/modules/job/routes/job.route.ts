import { Router } from "express";
import { validateBody, validateParams, validateQuery } from "../../../middleware/validate.js";
import { catchAsync } from "../../../utils/catchAsync.utils.js";
import authMiddleware from "../../../middleware/auth/authenticate.middleware.js";
import { authorize } from "../../../middleware/auth/rbac.middleware.js";
import { JobController } from "../controller/job.controller.js";
import {
  createJobODT,
  jobIdParamsODT,
  listMyJobsQueryODT,
  updateJobODT,
} from "../validator/job.validator.js";

const router = Router();
router.use(authMiddleware());

const withId = validateParams(jobIdParamsODT);

// Recruiter side (company-scoped in JobService)
router.post(
  "/",
  authorize("job", "create"),
  validateBody(createJobODT),
  catchAsync(JobController.create),
);
router.get(
  "/mine",
  authorize("job", "list"),
  validateQuery(listMyJobsQueryODT),
  catchAsync(JobController.listMine),
);
router.patch(
  "/:id",
  authorize("job", "update"),
  withId,
  validateBody(updateJobODT),
  catchAsync(JobController.update),
);
for (const action of ["publish", "pause", "close"] as const) {
  router.post(
    `/:id/${action}`,
    authorize("job", "update"),
    withId,
    catchAsync(JobController.changeStatus(action)),
  );
}

// Anyone signed in (drafts only for the owning company). After /mine so "mine" isn't an id.
router.get("/:id", authorize("job", "read"), withId, catchAsync(JobController.getById));

export default router;
