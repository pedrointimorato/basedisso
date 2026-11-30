// MOR-58: wiki própria de cada b/. Tabelas community_wikis, community_wiki_paginas, community_wiki_revisoes.
// Reusa validação e formatação da wiki do site. Quem edita: ADMs/moderadores daquela b/ e ADMs do site.
import { canModerate, getAdminContext } from "./admins.js";
import { countRate, errorJson, isSameOrigin, recordRate } from "./shared.js";
import { LIMITES, RESERVADOS, SLUG_RE, REV_RE, novoId, limpaCorpo, validarConteudo, validarGrupo, validarResumoEdicao, validarSlug } from "./wiki.js";

export { LIMITES, RESERVADOS, SLUG_RE, REV_RE, novoId, limpaCorpo, validarConteudo, validarGrupo, validarResumoEdicao, validarSlug };

export function wikiUrl(slugComunidade, pagina) {
  const base = `/b/${slugComunidade}/wiki`;
  if (!pagina || pagina === "index") return base + "/";
  return `${base}/${pagina}/`;
}

export async function bWikiContext(request, env, comunidade) {
  const ctx = await getAdminContext(request, env);
  const slug = String(comunidade || "").toLowerCase();
  const pode = Boolean(ctx.loggedIn && canModerate(ctx, slug));
  return {
    user: ctx.user || null,
    site: Boolean(ctx.site),
    adm: pode,
    editor: pode,
    loggedIn: Boolean(ctx.loggedIn),
    autor: ctx.user ? ctx.user.username : ctx.token ? "ADM" : null,
    autorId: ctx.user ? ctx.user.id : null,
    rateKey: ctx.user ? "u:" + ctx.user.id : ctx.token ? "tok:adm" : "anon",
    comunidade: slug,
  };
}

export function negarBWiki(w, exige) {
  if (!w.loggedIn) return { status: 401, erro: "Entre na sua conta para editar a wiki desta b/." };
  if (!w.editor) {
    return { status: 403, erro: "Apenas ADMs ou moderadores desta b/ (e ADMs do site) podem fazer isso." };
  }
  return null;
}

export async function limitar(db, w, kind, max, janelaMs) {
  const since = new Date(Date.now() - janelaMs).toISOString();
  if ((await countRate(db, w.rateKey, kind, since)) >= max) return true;
  await recordRate(db, w.rateKey, kind);
  return false;
}

export async function temWiki(db, slug) {
  if (!db || !slug) return false;
  try {
    const row = await db.prepare("SELECT 1 AS ok FROM community_wikis WHERE community_slug = ?").bind(slug).first();
    return Boolean(row);
  } catch {
    return false;
  }
}

export async function listarPaginas(db, comunidade, { ocultas = false } = {}) {
  const { results } = await db
    .prepare(
      `SELECT slug, titulo, nav, grupo, resumo, ordem, oculta, trancada, trancada_por, trancada_por_nome, trancada_em, atualizado_em
         FROM community_wiki_paginas WHERE community_slug = ? ${ocultas ? "" : "AND oculta = 0"} ORDER BY ordem, slug`
    )
    .bind(comunidade)
    .all();
  return results || [];
}

export async function getPagina(db, comunidade, slug) {
  return db
    .prepare("SELECT * FROM community_wiki_paginas WHERE community_slug = ? AND slug = ?")
    .bind(comunidade, slug)
    .first();
}

export async function getRevisao(db, comunidade, slug, id) {
  return db
    .prepare("SELECT * FROM community_wiki_revisoes WHERE community_slug = ? AND slug = ? AND id = ?")
    .bind(comunidade, slug, id)
    .first();
}

export async function listarRevisoes(db, comunidade, slug, limite = 200) {
  const { results } = await db
    .prepare(
      `SELECT id, slug, tipo, titulo, nav, grupo, resumo, ordem, autor_id, autor_nome, resumo_edicao, criado_em
         FROM community_wiki_revisoes WHERE community_slug = ? AND slug = ? ORDER BY criado_em DESC LIMIT ?`
    )
    .bind(comunidade, slug, limite)
    .all();
  return results || [];
}

export async function revisaoAnterior(db, comunidade, slug, rev) {
  return db
    .prepare(
      `SELECT * FROM community_wiki_revisoes
        WHERE community_slug = ? AND slug = ? AND criado_em < ? ORDER BY criado_em DESC LIMIT 1`
    )
    .bind(comunidade, slug, rev.criado_em)
    .first();
}

