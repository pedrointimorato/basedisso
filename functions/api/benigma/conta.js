// GET /api/benigma/conta — usado pela página da Benigma servida no próprio basedisso.com (mesma origem).
// Com sessão válida: { conta: true, usuario, passe, expiraEm }. Sem sessão: { conta: false }.
import { emitirPasse, jsonResp, sessao } from "../../_lib/benigma-conta.js";
import { isSameOrigin } from "../../_lib/shared.js";

export async function onRequestGet({ request, env }) {
  if (!isSameOrigin(request)) return jsonResp({ erro: "Origem não permitida." }, 403);
  const user = await sessao(request, env);
  if (!user) return jsonResp({ conta: false });
  if (!env.BENIGMA_CONTA_SEGREDO) return jsonResp({ conta: false, erro: "Confirmação de conta não configurada." }, 503);
  const p = await emitirPasse(user, env.BENIGMA_CONTA_SEGREDO);
  return jsonResp({ conta: true, usuario: p.usuario, passe: p.passe, expiraEm: p.expiraEm });
}
