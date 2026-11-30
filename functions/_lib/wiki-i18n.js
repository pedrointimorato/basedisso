// English official wiki, stored separately so Portuguese wiki_paginas stay untouched.
// basediss.com reads/writes these tables; basedisso.com never touches them.
import { novoId } from "./wiki.js";

export const I18N_SCHEMA = `
CREATE TABLE IF NOT EXISTS wiki_paginas_i18n (
  slug TEXT NOT NULL,
  lang TEXT NOT NULL,
  titulo TEXT NOT NULL,
  nav TEXT,
  grupo TEXT,
  resumo TEXT,
  corpo TEXT NOT NULL,
  rev_id TEXT,
  atualizado_em TEXT,
  PRIMARY KEY (slug, lang)
);
CREATE TABLE IF NOT EXISTS wiki_revisoes_i18n (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL,
  lang TEXT NOT NULL,
  tipo TEXT,
  titulo TEXT,
  nav TEXT,
  grupo TEXT,
  resumo TEXT,
  ordem INTEGER,
  corpo TEXT,
  autor_id TEXT,
  autor_nome TEXT,
  resumo_edicao TEXT,
  criado_em TEXT
);
CREATE INDEX IF NOT EXISTS idx_wiki_revisoes_i18n_slug ON wiki_revisoes_i18n(slug, lang, criado_em);
`;

let ensured = false;
export async function ensureWikiI18n(db) {
  if (!db || ensured) return;
  const stmts = I18N_SCHEMA.split(";").map((s) => s.trim()).filter(Boolean);
  for (const sql of stmts) {
    await db.prepare(sql).run();
  }
  ensured = true;
}

export async function getPaginaEn(db, slug) {
  await ensureWikiI18n(db);
  return db.prepare("SELECT * FROM wiki_paginas_i18n WHERE slug = ? AND lang = 'en'").bind(slug).first();
}

export async function overlayPagina(db, row, lang) {
  if (!row || lang !== "en") return row;
  const en = await getPaginaEn(db, row.slug);
  if (!en) return { ...row, i18n_missing: true };
  return {
    ...row,
    titulo: en.titulo,
    nav: en.nav,
    grupo: en.grupo != null ? en.grupo : row.grupo,
    resumo: en.resumo,
    corpo: en.corpo,
    rev_id: en.rev_id || row.rev_id,
    atualizado_em: en.atualizado_em || row.atualizado_em,
    i18n: "en",
  };
}

export async function overlayLista(db, list, lang) {
  if (!Array.isArray(list) || lang !== "en" || !list.length) return list;
  await ensureWikiI18n(db);
  const slugs = list.map((p) => p.slug);
  const placeholders = slugs.map(() => "?").join(",");
  const { results } = await db
    .prepare(`SELECT slug, titulo, nav, grupo, resumo, corpo, rev_id, atualizado_em FROM wiki_paginas_i18n WHERE lang = 'en' AND slug IN (${placeholders})`)
    .bind(...slugs)
    .all();
  const map = new Map((results || []).map((r) => [r.slug, r]));
  return list.map((p) => {
    const en = map.get(p.slug);
    if (!en) return { ...p, i18n_missing: true };
    return { ...p, titulo: en.titulo, nav: en.nav, grupo: en.grupo != null ? en.grupo : p.grupo, resumo: en.resumo, corpo: en.corpo, rev_id: en.rev_id || p.rev_id, atualizado_em: en.atualizado_em || p.atualizado_em, i18n: "en" };
  });
}

export async function listarRevisoesEn(db, slug, limite = 200) {
  await ensureWikiI18n(db);
  const { results } = await db
    .prepare(
      `SELECT id, slug, tipo, autor_nome, autor_id, resumo_edicao, criado_em, LENGTH(corpo) AS tamanho
         FROM wiki_revisoes_i18n WHERE slug = ? AND lang = 'en' ORDER BY criado_em DESC, rowid DESC LIMIT ?`
    )
    .bind(slug, limite)
    .all();
  return results || [];
}

export async function getRevisaoEn(db, slug, id) {
  await ensureWikiI18n(db);
  return db.prepare("SELECT * FROM wiki_revisoes_i18n WHERE slug = ? AND lang = 'en' AND id = ?").bind(slug, id).first();
}

export async function revisaoAnteriorEn(db, slug, rev) {
  await ensureWikiI18n(db);
  return db
    .prepare(
      `SELECT * FROM wiki_revisoes_i18n WHERE slug = ? AND lang = 'en' AND (criado_em < ? OR (criado_em = ? AND rowid < (SELECT rowid FROM wiki_revisoes_i18n WHERE id = ?)))
        ORDER BY criado_em DESC, rowid DESC LIMIT 1`
    )
    .bind(slug, rev.criado_em, rev.criado_em, rev.id)
    .first();
}

export async function mudancasRecentesEn(db, ocultas, limite, ptRows) {
  await ensureWikiI18n(db);
  const hidden = new Set((ptRows || []).filter((p) => p.oculta).map((p) => p.slug));
  const { results } = await db
    .prepare(
      `SELECT r.id, r.slug, r.tipo, r.autor_nome, r.resumo_edicao, r.criado_em, r.titulo
         FROM wiki_revisoes_i18n r WHERE r.lang = 'en' ORDER BY r.criado_em DESC, r.rowid DESC LIMIT ?`
    )
    .bind(limite * 2)
    .all();
  const out = [];
  for (const r of results || []) {
    if (!ocultas && hidden.has(r.slug)) continue;
    out.push(r);
    if (out.length >= limite) break;
  }
  return out;
}

// Content-only write. Never updates wiki_paginas PT fields.
export async function gravarRevisaoEn(db, w, pagina, tipo, resumoEdicao, baseRev) {
  await ensureWikiI18n(db);
  const id = novoId();
  const agora = new Date().toISOString();
  const current = await getPaginaEn(db, pagina.slug);
  if (current && current.rev_id && baseRev && current.rev_id !== baseRev) {
    return { conflito: true };
  }
  // First English save may have no rev yet; allow baseRev equal to PT rev_id or empty.
  await db
    .prepare(
      `INSERT INTO wiki_revisoes_i18n (id, slug, lang, tipo, titulo, nav, grupo, resumo, ordem, corpo, autor_id, autor_nome, resumo_edicao, criado_em)
       VALUES (?, ?, 'en', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(id, pagina.slug, tipo, pagina.titulo, pagina.nav, pagina.grupo, pagina.resumo, pagina.ordem || 0, pagina.corpo, w.autorId, w.autor || "ADM", resumoEdicao || "", agora)
    .run();
  if (current) {
    const up = await db
      .prepare(
        `UPDATE wiki_paginas_i18n SET titulo = ?, nav = ?, grupo = ?, resumo = ?, corpo = ?, rev_id = ?, atualizado_em = ?
          WHERE slug = ? AND lang = 'en'`
      )
      .bind(pagina.titulo, pagina.nav, pagina.grupo, pagina.resumo, pagina.corpo, id, agora, pagina.slug)
      .run();
    if (!up.meta || up.meta.changes !== 1) {
      await db.prepare("DELETE FROM wiki_revisoes_i18n WHERE id = ?").bind(id).run();
      return { conflito: true };
    }
  } else {
    await db
      .prepare(
        `INSERT INTO wiki_paginas_i18n (slug, lang, titulo, nav, grupo, resumo, corpo, rev_id, atualizado_em)
         VALUES (?, 'en', ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(pagina.slug, pagina.titulo, pagina.nav, pagina.grupo, pagina.resumo, pagina.corpo, id, agora)
      .run();
  }
  return { id, criado_em: agora };
}
