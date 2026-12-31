// Página /termos — Termos de Uso v2.0.
import { escapeHtml } from "./_lib/shared.js";
import { NAV, SIDEBAR, htmlResponse } from "./_lib/page-shell.js";
import { renderMarkdown } from "./_lib/wiki-md.js";
import { TERMOS_MD } from "./_lib/termos-fonte.js";
import { TERMOS_MD_EN } from "./_lib/termos-fonte-en.js";
import { TERMOS_VERSAO } from "./_lib/termos.js";
import { brandOf, isIntlHost } from "./_lib/intl.js";

const V = "20261230r";
const NAV_T = NAV.replace('class="nav-icon-link active"', 'class="nav-icon-link"');

const LANG_BOOT = `<script>(function(){try{var t=localStorage.getItem("tema");if(t==="dark"||t==="papel")document.documentElement.setAttribute("data-theme",t)}catch(e){}try{var h=location.hostname.replace(/^www\\./,"");if(h==="basediss.com"){document.documentElement.lang="en";document.documentElement.setAttribute("data-lang","en");var apply=function(n){if(!n||n.nodeType!==1)return;if(n.getAttribute&&n.getAttribute("data-i18n-en")&&n.getAttribute("data-i18n-applied")!=="1"){var hasForm=false;try{hasForm=!!n.querySelector("input,textarea,select")}catch(e){}if(!hasForm){n.innerHTML=n.getAttribute("data-i18n-en");n.setAttribute("data-i18n-applied","1")}}var q=n.querySelectorAll?n.querySelectorAll("[data-i18n-en]"):[];for(var i=0;i<q.length;i++)apply(q[i])};if(window.MutationObserver){var busy=false,hits=[];var obs=new MutationObserver(function(ms){if(busy)return;var now=Date.now();hits=hits.filter(function(t){return now-t<1000});if(hits.length>=8){obs.disconnect();return}hits.push(now);busy=true;obs.disconnect();try{for(var i=0;i<ms.length;i++){var ns=ms[i].addedNodes;for(var j=0;j<ns.length;j++)apply(ns[j])}}finally{busy=false;obs.observe(document.documentElement,{childList:true,subtree:true})}});obs.observe(document.documentElement,{childList:true,subtree:true})}if(document.body)apply(document.body)}setTimeout(function(){document.documentElement.setAttribute("data-i18n-ready","1")},2000)}catch(e){}})();</script>`;

export async function onRequestGet(context) {
  const request = context && context.request;
  const en = isIntlHost(request);
  const brand = brandOf(request);
  const md = en ? TERMOS_MD_EN : TERMOS_MD;
  const { html, headings } = renderMarkdown(md);

  const h1Ids = ["termos-de-uso-do-basedisso", "terms-of-use-of-basediss"];
  const privacyIds = {
    "11-privacidade-e-dados-pessoais-lgpd": "privacidade",
    "11-privacy-and-personal-data-lgpd": "privacidade",
  };

  let body = html;
  for (const [from, to] of Object.entries(privacyIds)) {
    body = body.replace(new RegExp(`id="${from}"`), `id="${to}"`);
  }
  for (const id of h1Ids) {
    body = body.replace(
      new RegExp(`<h2 id="${id}">([\\s\\S]*?)<\\/h2>`),
      `<h1 id="${id}">$1</h1>`
    );
  }

  const tocTitle = en ? "In these Terms" : "Nestes Termos";
  const tocLabel = en ? "Terms index" : "Índice dos termos";
  const title = en ? `Terms of Use — ${brand}` : `Termos de Uso — ${brand}`;
  const desc = en
    ? `Terms of Use and Privacy Policy of ${brand}, version ${TERMOS_VERSAO}.`
    : `Termos de Uso e Política de Privacidade do ${brand}, versão ${TERMOS_VERSAO}.`;
  const lang = en ? "en" : "pt-BR";

  const toc = headings
    .filter((h) => !h1Ids.includes(h.id))
    .filter((h) => h.level === 2)
    .map((h) => {
      const id = privacyIds[h.id] || h.id;
      return `                                <a href="#${escapeHtml(id)}">${escapeHtml(h.text)}</a>`;
    })
    .join("\\n");

  const page = `<!DOCTYPE html>
<html lang="${lang}" translate="no">
<head>
    ${LANG_BOOT}
    <meta charset="UTF-8">
    <meta name="google" content="notranslate">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(desc)}">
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
                    <nav class="wiki-nav" aria-label="${escapeHtml(tocLabel)}">
                        <details open>
                            <summary>${escapeHtml(tocTitle)}</summary>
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
    <script src="/i18n-strings.js?v=20261230r"></script>
    <script src="/i18n.js?v=20261231a"></script>
    <script src="/script.js?v=20261230r"></script>
    <script src="/account.js?v=20261230h"></script>
    <script src="/midia.js?v=20261230h"></script>
    <script src="/etiquetas.js?v=20261230h"></script>
    <script src="/votos.js?v=20261230h"></script>
    <script src="/comments.js?v=20261230h"></script>
</body>
</html>`;
  return htmlResponse(page);
}
