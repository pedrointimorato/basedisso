// Wikis avulsas em /w/<slug>, criadas na página /w. Só ADMs do site (por enquanto).
// Tabelas w_wikis, w_wiki_paginas, w_wiki_revisoes. Reusa validação da wiki do site.
import { getAdminContext } from "./admins.js";
import { getCommunityDb } from "./comunidades.js";
import { countRate, errorJson, isSameOrigin, recordRate } from "./shared.js";
import {
  LIMITES, RESERVADOS, SLUG_RE, REV_RE, novoId, limpaCorpo, validarConteudo, validarGrupo,
  validarResumoEdicao, validarSlug,
} from "./wiki.js";

export { LIMITES, SLUG_RE, REV_RE, novoId, limpaCorpo, validarConteudo, validarGrupo, validarResumoEdicao, validarSlug };

export const W_RESERVADOS = new Set([
  ...RESERVADOS,
  "w", "todas", "membros", "criar", "colecao", "collection", "all",
]);

export function wUrl(wikiSlug, pagina) {
  const base = `/w/${wikiSlug}`;
  if (!pagina || pagina === "index") return base + "/";
  return `${base}/${pagina}/`;
}

export async function wWikiContext(request, env) {
  const ctx = await getAdminContext(request, env);
  const pode = Boolean(ctx.site);
  return {
    user: ctx.user || null,
    site: Boolean(ctx.site),
    adm: pode,
    editor: pode,
    loggedIn: Boolean(ctx.loggedIn),
    autor: ctx.user ? ctx.user.username : ctx.token ? "ADM" : null,
    autorId: ctx.user ? ctx.user.id : null,
    rateKey: ctx.user ? "u:" + ctx.user.id : ctx.token ? "tok:adm" : "anon",
  };
}

export function negarWWiki(w, exige) {
  if (!w.loggedIn) return { status: 401, erro: "Entre na sua conta para editar esta wiki." };
  if (!w.adm) return { status: 403, erro: "Por enquanto, apenas ADMs do site podem criar ou editar wikis em /w." };
  return null;
}

export async function limitar(db, w, kind, max, janelaMs) {
  const since = new Date(Date.now() - janelaMs).toISOString();
  if ((await countRate(db, w.rateKey, kind, since)) >= max) return true;
  await recordRate(db, w.rateKey, kind);
  return false;
}

export async function temWWiki(db, slug) {
  if (!db || !slug) return false;
  try {
    const row = await db.prepare("SELECT 1 AS ok FROM w_wikis WHERE slug = ?").bind(slug).first();
    return Boolean(row);
  } catch {
    return false;
  }
}

export async function getWWiki(db, slug) {
  if (!db || !slug) return null;
  try {
    return await db.prepare("SELECT slug, title, description, created_at, created_by, created_by_nome FROM w_wikis WHERE slug = ?").bind(slug).first();
  } catch {
    return null;
  }
}

export async function listarPaginas(db, wikiSlug, { ocultas = false } = {}) {
  const { results } = await db
    .prepare(
      `SELECT slug, titulo, nav, grupo, resumo, ordem, oculta, trancada, trancada_por, trancada_por_nome, trancada_em, atualizado_em
         FROM w_wiki_paginas WHERE wiki_slug = ? ${ocultas ? "" : "AND oculta = 0"} ORDER BY ordem, slug`
    )
    .bind(wikiSlug)
    .all();
  return results || [];
}

export async function getPagina(db, wikiSlug, slug) {
  return db.prepare("SELECT * FROM w_wiki_paginas WHERE wiki_slug = ? AND slug = ?").bind(wikiSlug, slug).first();
}

export async function getRevisao(db, wikiSlug, slug, id) {
  return db.prepare("SELECT * FROM w_wiki_revisoes WHERE wiki_slug = ? AND slug = ? AND id = ?").bind(wikiSlug, slug, id).first();
}

export async function listarRevisoes(db, wikiSlug, slug, limite = 200) {
  const { results } = await db
    .prepare(
      `SELECT id, slug, tipo, titulo, nav, grupo, resumo, ordem, autor_id, autor_nome, resumo_edicao, criado_em
         FROM w_wiki_revisoes WHERE wiki_slug = ? AND slug = ? ORDER BY criado_em DESC LIMIT ?`
    )
    .bind(wikiSlug, slug, limite)
    .all();
  return results || [];
}

export async function revisaoAnterior(db, wikiSlug, slug, rev) {
  return db
    .prepare(
      `SELECT * FROM w_wiki_revisoes WHERE wiki_slug = ? AND slug = ? AND criado_em < ? ORDER BY criado_em DESC LIMIT 1`
    )
    .bind(wikiSlug, slug, rev.criado_em)
    .first();
}

