import test from "node:test";
import assert from "node:assert/strict";
import { validatePublicAuditTarget, analyzeSiteArtifacts, runLiveSiteAudit } from "../src/auditor.mjs";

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

test("runLiveSiteAudit resolves project subpath sitemaps and /llms.txt when root returns 404", async () => {
  const pageHtml = `<!doctype html><html><head>
    <title>My Project Shop Technical SEO & AI Auditor Page</title>
    <meta name="description" content="Audit Technical SEO, Schema JSON-LD, robots.txt, sitemap.xml and llms.txt on subpath project deployments.">
    <link rel="canonical" href="https://example.github.io/my-shop/">
    <meta property="og:title" content="My Shop">
    <meta property="og:image" content="https://example.github.io/my-shop/og.png">
    <script type="application/ld+json">{"@context":"https://schema.org","@type":"WebSite"}</script>
  </head><body><h1>My Shop</h1></body></html>`;
  const fakeFetch = async (url) => {
    const mk = (status, body, hdrs = { "strict-transport-security": "max-age=31536000" }) => ({
      status,
      headers: {
        get: (k) => hdrs[k.toLowerCase()] || null,
        forEach: (cb) => Object.entries(hdrs).forEach(([k, v]) => cb(v, k)),
      },
      text: async () => body,
    });
    if (url === "https://example.github.io/my-shop/") return mk(200, pageHtml);
    if (url === "https://example.github.io/robots.txt") return mk(200, "User-agent: *\nAllow: /\n");
    if (url === "https://example.github.io/sitemap.xml") return mk(404, "Not found");
    if (url === "https://example.github.io/my-shop/sitemap.xml") return mk(200, "<urlset><url><loc>https://example.github.io/my-shop/</loc></url></urlset>");
    if (url === "https://example.github.io/llms.txt") return mk(404, "Not found");
    if (url === "https://example.github.io/my-shop/llms.txt") return mk(200, "# My Shop\n\n> Full AI Search index for my-shop subpath repository.\n");
    return mk(404, "Not found");
  };
  const r = await runLiveSiteAudit("https://example.github.io/my-shop/", { fetchImpl: fakeFetch });
  assert.equal(r.ok, true);
  assert.equal(r.score, 100);
  assert.equal(r.grade, "A");
});
