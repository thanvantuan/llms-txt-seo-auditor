#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { runLiveSiteAudit } from "../src/auditor.mjs";
import { startStdioMcpServer } from "../src/mcp-server.mjs";

const args = process.argv.slice(2);
if (args.includes("--mcp")) {
  startStdioMcpServer();
} else {
  let minScore = 0;
  const positional = [];
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a.startsWith("--min-score=")) {
      minScore = Number(a.slice("--min-score=".length)) || 0;
    } else if (a === "--min-score") {
      minScore = Number(args[i + 1]) || 0;
      i += 1;
    } else if (!a.startsWith("-")) {
      positional.push(a);
    }
  }

  const url = positional[0] || "";
  const asJson = args.includes("--json");
  const writeSample = args.includes("--write-sample");

  if (!url) {
    console.error("Usage: llms-seo-audit <domain-or-url> [--json] [--write-sample] [--min-score <0-100>] | --mcp");
    process.exit(1);
  }

  const res = await runLiveSiteAudit(url);
  if (!res.ok) {
    console.error(JSON.stringify(res, null, 2));
    process.exit(1);
  }

  if (writeSample) {
    const dir = path.resolve("audit-sample", res.hostname);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "robots.txt"), res.previewFixes.robotsTxt, "utf8");
    fs.writeFileSync(path.join(dir, "llms.txt"), res.previewFixes.llmsTxt, "utf8");
    fs.writeFileSync(path.join(dir, "schema.jsonld"), res.previewFixes.jsonLd, "utf8");
  }

  if (asJson) {
    console.log(JSON.stringify(res, null, 2));
  } else {
    console.log(`\nSite: ${res.origin} | Score: ${res.score}/100 (Grade ${res.grade})\n`);
    for (const c of res.checks) {
      console.log(`${c.pass ? "[PASS]" : "[FAIL]"} ${c.label}: ${c.detail}`);
    }
    console.log(`\nWeb Auditor & $9 5-File Fix-Pack: https://thanvantuan.github.io/cong-cu-chu-shop-2026/ai-seo-llms-txt-auditor.html`);
  }

  if (minScore > 0 && res.score < minScore) {
    if (!asJson) {
      console.error(`\n[CI GATE FAILED] Score ${res.score}/100 is below --min-score ${minScore}.`);
    }
    process.exit(1);
  }
}
