import { json } from "../../_lib/shared.js";
import { HOLD_MS, PRICE_BRL, primordialProgresso, reservasAbertas } from "../../_lib/reservas.js";

export async function onRequestGet(context) {
  const { env } = context;
  const progresso = await primordialProgresso(env.DB);
  return json({
    aberto: reservasAbertas(env),
    preco: PRICE_BRL,
    moeda: "BRL",
    hold_minutos: Math.round(HOLD_MS / 60000),
    meta: progresso.meta,
    ocupados: progresso.ocupados,
    restantes: progresso.restantes,
    cheia: progresso.cheia,
  });
}
