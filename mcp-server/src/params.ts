import { z } from "zod";
export const EMPLOYER_ID_OPTIONAL = z
    .string()
    .uuid()
    .optional()
    .describe("Optional. Leave it out to use the household your API key belongs to. Pass it only when one account manages several households; list_employees returns it.");
