// Imagens da oficina do Intêmore. Usa o binding R2 MEDIA quando ele existe.
// Sem o binding, o editor guarda a imagem como data URL na própria edição.

const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webp|jpg|png)$/;
const MAX_BYTES = 1500000;

function json(data, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

function bytesFromDataUrl(dataUrl) {
  const m = String(dataUrl || "").match(/^data:(image\/(?:webp|jpeg|jpg|png));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!m) return null;
  const bin = atob(m[2].replace(/\s+/g, ""));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return { mime: m[1].toLowerCase() === "image/jpg" ? "image/jpeg" : m[1].toLowerCase(), bytes: out };
}

function tipoReal(bytes) {
  if (bytes.length >= 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) {
    return { mime: "image/webp", ext: "webp" };
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { mime: "image/png", ext: "png" };
  }
  return null;
}

export async function enviarImagemIntemore(context) {
  const { request, env } = context;
  if (request.method !== "POST") return json({ erro: "Método não permitido." }, 405);
  const { isSameOrigin } = await import("./shared.js");
  const { exigirPedroApi } = await import("./intemore-edicao.js");
  if (!isSameOrigin(request)) return json({ erro: "Origem não permitida." }, 403);
  const gate = await exigirPedroApi(request, env);
  if (gate) return gate;

  if (!env.MEDIA) return json({ fallback: true, motivo: "Sem bucket R2 neste ambiente." });

  let data;
  try {
    data = await request.json();
  } catch {
    return json({ erro: "Pedido inválido." }, 400);
  }
  const parsed = bytesFromDataUrl(data && data.data);
  if (!parsed) return json({ erro: "Envie uma imagem WebP, JPEG ou PNG." }, 400);
  if (parsed.bytes.length > MAX_BYTES) return json({ erro: "Imagem grande demais depois da compressão." }, 400);
  const tipo = tipoReal(parsed.bytes);
  if (!tipo) return json({ erro: "Arquivo de imagem inválido." }, 400);

  const id = crypto.randomUUID() + "." + tipo.ext;
  await env.MEDIA.put("intemore/" + id, parsed.bytes, { httpMetadata: { contentType: tipo.mime } });
  return json({ ok: true, url: "/intemore/img/" + id });
}

const PLACEHOLDER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180" role="img" aria-label="Imagem indisponível">
  <rect width="320" height="180" fill="#f5f2ea"/>
  <rect x="10" y="10" width="300" height="160" fill="none" stroke="#181512" stroke-width="1"/>
  <text x="160" y="96" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="18" fill="#181512">Imagem indisponível</text>
</svg>`;

function placeholderImagem() {
  return new Response(PLACEHOLDER_SVG, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function servirImagemIntemore(context, id) {
  const nome = String(id || "");
  if (!ID_RE.test(nome) || !context.env.MEDIA) return placeholderImagem();
  const obj = await context.env.MEDIA.get("intemore/" + nome);
  if (!obj) return placeholderImagem();
  const headers = new Headers();
  headers.set("Content-Type", nome.endsWith(".webp") ? "image/webp" : nome.endsWith(".png") ? "image/png" : "image/jpeg");
  headers.set("Cache-Control", "public, max-age=86400");
  headers.set("X-Content-Type-Options", "nosniff");
  if (obj.httpEtag) headers.set("ETag", obj.httpEtag);
  return new Response(obj.body, { status: 200, headers });
}
