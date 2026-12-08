// b/rf: postagens novas do r/reclamacoesfuteis, enviadas pelo app Devvit "subdados" (Reddit Developer Platform).
// O app assina cada envio com HMAC-SHA256 (segredo RF_WEBHOOK_SECRET, guardado no Cloudflare Pages e no Devvit).
// Cada postagem do Reddit vira UMA postagem normal da b/rf (comentários e votos como qualquer outra),
// com autor RFbot e um selo "via r/reclamacoesfuteis" + link para o original.
import { hmacHex, safeEqual } from "./shared.js";
import { imageUrl } from "./imagens.js";

export const RF_SLUG = "rf";
export const RF_SUBREDDIT = "reclamacoesfuteis";
export const RF_BOT_USER_ID = "d590f7e7-2841-4763-b85c-759240035229";
export const RF_BOT_NAME = "RFbot";
export const RF_IP_HASH = "reddit:subdados";
export const RF_MAX_SKEW_SEC = 300;
export const RF_MAX_BYTES = 64 * 1024;

const REDDIT_ID_RE = /^t3_[a-z0-9]{1,16}$/;
const AUTHOR_RE = /^[A-Za-z0-9_-]{1,32}$/;

// Assinatura: hex(HMAC_SHA256(segredo, `${timestamp}.${corpo cru}`)), cabeçalhos X-RF-Timestamp e X-RF-Signature.
export async function verifySignature(secret, timestamp, signature, rawBody, nowSec = Math.floor(Date.now() / 1000)) {
  if (!secret || !timestamp || !signature) return false;
  if (!/^\d{9,11}$/.test(String(timestamp))) return false;
  if (Math.abs(nowSec - Number(timestamp)) > RF_MAX_SKEW_SEC) return false;
  const sig = String(signature).replace(/^sha256=/i, "").toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(sig)) return false;
  const expected = await hmacHex(secret, `${timestamp}.${rawBody}`);
  return safeEqual(expected, sig);
}

export function normalizeRedditId(raw) {
  let s = String(raw ?? "").trim().toLowerCase();
  if (s && !s.startsWith("t3_")) s = "t3_" + s;
  return REDDIT_ID_RE.test(s) ? s : null;
}

export function normalizeAuthor(raw) {
  const s = String(raw ?? "").trim().replace(/^\/?u\//i, "");
  return AUTHOR_RE.test(s) ? s : null;
}

// Só aceita links do próprio r/reclamacoesfuteis no reddit.com (o que vai para o botão "ver no Reddit").
export function normalizePermalink(raw, redditId) {
  let s = String(raw ?? "").trim();
  if (!s) return null;
  if (s.startsWith("/")) s = "https://www.reddit.com" + s;
  let u;
  try { u = new URL(s); } catch { return null; }
  const host = u.hostname.toLowerCase();
  if (u.protocol !== "https:" || !(host === "reddit.com" || host.endsWith(".reddit.com"))) return null;
  const m = u.pathname.match(/^\/r\/([A-Za-z0-9_]+)\/comments\/([a-z0-9]+)(?:\/|$)/i);
  if (!m || m[1].toLowerCase() !== RF_SUBREDDIT) return null;
  if (redditId && "t3_" + m[2].toLowerCase() !== redditId) return null;
  return `https://www.reddit.com${u.pathname}`;
}

// Imagens: só i.redd.it / preview.redd.it / i.imgur.com etc. aceitas pelo mesmo filtro das imagens por link do site.
// Ficam no Reddit (hotlink com referrerpolicy=no-referrer), não são copiadas para o R2.
export function cleanImages(list, max = 4) {
  const out = [];
  for (const raw of Array.isArray(list) ? list : []) {
    if (out.length >= max) break;
    let s = String(raw ?? "").trim().replace(/&amp;/g, "&");
    let img = imageUrl(s);
    if (!img) {
      try {
        const u = new URL(s);
        if (u.protocol === "https:" && u.hostname.toLowerCase() === "preview.redd.it") img = u.href;
      } catch { /* ignora */ }
    }
    if (img && !out.includes(img)) out.push(img);
  }
  return out;
}

// Junta às postagens { reddit: { sub, autor, permalink } } quando vieram do Reddit. Sem a tabela (antes da migração), não faz nada.
export async function attachReddit(db, posts) {
  const list = (posts || []).filter((p) => p && p.id && (!p.community || p.community === RF_SLUG));
  if (!db || !list.length) return;
  try {
    const ids = list.map((p) => p.id);
    const out = new Map();
    for (let i = 0; i < ids.length; i += 90) {
      const chunk = ids.slice(i, i + 90);
      const { results } = await db
        .prepare(`SELECT post_id, subreddit, reddit_author, permalink FROM reddit_imports WHERE post_id IN (${chunk.map(() => "?").join(",")})`)
        .bind(...chunk)
        .all();
      for (const r of results || []) out.set(r.post_id, r);
    }
    for (const p of list) {
      const r = out.get(p.id);
      if (r) p.reddit = { sub: r.subreddit, autor: r.reddit_author || null, permalink: r.permalink };
    }
  } catch {
    /* tabela ainda não existe: segue sem selo */
  }
}
