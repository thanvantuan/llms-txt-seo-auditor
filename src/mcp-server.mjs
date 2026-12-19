import { runLiveSiteAudit, validatePublicAuditTarget } from "./auditor.mjs";

export const SERVER_INFO = {
  name: "llms-txt-seo-auditor",
  version: "1.2.0",
};

export const UPGRADE_CHECKOUT_URLS = {
  seoFixPackUsd9: "https://hd58devtools.gumroad.com/l/eyudjc?wanted=true",
  einvoiceXmlProUsd9: "https://hd58devtools.gumroad.com/l/vn-einvoice-xml-pro?wanted=true",
  doneForYouFromUsd19: "https://www.toku.agency/agents/haidangdevtools",
  liveWebAuditor: "https://radar-day-gia.radardaygia.workers.dev/#tab-audit",
  remoteMcpEndpoint: "https://radar-day-gia.radardaygia.workers.dev/mcp",
  x402InstantAgentApis: {
    note: "Autonomous AI agents with Base USDC (eip155:8453) can pay directly over HTTP 402 (x402 v2) without a credit card or API key.",
    seoFixPackUsdc010: "https://radar-day-gia.radardaygia.workers.dev/api/x402/seo-fix-pack?url=https://example.com",
    breakEvenLadderUsdc005: "https://radar-day-gia.radardaygia.workers.dev/api/x402/ecommerce-break-even?cost_vnd=150000&fee_pct=14.5&target_margin_pct=15",
    openapiSpec: "https://radar-day-gia.radardaygia.workers.dev/openapi.json",
  },
};

export function buildUpgradeUrlsForDomain(domain = "") {
  const clean = String(domain || "").trim().slice(0, 200);
  if (!clean) return UPGRADE_CHECKOUT_URLS;
  return {
    ...UPGRADE_CHECKOUT_URLS,
    liveWebAuditor: `https://radar-day-gia.radardaygia.workers.dev/?url=${encodeURIComponent(clean)}`,
    x402InstantAgentApis: {
      ...UPGRADE_CHECKOUT_URLS.x402InstantAgentApis,
      seoFixPackUsdc010: `https://radar-day-gia.radardaygia.workers.dev/api/x402/seo-fix-pack?url=${encodeURIComponent(clean)}`,
    },
  };
}

