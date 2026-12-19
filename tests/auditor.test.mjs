import test from "node:test";
import assert from "node:assert/strict";
import { validatePublicAuditTarget, analyzeSiteArtifacts, runLiveSiteAudit } from "../src/auditor.mjs";
import { MCP_TOOLS, handleMcpRequest } from "../src/mcp-server.mjs";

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

test("rejects SPA Soft-200 HTML fallbacks on /llms.txt & /robots.txt and resolves deep GitHub Pages URLs to first segment", async () => {
  const spaShell =
    "<!DOCTYPE html><html><head><title>App SPA Shell Fallback</title></head><body><h1>SPA Shell Page Content</h1></body></html>";
  const rSpa = analyzeSiteArtifacts({
    origin: "https://spa.example.com",
    hostname: "spa.example.com",
    homeHtml:
      '<!doctype html><html><head><title>SPA Storefront Demo Website Title</title><meta name="description" content="A long enough description for testing technical SEO & AI Search readiness signals on SPA apps."><link rel="canonical" href="https://spa.example.com/"><meta property="og:title" content="SPA"><meta property="og:image" content="https://spa.example.com/og.png"><script type="application/ld+json">{}</script></head><body><h1>SPA</h1></body></html>',
    homeHeaders: { "strict-transport-security": "max-age=31536000" },
    homeStatus: 200,
    robotsTxt: spaShell,
    robotsStatus: 200,
    sitemapXml: "<urlset><url><loc>https://spa.example.com/</loc></url></urlset>",
    sitemapStatus: 200,
    llmsTxt: spaShell,
    llmsStatus: 200,
  });
  const robotsChk = rSpa.checks.find((c) => c.id === "robots_ai_crawlers");
  const llmsChk = rSpa.checks.find((c) => c.id === "llms_txt");
  assert.equal(robotsChk.pass, false);
  assert.match(robotsChk.detail, /HTML/i);
  assert.equal(llmsChk.pass, false);
  assert.match(llmsChk.detail, /HTML/i);
  assert.equal(rSpa.score, 80);

  const deepHtml =
    '<!doctype html><html><head><title>Project Deep Docs Guide Title Here</title><meta name="description" content="Detailed technical documentation page under a GitHub Pages subpath deployment root."><link rel="canonical" href="https://example.github.io/my-repo/docs/guide.html"><meta property="og:title" content="Guide"><meta property="og:image" content="https://example.github.io/my-repo/og.png"><script type="application/ld+json">{}</script></head><body><h1>Guide</h1></body></html>';
  const probedUrls = [];
  const fakeDeepFetch = async (url) => {
    probedUrls.push(url);
    const mk = (status, body) => ({
      status,
      headers: { get: () => null, forEach: (cb) => cb("max-age=31536000", "strict-transport-security") },
      text: async () => body,
    });
    if (url === "https://example.github.io/my-repo/docs/guide.html") return mk(200, deepHtml);
    if (url === "https://example.github.io/robots.txt") return mk(200, "User-agent: *\nAllow: /\n");
    if (url === "https://example.github.io/my-repo/sitemap.xml") return mk(200, "<urlset></urlset>");
    if (url === "https://example.github.io/my-repo/llms.txt") return mk(200, "# My Repo\n\n> Canonical project-root llms.txt index on GitHub Pages.\n");
    return mk(404, "Not found");
  };
  const rDeep = await runLiveSiteAudit("https://example.github.io/my-repo/docs/guide.html", { fetchImpl: fakeDeepFetch });
  assert.equal(rDeep.score, 100);
  assert.equal(probedUrls.includes("https://example.github.io/my-repo/docs/llms.txt"), false);
  assert.equal(probedUrls.includes("https://example.github.io/my-repo/llms.txt"), true);
});

