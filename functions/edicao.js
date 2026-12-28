import { serveEdicao } from "./_lib/edicao.js";

export async function onRequest(context) {
  return serveEdicao(context, "html");
}
