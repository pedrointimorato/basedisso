// MOR-58: wiki da b/ em /b/<nome>/wiki/ e /b/<nome>/wiki/<página>/.
// Mesmas telas da wiki do site (ler, editar, histórico, nova página, mudanças recentes).
import { getCommunityDb, NEW_SLUG_RE, RESERVED_SLUGS, communityHref } from "../../../_lib/comunidades.js";
import { renderMarkdown } from "../../../_lib/wiki-md.js";
import { paginaTrancada } from "../../../_lib/wiki.js";
import {
  htmlResp, moldura, navHtml, cartoesHtml, paginaArtigo, editorArtigo, avisoArtigo, historicoArtigo,
  revisaoArtigo, recentesArtigo, agrupar, wikiScope,
} from "../../../_lib/wiki-shell.js";
import {
  bWikiContext, temWiki, listarPaginas, getPagina, getRevisao, listarRevisoes, revisaoAnterior,
  mudancasRecentes, SLUG_RE, REV_RE,
} from "../../../_lib/b-wiki.js";

function redirect(url, to) {
  return new Response(null, { status: 308, headers: { Location: new URL(to, url).toString(), "Cache-Control": "no-store" } });
}

function scopeDe(slug) {
  return wikiScope({ base: `/b/${slug}/wiki`, api: `/api/comunidades/${slug}/wiki`, comunidade: slug });
}

function pagina(sc, w, paginas, atual, titulo, artigo, status = 200, extra = {}) {
  return htmlResp(
    moldura({
      titulo: `${titulo} — ${sc.rotulo} — basedisso`,
      descricao: extra.descricao || "",
      nav: navHtml(paginas || [], atual, w, sc),
      artigo,
      editor: Boolean(extra.editor),
      scope: sc,
    }),
    status
  );
}

