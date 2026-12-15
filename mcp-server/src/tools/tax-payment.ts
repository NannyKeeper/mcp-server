import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { CLIENT_HEADER, getToolContext, type ToolContext } from "../context.ts";
import { publicDescriptions, toolResult } from "../public-profile.ts";
export interface RecordTaxPaymentArgs {
    year: number;
    quarter: number;
    destination: string;
    expected_amount?: number;
    amount?: number;
    payment_date?: string;
    payment_method?: string;
    confirmation_number?: string;
    notes?: string;
    closes_filing?: boolean;
    idempotency_key: string;
    employer_id?: string;
}
export async function executeRecordTaxPayment(args: RecordTaxPaymentArgs, context?: ToolContext): Promise<string> {
    const { apiKey, apiBase } = getToolContext(context);
    if (!apiKey) {
        return JSON.stringify({
            error: "NANNYKEEPER_API_KEY environment variable is not set. Get a key at nannykeeper.com/developers/keys",
        });
    }
    const { idempotency_key: idempotencyKey, ...body } = args;
    try {
        const response = await fetch(`${apiBase}/api/v1/taxes/payments`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json",
                "Idempotency-Key": idempotencyKey,
                ...CLIENT_HEADER,
            },
            body: JSON.stringify(body),
        });
        const data = await response.json();
        if (!response.ok) {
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
export function registerRecordTaxPayment(server: McpServer, context: ToolContext | undefined, employerId: z.ZodOptional<z.ZodString>): void {
    server.tool("record_tax_payment", context?.publicConnection ? publicDescriptions.record_tax_payment : ("Record that the household PAID a quarter's tax to the IRS or a state agency, as the Taxes page's \"I've paid " +
        "this\" does; once the payment covers what is owed, NannyKeeper stops reminding them about it. NannyKeeper " +
        "never sends the payment: only call this " +
        "after the user tells you they paid. First call get_quarter_taxes for the same year and quarter. `destination` is " +
        "\"federal\" or a state_destinations id from that answer. Send exactly one figure: `expected_amount` when they paid " +
        "the amount get_quarter_taxes showed (federal.due_now, or that destination's amount_owed), or `amount` with what " +
        "they actually paid. A state `amount` below what is owed counts as an installment and the reminders continue; " +
        "if the agency billed exactly that amount and the user says it settles the filing, also send closes_filing true. " +
        "If the answer is figures_changed, the figure moved since you read it: show the user the " +
        "new figure and ask before trying again. figure_unavailable, nothing_due or annual_filing_needs_amount mean " +
        "NannyKeeper will not confirm a figure here: ask the user what they paid and send it as `amount`. " +
        "already_recorded_different means a different payment is already on file and nothing was recorded: tell the " +
        "user and ask. already_settled means the user already marked that filing paid; changes are made on the Taxes " +
        "page. A recorded answer can carry warnings: other_period_open means another period, open_period, still shows " +
        "as unpaid and is more likely what this payment was for. The payment stands where you sent it: relay the " +
        "warning's message to the user, and if it was for open_period, remove it with remove_tax_payment and record " +
        "it again for that period (never record it twice). Pass the " +
        "user's own date as payment_date when you know it; it defaults to today in US Eastern time. Use one new " +
        "idempotency_key per payment and reuse it only to retry that same payment. already_recorded true means " +
        "nothing new was written. This tool only ADDS a payment: it cannot change one already recorded " +
        "(its method, confirmation number, date or amount), and calling it again with amount records a second " +
        "payment. To undo a payment recorded by mistake, call remove_tax_payment with payment.id from the answer; " +
        "for any other correction, send the user to the Taxes page in NannyKeeper. " +
        "For a household other than the key's own, pass its employer_id."), {
        year: z.number().int().min(2020).max(2100).describe("The tax year, for example 2026."),
        quarter: z.number().int().min(1).max(4).describe("The calendar quarter, 1 to 4."),
        destination: z
            .string()
            .max(64)
            .describe("\"federal\", or a state_destinations id from get_quarter_taxes, for example MD-UI."),
        expected_amount: z
            .number()
            .min(0.01)
            .max(1000000)
            .optional()
            .describe("Paid as shown: the dollar figure get_quarter_taxes returned for this destination. Send this or amount, never both."),
        amount: z
            .number()
            .min(0.01)
            .max(1000000)
            .optional()
            .describe("What the household actually paid, in dollars to the cent. Send this or expected_amount, never both."),
        payment_date: z
            .string()
            .regex(/^\d{4}-\d{2}-\d{2}$/)
            .optional()
            .describe("Optional. The day they paid, YYYY-MM-DD. Defaults to today in US Eastern time."),
        payment_method: z
            .enum(["eftps", "check", "direct_pay", "state_portal", "carrier_portal", "other"])
            .optional()
            .describe("Optional. How they paid: eftps or direct_pay for the IRS, state_portal or carrier_portal for a state."),
        confirmation_number: z.string().max(100).optional().describe("Optional. The confirmation number the IRS or agency gave them."),
        notes: z.string().max(500).optional().describe("Optional. A note to keep with the payment."),
        closes_filing: z
            .boolean()
            .optional()
            .describe("Optional, with amount on a state agency only: the user's figure closes that filing, as \"I paid a different amount\" on the Taxes page does."),
        idempotency_key: z
            .string()
            .min(8)
            .max(255)
            .describe("A new unique string (a UUID) for this payment. Reuse it only to retry the same payment after an error."),
        employer_id: employerId,
    }, {
        title: "Record Tax Payment",
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: true,
    }, async (args) => toolResult(await executeRecordTaxPayment(args, context), context?.publicConnection));
}
export interface RemoveTaxPaymentArgs {
    payment_id: string;
    employer_id?: string;
}
export async function executeRemoveTaxPayment(args: RemoveTaxPaymentArgs, context?: ToolContext): Promise<string> {
    const { apiKey, apiBase } = getToolContext(context);
    if (!apiKey) {
        return JSON.stringify({
            error: "NANNYKEEPER_API_KEY environment variable is not set. Get a key at nannykeeper.com/developers/keys",
        });
    }
    const query = args.employer_id ? `?employer_id=${encodeURIComponent(args.employer_id)}` : "";
    try {
        const response = await fetch(`${apiBase}/api/v1/taxes/payments/${encodeURIComponent(args.payment_id)}${query}`, { method: "DELETE", headers: { Authorization: `Bearer ${apiKey}`, ...CLIENT_HEADER } });
        const data = await response.json();
        if (!response.ok) {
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
export function registerRemoveTaxPayment(server: McpServer, context: ToolContext | undefined, employerId: z.ZodOptional<z.ZodString>): void {
    server.tool("remove_tax_payment", context?.publicConnection ? publicDescriptions.remove_tax_payment : ("Remove a tax payment that was recorded by mistake, as Remove in the Taxes page's payment history does. " +
        "Once it is gone, NannyKeeper reminds the household about what it covered again. It does not touch money: " +
        "NannyKeeper never sent the payment. Confirm with the user which payment (amount, date, payee) before " +
        "calling. payment_id is payment.id from record_tax_payment's answer. The answer names what was removed and " +
        "re-reads the quarter in quarter_taxes. not_found means no such payment in this household (it may already " +
        "be removed); owner_only means only the household's owner can remove it, on the Taxes page. " +
        "For a household other than the key's own, pass its employer_id."), {
        payment_id: z.string().uuid().describe("The payment's id: payment.id from record_tax_payment's answer."),
        employer_id: employerId,
    }, {
        title: "Remove Tax Payment",
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: true,
    }, async (args) => toolResult(await executeRemoveTaxPayment(args, context), context?.publicConnection));
}
