// A oficina antiga em /edicao foi movida para /intemore/edicao.
export async function onRequest() {
  return new Response("Arquivo não encontrado.", {
    status: 404,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
