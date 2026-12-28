import { intemoreKind, serveIntemore } from "../_lib/intemore.js";
import {
  exigirPedro,
  lerEdicao,
  listaEdicoesHtml,
  listarEdicoes,
} from "../_lib/intemore-edicao.js";

function missing() {
  return new Response("Arquivo não encontrado.", {
    status: 404,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function htmlResponse(body, status = 200) {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

async function serveAsset(context, path, type, cache) {
  const url = new URL(context.request.url);
  const assetUrl = new URL(path, url.origin);
  let assetRes;
  try {
    if (context.env && context.env.ASSETS && typeof context.env.ASSETS.fetch === "function") {
      assetRes = await context.env.ASSETS.fetch(new Request(assetUrl, { method: "GET" }));
    } else {
      assetRes = await context.next();
    }
  } catch {
    return missing();
  }
  if (!assetRes || assetRes.status >= 400) return missing();
  const headers = new Headers(assetRes.headers);
  headers.set("Content-Type", type);
  headers.set("Cache-Control", cache);
  headers.set("X-Content-Type-Options", "nosniff");
  if (context.request.method === "HEAD") return new Response(null, { status: 200, headers });
  return new Response(assetRes.body, { status: 200, headers });
}

export async function onRequest(context) {
  const method = context.request.method;
  if (method !== "GET" && method !== "HEAD") {
    return new Response("Método não permitido.", {
      status: 405,
      headers: { Allow: "GET, HEAD", "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  const url = new URL(context.request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";

  const kind = intemoreKind(url.pathname);
  if (kind) return serveIntemore(context, kind);

  if (path === "/intemore/edicao" || path === "/intemore/edicao/index.html") {
    const gate = await exigirPedro(context.request, context.env);
    if (gate) return gate;
    return serveAsset(context, "/intemore/edicao/index.html", "text/html; charset=utf-8", "private, max-age=0, must-revalidate");
  }
  if (path === "/intemore/edicao/edicao.css") {
    const gate = await exigirPedro(context.request, context.env);
    if (gate) return new Response("Acesso restrito.", { status: gate.status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
    return serveAsset(context, "/intemore/edicao/edicao.css", "text/css; charset=utf-8", "private, max-age=0, must-revalidate");
  }
  if (path === "/intemore/edicao/edicao.js") {
    const gate = await exigirPedro(context.request, context.env);
    if (gate) return new Response("Acesso restrito.", { status: gate.status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
    return serveAsset(context, "/intemore/edicao/edicao.js", "application/javascript; charset=utf-8", "private, max-age=0, must-revalidate");
  }

  if (path === "/intemore/edicoes") {
    const lista = await listarEdicoes(context.env.DB);
    return htmlResponse(listaEdicoesHtml(lista));
  }

  const pub = path.match(/^\/intemore\/edicoes\/([1-9][0-9]{0,4})$/);
  if (pub) {
    const row = await lerEdicao(context.env.DB, Number(pub[1]));
    if (!row || !row.html) return missing();
    return htmlResponse(row.html);
  }

  return missing();
}
