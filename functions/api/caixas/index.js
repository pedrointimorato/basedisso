import { errorJson, json } from "../../_lib/shared.js";
import { tiersPayload } from "../../_lib/caixas.js";
import { isIntlHost } from "../../_lib/intl.js";

export async function onRequestGet(context) {
  const { env, request } = context;
  if (!env.DB) return errorJson("Serviço indisponível.", 503);
  const caixas = await tiersPayload(env.DB, { admin: false });
  const intl = isIntlHost(request);
  return json({ ok: true, agora: new Date().toISOString(), pagamento: intl ? "stripe" : "pix", moeda: intl ? "USD" : "BRL", caixas });
}
