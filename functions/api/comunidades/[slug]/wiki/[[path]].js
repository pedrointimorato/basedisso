// MOR-58: API da wiki de uma b/.
// GET    /api/comunidades/:slug/wiki              → { existe, url, pode_editar, pode_criar }
// POST   /api/comunidades/:slug/wiki              → cria a wiki (só ADMs/mods da b/ e ADMs do site)
// POST   /api/comunidades/:slug/wiki/preview
// POST   /api/comunidades/:slug/wiki/paginas      → nova página
// PUT    /api/comunidades/:slug/wiki/paginas/:p
// DELETE /api/comunidades/:slug/wiki/paginas/:p
// POST   /api/comunidades/:slug/wiki/paginas/:p/ocultar|reverter|trancar
import { errorJson, json } from "../../../../_lib/shared.js";
import { recordAccess } from "../../../../_lib/access-log.js";
import { getCommunityDb } from "../../../../_lib/comunidades.js";
import { paginaTrancada } from "../../../../_lib/wiki.js";
import { renderMarkdown } from "../../../../_lib/wiki-md.js";
import { deleteWikiMediaByScope, vincularMidiaWiki } from "../../../../_lib/midia.js";
import {
  bWikiContext, guarda, lerJson, limitar, temWiki, criarWiki, listarPaginas, getPagina, gravarRevisao,
  validarConteudo, validarGrupo, validarResumoEdicao, validarSlug, limpaCorpo, novoId, wikiUrl,
  LIMITES, SLUG_RE, REV_RE,
} from "../../../../_lib/b-wiki.js";

function partesDe(params) {
  const p = params.path;
  return Array.isArray(p) ? p.filter(Boolean) : p ? [String(p)] : [];
}

async function comunidadeOu404(env, params) {
  if (!env.DB) return { res: errorJson("Serviço indisponível.", 503) };
  const community = await getCommunityDb(env.DB, String(params.slug || ""));
  if (!community) return { res: errorJson("Comunidade não encontrada.", 404) };
  return { community };
}

