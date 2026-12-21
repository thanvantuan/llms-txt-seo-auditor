# Installing & Using `llms-txt-seo-auditor` & Remote MCP (`io.github.thanvantuan/vn-seller-nd117-xml-mcp`)

## Option 1 — Zero-Install Remote MCP Server (Cline / Claude Desktop / Cursor)

No API key, no Node process, and no environment variables required. Add this to your MCP client settings (`cline_mcp_settings.json` or `mcp_config.json`):

### Option 1A — Scoped Single-Tool SEO MCP (`/mcp/seo`, matches `.mcp.json`)

Exposes only `audit_website_seo_ai` (no e-commerce/tax tools, no checkout links):

```json
{
  "mcpServers": {
    "llms-txt-seo-auditor": {
      "type": "streamableHttp",
      "url": "https://radar-day-gia.radardaygia.workers.dev/mcp/seo"
    }
  }
}
```

### Option 1B — Full 6-Tool Remote MCP Server (`/mcp`)

```json
{
  "mcpServers": {
    "vn-seller-nd117-xml-mcp": {
      "type": "streamableHttp",
      "url": "https://radar-day-gia.radardaygia.workers.dev/mcp"
    }
  }
}
```

Available read-only tools:
1. `audit_website_seo_ai` — Live 10-point Technical SEO & `/llms.txt` / `GPTBot` / `Schema JSON-LD` check
2. `reconcile_shopee_nd117_csv` — Batch marketplace settlement CSV deduplication & negative-net detection
3. `estimate_sku_nd117_break_even` — Break-even pricing calculator for domestic SKUs
4. `calculate_marketplace_net_profit` — Cross-border import landing-cost simulator
5. `check_einvoice_xml_summary` — Offline Vietnam e-invoice XML summary extractor
6. `get_upgrade_checkout_urls` — Direct links for optional $9 Pro packs & $19 24h fix-packs

### Verify Connectivity
```bash
curl -s -X POST https://radar-day-gia.radardaygia.workers.dev/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"cline","version":"1.0"}}}'
```

## Option 2 — Local Zero-Dependency Node.js CLI (Node >= 20, pinned `v1.2.0`)

```bash
npx -y github:thanvantuan/llms-txt-seo-auditor#v1.2.0 example.com
npx -y github:thanvantuan/llms-txt-seo-auditor#v1.2.0 https://yourstore.com --min-score 80
```
