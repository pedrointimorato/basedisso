// International site (basediss.com): same database, English UI, only a subset of b/ is visible.
// Add slugs to INTL_VISIBLE_BS to open more communities later.
export const INTL_VISIBLE_BS = ["adm", "random", "anonymous", "ascii", "rf"];
// Communities that exist in the shared database but are listed only on basediss.com
// (hidden from basedisso.com catalogs, feeds, search, and direct URLs).
export const PT_HIDDEN_BS = ["anonymous", "random", "ascii"];

function intlVisibleLinksHtml() {
  const links = INTL_VISIBLE_BS.map((s) => `<a href="/b/${s}/">b/${s}</a>`);
  if (links.length <= 1) return links[0] || "";
  if (links.length === 2) return links[0] + " and " + links[1];
  return links.slice(0, -1).join(", ") + " and " + links[links.length - 1];
}

export const INTL_HOSTS = new Set(["basediss.com", "www.basediss.com"]);
export const PT_HOSTS = new Set(["basedisso.com", "www.basedisso.com"]);

export function hostnameOf(requestOrHost) {
  try {
    if (!requestOrHost) return "";
    if (typeof requestOrHost === "string") return requestOrHost.toLowerCase().replace(/:\d+$/, "");
    const url = requestOrHost.url ? new URL(requestOrHost.url) : null;
    return (url && url.hostname ? url.hostname : "").toLowerCase();
  } catch {
    return "";
  }
}

export function isIntlHost(requestOrHost) {
  const h = hostnameOf(requestOrHost);
  return INTL_HOSTS.has(h);
}

export function langFromRequest(requestOrHost) {
  return isIntlHost(requestOrHost) ? "en" : "pt";
}

export function intlVisibleSlugs(requestOrHost) {
  return isIntlHost(requestOrHost) ? INTL_VISIBLE_BS.slice() : null;
}

export function intlAllowsSlug(requestOrHost, slug) {
  const s = String(slug || "").trim().toLowerCase();
  if (!s) return true;
  if (isIntlHost(requestOrHost)) return INTL_VISIBLE_BS.includes(s);
  return !PT_HIDDEN_BS.includes(s);
}

export function communityFromPage(page) {
  const m = String(page || "").match(/^\/b\/([^/]+)/);
  return m ? m[1].toLowerCase() : null;
}

// Pages that are not under a b/ (profile, /l, site wiki, tools) stay visible.
export function intlAllowsPage(requestOrHost, page) {
  const c = communityFromPage(page);
  if (!c) return true;
  return intlAllowsSlug(requestOrHost, c);
}

export function filterIntlList(requestOrHost, list, key) {
  if (!Array.isArray(list)) return list;
  const k = key || "slug";
  const val = (item) => {
    if (item == null) return null;
    if (typeof item === "string") return item.toLowerCase();
    const v = item[k] || item.community || item.b || communityFromPage(item.page || item.url || "");
    return v ? String(v).toLowerCase() : null;
  };
  return list.filter((item) => {
    const v = val(item);
    return !v || intlAllowsSlug(requestOrHost, v);
  });
}

export function intlCommentPageSql(column) {
  const col = column || "page";
  const parts = INTL_VISIBLE_BS.map(() => `(${col} = ? OR ${col} LIKE ?)`);
  const binds = [];
  for (const s of INTL_VISIBLE_BS) {
    binds.push("/b/" + s, "/b/" + s + "/%");
  }
  return { sql: "(" + parts.join(" OR ") + ")", binds };
}

export function intlPostSql(column) {
  const col = column || "community";
  const sql = `${col} IN (${INTL_VISIBLE_BS.map(() => "?").join(",")})`;
  return { sql, binds: INTL_VISIBLE_BS.slice() };
}

// Host-aware post/comment SQL: allowlist on basediss, exclude PT_HIDDEN_BS on basedisso.
export function hostPostSql(requestOrHost, column) {
  if (isIntlHost(requestOrHost)) return intlPostSql(column);
  const col = column || "community";
  if (!PT_HIDDEN_BS.length) return { sql: "1=1", binds: [] };
  const sql = `${col} NOT IN (${PT_HIDDEN_BS.map(() => "?").join(",")})`;
  return { sql, binds: PT_HIDDEN_BS.slice() };
}

