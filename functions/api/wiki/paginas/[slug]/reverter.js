// POST /api/wiki/paginas/<slug>/reverter { rev } -> volta a página ao conteúdo de uma versão antiga (nova revisão). Só ADM.
import { json, errorJson } from "../../../../_lib/shared.js";
import { recordAccess } from "../../../../_lib/access-log.js";
import { guarda, lerJson, limitar, getPagina, getRevisao, gravarRevisao, SLUG_RE, REV_RE } from "../../../../_lib/wiki.js";
import { isIntlHost } from "../../../../_lib/intl.js";
import { getRevisaoEn, gravarRevisaoEn, overlayPagina } from "../../../../_lib/wiki-i18n.js";

export async function onRequestPost(context) {
  const { request, env, params } = context;
  const g = await guarda(request, env, "adm");
  if (g.resp) return g.resp;
  const slug = String(params.slug || "").toLowerCase();
  if (!SLUG_RE.test(slug)) return errorJson("Página não encontrada.", 404);
  const b = await lerJson(request);
  if (!b || !REV_RE.test(String(b.rev || ""))) return errorJson("Pedido inválido.", 400);
  const raw = await getPagina(env.DB, slug);
  if (!raw) return errorJson("Página não encontrada.", 404);
  const intl = isIntlHost(request);
  const p = intl ? await overlayPagina(env.DB, raw, "en") : raw;
  const rev = intl ? await getRevisaoEn(env.DB, slug, String(b.rev)) : await getRevisao(env.DB, slug, String(b.rev));
  if (!rev) return errorJson("Versão não encontrada.", 404);
  if (rev.id === p.rev_id) return errorJson("Essa já é a versão atual.", 400);
  if (await limitar(env.DB, g.w, "wiki_edit", 30, 3600000)) return errorJson("Limite de edições por hora atingido. Tente mais tarde.", 429);
  const novo = { ...p, titulo: rev.titulo, nav: rev.nav, grupo: rev.grupo, resumo: rev.resumo, ordem: rev.ordem, corpo: rev.corpo };
  const r = intl
    ? await gravarRevisaoEn(env.DB, g.w, novo, "reversao", `Reverted to the version of ${rev.criado_em.slice(0, 16).replace("T", " ")} UTC (${String(rev.autor_nome).slice(0, 30)})`, p.i18n_missing ? null : p.rev_id)
    : await gravarRevisao(env.DB, g.w, novo, "reversao", `Revertida para a versão de ${rev.criado_em.slice(0, 16).replace("T", " ")} UTC (${String(rev.autor_nome).slice(0, 30)})`, p.rev_id);
  if (r.conflito) return json({ erro: "A página mudou agora há pouco. Recarregue e tente de novo.", conflito: true }, 409);
  recordAccess(context, { userId: g.w.autorId, action: intl ? "wiki_edit_en" : "wiki_edit", itemType: "wiki", itemId: slug });
  return json({ ok: true, rev_id: r.id, url: slug === "index" ? "/wiki/" : `/wiki/${slug}/`, lang: intl ? "en" : "pt" });
}
