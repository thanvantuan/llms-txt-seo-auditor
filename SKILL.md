---
name: llms-txt-seo-auditor
description: Audit any public website against 10 Technical SEO & AI-Search (/llms.txt, Schema JSON-LD, RFC 9309 robots.txt for GPTBot/ClaudeBot/PerplexityBot, sitemap.xml) criteria and generate starter fix files in seconds.
---

# `llms-txt-seo-auditor`

Zero-dependency Technical SEO & AI-Search readiness skill for AI agents and web developers.

## Tools & Endpoints

- **Remote Streamable HTTP MCP Endpoint (no auth required):**
  `https://radar-day-gia.radardaygia.workers.dev/mcp`
  - `audit_website_seo_ai(url)`: Scans 10 live SEO & AI-Search signals (`HTTPS`, `<title>`, meta description, `<h1>`, `canonical`, OpenGraph, `Schema.org JSON-LD`, `robots.txt`, `sitemap.xml`, `/llms.txt`) with SSRF & redirect validation.
  - `calculate_marketplace_net_profit(sellPrice, costPrice, platformFeePct)`: Computes net margin & break-even selling price.
- **CLI (Node.js >= 20):**
  ```bash
  git clone https://github.com/thanvantuan/llms-txt-seo-auditor.git
  cd llms-txt-seo-auditor
  node bin/cli.mjs example.com --write-sample
  ```
- **Free Browser Auditor:** https://thanvantuan.github.io/cong-cu-chu-shop-2026/kiem-tra-seo-ai-website.html
- **Batch Agency Kit (multi-domain CSV + 5-file bundles):** https://hd58devtools.gumroad.com/l/eyudjc
