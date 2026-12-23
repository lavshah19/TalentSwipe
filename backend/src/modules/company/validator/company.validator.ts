import { z } from "zod";
import { CompanySize } from "../../../generated/prisma/client.js";

// null clears a field (on update); leaving it out keeps it.
const optionalText = (max: number) => z.string().trim().min(1).max(max).nullish();

export const createCompanyODT = z.object({
  name: z.string().trim().min(2, "Company name must be at least 2 characters").max(200),
  description: optionalText(5000),
  website: z
    .url({ protocol: /^https?$/, error: "Website must be an http(s) URL" })
    .max(500)
    .nullish(),
  industry: optionalText(100),
  size: z.enum(CompanySize).nullish(),
  location: optionalText(200),
});

export const updateCompanyODT = createCompanyODT
  .partial()
  .refine((body) => Object.keys(body).length > 0, "Send at least one field to update");

export const companySlugParamsODT = z.object({
  slug: z.string().min(1).max(200),
});

export type CreateCompanyInput = z.infer<typeof createCompanyODT>;
export type UpdateCompanyInput = z.infer<typeof updateCompanyODT>;
export type CompanySlugParams = z.infer<typeof companySlugParamsODT>;
