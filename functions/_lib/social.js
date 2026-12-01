import { escapeHtml } from "./shared.js";
import { applyBrand, brandOf, brandOrigin, isIntlHost } from "./intl.js";
import { alternateLinks, translateErro } from "./i18n.js";

export const OG_IMAGE_PATH = "/og-basediss.png";
export const OG_IMAGE_W = 1200;
export const OG_IMAGE_H = 630;
export const ICON_512 = "/icon-basediss-512.png";
export const ICON_192 = "/icon-basediss-192.png";
export const MANIFEST_PATH = "/manifest.webmanifest";

export function defaultDescription(requestOrHost) {
  return isIntlHost(requestOrHost)
    ? "A space for communities in the style of the old forum. Join one to read and write posts."
    : "Um espaço para comunidades no estilo do fórum antigo. Entre em uma delas para ler e criar postagens.";
}

export function decodeEntities(s) {
  return String(s || "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&");
}

function existingMetaContent(html, key) {
  const re = new RegExp(
    `<meta\\b[^>]*(?:name|property)=["']${key}["'][^>]*content=["']([^"]*)["'][^>]*>|<meta\\b[^>]*content=["']([^"]*)["'][^>]*(?:name|property)=["']${key}["'][^>]*>`,
    "i"
  );
  const m = String(html || "").match(re);
  if (!m) return "";
  return decodeEntities(m[1] || m[2] || "").replace(/\s+/g, " ").trim();
}

export function socialTitleFromHtml(html, request) {
  const m = String(html || "").match(/<title(\b[^>]*)>([\s\S]*?)<\/title>/i);
  if (!m) return brandOf(request);
  const en = String(m[1] || "").match(/data-i18n-en=(["'])([\s\S]*?)\1/i);
  if (en) return decodeEntities(en[2]).replace(/\s+/g, " ").trim() || brandOf(request);
  const raw = decodeEntities(m[2]).replace(/\s+/g, " ").trim();
  return (request ? translateErro(raw, request) : raw) || brandOf(request);
}

export function socialMetaHtml(request, { title, description, image, type } = {}) {
  const site = brandOf(request);
  const { canonical } = alternateLinks(request);
  const origin = brandOrigin(request);
  const t = String(title || site).replace(/\s+/g, " ").trim();
  const d = String(description || defaultDescription(request)).replace(/\s+/g, " ").trim().slice(0, 300);
  const imgPath = image || OG_IMAGE_PATH;
  const img = /^https?:\/\//i.test(imgPath) ? imgPath : origin + imgPath;
  const locale = isIntlHost(request) ? "en_US" : "pt_BR";
  const icon = origin + ICON_512;
  const esc = escapeHtml;
  const ogType = type || "website";
  return `    <meta name="description" content="${esc(d)}">
    <link rel="canonical" href="${esc(canonical)}">
    <link rel="manifest" href="${MANIFEST_PATH}">
    <link rel="icon" type="image/png" sizes="192x192" href="${esc(origin + ICON_192)}">
    <link rel="icon" type="image/png" sizes="512x512" href="${esc(icon)}">
    <link rel="apple-touch-icon" href="${esc(icon)}">
    <meta name="application-name" content="${esc(site)}">
    <meta name="apple-mobile-web-app-title" content="${esc(site)}">
    <meta property="og:site_name" content="${esc(site)}">
    <meta property="og:title" content="${esc(t)}">
    <meta property="og:description" content="${esc(d)}">
    <meta property="og:url" content="${esc(canonical)}">
    <meta property="og:type" content="${esc(ogType)}">
    <meta property="og:locale" content="${locale}">
    <meta property="og:image" content="${esc(img)}">
    <meta property="og:image:width" content="${OG_IMAGE_W}">
    <meta property="og:image:height" content="${OG_IMAGE_H}">
    <meta property="og:image:alt" content="${esc(site)}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${esc(t)}">
    <meta name="twitter:description" content="${esc(d)}">
    <meta name="twitter:image" content="${esc(img)}">
    <meta name="twitter:image:alt" content="${esc(site)}">`;
}

function inferType(request) {
  try {
    const p = new URL(request.url).pathname;
    if (/^\/b\/[^/]+\/p\//.test(p)) return "article";
    if (/^\/@/.test(p)) return "profile";
  } catch {
    /* keep website */
  }
  return "website";
}

export function rewriteIntlHtml(html, request) {
  if (typeof html !== "string" || !html) return html;
  let out = html;

  out = out.replace(/<html\b([^>]*)>/i, (_, attrs) => {
    let a = String(attrs || "");
    a = a.replace(/\s+lang=(["'])[\s\S]*?\1/i, "");
    a = a.replace(/\s+lang=([^\s>]+)/i, "");
    if (/\sdata-lang=/i.test(a)) a = a.replace(/\sdata-lang=(["'])[\s\S]*?\1/i, ' data-lang="en"');
    else a += ' data-lang="en"';
    return `<html lang="en"${a}>`;
  });

  out = out.replace(/<title(\b[^>]*)>([\s\S]*?)<\/title>/i, (_, attrs, inner) => {
    const en = String(attrs || "").match(/data-i18n-en=(["'])([\s\S]*?)\1/i);
    const next = en
      ? decodeEntities(en[2]).replace(/\s+/g, " ").trim()
      : translateErro(decodeEntities(inner).replace(/\s+/g, " ").trim(), request);
    return `<title${attrs}>${escapeHtml(next || brandOf(request))}</title>`;
  });

  if (!/property\s*=\s*["']og:site_name["']/i.test(out) && !/property\s*=\s*["']og:title["']/i.test(out)) {
    const title = socialTitleFromHtml(out, request);
    const already = existingMetaContent(out, "description");
    const description = already || defaultDescription(request);
    const tags = socialMetaHtml(request, { title, description, type: inferType(request) });
    // If a (possibly empty) description already exists, don't emit a second one.
    const inject = already ? tags.replace(/^\s*<meta name="description"[^>]*>\s*/i, "") : tags;
    if (/<\/title>/i.test(out)) out = out.replace(/<\/title>/i, `</title>\n${inject}`);
    else if (/<head[^>]*>/i.test(out)) out = out.replace(/<head[^>]*>/i, (m) => `${m}\n${inject}`);
    else out = `${inject}\n${out}`;
  }

  return out;
}

export function excerptText(text, n = 200) {
  const s = String(text || "").replace(/\s+/g, " ").trim();
  if (!s) return "";
  if (s.length <= n) return s;
  return s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…";
}

// applyBrand is re-exported so callers can keep a single import if needed.
export { applyBrand, isIntlHost };
