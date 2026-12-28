import { dataCuiaba, exigirPedro, proximoNumero } from "../../_lib/intemore-edicao.js";

export async function onRequest(context) {
  const method = context.request.method;
  if (method !== "GET" && method !== "HEAD") {
    return Response.json({ erro: "Método não permitido." }, { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  const gate = await exigirPedro(context.request, context.env);
  if (gate) return Response.json({ erro: "Acesso restrito." }, { status: gate.status });
  if (method === "HEAD") {
    return new Response(null, { status: 200, headers: { "Cache-Control": "no-store" } });
  }
  const numero = await proximoNumero(context.env.DB);
  const data = dataCuiaba();
  return Response.json(
    { numero, data, edicao: `Edição nº ${numero}` },
    { headers: { "Cache-Control": "no-store" } }
  );
}
