// POST /api/wiki/paginas/<slug>/trancar { trancada: true|false } -> tranca ou destranca a página (só ADM).
import { json, errorJson } from "../../../../_lib/shared.js";
import { guarda, lerJson, limitar, getPagina, gravarRevisao, paginaTrancada, SLUG_RE } from "../../../../_lib/wiki.js";

export async function onRequestPost({ request, env, params }) {
  const g = await guarda(request, env, "adm");
  if (g.resp) return g.resp;
  const slug = String(params.slug || "").toLowerCase();
  if (!SLUG_RE.test(slug)) return errorJson("Página não encontrada.", 404);
  const b = await lerJson(request);
  if (!b || typeof b.trancada !== "boolean") return errorJson("Pedido inválido.", 400);
  const p = await getPagina(env.DB, slug);
  if (!p) return errorJson("Página não encontrada.", 404);
  if (paginaTrancada(p) === b.trancada) return errorJson(b.trancada ? "A página já está trancada." : "A página já está destrancada.", 400);
  if (await limitar(env.DB, g.w, "wiki_edit", 30, 3600000)) return errorJson("Limite de edições por hora atingido. Tente mais tarde.", 429);
  const agora = new Date().toISOString();
  const novo = b.trancada
    ? { ...p, trancada: 1, trancada_por: g.w.autorId, trancada_por_nome: g.w.autor || "ADM", trancada_em: agora }
    : { ...p, trancada: 0, trancada_por: null, trancada_por_nome: null, trancada_em: null };
  const r = await gravarRevisao(env.DB, g.w, novo, b.trancada ? "trancar" : "destrancar", b.trancada ? "Página trancada" : "Página destrancada", p.rev_id);
  if (r.conflito) return json({ erro: "A página mudou agora há pouco. Recarregue e tente de novo.", conflito: true }, 409);
  return json({ ok: true, trancada: b.trancada });
}
