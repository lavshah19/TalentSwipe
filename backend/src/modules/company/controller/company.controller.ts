import type { Request, Response } from "express";
import { StatusCodes } from "../../../constant/statusCode.js";
import { CompanyService } from "../services/company.service.js";
import type {
  CompanySlugParams,
  CreateCompanyInput,
  UpdateCompanyInput,
} from "../validator/company.validator.js";

// plain object of arrow functions: safe to pass to the router unbound
export const CompanyController = {
  create: async (req: Request, res: Response) => {
    const company = await CompanyService.create(req.user.id, req.body as CreateCompanyInput);
    res.status(StatusCodes.CREATED).json({
      success: true,
      message: "Company created",
      data: { company, isCompanyAdmin: true },
    });
  },

  getMine: async (req: Request, res: Response) => {
    const data = await CompanyService.getMine(req.user.id);
    res.status(StatusCodes.OK).json({ success: true, data });
  },

  updateMine: async (req: Request, res: Response) => {
    const company = await CompanyService.updateMine(req.user.id, req.body as UpdateCompanyInput);
    res.status(StatusCodes.OK).json({
      success: true,
      message: "Company updated",
      data: { company },
    });
  },

  getPublic: async (req: Request, res: Response) => {
    const { slug } = req.params as CompanySlugParams;
    const company = await CompanyService.getPublic(slug);
    res.status(StatusCodes.OK).json({ success: true, data: { company } });
  },
};
