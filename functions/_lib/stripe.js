// Stripe Checkout for basediss.com contribution boxes. basedisso.com keeps Pix/Mercado Pago.
export const STRIPE_CURRENCY = "usd";
export const STRIPE_HOLD_SEC = 36 * 60; // Checkout minimum is 30 minutes; give a little slack.
const STRIPE_API = "https://api.stripe.com/v1";

export function stripeConfigured(env) {
  const k = String(env?.STRIPE_SECRET_KEY || "").trim();
  return k.startsWith("sk_");
}

export function usd(cents, { short = false } = {}) {
  const n = Number(cents || 0) / 100;
  if (short && Number.isInteger(n)) return "$" + n.toLocaleString("en-US");
  return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function flatten(params, prefix, out) {
  out = out || new URLSearchParams();
  if (params == null) return out;
  if (Array.isArray(params)) {
    params.forEach((v, i) => flatten(v, `${prefix}[${i}]`, out));
    return out;
  }
  if (typeof params === "object") {
    for (const [k, v] of Object.entries(params)) {
      flatten(v, prefix ? `${prefix}[${k}]` : k, out);
    }
    return out;
  }
  if (typeof params === "boolean") out.append(prefix, params ? "true" : "false");
  else out.append(prefix, String(params));
  return out;
}

export async function stripeRequest(env, method, path, params) {
  if (!stripeConfigured(env)) {
    const e = new Error("stripe_unconfigured");
    e.public = "Card payments are not available yet.";
    throw e;
  }
  const url = path.startsWith("http") ? path : `${STRIPE_API}${path}`;
  const headers = { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}` };
  let body;
  if (method !== "GET" && method !== "HEAD" && params) {
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    body = flatten(params).toString();
  }
  const res = await fetch(url, { method, headers, body });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const e = new Error("stripe_error");
    e.status = res.status;
    e.public = "Could not start the card payment. Try again in a moment.";
    throw e;
  }
  return data;
}

export async function createCheckoutSession(env, { contributionId, amountCents, email, origin, tierLabel, expiresAtMs }) {
  const originClean = String(origin || "https://basediss.com").replace(/\/+$/, "");
  const success = `${originClean}/cadastro/?caixa_id=${encodeURIComponent(contributionId)}&caixa_session={CHECKOUT_SESSION_ID}#caixas`;
  const cancel = `${originClean}/cadastro/?caixa_id=${encodeURIComponent(contributionId)}&caixa_cancel=1#caixas`;
  const expSec = Math.max(
    Math.floor(Date.now() / 1000) + STRIPE_HOLD_SEC,
    Math.floor((expiresAtMs || Date.now()) / 1000)
  );
  const name = `Basediss · Collective box ${usd(amountCents, { short: false })}`;
  const desc = tierLabel ? `Contribution to the ${tierLabel} access box` : "Contribution to a shared access box";
  const session = await stripeRequest(env, "POST", "/checkout/sessions", {
    mode: "payment",
    success_url: success,
    cancel_url: cancel,
    customer_email: email,
    client_reference_id: contributionId,
    expires_at: expSec,
    locale: "en",
    billing_address_collection: "auto",
    automatic_payment_methods: { enabled: true },
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: STRIPE_CURRENCY,
          unit_amount: amountCents,
          product_data: { name, description: desc },
        },
      },
    ],
    metadata: {
      contribution_id: contributionId,
      site: "basediss",
    },
    payment_intent_data: {
      metadata: { contribution_id: contributionId, site: "basediss" },
    },
  });
  return session;
}

function hexOf(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqual(a, b) {
  const x = String(a || "");
  const y = String(b || "");
  if (x.length !== y.length) return false;
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return d === 0;
}

export async function verifyStripeSignature(rawBody, sigHeader, secret, { toleranceSec = 300 } = {}) {
  const sec = String(secret || "").trim();
  const header = String(sigHeader || "");
  if (!sec || !header) return { ok: false, reason: "missing" };
  const bags = {};
  for (const part of header.split(",")) {
    const i = part.indexOf("=");
    if (i <= 0) continue;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    if (!bags[k]) bags[k] = [];
    bags[k].push(v);
  }
  const t = bags.t && bags.t[0];
  const v1 = bags.v1 || [];
  const ts = Number(t);
  if (!t || !v1.length || !Number.isFinite(ts)) return { ok: false, reason: "malformed" };
  if (Math.abs(Date.now() / 1000 - ts) > toleranceSec) return { ok: false, reason: "timestamp" };
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(sec),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${rawBody}`));
  const hex = hexOf(mac);
  if (!v1.some((v) => timingSafeEqual(v, hex))) return { ok: false, reason: "bad_sig" };
  return { ok: true };
}

export function isStripePaymentId(id) {
  const s = String(id || "");
  return s.startsWith("cs_") || s.startsWith("pi_") || s.startsWith("stripe:");
}
