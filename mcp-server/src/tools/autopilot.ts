import { CLIENT_HEADER, getToolContext, type ToolContext } from "../context.ts";
function missingKey(): string {
    return JSON.stringify({
        error: "NANNYKEEPER_API_KEY environment variable is not set. Autopilot management requires a Plus/Pro key: nannykeeper.com/developers/keys",
    });
}
export async function executeGetAutopilot(args: {
    employer_id?: string;
    employee_id?: string;
}, context?: ToolContext): Promise<string> {
    const { apiKey, apiBase: API_BASE } = getToolContext(context);
    if (!apiKey)
        return missingKey();
    try {
        const params = new URLSearchParams();
        if (args.employer_id)
            params.set("employer_id", args.employer_id);
        if (args.employee_id)
            params.set("employee_id", args.employee_id);
        const response = await fetch(`${API_BASE}/api/v1/autopilot?${params.toString()}`, {
            headers: { Authorization: `Bearer ${apiKey}`, ...CLIENT_HEADER },
        });
        const data = await response.json();
        if (!response.ok) {
            return JSON.stringify({ error: data.error?.message || `API error: ${response.status}` });
        }
        return JSON.stringify(data);
    }
    catch (error) {
        return JSON.stringify({
            error: `Network error: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
    }
}
export async function executeManageAutopilot(args: {
    employer_id?: string;
    employee_id: string;
    action: "pause" | "resume" | "skip" | "disable";
    through_date?: string;
}, context?: ToolContext): Promise<string> {
    const { apiKey, apiBase: API_BASE } = getToolContext(context);
    if (!apiKey)
        return missingKey();
    try {
        const body: Record<string, unknown> = {
            employer_id: args.employer_id,
            employee_id: args.employee_id,
        };
        if (args.action === "skip" && args.through_date) {
            body.through_date = args.through_date;
        }
        const response = await fetch(`${API_BASE}/api/v1/autopilot/${args.action}`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${apiKey}`,
                ...CLIENT_HEADER,
                "Content-Type": "application/json",
            },
            body: JSON.stringify(body),
        });
        const data = await response.json();
        if (!response.ok) {
            return JSON.stringify({ error: data.error?.message || `API error: ${response.status}` });
        }
        return JSON.stringify(data);
    }
    catch (error) {
        return JSON.stringify({
            error: `Network error: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
    }
}
