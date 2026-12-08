// CLOINK: customization-audit — the upstream MCP guides live on docs.netbird.io
// and are intentionally not linked from the Cloink dashboard.

// "token-only" is a server that runs MCP without its OAuth sign-in, so clients
// can connect with a personal access token only.
export type McpStatus = "enabled" | "token-only" | "disabled";

// NetBird Cloud always serves MCP. A self-hosted server is probed, and counts as
// enabled until the probe says otherwise, so no warning flashes.
export const resolveMcpStatus = (
  cloud: boolean,
  probed?: McpStatus,
): McpStatus => (cloud ? "enabled" : probed ?? "enabled");

const request = (url: string, init?: RequestInit) =>
  fetch(url, init).catch(() => undefined);

// Both checks come from the self-hosted docs. The OAuth metadata document only
// exists while MCP and its sign-in run, so it settles the usual case in one
// request. Without it, a request with no credential tells the rest apart:
// 404 means MCP is off, 401 means it runs, with the WWW-Authenticate header
// when sign-in runs too.
// A request the browser could not complete means off only on another origin,
// where the 404 is blocked for carrying no CORS headers. A blocked 404 looks
// the same as a dropped request, so it is asked once more before it counts.
// On the same origin it is a network failure, so it throws and the caller can
// try again.
export const fetchMcpStatus = async (
  url: string,
  crossOrigin: boolean,
  retryDelayMs = 1000,
): Promise<McpStatus> => {
  const metadata = await request(`${url}/.well-known/oauth-protected-resource`);
  if (metadata?.ok) return "enabled";

  const probe = () =>
    request(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
  let res = await probe();
  if (!res && crossOrigin) {
    await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
    res = await probe();
  }
  if (!res) {
    if (crossOrigin) return "disabled";
    throw new Error("MCP endpoint could not be reached");
  }
  if (res.status === 404) return "disabled";
  if (res.status === 401 && !res.headers.get("WWW-Authenticate")) {
    return "token-only";
  }
  return "enabled";
};

export const getMcpServerUrl = (apiOrigin: string) => `${apiOrigin}/api/mcp`;

export type McpClientId =
  | "claude-code"
  | "claude"
  | "codex"
  | "cursor"
  | "vscode"
  | "gemini"
  | "other";

export type McpClientStep = {
  // Words between backticks are shown as a mark, for names to look for on screen.
  // Double backticks make the mark copyable, for values to type in.
  // [label](url) becomes a link.
  text: string;
  code?: string;
};

export type McpStepPart =
  | { type: "text" | "mark" | "copy"; value: string }
  | { type: "link"; value: string; href: string };

const STEP_MARKUP = /``([^`]+)``|`([^`]+)`|\[([^\]]+)\]\(([^)]+)\)/g;

export const parseStepText = (text: string): McpStepPart[] => {
  const parts: McpStepPart[] = [];
  let last = 0;
  for (const match of text.matchAll(STEP_MARKUP)) {
    if (match.index > last) {
      parts.push({ type: "text", value: text.slice(last, match.index) });
    }
    if (match[1] !== undefined) {
      parts.push({ type: "copy", value: match[1] });
    } else if (match[2] !== undefined) {
      parts.push({ type: "mark", value: match[2] });
    } else {
      parts.push({ type: "link", value: match[3], href: match[4] });
    }
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ type: "text", value: text.slice(last) });
  return parts;
};

export type McpClient = {
  id: McpClientId;
  name: string;
  // Opens this page instead of the setup steps.
  href?: string;
  steps: McpClientStep[];
};

export type McpTranslate = (
  key: string,
  values?: Record<string, unknown>,
) => string;

// CLOINK: customization-audit — the MCP server alias is a local client label,
// so the snippets register it as "cloink" instead of the upstream "netbird".
export const getMcpClients = (url: string, t: McpTranslate): McpClient[] => [
  {
    id: "claude-code",
    name: "Claude Code",
    steps: [
      {
        text: t("mcp.stepAddServer"),
        code: `claude mcp add --transport http cloink "${url}"`,
      },
      { text: t("mcp.stepClaudeCodeOpenMenu"), code: "/mcp" },
      { text: t("mcp.stepSelectServerSignIn") },
    ],
  },
  {
    id: "claude",
    name: "Claude",
    steps: [
      {
        text: t("mcp.stepClaudeCustomize"),
      },
      { text: t("mcp.stepNamePasteUrl"), code: url },
      { text: t("mcp.stepClickConnectSignIn") },
    ],
  },
  {
    id: "codex",
    name: "Codex",
    steps: [
      {
        text: t("mcp.stepAddServer"),
        code: `codex mcp add cloink --url "${url}"`,
      },
      {
        text: t("mcp.stepCodexSignIn"),
        code: "codex mcp login cloink",
      },
    ],
  },
  {
    id: "cursor",
    name: "Cursor",
    steps: [
      {
        text: t("mcp.stepAddCursorServer"),
        code: JSON.stringify({ mcpServers: { cloink: { url } } }, null, 2),
      },
      { text: t("mcp.stepCursorSignIn") },
    ],
  },
  {
    id: "vscode",
    name: "VS Code",
    steps: [
      {
        text: t("mcp.stepAddServer"),
        code: `code --add-mcp '${JSON.stringify({
          name: "cloink",
          type: "http",
          url,
        })}'`,
      },
      {
        text: t("mcp.stepVscodeSignIn"),
      },
    ],
  },
  {
    id: "gemini",
    name: "Gemini CLI",
    steps: [
      {
        text: t("mcp.stepAddServer"),
        code: `gemini mcp add --scope user --transport http cloink "${url}"`,
      },
      { text: t("mcp.stepGeminiSignIn"), code: "/mcp auth cloink" },
    ],
  },
  {
    id: "other",
    name: t("mcp.clientOther"),
    steps: [
      {
        text: t("mcp.stepOtherClients"),
        code: url,
      },
    ],
  },
];
