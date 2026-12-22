import type { Request, Response } from "express";
import { StatusCodes } from "../../../constant/statusCode.js";
import { SwipeService } from "../services/swipe.service.js";
import type { SwipeInput } from "../validator/swipe.validator.js";

export const SwipeController = {
  swipe: async (req: Request, res: Response) => {
    const data = await SwipeService.swipe(req.user.id, req.body as SwipeInput);
    res.status(StatusCodes.OK).json({ success: true, data });
  },
};
