// POST /api/moderation/senha-redefinir  { user: ">>Nome" }
// Só ADMs do site. Gera um link de uso único, válido por 1 hora.
import { errorJson, json, isSameOrigin } from "../../_lib/shared.js";
import { denyUnlessSite, findUserByRef, getAdminContext } from "../../_lib/admins.js";
import { RESET_TTL_SEC, issuePasswordReset, resetUrl } from "../../_lib/senha-redefinir.js";

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!env.DB) return errorJson("Serviço indisponível.", 503);
  if (!isSameOrigin(request)) return errorJson("Origem não permitida.", 403);
  const ctx = await getAdminContext(request, env);
  const deny = denyUnlessSite(ctx);
  if (deny) return errorJson(deny.erro, deny.status);

  let data;
  try {
    data = await request.json();
  } catch {
    return errorJson("Pedido inválido.", 400);
  }
  const ref = data?.user ?? data?.username ?? data?.conta ?? "";
  const user = await findUserByRef(env.DB, ref);
  if (!user) {
    return errorJson("Usuário não encontrado. Use >>Nome, @Nome ou Nome de uma conta existente.", 404);
  }

  const issued = await issuePasswordReset(env.DB, {
    userId: user.id,
    createdByUserId: ctx.user ? ctx.user.id : null,
  });
  return json(
    {
      ok: true,
      usuario: { username: user.username, primordial_n: user.primordial_n == null ? null : Number(user.primordial_n) },
      url: resetUrl(request, issued.raw),
      expira_em: issued.expiresAt,
      validade_segundos: RESET_TTL_SEC,
    },
    201,
    { "Cache-Control": "no-store" }
  );
}
