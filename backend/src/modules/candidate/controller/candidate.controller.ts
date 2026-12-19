import type { Request, Response } from "express";
import { StatusCodes } from "../../../constant/statusCode.js";
import { CandidateService } from "../services/candidate.service.js";
import type { UpdateCandidateProfileInput } from "../validator/candidate.validator.js";

export const CandidateController = {
  getMe: async (req: Request, res: Response) => {
    const profile = await CandidateService.getMyProfile(req.user.id);
    res.status(StatusCodes.OK).json({ success: true, data: { profile } });
  },

  updateMe: async (req: Request, res: Response) => {
    const profile = await CandidateService.updateMyProfile(
      req.user.id,
      req.body as UpdateCandidateProfileInput,
    );
    res
      .status(StatusCodes.OK)
      .json({ success: true, message: "Profile updated", data: { profile } });
  },
};
