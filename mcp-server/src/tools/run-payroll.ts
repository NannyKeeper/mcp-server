import { CLIENT_HEADER, getToolContext, type ToolContext } from "../context.ts";
import type { ReimbursementLine } from "./reimbursements.ts";
export async function executeRunPayroll(args: {
    employer_id?: string;
    employee_id: string;
    pay_period_start: string;
    pay_period_end: string;
    pay_date?: string;
    pay_frequency: string;
    regular_hours?: number;
    overtime_hours?: number;
    holiday_hours?: number;
    vacation_hours?: number;
    sick_hours?: number;
    bonus?: number;
    other_earnings?: number;
    bonus_overtime_treatment?: "included" | "excluded_discretionary" | "excluded_gift";
    payment_method?: string;
    notes?: string;
    confirm_large_payroll?: boolean;
    confirm_ach_debit?: boolean;
    voluntary_set_aside?: {
        skip?: boolean;
        amount?: number;
    };
    reimbursements?: ReimbursementLine[];
    off_cycle?: boolean;
    idempotency_key?: string;
}, context?: ToolContext): Promise<string> {
    const { apiKey, apiBase: API_BASE } = getToolContext(context);
    if (!apiKey) {
        return JSON.stringify({
            error: "NANNYKEEPER_API_KEY environment variable is not set. Get a key at nannykeeper.com/developers/keys",
        });
    }
    try {
        const headers: Record<string, string> = {
            Authorization: `Bearer ${apiKey}`,
            ...CLIENT_HEADER,
            "Content-Type": "application/json",
        };
        if (args.idempotency_key) {
            headers["Idempotency-Key"] = args.idempotency_key;
        }
        const response = await fetch(`${API_BASE}/api/v1/payroll/run`, {
            method: "POST",
            headers,
            body: JSON.stringify({
                employer_id: args.employer_id,
                pay_period_start: args.pay_period_start,
                pay_period_end: args.pay_period_end,
                ...(args.pay_date ? { pay_date: args.pay_date } : {}),
                pay_frequency: args.pay_frequency,
                employees: [
                    {
                        employee_id: args.employee_id,
                        regular_hours: args.regular_hours,
                        overtime_hours: args.overtime_hours,
                        ...(args.holiday_hours !== undefined ? { holiday_hours: args.holiday_hours } : {}),
                        ...(args.vacation_hours !== undefined ? { vacation_hours: args.vacation_hours } : {}),
                        ...(args.sick_hours !== undefined ? { sick_hours: args.sick_hours } : {}),
                        bonus: args.bonus,
                        other_earnings: args.other_earnings,
                        ...(args.bonus_overtime_treatment
                            ? { bonus_overtime_treatment: args.bonus_overtime_treatment }
                            : {}),
                        payment_method: args.payment_method || "check",
                        ...(args.voluntary_set_aside
                            ? { voluntary_set_aside: args.voluntary_set_aside }
                            : {}),
                        ...(args.reimbursements?.length
                            ? { reimbursements: args.reimbursements }
                            : {}),
                    },
                ],
                notes: args.notes,
                ...(args.confirm_large_payroll !== undefined
                    ? { confirm_large_payroll: args.confirm_large_payroll }
                    : {}),
                ...(args.confirm_ach_debit !== undefined
                    ? { confirm_ach_debit: args.confirm_ach_debit }
                    : {}),
                ...(args.off_cycle !== undefined ? { off_cycle: args.off_cycle } : {}),
            }),
        });
        const data = await response.json();
        if (!response.ok) {
            if (response.status === 429) {
                return JSON.stringify({
                    error: "Rate limit exceeded. Please wait before retrying.",
                });
            }
            if (data.error?.example) {
                return JSON.stringify({
                    error: data.error.message || `API error: ${response.status}`,
                    validation_details: data.error.details,
                    example_request: data.error.example,
                    docs_url: data.error.docs_url,
                });
            }
            return JSON.stringify({
                error: data.error?.message || `API error: ${response.status}`,
                code: data.error?.code,
                details: data.error?.details,
            });
        }
        return JSON.stringify(data);
    }
    catch (error) {
        return JSON.stringify({
            error: `Network error: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
    }
}
