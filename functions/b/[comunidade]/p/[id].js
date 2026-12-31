import { attachTags } from "../../../_lib/etiquetas.js";
import { attachVotes } from "../../../_lib/votos.js";
import { attachMedia, midiaHtml } from "../../../_lib/midia.js";
import { brandOf, isIntlHost } from "../../../_lib/intl.js";
import { excerptText, socialMetaHtml } from "../../../_lib/social.js";
import { escapeHtml } from "../../../_lib/shared.js";
import { SIDEBAR, V, communityCardHtml } from "../../../_lib/page-shell.js";
import { communityCard, getCommunityDb, communityHref, postHref, publicPost, UUID_RE } from "../../../_lib/comunidades.js";
import { getVisiblePost } from "../../../_lib/posts.js";
import { localTimeHtml } from "../../../_lib/hora.js";
import { getSessionUser } from "../../../_lib/auth.js";
import { imageHtml, imageUrl, imagesInText } from "../../../_lib/imagens.js";
import { readPoll } from "../../../_lib/enquete.js";
import { coloredHtml } from "../../../_lib/ascii.js";
import { pollHtml } from "../../../_lib/enquete-html.js";
import { canModerate, getAdminContext } from "../../../_lib/admins.js";
import { attachAnonAvatar, isOwn, realAuthors, withRealAuthor } from "../../../_lib/anonimo.js";
import { attachConnections } from "../../../_lib/conexoes.js";
import { greenHtml } from "../../../_lib/greentext.js";
import { communitySnooHtml, readCommunityAvatar } from "../../../_lib/b-avatar.js";
import { attachReddit } from "../../../_lib/reddit-rf.js";

function badgeHtml(u) {
  if (!u) return "";
  let h = "";
  if (u.is_admin) h += ' <span class="user-badge" title="administrador">[M]</span>';
  else if (u.b_admin) h += ` <span class="user-badge user-badge-b" title="ADM de b/${escapeHtml(u.b_admin)}">[b]</span>`;
  if (u.is_primordial && u.primordial_n != null) h += ` <span class="user-badge primordial" title="usuário primordial">primordial #${escapeHtml(String(u.primordial_n))}</span>`;
  return h;
}

// Marcas só para quem pode ver: "(você)" para o autor real; "por >>Nome" para ADMs.
function anonExtrasHtml(post) {
  if (!post.anonimo) return "";
  let h = "";
  if (post.proprio) h += ' <span class="bd-anon-voce" title="só você vê esta marca">(você)</span>';
  if (post.autor_real) {
    const r = post.autor_real;
    h += r.username
      ? ` <span class="bd-autor-real" title="autor real — visível só para ADMs">por <a href="/@${escapeHtml(r.username)}" class="user-mention">&gt;&gt;${escapeHtml(r.username)}</a>${badgeHtml(r)}</span>`
      : ' <span class="bd-autor-real" title="autor real — visível só para ADMs">por [conta removida]</span>';
  }
  return h;
}

function authorHtml(post) {
  if (post.usuario && post.usuario.anonimo) {
    const av = post.usuario.avatar
      ? `<a href="/@an%C3%B4nimo" class="ascii-avatar ascii-avatar-sm" aria-hidden="true" tabindex="-1"><span class="av-pre">${coloredHtml(post.usuario.avatar, post.usuario.avatar_cores, escapeHtml)}</span></a>`
      : "";
    return `${av}<a href="/@an%C3%B4nimo" class="or-author user-mention">&gt;&gt;anônimo</a>${badgeHtml(post.usuario)}${anonExtrasHtml(post)}`;
  }
  if (post.usuario && post.usuario.username) {
    const name = escapeHtml(post.usuario.username);
    const av = post.usuario.avatar
      ? `<a href="/@${name}" class="ascii-avatar ascii-avatar-sm" aria-hidden="true" tabindex="-1"><span class="av-pre">${coloredHtml(post.usuario.avatar, post.usuario.avatar_cores, escapeHtml)}</span></a>`
      : "";
    return `${av}<a href="/@${name}" class="or-author user-mention">&gt;&gt;${name}</a>${badgeHtml(post.usuario)}`;
  }
  return `<span class="or-author">${escapeHtml(post.name || (post.usuario && post.usuario.username) || "anônimo")}</span>`;
}

