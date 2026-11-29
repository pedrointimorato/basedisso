// GET  /api/auth/redefinir-senha?token=  — confere se o link ainda vale (não consome).
// POST /api/auth/redefinir-senha         — { token, password } define a nova senha e encerra sessões.
import { errorJson, json, isSameOrigin, hashIp, countRate, recordRate } from "../../_lib/shared.js";
import { applyPasswordReset, lookupPasswordReset } from "../../_lib/senha-redefinir.js";

export async function onRequestGet(context) {
  const { request, env } = context;
  if (!env.DB) return errorJson("Serviço indisponível.", 503);
  const token = new URL(request.url).searchParams.get("token") || "";
  const found = await lookupPasswordReset(env.DB, token);
  if (found.erro) return errorJson(found.erro, found.status || 400);
  return json(
    { ok: true, usuario: { username: found.row.username }, expira_em: found.row.expires_at },
    200,
    { "Cache-Control": "no-store" }
  );
}

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!env.DB) return errorJson("Serviço indisponível.", 503);
  if (!isSameOrigin(request)) return errorJson("Origem não permitida.", 403);

  let data;
  try {
    data = await request.json();
  } catch {
    return errorJson("Pedido inválido.", 400);
  }
  if (data && typeof data.website === "string" && data.website.trim() !== "") {
    return json({ ok: true }, 200);
  }

  const ipHash = await hashIp(request, env);
  const hour = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  if ((await countRate(env.DB, ipHash, "pwreset", hour)) >= 10) {
    return errorJson("Muitas tentativas. Tente mais tarde.", 429);
  }
  await recordRate(env.DB, ipHash, "pwreset");

  const token = data?.token ?? "";
  const password = data?.password ?? data?.senha ?? "";
  const password2 = data?.password2 ?? data?.senha2;
  if (password2 != null && String(password) !== String(password2)) {
    return errorJson("As senhas não coincidem.", 400);
  }
  const out = await applyPasswordReset(env.DB, token, password);
  if (out.erro) return errorJson(out.erro, out.status || 400);
  return json({ ok: true, usuario: { username: out.username } }, 200, { "Cache-Control": "no-store" });
}
