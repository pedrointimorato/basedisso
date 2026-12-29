import { lerUltimaEdicao } from "../../_lib/intemore-edicao.js";

export async function onRequest(context) {
  if (context.request.method !== "GET" && context.request.method !== "HEAD") {
    return Response.json({ erro: "Método não permitido." }, { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  let row = null;
  try {
    row = await lerUltimaEdicao(context.env.DB);
  } catch {
    row = null;
  }
  if (context.request.method === "HEAD") {
    return new Response(null, { status: 200, headers: { "Cache-Control": "no-store" } });
  }
  if (!row) {
    return Response.json({ edicao: null }, { headers: { "Cache-Control": "no-store" } });
  }
  return Response.json(
    {
      edicao: {
        numero: Number(row.numero),
        titulo: row.titulo,
        data: row.data_edicao,
        html: row.html,
      },
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
