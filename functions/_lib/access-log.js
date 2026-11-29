// Registros de acesso (IP + data/hora) — Marco Civil da Internet, art. 15.
// Falha no registro nunca deve impedir a ação principal.
// A limpeza das linhas com mais de 180 dias roda de forma oportunista
// (no máximo uma vez por hora) via waitUntil, nas próprias escritas.

export const ACCESS_LOG_KEEP_DAYS = 180;
export const ACCESS_LOG_PURGE_EVERY_SEC = 3600;
export const ACCESS_LOG_COUNTER = "access_log_purged";

export function accessIp(request) {
  if (!request || !request.headers) return "-";
  const cf = String(request.headers.get("CF-Connecting-IP") || "").trim();
  if (cf) return cf.slice(0, 64);
  const xff = String(request.headers.get("X-Forwarded-For") || "").split(",")[0].trim();
  if (xff) return xff.slice(0, 64);
  const real = String(request.headers.get("X-Real-IP") || "").trim();
  if (real) return real.slice(0, 64);
  return "-";
}

function userAgent(request) {
  if (!request || !request.headers) return null;
  const ua = String(request.headers.get("User-Agent") || "").trim();
  return ua ? ua.slice(0, 250) : null;
}

export function accessCutoffIso(now = Date.now(), days = ACCESS_LOG_KEEP_DAYS) {
  return new Date(now - days * 86400000).toISOString();
}

async function writeLog(env, request, { userId, action, itemType, itemId }) {
  const ip = accessIp(request);
  const id = crypto.randomUUID();
  const iso = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO access_logs (id, user_id, ip, action, item_type, item_id, user_agent, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    id,
    userId || null,
    ip || "-",
    String(action).slice(0, 40),
    itemType ? String(itemType).slice(0, 40) : null,
    itemId ? String(itemId).slice(0, 80) : null,
    userAgent(request),
    iso
  ).run();
}

async function maybePurge(env) {
  const now = Math.floor(Date.now() / 1000);
  const gate = now - ACCESS_LOG_PURGE_EVERY_SEC;
  try {
    await env.DB.prepare(
      `INSERT OR IGNORE INTO counters (name, value) VALUES ('${ACCESS_LOG_COUNTER}', 0)`
    ).run();
    const r = await env.DB.prepare(
      "UPDATE counters SET value = ? WHERE name = ? AND value <= ?"
    ).bind(now, ACCESS_LOG_COUNTER, gate).run();
    const changes = r && r.meta && Number(r.meta.changes || 0);
    if (!changes) return false;
    await env.DB.prepare("DELETE FROM access_logs WHERE created_at < ?").bind(accessCutoffIso()).run();
    return true;
  } catch {
    return false;
  }
}

async function writeAndPurge(env, request, rec) {
  try { await writeLog(env, request, rec); } catch { /* nunca derruba a ação */ }
  try { await maybePurge(env); } catch { /* idem */ }
}

/** Agenda o registro (e, se couber, a limpeza). Seguro de chamar depois do sucesso da ação. */
export function recordAccess(context, rec) {
  try {
    if (!context || !rec || !rec.action) return;
    const { request, env } = context;
    if (!env || !env.DB) return;
    const work = writeAndPurge(env, request, rec);
    if (typeof context.waitUntil === "function") context.waitUntil(work);
    else work.catch(() => {});
  } catch { /* nunca derruba a ação */ }
}

export async function lookupAccessByUser(db, userId, limit = 50) {
  const cap = Math.min(100, Math.max(1, Number(limit) || 50));
  const { results } = await db.prepare(
    `SELECT l.id, l.user_id, l.ip, l.action, l.item_type, l.item_id, l.user_agent, l.created_at
       FROM access_logs l
      WHERE l.user_id = ?
      ORDER BY l.created_at DESC
      LIMIT ?`
  ).bind(userId, cap).all();
  return results || [];
}
