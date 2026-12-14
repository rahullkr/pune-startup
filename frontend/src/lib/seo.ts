import { useEffect } from "react";

export const SITE_NAME = "Pune Startup Arena";

export const SITE_URL = (
  import.meta.env.VITE_SITE_URL ?? "https://pune-startup.pages.dev"
).replace(/\/+$/, "");

export const DEFAULT_TITLE = "Pune Startup Arena — Pune startups and startup jobs";

export const DEFAULT_DESCRIPTION =
  "Discover Pune startups, explore where they work, and find the roles they are hiring for. A source-backed directory of Pune's startup scene.";

const JSON_LD_ELEMENT_ID = "psa-page-jsonld";

export interface SeoOptions {
  title?: string;
  description?: string;
  path?: string;
  noindex?: boolean;
  type?: "website" | "article" | "profile";
  jsonLd?: Record<string, unknown> | null;
}

function setMeta(attribute: "name" | "property", key: string, content: string): void {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);

  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }

  element.setAttribute("content", content);
}

function setCanonical(href: string): void {
  let element = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');

  if (!element) {
    element = document.createElement("link");
    element.setAttribute("rel", "canonical");
    document.head.appendChild(element);
  }

  element.setAttribute("href", href);
}

function setJsonLd(value: Record<string, unknown> | null): void {
  const existing = document.getElementById(JSON_LD_ELEMENT_ID);

  if (!value) {
    existing?.remove();
    return;
  }

  const script = (existing ?? document.createElement("script")) as HTMLScriptElement;

  script.id = JSON_LD_ELEMENT_ID;
  script.type = "application/ld+json";
  script.textContent = JSON.stringify(value);

  if (!existing) {
    document.head.appendChild(script);
  }
}

export function truncateDescription(value: string | null | undefined, fallback: string): string {
  const text = value?.replace(/\s+/g, " ").trim();

  if (!text) {
    return fallback;
  }

  return text.length <= 160 ? text : `${text.slice(0, 157).trimEnd()}…`;
}

export function absoluteUrl(path: string): string {
  const normalized = path === "/" ? "" : path;
  return `${SITE_URL}${normalized}`;
}

export function useSeo({
  title = DEFAULT_TITLE,
  description = DEFAULT_DESCRIPTION,
  path,
  noindex = false,
  type = "website",
  jsonLd = null,
}: SeoOptions = {}): void {
  const jsonLdKey = jsonLd ? JSON.stringify(jsonLd) : "";

  useEffect(() => {
    const canonical = path ? absoluteUrl(path) : undefined;
    const robots = noindex ? "noindex, nofollow" : "index, follow, max-image-preview:large";

    document.title = title;
    setMeta("name", "description", description);
    setMeta("name", "robots", robots);
    setMeta("property", "og:site_name", SITE_NAME);
    setMeta("property", "og:type", noindex ? "website" : type);
    setMeta("property", "og:title", title);
    setMeta("property", "og:description", description);
    setMeta("name", "twitter:card", "summary");
    setMeta("name", "twitter:title", title);
    setMeta("name", "twitter:description", description);

    if (canonical) {
      setCanonical(canonical);
      setMeta("property", "og:url", canonical);
    }

    setJsonLd(jsonLdKey ? (JSON.parse(jsonLdKey) as Record<string, unknown>) : null);

    return () => {
      setJsonLd(null);
    };
  }, [title, description, path, noindex, type, jsonLdKey]);

  useEffect(() => {
    return () => {
      document.title = DEFAULT_TITLE;
      setMeta("name", "description", DEFAULT_DESCRIPTION);
      setMeta("name", "robots", "index, follow, max-image-preview:large");
      setMeta("property", "og:title", DEFAULT_TITLE);
      setMeta("property", "og:description", DEFAULT_DESCRIPTION);
      setMeta("property", "og:url", absoluteUrl("/"));
      setMeta("name", "twitter:title", DEFAULT_TITLE);
      setMeta("name", "twitter:description", DEFAULT_DESCRIPTION);
      setCanonical(absoluteUrl("/"));
    };
  }, []);
}
