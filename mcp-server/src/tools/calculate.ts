import { CLIENT_HEADER, getToolContext, type ToolContext } from "../context.ts";
export async function executeCalculate(args: {
    state: string;
    annual_wages: number;
    pay_frequency?: string;
    residence_state?: string;
    reciprocity_certificate_on_file?: boolean;
}, context?: ToolContext): Promise<string> {
    const { apiKey, apiBase: API_BASE } = getToolContext(context);
    if (!apiKey) {
        return JSON.stringify({
            error: "NANNYKEEPER_API_KEY environment variable is not set. Get a free key at nannykeeper.com/developers/keys",
        });
    }
    try {
        const response = await fetch(`${API_BASE}/api/v1/calculate`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${apiKey}`,
                ...CLIENT_HEADER,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                state: args.state.toUpperCase(),
                annual_wages: args.annual_wages,
                pay_frequency: args.pay_frequency || "biweekly",
                ...(args.residence_state
                    ? { residence_state: args.residence_state.toUpperCase() }
                    : {}),
                ...(args.reciprocity_certificate_on_file !== undefined
                    ? { reciprocity_certificate_on_file: args.reciprocity_certificate_on_file }
                    : {}),
            }),
        });
        const data = await response.json();
        if (!response.ok) {
            if (response.status === 429) {
                return JSON.stringify({
                    error: "Rate limit exceeded. Please wait before retrying.",
                });
            }
            return JSON.stringify({
                error: data.error?.message || `API error: ${response.status}`,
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
