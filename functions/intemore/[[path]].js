import { intemoreKind, serveIntemore } from "../_lib/intemore.js";
import {
  exigirPedro,
  lerEdicao,
  listaEdicoesHtml,
  listarEdicoes,
  statusAcesso,
} from "../_lib/intemore-edicao.js";

function redirectTo(url, path, status = 302) {
  return Response.redirect(new URL(path, url.origin).toString(), status);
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

async function serveAsset(context, path, type, cache, fallback) {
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
    return redirectTo(url, fallback);
  }
  if (!assetRes || assetRes.status >= 400) return redirectTo(url, fallback);
  const headers = new Headers(assetRes.headers);
  headers.set("Content-Type", type);
  headers.set("Cache-Control", cache);
  headers.set("X-Content-Type-Options", "nosniff");
  if (context.request.method === "HEAD") return new Response(null, { status: 200, headers });
  return new Response(assetRes.body, { status: 200, headers });
}

export async function onRequest(context) {
  const method = context.request.method;
  const url = new URL(context.request.url);
  if (method !== "GET" && method !== "HEAD") {
    return redirectTo(url, "/intemore/");
  }

  const path = url.pathname.replace(/\/+$/, "") || "/";

  const kind = intemoreKind(url.pathname);
  if (kind) return serveIntemore(context, kind);

  if (path === "/intemore/edicao" || path === "/intemore/edicao/index.html") {
    const gate = await exigirPedro(context.request, context.env);
    if (gate) return gate;
    return serveAsset(
      context,
      "/intemore/edicao/index.html",
      "text/html; charset=utf-8",
      "private, max-age=0, must-revalidate",
      "/intemore/edicao/"
    );
  }
  if (path === "/intemore/edicao/edicao.css") {
    const gate = await exigirPedro(context.request, context.env);
    if (gate) {
      return new Response("Acesso restrito.", {
        status: statusAcesso(gate),
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
      });
    }
    return serveAsset(
      context,
      "/intemore/edicao/edicao.css",
      "text/css; charset=utf-8",
      "private, max-age=0, must-revalidate",
      "/intemore/edicao/"
    );
  }
  if (path === "/intemore/edicao/edicao.js") {
    const gate = await exigirPedro(context.request, context.env);
    if (gate) {
      return new Response("Acesso restrito.", {
        status: statusAcesso(gate),
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
      });
    }
    return serveAsset(
      context,
      "/intemore/edicao/edicao.js",
      "application/javascript; charset=utf-8",
      "private, max-age=0, must-revalidate",
      "/intemore/edicao/"
    );
  }

  if (path === "/intemore/edicoes") {
    let lista = [];
    try {
      lista = await listarEdicoes(context.env.DB);
    } catch {
      lista = [];
    }
    const aviso = url.searchParams.get("aviso")
      ? "Essa edição não está publicada. Veja a lista abaixo."
      : "";
    return htmlResponse(listaEdicoesHtml(lista, aviso));
  }

  const pub = path.match(/^\/intemore\/edicoes\/([^/]+)$/);
  if (pub) {
    const numero = Number(pub[1]);
    if (Number.isInteger(numero) && numero >= 1) {
      try {
        const row = await lerEdicao(context.env.DB, numero);
        if (row && row.html) {
          const { comFolhaA3 } = await import("../_lib/intemore-edicao.js");
          return htmlResponse(comFolhaA3(row.html));
        }
      } catch {
        /* cai na lista */
      }
    }
    return redirectTo(url, "/intemore/edicoes/?aviso=1");
  }

  const img = path.match(/^\/intemore\/img\/([^/]+)$/);
  if (img) {
    const { servirImagemIntemore } = await import("../_lib/intemore-imagem.js");
    return servirImagemIntemore(context, img[1]);
  }

  if (path.startsWith("/intemore/edicoes/")) return redirectTo(url, "/intemore/edicoes/?aviso=1");
  if (path.startsWith("/intemore/edicao/")) return redirectTo(url, "/intemore/edicao/");
  return redirectTo(url, "/intemore/");
}
