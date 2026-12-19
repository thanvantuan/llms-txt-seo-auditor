/**
 * Zero-dependency Technical SEO & AI-Search readiness auditor (`llms.txt`, `JSON-LD`, `robots.txt`, `sitemap.xml`).
 */

export function validatePublicAuditTarget(rawInput) {
  const s0 = String(rawInput || "").trim();
  if (!s0) return { ok: false, error: "Please provide a public domain or URL (e.g. example.com)." };
  const withProto = /^https?:\/\//i.test(s0) ? s0 : `https://${s0}`;
  if (withProto.length > 512) return { ok: false, error: "URL exceeds 512 characters." };
  let u;
  try {
    u = new URL(withProto);
  } catch {
    return { ok: false, error: "Malformed URL (e.g. example.com)." };
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") {
    return { ok: false, error: "Only http/https public URLs are supported." };
  }
  if (u.username || u.password) {
    return { ok: false, error: "Credentials in URL are not allowed." };
  }
  if (u.port && u.port !== "80" && u.port !== "443") {
    return { ok: false, error: "Only standard web ports (80/443) are allowed." };
  }
  const host = u.hostname.toLowerCase().replace(/\.+$/, "");
  if (!host || !host.includes(".")) {
    return { ok: false, error: "Invalid domain (must include a TLD such as .com or .vn)." };
  }
  if (
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".lan") ||
    host.endsWith(".arpa") ||
    host.endsWith(".localhost")
  ) {
    return { ok: false, error: "Internal hostnames are blocked." };
  }
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(":")) {
    return { ok: false, error: "Direct IP targets are blocked; enter a public domain." };
  }
  const octets = host.split(".").map((n) => (/^\d+$/.test(n) ? Number(n) : -1));
  if (
    octets.length === 4 &&
    (octets[0] === 127 ||
      octets[0] === 10 ||
      octets[0] === 0 ||
      (octets[0] === 192 && octets[1] === 168) ||
      (octets[0] === 169 && octets[1] === 254) ||
      (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31))
  ) {
    return { ok: false, error: "Private IPv4 ranges are blocked." };
  }
  const origin = `${u.protocol}//${host}`;
  return { ok: true, hostname: host, origin, url: `${origin}${u.pathname || "/"}` };
}

