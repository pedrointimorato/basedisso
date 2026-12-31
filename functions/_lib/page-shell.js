import { escapeHtml } from "./shared.js";
import { isIntlHost } from "./intl.js";
import { socialMetaHtml } from "./social.js";

export const V = "20261208r";

export const SIDEBAR = `<aside class="right-sidebar">
            <div class="sidebar-header">
                <h2 id="sidebar-tab-title"><a href="/" class="nav-logo">basedisso</a></h2>
                <a href="/wiki/" class="btn-add-question sidebar-btn-wiki">Wiki</a>
                <a href="/caixas" class="sidebar-icon-link sidebar-caixas-link" id="sidebar-caixas" title="Contribuir" aria-label="Contribuir"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="18" height="18" fill="none" aria-hidden="true" focusable="false"><circle cx="8" cy="3.15" r="2.25" stroke="currentColor" stroke-width="1.25"/><path d="M8 1.7v2.9" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"/><rect x="2.6" y="6.35" width="10.8" height="8.1" rx="1.15" stroke="currentColor" stroke-width="1.25"/><rect x="5.1" y="7.85" width="5.8" height="1.25" rx="0.45" fill="currentColor"/></svg></a>
                <button class="btn-close-sidebar" onclick="toggleSidebarMobile()">&times;</button>
                <button type="button" class="sidebar-icon-link sidebar-help-link" id="sidebar-ajuda" title="Ajuda desta página" aria-label="Ajuda desta página" aria-haspopup="dialog" aria-expanded="false"><h1><i class="fa-regular fa-circle-question"></i></h1></button>
            </div>
            <div class="sidebar-body">
                <div class="sidebar-tab-content active" id="tab-meu">
                    <div class="sidebar-block sidebar-account-block">
                        <div class="sidebar-account" data-sidebar-account></div>
                    </div>
                </div>
                <div class="sidebar-tab-content" id="tab-configuracoes">
                    <div class="sidebar-block tema-block">
                        <h3>Tema</h3>
                        <div class="tema-options" role="group" aria-label="Tema">
                            <label class="tema-item"><span>Escuro</span><input type="checkbox" role="switch" data-tema="dark"><span class="tema-pill" aria-hidden="true"></span></label>
                            <label class="tema-item"><span>Papel</span><input type="checkbox" role="switch" data-tema="papel"><span class="tema-pill" aria-hidden="true"></span></label>
                        </div>
                    </div>
                    <div class="sidebar-block">
                        <h3>Preferências do Sistema</h3>
                        <div class="config-options">
                            <label class="config-item">
                                <span>Notificações por Email</span>
                                <input type="checkbox" checked>
                            </label>
                            <label class="config-item">
                                <span>Navegação Compacta</span>
                                <input type="checkbox" role="switch" data-pref="compacta">
                            </label>
                        </div>
                    </div>
                </div>
                <div class="sidebar-tab-content" id="tab-ofertas">
                    <div class="sidebar-block adm-box">
                        <h3>ADM</h3>
                        <p data-i18n-en="Any complaint, compliment, suggestion or offer?<br>Leave a comment below or email me: <a href=&quot;mailto:adm@basediss.com&quot;>adm@basediss.com</a>">Alguma queixa, elogio, sugestão ou oferta?<br>
                        Deixe um comentário abaixo ou me envie um e-mail: <a href="mailto:adm@basedisso.com">adm@basedisso.com</a></p>
                        <a class="btn-adm-page" href="/b/adm/" data-i18n-en="open the adm page">abrir página do adm</a>
                        <p class="adm-wiki-link"><a class="sidebar-link-sutil" href="/wiki/">regras e ajuda (wiki)</a></p>
                        <div class="bd-comments bd-comments-sidebar" data-page="/b/adm" data-form-only="true"></div>
                    </div>
                </div>
            </div>
            <footer class="sidebar-footer">
                <button class="footer-tab-btn active" onclick="mudarAbaSidebar('meu', 'Meu', event)">
                    <i class="fa-solid fa-user"></i>
                    <span>Meu</span>
                </button>
                <button class="footer-tab-btn" onclick="mudarAbaSidebar('configuracoes', 'Configurações', event)">
                    <i class="fa-solid fa-sliders"></i>
                    <span>Ajustes</span>
                </button>
                <button class="footer-tab-btn" onclick="mudarAbaSidebar('ofertas', 'ADM', event)">
                    <i class="fa-regular fa-envelope"></i>
                    <span>ADM</span>
                </button>
            </footer>
        </aside>`;