export async function onRequest(context) {
  const { request, env, params } = context;
  const url = new URL(request.url);
  const raw = String(params.comunidade || "");
  const slug = raw.toLowerCase();
  const partes = Array.isArray(params.path) ? params.path.filter(Boolean) : params.path ? [String(params.path)] : [];

  if (partes.some((p) => String(p).includes("."))) return context.next();
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Método não permitido", { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  if (!env.DB) return context.next();
  // Pastas estáticas que não são comunidades (membros, todas). adm e atoa têm pasta estática só na página inicial.
  if (slug === "membros" || slug === "todas") return context.next();
  if (raw.includes(".") || !NEW_SLUG_RE.test(slug) || RESERVED_SLUGS.has(slug)) return context.next();

  const community = await getCommunityDb(env.DB, slug);
  if (!community) return htmlResp("<!DOCTYPE html><meta charset=utf-8><title>Não encontrada</title><p>Comunidade não encontrada.</p><p><a href=\"/b/\">comunidades</a></p>", 404);

  if (partes.length && !url.pathname.endsWith("/")) return redirect(request.url, url.pathname + "/" + url.search);
  if (!partes.length && !url.pathname.endsWith("/")) return redirect(request.url, url.pathname + "/" + url.search);

  const sc = scopeDe(slug);
  const w = await bWikiContext(request, env, slug);
  const existe = await temWiki(env.DB, slug);

  if (!existe) {
    const href = communityHref(slug);
    if (w.editor) {
      const extra = `<p><button type="button" class="wiki-btn primario" id="b-wiki-criar" data-b="${slug}">Criar wiki</button></p>
<p class="wiki-status" id="wiki-status" role="status"></p>
<script>
(function(){
  var b=document.getElementById("b-wiki-criar"); if(!b) return;
  b.addEventListener("click", function(){
    b.disabled=true;
    var st=document.getElementById("wiki-status");
    if(st) st.textContent="Criando…";
    fetch("/api/comunidades/"+encodeURIComponent(b.getAttribute("data-b"))+"/wiki", {
      method:"POST", credentials:"same-origin", headers:{"Content-Type":"application/json"}, body:"{}"
    }).then(function(r){ return r.json().then(function(d){ return {r:r,d:d}; }); })
      .then(function(o){
        if(o.r.ok && o.d.url){ location.href=o.d.url; return; }
        b.disabled=false; if(st) st.textContent=(o.d && o.d.erro) || "Não foi possível criar a wiki.";
      }).catch(function(){ b.disabled=false; if(st) st.textContent="Falha de rede."; });
  });
})();
</script>`;
      return pagina(sc, w, [], "", "Criar wiki", avisoArtigo("Esta b/ ainda não tem wiki", "Como ADM ou moderador de b/" + slug + ", você pode criar a wiki desta comunidade. Qualquer pessoa poderá ler; só os ADMs desta b/ e os ADMs do site poderão editar.", extra, sc), 200);
    }
    return pagina(sc, w, [], "", "Wiki ainda não existe", avisoArtigo("Esta b/ ainda não tem wiki", "A comunidade b/" + slug + " ainda não criou uma wiki.", `<p><a class="wiki-btn" href="${href}">voltar a b/${slug}</a></p>`, sc), 404);
  }

  let paginas;
  try {
    paginas = await listarPaginas(env.DB, slug, { ocultas: w.editor });
  } catch {
    return htmlResp("<!DOCTYPE html><meta charset=utf-8><title>Wiki</title><p>A wiki está indisponível no momento.</p>", 503);
  }

  const [a, b, c] = partes;

  if (a === "recentes" && partes.length === 1) {
    const muds = await mudancasRecentes(env.DB, slug, w.editor);
    return pagina(sc, w, paginas, ":recentes", "Mudanças recentes", recentesArtigo(muds, sc), 200, { descricao: "Últimas edições da wiki de b/" + slug + "." });
  }
  if (a === "nova" && partes.length === 1) {
    if (!w.editor) {
      const neg = { status: w.loggedIn ? 403 : 401, erro: w.loggedIn ? "Apenas ADMs ou moderadores desta b/ podem criar páginas." : "Entre na sua conta para editar a wiki desta b/." };
      return pagina(sc, w, paginas, "", neg.status === 401 ? "Entre para editar" : "Sem permissão", avisoArtigo(neg.status === 401 ? "Entre na sua conta" : "Sem permissão", neg.erro, `<p><a class="wiki-btn" href="${sc.base}/">Voltar à wiki</a></p>`, sc), neg.status);
    }
    const grupos = agrupar(paginas).map((g) => g.nome);
    return pagina(sc, w, paginas, ":nova", "Nova página", editorArtigo({ modo: "nova", grupos, w, scope: sc }), 200, { editor: true });
  }

  const page = a ? a : "index";
  if (a === "index" && partes.length === 1) return redirect(request.url, sc.base + "/");
  if (partes.length > 3 || (a && !SLUG_RE.test(a))) {
    return pagina(sc, w, paginas, "", "Página não encontrada", avisoArtigo("Página não encontrada", "Não existe uma página desta wiki com esse endereço.", `<p><a class="wiki-btn" href="${sc.base}/">Voltar ao início da wiki</a></p>`, sc), 404);
  }
  const p = await getPagina(env.DB, slug, page);
  if (!p || (p.oculta && !w.editor)) {
    return pagina(sc, w, paginas, "", "Página não encontrada", avisoArtigo("Página não encontrada", "Não existe uma página desta wiki com esse endereço.", `<p><a class="wiki-btn" href="${sc.base}/">Voltar ao início da wiki</a></p>`, sc), 404);
  }

  if (partes.length <= 1) {
    const { html, headings } = renderMarkdown(p.corpo, { cartoes: page === "index" ? cartoesHtml(paginas) : "" });
    return pagina(sc, w, paginas, page, page === "index" ? sc.rotulo : p.titulo, paginaArtigo(p, paginas, w, html, headings, sc), 200, { descricao: p.resumo, editor: w.editor });
  }

  if (b === "editar" && partes.length === 2) {
    if (!w.editor) {
      const neg = { status: w.loggedIn ? 403 : 401, erro: w.loggedIn ? "Apenas ADMs ou moderadores desta b/ podem editar." : "Entre na sua conta para editar a wiki desta b/." };
      return pagina(sc, w, paginas, page, neg.status === 401 ? "Entre para editar" : "Sem permissão", avisoArtigo(neg.status === 401 ? "Entre na sua conta" : "Sem permissão", neg.erro, `<p><a class="wiki-btn" href="${sc.base}/">Voltar à wiki</a></p>`, sc), neg.status);
    }
    const grupos = agrupar(paginas).map((g) => g.nome);
    return pagina(sc, w, paginas, page, `Editando ${p.titulo}`, editorArtigo({ modo: "editar", p, grupos, w, base: p.rev_id, scope: sc }), 200, { editor: true });
  }

  if (b === "historico") {
    const revs = await listarRevisoes(env.DB, slug, page);
    if (partes.length === 2) {
      return pagina(sc, w, paginas, page, `Histórico de ${p.titulo}`, historicoArtigo(p, revs, w, sc), 200, { editor: w.editor });
    }
    if (!REV_RE.test(c)) {
      return pagina(sc, w, paginas, "", "Página não encontrada", avisoArtigo("Página não encontrada", "Não existe uma versão com esse endereço.", `<p><a class="wiki-btn" href="${sc.base}/">Voltar ao início da wiki</a></p>`, sc), 404);
    }
    const rev = await getRevisao(env.DB, slug, page, c);
    if (!rev) {
      return pagina(sc, w, paginas, "", "Página não encontrada", avisoArtigo("Página não encontrada", "Não existe uma versão com esse endereço.", `<p><a class="wiki-btn" href="${sc.base}/">Voltar ao início da wiki</a></p>`, sc), 404);
    }
    const ant = await revisaoAnterior(env.DB, slug, page, rev);
    return pagina(sc, w, paginas, page, `Versão de ${p.titulo}`, revisaoArtigo(p, rev, ant, w, paginas, sc), 200, { editor: w.editor });
  }

  return pagina(sc, w, paginas, "", "Página não encontrada", avisoArtigo("Página não encontrada", "Não existe uma página desta wiki com esse endereço.", `<p><a class="wiki-btn" href="${sc.base}/">Voltar ao início da wiki</a></p>`, sc), 404);
}
