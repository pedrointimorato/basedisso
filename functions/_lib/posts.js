import { postPageKey } from "./comunidades.js";
import { normalizePeriodo, periodoSinceIso, sortByHot } from "./aura.js";
import { B_ADMIN_POST_SQL } from "./anonimo.js";

export function postsSelectSql() {
  return `SELECT p.id, p.community, p.title, p.body, p.link, p.name, p.user_id,
            p.created_at, p.hidden, p.sticky, p.author_deleted_at, p.pinned_at, p.anon_by, p.anon_badge, p.ip_hash,
            u.username, u.is_admin, u.is_primordial, u.primordial_n, u.aura, av.art AS avatar, av.colors AS avatar_colors,
            pl.closes_at AS poll_closes_at, ${B_ADMIN_POST_SQL},
            (SELECT COUNT(*) FROM poll_votes pv WHERE pv.post_id = p.id) AS poll_votes,
            (SELECT COUNT(*) FROM comments c
              WHERE c.hidden = 0 AND c.page = '/b/' || p.community || '/p/' || p.id) AS comment_count,
            (SELECT COALESCE(SUM(v.value * COALESCE(v.weight, 1)), 0) FROM votes v
              WHERE v.item_type = 'post' AND v.item_id = p.id) AS weighted_score
     FROM posts p
     LEFT JOIN users u ON u.id = p.user_id
     LEFT JOIN profile_avatar av ON av.user_id = p.user_id
     LEFT JOIN polls pl ON pl.post_id = p.id`;
}

export async function getVisiblePost(db, id) {
  const row = await db
    .prepare(`${postsSelectSql()} WHERE p.id = ?`)
    .bind(id)
    .first();
  return row || null;
}

export const POST_SORTS = {
  alta: "p.created_at DESC",
  novos: "p.created_at DESC",
  melhores: "weighted_score DESC, comment_count DESC, p.created_at DESC",
};

export function normalizeSort(raw) {
  const s = String(raw || "").trim().toLowerCase();
  if (s === "links" || s === "em-alta" || s === "emalta") return "alta";
  return Object.prototype.hasOwnProperty.call(POST_SORTS, s) ? s : "alta";
}

function periodClause(sort, periodo) {
  const p = normalizePeriodo(periodo, sort);
  const since = periodoSinceIso(p);
  return { periodo: p, since, sql: since ? " AND p.created_at >= ?" : "" };
}

async function fetchPosts(db, sql, binds, sort, pin, limit) {
  const { results } = await db.prepare(sql).bind(...binds).all();
  const rows = results || [];
  if (sort === "alta") return sortByHot(rows, { pin, limit });
  return rows;
}

export async function listVisiblePosts(db, slug, limit = 100, sort = "alta", tagSlug = null, periodo = null) {
  const cap = Math.min(200, Math.max(1, Number(limit) || 100));
  const key = normalizeSort(sort);
  const order = POST_SORTS[key];
  const { since, sql: periodSql } = periodClause(key, periodo);
  const tagSql = tagSlug
    ? ` AND p.id IN (SELECT it.item_id FROM item_tags it JOIN tags t ON t.id = it.tag_id
         WHERE it.item_type = 'post' AND t.active = 1 AND t.slug = ? AND (t.scope = 'site' OR t.scope = p.community))`
    : "";
  const fetchLimit = key === "alta" ? 200 : cap;
  const binds = [slug];
  if (tagSlug) binds.push(tagSlug);
  if (since) binds.push(since);
  binds.push(fetchLimit);
  return fetchPosts(
    db,
    `${postsSelectSql()}
       WHERE p.community = ? AND p.hidden = 0 AND p.author_deleted_at IS NULL${tagSql}${periodSql}
       ORDER BY (p.pinned_at IS NULL) ASC, p.pinned_at DESC, ${order}
       LIMIT ?`,
    binds,
    key,
    true,
    cap
  );
}

export { postPageKey };

// MOR-41: feed geral (/b/todas/) — postagens de todas as b/ que existem, misturadas.
// Mesmas regras de visibilidade do feed de cada b/; fixar é coisa de cada b/, então aqui não muda a ordem.
export const ALL_SORTS = { alta: POST_SORTS.alta, novos: POST_SORTS.novos, melhores: POST_SORTS.melhores };
export function normalizeAllSort(raw) {
  return normalizeSort(raw);
}
export async function listAllVisiblePosts(db, slugs, limit = 100, sort = "alta", tagSlug = null, periodo = null) {
  const list = Array.from(new Set(slugs || [])).filter(Boolean);
  if (!db || !list.length) return [];
  const cap = Math.min(200, Math.max(1, Number(limit) || 100));
  const key = normalizeAllSort(sort);
  const order = ALL_SORTS[key];
  const { since, sql: periodSql } = periodClause(key, periodo);
  const tagSql = tagSlug
    ? ` AND p.id IN (SELECT it.item_id FROM item_tags it JOIN tags t ON t.id = it.tag_id
         WHERE it.item_type = 'post' AND t.active = 1 AND t.slug = ? AND (t.scope = 'site' OR t.scope = p.community))`
    : "";
  const fetchLimit = key === "alta" ? 200 : cap;
  const binds = [...list];
  if (tagSlug) binds.push(tagSlug);
  if (since) binds.push(since);
  binds.push(fetchLimit);
  return fetchPosts(
    db,
    `${postsSelectSql()}
       WHERE p.community IN (${list.map(() => "?").join(",")}) AND p.hidden = 0 AND p.author_deleted_at IS NULL${tagSql}${periodSql}
       ORDER BY ${order}
       LIMIT ?`,
    binds,
    key,
    false,
    cap
  );
}
