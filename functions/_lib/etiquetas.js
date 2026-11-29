// MOR-36: etiquetas (tags) em postagens e comentários.
// Escopo 'site' (ADMs do site) ou o slug de uma b/ (ADMs daquela b/). Cor: '0' padrão ou '1'..'8' (paleta --ac-N).
import { communityOfPage } from "./admins.js";

export const TAGS_MAX_ITEM = 3;        // etiquetas por item (autor + ADM, no total)
export const TAGS_MAX_SCOPE = 40;      // definições por escopo
export const TAG_NAME_MAX = 24;
export const TAG_DESC_MAX = 120;
export const TAG_EDIT_PER_MIN = 30;    // trocas de etiqueta em itens, por conta
export const TAGDEF_PER_HOUR = 60;     // criar/editar definições, por conta
export const TAG_TIPOS = { post: "post", postagem: "post", comment: "comment", comentario: "comment" };
const COLORS = new Set(["0", "1", "2", "3", "4", "5", "6", "7", "8"]);

export function cleanTagName(raw) {
  const s = String(raw == null ? "" : raw).normalize("NFC").replace(/[\u0000-\u001f\u007f<>]/g, "").replace(/\s+/g, " ").trim();
  if (!s) return null;
  if ([...s].length > TAG_NAME_MAX) return false;
  return s;
}
export function slugifyTag(name) {
  return String(name || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, TAG_NAME_MAX);
}
export function cleanTagColor(raw) {
  const s = String(raw == null ? "0" : raw);
  return COLORS.has(s) ? s : null;
}
export function cleanTagDesc(raw) {
  if (raw == null) return "";
  const s = String(raw).normalize("NFC").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim();
  return [...s].length > TAG_DESC_MAX ? false : s;
}

export function publicTag(t) {
  const anula = Boolean(Number(t.anula)) || Number(t.aura_mult) === 0;
  return {
    id: t.id, nome: t.name, slug: t.slug, cor: t.color || "0", descricao: t.description || "", escopo: t.scope,
    somente_mods: Boolean(Number(t.mod_only)),
    anula,
  };
}

// Escopo de etiquetas de um item: postagens → b/ da postagem; comentários → b/ da página (ou só 'site').
export function scopeOfPage(page) { return communityOfPage(page); }

// Etiquetas ativas disponíveis para um escopo (site + b/).
export async function availableTags(db, slug) {
  try {
    const { results } = await db.prepare(
      `SELECT id, scope, name, slug, color, description, aura_mult, aura_bonus, anula, mod_only FROM tags
       WHERE active = 1 AND (scope = 'site' OR scope = ?) ORDER BY (scope = 'site') DESC, position, name`
    ).bind(slug || "").all();
    return results || [];
  } catch { return []; }
}

// Etiquetas de vários itens numa consulta (json_each, sem N+1). Só etiquetas ativas aparecem.
export async function tagsOf(db, tipo, ids) {
  const out = {};
  const list = [...new Set((ids || []).filter(Boolean))];
  for (const id of list) out[id] = [];
  if (!db || !list.length) return out;
  try {
    const { results } = await db.prepare(
      `SELECT it.item_id, it.added_by, t.id, t.scope, t.name, t.slug, t.color, t.description,
              t.aura_mult, t.anula, t.mod_only
       FROM item_tags it JOIN tags t ON t.id = it.tag_id
       WHERE it.item_type = ?1 AND t.active = 1 AND it.item_id IN (SELECT value FROM json_each(?2))
       ORDER BY (t.scope = 'site') DESC, t.position, t.name`
    ).bind(tipo, JSON.stringify(list)).all();
    for (const r of results || []) {
      if (!out[r.item_id]) continue;
      out[r.item_id].push({ ...publicTag(r), por_adm: Boolean(r.added_by && r.added_by !== "autor") });
    }
  } catch { /* tabela ainda não existe */ }
  return out;
}

export async function attachTags(db, tipo, items) {
  const map = await tagsOf(db, tipo, (items || []).map((x) => x && x.id));
  for (const it of items || []) if (it && it.id) it.etiquetas = map[it.id] || [];
  return items;
}

// Valida uma lista de ids pedida contra as etiquetas ativas do escopo. Devolve { ids } ou { erro }.
export function authorVisibleTags(tags, { slug, isMod, tipo, flairs_posts = true, flairs_comments = true } = {}) {
  return (tags || []).filter((t) => {
    if (t.mod_only && !isMod) return false;
    if (t.scope && t.scope !== "site") {
      if (tipo === "post" && !flairs_posts && !isMod) return false;
      if (tipo === "comment" && !flairs_comments && !isMod) return false;
    }
    return true;
  });
}

export async function validateTagIds(db, raw, slug, max = TAGS_MAX_ITEM, opts = {}) {
  if (raw == null) return { ids: [] };
  if (!Array.isArray(raw)) return { erro: "Etiquetas inválidas." };
  const ids = [...new Set(raw.map((x) => String(x || "").trim()).filter(Boolean))];
  if (ids.length > max) return { erro: `No máximo ${max} etiquetas${max < TAGS_MAX_ITEM ? " (as outras foram postas por um ADM)" : ""}.` };
  if (!ids.length) return { ids: [] };
  const all = await availableTags(db, slug);
  const allowed = new Set(authorVisibleTags(all, { slug, ...opts }).map((t) => t.id));
  for (const id of ids) if (!allowed.has(id)) return { erro: "Etiqueta não disponível aqui." };
  return { ids };
}

export async function tagAuraSnaps(db, ids) {
  const list = [...new Set((ids || []).filter(Boolean))];
  const out = {};
  if (!db || !list.length) return out;
  try {
    const { results } = await db.prepare(
      `SELECT id, aura_mult, aura_bonus, anula FROM tags WHERE id IN (SELECT value FROM json_each(?))`
    ).bind(JSON.stringify(list)).all();
    for (const t of results || []) {
      const anula = Boolean(Number(t.anula)) || Number(t.aura_mult) === 0;
      out[t.id] = anula ? 0 : Number(t.aura_bonus) || 0;
    }
  } catch {
    for (const id of list) out[id] = 0;
  }
  return out;
}

export function insertTagStatements(db, tipo, itemId, ids, addedBy, iso, snaps = {}) {
  return ids.map((tid) => db.prepare(
    "INSERT OR IGNORE INTO item_tags (item_type, item_id, tag_id, added_by, created_at, aura_bonus_snap) VALUES (?, ?, ?, ?, ?, ?)"
  ).bind(tipo, itemId, tid, addedBy, iso, snaps[tid] != null ? snaps[tid] : 0));
}
