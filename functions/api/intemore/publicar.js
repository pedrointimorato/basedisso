import { publicarEdicao } from "../../_lib/intemore-edicao.js";

export async function onRequest(context) {
  if (context.request.method !== "POST") {
    return Response.json({ erro: "Método não permitido." }, { status: 405, headers: { Allow: "POST" } });
  }
  return publicarEdicao(context);
}
