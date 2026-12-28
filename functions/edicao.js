// A oficina antiga em /edicao passou a viver em /intemore/edicao/.
export async function onRequest(context) {
  const url = new URL(context.request.url);
  return Response.redirect(new URL("/intemore/edicao/", url.origin).toString(), 308);
}
