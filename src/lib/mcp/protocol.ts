/**
 * A small, stateless MCP server over Streamable HTTP (JSON responses only).
 *
 * Read-only public data, so: no sessions, no SSE stream, no auth. Every POST
 * is answered on its own, which suits a serverless function. Spec:
 * https://modelcontextprotocol.io/specification/2025-11-25/basic/transports
 */
import { z } from "zod";

export const SUPPORTED_PROTOCOL_VERSIONS = [
  "2025-11-25",
  "2025-06-18",
  "2025-03-26",
  "2024-11-05",
] as const;

export const LATEST_PROTOCOL_VERSION = SUPPORTED_PROTOCOL_VERSIONS[0];

/** Requests are a few hundred bytes; anything this big is not a real client. */
export const MAX_BODY_BYTES = 64 * 1024;

export type ToolAnnotations = {
  title?: string;
  readOnlyHint?: boolean;
  destructiveHint?: boolean;
  idempotentHint?: boolean;
  openWorldHint?: boolean;
};

export type McpTool<S extends z.ZodType = z.ZodType> = {
  name: string;
  title: string;
  description: string;
  input: S;
  annotations?: ToolAnnotations;
  /** Return the structured result. Throw ToolError for a message the model should see. */
  run: (args: z.output<S>) => unknown;
};

/** An error in the tool's own terms (bad id, nothing found), shown to the model. */
export class ToolError extends Error {}

export function defineTool<S extends z.ZodType>(tool: McpTool<S>): McpTool {
  return tool as unknown as McpTool;
}

export type McpServerInfo = {
  name: string;
  title: string;
  version: string;
  websiteUrl?: string;
  instructions?: string;
};

type JsonRpcId = string | number | null;

type JsonRpcResponse =
  | { jsonrpc: "2.0"; id: JsonRpcId; result: unknown }
  | { jsonrpc: "2.0"; id: JsonRpcId; error: { code: number; message: string; data?: unknown } };

const PARSE_ERROR = -32700;
const INVALID_REQUEST = -32600;
const METHOD_NOT_FOUND = -32601;
const INVALID_PARAMS = -32602;
const INTERNAL_ERROR = -32603;

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Accept, Authorization, Mcp-Protocol-Version, Mcp-Session-Id, Last-Event-ID",
  "Access-Control-Expose-Headers": "Mcp-Protocol-Version",
  "Access-Control-Max-Age": "86400",
};

function json(body: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...CORS_HEADERS,
      ...extra,
    },
  });
}

