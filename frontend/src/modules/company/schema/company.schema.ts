import { z } from "zod";
import { keysOf } from "@/constant/enums";
import { COMPANY_SIZE_LABELS } from "../constant/companyOptions";

// Mirrors the API's createCompanyODT; empty optional fields are "" here and left out on send.
const optional = (max: number) => z.string().trim().max(max, `At most ${max} characters`);

export const companySchema = z.object({
  name: z.string().trim().min(2, "Company name must be at least 2 characters").max(200),
  description: optional(5000),
  website: z.union([z.literal(""), z.url({ protocol: /^https?$/, error: "Use a full link like https://example.com" }).max(500)]),
  industry: optional(100),
  size: z.enum(keysOf(COMPANY_SIZE_LABELS)).or(z.literal("")),
  location: optional(200),
});

export type CompanyValues = z.infer<typeof companySchema>;
