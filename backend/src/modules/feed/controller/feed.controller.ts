import type { Request, Response } from "express";
import { StatusCodes } from "../../../constant/statusCode.js";
import { FeedService } from "../services/feed.service.js";
import type { JobIdParams } from "../../job/validator/job.validator.js";

export const FeedController = {
  jobs: async (req: Request, res: Response) => {
    const items = await FeedService.jobsForCandidate(req.user.id, req.query);
    res.status(StatusCodes.OK).json({ success: true, data: { items } });
  },

  candidates: async (req: Request, res: Response) => {
    const items = await FeedService.candidatesForJob(req.user.id, (req.params as JobIdParams).id);
    res.status(StatusCodes.OK).json({ success: true, data: { items } });
  },
};