function rpcError(id: JsonRpcId, code: number, message: string): JsonRpcResponse {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

function inputSchema(schema: z.ZodType): Record<string, unknown> {
  const out = z.toJSONSchema(schema, { io: "input", unrepresentable: "any" }) as Record<
    string,
    unknown
  >;
  delete out.$schema;
  return out;
}

function zodMessage(error: z.ZodError): string {
  return error.issues
    .map((issue) =>
      issue.path.length ? `${issue.path.join(".")}: ${issue.message}` : issue.message,
    )
    .join("; ");
}

/** The MCP result for a tool: structured JSON plus the same JSON as text for older clients. */
function toolResult(value: unknown) {
  const structured =
    value && typeof value === "object" && !Array.isArray(value) ? value : { result: value };
  return {
    content: [{ type: "text", text: JSON.stringify(structured, null, 2) }],
    structuredContent: structured,
  };
}

function toolErrorResult(message: string) {
  return { content: [{ type: "text", text: message }], isError: true };
}

export function createMcpHandler(info: McpServerInfo, tools: readonly McpTool[]) {
  const byName = new Map(tools.map((t) => [t.name, t]));
  const toolList = tools.map((t) => ({
    name: t.name,
    title: t.title,
    description: t.description,
    inputSchema: inputSchema(t.input),
    ...(t.annotations ? { annotations: { title: t.title, ...t.annotations } } : {}),
  }));

  function callTool(id: JsonRpcId, params: Record<string, unknown>): JsonRpcResponse {
    const name = params.name;
    const tool = typeof name === "string" ? byName.get(name) : undefined;
    if (!tool) return rpcError(id, INVALID_PARAMS, `Unknown tool: ${String(name)}`);
    const parsed = tool.input.safeParse(params.arguments ?? {});
    if (!parsed.success) {
      return {
        jsonrpc: "2.0",
        id,
        result: toolErrorResult(`Invalid arguments: ${zodMessage(parsed.error)}`),
      };
    }
    try {
      return { jsonrpc: "2.0", id, result: toolResult(tool.run(parsed.data)) };
    } catch (err) {
      if (err instanceof ToolError) {
        return { jsonrpc: "2.0", id, result: toolErrorResult(err.message) };
      }
      console.error(`[mcp] ${tool.name} failed`, err);
      return rpcError(id, INTERNAL_ERROR, "Internal error");
    }
  }

  /** One JSON-RPC message in, a response or nothing (notifications, client responses) out. */
  function handleMessage(message: unknown): JsonRpcResponse | null {
    if (!message || typeof message !== "object" || Array.isArray(message)) {
      return rpcError(null, INVALID_REQUEST, "Invalid request");
    }
    const msg = message as Record<string, unknown>;
    const hasId = "id" in msg && msg.id !== undefined;
    const id = (hasId ? msg.id : null) as JsonRpcId;
    if (msg.jsonrpc !== "2.0") return rpcError(id, INVALID_REQUEST, "jsonrpc must be '2.0'");
    if (typeof msg.method !== "string") return null; // a response from the client: nothing to say
    if (!hasId) return null; // notification (initialized, cancelled, …)
    const params =
      msg.params && typeof msg.params === "object" ? (msg.params as Record<string, unknown>) : {};

    switch (msg.method) {
      case "initialize": {
        const asked = params.protocolVersion;
        const protocolVersion =
          typeof asked === "string" &&
          (SUPPORTED_PROTOCOL_VERSIONS as readonly string[]).includes(asked)
            ? asked
            : LATEST_PROTOCOL_VERSION;
        return {
          jsonrpc: "2.0",
          id,
          result: {
            protocolVersion,
            capabilities: { tools: { listChanged: false } },
            serverInfo: {
              name: info.name,
              title: info.title,
              version: info.version,
              ...(info.websiteUrl ? { websiteUrl: info.websiteUrl } : {}),
            },
            ...(info.instructions ? { instructions: info.instructions } : {}),
          },
        };
      }
      case "ping":
        return { jsonrpc: "2.0", id, result: {} };
      case "tools/list":
        return { jsonrpc: "2.0", id, result: { tools: toolList } };
      case "tools/call":
        return callTool(id, params);
      default:
        return rpcError(id, METHOD_NOT_FOUND, `Method not found: ${msg.method}`);
    }
  }

  return async function handle(request: Request): Promise<Response> {
    const method = request.method.toUpperCase();
    if (method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });
    if (method !== "POST") {
      // No server-initiated SSE stream and no sessions to end.
      return json(rpcError(null, INVALID_REQUEST, "Use POST for MCP requests."), 405, {
        Allow: "POST, OPTIONS",
      });
    }

    const version = request.headers.get("mcp-protocol-version");
    if (version && !(SUPPORTED_PROTOCOL_VERSIONS as readonly string[]).includes(version)) {
      return json(
        rpcError(null, INVALID_REQUEST, `Unsupported MCP-Protocol-Version: ${version}`),
        400,
      );
    }

    const declared = Number(request.headers.get("content-length") ?? 0);
    if (declared > MAX_BODY_BYTES) {
      return json(rpcError(null, INVALID_REQUEST, "Request too large"), 413);
    }
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) {
      return json(rpcError(null, INVALID_REQUEST, "Request too large"), 413);
    }

    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return json(rpcError(null, PARSE_ERROR, "Parse error"), 400);
    }

    if (Array.isArray(body)) {
      if (body.length === 0) return json(rpcError(null, INVALID_REQUEST, "Empty batch"), 400);
      const out = body.map(handleMessage).filter((r): r is JsonRpcResponse => r !== null);
      return out.length ? json(out) : new Response(null, { status: 202, headers: CORS_HEADERS });
    }
    const out = handleMessage(body);
    return out ? json(out) : new Response(null, { status: 202, headers: CORS_HEADERS });
  };
}
