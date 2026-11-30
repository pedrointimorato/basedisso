// Página /termos — Termos de Uso v2.0 (prévia; publicação em produção só após aprovação).
import { escapeHtml } from "./_lib/shared.js";
import { NAV, SIDEBAR, htmlResponse } from "./_lib/page-shell.js";
import { renderMarkdown } from "./_lib/wiki-md.js";
import { TERMOS_MD } from "./_lib/termos-fonte.js";
import { TERMOS_VERSAO } from "./_lib/termos.js";

const V = "20261229d";
const NAV_T = NAV.replace('class="nav-icon-link active"', 'class="nav-icon-link"');

export async function onRequestGet() {
  const { html, headings } = renderMarkdown(TERMOS_MD);
  let body = html.replace(
    /id="11-privacidade-e-dados-pessoais-lgpd"/,
    'id="privacidade"'
  );
  body = body.replace(
    /<h2 id="termos-de-uso-do-basedisso">([\s\S]*?)<\/h2>/,
    '<h1 id="termos-de-uso-do-basedisso">$1</h1>'
  );
  const toc = headings
    .filter((h) => h.id !== "termos-de-uso-do-basedisso")
    .filter((h) => h.level === 2)
    .map((h) => {
      const id = h.id === "11-privacidade-e-dados-pessoais-lgpd" ? "privacidade" : h.id;
      return `                                <a href="#${escapeHtml(id)}">${escapeHtml(h.text)}</a>`;
    })
    .join("\n");

  const page = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <script>try{var t=localStorage.getItem("tema");if(t==="dark"||t==="papel")document.documentElement.setAttribute("data-theme",t)}catch(e){}</script>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Termos de Uso — basedisso</title>
    <meta name="description" content="Termos de Uso e Política de Privacidade do basedisso, versão ${escapeHtml(TERMOS_VERSAO)}.">
    <link rel="stylesheet" href="/style.css?v=${V}">
    <link rel="stylesheet" href="/account.css?v=${V}">
    <link rel="stylesheet" href="/comments.css?v=20261128c">
    <link rel="stylesheet" href="/wiki/wiki.css?v=20261211a">
    <link rel="stylesheet" href="/termos/termos.css?v=${V}">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
</head>
<body>
    <div class="site-container layout-default" id="siteContainer">
        <div class="left-area">
            ${NAV_T}
            <main class="main-content wiki-page termos-page">
                <div class="wiki-layout">
                    <nav class="wiki-nav" aria-label="Índice dos termos">
                        <details open>
                            <summary>Nestes Termos</summary>
                            <div class="wiki-nav-lista">
${toc}
                            </div>
                        </details>
                    </nav>
                    <article class="wiki-doc termos-doc">
${body}
                    </article>
                </div>
            </main>
        </div>
        ${SIDEBAR}
    </div>
    <script src="/i18n-strings.js?v=20261230a"></script>
    <script src="/i18n.js?v=20261230a"></script>
    <script src="/script.js?v=${V}"></script>
    <script src="/account.js?v=${V}"></script>
    <script src="/midia.js?v=20261208a"></script>
    <script src="/etiquetas.js?v=20261229b"></script>
    <script src="/votos.js?v=20261201c"></script>
    <script src="/comments.js?v=20261230a"></script>
</body>
</html>`;
  return htmlResponse(page);
}
