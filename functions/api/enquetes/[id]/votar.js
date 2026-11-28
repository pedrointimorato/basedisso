// POST /api/enquetes/:postId/votar { opcao } — 1 voto por conta (ou, se a enquete permitir, 1 por visitante), sem troca.
import { errorJson, isSameOrigin, json } from "../../../_lib/shared.js";
import { getSessionUser } from "../../../_lib/auth.js";
import { getAdminContext } from "../../../_lib/admins.js";
import {
  anonVoterUserId,
  checkPollAnonRate,
  mintPollCookie,
  readPoll,
  recordPollAnonRate,
  visiblePost,
  voteEligibility,
  voterContext,
} from "../../../_lib/enquete.js";

function withCookie(payload, status, cookie) {
  return json(payload, status, cookie ? { "Set-Cookie": cookie } : {});
}

async function existingVote(db, postId, user, voter) {
  if (user) {
    const row = await db.prepare("SELECT option_id FROM poll_votes WHERE post_id = ? AND user_id = ?").bind(postId, user.id).first();
    if (row) return row;
  }
  if (voter?.cookieId) {
    const row = await db.prepare("SELECT option_id FROM poll_votes WHERE post_id = ? AND cookie_id = ?").bind(postId, voter.cookieId).first();
    if (row) return row;
  }
  if (voter?.ipHash) {
    const row = await db.prepare("SELECT option_id FROM poll_votes WHERE post_id = ? AND ip_hash = ?").bind(postId, voter.ipHash).first();
    if (row) return row;
  }
  return null;
}

export async function onRequestPost(context) {
  const { request, env, params } = context;
  if (!env.DB) return errorJson("Serviço indisponível.", 503);
  if (!isSameOrigin(request)) return errorJson("Origem não permitida.", 403);
  const post = await visiblePost(env.DB, params.id);
  if (!post) return errorJson("Enquete não encontrada.", 404);
  let data;
  try { data = await request.json(); } catch { return errorJson("Pedido inválido.", 400); }
  const optionId = String(data?.opcao || "");
  const poll = await env.DB.prepare("SELECT closes_at, permite_anon FROM polls WHERE post_id = ?").bind(post.id).first();
  if (!poll) return errorJson("Esta postagem não tem enquete.", 404);
  if (Date.parse(poll.closes_at) <= Date.now()) return errorJson("Enquete encerrada.", 409);
  const permiteAnon = Boolean(poll.permite_anon);
  const user = await getSessionUser(request, env);
  if (!user && !permiteAnon) return errorJson("Entre na sua conta para votar.", 401);
  const ctx = user ? await getAdminContext(request, env) : null;
  const elig = voteEligibility(user, ctx, post.community, Date.now(), permiteAnon);
  if (!elig.ok) return errorJson(elig.texto, user ? 403 : 401);
  const opt = await env.DB.prepare("SELECT id FROM poll_options WHERE id = ? AND post_id = ?").bind(optionId, post.id).first();
  if (!opt) return errorJson("Opção inválida.", 400);

  const voter = await voterContext(request, env);
  if (await existingVote(env.DB, post.id, user, voter)) {
    return json({ erro: "Você já votou nesta enquete. O voto não pode ser trocado.", enquete: await readPoll(env.DB, post, user, ctx, Date.now(), voter) }, 409);
  }

  let cookieId = voter.cookieId;
  let cookieHeader = null;
  if (permiteAnon) {
    const minted = await mintPollCookie(env, cookieId || crypto.randomUUID());
    cookieId = minted.id;
    cookieHeader = minted.header;
  }

  if (!user) {
    const rateMsg = await checkPollAnonRate(env.DB, voter.ipHash);
    if (rateMsg) return errorJson(rateMsg, 429);
    await recordPollAnonRate(env.DB, voter.ipHash);
  }

  const userId = user ? user.id : anonVoterUserId(cookieId);
  const ipHash = user ? null : voter.ipHash;
  const r = await env.DB
    .prepare("INSERT OR IGNORE INTO poll_votes (post_id, user_id, option_id, created_at, cookie_id, ip_hash) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(post.id, userId, opt.id, new Date().toISOString(), cookieId || null, ipHash)
    .run();
  const after = { cookieId, ipHash: voter.ipHash };
  if (!r.meta || !r.meta.changes) {
    return withCookie(
      { erro: "Você já votou nesta enquete. O voto não pode ser trocado.", enquete: await readPoll(env.DB, post, user, ctx, Date.now(), after) },
      409,
      cookieHeader
    );
  }
  return withCookie({ ok: true, enquete: await readPoll(env.DB, post, user, ctx, Date.now(), after) }, 200, cookieHeader);
}
