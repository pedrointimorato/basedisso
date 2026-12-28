import { edicaoKind, serveEdicao } from "../_lib/edicao.js";

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const kind = edicaoKind(url.pathname);
  if (!kind) {
    return new Response("Arquivo não encontrado.", {
      status: 404,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }
  return serveEdicao(context, kind);
}
