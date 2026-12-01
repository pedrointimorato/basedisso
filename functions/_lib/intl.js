// International site (basediss.com): same database, English UI, only a subset of b/ is visible.
// Add slugs to INTL_VISIBLE_BS to open more communities later.
export const INTL_VISIBLE_BS = ["adm", "random", "anonymous"];
// English counterpart of b/anonimo — listed on basediss only, so basedisso.com stays unchanged.
export const PT_HIDDEN_BS = ["anonymous"];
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
  const slugs = intlVisibleSlugs(requestOrHost);
  if (!slugs) return true;
  return slugs.includes(String(slug || "").trim().toLowerCase());
}

export function communityFromPage(page) {
  const m = String(page || "").match(/^\/b\/([^/]+)/);
  return m ? m[1].toLowerCase() : null;
}

// Pages that are not under a b/ (profile, /l, site wiki, tools) stay visible.
export function intlAllowsPage(requestOrHost, page) {
  const slugs = intlVisibleSlugs(requestOrHost);
  if (!slugs) return true;
  const c = communityFromPage(page);
  if (!c) return true;
  return slugs.includes(c);
}

export function filterIntlList(requestOrHost, list, key) {
  if (!Array.isArray(list)) return list;
  const slugs = intlVisibleSlugs(requestOrHost);
  const k = key || "slug";
  const val = (item) => {
    if (item == null) return null;
    if (typeof item === "string") return item.toLowerCase();
    const v = item[k] || item.community || item.b || communityFromPage(item.page || item.url || "");
    return v ? String(v).toLowerCase() : null;
  };
  if (slugs) {
    const set = new Set(slugs);
    return list.filter((item) => {
      const v = val(item);
      return v ? set.has(v) : true;
    });
  }
  const hide = new Set(PT_HIDDEN_BS);
  return list.filter((item) => {
    const v = val(item);
    return !v || !hide.has(v);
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

const NOTICE_BOOT = `(function(){try{var t=localStorage.getItem("tema");if(t==="dark"||t==="papel")document.documentElement.setAttribute("data-theme",t)}catch(e){}try{document.documentElement.lang="en";document.documentElement.setAttribute("data-lang","en");document.documentElement.setAttribute("data-i18n-ready","1")}catch(e){}})();`;

export function intlUnavailableHtml(slug) {
  const s = String(slug || "").replace(/[^a-z0-9_-]/g, "");
  const label = s ? `b/${s}` : "This community";
  return `<!DOCTYPE html>
<html lang="en" data-lang="en" data-i18n-ready="1">
<head>
  <script>${NOTICE_BOOT}</script>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Not available yet — basediss</title>
  <link rel="stylesheet" href="/style.css?v=20261230b">
  <link rel="canonical" href="https://basediss.com/">
</head>
<body>
  <div class="site-container layout-default" id="siteContainer" style="max-width:40em;margin:3em auto;padding:0 1.2em">
    <p class="nav-logo"><a href="/">basediss</a></p>
    <h1>Not available in the international version yet</h1>
    <p>${label} is not on basediss.com for now. The international site currently has <a href="/b/adm/">b/adm</a>, <a href="/b/random/">b/random</a> and <a href="/b/anonymous/">b/anonymous</a>.</p>
    <p><a href="/">Home</a> · <a href="/b/">Communities</a></p>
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
