import { CLIENT_HEADER, getToolContext, type ToolContext } from "../context.ts";
export async function executeThreshold(args: {
    state: string;
    annual_wages: number;
    tax_year?: number;
}, context?: ToolContext): Promise<string> {
    const { apiKey, apiBase: API_BASE } = getToolContext(context);
    if (!apiKey) {
        return JSON.stringify({
            error: "NANNYKEEPER_API_KEY environment variable is not set. Get a free key at nannykeeper.com/developers/keys",
        });
    }
    try {
        const params = new URLSearchParams({
            state: args.state.toUpperCase(),
            annual_wages: args.annual_wages.toString(),
        });
        if (args.tax_year) {
            params.set("tax_year", args.tax_year.toString());
        }
        const response = await fetch(`${API_BASE}/api/v1/threshold?${params.toString()}`, {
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
        return JSON.stringify(data);
    }
    catch (error) {
        return JSON.stringify({
            error: `Network error: ${error instanceof Error ? error.message : "Unknown error"}`,
        });
    }
}
