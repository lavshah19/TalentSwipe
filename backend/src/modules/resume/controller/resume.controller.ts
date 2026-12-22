import type { Request, Response } from "express";
import { StatusCodes } from "../../../constant/statusCode.js";
import { ResumeService } from "../services/resume.service.js";
import type { ResumeIdParams } from "../validator/resume.validator.js";

export const ResumeController = {
  upload: async (req: Request, res: Response) => {
    // uploadSingleFile() has already guaranteed req.file
    const resume = await ResumeService.upload(req.user.id, req.file!);
    res
      .status(StatusCodes.CREATED)
      .json({ success: true, message: "Resume uploaded", data: { resume } });
  },

  listMine: async (req: Request, res: Response) => {
    const resumes = await ResumeService.listMine(req.user.id);
    res.status(StatusCodes.OK).json({ success: true, data: { resumes } });
  },

  getMine: async (req: Request, res: Response) => {
    const { id } = req.params as ResumeIdParams;
    const resume = await ResumeService.getMine(req.user.id, id);
    res.status(StatusCodes.OK).json({ success: true, data: { resume } });
  },

  getDraft: async (req: Request, res: Response) => {
    const { id } = req.params as ResumeIdParams;
    const { draft } = await ResumeService.getDraft(req.user.id, id);
    res.status(StatusCodes.OK).json({ success: true, data: { resumeId: id, draft } });
  },

  retry: async (req: Request, res: Response) => {
    const { id } = req.params as ResumeIdParams;
    const resume = await ResumeService.retry(req.user.id, id);
    res
      .status(StatusCodes.ACCEPTED)
      .json({ success: true, message: "Resume queued for processing", data: { resume } });
  },

  download: async (req: Request, res: Response) => {
    const { id } = req.params as ResumeIdParams;
    const data = await ResumeService.getDownloadUrl(req.user.id, id);
    res.set("Cache-Control", "no-store"); // the link is personal and short-lived
    res.status(StatusCodes.OK).json({ success: true, data });
  },
};