// Botão "banir conexão" (só chega para ADMs, em itens sem conta). O clique abre o diálogo em account.js.
function banButtonHtml(tipo, id, cx) {
  const ban = cx.banida && cx.banida.length ? " (banida)" : "";
  return `<button type="button" class="or-banir bd-ban-btn" data-banir-conexao="${escapeHtml(id)}" data-tipo="${tipo}" data-rotulo="${escapeHtml(cx.rotulo)}" data-pode-site="${cx.pode_site ? "1" : "0"}" data-b="${escapeHtml(cx.b || "")}" data-banida="${escapeHtml(JSON.stringify(cx.banida || []))}">banir conexão${ban}</button>`;
}

// MOR-36: chips de etiqueta (HTML pronto, funciona sem JS) + dados para o /etiquetas.js pôr o botão de editar.
function tagsRowHtml(post, slug, editavel, adm) {
  const lista = post.etiquetas || [];
  if (!lista.length && !editavel) return "";
  const chips = lista.map((t) => `<a class="bd-tag bd-tag-c${/^[0-8]$/.test(t.cor) ? t.cor : "0"}${t.por_adm ? " is-adm" : ""}" href="/b/${escapeHtml(slug)}/?etiqueta=${escapeHtml(t.slug)}" title="${escapeHtml(t.descricao || "etiqueta " + t.nome)}">${escapeHtml(t.nome)}</a>`).join(" ");
  const data = escapeHtml(JSON.stringify({ tipo: "post", id: post.id, b: slug, lista, editavel: Boolean(editavel), adm: Boolean(adm) }));
  return `<div class="bd-tags-row" data-etiquetas="${data}"><span class="bd-tags">${chips}</span></div>`;
}

// b/rf: selo "via r/reclamacoesfuteis", autor original e link para a postagem no Reddit.
function redditViaHtml(post, en) {
  const r = post.reddit;
  if (!r || !r.permalink) return "";
  const sub = escapeHtml(r.sub || "reclamacoesfuteis");
  const autor = r.autor ? ` · <span class="bd-reddit-autor">${en ? "by" : "por"} u/${escapeHtml(r.autor)}</span>` : "";
  return ` <span class="bd-reddit-via" title="${en ? "imported from" : "importada do"} r/${sub}"><a href="https://www.reddit.com/r/${sub}/" rel="noopener noreferrer nofollow" target="_blank" class="bd-reddit-sub">via r/${sub}</a>${autor} · <a href="${escapeHtml(r.permalink)}" rel="noopener noreferrer nofollow" target="_blank" class="bd-reddit-link">${en ? "view on Reddit" : "ver no Reddit"}</a></span>`;
}

