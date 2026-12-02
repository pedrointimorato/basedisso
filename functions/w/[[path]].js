// /w/: índice de todas as wikis; /w/<slug>/ é uma wiki avulsa (criada por ADMs)
// ou, se não existir, um atalho para a wiki da b/ correspondente.
import { getCommunityDb } from "../_lib/comunidades.js";
import { brandOf, isIntlHost, intlAllowsSlug, intlUnavailableHtml, ptUnavailableHtml } from "../_lib/intl.js";
import { rewriteIntlHtml } from "../_lib/social.js";
import { renderMarkdown } from "../_lib/wiki-md.js";
import {
  htmlResp, moldura, navHtml, cartoesHtml, paginaArtigo, editorArtigo, avisoArtigo, historicoArtigo,
  revisaoArtigo, recentesArtigo, agrupar, wikiScope,
} from "../_lib/wiki-shell.js";
import {
  wWikiContext, temWWiki, getWWiki, listarPaginas, getPagina, getRevisao, listarRevisoes, revisaoAnterior,
  mudancasRecentes, SLUG_RE, REV_RE,
} from "../_lib/w-wiki.js";
import { siteWikiResumo, listarWikisAvulsas, listarWikisComunidade, indiceArtigo, indiceNavHtml } from "../_lib/wikis-index.js";

function redirect(url, to, status = 301) {
  return new Response(null, { status, headers: { Location: new URL(to, url).toString(), "Cache-Control": "no-store" } });
}

function scopeDe(slug, title) {
  return wikiScope({
    base: `/w/${slug}`,
    api: `/api/w/${slug}`,
    rotulo: title || "Wiki /w/" + slug,
    wwiki: slug,
  });
}

function pagina(sc, w, paginas, atual, titulo, artigo, status = 200, extra = {}) {
  const brand = brandOf(extra.request);
  const docTitle = titulo === sc.rotulo ? `${titulo} — ${brand}` : `${titulo} — ${sc.rotulo} — ${brand}`;
  return htmlResp(
    moldura({
      titulo: docTitle,
      descricao: extra.descricao || "",
      nav: navHtml(paginas || [], atual, w, sc),
      artigo,
      editor: Boolean(extra.editor),
      scope: sc,
    }),
    status
  );
}

