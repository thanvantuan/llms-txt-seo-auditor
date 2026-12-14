import test from "node:test";
import assert from "node:assert/strict";
import { validatePublicAuditTarget, analyzeSiteArtifacts } from "../src/auditor.mjs";

test("validatePublicAuditTarget rejects private ranges and allows public domains", () => {
  assert.equal(validatePublicAuditTarget("127.0.0.1").ok, false);
  assert.equal(validatePublicAuditTarget("http://192.168.1.1").ok, false);
  assert.equal(validatePublicAuditTarget("localhost").ok, false);
  const pub = validatePublicAuditTarget("example.com");
  assert.equal(pub.ok, true);
  assert.equal(pub.hostname, "example.com");
});

test("analyzeSiteArtifacts scores 10/10 when all SEO & AI signals pass", () => {
  const html = `<!doctype html><html><head>
    <title>Zero-Dependency SEO & AI Search Checker Tool</title>
    <meta name="description" content="Audit Technical SEO, Schema JSON-LD, robots.txt, sitemap.xml and llms.txt in under 3 seconds from CLI or browser.">
    <link rel="canonical" href="https://example.com/">
    <meta property="og:title" content="SEO & AI Auditor">
    <meta property="og:image" content="https://example.com/og.png">
    <script type="application/ld+json">{"@context":"https://schema.org","@type":"WebSite"}</script>
  </head><body><h1>SEO & AI Auditor</h1></body></html>`;
  const r = analyzeSiteArtifacts({
    origin: "https://example.com",
    hostname: "example.com",
    homeHtml: html,
    homeHeaders: { "strict-transport-security": "max-age=31536000" },
    homeStatus: 200,
    robotsTxt: "User-agent: *\nAllow: /\n",
    robotsStatus: 200,
    sitemapXml: "<urlset><url><loc>https://example.com/</loc></url></urlset>",
    sitemapStatus: 200,
    llmsTxt: "# Example Site\n\n> Summary for AI Search engines like ChatGPT and Perplexity.\n",
    llmsStatus: 200,
  });
  assert.equal(r.score, 100);
  assert.equal(r.grade, "A");
});
