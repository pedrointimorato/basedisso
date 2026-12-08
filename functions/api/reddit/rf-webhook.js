// POST /api/reddit/rf-webhook — recebe do app Devvit "subdados" as postagens novas do r/reclamacoesfuteis
// e as grava como postagens normais da b/rf (autor RFbot). Também oculta/reexibe quando a postagem é
// removida, apagada ou aprovada de novo no Reddit. Assinado com HMAC (RF_WEBHOOK_SECRET); sem segredo, fica desligado.
import { BODY_MAX, errorJson, json, sanitizeBody } from "../../_lib/shared.js";
import { sanitizeTitle, TITLE_MAX } from "../../_lib/comunidades.js";
import {
  RF_BOT_NAME,
  RF_BOT_USER_ID,
  RF_IP_HASH,
  RF_MAX_BYTES,
  RF_SLUG,
  RF_SUBREDDIT,
  cleanImages,
  normalizeAuthor,
  normalizePermalink,
  normalizeRedditId,
  verifySignature,
} from "../../_lib/reddit-rf.js";

const REMOVE_EVENTS = new Set(["delete", "remove"]);

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!env.DB) return errorJson("Serviço indisponível.", 503);
  const secret = env.RF_WEBHOOK_SECRET;
  if (!secret) return errorJson("Integração desligada.", 503);

  const len = Number(request.headers.get("Content-Length") || 0);
  if (len > RF_MAX_BYTES) return errorJson("Pedido grande demais.", 413);
  const raw = await request.text();
  if (raw.length > RF_MAX_BYTES) return errorJson("Pedido grande demais.", 413);

  const ok = await verifySignature(secret, request.headers.get("X-RF-Timestamp"), request.headers.get("X-RF-Signature"), raw);
  if (!ok) return errorJson("Assinatura inválida.", 401);

  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return errorJson("Pedido inválido.", 400);
  }
  const event = String(data?.event || "").toLowerCase();
  const p = data?.post || {};
  const sub = String(p.subreddit || "").trim().replace(/^r\//i, "").toLowerCase();
  if (sub !== RF_SUBREDDIT) return json({ ok: true, ignorado: "subreddit" });
  const redditId = normalizeRedditId(p.id);
  if (!redditId) return errorJson("id do Reddit inválido.", 400);
  const now = new Date().toISOString();

  if (REMOVE_EVENTS.has(event) || event === "nsfw") {
    const row = await env.DB.prepare("SELECT post_id, status FROM reddit_imports WHERE reddit_id = ?").bind(redditId).first();
    if (!row) return json({ ok: true, ignorado: "desconhecida" });
    if (row.status === "removido") return json({ ok: true, post_id: row.post_id, status: "removido" });
    await env.DB.batch([
      env.DB.prepare("UPDATE reddit_imports SET status = 'removido', status_at = ? WHERE reddit_id = ?").bind(now, redditId),
      env.DB.prepare("UPDATE posts SET hidden = 1 WHERE id = ? AND community = ? AND user_id = ?").bind(row.post_id, RF_SLUG, RF_BOT_USER_ID),
    ]);
    return json({ ok: true, post_id: row.post_id, status: "removido" });
  }

  if (event === "approve") {
    // Só reexibe o que esta integração ocultou; o que um ADM daqui ocultou continua oculto.
    const row = await env.DB.prepare("SELECT post_id, status FROM reddit_imports WHERE reddit_id = ?").bind(redditId).first();
    if (!row) return json({ ok: true, ignorado: "desconhecida" });
    if (row.status !== "removido") return json({ ok: true, post_id: row.post_id, status: row.status });
    await env.DB.batch([
      env.DB.prepare("UPDATE reddit_imports SET status = 'ativo', status_at = ? WHERE reddit_id = ?").bind(now, redditId),
      env.DB.prepare("UPDATE posts SET hidden = 0 WHERE id = ? AND community = ? AND user_id = ?").bind(row.post_id, RF_SLUG, RF_BOT_USER_ID),
    ]);
    return json({ ok: true, post_id: row.post_id, status: "ativo" });
  }

  if (event !== "submit") return json({ ok: true, ignorado: "evento" });

  if (p.nsfw === true || p.over_18 === true) return json({ ok: true, ignorado: "nsfw" });
  if (p.removed === true || p.deleted === true) return json({ ok: true, ignorado: "removida" });
  const author = normalizeAuthor(p.author);
  if (!author || /^\[?deleted\]?$/i.test(String(p.author || ""))) return json({ ok: true, ignorado: "autor" });
  const permalink = normalizePermalink(p.permalink, redditId);
  if (!permalink) return errorJson("permalink inválido.", 400);

  let title = sanitizeTitle(p.title);
  if (!title) return errorJson("Título vazio.", 400);
  if (title.length > TITLE_MAX) title = title.slice(0, TITLE_MAX - 1) + "…";
  const images = cleanImages(p.images);
  const selftext = String(p.selftext ?? "");
  if (/^\[(removed|deleted)\]$/i.test(selftext.trim())) return json({ ok: true, ignorado: "removida" });

  // Texto: o texto do Reddit + as outras imagens (a primeira vai no campo link, como numa postagem de imagem por link).
  const extra = images.slice(1).join("\n");
  let body = sanitizeBody(selftext);
  const room = BODY_MAX - (extra ? extra.length + 2 : 0);
  if (body.length > room) body = body.slice(0, Math.max(0, room - 1)).trimEnd() + "…";
  if (extra) body = body ? `${body}\n\n${extra}` : extra;
  const link = images[0] || null;
  if (!body && !link) body = "(postagem sem texto)";

  let createdAt = now;
  const cu = Number(p.created_utc || p.createdAt || 0);
  const redditCreated = Number.isFinite(cu) && cu > 1e9 ? new Date((cu > 1e12 ? cu : cu * 1000)).toISOString() : null;

  const postId = crypto.randomUUID();
  // Atômico: a linha de reddit_imports reserva o id; a postagem só entra se a reserva for desta chamada.
  const res = await env.DB.batch([
    env.DB.prepare(
      `INSERT OR IGNORE INTO reddit_imports (reddit_id, post_id, subreddit, reddit_author, permalink, image_url, reddit_created_at, imported_at, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'ativo')`
    ).bind(redditId, postId, RF_SUBREDDIT, author, permalink, link, redditCreated, now),
    env.DB.prepare(
      `INSERT INTO posts (id, community, title, body, link, name, user_id, created_at, hidden, sticky, ip_hash)
       SELECT ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?
       WHERE EXISTS (SELECT 1 FROM reddit_imports WHERE reddit_id = ? AND post_id = ?)`
    ).bind(postId, RF_SLUG, title, body, link, RF_BOT_NAME, RF_BOT_USER_ID, createdAt, RF_IP_HASH, redditId, postId),
  ]);
  const created = Number(res?.[1]?.meta?.changes || 0) > 0;
  if (!created) {
    const row = await env.DB.prepare("SELECT post_id FROM reddit_imports WHERE reddit_id = ?").bind(redditId).first();
    return json({ ok: true, duplicada: true, post_id: row ? row.post_id : null });
  }
  return json({ ok: true, post_id: postId, url: `/b/${RF_SLUG}/p/${postId}` }, 201);
}

export async function onRequest(context) {
  if (context.request.method === "POST") return onRequestPost(context);
  return errorJson("Método não permitido.", 405);
}
