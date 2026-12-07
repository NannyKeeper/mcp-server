import { z } from "zod";
export const MAX_REIMBURSEMENT_LINES = 10;
export const reimbursementLineSchema = z.object({
    type: z
        .enum(["transit", "parking", "mileage", "other"])
        .describe("transit, parking, mileage or other"),
    description: z.string().max(200).optional().describe("Optional. What it was for, as the pay stub should show it."),
    amount: z
        .number()
        .min(0)
        .max(9999)
        .describe("Dollars. For a mileage line send 0 with the miles: NannyKeeper prices the miles and ignores this amount. " +
        "A mileage line with an amount and no miles is refused; pay a non-mileage amount on an other line."),
    miles: z
        .number()
        .min(0)
        .max(9999)
        .optional()
        .describe("Mileage lines: the miles driven this pay period."),
    rate_per_mile: z
        .number()
        .min(0)
        .max(5)
        .optional()
        .describe("Optional, mileage lines only, for a rate below the IRS rate. Leave it out and NannyKeeper uses the rate the " +
        "household set for the employee, else the IRS business mileage rate it holds for the pay period and pay date. " +
        "Either way the miles are never priced above that IRS rate. If it holds no IRS rate for that year, the payroll is " +
        "refused with mileage_rate_unavailable even with rate_per_mile, because a rate cannot be checked against the cap."),
});
export const reimbursementsParam = z
    .array(reimbursementLineSchema)
    .max(MAX_REIMBURSEMENT_LINES)
    .optional()
    .describe("Optional. Up to 10 reimbursements paid with this paycheck: mileage, transit, parking or other. " +
    "NannyKeeper adds them to net pay, outside gross pay, without calculating tax on them. A transit or parking " +
    "line that would take the employee's total for the pay date's month over the IRS monthly limit is refused, " +
    "and the refusal says how much is left; pay the rest as other_earnings, which counts as wages. A line in a " +
    "year whose limit NannyKeeper does not hold comes back with a warning. " +
    'Mileage example: [{"type":"mileage","miles":42,"amount":0}].');
export type ReimbursementLine = z.infer<typeof reimbursementLineSchema>;
