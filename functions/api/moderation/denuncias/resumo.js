// MOR-50: GET /api/moderation/denuncias/resumo — contador de denúncias abertas para ADMs (cabeçalho/menu).
import { errorJson, json } from "../../../_lib/shared.js";
import { getAdminContext } from "../../../_lib/admins.js";
import { resumoFila } from "../../../_lib/denuncias.js";

export async function onRequestGet(context) {
  const { request, env } = context;
  if (!env.DB) return errorJson("Serviço indisponível.", 503);
  const ctx = await getAdminContext(request, env);
  if (!ctx.loggedIn) return errorJson("Não autorizado.", 401);
  if (!ctx.any) return errorJson("Apenas ADMs.", 403);
  try {
    return json(await resumoFila(env.DB, ctx));
  } catch {
    return json({ abertas: 0, itens: 0, prioridade: 0 });
  }
}