export const NAV = `<nav class="navbar">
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
            </nav>`;

export function headHtml(title, request, opts = {}) {
  const social = request && isIntlHost(request)
    ? "\n" + socialMetaHtml(request, { title, description: opts.description, type: opts.type })
    : "";
  return `<head>
    <script>(function(){try{var t=localStorage.getItem("tema");if(t==="dark"||t==="papel")document.documentElement.setAttribute("data-theme",t)}catch(e){}try{var h=location.hostname.replace(/^www\./,"");if(h==="basediss.com"){document.documentElement.lang="en";document.documentElement.setAttribute("data-lang","en");var apply=function(n){if(!n||n.nodeType!==1)return;if(n.getAttribute&&n.getAttribute("data-i18n-en")&&n.getAttribute("data-i18n-applied")!=="1"){var hasForm=false;try{hasForm=!!n.querySelector("input,textarea,select")}catch(e){}if(!hasForm){n.innerHTML=n.getAttribute("data-i18n-en");n.setAttribute("data-i18n-applied","1")}}var q=n.querySelectorAll?n.querySelectorAll("[data-i18n-en]"):[];for(var i=0;i<q.length;i++)apply(q[i])};if(window.MutationObserver){var busy=false,hits=[];var obs=new MutationObserver(function(ms){if(busy)return;var now=Date.now();hits=hits.filter(function(t){return now-t<1000});if(hits.length>=8){obs.disconnect();return}hits.push(now);busy=true;obs.disconnect();try{for(var i=0;i<ms.length;i++){var ns=ms[i].addedNodes;for(var j=0;j<ns.length;j++)apply(ns[j])}}finally{busy=false;obs.observe(document.documentElement,{childList:true,subtree:true})}});obs.observe(document.documentElement,{childList:true,subtree:true})}if(document.body)apply(document.body)}setTimeout(function(){document.documentElement.setAttribute("data-i18n-ready","1")},2000)}catch(e){}})();</script>
    <meta charset="UTF-8">
    <meta name="google" content="notranslate">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(title)}</title>${social}
    <link rel="stylesheet" href="/style.css?v=20261230r">
    <script src="/i18n-strings.js?v=20261230r"></script>
    <script src="/i18n.js?v=20261231a"></script>
    <link rel="stylesheet" href="/account.css?v=20261229b">
    <link rel="stylesheet" href="/b/comunidades.css?v=${V}">
    <link rel="stylesheet" href="/comments.css?v=20261128c">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
</head>`;
}

export function htmlResponse(html, status = 200) {
  return new Response(html, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export function notFoundHtml(msg = "Página não encontrada.") {
  return htmlResponse(`<!DOCTYPE html><html lang="pt-BR" translate="no">${headHtml("Não encontrado — basedisso")}<body><div class="site-container layout-default" id="siteContainer"><div class="left-area">${NAV}<main class="main-content adm-main"><div class="oldreddit"><div class="or-wrap"><div class="or-listing"><p>${escapeHtml(msg)}</p><p><a href="/b/">voltar ao painel de comunidades</a></p></div></div></div></main></div>${SIDEBAR}</div><script src="/i18n-strings.js?v=20261230r"></script>
    <script src="/i18n.js?v=20261231a"></script>
<script src="/script.js?v=20261230r"></script><script src="/account.js?v=20261230h"></script><script src="/midia.js?v=20261230h"></script><script src="/etiquetas.js?v=20261230h"></script>
<script src="/votos.js?v=20261230h"></script>
<script src="/comments.js?v=20261230h"></script></body></html>`, 404);
}

// Texto de cartão: parágrafos separados por linha em branco, quebras simples como <br>.
export function cardBodyHtml(text) {
  const parts = String(text || "").split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  return parts.map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`).join("\n");
}

export function communityCardHtml(card, linksHtml) {
  const slug = escapeHtml(card.slug);
  return `<div class="or-titlebox" data-card="community" data-card-slug="${slug}">
                                <div class="or-card-head"><h2 class="or-side-name" data-card-title>${escapeHtml(card.title)}</h2><button type="button" class="or-card-edit" data-card-edit hidden>editar</button></div>
                                <p class="or-side-meta" data-card-subtitle>${escapeHtml(card.subtitle || "")}</p>
                                <div class="or-md">
                                    <div class="or-card-body" data-card-body>${cardBodyHtml(card.body)}</div>
                                    <p class="or-card-links">${linksHtml}</p>
                                </div>
                            </div>`;
}
