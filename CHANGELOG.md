# Changelog

## v1.2.0

- Added HTTP `403`/`429`/`503` WAF & bot-challenge detection (`wafChallenge`) so blocked targets report accurate crawler blockers instead of conflicting DOM counts.
- Added `<urlset>` and 1-hop same-host `<sitemapindex>` `<loc>` extraction (`sitemapUrls` up to 25 URLs and `sitemapTotalUrls`) to populate richer `/llms.txt` starter manifests.
- Added Open Agent Plugins 1.0.0 (`plugin.json`, `mcp.json`), Claude/Cursor/Codex plugin manifests, `SECURITY.md`, and the bundled `skills/ai-seo-llms-txt-audit/SKILL.md` workflow.

## v1.1.2

- Republished Official MCP Registry manifest (`io.github.thanvantuan/vn-seller-nd117-xml-mcp`) with global AI-Search SEO title, icon, and interactive web auditor URL.
- Added `llms-install.md`, `glama.json`, and `assets/mcp-logo-400.png`.

## v1.1.1

- Rejected HTML SPA Soft-200 fallbacks and `text/html` `Content-Type` headers on `/llms.txt` and `/robots.txt`, enforced Markdown `/llms.txt` grammar, and scoped subpath fallback to first-segment project roots.

## v1.0.0

- Initial public release of zero-dependency 10-point Technical SEO & AI-Search readiness CLI, GitHub Action, and remote Streamable HTTP MCP server.