export async function mudancasRecentes(db, wikiSlug, ocultas, limite = 60) {
  const sql = ocultas
    ? `SELECT r.id, r.slug, r.tipo, r.titulo, r.autor_nome, r.resumo_edicao, r.criado_em
         FROM w_wiki_revisoes r WHERE r.wiki_slug = ? ORDER BY r.criado_em DESC LIMIT ?`
    : `SELECT r.id, r.slug, r.tipo, r.titulo, r.autor_nome, r.resumo_edicao, r.criado_em
         FROM w_wiki_revisoes r
         JOIN w_wiki_paginas p ON p.wiki_slug = r.wiki_slug AND p.slug = r.slug
        WHERE r.wiki_slug = ? AND p.oculta = 0 ORDER BY r.criado_em DESC LIMIT ?`;
  const { results } = await db.prepare(sql).bind(wikiSlug, limite).all();
  return results || [];
}

export function corpoInicial(slug, titulo) {
  const t = titulo || slug;
  return `# ${t}

Esta é uma wiki em /w/${slug}. Qualquer pessoa pode ler. Por enquanto, só os ADMs do site podem editar o texto e criar páginas.`;
}

export function validarSlugColecao(raw) {
  const s = validarSlug(raw);
  if (s.erro) return s;
  if (W_RESERVADOS.has(s.slug)) return { erro: "Esse endereço é reservado. Escolha outro." };
  return s;
}

export async function validarSlugLivre(db, slug) {
  if (await temWWiki(db, slug)) return { erro: "Já existe uma wiki com esse endereço." };
  if (await getCommunityDb(db, slug)) return { erro: "Esse endereço já é de uma comunidade. A wiki dessa b/ fica em /b/" + slug + "/wiki/." };
  return { slug };
}

export async function criarWWiki(db, w, { slug, title, description }) {
  const id = novoId();
  const agora = new Date().toISOString();
  const titulo = title;
  const corpo = corpoInicial(slug, titulo);
  const resumo = description || `Wiki ${titulo}.`;
  const nome = w.autor || "ADM";
  try {
    await db.batch([
      db.prepare(
        "INSERT INTO w_wikis (slug, title, description, created_at, created_by, created_by_nome) VALUES (?, ?, ?, ?, ?, ?)"
      ).bind(slug, titulo, description || "", agora, w.autorId, nome),
      db.prepare(
        `INSERT INTO w_wiki_paginas
          (wiki_slug, slug, titulo, nav, grupo, resumo, ordem, corpo, oculta, rev_id, criado_em, atualizado_em)
         VALUES (?, 'index', ?, 'Início', 'Wiki', ?, 0, ?, 0, ?, ?, ?)`
      ).bind(slug, titulo, resumo, corpo, id, agora, agora),
      db.prepare(
        `INSERT INTO w_wiki_revisoes
          (id, wiki_slug, slug, tipo, titulo, nav, grupo, resumo, ordem, corpo, autor_id, autor_nome, resumo_edicao, criado_em)
         VALUES (?, ?, 'index', 'criacao', ?, 'Início', 'Wiki', ?, 0, ?, ?, ?, 'Wiki criada', ?)`
      ).bind(id, slug, titulo, resumo, corpo, w.autorId, nome, agora),
    ]);
  } catch (e) {
    if (await temWWiki(db, slug)) return { existe: true };
    throw e;
  }
  return { ok: true, url: wUrl(slug, "index"), rev_id: id };
}

export async function gravarRevisao(db, w, wikiSlug, pagina, tipo, resumoEdicao, baseRev) {
  const id = novoId();
  const agora = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO w_wiki_revisoes
        (id, wiki_slug, slug, tipo, titulo, nav, grupo, resumo, ordem, corpo, autor_id, autor_nome, resumo_edicao, criado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      id, wikiSlug, pagina.slug, tipo, pagina.titulo, pagina.nav, pagina.grupo, pagina.resumo, pagina.ordem,
      pagina.corpo, w.autorId, w.autor || "ADM", resumoEdicao || "", agora
    )
    .run();
  const up = await db
    .prepare(
      `UPDATE w_wiki_paginas SET titulo = ?, nav = ?, grupo = ?, resumo = ?, ordem = ?, corpo = ?, oculta = ?,
              trancada = ?, trancada_por = ?, trancada_por_nome = ?, trancada_em = ?, rev_id = ?, atualizado_em = ?
        WHERE wiki_slug = ? AND slug = ? AND rev_id = ?`
    )
    .bind(
      pagina.titulo, pagina.nav, pagina.grupo, pagina.resumo, pagina.ordem, pagina.corpo, pagina.oculta ? 1 : 0,
      pagina.trancada ? 1 : 0,
      pagina.trancada ? (pagina.trancada_por || w.autorId) : null,
      pagina.trancada ? (pagina.trancada_por_nome || w.autor || "ADM") : null,
      pagina.trancada ? (pagina.trancada_em || agora) : null,
      id, agora, wikiSlug, pagina.slug, baseRev
    )
    .run();
  if (!up.meta || up.meta.changes !== 1) {
    await db.prepare("DELETE FROM w_wiki_revisoes WHERE id = ?").bind(id).run();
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

export async function guarda(request, env, exige) {
  if (!isSameOrigin(request)) return { resp: errorJson("Origem inválida.", 403) };
  if (!env.DB) return { resp: errorJson("Serviço indisponível.", 503) };
  const w = await wWikiContext(request, env);
  const neg = negarWWiki(w, exige);
  if (neg) return { resp: errorJson(neg.erro, neg.status) };
  return { w };
}
