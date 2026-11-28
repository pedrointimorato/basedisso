// MOR-50: GET /api/moderation/denuncias?status=aberta|resolvida|descartada|todas&motivo=…&b=slug|_site
// Fila agrupada por item. ADM do site vê tudo; ADM de b/ só as denúncias das suas b/.
import { errorJson, json } from "../../_lib/shared.js";
import { getAdminContext } from "../../_lib/admins.js";
import { MOTIVOS, MOTIVO_IDS, contadoresPorStatus, listarFila, locaisComDenuncias, resumoFila } from "../../_lib/denuncias.js";

export async function onRequestGet(context) {
  const { request, env } = context;
  if (!env.DB) return errorJson("Serviço indisponível.", 503);
  const ctx = await getAdminContext(request, env);
  if (!ctx.loggedIn) return errorJson("Não autorizado.", 401);
  if (!ctx.any) return errorJson("Apenas ADMs podem ver as denúncias.", 403);
  const q = new URL(request.url).searchParams;
  const status = ["aberta", "resolvida", "descartada", "todas"].includes(q.get("status")) ? q.get("status") : "aberta";
  const motivo = MOTIVO_IDS.has(q.get("motivo")) ? q.get("motivo") : null;
  const bRaw = (q.get("b") || "").toLowerCase();
  const b = /^(_site|[a-z0-9][a-z0-9_-]{0,23})$/.test(bRaw) ? bRaw : null;
  const limite = Number(q.get("limite")) || 50;
  let fila, resumo, contadores, locais;
  try {
    fila = await listarFila(env.DB, ctx, { status, motivo, b, limite });
    resumo = await resumoFila(env.DB, ctx);
    contadores = await contadoresPorStatus(env.DB, ctx);
    locais = await locaisComDenuncias(env.DB, ctx);
  } catch {
    return errorJson("A fila de denúncias ainda não está disponível.", 503);
  }
  return json({
    grupos: fila.grupos, total_grupos: fila.total_grupos, resumo, contadores, locais,
    site: Boolean(ctx.site), comunidades: ctx.site ? null : ctx.communities,
    motivos: MOTIVOS.map((m) => ({ id: m.id, rotulo: m.rotulo, prioridade: Boolean(m.prioridade) })),
  });
}