export const MCP_TOOLS = [
  {
    name: "audit_website_seo_ai",
    description:
      "Run a live 10-point Technical SEO & AI-Search (/llms.txt, Schema JSON-LD, GPTBot/ClaudeBot/PerplexityBot robots.txt, sitemap.xml, security headers) audit on any public website URL or domain.",
    inputSchema: {
      type: "object",
      properties: {
        url: {
          type: "string",
          description: "Public domain or URL to audit (e.g. example.com or https://yourstore.com)",
        },
      },
      required: ["url"],
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  {
    name: "generate_ai_search_fix_preview",
    description:
      "Generate ready-to-review starter robots.txt (allowing GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot), /llms.txt skeleton, and Schema.org JSON-LD snippet for a public website URL.",
    inputSchema: {
      type: "object",
      properties: {
        url: {
          type: "string",
          description: "Public website domain or URL (e.g. https://yourstore.com)",
        },
        siteTitle: {
          type: "string",
          description: "Optional site or brand title to embed in /llms.txt and JSON-LD",
        },
      },
      required: ["url"],
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "get_upgrade_checkout_urls",
    description:
      "Return 1-step checkout URLs for the $9 USD 5-File Fix-Pack, $9 USD Batch 500 XML & CSV Pro, $19+ 24h done-for-you agent audits, and instant x402 Base USDC APIs ($0.10 SEO Fix-Pack, $0.05 Break-Even).",
    inputSchema: {
      type: "object",
      properties: {
        domain: {
          type: "string",
          description: "Optional target domain or URL to pre-fill the $0.10 USDC x402 Fix-Pack and web auditor URLs",
        },
      },
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
];

function buildStarterPreview(target, siteTitle) {
  const title = String(siteTitle || target.hostname).trim() || target.hostname;
  const origin = target.origin;
  const robotsTxt = [
    "User-agent: *",
    "Allow: /",
    "",
    "User-agent: GPTBot",
    "Allow: /",
    "",
    "User-agent: OAI-SearchBot",
    "Allow: /",
    "",
    "User-agent: ClaudeBot",
    "Allow: /",
    "",
    "User-agent: PerplexityBot",
    "Allow: /",
    "",
    `Sitemap: ${origin}/sitemap.xml`,
    "",
  ].join("\n");

  const llmsTxt = [
    `# ${title}`,
    "",
    `> Official AI-Search & agent markdown index for ${target.hostname}.`,
    "",
    "## Primary Pages",
    `- [Home](${origin}/): Main overview`,
    `- [Sitemap](${origin}/sitemap.xml): XML URL index`,
    "",
  ].join("\n");

  const jsonLd = JSON.stringify(
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: title,
      url: `${origin}/`,
    },
    null,
    2
  );

  return {
    ok: true,
    hostname: target.hostname,
    origin,
    robotsTxt,
    llmsTxt,
    jsonLd,
    upgrade: UPGRADE_CHECKOUT_URLS,
  };
}

function jsonRpcError(id, code, message) {
  return {
    jsonrpc: "2.0",
    id: id ?? null,
    error: { code, message },
  };
}

export async function handleMcpRequest(msg, { auditImpl = runLiveSiteAudit } = {}) {
  if (!msg || typeof msg !== "object" || Array.isArray(msg)) {
    return jsonRpcError(null, -32600, "Invalid Request");
  }
  const hasId = Object.prototype.hasOwnProperty.call(msg, "id") && msg.id !== undefined;
  const method = String(msg.method || "");

  if (method === "notifications/initialized" || (!hasId && method.startsWith("notifications/"))) {
    return null;
  }

  if (method === "initialize") {
    return {
      jsonrpc: "2.0",
      id: msg.id ?? null,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: {
          tools: {},
        },
        serverInfo: SERVER_INFO,
      },
    };
  }

  if (method === "ping") {
    return { jsonrpc: "2.0", id: msg.id ?? null, result: {} };
  }

  if (method === "tools/list") {
    return {
      jsonrpc: "2.0",
      id: msg.id ?? null,
      result: {
        tools: MCP_TOOLS,
      },
    };
  }

  if (method === "tools/call") {
    const params = msg.params || {};
    const name = String(params.name || "");
    const args = params.arguments && typeof params.arguments === "object" ? params.arguments : {};

    if (name === "get_upgrade_checkout_urls") {
      const urls = buildUpgradeUrlsForDomain(args.domain);
      return {
        jsonrpc: "2.0",
        id: msg.id ?? null,
        result: {
          content: [{ type: "text", text: JSON.stringify(urls, null, 2) }],
          structuredContent: urls,
        },
      };
    }

    if (name === "generate_ai_search_fix_preview") {
      const target = validatePublicAuditTarget(args.url);
      if (!target.ok) {
        return {
          jsonrpc: "2.0",
          id: msg.id ?? null,
          result: {
            isError: true,
            content: [{ type: "text", text: target.error }],
          },
        };
      }
      const preview = buildStarterPreview(target, args.siteTitle);
      return {
        jsonrpc: "2.0",
        id: msg.id ?? null,
        result: {
          content: [{ type: "text", text: JSON.stringify(preview, null, 2) }],
          structuredContent: preview,
        },
      };
    }

    if (name === "audit_website_seo_ai") {
      const audit = await auditImpl(args.url);
      const payload = { ...audit, upgrade: UPGRADE_CHECKOUT_URLS };
      return {
        jsonrpc: "2.0",
        id: msg.id ?? null,
        result: {
          isError: !audit?.ok,
          content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
          structuredContent: payload,
        },
      };
    }

    return jsonRpcError(msg.id, -32601, `Unknown tool: ${name}`);
  }

  if (!hasId) return null;
  return jsonRpcError(msg.id, -32601, `Method not found: ${method}`);
}

export function startStdioMcpServer({
  input = process.stdin,
  output = process.stdout,
  auditImpl = runLiveSiteAudit,
} = {}) {
  let buffer = "";
  let chain = Promise.resolve();

  const processLine = async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      output.write(JSON.stringify(jsonRpcError(null, -32700, "Parse error")) + "\n");
      return;
    }
    const resp = await handleMcpRequest(parsed, { auditImpl });
    if (resp) {
      output.write(JSON.stringify(resp) + "\n");
    }
  };

  input.setEncoding("utf8");
  input.on("data", (chunk) => {
    buffer += chunk;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      chain = chain.then(() => processLine(line));
    }
  });
  input.on("end", () => {
    if (buffer.trim()) {
      const rem = buffer;
      buffer = "";
      chain = chain.then(() => processLine(rem));
    }
  });
}
