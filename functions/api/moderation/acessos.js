// GET /api/moderation/acessos?user=Nome  — últimos registros de acesso de uma conta.
// Só ADMs do site; donos e mods de b/ não veem IP.
import { errorJson, json } from "../../_lib/shared.js";
import { denyUnlessSite, findUserByRef, getAdminContext } from "../../_lib/admins.js";
import { lookupAccessByUser } from "../../_lib/access-log.js";

export async function onRequestGet(context) {
  const { request, env } = context;
  if (!env.DB) return errorJson("Serviço indisponível.", 503);
  const ctx = await getAdminContext(request, env);
  const deny = denyUnlessSite(ctx);
  if (deny) return errorJson(deny.erro, deny.status);
  const url = new URL(request.url);
  const ref = url.searchParams.get("user") || url.searchParams.get("q") || "";
  const user = await findUserByRef(env.DB, ref);
  if (!user) return errorJson("Usuário não encontrado. Use >>Nome, @Nome ou Nome de uma conta existente.", 404);
  const rows = await lookupAccessByUser(env.DB, user.id, 50);
  return json({
    usuario: { id: user.id, username: user.username },
    registros: rows.map((r) => ({
      id: r.id,
      acao: r.action,
      ip: r.ip,
      tipo: r.item_type,
      item: r.item_id,
      navegador: r.user_agent,
      em: r.created_at,
    })),
  }, 200, { "Cache-Control": "no-store" });
}