test("rejects text/html Content-Type and plain-text 404 sentences without /llms.txt grammar", () => {
  const baseHome =
    '<!doctype html><html><head><title>Storefront AI Readiness Auditor Test Page</title><meta name="description" content="Testing Content-Type text/html early rejection and llms.txt Markdown heading grammar rules."><link rel="canonical" href="https://store.example.com/"><meta property="og:title" content="Store"><meta property="og:image" content="https://store.example.com/og.png"><script type="application/ld+json">{}</script></head><body><h1>Store</h1></body></html>';

  const rHtmlHeader = analyzeSiteArtifacts({
    origin: "https://store.example.com",
    hostname: "store.example.com",
    homeHtml: baseHome,
    homeHeaders: { "strict-transport-security": "max-age=31536000" },
    homeStatus: 200,
    robotsTxt: "User-agent: *\nAllow: /\n",
    robotsStatus: 200,
    sitemapXml: "<urlset></urlset>",
    sitemapStatus: 200,
    llmsTxt: "# Looks like markdown but served as text/html error page",
    llmsStatus: 200,
    llmsHeaders: { "content-type": "text/html; charset=utf-8" },
  });
  assert.equal(rHtmlHeader.checks.find((c) => c.id === "llms_txt").pass, false);

  const rPlain404 = analyzeSiteArtifacts({
    origin: "https://store.example.com",
    hostname: "store.example.com",
    homeHtml: baseHome,
    homeHeaders: { "strict-transport-security": "max-age=31536000" },
    homeStatus: 200,
    robotsTxt: "User-agent: *\nAllow: /\n",
    robotsStatus: 200,
    sitemapXml: "<urlset></urlset>",
    sitemapStatus: 200,
    llmsTxt: "404 Not Found: The requested resource /llms.txt does not exist on this server.",
    llmsStatus: 200,
    llmsHeaders: { "content-type": "text/plain" },
  });
  assert.equal(rPlain404.checks.find((c) => c.id === "llms_txt").pass, false);

  const rValid = analyzeSiteArtifacts({
    origin: "https://store.example.com",
    hostname: "store.example.com",
    homeHtml: baseHome,
    homeHeaders: { "strict-transport-security": "max-age=31536000" },
    homeStatus: 200,
    robotsTxt: "User-agent: *\nAllow: /\n",
    robotsStatus: 200,
    sitemapXml: "<urlset></urlset>",
    sitemapStatus: 200,
    llmsTxt: "# Store\n\n> Official product catalog and docs summary.",
    llmsStatus: 200,
    llmsHeaders: { "content-type": "application/octet-stream" },
  });
  assert.equal(rValid.score, 100);
});