export function analyzeSiteArtifacts({
  origin,
  hostname,
  homeHtml = "",
  homeHeaders = {},
  homeStatus = 0,
  robotsTxt = "",
  robotsStatus = 0,
  robotsHeaders = {},
  sitemapXml = "",
  sitemapStatus = 0,
  llmsTxt = "",
  llmsStatus = 0,
  llmsHeaders = {},
  discoveredUrls = [],
  sitemapTotalUrls = 0,
} = {}) {
  const html = String(homeHtml || "");
  const normalizeHeaders = (hdrIn) => {
    const out = {};
    for (const [k, v] of Object.entries(hdrIn || {})) {
      out[String(k).toLowerCase()] = String(v || "");
    }
    return out;
  };
  const hdrs = normalizeHeaders(homeHeaders);
  const rHdrs = normalizeHeaders(robotsHeaders);
  const lHdrs = normalizeHeaders(llmsHeaders);
  const isHtmlContentType = (h) => /^\s*(text\/html|application\/xhtml\+xml)\b/i.test(String(h["content-type"] || ""));

  const wafChallenge =
    (homeStatus === 403 || homeStatus === 429 || homeStatus === 503) &&
    (Boolean(hdrs["cf-mitigated"] || hdrs["x-datadome"] || hdrs["x-sucuri-id"]) ||
      /just a moment|attention required|verify you are human|\/cdn-cgi\/challenge-platform\/|enable javascript and cookies|bot challenge|access denied/i.test(html) ||
      homeStatus === 403);

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const titleText = titleMatch ? titleMatch[1].replace(/\s+/g, " ").trim() : "";

  const descMatch =
    html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']*)["'][^>]*>/i) ||
    html.match(/<meta[^>]*content=["']([^"']*)["'][^>]*name=["']description["'][^>]*>/i);
  const descText = descMatch ? descMatch[1].replace(/\s+/g, " ").trim() : "";

  const h1Matches = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)];
  const h1Text = h1Matches[0] ? h1Matches[0][1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : "";

  const hasCanonical = /<link[^>]*rel=["'][^"']*canonical[^"']*["'][^>]*href=["'][^"']+["']/i.test(html);
  const hasOgTitle = /<meta[^>]*property=["']og:title["'][^>]*content=["'][^"']+["']/i.test(html);
  const hasOgImage = /<meta[^>]*property=["']og:image["'][^>]*content=["'][^"']+["']/i.test(html);
  const hasJsonLd = /<script[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/i.test(html);

  const robotsLower = String(robotsTxt || "").toLowerCase();
  const isHtmlFallback = (t) => {
    const s = String(t || "").trim();
    return /^(<!doctype\s+html|<html\b|<head\b|<body\b)/i.test(s) || /<\/html>\s*$/i.test(s);
  };
  const robotsHtmlFallback = robotsStatus === 200 && (isHtmlFallback(robotsTxt) || isHtmlContentType(rHdrs));
  const robotsHasDirectives = /(user-agent|allow|disallow|sitemap)\s*:/i.test(String(robotsTxt || ""));
  const blocksAiBlanket =
    /user-agent:\s*(\*|gptbot|claudebot|perplexitybot|googlebot)\s*[\r\n]+\s*disallow:\s*\/\s*$/im.test(robotsLower);
  const robotsOk =
    robotsStatus === 200 &&
    String(robotsTxt || "").trim().length >= 10 &&
    !robotsHtmlFallback &&
    robotsHasDirectives &&
    !blocksAiBlanket;
  const sitemapOk =
    sitemapStatus === 200 && (/<urlset\b/i.test(String(sitemapXml || "")) || /<sitemapindex\b/i.test(String(sitemapXml || "")));
  const llmsStr = String(llmsTxt || "").trim();
  const hasLlmsGrammar = /^\s*#\s+\S+/m.test(llmsStr) || /\[[^\]]+\]\(https?:\/\//i.test(llmsStr);
  const llmsHtmlFallback = llmsStatus === 200 && (isHtmlFallback(llmsTxt) || isHtmlContentType(lHdrs));
  const llmsOk = llmsStatus === 200 && llmsStr.length >= 40 && !llmsHtmlFallback && hasLlmsGrammar;
  const isHttps = String(origin || "").startsWith("https://");
  const hasSecHdr = Boolean(hdrs["strict-transport-security"] || hdrs["x-content-type-options"]);

  const checks = [
    {
      id: "https_security",
      label: "HTTPS & Security Headers",
      pass: homeStatus >= 200 && homeStatus < 400 && isHttps && hasSecHdr,
      detail: wafChallenge
        ? isHttps
          ? `HTTPS (${homeStatus}), WAF/bot challenge blocks automated AI & SEO crawlers`
          : "Not HTTPS or failed"
        : isHttps
          ? hasSecHdr
            ? `HTTPS (${homeStatus}) + security header`
            : `HTTPS (${homeStatus}), missing HSTS/X-Content-Type-Options`
          : "Not HTTPS or failed",
    },
    { id: "title_tag", label: "<title> Tag (20–70 chars)", pass: !wafChallenge && titleText.length >= 20 && titleText.length <= 70, detail: wafChallenge ? `Blocked by HTTP ${homeStatus} WAF challenge page` : titleText ? `${titleText.length} chars` : "Missing <title>" },
    { id: "meta_description", label: "Meta Description (60–170 chars)", pass: !wafChallenge && descText.length >= 60 && descText.length <= 170, detail: wafChallenge ? `Blocked by HTTP ${homeStatus} WAF challenge page` : descText ? `${descText.length} chars` : "Missing meta description" },
    { id: "h1_heading", label: "Primary <h1> Heading (1–2)", pass: !wafChallenge && h1Matches.length >= 1 && h1Matches.length <= 2, detail: wafChallenge ? `Blocked by HTTP ${homeStatus} WAF challenge page` : `Found ${h1Matches.length} <h1>` },
    { id: "canonical_url", label: "Canonical <link>", pass: hasCanonical, detail: hasCanonical ? "Present" : "Missing canonical" },
    { id: "open_graph", label: "OpenGraph (og:title & og:image)", pass: hasOgTitle && hasOgImage, detail: hasOgTitle && hasOgImage ? "Complete" : "Missing og:title or og:image" },
    { id: "json_ld_schema", label: "Schema.org JSON-LD", pass: hasJsonLd, detail: hasJsonLd ? "Present" : "Missing JSON-LD" },
    { id: "robots_ai_crawlers", label: "robots.txt Allows Google & AI Bots", pass: robotsOk, detail: robotsOk ? "Valid & open" : (robotsHtmlFallback ? "Soft-200 HTML SPA fallback (not robots.txt)" : (blocksAiBlanket ? "Blanket Disallow detected" : `HTTP ${robotsStatus || 0}`)) },
    { id: "sitemap_xml", label: "Valid /sitemap.xml", pass: sitemapOk, detail: sitemapOk ? "Valid XML" : `HTTP ${sitemapStatus || 0}` },
    { id: "llms_txt", label: "AI-Search /llms.txt", pass: llmsOk, detail: llmsOk ? "Present (>= 40 chars)" : (llmsHtmlFallback ? "Soft-200 HTML SPA fallback (missing Markdown /llms.txt)" : (llmsStatus === 200 ? "Present HTTP 200 but missing Markdown heading or links" : `HTTP ${llmsStatus || 0}`)) },
  ];

  const passedCount = checks.filter((c) => c.pass).length;
  const score = passedCount * 10;
  const grade = score >= 90 ? "A" : score >= 70 ? "B" : score >= 50 ? "C" : "D";
  const siteLabel = titleText || h1Text || hostname;
  const siteDesc = descText || `Official website of ${siteLabel} at ${origin}.`;

  const inlineXmlLocs =
    /<urlset\b/i.test(String(sitemapXml || ""))
      ? [...String(sitemapXml || "").matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => m[1].replace(/&amp;/g, "&").trim())
      : [];
  const rawDiscovered = Array.isArray(discoveredUrls) && discoveredUrls.length ? discoveredUrls : inlineXmlLocs;
  const sitemapUrls = [];
  const seenUrls = new Set();
  for (const rawItem of rawDiscovered) {
    const uStr = String(rawItem || "").trim();
    if (!/^https?:\/\//i.test(uStr) || /\.(xml|gz)(\?|$)/i.test(uStr) || seenUrls.has(uStr)) continue;
    seenUrls.add(uStr);
    sitemapUrls.push(uStr);
    if (sitemapUrls.length >= 25) break;
  }
  const totalCatalogUrls = Math.max(Number(sitemapTotalUrls || 0), sitemapUrls.length);

  const labelFromUrl = (uStr) => {
    try {
      const parsed = new URL(uStr);
      const segs = parsed.pathname.split("/").filter(Boolean);
      if (!segs.length) return "Home";
      const last = decodeURIComponent(segs[segs.length - 1]).replace(/\.(html?|php|aspx?)$/i, "");
      const clean = last.replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
      return clean ? clean.replace(/\b\w/g, (c) => c.toUpperCase()) : "Page";
    } catch {
      return "Page";
    }
  };
  const llmsLines = sitemapUrls.length
    ? sitemapUrls.slice(0, 5).map((uStr) => `- [${labelFromUrl(uStr)}](${uStr})`)
    : [`- [Home](${origin}/)`, `- [Sitemap](${origin}/sitemap.xml)`];

  const previewFixes = {
    llmsTxt: `# ${siteLabel}\n\n> ${siteDesc}\n\n## Core URLs\n${llmsLines.join("\n")}\n`,
    robotsTxt: `User-agent: *\nAllow: /\n\nUser-agent: GPTBot\nAllow: /\n\nUser-agent: OAI-SearchBot\nAllow: /\n\nUser-agent: ClaudeBot\nAllow: /\n\nUser-agent: PerplexityBot\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`,
    jsonLd: JSON.stringify({ "@context": "https://schema.org", "@type": "WebSite", name: siteLabel, url: `${origin}/`, description: siteDesc }, null, 2),
  };

  return {
    ok: true,
    hostname,
    origin,
    homeStatus,
    wafChallenge,
    score,
    grade,
    passedCount,
    failedCount: checks.length - passedCount,
    siteTitle: wafChallenge ? "" : titleText,
    sitemapUrls,
    sitemapTotalUrls: totalCatalogUrls,
    checks,
    previewFixes,
  };
}

export async function runLiveSiteAudit(rawUrl, { fetchImpl = fetch, timeoutMs = 5500 } = {}) {
  const target = validatePublicAuditTarget(rawUrl);
  if (!target.ok) return target;

  async function pullText(startUrl, maxLen) {
    let currentUrl = startUrl;
    for (let hop = 0; hop <= 3; hop += 1) {
      try {
        const res = await fetchImpl(currentUrl, {
          method: "GET",
          redirect: "manual",
          headers: { "user-agent": "LlmsTxtSeoAuditor/1.0 (+https://github.com/thanvantuan/llms-txt-seo-auditor)" },
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (res.status >= 300 && res.status < 400) {
          const loc = res.headers && typeof res.headers.get === "function" ? res.headers.get("location") : "";
          if (!loc) return { status: res.status, headers: {}, text: "" };
          let resolved = "";
          try {
            resolved = new URL(loc, currentUrl).toString();
          } catch {
            return { status: 0, blockedRedirect: true, headers: {}, text: "", error: "Blocked invalid redirect URL." };
          }
          const check = validatePublicAuditTarget(resolved);
          if (!check.ok) {
            return { status: 0, blockedRedirect: true, headers: {}, text: "", error: "Blocked unsafe redirect target." };
          }
          currentUrl = resolved;
          continue;
        }
        const headersObj = {};
        if (res.headers && typeof res.headers.forEach === "function") {
          res.headers.forEach((v, k) => {
            headersObj[k] = v;
          });
        }
        const txt = await res.text();
        return { status: res.status, headers: headersObj, text: String(txt || "").slice(0, maxLen) };
      } catch (err) {
        return { status: 0, headers: {}, text: "", error: err && err.message ? err.message : "fetch failed" };
      }
    }
    return { status: 0, headers: {}, text: "", error: "Too many redirects (>3)." };
  }

  const isHtmlSoftFallback = (t) => {
    const s = String(t || "").trim();
    return /^(<!doctype\s+html|<html\b|<head\b|<body\b)/i.test(s) || /<\/html>\s*$/i.test(s);
  };
  const isHtmlContentType = (hdrs) => /^\s*(text\/html|application\/xhtml\+xml)\b/i.test(String(hdrs?.["content-type"] || ""));
  const robotsValidator = (t, hdrs) =>
    String(t || "").trim().length >= 10 &&
    !isHtmlSoftFallback(t) &&
    !isHtmlContentType(hdrs) &&
    /(user-agent|allow|disallow|sitemap)\s*:/i.test(String(t || ""));
  const llmsValidator = (t, hdrs) => {
    const s = String(t || "").trim();
    return s.length >= 40 && !isHtmlSoftFallback(s) && !isHtmlContentType(hdrs) && (/^\s*#\s+\S+/m.test(s) || /\[[^\]]+\]\(https?:\/\//i.test(s));
  };
  const sitemapValidator = (t) => /<(urlset|sitemapindex)\b/i.test(String(t || ""));

  const pathname = new URL(target.url).pathname || "/";
  const segMatch = pathname.match(/^\/([^/]+)/);
  const firstSegment = segMatch ? `/${segMatch[1]}` : "";
  const isKnownProjectHost = /(^|\.)(github\.io|gitlab\.io|bitbucket\.io)$/i.test(target.hostname);

  const [home, originRobots] = await Promise.all([
    pullText(target.url, 200000),
    pullText(`${target.origin}/robots.txt`, 24000),
  ]);

  let robots = originRobots;
  if (firstSegment && isKnownProjectHost && !(robots.status === 200 && robotsValidator(robots.text, robots.headers))) {
    const subRobots = await pullText(`${target.origin}${firstSegment}/robots.txt`, 24000);
    if (subRobots.status === 200 && robotsValidator(subRobots.text, subRobots.headers)) robots = subRobots;
  }

  const escapedPrefix = `${target.origin}${firstSegment}`.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const sitemapPointsToSegment =
    Boolean(firstSegment) &&
    new RegExp(`^\\s*sitemap:\\s*${escapedPrefix}(?:/|\\s|$)`, "im").test(String(robots.text || ""));
  const allowSubpathFallback = Boolean(firstSegment && (isKnownProjectHost || sitemapPointsToSegment));

  async function pullArtifact(fileName, maxLen, validator) {
    const primary = await pullText(`${target.origin}/${fileName}`, maxLen);
    if (!allowSubpathFallback) return primary;
    const primaryOk = primary.status === 200 && (!validator || validator(primary.text, primary.headers));
    if (primaryOk) return primary;
    const sub = await pullText(`${target.origin}${firstSegment}/${fileName}`, maxLen);
    const subOk = sub.status === 200 && (!validator || validator(sub.text, sub.headers));
    if (subOk) return sub;
    return primary;
  }

  const [sitemap, llms] = await Promise.all([
    pullArtifact("sitemap.xml", 48000, sitemapValidator),
    pullArtifact("llms.txt", 24000, llmsValidator),
  ]);

  const extractXmlLocs = (xml) =>
    [...String(xml || "").matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => m[1].replace(/&amp;/g, "&").trim());
  let discoveredUrls = [];
  let sitemapTotalUrls = 0;
  if (sitemap.status === 200 && sitemapValidator(sitemap.text)) {
    const locs = extractXmlLocs(sitemap.text);
    if (/<sitemapindex\b/i.test(sitemap.text)) {
      const bareHost = target.hostname.replace(/^www\./i, "").toLowerCase();
      const sameHostChild = locs.find((locUrl) => {
        try {
          const h = new URL(locUrl).hostname.replace(/^www\./i, "").toLowerCase();
          return h === bareHost && validatePublicAuditTarget(locUrl).ok;
        } catch {
          return false;
        }
      });
      if (sameHostChild) {
        const childRes = await pullText(sameHostChild, 48000);
        if (childRes.status === 200 && /<urlset\b/i.test(childRes.text)) {
          const childLocs = extractXmlLocs(childRes.text).filter((uStr) => !/\.(xml|gz)(\?|$)/i.test(uStr));
          discoveredUrls = childLocs.slice(0, 25);
          sitemapTotalUrls = childLocs.length;
        }
      }
      if (!sitemapTotalUrls) sitemapTotalUrls = locs.length;
    } else {
      const pageLocs = locs.filter((uStr) => !/\.(xml|gz)(\?|$)/i.test(uStr));
      discoveredUrls = pageLocs.slice(0, 25);
      sitemapTotalUrls = pageLocs.length;
    }
  }

  if (home.blockedRedirect) return { ok: false, error: home.error };
  if (!home.status) return { ok: false, error: `Could not reach ${target.origin} (${home.error || "timeout"}).` };

  return analyzeSiteArtifacts({
    origin: target.origin,
    hostname: target.hostname,
    homeHtml: home.text,
    homeHeaders: home.headers,
    homeStatus: home.status,
    robotsTxt: robots.text,
    robotsStatus: robots.status,
    robotsHeaders: robots.headers,
    sitemapXml: sitemap.text,
    sitemapStatus: sitemap.status,
    llmsTxt: llms.text,
    llmsStatus: llms.status,
    llmsHeaders: llms.headers,
    discoveredUrls,
    sitemapTotalUrls,
  });
}
