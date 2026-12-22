import type { Request, Response } from "express";
import { StatusCodes } from "../../../constant/statusCode.js";
import { CandidateService } from "../services/candidate.service.js";
import { ProfileConfirmService } from "../services/profileConfirm.service.js";
import type { ConfirmProfileInput } from "../validator/confirmProfile.validator.js";
import type { UpdateCandidateProfileInput } from "../validator/candidate.validator.js";

export const CandidateController = {
  getMe: async (req: Request, res: Response) => {
    const profile = await CandidateService.getMyProfile(req.user.id);
    res.status(StatusCodes.OK).json({ success: true, data: { profile } });
  },

  confirmProfile: async (req: Request, res: Response) => {
    const profile = await ProfileConfirmService.confirm(
      req.user.id,
      req.body as ConfirmProfileInput,
    );
    res
      .status(StatusCodes.OK)
      .json({ success: true, message: "Profile confirmed", data: { profile } });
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
