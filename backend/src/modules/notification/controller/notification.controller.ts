import type { Request, Response } from "express";
import { StatusCodes } from "../../../constant/statusCode.js";
import { NotificationService } from "../services/notification.service.js";
import type { ListNotificationsQuery, MarkReadInput } from "../validator/notification.validator.js";

export const NotificationController = {
  list: async (req: Request, res: Response) => {
    const { unread } = req.query as unknown as ListNotificationsQuery;
    const data = await NotificationService.listMine(req.user.id, unread);
    res.status(StatusCodes.OK).json({ success: true, data });
  },

  markRead: async (req: Request, res: Response) => {
    const data = await NotificationService.markRead(req.user.id, req.body as MarkReadInput);
    res.status(StatusCodes.OK).json({ success: true, data });
  },
};
