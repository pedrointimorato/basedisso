// Benigma — confirmação de conta do basedisso para o banco de chaves online (intimorato.dev/data).
// O cookie de sessão bd_sess é HttpOnly e só vale em basedisso.com; ele nunca vai para intimorato.dev.
// Aqui o basedisso confere a sessão e emite um passe curto (10 minutos), assinado com o segredo
// BENIGMA_CONTA_SEGREDO, que também fica configurado no servidor de chaves. O passe leva só o id
// interno da conta, o emissor, o destino e a validade. Não leva senha, cookie nem nome de usuário.
import { getSessionUser } from "./auth.js";

export const PASSE_TTL_SEC = 10 * 60;
const enc = new TextEncoder();

function b64url(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function emitirPasse(user, secret) {
  const now = Math.floor(Date.now() / 1000);
  const payload = { iss: "basedisso.com", aud: "intimorato.dev/data", sub: String(user.id), iat: now, exp: now + PASSE_TTL_SEC };
  const body = "bdc1." + b64url(enc.encode(JSON.stringify(payload)));
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(body)));
  return { passe: body + "." + b64url(sig), expiraEm: payload.exp, usuario: user.username };
}

export async function sessao(request, env) {
  try { return await getSessionUser(request, env); } catch (e) { return null; }
}

export function jsonResp(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" },
  });
}
