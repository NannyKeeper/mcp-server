import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { CLIENT_HEADER, getToolContext, type ToolContext } from "../context.ts";
import { EMPLOYER_ID_OPTIONAL } from "../params.ts";
import { toolResult } from "../public-profile.ts";
export const voidPayrollTool = {
    name: "void_payroll",
    description: "Void a payroll that has not moved any money: a draft, or a scheduled direct deposit whose bank debit has " +
        "not started. Two steps. First call it with payroll_id only: nothing is voided, and you get the payroll " +
        "(employees, pay period, gross, pay date) and a confirmation_code that works for 10 minutes. Show the user " +
        "that payroll and ask them to confirm. Only after they say yes, call it again with the same payroll_id, the " +
        "confirmation_code and a short reason. A payroll with money already on the move (approved, processing, " +
        "funded or paid) or a completed one is refused with code payroll_not_voidable_via_api and an app_url: give " +
        "the user that link to void it in the NannyKeeper app, and do not retry. If the code is refused " +
        "(confirmation_expired, confirmation_invalid, payroll_changed), start again from the first step and confirm " +
        "with the user again. For a household other than the key's own, pass its employer_id.",
} as const;
const VOID_PAYROLL_PUBLIC_DESCRIPTION = "Void a payroll that has not moved any money: a draft, or a scheduled direct deposit whose debit has not started. Two steps: call with payroll_id only to get the payroll and a confirmation_code (nothing is voided), show the user that payroll and get their explicit confirmation, then call again with the code and a reason. A payroll with money already on the move, or a completed one, is refused with an app_url; give the user that link and do not retry.";
export async function executeVoidPayroll(args: {
    payroll_id: string;
    confirmation_code?: string;
    reason?: string;
    employer_id?: string;
}, context?: ToolContext): Promise<string> {
    const { apiKey, apiBase } = getToolContext(context);
    if (!apiKey) {
        return JSON.stringify({
            error: "NANNYKEEPER_API_KEY environment variable is not set. Get a key at nannykeeper.com/developers/keys",
        });
    }
    try {
        const response = await fetch(`${apiBase}/api/v1/payroll/${encodeURIComponent(args.payroll_id)}/void`, {
            method: "POST",
            headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", ...CLIENT_HEADER },
            body: JSON.stringify({
                ...(args.confirmation_code ? { confirmation_code: args.confirmation_code } : {}),
                ...(args.reason ? { reason: args.reason } : {}),
                ...(args.employer_id ? { employer_id: args.employer_id } : {}),
            }),
        });
        const data = await response.json();
        if (!response.ok) {
            if (response.status === 429) {
                return JSON.stringify({ error: "Rate limit exceeded. Please wait before retrying." });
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
export function registerVoidPayroll(server: McpServer, context?: ToolContext) {
    server.tool(voidPayrollTool.name, context?.publicConnection ? VOID_PAYROLL_PUBLIC_DESCRIPTION : voidPayrollTool.description, {
        payroll_id: z.string().uuid().describe("The payroll id from get_payroll, list_payrolls or run_payroll."),
        confirmation_code: z
            .string()
            .min(1)
            .max(1024)
            .optional()
            .describe("Leave it out on the first call. Then pass the code the first call returned, only after the user confirmed."),
        reason: z
            .string()
            .trim()
            .min(1)
            .max(500)
            .optional()
            .describe("Required with confirmation_code: why the payroll is being voided, in a few words (for example 'Wrong hours')."),
        employer_id: EMPLOYER_ID_OPTIONAL,
    }, {
        title: "Void Payroll",
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: false,
        openWorldHint: true,
    }, async (args) => toolResult(await executeVoidPayroll(args, context), context?.publicConnection));
}