export function hostCommentPageSql(requestOrHost, column) {
  if (isIntlHost(requestOrHost)) return intlCommentPageSql(column);
  const col = column || "page";
  if (!PT_HIDDEN_BS.length) return { sql: "1=1", binds: [] };
  const parts = PT_HIDDEN_BS.map(() => `${col} != ? AND ${col} NOT LIKE ?`);
  const binds = [];
  for (const s of PT_HIDDEN_BS) {
    binds.push("/b/" + s, "/b/" + s + "/%");
  }
  return { sql: "(" + parts.join(" AND ") + ")", binds };
}

function noticeBoot(lang, dataLang) {
  const l = lang || "en";
  const d = dataLang || l;
  return `(function(){try{var t=localStorage.getItem("tema");if(t==="dark"||t==="papel")document.documentElement.setAttribute("data-theme",t)}catch(e){}try{document.documentElement.lang="${l}";document.documentElement.setAttribute("data-lang","${d}");document.documentElement.setAttribute("data-i18n-ready","1")}catch(e){}})();`;
}
const NOTICE_BOOT = noticeBoot("en", "en");
const NOTICE_BOOT_PT = noticeBoot("pt-BR", "pt");

export function intlUnavailableHtml(slug) {
  const s = String(slug || "").replace(/[^a-z0-9_-]/g, "");
  const label = s ? `b/${s}` : "This community";
  return `<!DOCTYPE html>
<html lang="en" data-lang="en" data-i18n-ready="1" translate="no">
<head>
  <script>${NOTICE_BOOT}</script>
  <meta charset="UTF-8">
    <meta name="google" content="notranslate">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Not available yet — basediss</title>
  <link rel="stylesheet" href="/style.css?v=20261230r">
  <link rel="canonical" href="https://basediss.com/">
</head>
<body>
  <div class="site-container layout-default" id="siteContainer" style="max-width:40em;margin:3em auto;padding:0 1.2em">
    <p class="nav-logo"><a href="/">basediss</a></p>
    <h1>Not available in the international version yet</h1>
    <p>${label} is not on basediss.com for now. The international site currently has ${intlVisibleLinksHtml()}.</p>
    <p><a href="/">Home</a> · <a href="/b/">Communities</a></p>
  </div>
</body>
</html>`;
}

export function ptUnavailableHtml(slug) {
  const s = String(slug || "").replace(/[^a-z0-9_-]/g, "");
  const label = s ? `b/${s}` : "Esta comunidade";
  const href = s ? `https://basediss.com/b/${s}/` : "https://basediss.com/";
  return `<!DOCTYPE html>
<html lang="pt-BR" translate="no">
<head>
  <script>${NOTICE_BOOT_PT}</script>
  <meta charset="UTF-8">
  <meta name="google" content="notranslate">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Não disponível neste site — basedisso</title>
  <link rel="stylesheet" href="/style.css?v=20261230r">
  <link rel="canonical" href="https://basedisso.com/">
</head>
<body>
  <div class="site-container layout-default" id="siteContainer" style="max-width:40em;margin:3em auto;padding:0 1.2em">
    <p class="nav-logo"><a href="/">basedisso</a></p>
    <h1>Esta comunidade não está no basedisso.com</h1>
    <p>${label} não aparece nesta versão do site. Ela fica na versão internacional, em <a href="${href}">basediss.com${s ? "/b/" + s : ""}</a>.</p>
    <p><a href="/">Início</a> · <a href="/b/">Comunidades</a></p>
  </div>
</body>
</html>`;
}

export function brandOf(requestOrHost) {
  return isIntlHost(requestOrHost) ? "basediss" : "basedisso";
}
export function brandEmail(requestOrHost) {
  return isIntlHost(requestOrHost) ? "adm@basediss.com" : "adm@basedisso.com";
}
export function brandOrigin(requestOrHost) {
  return isIntlHost(requestOrHost) ? "https://basediss.com" : "https://basedisso.com";
}
export function applyBrand(text, requestOrHost) {
  if (!isIntlHost(requestOrHost) || text == null) return text;
  return String(text)
    .replace(/adm@basedisso\.com/gi, "adm@basediss.com")
    .replace(/basedisso\.com/gi, "basediss.com")
    .replace(/Basedisso/g, "Basediss")
    .replace(/basedisso/g, "basediss");
}