function hidden404(request, slug) {
  const intl = isIntlHost(request);
  const body = intl ? rewriteIntlHtml(intlUnavailableHtml(slug), request) : ptUnavailableHtml(slug);
  const lang = intl ? "en" : "pt-BR";
  return new Response(body, { status: 404, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Content-Language": lang } });
}

function canonicalPath(partes) {
  if (!partes.length) return "/w/";
  return "/w/" + partes.map((p) => String(p).toLowerCase()).join("/") + "/";
}

export async function onRequest(context) {
  const { request, env, params } = context;
  const url = new URL(request.url);
  const partes = Array.isArray(params.path) ? params.path.filter(Boolean) : params.path ? [String(params.path)] : [];

  if (partes.some((p) => String(p).includes("."))) return context.next();
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Método não permitido", { status: 405, headers: { Allow: "GET, HEAD" } });
  }

  const want = canonicalPath(partes);
  if (url.pathname !== want) return redirect(request.url, want + url.search, 301);

  if (!env.DB) return htmlResp("<!DOCTYPE html><meta charset=utf-8><title>Wikis</title><p>A lista de wikis está indisponível no momento.</p>", 503);

  const wctx = await wWikiContext(request, env);

  // ---- índice /w/ ----
  if (!partes.length) {
    const site = await siteWikiResumo(env.DB);
    const avulsas = await listarWikisAvulsas(env.DB);
    const comunidades = await listarWikisComunidade(env.DB, request);
    const artigo = indiceArtigo({ site, avulsas, comunidades, podeCriar: Boolean(wctx.adm) });
    const sc = wikiScope({ base: "/w", api: "/api/w", rotulo: "Wikis", colecao: true });
    return htmlResp(
      moldura({
        titulo: `Wikis — ${brandOf(request)}`,
        descricao: isIntlHost(request)
          ? "The site wiki, standalone wikis, and the wiki of each community."
          : "A wiki do site, as wikis avulsas e as wikis de cada comunidade.",
        nav: indiceNavHtml(avulsas, comunidades, ":colecao"),
        artigo,
        scope: sc,
      }),
      200
    );
  }

  const raw = String(partes[0] || "");
  const slug = raw.toLowerCase();

  // ---- wiki avulsa ----
  if (await temWWiki(env.DB, slug)) {
    const meta = await getWWiki(env.DB, slug);
    const sc = scopeDe(slug, meta && meta.title);
    const w = wctx;
    let paginas;
    try {
      paginas = await listarPaginas(env.DB, slug, { ocultas: w.editor });
    } catch {
      return htmlResp("<!DOCTYPE html><meta charset=utf-8><title>Wiki</title><p>A wiki está indisponível no momento.</p>", 503);
    }

    const rest = partes.slice(1);
    const [a, b, c] = rest;

    if (a === "recentes" && rest.length === 1) {
      const muds = await mudancasRecentes(env.DB, slug, w.editor);
      return pagina(sc, w, paginas, ":recentes", "Mudanças recentes", recentesArtigo(muds, sc), 200, { request, descricao: "Últimas edições desta wiki." });
    }
    if (a === "nova" && rest.length === 1) {
      if (!w.editor) {
        const neg = { status: w.loggedIn ? 403 : 401, erro: w.loggedIn ? "Por enquanto, apenas ADMs do site podem criar páginas nesta wiki." : "Entre na sua conta para editar esta wiki." };
        return pagina(sc, w, paginas, "", neg.status === 401 ? "Entre para editar" : "Sem permissão", avisoArtigo(neg.status === 401 ? "Entre na sua conta" : "Sem permissão", neg.erro, `<p><a class="wiki-btn" href="${sc.base}/">Voltar à wiki</a></p>`, sc), neg.status, { request });
      }
      const grupos = agrupar(paginas).map((g) => g.nome);
      return pagina(sc, w, paginas, ":nova", "Nova página", editorArtigo({ modo: "nova", grupos, w, scope: sc }), 200, { request, editor: true });
    }

    const page = a ? a : "index";
    if (a === "index" && rest.length === 1) return redirect(request.url, sc.base + "/");
    if (rest.length > 3 || (a && !SLUG_RE.test(a))) {
      return pagina(sc, w, paginas, "", "Página não encontrada", avisoArtigo("Página não encontrada", "Não existe uma página desta wiki com esse endereço.", `<p><a class="wiki-btn" href="${sc.base}/">Voltar ao início da wiki</a></p>`, sc), 404, { request });
    }
    const p = a ? await getPagina(env.DB, slug, page) : await getPagina(env.DB, slug, "index");
    if (!p || (p.oculta && !w.editor)) {
      return pagina(sc, w, paginas, "", "Página não encontrada", avisoArtigo("Página não encontrada", "Não existe uma página desta wiki com esse endereço.", `<p><a class="wiki-btn" href="${sc.base}/">Voltar ao início da wiki</a></p>`, sc), 404, { request });
    }

    if (rest.length <= 1) {
      const { html, headings } = renderMarkdown(p.corpo, { cartoes: page === "index" ? cartoesHtml(paginas, sc) : "" });
      return pagina(sc, w, paginas, page, page === "index" ? sc.rotulo : p.titulo, paginaArtigo(p, paginas, w, html, headings, sc), 200, { request, descricao: p.resumo, editor: w.editor });
    }

    if (b === "editar" && rest.length === 2) {
      if (!w.editor) {
        const neg = { status: w.loggedIn ? 403 : 401, erro: w.loggedIn ? "Por enquanto, apenas ADMs do site podem editar esta wiki." : "Entre na sua conta para editar esta wiki." };
        return pagina(sc, w, paginas, page, neg.status === 401 ? "Entre para editar" : "Sem permissão", avisoArtigo(neg.status === 401 ? "Entre na sua conta" : "Sem permissão", neg.erro, `<p><a class="wiki-btn" href="${sc.base}/">Voltar à wiki</a></p>`, sc), neg.status, { request });
      }
      const grupos = agrupar(paginas).map((g) => g.nome);
      return pagina(sc, w, paginas, page, `Editando ${p.titulo}`, editorArtigo({ modo: "editar", p, grupos, w, base: p.rev_id, scope: sc }), 200, { request, editor: true });
    }

    if (b === "historico") {
      const revs = await listarRevisoes(env.DB, slug, page);
      if (rest.length === 2) {
        return pagina(sc, w, paginas, page, `Histórico de ${p.titulo}`, historicoArtigo(p, revs, w, sc), 200, { request, editor: w.editor });
      }
      if (!REV_RE.test(c)) {
        return pagina(sc, w, paginas, "", "Página não encontrada", avisoArtigo("Página não encontrada", "Não existe uma versão com esse endereço.", `<p><a class="wiki-btn" href="${sc.base}/">Voltar ao início da wiki</a></p>`, sc), 404, { request });
      }
      const rev = await getRevisao(env.DB, slug, page, c);
      if (!rev) {
        return pagina(sc, w, paginas, "", "Página não encontrada", avisoArtigo("Página não encontrada", "Não existe uma versão com esse endereço.", `<p><a class="wiki-btn" href="${sc.base}/">Voltar ao início da wiki</a></p>`, sc), 404, { request });
      }
      const ant = await revisaoAnterior(env.DB, slug, page, rev);
      return pagina(sc, w, paginas, page, `Versão de ${p.titulo}`, revisaoArtigo(p, rev, ant, w, paginas, sc), 200, { request, editor: w.editor });
    }

    return pagina(sc, w, paginas, "", "Página não encontrada", avisoArtigo("Página não encontrada", "Não existe uma página desta wiki com esse endereço.", `<p><a class="wiki-btn" href="${sc.base}/">Voltar ao início da wiki</a></p>`, sc), 404, { request });
  }

  // ---- atalho para a wiki de uma b/ ----
  const community = await getCommunityDb(env.DB, slug);
  if (community) {
    if (!intlAllowsSlug(request, slug)) return hidden404(request, slug);
    const rest = partes.slice(1).join("/");
    const dest = `/b/${community.slug}/wiki/` + (rest ? rest + "/" : "");
    return redirect(request.url, dest, 301);
  }

  // 404 no estilo da wiki (não é uma página 404 genérica do site)
  const sc = wikiScope({ base: "/w", api: "/api/w", rotulo: "Wikis", colecao: true });
  const avulsas = await listarWikisAvulsas(env.DB);
  const comunidades = await listarWikisComunidade(env.DB, request);
  return htmlResp(
    moldura({
      titulo: `Página não encontrada — Wikis — ${brandOf(request)}`,
      descricao: "",
      nav: indiceNavHtml(avulsas, comunidades, ""),
      artigo: avisoArtigo(
        "Página não encontrada",
        "Não existe uma wiki com esse endereço.",
        `<p><a class="wiki-btn" href="/w/" data-i18n-en="Back to all wikis">Voltar a todas as wikis</a></p>`,
        sc
      ),
      scope: sc,
    }),
    404
  );
}
