import type { Request, Response } from "express";
import { StatusCodes } from "../../../constant/statusCode.js";
import { MatchService } from "../services/match.service.js";
import type { MatchIdParams } from "../validator/match.validator.js";

export const MatchController = {
  list: async (req: Request, res: Response) => {
    const matches = await MatchService.listMine(req.user.id, req.query);
    res.status(StatusCodes.OK).json({ success: true, data: { matches } });
  },

  getById: async (req: Request, res: Response) => {
    const { id } = req.params as MatchIdParams;
    const match = await MatchService.getMine(req.user.id, id);
    res.status(StatusCodes.OK).json({ success: true, data: { match } });
  },
};
