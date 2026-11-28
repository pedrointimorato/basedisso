// Ações de moderação sobre itens (ocultar/apagar), compartilhadas entre as rotas /api/moderation/* e a fila de denúncias.
// Não conferem permissão: quem chama já conferiu (canModerate / ADM do site).
import { deletePoll } from "./enquete.js";
import { postPageKey } from "./comunidades.js";

export async function setPostHidden(db, id, hidden) {
  // Ocultar também desafixa.
  await db
    .prepare(hidden ? "UPDATE posts SET hidden = 1, pinned_at = NULL, pinned_by = NULL WHERE id = ?" : "UPDATE posts SET hidden = 0 WHERE id = ?")
    .bind(id)
    .run();
}

// Apaga a postagem, os comentários da página dela e a enquete. Devolve os ids dos comentários apagados.
export async function deletePostFull(db, post) {
  const page = postPageKey(post.community, post.id);
  const { results } = await db.prepare("SELECT id FROM comments WHERE page = ?").bind(page).all();
  const ids = (results || []).map((r) => r.id);
  if (ids.length) await db.batch(ids.map((cid) => db.prepare("DELETE FROM comments WHERE id = ?").bind(cid)));
  await db.prepare("DELETE FROM posts WHERE id = ?").bind(post.id).run();
  await deletePoll(db, post.id);
  return ids;
}

export async function setCommentHidden(db, id, hidden) {
  await db
    .prepare(hidden ? "UPDATE comments SET hidden = 1, pinned_at = NULL, pinned_by = NULL WHERE id = ?" : "UPDATE comments SET hidden = 0 WHERE id = ?")
    .bind(id)
    .run();
}

// Apaga o comentário e todas as respostas dele. Devolve os ids apagados.
export async function deleteCommentTree(db, id) {
  const ids = [id];
  let frontier = [id];
  while (frontier.length) {
    const placeholders = frontier.map(() => "?").join(",");
    const { results } = await db.prepare(`SELECT id FROM comments WHERE parent_id IN (${placeholders})`).bind(...frontier).all();
    const next = (results || []).map((r) => r.id).filter((x) => !ids.includes(x));
    ids.push(...next);
    frontier = next;
  }
  await db.batch(ids.map((cid) => db.prepare("DELETE FROM comments WHERE id = ?").bind(cid)));
  return ids;
}

export async function setProfilePostHidden(db, id) {
  await db.prepare("UPDATE profile_posts SET hidden = 1 WHERE id = ?").bind(id).run();
}

export async function deleteProfilePost(db, id) {
  const now = new Date().toISOString();
  await db.prepare("UPDATE profile_posts SET author_deleted_at = ? WHERE id = ? AND author_deleted_at IS NULL").bind(now, id).run();
}

// tipo: "arte" | "avatar". Devolve true se havia algo para remover.
export async function removeProfileAscii(db, userId, tipo) {
  const table = tipo === "avatar" ? "profile_avatar" : "profile_ascii";
  const del = await db.prepare(`DELETE FROM ${table} WHERE user_id = ? RETURNING user_id`).bind(userId).first();
  return Boolean(del);
}
