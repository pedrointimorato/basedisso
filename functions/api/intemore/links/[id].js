import { apagarLink } from "../../../_lib/intemore-edicao.js";

export async function onRequest(context) {
  if (context.request.method !== "DELETE") {
    return Response.json({ erro: "Método não permitido." }, { status: 405, headers: { Allow: "DELETE" } });
  }
  return apagarLink(context, context.params && context.params.id);
}
