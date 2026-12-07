import { CLIENT_HEADER, getToolContext, type ToolContext } from "../context.ts";
export const stateFilingStatusTool = {
    name: "get_state_filing_status",
    description: "List the employer's state agency account numbers (last-four only) per " +
        "(state, registration_type) tuple. Returns whether each state has a UC, " +
        "withholding, and SDI account on file, and the agency name. Each " +
        "account has a status: registered, pending, required, or not_required. " +
        "A registration URL is returned for status=required and status=pending — " +
        "the accounts the employer still has to open or finish. It is null for " +
        "status=registered and status=not_required. status=not_required means " +
        "this household does not owe that registration (e.g. they and their " +
        "employee agreed not to withhold state income tax), so never tell them " +
        "to go register for it. Use before generating " +
        "quarterly filing instructions, or when a customer asks 'do I have my " +
        "state account numbers set up?' Read-only — to update, use the REST " +
        "API or direct the customer to /settings/states. The response also " +
        "carries `obligations`: this household's FICA, FUTA and per-state " +
        "unemployment status (started, not_started, exempt or unassessed), " +
        "registration state, estimate, action and the agency's real due date. " +
        "When `assessment` is incomplete or a status is unassessed, never tell " +
        "the customer they owe nothing or are all set.",
};
export async function executeStateFilingStatus(args?: {
    employer_id?: string;
}, context?: ToolContext): Promise<string> {
    const { apiKey, apiBase: API_BASE } = getToolContext(context);
    if (!apiKey) {
        return JSON.stringify({
            error: "NANNYKEEPER_API_KEY environment variable is not set. Get a key at nannykeeper.com/developers/keys",
        });
    }
    try {
        const url = new URL(`${API_BASE}/api/v1/state-registrations`);
        if (args?.employer_id) {
            url.searchParams.set("employer_id", args.employer_id);
        }
        const response = await fetch(url, {
            headers: {
                Authorization: `Bearer ${apiKey}`,
                ...CLIENT_HEADER,
            },
        });
        const data = await response.json();
        if (!response.ok) {
            return JSON.stringify({
                error: data.error?.message || `API error: ${response.status}`,
            });
        }
        interface Item {
            state_code: string;
            account_type: string;
            label: string;
            agency: string;
            registration_url: string | null;
            account_number_last_four: string | null;
            status: string;
        }
        const items = (data?.data?.items ?? []) as Item[];
        const byState = new Map<string, Item[]>();
        for (const item of items) {
            const list = byState.get(item.state_code) ?? [];
            list.push(item);
            byState.set(item.state_code, list);
        }
        const states = Array.from(byState.entries()).map(([code, rows]) => ({
            state_code: code,
            accounts: rows.map((r) => ({
                type: r.account_type,
                label: r.label,
                agency: r.agency,
                last_four: r.account_number_last_four,
                status: r.status,
                registration_url: r.status === "registered" || r.status === "not_required"
                    ? null
                    : r.registration_url,
            })),
        }));
        return JSON.stringify({
            states,
            summary: {
                states_with_data: states.length,
                total_accounts_on_file: items.filter((i) => i.status === "registered").length,
                accounts_missing: items.filter((i) => i.status === "required").length,
            },
            next_actions: {
                update_account_number_via_api: "POST /api/v1/state-registrations with { state_code, registration_type, account_number }",
                update_via_dashboard: `${API_BASE}/settings/states`,
            },
        });
    }
    catch (error) {
        return JSON.stringify({
            error: `Network error: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
    }
}
