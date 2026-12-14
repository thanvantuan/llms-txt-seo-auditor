#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { runLiveSiteAudit } from "../src/auditor.mjs";

const args = process.argv.slice(2);
const url = args.find((a) => !a.startsWith("-")) || "";
const asJson = args.includes("--json");
const writeSample = args.includes("--write-sample");

if (!url) {
  console.error("Usage: llms-seo-audit <domain-or-url> [--json] [--write-sample]");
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
  console.log(`\nOnline Web Tool (0d): https://thanvantuan.github.io/cong-cu-chu-shop-2026/kiem-tra-seo-ai-website.html`);
}
