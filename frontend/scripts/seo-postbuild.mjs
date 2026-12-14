import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const DIST = resolve("dist");
const TEMPLATE_PATH = join(DIST, "index.html");
const DEFAULT_SITE_URL = "https://pune-startup.pages.dev";

function readEnvFile(name) {
  try {
    const values = {};
    for (const line of readFileSync(name, "utf8").split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (!match) continue;
      values[match[1]] = match[2].replace(/^["']|["']$/g, "").trim();
    }
    return values;
  } catch {
    return {};
  }
}

const fileEnv = {
  ...readEnvFile(resolve(".env")),
  ...readEnvFile(resolve(".env.production")),
  ...readEnvFile(resolve(".env.local")),
};
const siteUrl = (process.env.VITE_SITE_URL || fileEnv.VITE_SITE_URL || DEFAULT_SITE_URL).replace(/\/+$/, "");
const configuredApiBase =
  process.env.SEO_API_BASE_URL ||
  fileEnv.SEO_API_BASE_URL ||
  process.env.VITE_API_BASE_URL ||
  fileEnv.VITE_API_BASE_URL ||
  "";
const apiBase = /^https?:\/\//.test(configuredApiBase) ? configuredApiBase.replace(/\/+$/, "") : "";
const today = new Date().toISOString().slice(0, 10);

const routes = [
  {
    path: "/",
    title: "Pune Startup Arena — Pune startups and startup jobs",
    description:
      "Discover Pune startups, explore where they work, and find the roles they are hiring for. A source-backed directory of Pune's startup scene.",
    priority: "1.0",
    changeFrequency: "daily",
  },
  {
    path: "/startups",
    title: "Pune startup directory — Pune Startup Arena",
    description:
      "Browse Pune startups by industry, neighbourhood, and hiring status. Every company listing keeps its sources and verification status.",
    priority: "0.9",
    changeFrequency: "daily",
  },
  {
    path: "/jobs",
    title: "Startup jobs in Pune — Pune Startup Arena",
    description:
      "Find startup jobs in Pune with source links, salary ranges, experience levels, and fresher-friendly roles. Fresh listings from original job boards.",
    priority: "0.9",
    changeFrequency: "daily",
  },
  {
    path: "/map",
    title: "Pune startup map — Pune Startup Arena",
    description:
      "Explore verified startup offices across Pune on an interactive map, then open a startup's profile and its open roles.",
    priority: "0.6",
    changeFrequency: "weekly",
  },
  {
    path: "/login",
    title: "Log in — Pune Startup Arena",
    description: "Log in to Pune Startup Arena to save jobs, follow startups, and track applications.",
    noindex: true,
  },
  {
    path: "/register",
    title: "Create an account — Pune Startup Arena",
    description: "Create a Pune Startup Arena account to save jobs, follow startups, and track applications.",
    noindex: true,
  },
  {
    path: "/dashboard",
    title: "Your dashboard — Pune Startup Arena",
    description: "Your saved jobs, followed startups, and applications on Pune Startup Arena.",
    noindex: true,
  },
];

function escapeHtml(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeXml(value) {
  return escapeHtml(value).replace(/'/g, "&apos;");
}

function replaceTag(html, pattern, replacement, label) {
  if (!pattern.test(html)) {
    console.warn(`[seo] could not find ${label} in the built index.html; skipping`);
    return html;
  }
  return html.replace(pattern, replacement);
}

function withHead(html, route) {
  const url = `${siteUrl}${route.path === "/" ? "/" : route.path}`;
  const title = escapeHtml(route.title);
  const description = escapeHtml(route.description);
  const robots = route.noindex ? "noindex, nofollow" : "index, follow, max-image-preview:large";

  let output = html;

  if (siteUrl !== DEFAULT_SITE_URL) {
    output = output.split(DEFAULT_SITE_URL).join(siteUrl);
  }

  output = replaceTag(output, /<title>[\s\S]*?<\/title>/, `<title>${title}</title>`, "<title>");
  output = replaceTag(
    output,
    /<meta\s+name="description"[^>]*>/,
    `<meta name="description" content="${description}" />`,
    "meta description",
  );
  output = replaceTag(
    output,
    /<meta\s+name="robots"[^>]*>/,
    `<meta name="robots" content="${robots}" />`,
    "meta robots",
  );
  output = replaceTag(
    output,
    /<link\s+rel="canonical"[^>]*>/,
    `<link rel="canonical" href="${escapeHtml(url)}" />`,
    "canonical link",
  );
  output = replaceTag(
    output,
    /<meta\s+property="og:title"[^>]*>/,
    `<meta property="og:title" content="${title}" />`,
    "og:title",
  );
  output = replaceTag(
    output,
    /<meta\s+property="og:description"[^>]*>/,
    `<meta property="og:description" content="${description}" />`,
    "og:description",
  );
  output = replaceTag(
    output,
    /<meta\s+property="og:url"[^>]*>/,
    `<meta property="og:url" content="${escapeHtml(url)}" />`,
    "og:url",
  );
  output = replaceTag(
    output,
    /<meta\s+name="twitter:title"[^>]*>/,
    `<meta name="twitter:title" content="${title}" />`,
    "twitter:title",
  );
  output = replaceTag(
    output,
    /<meta\s+name="twitter:description"[^>]*>/,
    `<meta name="twitter:description" content="${description}" />`,
    "twitter:description",
  );

  return output;
}

async function fetchIds(resource) {
  const ids = [];

  for (let page = 0; page < 20; page += 1) {
    const url = `${apiBase}/${resource}?page=${page}&size=500&sort=newest`;
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) {
      throw new Error(`${url} returned ${response.status}`);
    }

    const body = await response.json();
    const content = Array.isArray(body?.content) ? body.content : [];

    for (const item of content) {
      if (item?.id) ids.push(String(item.id));
    }

    if (!body?.hasNext || content.length === 0) break;
  }

  return ids;
}

function sitemapEntry(url, priority, changeFrequency) {
  return [
    "  <url>",
    `    <loc>${escapeXml(url)}</loc>`,
    `    <lastmod>${today}</lastmod>`,
    `    <changefreq>${changeFrequency}</changefreq>`,
    `    <priority>${priority}</priority>`,
    "  </url>",
  ].join("\n");
}

async function buildSitemap() {
  const entries = routes
    .filter((route) => !route.noindex)
    .map((route) =>
      sitemapEntry(`${siteUrl}${route.path === "/" ? "/" : route.path}`, route.priority, route.changeFrequency),
    );

  if (apiBase) {
    try {
      const [jobIds, companyIds] = await Promise.all([fetchIds("jobs"), fetchIds("companies")]);

      for (const id of companyIds) {
        entries.push(sitemapEntry(`${siteUrl}/startups/${id}`, "0.8", "weekly"));
      }
      for (const id of jobIds) {
        entries.push(sitemapEntry(`${siteUrl}/jobs/${id}`, "0.7", "weekly"));
      }

      console.log(`[seo] sitemap: ${companyIds.length} startups, ${jobIds.length} jobs from ${apiBase}`);
    } catch (error) {
      console.warn(`[seo] could not reach the API at ${apiBase}; sitemap keeps static routes only`);
      console.warn(`[seo] ${error instanceof Error ? error.message : error}`);
    }
  } else {
    console.log("[seo] SEO_API_BASE_URL not set; sitemap keeps static routes only");
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    entries.join("\n"),
    "</urlset>",
    "",
  ].join("\n");
}

if (!existsSync(TEMPLATE_PATH)) {
  console.error("[seo] dist/index.html not found; run vite build first");
  process.exitCode = 1;
} else {
  const template = readFileSync(TEMPLATE_PATH, "utf8");

  writeFileSync(TEMPLATE_PATH, withHead(template, routes[0]));

  for (const route of routes.slice(1)) {
    const outputPath = join(DIST, `${route.path.slice(1)}.html`);
    mkdirSync(dirname(outputPath), { recursive: true });
    writeFileSync(outputPath, withHead(template, route));
  }

  const robotsPath = join(DIST, "robots.txt");
  if (existsSync(robotsPath)) {
    const robots = readFileSync(robotsPath, "utf8").split(DEFAULT_SITE_URL).join(siteUrl);
    writeFileSync(robotsPath, robots);
  }

  writeFileSync(join(DIST, "sitemap.xml"), await buildSitemap());

  console.log(`[seo] prerendered ${routes.length} route shells + sitemap.xml for ${siteUrl}`);
}
