import { CLAIMABLE_ADMIN, isClaimableAdminName, normalizeUsername } from "./_lib/auth.js";
import { profilePageHtml } from "./_lib/profile-page.js";
import { ANON_NAME, displayAnonName, foldName, isAnonFold } from "./_lib/anonimo.js";
import { isPrivatePath, privateNotFound } from "./_lib/privado.js";
import { intlAllowsSlug, intlUnavailableHtml, isIntlHost, ptUnavailableHtml } from "./_lib/intl.js";
import { translateErro } from "./_lib/i18n.js";
import { rewriteIntlHtml } from "./_lib/social.js";

export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (isPrivatePath(url.pathname)) return privateNotFound();

  if (context.request.method === "GET" || context.request.method === "HEAD") {
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const intl = isIntlHost(context.request);
    const html404 = (slug) => {
      const body = intl ? rewriteIntlHtml(intlUnavailableHtml(slug), context.request) : ptUnavailableHtml(slug);
      const lang = intl ? "en" : "pt-BR";
      return new Response(body, { status: 404, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Content-Language": lang } });
    };
    const json404 = (slug) => {
      const erro = intl
        ? "This community isn’t available in the international version yet."
        : "Esta comunidade não está no basedisso.com.";
      return new Response(JSON.stringify({ erro }), { status: 404, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
    };
    const b = path.match(/^\/b\/([^/]+)(?:\/.*)?$/);
    if (b && !/\.[a-z0-9]+$/i.test(path)) {
      // Skip static assets under /b/ (base.js, comunidades.css, …); only hide community pages.
      const slug = decodeURIComponent(b[1] || "").toLowerCase();
      if (slug === "todas") { /* feed API is filtered */ }
      else if (slug === "membros") {
        const focus = (url.searchParams.get("b") || "").trim().toLowerCase();
        if (focus && !intlAllowsSlug(context.request, focus)) return html404(focus);
      } else if (slug && !intlAllowsSlug(context.request, slug)) {
        return html404(slug);
      }
    }
    const api = path.match(/^\/api\/comunidades\/([^/]+)/);
    if (api) {
      let slug = api[1];
      try { slug = decodeURIComponent(slug); } catch (e) { /* keep */ }
      slug = String(slug || "").toLowerCase();
      if (slug && !intlAllowsSlug(context.request, slug)) return json404(slug);
    }
  }
  const m = url.pathname.match(/^\/@([^/]+)\/?$/);
  if (m && (context.request.method === "GET" || context.request.method === "HEAD")) {
    let raw;
    try {
      raw = decodeURIComponent(m[1]);
    } catch {
      raw = m[1];
    }
    if (isAnonFold(raw)) {
      const shown = displayAnonName(isIntlHost(context.request));
      if (raw !== shown || m[0].endsWith("/")) {
        const dest = new URL(`/@${shown}`, url.origin);
        dest.search = url.search;
        return Response.redirect(dest.toString(), 302);
      }
      let html = profilePageHtml({ title: `>>${shown} — ${isIntlHost(context.request) ? "basediss" : "basedisso"}`, initialPath: `/@${shown}`, request: context.request });
      if (isIntlHost(context.request)) html = rewriteIntlHtml(html, context.request);
      return new Response(html, {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Content-Language": isIntlHost(context.request) ? "en" : "pt-BR" },
      });
    }
    const parsed = normalizeUsername(raw);
    if (!parsed) {
      return new Response(isIntlHost(context.request) ? "Page not found." : "Página não encontrada.", {
        status: 404,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }

    let canonical = parsed.username;
    if (context.env.DB) {
      const row = await context.env.DB.prepare(
        "SELECT username FROM users WHERE username_lc = ?"
      )
        .bind(parsed.username_lc)
        .first();
      if (row) canonical = row.username;
      else if (isClaimableAdminName(parsed.username_lc)) canonical = CLAIMABLE_ADMIN;
    } else if (isClaimableAdminName(parsed.username_lc)) {
      canonical = CLAIMABLE_ADMIN;
    }

    if (raw !== canonical) {
      const dest = new URL(`/@${canonical}`, url.origin);
      return Response.redirect(dest.toString(), 302);
    }

    let html = profilePageHtml({
      title: `>>${canonical} — ${isIntlHost(context.request) ? "basediss" : "basedisso"}`,
      initialPath: `/@${canonical}`,
      request: context.request,
    });
    if (isIntlHost(context.request)) html = rewriteIntlHtml(html, context.request);
    return new Response(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Content-Language": isIntlHost(context.request) ? "en" : "pt-BR",
      },
    });
  }
  const res = await context.next();
  if (!isIntlHost(context.request)) return res;
  const ct = (res.headers.get("content-type") || "");
  const headers = new Headers(res.headers);
  if (ct.includes("text/html")) {
    headers.set("Content-Language", "en");
    try {
      const html = await res.text();
      const next = rewriteIntlHtml(html, context.request);
      headers.delete("content-length");
      headers.delete("Content-Length");
      return new Response(next, { status: res.status, statusText: res.statusText, headers });
    } catch {
      return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
    }
  }
  if (ct.includes("application/json")) {
    try {
      const data = await res.clone().json();
      if (data && typeof data.erro === "string") {
        const en = translateErro(data.erro, context.request);
        if (en !== data.erro) {
          data.erro = en;
          headers.set("Content-Type", "application/json; charset=utf-8");
          headers.delete("content-length");
          return new Response(JSON.stringify(data), { status: res.status, headers });
        }
      }
    } catch (e) { /* keep original */ }
  }
  return res;
}
