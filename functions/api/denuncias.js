// MOR-50: POST /api/denuncias — qualquer pessoa denuncia um item (com ou sem conta).
// Corpo: { tipo, id, motivo, texto?, website? (isca anti-robô) }.
// Uma denúncia aberta por denunciante por item (conta, cookie, ou conexão para quem não tem conta); 10/hora e 30/dia.
// A resposta é a mesma para qualquer item existente: nada aqui revela o denunciante a quem foi denunciado.
import { errorJson, hashIp, isSameOrigin, json, countRate, recordRate } from "../_lib/shared.js";
import { getSessionUser } from "../_lib/auth.js";
import {
  MOTIVO_IDS, TEXTO_MAX, LIMITE_HORA, LIMITE_DIA, RATE_KIND, TIPOS,
  carregarAlvo, cookieHash, limparTexto, mintCookie, readCookieId, userRateKey,
} from "../_lib/denuncias.js";
import { recordAccess } from "../_lib/access-log.js";

async function lerJson(request) {
  try {
    const t = await request.text();
    if (t.length > 20000) return null;
    const v = JSON.parse(t);
    return v && typeof v === "object" && !Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

async function contar(db, chave, desdeMs) {
  return countRate(db, chave, RATE_KIND, new Date(Date.now() - desdeMs).toISOString());
}

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!env.DB) return errorJson("Serviço indisponível.", 503);
  if (!isSameOrigin(request)) return errorJson("Origem não permitida.", 403);
  const data = await lerJson(request);
  if (!data) return errorJson("Pedido inválido.", 400);
  if (typeof data.website === "string" && data.website.trim() !== "") return errorJson("Pedido inválido.", 400);

  const tipo = typeof data.tipo === "string" ? data.tipo : "";
  const id = typeof data.id === "string" ? data.id.trim() : "";
  const motivo = typeof data.motivo === "string" ? data.motivo : "";
  if (!TIPOS.has(tipo) || !id) return errorJson("Item inválido.", 400);
  if (!MOTIVO_IDS.has(motivo)) return errorJson("Escolha um motivo.", 400);
  if (data.texto != null && typeof data.texto !== "string") return errorJson("Texto inválido.", 400);
  if (typeof data.texto === "string" && data.texto.length > TEXTO_MAX * 2) return errorJson(`O texto pode ter até ${TEXTO_MAX} caracteres.`, 400);
  const texto = limparTexto(data.texto, TEXTO_MAX + 1);
  if (texto.length > TEXTO_MAX) return errorJson(`O texto pode ter até ${TEXTO_MAX} caracteres.`, 400);
  if (motivo === "outro" && texto.length < 5) return errorJson("Para \"Outro\", explique em poucas palavras o que há de errado.", 400);

  const user = await getSessionUser(request, env);
  const ipHash = await hashIp(request, env);
  const chaves = [ipHash];
  if (user) chaves.push(await userRateKey(user.id));
  for (const k of chaves) {
    if ((await contar(env.DB, k, 3600e3)) >= LIMITE_HORA) return errorJson("Muitas denúncias em pouco tempo. Tente de novo mais tarde.", 429);
    if ((await contar(env.DB, k, 86400e3)) >= LIMITE_DIA) return errorJson("Você atingiu o limite diário de denúncias. Tente amanhã.", 429);
  }
  for (const k of chaves) await recordRate(env.DB, k, RATE_KIND);

  const alvo = await carregarAlvo(env.DB, tipo, id);
  if (!alvo || alvo.estado !== "visivel") return errorJson("Este conteúdo não existe mais ou já foi removido.", 404);
  if (user && alvo.ownerId === user.id) return errorJson("Este conteúdo é seu. Se quiser tirá-lo do ar, use a opção de excluir.", 400);

  let cookieId = await readCookieId(request, env);
  let setCookie = null;
  if (!cookieId) {
    const c = await mintCookie(env);
    cookieId = c.id;
    setCookie = c.header;
  }
  const ckHash = await cookieHash(env, cookieId);
  const dup = await env.DB.prepare(
    `SELECT 1 AS ok FROM denuncias
      WHERE target_type = ? AND target_id = ? AND status = 'aberta'
        AND (cookie_hash = ? OR (? IS NOT NULL AND reporter_user_id = ?) OR (? IS NULL AND reporter_user_id IS NULL AND ip_hash = ?))
      LIMIT 1`
  )
    .bind(alvo.tipo, alvo.id, ckHash, user ? user.id : null, user ? user.id : null, user ? user.id : null, ipHash)
    .first();
  const headers = setCookie ? { "Set-Cookie": setCookie } : {};
  if (dup) return json({ erro: "Você já denunciou este conteúdo. A administração vai analisar.", ja_denunciado: true }, 409, headers);

  try {
    const denId = crypto.randomUUID();
    await env.DB.prepare(
      `INSERT INTO denuncias (id, target_type, target_id, community, reason, text, preview, reporter_user_id, ip_hash, cookie_hash, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'aberta', ?)`
    )
      .bind(denId, alvo.tipo, alvo.id, alvo.community, motivo, texto || null, alvo.preview || null, user ? user.id : null, ipHash, ckHash, new Date().toISOString())
      .run();
    recordAccess(context, { userId: user ? user.id : null, action: "denuncia", itemType: "denuncia", itemId: denId });
  } catch (e) {
    if (/UNIQUE/i.test(String(e && e.message))) return json({ erro: "Você já denunciou este conteúdo. A administração vai analisar.", ja_denunciado: true }, 409, headers);
    throw e;
  }
  return json({ ok: true, mensagem: "Denúncia enviada. Só a administração vê quem denunciou." }, 201, headers);
}
