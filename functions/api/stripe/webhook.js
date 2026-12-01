import { json } from "../../_lib/shared.js";
import { confirmBoxContribution } from "../../_lib/caixas.js";
import { verifyStripeSignature } from "../../_lib/stripe.js";

export async function onRequestGet() {
  return json({ ok: true });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const secret = String(env?.STRIPE_WEBHOOK_SECRET || "").trim();
  if (!secret) return json({ ok: false, erro: "webhook not configured" }, 503);
  let raw;
  try {
    raw = await request.text();
  } catch {
    return json({ ok: false, erro: "invalid payload" }, 400);
  }
  const sig = request.headers.get("Stripe-Signature") || request.headers.get("stripe-signature") || "";
  const verified = await verifyStripeSignature(raw, sig, secret);
  if (!verified.ok) return json({ ok: false, erro: "invalid signature" }, 401);

  let event;
  try {
    event = JSON.parse(raw);
  } catch {
    return json({ ok: false, erro: "invalid payload" }, 400);
  }
  const type = String(event.type || "");
  const obj = (event.data && event.data.object) || {};
  const contributionId =
    (obj.metadata && obj.metadata.contribution_id) ||
    obj.client_reference_id ||
    null;
  if (!contributionId) return json({ ok: true, ignored: true, reason: "no_contribution" }, 200);
  if (!env.DB) return json({ ok: false, erro: "db" }, 503);

  const row = await env.DB.prepare("SELECT * FROM collective_contributions WHERE id = ?")
    .bind(String(contributionId))
    .first();
  if (!row) return json({ ok: true, ignored: true, reason: "unknown_reference" }, 200);

  const sessionId = obj.object === "checkout.session" ? obj.id : null;
  const paymentStatus = String(obj.payment_status || "").toLowerCase();
  const currency = String(obj.currency || "usd").toLowerCase();
  const amountTotal = Number(obj.amount_total);

  if (type === "checkout.session.completed" || type === "checkout.session.async_payment_succeeded") {
    if (paymentStatus && paymentStatus !== "paid") {
      return json({ ok: true, ignored: true, reason: "not_paid_yet", payment_status: paymentStatus }, 200);
    }
    if (currency && currency !== "usd") return json({ ok: true, ignored: true, reason: "currency" }, 200);
    if (Number.isFinite(amountTotal) && amountTotal + 0.001 < Number(row.amount_cents)) {
      return json({ ok: true, ignored: true, reason: "amount" }, 200);
    }
    const out = await confirmBoxContribution(env.DB, row.id, { paymentId: sessionId || row.mp_payment_id });
    return json({ ok: true, caixa: true, idempotent: Boolean(out.idempotent) }, 200);
  }

  if (type === "checkout.session.expired") {
    await env.DB.prepare("UPDATE collective_contributions SET status = 'expired' WHERE id = ? AND status = 'pending'")
      .bind(row.id)
      .run();
    return json({ ok: true, expired: true }, 200);
  }

  if (type === "checkout.session.async_payment_failed") {
    await env.DB.prepare("UPDATE collective_contributions SET status = 'failed' WHERE id = ? AND status = 'pending'")
      .bind(row.id)
      .run();
    return json({ ok: true, failed: true }, 200);
  }

  return json({ ok: true, ignored: true, type }, 200);
}

