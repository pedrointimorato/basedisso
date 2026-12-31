import { brandOf, isIntlHost } from "../../_lib/intl.js";
import { escapeHtml } from "../../_lib/shared.js";
import { NAV, SIDEBAR, V, communityCardHtml, headHtml, htmlResponse, notFoundHtml } from "../../_lib/page-shell.js";
import { communitySnooHtml, readCommunityAvatar } from "../../_lib/b-avatar.js";
import { communityCard, communityHref, getCommunityDb, NEW_SLUG_RE, RESERVED_SLUGS, STATIC_B_DIRS } from "../../_lib/comunidades.js";
import { getAdminContext } from "../../_lib/admins.js";
import { canAccessPanel } from "../../_lib/painel-mod.js";

function tt(request, pt, en) { return isIntlHost(request) ? en : pt; }

function shell(community, avatar, inner, title, request) {
  const slug = escapeHtml(community.slug);
  const href = escapeHtml(communityHref(community.slug));
  const en = isIntlHost(request);
  const brand = brandOf(request);
  return `<!DOCTYPE html>
<html lang="${en ? "en" : "pt-BR"}"${en ? ' data-lang="en"' : ""} translate="no">
${headHtml(title)}
<body>
    <div class="site-container layout-default" id="siteContainer">
        <div class="left-area">
            ${NAV}
            <main class="main-content adm-main">
                <div class="oldreddit">
                    <header class="or-header">
                        <div class="or-sr-bar">${brand} &nbsp;·&nbsp; <a href="/b/">${tt(request, "comunidades", "communities")}</a> &nbsp;·&nbsp; <a href="${href}">b/${slug}</a> &nbsp;·&nbsp; ${tt(request, "moderar", "moderate")}</div>
                        <div class="or-header-main">
                            ${communitySnooHtml(community.slug, communityHref(community.slug), avatar)}
                            <h1 class="or-pagename"><a href="${href}">${slug}</a></h1>
                            <div class="or-head-actions" data-comm-join="${slug}">
                                <a class="or-members-link" href="/b/membros/?b=${slug}" title="${tt(request, "Membros e ADMs de b/"+community.slug, "Members and ADMs of b/"+community.slug)}">&gt;&gt;&gt;</a>
                                <button type="button" class="or-join-btn" data-comm-join-btn aria-pressed="false">${tt(request, "unir-se", "join")}</button>
                                <a class="or-mod-link" href="/b/${slug}/moderar/">${tt(request, "Moderar", "Moderate")}</a>
                            </div>
                        </div>
                    </header>
                    <p class="or-join-msg" data-comm-join-msg role="status" hidden></p>
                    <div class="or-wrap">
                        <div class="or-listing" id="or-listing">
                        ${inner}
                        </div>
                        <aside class="or-side">
                            ${communityCardHtml(communityCard(community, { en }), `<a href="${href}">${tt(request, "voltar a b/", "back to b/")}${slug}</a> · <a href="/b/">${tt(request, "todas as comunidades", "all communities")}</a>`)}
                        </aside>
                    </div>
                </div>
            </main>
        </div>
        ${SIDEBAR}
    </div>
    <link rel="stylesheet" href="/b/moderar-painel.css?v=${V}">
    <script src="/i18n-strings.js?v=20261230r"></script>
    <script src="/i18n.js?v=20261231a"></script>
    <script src="/script.js?v=20261230r"></script>
    <script src="/b/comunidades-ui.js?v=${V}"></script>
    <script src="/hora-local.js?v=20261230a"></script>
    <script src="/b/base.js?v=${V}"></script>
    <script src="/account.js?v=${V}"></script>
    <script src="/ascii-editor.js?v=20261201c"></script>
    <script src="/b/b-cabecalho.js?v=20261230a"></script>
    <script src="/etiquetas.js?v=${V}"></script>
    <script src="/b/moderar-painel.js?v=${V}"></script>
</body>
</html>`;
}

function noticePage(community, avatar, title, msg, request) {
  const inner = `<section class="mp-panel"><h2>${escapeHtml(title)}</h2><p class="mp-lead">${escapeHtml(msg)}</p><p><a href="${escapeHtml(communityHref(community.slug))}">${tt(request, "voltar a b/", "back to b/")}${escapeHtml(community.slug)}</a></p></section>`;
  return htmlResponse(shell(community, avatar, inner, `${title} — b/${community.slug}`, request), title === "Acesso negado" || title === "Access denied" ? 403 : 401);
}

export async function onRequestGet(context) {
  const { env, params, request } = context;
  const raw = String(params.comunidade || "");
  const slug = raw.toLowerCase();
  // /b/adm/moderar/ é o painel do site (arquivo estático); não interceptar.
  if (slug === "adm" || STATIC_B_DIRS.has(slug) && slug !== "atoa") return context.next();
  if (raw.includes(".") || !NEW_SLUG_RE.test(slug) || RESERVED_SLUGS.has(slug)) return context.next();
  const community = env.DB ? await getCommunityDb(env.DB, slug) : null;
  if (!community) return notFoundHtml(isIntlHost(request) ? "Community not found." : "Comunidade não encontrada.");
  const url = new URL(request.url);
  if (raw !== slug || !url.pathname.endsWith("/")) {
    return Response.redirect(new URL(`/b/${slug}/moderar/`, url.origin).toString(), 301);
  }
  const avatar = await readCommunityAvatar(env.DB, slug);
  const ctx = await getAdminContext(request, env);
  if (!ctx.loggedIn) {
    return noticePage(community, avatar, tt(request, "Entre na conta", "Sign in"), tt(request, "Entre na sua conta para abrir o painel de moderação desta comunidade.", "Sign in to open this community’s moderation panel."), request);
  }
  if (!canAccessPanel(ctx, community)) {
    return noticePage(community, avatar, tt(request, "Acesso negado", "Access denied"), tt(request, "Você não modera esta comunidade.", "You do not moderate this community."), request);
  }
  const inner = `<section class="mp-panel" id="mp-root" data-slug="${escapeHtml(slug)}">
    <h2>${tt(request, "Moderar b/", "Moderate b/")}${escapeHtml(slug)}</h2>
    <p class="mp-lead">${tt(request, "Só o dono, as pessoas que ele nomear e os ADMs do site entram aqui. As etiquetas da b/ podem multiplicar, somar ou anular a aura que uma postagem ou um comentário gera — a anulação vem da própria etiqueta (multiplicador 0 ou a caixa «anula pontuação»), não de um botão à parte. A lista proibida barre palavras ou expressões na hora de publicar.", "Only the owner, the people they appoint and the site ADMs come in here. The b/ tags can multiply, add or cancel the aura a post or comment generates — cancellation comes from the tag itself (multiplier 0 or the “cancel score” box), not from a separate button. The banned list blocks words or phrases at publish time.")}</p>
    <p class="mp-status" data-mp-status role="status" data-i18n-en="loading…">carregando…</p>
  </section>`;
  return htmlResponse(shell(community, avatar, inner, `${tt(request, "Moderar b/", "Moderate b/")}${community.slug} — ${brandOf(request)}`, request));
}
