import { gravarLink, listarLinks } from "../../_lib/intemore-edicao.js";

export async function onRequest(context) {
  const method = context.request.method;
  if (method === "GET" || method === "HEAD") {
    let links = [];
    try {
      links = await listarLinks(context.env.DB);
    } catch {
      links = [];
    }
    if (method === "HEAD") return new Response(null, { status: 200, headers: { "Cache-Control": "no-store" } });
    return Response.json({ links }, { headers: { "Cache-Control": "no-store" } });
  }
  if (method === "POST") return gravarLink(context);
  return Response.json({ erro: "Método não permitido." }, { status: 405, headers: { Allow: "GET, HEAD, POST" } });
}
