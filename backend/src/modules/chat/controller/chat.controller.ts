import type { Request, Response } from "express";
import { StatusCodes } from "../../../constant/statusCode.js";
import type { MatchIdParams } from "../../match/validator/match.validator.js";
import { ChatService } from "../services/chat.service.js";
import type { HistoryQuery } from "../validator/chat.validator.js";

export const ChatController = {
  history: async (req: Request, res: Response) => {
    const { id } = req.params as MatchIdParams;
    const data = await ChatService.history(req.user.id, id, req.query as unknown as HistoryQuery);
    res.status(StatusCodes.OK).json({ success: true, data });
  },
};