test("detects HTTP 403 WAF challenge and extracts child sitemap URLs from sitemapindex", async () => {
  const waf = analyzeSiteArtifacts({
    origin: "https://blocked.example.com",
    hostname: "blocked.example.com",
    homeHtml: "<!doctype html><html><head><title>Just a moment...</title></head><body><h1>Just a moment</h1></body></html>",
    homeHeaders: { "cf-mitigated": "challenge" },
    homeStatus: 403,
    robotsStatus: 403,
    sitemapStatus: 403,
    llmsStatus: 403,
  });
  assert.equal(waf.wafChallenge, true);
  assert.equal(waf.score, 0);
  const h1Chk = waf.checks.find((c) => c.id === "h1_heading");
  const httpsChk = waf.checks.find((c) => c.id === "https_security");
  assert.equal(h1Chk.pass, false);
  assert.match(h1Chk.detail, /WAF challenge/i);
  assert.equal(httpsChk.pass, false);
  assert.match(httpsChk.detail, /WAF\/bot challenge/i);

  const shopHtml =
    '<!doctype html><html><head><title>Vintage Storefront Collection</title><meta name="description" content="Curated vintage jackets, scarves, and accessories shipped worldwide from Morocco."><link rel="canonical" href="https://vintage.example.com/"><meta property="og:title" content="Vintage"><meta property="og:image" content="https://vintage.example.com/og.png"><script type="application/ld+json">{}</script></head><body><h1>Vintage Storefront</h1></body></html>';
  const fakeFetch = async (url) => {
    const mk = (status, body) => ({
      status,
      headers: { get: () => null, forEach: (cb) => cb("max-age=31536000", "strict-transport-security") },
      text: async () => body,
    });
    if (url === "https://vintage.example.com/") return mk(200, shopHtml);
    if (url === "https://vintage.example.com/robots.txt") return mk(200, "User-agent: *\nAllow: /\n");
    if (url === "https://vintage.example.com/sitemap.xml") {
      return mk(200, '<?xml version="1.0"?><sitemapindex><sitemap><loc>https://www.vintage.example.com/sitemaps/products-1.xml</loc></sitemap></sitemapindex>');
    }
    if (url === "https://www.vintage.example.com/sitemaps/products-1.xml") {
      return mk(
        200,
        '<urlset><url><loc>https://vintage.example.com/products/leather-jacket</loc></url><url><loc>https://vintage.example.com/collections/scarves</loc></url></urlset>'
      );
    }
    return mk(404, "Not found");
  };
  const rIdx = await runLiveSiteAudit("https://vintage.example.com", { fetchImpl: fakeFetch });
  assert.equal(rIdx.ok, true);
  assert.equal(rIdx.wafChallenge, false);
  assert.deepEqual(rIdx.sitemapUrls, [
    "https://vintage.example.com/products/leather-jacket",
    "https://vintage.example.com/collections/scarves",
  ]);
  assert.equal(rIdx.sitemapTotalUrls, 2);
  assert.match(rIdx.previewFixes.llmsTxt, /\[Leather Jacket\]\(https:\/\/vintage\.example\.com\/products\/leather-jacket\)/);

  const ddWaf = analyzeSiteArtifacts({
    origin: "https://dd.example.com",
    hostname: "dd.example.com",
    homeHtml: "<html><body>Blocked</body></html>",
    homeHeaders: { "x-datadome": "protected" },
    homeStatus: 429,
  });
  assert.equal(ddWaf.wafChallenge, true);
});

test("MCP_TOOLS and handleMcpRequest support initialize, tools/list, and tools/call", async () => {
  assert.ok(Array.isArray(MCP_TOOLS) && MCP_TOOLS.length >= 3);
  const initRes = await handleMcpRequest({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
  assert.equal(initRes.result.protocolVersion, "2024-11-05");
  assert.equal(initRes.result.serverInfo.name, "llms-txt-seo-auditor");

  const listRes = await handleMcpRequest({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  assert.equal(listRes.result.tools.length, MCP_TOOLS.length);

  const urlsRes = await handleMcpRequest({
    jsonrpc: "2.0",
    id: 3,
    method: "tools/call",
    params: { name: "get_upgrade_checkout_urls", arguments: { domain: "myshop.example" } },
  });
  assert.match(urlsRes.result.content[0].text, /wanted=true/);
  assert.match(urlsRes.result.content[0].text, /\/api\/x402\/seo-fix-pack\?url=myshop\.example/);
  assert.match(urlsRes.result.content[0].text, /\/openapi\.json/);

  const fixRes = await handleMcpRequest({
    jsonrpc: "2.0",
    id: 4,
    method: "tools/call",
    params: { name: "generate_ai_search_fix_preview", arguments: { url: "https://store.example.com", siteTitle: "Demo Shop" } },
  });
  assert.equal(Boolean(fixRes.result.isError), false);
  assert.match(fixRes.result.structuredContent.robotsTxt, /GPTBot/);
  assert.match(fixRes.result.structuredContent.llmsTxt, /Demo Shop/);

  const mockAuditRes = await handleMcpRequest(
    {
      jsonrpc: "2.0",
      id: 5,
      method: "tools/call",
      params: { name: "audit_website_seo_ai", arguments: { url: "https://store.example.com" } },
    },
    { auditImpl: async () => ({ ok: true, hostname: "store.example.com", score: 85, grade: "B" }) }
  );
  assert.equal(mockAuditRes.result.structuredContent.score, 85);
});
