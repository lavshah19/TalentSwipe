import type { Request, Response } from "express";
import { StatusCodes } from "../../../constant/statusCode.js";
import { SkillService } from "../services/skill.service.js";
import type { SearchSkillsQuery } from "../validator/skill.validator.js";

export const SkillController = {
  search: async (req: Request, res: Response) => {
    const { q } = req.query as SearchSkillsQuery;
    const skills = await SkillService.search(q);
    res.status(StatusCodes.OK).json({ success: true, data: { skills } });
  },
};
