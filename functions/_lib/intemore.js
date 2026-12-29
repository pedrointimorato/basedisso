// Serve Intêmore from Pages Functions so /intemore and its CSS/JS
// never fall through to the homepage SPA fallback.

const FILES = {
  html: {
    path: "/intemore/index.html",
    type: "text/html; charset=utf-8",
    cache: "public, max-age=0, must-revalidate",
    html: true,
  },
  css: {
    path: "/intemore/intemore.css",
    type: "text/css; charset=utf-8",
    cache: "public, max-age=14400, must-revalidate",
    html: false,
  },
  js: {
    path: "/intemore/intemore.js",
    type: "application/javascript; charset=utf-8",
    cache: "public, max-age=14400, must-revalidate",
    html: false,
  },
};

function missing(request) {
  const url = new URL(request.url);
  return Response.redirect(new URL("/intemore/", url.origin).toString(), 302);
}

function methodNotAllowed() {
  return new Response("Método não permitido.", {
    status: 405,
    headers: {
      Allow: "GET, HEAD",
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function looksLikeHtml(contentType, bodyStart) {
  const ct = String(contentType || "").toLowerCase();
  if (ct.includes("text/html")) return true;
  return /^\s*</.test(bodyStart || "");
}

export function intemoreKind(pathname) {
  const path = String(pathname || "/").replace(/\/+$/, "") || "/";
  if (path === "/intemore" || path === "/intemore/index.html") return "html";
  if (path === "/intemore/intemore.css") return "css";
  if (path === "/intemore/intemore.js") return "js";
  return "";
}

export async function serveIntemore(context, kind) {
  const method = context.request.method;
  if (method !== "GET" && method !== "HEAD") return methodNotAllowed();

  const file = FILES[kind];
  if (!file) return missing(context.request);

  const url = new URL(context.request.url);
  const assetUrl = new URL(file.path, url.origin);
  let assetRes;
  try {
    if (context.env && context.env.ASSETS && typeof context.env.ASSETS.fetch === "function") {
      assetRes = await context.env.ASSETS.fetch(new Request(assetUrl, { method: "GET" }));
    } else {
      assetRes = await context.next();
    }
  } catch {
    return missing(context.request);
  }

  if (!assetRes || assetRes.status >= 400) return missing(context.request);

  const contentType = assetRes.headers.get("content-type") || "";
  if (!file.html) {
    const sample = method === "HEAD" ? "" : await assetRes.clone().text().then((t) => t.slice(0, 64)).catch(() => "");
    if (looksLikeHtml(contentType, sample)) return missing(context.request);
  } else if (!looksLikeHtml(contentType, "") && contentType && !contentType.toLowerCase().includes("text/html")) {
    return missing(context.request);
  }

  const headers = new Headers(assetRes.headers);
  headers.set("Content-Type", file.type);
  headers.set("Cache-Control", file.cache);
  headers.set("X-Content-Type-Options", "nosniff");

  if (method === "HEAD") {
    return new Response(null, { status: 200, headers });
  }
  if (kind === "html") {
    const { montarCapaHtml } = await import("./intemore-edicao.js");
    const base = await assetRes.text();
    const html = await montarCapaHtml(base, context.env);
    headers.delete("content-length");
    headers.delete("Content-Length");
    return new Response(html, { status: 200, headers });
  }
  return new Response(assetRes.body, { status: 200, headers });
}