export async function mudancasRecentes(db, comunidade, ocultas, limite = 60) {
  const sql = ocultas
    ? `SELECT r.id, r.slug, r.tipo, r.titulo, r.autor_nome, r.resumo_edicao, r.criado_em
         FROM community_wiki_revisoes r WHERE r.community_slug = ? ORDER BY r.criado_em DESC LIMIT ?`
    : `SELECT r.id, r.slug, r.tipo, r.titulo, r.autor_nome, r.resumo_edicao, r.criado_em
         FROM community_wiki_revisoes r
         JOIN community_wiki_paginas p ON p.community_slug = r.community_slug AND p.slug = r.slug
        WHERE r.community_slug = ? AND p.oculta = 0 ORDER BY r.criado_em DESC LIMIT ?`;
  const { results } = await db.prepare(sql).bind(comunidade, limite).all();
  return results || [];
}

export function corpoInicial(slug) {
  return `# Wiki de b/${slug}

Esta é a wiki desta comunidade. Qualquer pessoa pode ler. Os ADMs e moderadores de b/${slug} (e os ADMs do site) podem editar o texto e criar páginas.`;
}

export async function criarWiki(db, w, slug) {
  const id = novoId();
  const agora = new Date().toISOString();
  const titulo = `Wiki de b/${slug}`;
  const corpo = corpoInicial(slug);
  const resumo = `Wiki da comunidade b/${slug}.`;
  const nome = w.autor || "ADM";
  try {
    await db.batch([
      db.prepare(
        "INSERT INTO community_wikis (community_slug, created_at, created_by, created_by_nome) VALUES (?, ?, ?, ?)"
      ).bind(slug, agora, w.autorId, nome),
      db.prepare(
        `INSERT INTO community_wiki_paginas
          (community_slug, slug, titulo, nav, grupo, resumo, ordem, corpo, oculta, rev_id, criado_em, atualizado_em)
         VALUES (?, 'index', ?, 'Início', 'Wiki', ?, 0, ?, 0, ?, ?, ?)`
      ).bind(slug, titulo, resumo, corpo, id, agora, agora),
      db.prepare(
        `INSERT INTO community_wiki_revisoes
          (id, community_slug, slug, tipo, titulo, nav, grupo, resumo, ordem, corpo, autor_id, autor_nome, resumo_edicao, criado_em)
         VALUES (?, ?, 'index', 'criacao', ?, 'Início', 'Wiki', ?, 0, ?, ?, ?, 'Wiki criada', ?)`
      ).bind(id, slug, titulo, resumo, corpo, w.autorId, nome, agora),
    ]);
  } catch (e) {
    if (await temWiki(db, slug)) return { existe: true };
    throw e;
  }
  return { ok: true, url: wikiUrl(slug, "index"), rev_id: id };
}

export async function gravarRevisao(db, w, comunidade, pagina, tipo, resumoEdicao, baseRev) {
  const id = novoId();
  const agora = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO community_wiki_revisoes
        (id, community_slug, slug, tipo, titulo, nav, grupo, resumo, ordem, corpo, autor_id, autor_nome, resumo_edicao, criado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      id, comunidade, pagina.slug, tipo, pagina.titulo, pagina.nav, pagina.grupo, pagina.resumo, pagina.ordem,
      pagina.corpo, w.autorId, w.autor || "ADM", resumoEdicao || "", agora
    )
    .run();
  const up = await db
    .prepare(
      `UPDATE community_wiki_paginas SET titulo = ?, nav = ?, grupo = ?, resumo = ?, ordem = ?, corpo = ?, oculta = ?,
              trancada = ?, trancada_por = ?, trancada_por_nome = ?, trancada_em = ?, rev_id = ?, atualizado_em = ?
        WHERE community_slug = ? AND slug = ? AND rev_id = ?`
    )
    .bind(
      pagina.titulo, pagina.nav, pagina.grupo, pagina.resumo, pagina.ordem, pagina.corpo, pagina.oculta ? 1 : 0,
      pagina.trancada ? 1 : 0,
      pagina.trancada ? (pagina.trancada_por || w.autorId) : null,
      pagina.trancada ? (pagina.trancada_por_nome || w.autor || "ADM") : null,
      pagina.trancada ? (pagina.trancada_em || agora) : null,
      id, agora, comunidade, pagina.slug, baseRev
    )
    .run();
  if (!up.meta || up.meta.changes !== 1) {
    await db.prepare("DELETE FROM community_wiki_revisoes WHERE id = ?").bind(id).run();
    return { conflito: true };
  }
  return { id, criado_em: agora };
}

export async function lerJson(request) {
  try {
    const t = await request.text();
    if (t.length > 200000) return null;
    const v = JSON.parse(t);
    return v && typeof v === "object" && !Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

export async function guarda(request, env, comunidade, exige) {
  if (!isSameOrigin(request)) return { resp: errorJson("Origem inválida.", 403) };
  if (!env.DB) return { resp: errorJson("Serviço indisponível.", 503) };
  const w = await bWikiContext(request, env, comunidade);
  const neg = negarBWiki(w, exige);
  if (neg) return { resp: errorJson(neg.erro, neg.status) };
  return { w };
}