export async function onRequest(context) {
  const { request, env, params } = context;
  const g0 = await comunidadeOu404(env, params);
  if (g0.res) return g0.res;
  const slug = g0.community.slug;
  const partes = partesDe(params);
  const method = request.method;

  if (method !== "GET" && method !== "HEAD" && method !== "POST" && method !== "PUT" && method !== "DELETE") {
    return new Response("Método não permitido", { status: 405, headers: { Allow: "GET, HEAD, POST, PUT, DELETE" } });
  }

  // ---- raiz: estado / criar ----
  if (partes.length === 0) {
    if (method === "GET" || method === "HEAD") {
      const w = await bWikiContext(request, env, slug);
      const existe = await temWiki(env.DB, slug);
      return json({
        b: slug,
        existe,
        url: wikiUrl(slug, "index"),
        pode_editar: Boolean(existe && w.editor),
        pode_criar: Boolean(!existe && w.editor),
      }, 200, { "Cache-Control": "no-store" });
    }
    if (method === "POST") {
      const g = await guarda(request, env, slug, "editor");
      if (g.resp) return g.resp;
      if (await temWiki(env.DB, slug)) return errorJson("Esta b/ já tem wiki.", 409);
      if (await limitar(env.DB, g.w, "bwiki_criar", 10, 3600000)) return errorJson("Limite de criação de wiki por hora atingido.", 429);
      const r = await criarWiki(env.DB, g.w, slug);
      if (r.existe) return errorJson("Esta b/ já tem wiki.", 409);
      recordAccess(context, { userId: g.w.autorId, action: "bwiki_criar", itemType: "bwiki", itemId: slug });
      return json({ ok: true, b: slug, url: r.url, rev_id: r.rev_id }, 201);
    }
    return errorJson("Método não permitido.", 405);
  }

  if (partes[0] === "preview" && partes.length === 1 && method === "POST") {
    const g = await guarda(request, env, slug, "editor");
    if (g.resp) return g.resp;
    if (!(await temWiki(env.DB, slug))) return errorJson("Esta b/ ainda não tem wiki.", 404);
    const body = await lerJson(request);
    if (!body) return errorJson("Pedido inválido.", 400);
    const corpo = limpaCorpo(body.corpo);
    if (corpo.length > LIMITES.corpo) return errorJson("Texto grande demais.", 413);
    if (await limitar(env.DB, g.w, "bwiki_prev", 60, 60000)) return errorJson("Muitas prévias seguidas. Espere um instante.", 429);
    return json({ html: renderMarkdown(corpo, { cartoes: "" }).html });
  }

  if (partes[0] === "paginas" && partes.length === 1 && method === "POST") {
    const g = await guarda(request, env, slug, "editor");
    if (g.resp) return g.resp;
    if (!(await temWiki(env.DB, slug))) return errorJson("Esta b/ ainda não tem wiki.", 404);
    const b = await lerJson(request);
    if (!b) return errorJson("Pedido inválido.", 400);
    const s = validarSlug(b.slug);
    if (s.erro) return errorJson(s.erro, 400);
    const c = validarConteudo(b);
    if (c.erro) return errorJson(c.erro, 400);
    const gr = validarGrupo(b.grupo);
    if (gr.erro) return errorJson(gr.erro, 400);
    const re = validarResumoEdicao(b.resumo_edicao);
    if (re.erro) return errorJson(re.erro, 400);
    let ordem = b.ordem === "" || b.ordem == null ? null : Number(b.ordem);
    if (ordem !== null && (!Number.isInteger(ordem) || ordem < 0 || ordem > 9999)) return errorJson("A ordem deve ser um número inteiro de 0 a 9999.", 400);
    if (await limitar(env.DB, g.w, "bwiki_nova", 20, 3600000)) return errorJson("Limite de páginas novas por hora atingido.", 429);
    if (await getPagina(env.DB, slug, s.slug)) return errorJson("Já existe uma página com esse endereço.", 409);
    if (ordem === null) {
      const row = await env.DB.prepare("SELECT COALESCE(MAX(ordem), 0) AS m FROM community_wiki_paginas WHERE community_slug = ?").bind(slug).first();
      ordem = Math.min(9999, Number(row?.m || 0) + 10);
    }
    const id = novoId();
    const agora = new Date().toISOString();
    const f = c.campos;
    const nome = g.w.autor || "ADM";
    try {
      await env.DB.batch([
        env.DB.prepare(
          `INSERT INTO community_wiki_paginas (community_slug, slug, titulo, nav, grupo, resumo, ordem, corpo, oculta, rev_id, criado_em, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`
        ).bind(slug, s.slug, f.titulo, f.nav, gr.grupo, f.resumo, ordem, f.corpo, id, agora, agora),
        env.DB.prepare(
          `INSERT INTO community_wiki_revisoes (id, community_slug, slug, tipo, titulo, nav, grupo, resumo, ordem, corpo, autor_id, autor_nome, resumo_edicao, criado_em) VALUES (?, ?, ?, 'criacao', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(id, slug, s.slug, f.titulo, f.nav, gr.grupo, f.resumo, ordem, f.corpo, g.w.autorId, nome, re.texto || "Página criada", agora),
      ]);
    } catch {
      return errorJson("Já existe uma página com esse endereço.", 409);
    }
    recordAccess(context, { userId: g.w.autorId, action: "bwiki_edit", itemType: "bwiki", itemId: slug + ":" + s.slug });
    context.waitUntil(vincularMidiaWiki(env.DB, { corpo: f.corpo, scope: "bwiki:" + slug + ":" + s.slug, userId: g.w.autorId }));
    return json({ ok: true, slug: s.slug, url: wikiUrl(slug, s.slug), rev_id: id }, 201);
  }

  if (partes[0] === "paginas" && partes.length >= 2) {
    const page = String(partes[1] || "").toLowerCase();
    if (!SLUG_RE.test(page)) return errorJson("Página não encontrada.", 404);
    const acao = partes[2] || "";
    if (partes.length > 3) return errorJson("Não encontrado.", 404);

    if (!acao && method === "PUT") {
      const g = await guarda(request, env, slug, "editor");
      if (g.resp) return g.resp;
      const b = await lerJson(request);
      if (!b) return errorJson("Pedido inválido.", 400);
      const p = await getPagina(env.DB, slug, page);
      if (!p) return errorJson("Página não encontrada.", 404);
      if (paginaTrancada(p) && !g.w.editor) return errorJson("Esta página está trancada.", 403);
      const c = validarConteudo(b);
      if (c.erro) return errorJson(c.erro, 400);
      const re = validarResumoEdicao(b.resumo_edicao);
      if (re.erro) return errorJson(re.erro, 400);
      const base = String(b.base_rev || "");
      if (!REV_RE.test(base)) return errorJson("Pedido inválido.", 400);
      const novo = { ...p, ...c.campos };
      if (b.grupo != null) {
        const gr = validarGrupo(b.grupo);
        if (gr.erro) return errorJson(gr.erro, 400);
        novo.grupo = gr.grupo;
      }
      if (b.ordem !== "" && b.ordem != null) {
        const o = Number(b.ordem);
        if (!Number.isInteger(o) || o < 0 || o > 9999) return errorJson("A ordem deve ser um número inteiro de 0 a 9999.", 400);
        novo.ordem = o;
      }
      if (["titulo", "nav", "resumo", "corpo", "grupo", "ordem"].every((k) => String(novo[k]) === String(p[k]))) return errorJson("Nada mudou.", 400);
      if (await limitar(env.DB, g.w, "bwiki_edit", 30, 3600000)) return errorJson("Limite de edições por hora atingido. Tente mais tarde.", 429);
      if (p.rev_id !== base) {
        return json({ erro: "Alguém salvou esta página enquanto você editava. Copie o seu texto, abra a versão atual e refaça a alteração.", conflito: true, rev_id: p.rev_id }, 409);
      }
      const r = await gravarRevisao(env.DB, g.w, slug, novo, "edicao", re.texto, base);
      if (r.conflito) return json({ erro: "Alguém salvou esta página enquanto você editava. Copie o seu texto, abra a versão atual e refaça a alteração.", conflito: true }, 409);
      recordAccess(context, { userId: g.w.autorId, action: "bwiki_edit", itemType: "bwiki", itemId: slug + ":" + page });
      context.waitUntil(vincularMidiaWiki(env.DB, { corpo: novo.corpo, scope: "bwiki:" + slug + ":" + page, userId: g.w.autorId }));
      return json({ ok: true, rev_id: r.id, url: wikiUrl(slug, page) });
    }

    if (!acao && method === "DELETE") {
      const g = await guarda(request, env, slug, "editor");
      if (g.resp) return g.resp;
      if (page === "index") return errorJson("A página inicial não pode ser apagada.", 400);
      const p = await getPagina(env.DB, slug, page);
      if (!p) return errorJson("Página não encontrada.", 404);
      if (!p.oculta) return errorJson("Oculte a página antes de apagar.", 409);
      if (await limitar(env.DB, g.w, "bwiki_apagar", 20, 3600000)) return errorJson("Limite atingido. Tente mais tarde.", 429);
      await env.DB.batch([
        env.DB.prepare("DELETE FROM community_wiki_revisoes WHERE community_slug = ? AND slug = ?").bind(slug, page),
        env.DB.prepare("DELETE FROM community_wiki_paginas WHERE community_slug = ? AND slug = ?").bind(slug, page),
      ]);
      context.waitUntil(deleteWikiMediaByScope(env, "bwiki:" + slug + ":" + page));
      return json({ ok: true, url: wikiUrl(slug, "index") });
    }

    if (acao === "ocultar" && method === "POST") {
      const g = await guarda(request, env, slug, "editor");
      if (g.resp) return g.resp;
      if (page === "index") return errorJson("A página inicial não pode ser ocultada.", 400);
      const p = await getPagina(env.DB, slug, page);
      if (!p) return errorJson("Página não encontrada.", 404);
      const b = await lerJson(request) || {};
      const oculta = b.oculta === 0 || b.oculta === false || b.oculta === "0" ? 0 : 1;
      if (Number(p.oculta) === oculta) return json({ ok: true, oculta: Boolean(oculta), url: wikiUrl(slug, page) });
      const agora = new Date().toISOString();
      await env.DB.prepare("UPDATE community_wiki_paginas SET oculta = ?, atualizado_em = ? WHERE community_slug = ? AND slug = ?")
        .bind(oculta, agora, slug, page).run();
      return json({ ok: true, oculta: Boolean(oculta), url: wikiUrl(slug, page) });
    }

    if (acao === "trancar" && method === "POST") {
      const g = await guarda(request, env, slug, "editor");
      if (g.resp) return g.resp;
      const p = await getPagina(env.DB, slug, page);
      if (!p) return errorJson("Página não encontrada.", 404);
      const b = await lerJson(request) || {};
      const trancar = !(b.trancada === 0 || b.trancada === false || b.trancada === "0");
      const agora = new Date().toISOString();
      await env.DB.prepare(
        `UPDATE community_wiki_paginas SET trancada = ?, trancada_por = ?, trancada_por_nome = ?, trancada_em = ?, atualizado_em = ?
          WHERE community_slug = ? AND slug = ?`
      ).bind(trancar ? 1 : 0, trancar ? g.w.autorId : null, trancar ? (g.w.autor || "ADM") : null, trancar ? agora : null, agora, slug, page).run();
      return json({ ok: true, trancada: trancar, url: wikiUrl(slug, page) });
    }

    if (acao === "reverter" && method === "POST") {
      const g = await guarda(request, env, slug, "editor");
      if (g.resp) return g.resp;
      const p = await getPagina(env.DB, slug, page);
      if (!p) return errorJson("Página não encontrada.", 404);
      if (paginaTrancada(p) && !g.w.editor) return errorJson("Esta página está trancada.", 403);
      const b = await lerJson(request);
      if (!b || !REV_RE.test(String(b.rev || ""))) return errorJson("Pedido inválido.", 400);
      const rev = await env.DB.prepare(
        "SELECT * FROM community_wiki_revisoes WHERE community_slug = ? AND slug = ? AND id = ?"
      ).bind(slug, page, b.rev).first();
      if (!rev) return errorJson("Versão não encontrada.", 404);
      if (await limitar(env.DB, g.w, "bwiki_edit", 30, 3600000)) return errorJson("Limite de edições por hora atingido. Tente mais tarde.", 429);
      const novo = {
        ...p,
        titulo: rev.titulo, nav: rev.nav, grupo: rev.grupo, resumo: rev.resumo, ordem: rev.ordem, corpo: rev.corpo,
      };
      const r = await gravarRevisao(env.DB, g.w, slug, novo, "reversao", "Revertido para uma versão anterior", p.rev_id);
      if (r.conflito) return json({ erro: "Alguém salvou esta página enquanto você revertia. Atualize e tente de novo.", conflito: true }, 409);
      recordAccess(context, { userId: g.w.autorId, action: "bwiki_edit", itemType: "bwiki", itemId: slug + ":" + page });
      return json({ ok: true, rev_id: r.id, url: wikiUrl(slug, page) });
    }

    return errorJson("Não encontrado.", 404);
  }

  return errorJson("Não encontrado.", 404);
}
