import type { Request, Response } from "express";
import { StatusCodes } from "../../../constant/statusCode.js";
import { JobService } from "../services/job.service.js";
import type { JobAction } from "../constant/jobTransitions.js";
import type {
  CreateJobInput,
  JobIdParams,
  ListMyJobsQuery,
  UpdateJobInput,
} from "../validator/job.validator.js";

const MESSAGES: Record<JobAction, string> = {
  publish: "Job published",
  pause: "Job paused",
  close: "Job closed",
};

export const JobController = {
  create: async (req: Request, res: Response) => {
    const job = await JobService.create(req.user.id, req.body as CreateJobInput);
    res.status(StatusCodes.CREATED).json({ success: true, message: "Job created", data: { job } });
  },

  update: async (req: Request, res: Response) => {
    const { id } = req.params as JobIdParams;
    const job = await JobService.update(req.user.id, id, req.body as UpdateJobInput);
    res.status(StatusCodes.OK).json({ success: true, message: "Job updated", data: { job } });
  },

  // One handler per action, so the routes stay explicit: POST /jobs/:id/publish etc.
  changeStatus: (action: JobAction) => async (req: Request, res: Response) => {
    const { id } = req.params as JobIdParams;
    const job = await JobService.changeStatus(req.user.id, id, action);
    res.status(StatusCodes.OK).json({ success: true, message: MESSAGES[action], data: { job } });
  },

  listMine: async (req: Request, res: Response) => {
    const { status } = req.query as ListMyJobsQuery;
    const jobs = await JobService.listMine(req.user.id, status);
    res.status(StatusCodes.OK).json({ success: true, data: { jobs } });
  },

  getById: async (req: Request, res: Response) => {
    const { id } = req.params as JobIdParams;
    const job = await JobService.getVisible(req.user.id, id);
    res.status(StatusCodes.OK).json({ success: true, data: { job } });
  },
};