function domainOf(link) {
  try {
    return new URL(link).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function postPageHtml({ community, post, proprio = false, podeFixar = false, enquete = null, verVotos = false, podeEtiquetar = false, bAvatar = null, en = false, brand = "basedisso", request = null }) {
  const excluida = Boolean(post.excluida_pelo_autor);
  const slug = community.slug;
  const rawTitle = excluida ? (en ? "Post deleted by the author" : "Postagem excluída pelo autor") : (post.title || (en ? "Post" : "Postagem"));
  const title = escapeHtml(rawTitle);
  const commName = escapeHtml(community.name);
  const hrefComm = communityHref(slug);
  const hrefPost = postHref(slug, post.id);
  const pageKey = `/b/${slug}/p/${post.id}`;
  const body = greenHtml(post.body || "", escapeHtml);
  const link = post.link ? escapeHtml(post.link) : "";
  const domain = post.link ? escapeHtml(domainOf(post.link)) : "";
  const when = localTimeHtml(post.created_at);
  const linkImg = post.link ? imageUrl(post.link) : null;
  const linkImgHtml = linkImg ? `<div class="or-post-image">${imageHtml(linkImg, post.link, "bd-img-full")}</div>` : "";
  const bodyImgs = imagesInText(post.body || "");
  const bodyImgHtml = bodyImgs.length ? `<div class="bd-img-list">${bodyImgs.map((x) => imageHtml(x.src, x.href)).join("")}</div>` : "";
  const midia = !excluida && post.midia ? midiaHtml(post.midia, { nome: true, removivel: proprio || podeFixar }) : "";
  const hasImgs = Boolean(linkImg || bodyImgs.length || midia);

  return `<!DOCTYPE html>
<html lang="pt-BR" translate="no">
<head>
    <script>(function(){try{var t=localStorage.getItem("tema");if(t==="dark"||t==="papel")document.documentElement.setAttribute("data-theme",t)}catch(e){}try{var h=location.hostname.replace(/^www\./,"");if(h==="basediss.com"){document.documentElement.lang="en";document.documentElement.setAttribute("data-lang","en");var apply=function(n){if(!n||n.nodeType!==1)return;if(n.getAttribute&&n.getAttribute("data-i18n-en")&&n.getAttribute("data-i18n-applied")!=="1"){var hasForm=false;try{hasForm=!!n.querySelector("input,textarea,select")}catch(e){}if(!hasForm){n.innerHTML=n.getAttribute("data-i18n-en");n.setAttribute("data-i18n-applied","1")}}var q=n.querySelectorAll?n.querySelectorAll("[data-i18n-en]"):[];for(var i=0;i<q.length;i++)apply(q[i])};if(window.MutationObserver){var busy=false,hits=[];var obs=new MutationObserver(function(ms){if(busy)return;var now=Date.now();hits=hits.filter(function(t){return now-t<1000});if(hits.length>=8){obs.disconnect();return}hits.push(now);busy=true;obs.disconnect();try{for(var i=0;i<ms.length;i++){var ns=ms[i].addedNodes;for(var j=0;j<ns.length;j++)apply(ns[j])}}finally{busy=false;obs.observe(document.documentElement,{childList:true,subtree:true})}});obs.observe(document.documentElement,{childList:true,subtree:true})}if(document.body)apply(document.body)}setTimeout(function(){document.documentElement.setAttribute("data-i18n-ready","1")},2000)}catch(e){}})();</script>
    <meta charset="UTF-8">
    <meta name="google" content="notranslate">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${title} — b/${escapeHtml(slug)} — ${brand}</title>${request && isIntlHost(request) ? "\n" + socialMetaHtml(request, { title: `${rawTitle} — b/${slug} — ${brand}`, description: excluida ? undefined : (excerptText(post.body) || undefined), type: "article" }) : ""}
    <link rel="stylesheet" href="/style.css?v=20261230r">
    <link rel="stylesheet" href="/account.css?v=20261229b">
    <link rel="stylesheet" href="/b/comunidades.css?v=${V}">
    <link rel="stylesheet" href="/comments.css?v=20261128c">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
</head>
<body>
    <div class="site-container layout-default" id="siteContainer">
        <div class="left-area">
            <nav class="navbar">
                <div class="nav-container">
                    <form class="nav-search-box" action="/busca" method="get" role="search">
                        <button type="submit" class="nav-search-submit" aria-label="Buscar"><i class="fa-solid fa-magnifying-glass"></i></button>
                        <input type="search" name="q" class="nav-search-input" placeholder="buscar" autocomplete="off" enterkeyhint="search">
                    </form>
                    <div class="nav-icons">
                        <a href="/" class="nav-icon-link"><i class="fa-solid fa-house"></i></a>
                        <a href="/f/" class="nav-icon-link"><span class="icon-gear-wrench"><i class="fa-solid fa-gear"></i><i class="fa-solid fa-wrench"></i></span></a>
                        <a href="/b/" class="nav-icon-link active" title="Comunidades" aria-label="Comunidades"><i class="fa-solid fa-users"></i></a>
                    </div>
                    <div class="nav-right">
                        <button class="btn-toggle-sidebar" id="sidebar-toggle" onclick="toggleSidebarMobile()">
        <i class="fa-solid fa-sliders"></i></button>
                    </div>
                </div>
            </nav>
            <main class="main-content adm-main">
                <div class="oldreddit">
                    <header class="or-header">
                        <div class="or-sr-bar">basedisso &nbsp;·&nbsp; <a href="/b/">comunidades</a> &nbsp;·&nbsp; <a href="${hrefComm}">b/${escapeHtml(slug)}</a></div>
                        <div class="or-header-main">
                            ${communitySnooHtml(slug, hrefComm, bAvatar)}
                            <h1 class="or-pagename"><a href="${hrefComm}">${commName}</a></h1>
                            <div class="or-head-actions" data-comm-join="${escapeHtml(slug)}">
                                <a class="or-members-link" href="/b/membros/?b=${escapeHtml(slug)}" title="Membros e ADMs de b/${escapeHtml(slug)}">&gt;&gt;&gt;</a>
                                <button type="button" class="or-join-btn" data-comm-join-btn aria-pressed="false">unir-se</button>
                            </div>
                            <ul class="or-tabmenu">
                                <li><a href="${hrefComm}">Em alta</a></li>
                                <li><a href="${hrefComm}?sort=novos">Novos</a></li>
                                <li><a href="${hrefComm}?sort=melhores">Melhores</a></li>
                                <li class="selected"><a href="${hrefPost}">comentários</a></li>
                            </ul>
                        </div>
                    </header>
                    <p class="or-join-msg" data-comm-join-msg role="status" hidden></p>
                    <div class="or-wrap">
                        <div class="or-listing">
                            <p class="or-back"><a href="${hrefComm}">← b/${escapeHtml(slug)}</a></p>
                            <article class="or-selfpost" id="post">
                                ${excluida
                                  ? `<h2 class="or-selfpost-title or-excluida">Postagem excluída pelo autor</h2>
                                <p class="or-excluida-nota" data-post-excluida>O título, o texto e o autor foram removidos. Os comentários abaixo continuam legíveis, mas não é mais possível comentar.</p>`
                                  : `<h2 class="or-selfpost-title">${title}</h2>
                                <p class="or-tagline${post.usuario && post.usuario.avatar ? " has-avatar" : ""}">${post.fixado ? '<span class="or-sticky-tag or-fixado-tag" title="fixado por um ADM"><i class="fa-solid fa-thumbtack" aria-hidden="true"></i> fixado</span>' : ""}enviado ${when} por ${authorHtml(post)}${redditViaHtml(post, en)}</p>
                                ${tagsRowHtml(post, slug, proprio || podeEtiquetar, podeEtiquetar)}
                                ${link ? `<p class="or-post-link"><a href="${link}" rel="noopener noreferrer">${link}</a>${domain ? ` <span class="or-domain">(${domain})</span>` : ""}</p>` : ""}
                                ${linkImgHtml}
                                ${midia ? `<div class="bd-midia-post">${midia}` : ""}
                                ${body ? `<div class="or-md or-post-body">${body}</div>` : ""}
                                ${midia ? `</div>` : ""}
                                ${bodyImgHtml}
                                ${enquete ? pollHtml(enquete) : ""}
                                ${hasImgs ? `<p class="bd-img-toggle-row"><button type="button" class="bd-img-toggle" data-img-toggle="1">ocultar imagens</button></p>` : ""}
                                <ul class="or-buttons or-own-actions bd-post-foot"><li class="bd-votos-li"><span class="bd-votos-ph" data-votos="${escapeHtml(JSON.stringify({ tipo: "post", id: post.id, ...(post.votos || {}), proprio, adm: verVotos }))}"></span></li>${post.conexao ? `<li>${banButtonHtml("postagem", post.id, post.conexao)}</li>` : ""}${proprio ? `<li><button type="button" class="or-excluir" data-excluir-post="${escapeHtml(post.id)}" data-voltar="${hrefComm}">excluir</button></li>` : ""}${podeFixar ? `<li><button type="button" class="or-fixar" data-fixar-post="${escapeHtml(post.id)}" data-fixado="${post.fixado ? "1" : "0"}">${post.fixado ? "desafixar" : "fixar"}</button></li>` : ""}${proprio ? "" : `<li><button type="button" class="bd-denunciar-btn" data-denunciar="post" data-id="${escapeHtml(post.id)}" title="Denunciar à administração (a denúncia é anônima para quem postou)">denunciar</button></li>`}</ul><p class="or-excluir-msg" role="status" hidden></p>`}
                                <div class="bd-comments bd-comments-reddit" id="comentarios" data-page="${escapeHtml(pageKey)}" data-title="Comentários"${excluida ? ' data-closed="true"' : ""}></div>
                            </article>
                        </div>
                        <aside class="or-side">
                            ${communityCardHtml(communityCard(community, { en }), `<a href="${hrefComm}">voltar à comunidade</a> · <a href="/b/">todas as comunidades</a>`)}
                            <div class="or-modbox" data-community-adms="${escapeHtml(slug)}">
                                <h3>moderação</h3>
                                <p class="or-modlist" data-adms-list data-i18n-en="loading…">carregando…</p>
                                <p class="or-modcount" data-members-count></p>
                                <p><a href="/b/membros/?b=${escapeHtml(slug)}">&gt;&gt;&gt; membros e ADMs</a></p>
                            </div>
                        </aside>
                    </div>
                </div>
            </main>
        </div>
        ${SIDEBAR}
    </div>
    <script src="/hora-local.js?v=20261230a"></script>
    <script src="/b/enquete.js?v=20261230h"></script>
    <script src="/b/excluir-post.js?v=20261230h"></script>
    <script src="/i18n-strings.js?v=20261230r"></script>
    <script src="/i18n.js?v=20261231a"></script>
    <script src="/script.js?v=20261230r"></script>
    <script src="/b/comunidades-ui.js?v=${V}"></script>
    <script src="/b/base.js?v=${V}"></script>
    <script src="/b/painel.js?v=20261230h"></script>
    <script src="/account.js?v=20261230h"></script>
    <script src="/ascii-editor.js?v=20261201c"></script>
    <script src="/b/b-cabecalho.js?v=20261230a"></script>
    <script src="/midia.js?v=20261230h"></script>
    <script src="/etiquetas.js?v=20261230h"></script>
    <script src="/votos.js?v=20261230h"></script>
    <script src="/comments.js?v=20261230h"></script>
</body>
</html>`;
}

export async function onRequestGet(context) {
  const { env, params, request } = context;
  const community = await getCommunityDb(env.DB, params.comunidade);
  const id = params.id || "";
  if (!community || !UUID_RE.test(id)) {
    return new Response("Página não encontrada.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  if (!env.DB) {
    return new Response("Serviço de postagens indisponível.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  const row = await getVisiblePost(env.DB, id);
  if (!row || row.hidden || row.community !== community.slug) {
    return new Response("Postagem não encontrada.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  const viewer = await getSessionUser(request, env);
  const proprio = Boolean(isOwn(row, viewer) && !row.author_deleted_at);
  let podeFixar = false;
  let ctx = null;
  if (viewer) {
    ctx = await getAdminContext(request, env);
    podeFixar = !row.author_deleted_at && ctx.any && canModerate(ctx, community.slug);
  }
  let enquete = null;
  if (!row.author_deleted_at && row.poll_closes_at) {
    try { enquete = await readPoll(env.DB, row, viewer, ctx); } catch { enquete = null; }
  }
  const post = withRealAuthor(publicPost(row, { proprio, en: isIntlHost(request) }), await realAuthors(env.DB, [row], ctx, (r) => r.community));
  const one = [post];
  await attachConnections(env.DB, [row], one, ctx, (r) => r.community);
  await attachAnonAvatar(env.DB, one);
  if (!row.author_deleted_at) await attachVotes(env.DB, "post", one, viewer);
  if (!row.author_deleted_at) await attachTags(env.DB, "post", one);
  if (!row.author_deleted_at) await attachMedia(env.DB, "post", one);
  if (!row.author_deleted_at) await attachReddit(env.DB, one);
  const verVotos = Boolean(ctx && ctx.any && canModerate(ctx, community.slug));
  const html = postPageHtml({ community, post: one[0], proprio, podeFixar, enquete, verVotos, podeEtiquetar: verVotos, bAvatar: await readCommunityAvatar(env.DB, community.slug), en: isIntlHost(request), brand: brandOf(request), request });
  return new Response(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
