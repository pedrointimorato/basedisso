// Wiki dinâmica (MOR-46): /wiki/, /wiki/<pagina>/, /wiki/<pagina>/editar/, /wiki/<pagina>/historico/[<versao>/],
// /wiki/nova/, /wiki/recentes/, /wiki/editores/. Arquivos estáticos (wiki.css, wiki.js, wiki-editor.js) passam direto.
import {
  wikiContext, negar, negarSeTrancada, listarPaginas, getPagina, getRevisao, listarRevisoes, revisaoAnterior,
  mudancasRecentes, listarEditores, REV_RE, SLUG_RE,
} from "../_lib/wiki.js";
import { brandOf, isIntlHost } from "../_lib/intl.js";
import { getRevisaoEn, listarRevisoesEn, mudancasRecentesEn, overlayLista, overlayPagina, revisaoAnteriorEn } from "../_lib/wiki-i18n.js";
import { renderMarkdown } from "../_lib/wiki-md.js";
import {
  htmlResp, moldura, navHtml, cartoesHtml, paginaArtigo, editorArtigo, avisoArtigo, historicoArtigo,
  revisaoArtigo, recentesArtigo, editoresArtigo, agrupar,
} from "../_lib/wiki-shell.js";

const TITULO = (t, request) => `${t} — Wiki — ${brandOf(request)}`;
let currentRequest = null;
function langOf(request) { return isIntlHost(request || currentRequest) ? "en" : "pt"; }


function redirect(url, to) {
  return new Response(null, { status: 308, headers: { Location: new URL(to, url).toString(), "Cache-Control": "no-store" } });
}

async function carregar(env, w, request) {
  try {
    const list = await listarPaginas(env.DB, { ocultas: w.editor });
    return langOf(request) === "en" ? overlayLista(env.DB, list, "en") : list;
  } catch {
    return null;
  }
}

function pagina(w, paginas, atual, titulo, artigo, status = 200, extra = {}) {
  return htmlResp(
    moldura({ titulo: TITULO(titulo, extra.request || currentRequest), descricao: extra.descricao || "", nav: navHtml(paginas, atual, w, null, langOf(extra.request)), artigo, editor: Boolean(extra.editor), lang: langOf(extra.request), brand: brandOf(extra.request) }),
    status
  );
}

function naoEncontrada(w, paginas) {
  return pagina(w, paginas, "", "Página não encontrada", avisoArtigo("Página não encontrada", "Não existe uma página da wiki com esse endereço.", `<p><a class="wiki-btn" href="/wiki/">Voltar ao início da wiki</a></p>`), 404);
}

function semPermissao(w, paginas, neg) {
  return pagina(w, paginas, "", neg.status === 401 ? "Entre para editar" : "Sem permissão", avisoArtigo(neg.status === 401 ? "Entre na sua conta" : "Sem permissão", neg.erro, `<p><a class="wiki-btn" href="/wiki/">Voltar à wiki</a></p>`), neg.status);
}

export async function onRequest(context) {
  const { request, env, params } = context;
  const url = new URL(request.url);
  const partes = Array.isArray(params.path) ? params.path.filter(Boolean) : params.path ? [String(params.path)] : [];

  // arquivos estáticos da pasta /wiki (wiki.css, wiki.js...): têm ponto no nome
  if (partes.some((p) => p.includes("."))) return context.next();
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Método não permitido", { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  if (!env.DB) return context.next();

  // URLs sempre com barra no final
  if (partes.length && !url.pathname.endsWith("/")) return redirect(request.url, url.pathname + "/" + url.search);

  currentRequest = request;
  const w = await wikiContext(request, env);
  const paginas = await carregar(env, w, request);
  if (!paginas) return htmlResp("<!DOCTYPE html><meta charset=utf-8><title>Wiki</title><p>A wiki está indisponível no momento.</p>", 503);

  const [a, b, c] = partes;
  const xreq = (o = {}) => Object.assign({ request }, o);

  // ---- páginas fixas ----
  if (a === "recentes" && partes.length === 1) {
    const muds = langOf(request) === "en" ? await mudancasRecentesEn(env.DB, w.editor, 60, paginas) : await mudancasRecentes(env.DB, w.editor);
    return pagina(w, paginas, ":recentes", "Mudanças recentes", recentesArtigo(muds), 200, xreq({ descricao: "Últimas edições da wiki." }));
  }
  if (a === "nova" && partes.length === 1) {
    const neg = negar(w, "adm");
    if (neg) return semPermissao(w, paginas, neg);
    const grupos = agrupar(paginas).map((g) => g.nome);
    return pagina(w, paginas, ":nova", "Nova página", editorArtigo({ modo: "nova", grupos, w }), 200, xreq({ editor: true }));
  }
  if (a === "editores" && partes.length === 1) {
    const neg = negar(w, "adm");
    if (neg) return semPermissao(w, paginas, neg);
    return pagina(w, paginas, ":editores", "Quem pode editar", editoresArtigo(await listarEditores(env.DB)), 200, xreq({ editor: true }));
  }

  // ---- página da wiki ----
  const slug = a ? a : "index";
  if (a === "index" && partes.length === 1) return redirect(request.url, "/wiki/");
  if (partes.length > 3 || (a && !SLUG_RE.test(a))) return naoEncontrada(w, paginas);
  let p = await getPagina(env.DB, slug);
  if (!p || (p.oculta && !w.editor)) return naoEncontrada(w, paginas);
  if (langOf(request) === "en") p = await overlayPagina(env.DB, p, "en");

  if (partes.length <= 1) {
    const { html, headings } = renderMarkdown(p.corpo, { cartoes: slug === "index" ? cartoesHtml(paginas) : "" });
    return pagina(w, paginas, slug, slug === "index" ? "Wiki" : p.titulo, paginaArtigo(p, paginas, w, html, headings), 200, xreq({ descricao: p.resumo, editor: w.editor }));
  }

  if (b === "editar" && partes.length === 2) {
    const neg = negar(w, "editor") || negarSeTrancada(w, p);
    if (neg) return semPermissao(w, paginas, neg);
    const grupos = agrupar(paginas).map((g) => g.nome);
    return pagina(w, paginas, slug, `Editando ${p.titulo}`, editorArtigo({ modo: "editar", p, grupos, w, base: p.rev_id }), 200, xreq({ editor: true }));
  }

  if (b === "historico") {
    const revs = langOf(request) === "en" ? await listarRevisoesEn(env.DB, slug) : await listarRevisoes(env.DB, slug);
    if (partes.length === 2) {
      return pagina(w, paginas, slug, `Histórico de ${p.titulo}`, historicoArtigo(p, revs, w), 200, xreq({ editor: w.adm }));
    }
    if (!REV_RE.test(c)) return naoEncontrada(w, paginas);
    const rev = langOf(request) === "en" ? await getRevisaoEn(env.DB, slug, c) : await getRevisao(env.DB, slug, c);
    if (!rev) return naoEncontrada(w, paginas);
    const ant = langOf(request) === "en" ? await revisaoAnteriorEn(env.DB, slug, rev) : await revisaoAnterior(env.DB, slug, rev);
    return pagina(w, paginas, slug, `Versão de ${p.titulo}`, revisaoArtigo(p, rev, ant, w, paginas), 200, xreq({ editor: w.adm }));
  }

  return naoEncontrada(w, paginas);
}
