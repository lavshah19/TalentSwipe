import { Router } from "express";
import { validateParams } from "../../../middleware/validate.js";
import { uploadSingleFile } from "../../../middleware/upload.middleware.js";
import { catchAsync } from "../../../utils/catchAsync.utils.js";
import authMiddleware from "../../../middleware/auth/authenticate.middleware.js";
import { authorize } from "../../../middleware/auth/rbac.middleware.js";
import { ResumeController } from "../controller/resume.controller.js";
import { RESUME_FORM_FIELD, RESUME_MAX_BYTES } from "../constant/resumeLimits.js";
import { resumeIdParamsODT } from "../validator/resume.validator.js";

// Mounted at /api/candidates/me/resumes: always the signed-in candidate's own resumes.
const router = Router();
router.use(authMiddleware());

const withId = validateParams(resumeIdParamsODT);

/** POST multipart/form-data, field "file": a PDF up to 5 MB. 201 { resume } · 400 not a PDF · 413 too big */
router.post(
  "/",
  authorize("resume", "create"),
  uploadSingleFile(RESUME_FORM_FIELD, RESUME_MAX_BYTES),
  catchAsync(ResumeController.upload),
);
/** GET: all uploads, newest first. 200 { resumes } */
router.get("/", authorize("resume", "read"), catchAsync(ResumeController.listMine));
/** GET :id: one upload and its processing status. 200 { resume } · 404 */
router.get("/:id", authorize("resume", "read"), withId, catchAsync(ResumeController.getMine));
/**
 * GET :id/draft: what the AI read from the resume, for the review screen. 200 { resumeId, draft }
 * where draft = { headline, summary, location, yearsOfExperience, experienceLevel,
 *   skills: { name, slug, years }[], experiences: { company, title, location, startDate, endDate,
 *   description }[], educations: { institution, degree, fieldOfStudy, startDate, endDate, grade }[] }
 * Dates are "YYYY-MM" or null (endDate null = current). 404 · 409 not processed yet
 */
router.get(
  "/:id/draft",
  authorize("resume", "read"),
  withId,
  catchAsync(ResumeController.getDraft),
);
/** POST :id/retry: process a FAILED (or stuck UPLOADED) resume again. 202 { resume } · 404 · 409 */
router.post(
  "/:id/retry",
  authorize("resume", "create"),
  withId,
  catchAsync(ResumeController.retry),
);
/** GET :id/download: a 5-minute presigned link. 200 { url, expiresAt } · 404 */
router.get(
  "/:id/download",
  authorize("resume", "read"),
  withId,
  catchAsync(ResumeController.download),
);

export default router;
