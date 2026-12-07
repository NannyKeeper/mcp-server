export interface ConnectionLimits {
    tools: readonly string[];
    instructions?: string;
    descriptions?: Readonly<Record<string, string>>;
    refuse?: (tool: string, args: Record<string, unknown>) => string | null;
}
export interface ToolContext {
    apiKey: string;
    apiBase: string;
    publicConnection?: boolean;
    connection?: ConnectionLimits;
}
export function getToolContext(context?: ToolContext): ToolContext {
    return context ?? {
        apiKey: process.env.NANNYKEEPER_API_KEY ?? "",
        apiBase: process.env.NANNYKEEPER_API_URL || "https://www.nannykeeper.com",
    };
}
export const CLIENT_HEADER = { "X-NannyKeeper-Client": "mcp" } as const;
