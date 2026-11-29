import { hashPassword, PASSWORD_MAX, PASSWORD_MIN, randomToken } from "./auth.js";
import { sha256Hex } from "./shared.js";

export const RESET_TTL_SEC = 60 * 60; // 1 hora

export async function tokenHash(raw) {
  return sha256Hex(String(raw || "").trim());
}

export async function issuePasswordReset(db, { userId, createdByUserId = null }) {
  const now = new Date();
  const expires = new Date(now.getTime() + RESET_TTL_SEC * 1000);
  await db
    .prepare("DELETE FROM password_reset_tokens WHERE user_id = ? AND used_at IS NULL")
    .bind(userId)
    .run();
  const raw = randomToken();
  const hash = await tokenHash(raw);
  const id = crypto.randomUUID();
  await db
    .prepare(
      `INSERT INTO password_reset_tokens
        (id, user_id, token_hash, created_by_user_id, created_at, expires_at, used_at)
       VALUES (?, ?, ?, ?, ?, ?, NULL)`
    )
    .bind(id, userId, hash, createdByUserId, now.toISOString(), expires.toISOString())
    .run();
  return { id, raw, expiresAt: expires.toISOString() };
}

export async function lookupPasswordReset(db, raw) {
  const token = String(raw || "").trim();
  if (!token || token.length < 16 || token.length > 200) return { erro: "Link inválido ou expirado.", status: 400 };
  const hash = await tokenHash(token);
  const row = await db
    .prepare(
      `SELECT t.id, t.user_id, t.expires_at, t.used_at, u.username, u.username_lc
       FROM password_reset_tokens t
       JOIN users u ON u.id = t.user_id
       WHERE t.token_hash = ?`
    )
    .bind(hash)
    .first();
  if (!row) return { erro: "Link inválido ou expirado.", status: 400 };
  if (row.used_at) return { erro: "Este link já foi usado. Peça um novo à administração.", status: 410 };
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    return { erro: "Este link expirou. Peça um novo à administração.", status: 410 };
  }
  return { row };
}

export async function applyPasswordReset(db, raw, password) {
  const pw = String(password ?? "");
  if (pw.length < PASSWORD_MIN) {
    return { erro: `A senha deve ter pelo menos ${PASSWORD_MIN} caracteres.`, status: 400 };
  }
  if (pw.length > PASSWORD_MAX) return { erro: "Senha longa demais.", status: 400 };

  const found = await lookupPasswordReset(db, raw);
  if (found.erro) return found;

  const passwordHash = await hashPassword(pw);
  const now = new Date().toISOString();
  const consume = await db
    .prepare(
      `UPDATE password_reset_tokens SET used_at = ?
       WHERE id = ? AND used_at IS NULL AND expires_at > ?`
    )
    .bind(now, found.row.id, now)
    .run();
  if (!consume.meta || !consume.meta.changes) {
    return { erro: "Este link já foi usado ou expirou.", status: 410 };
  }
  await db
    .prepare("UPDATE users SET password_hash = ? WHERE id = ?")
    .bind(passwordHash, found.row.user_id)
    .run();
  await db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(found.row.user_id).run();
  return { ok: true, username: found.row.username, userId: found.row.user_id };
}

export function resetUrl(request, raw) {
  const url = new URL(request.url);
  return `${url.origin}/redefinir-senha?token=${encodeURIComponent(raw)}`;
}
