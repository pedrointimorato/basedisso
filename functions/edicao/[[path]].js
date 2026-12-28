// Qualquer resto de /edicao/* volta para a oficina atual.
export async function onRequest(context) {
  const url = new URL(context.request.url);
  return Response.redirect(new URL("/intemore/edicao/", url.origin).toString(), 308);
}
