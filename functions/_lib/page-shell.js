import { escapeHtml } from "./shared.js";

export const V = "20261229d";

export const SIDEBAR = `<aside class="right-sidebar">
            <div class="sidebar-header">
                <h2 id="sidebar-tab-title"><a href="/" class="nav-logo">basedisso</a></h2>
                <a href="/wiki/" class="btn-add-question sidebar-btn-wiki">Wiki</a>
                <a href="/caixas" class="sidebar-icon-link sidebar-caixas-link" id="sidebar-caixas" title="Contribuir" aria-label="Contribuir"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true" focusable="false"><circle cx="11.2" cy="3.05" r="2.05" stroke="currentColor" stroke-width="1.2"/><path d="M11.2 1.85v2.4" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/><rect x="3.35" y="5.45" width="9.3" height="1.25" rx="0.5" fill="currentColor"/><path d="M2.55 7.4h10.9v5.85a1.2 1.2 0 0 1-1.2 1.2H3.75a1.2 1.2 0 0 1-1.2-1.2z" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg></a>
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
                        <p>Alguma queixa, elogio, sugestão ou oferta?<br>
                        Deixe um comentário abaixo ou me envie um e-mail: <a href="mailto:adm@basedisso.com">adm@basedisso.com</a></p>
                        <a class="btn-adm-page" href="/b/adm/">abrir página do adm</a>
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

export function headHtml(title) {
  return `<head>
    <script>try{var t=localStorage.getItem("tema");if(t==="dark"||t==="papel")document.documentElement.setAttribute("data-theme",t)}catch(e){}</script>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(title)}</title>
    <link rel="stylesheet" href="/style.css?v=20261229f">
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
  return htmlResponse(`<!DOCTYPE html><html lang="pt-BR">${headHtml("Não encontrado — basedisso")}<body><div class="site-container layout-default" id="siteContainer"><div class="left-area">${NAV}<main class="main-content adm-main"><div class="oldreddit"><div class="or-wrap"><div class="or-listing"><p>${escapeHtml(msg)}</p><p><a href="/b/">voltar ao painel de comunidades</a></p></div></div></div></main></div>${SIDEBAR}</div><script src="/script.js?v=20261229d"></script><script src="/account.js?v=20261229f"></script><script src="/midia.js?v=20261208a"></script><script src="/etiquetas.js?v=20261229b"></script>
<script src="/votos.js?v=20261201c"></script>
<script src="/comments.js?v=20261229b"></script></body></html>`, 404);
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
