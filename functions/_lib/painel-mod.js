// Painel de moderação por b/: acesso, lista proibida, fatores de aura das etiquetas, registro.
import { canModerate } from "./admins.js";

export const AURA_MULT_MIN = 0;
export const AURA_MULT_MAX = 5;
export const AURA_BONUS_MIN = -25;
export const AURA_BONUS_MAX = 25;
export const AURA_MULT_COMBINED_CAP = 5;
export const BLACKLIST_MAX = 80;
export const BLACKLIST_PHRASE_MAX = 40;
export const MOD_LOG_KEEP = 200;

export function isCommunityOwner(community, user) {
  return Boolean(user && user.id && community && community.created_by && community.created_by === user.id);
}

export function canAccessPanel(ctx, community) {
  if (!ctx || !community) return false;
  if (ctx.site) return true;
  if (isCommunityOwner(community, ctx.user)) return true;
  return Boolean(ctx.user && canModerate(ctx, community.slug));
}

export function canAppointMods(ctx, community) {
  if (!ctx || !community) return false;
  if (ctx.site) return true;
  return isCommunityOwner(community, ctx.user);
}

export function flairSettings(community) {
  const p = community && community.flairs_posts;
  const c = community && community.flairs_comments;
  return {
    flairs_posts: p == null ? true : Boolean(Number(p)),
    flairs_comments: c == null ? true : Boolean(Number(c)),
  };
}

export function cleanMult(raw) {
  if (raw == null || raw === "") return 1;
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  if (n < AURA_MULT_MIN || n > AURA_MULT_MAX) return null;
  return Math.round(n * 100) / 100;
}

export function cleanBonus(raw) {
  if (raw == null || raw === "") return 0;
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  if (n < AURA_BONUS_MIN || n > AURA_BONUS_MAX) return null;
  return Math.round(n * 100) / 100;
}

export function normalizeFlairAura({ aura_mult, aura_bonus, anula }) {
  let anulaOn = Boolean(anula) || Number(aura_mult) === 0;
  const mult = anulaOn ? 0 : (aura_mult == null ? 1 : aura_mult);
  const bonus = anulaOn ? 0 : (aura_bonus == null ? 0 : aura_bonus);
  return { aura_mult: anulaOn ? 0 : cleanMult(mult), aura_bonus: anulaOn ? 0 : cleanBonus(bonus), anula: anulaOn ? 1 : 0 };
}

export function foldText(s) {
  return String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function escapeRe(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Frase proibida: ignora maiúsculas e acentos; exige palavra inteira (ou a frase inteira entre limites).
export function findForbidden(text, phrases) {
  const folded = foldText(text);
  if (!folded) return null;
  for (const raw of phrases || []) {
    const f = foldText(raw).replace(/\s+/g, " ").trim();
    if (!f) continue;
    const body = escapeRe(f).replace(/\\ /g, "\\s+");
    const re = new RegExp("(^|[^a-z0-9_])" + body + "(?=$|[^a-z0-9_])");
    if (re.test(folded)) return String(raw).trim();
  }
  return null;
}

export async function loadBlacklist(db, slug) {
  if (!db || !slug) return [];
  try {
    const { results } = await db.prepare(
      "SELECT id, phrase, created_at FROM community_blacklist WHERE community_slug = ? ORDER BY created_at, phrase"
    ).bind(slug).all();
    return results || [];
  } catch {
    return [];
  }
}

export async function rejectIfBlacklisted(db, slug, ...texts) {
  const rows = await loadBlacklist(db, slug);
  if (!rows.length) return null;
  const phrases = rows.map((r) => r.phrase);
  const hit = findForbidden(texts.filter(Boolean).join("\n"), phrases);
  if (!hit) return null;
  return `O texto usa uma palavra ou expressão proibida nesta comunidade («${hit}»).`;
}

export async function writeModLog(db, { slug, ctx, action, detail }) {
  if (!db || !slug || !action) return;
  try {
    const id = crypto.randomUUID();
    const agora = new Date().toISOString();
    const name = (ctx && ctx.user && ctx.user.username) || (ctx && ctx.site ? "ADM" : "ADM");
    const uid = (ctx && ctx.user && ctx.user.id) || (ctx && ctx.token ? "token" : null);
    await db.prepare(
      "INSERT INTO community_mod_log (id, community_slug, actor_id, actor_name, action, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).bind(id, slug, uid, name, String(action).slice(0, 40), detail ? String(detail).slice(0, 300) : null, agora).run();
    await db.prepare(
      `DELETE FROM community_mod_log WHERE community_slug = ? AND id NOT IN (
         SELECT id FROM community_mod_log WHERE community_slug = ? ORDER BY created_at DESC LIMIT ?
       )`
    ).bind(slug, slug, MOD_LOG_KEEP).run();
  } catch { /* tabela ainda não existe */ }
}

export async function listModLog(db, slug, limit = 40) {
  if (!db || !slug) return [];
  try {
    const cap = Math.min(100, Math.max(1, Number(limit) || 40));
    const { results } = await db.prepare(
      "SELECT id, actor_name, action, detail, created_at FROM community_mod_log WHERE community_slug = ? ORDER BY created_at DESC LIMIT ?"
    ).bind(slug, cap).all();
    return results || [];
  } catch {
    return [];
  }
}

export async function authorsOfTag(db, tagId) {
  if (!db || !tagId) return [];
  const { results } = await db.prepare(
    `SELECT DISTINCT COALESCE(p.user_id, p.anon_by, c.user_id, c.anon_by) AS uid
       FROM item_tags it
       LEFT JOIN posts p ON it.item_type = 'post' AND p.id = it.item_id
       LEFT JOIN comments c ON it.item_type = 'comment' AND c.id = it.item_id
      WHERE it.tag_id = ?`
  ).bind(tagId).all();
  return (results || []).map((r) => r.uid).filter(Boolean);
}
