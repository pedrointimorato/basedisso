import { intemoreKind, serveIntemore } from "../_lib/intemore.js";

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const kind = intemoreKind(url.pathname);
  if (!kind) {
    return new Response("Arquivo não encontrado.", {
      status: 404,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }
  return serveIntemore(context, kind);
}
