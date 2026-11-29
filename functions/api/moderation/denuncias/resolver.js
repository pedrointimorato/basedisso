// MOR-50: POST /api/moderation/denuncias/resolver
// Corpo: { tipo, id, status: "resolvida" | "descartada" | "aberta" (reabrir), nota?, acao?: "ocultar" | "apagar" }
// Age sobre todas as denúncias abertas do item (no escopo do ADM). "acao" usa as mesmas funções da moderação
// (lib/moderacao.js) e resolve as denúncias; nada é apagado automaticamente.
import { errorJson, isSameOrigin, json } from "../../../_lib/shared.js";
import { canModerate, getAdminContext } from "../../../_lib/admins.js";
import { sweepMedia } from "../../../_lib/midia.js";
import { NOTA_MAX, TIPOS, acoesPossiveis, carregarAlvo, limparTexto } from "../../../_lib/denuncias.js";
import {
  deleteCommentTree, deletePostFull, deleteProfilePost, removeProfileAscii, setCommentHidden, setPostHidden, setProfilePostHidden,
} from "../../../_lib/moderacao.js";
import { getPagina, gravarRevisao, wikiContext } from "../../../_lib/wiki.js";
import { syncAuraForTargetAuthor } from "../../../_lib/aura.js";

const NOTA_PADRAO = { ocultar: "Conteúdo ocultado.", apagar: "Conteúdo apagado." };

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!env.DB) return errorJson("Serviço indisponível.", 503);
  const ctx = await getAdminContext(request, env);
  if (!ctx.loggedIn) return errorJson("Não autorizado.", 401);
  if (!ctx.any) return errorJson("Apenas ADMs podem tratar denúncias.", 403);
  if (!isSameOrigin(request)) return errorJson("Origem não permitida.", 403);
  let data;
  try {
    data = await request.json();
  } catch {
    return errorJson("Pedido inválido.", 400);
  }
  const tipo = typeof data?.tipo === "string" ? data.tipo : "";
  const id = typeof data?.id === "string" ? data.id.trim() : "";
  const status = data?.status;
  const acao = data?.acao == null || data.acao === "" ? null : String(data.acao);
  if (!TIPOS.has(tipo) || !id) return errorJson("Item inválido.", 400);
  if (!["resolvida", "descartada", "aberta"].includes(status)) return errorJson("Status inválido.", 400);
  if (acao && !["ocultar", "apagar"].includes(acao)) return errorJson("Ação inválida.", 400);
  if (acao && status !== "resolvida") return errorJson("Ocultar ou apagar resolve a denúncia.", 400);
  if (data?.nota != null && typeof data.nota !== "string") return errorJson("Nota inválida.", 400);
  const nota = limparTexto(data?.nota, NOTA_MAX + 1);
  if (nota.length > NOTA_MAX) return errorJson(`A nota pode ter até ${NOTA_MAX} caracteres.`, 400);

  const abrir = status === "aberta";
  const alvoStatus = abrir ? "status <> 'aberta'" : "status = 'aberta'";
  const { results } = await env.DB.prepare(`SELECT id, community FROM denuncias WHERE target_type = ? AND target_id = ? AND ${alvoStatus}`).bind(tipo, id).all();
  const rows = results || [];
  if (!rows.length) return errorJson(abrir ? "Não há denúncias fechadas para este item." : "Não há denúncias abertas para este item.", 404);
  const community = rows[0].community || null;
  if (!canModerate(ctx, community)) return errorJson(community ? "Você não modera esta comunidade." : "Apenas ADMs do site tratam denúncias fora das comunidades.", 403);

  const alvo = await carregarAlvo(env.DB, tipo, id);
  if (alvo && ctx.user && alvo.ownerId === ctx.user.id) {
    return errorJson("A denúncia é sobre um conteúdo seu. Outro ADM precisa avaliá-la.", 403);
  }
  if (!abrir && !nota && status === "resolvida" && !acao) return errorJson("Escreva uma nota explicando como foi resolvida.", 400);

  let notaFinal = nota;
  let acaoFeita = null;
  if (acao) {
    if (!alvo || alvo.estado === "removido") return errorJson("O conteúdo já foi removido.", 400);
    if (!acoesPossiveis(ctx, tipo, alvo, community).includes(acao)) return errorJson("Esta ação não está disponível para este item.", 400);
    if (tipo === "post") {
      if (acao === "ocultar") await setPostHidden(env.DB, id, true);
      else {
        const post = await env.DB.prepare("SELECT id, community FROM posts WHERE id = ?").bind(id).first();
        if (!post) return errorJson("Postagem não encontrada.", 404);
        const comentarios = await deletePostFull(env.DB, post);
        if (comentarios.length) {
          await env.DB.prepare(
            `UPDATE denuncias SET status = 'resolvida', resolution_note = ?, action = 'apagar', resolved_by_id = ?, resolved_by_name = ?, resolved_at = ?
              WHERE target_type = 'comment' AND status = 'aberta' AND target_id IN (${comentarios.map(() => "?").join(",")})`
          ).bind("A postagem foi apagada.", ctx.user ? ctx.user.id : null, ctx.user ? ctx.user.username : "ADM", new Date().toISOString(), ...comentarios).run();
        }
        context.waitUntil(sweepMedia(env));
      }
    } else if (tipo === "comment") {
      if (acao === "ocultar") await setCommentHidden(env.DB, id, true);
      else {
        await deleteCommentTree(env.DB, id);
        context.waitUntil(sweepMedia(env));
      }
    } else if (tipo === "profile_post") {
      if (acao === "ocultar") await setProfilePostHidden(env.DB, id);
      else {
        await deleteProfilePost(env.DB, id);
        context.waitUntil(sweepMedia(env));
      }
    } else if (tipo === "profile_arte" || tipo === "profile_avatar") {
      const u = await env.DB.prepare("SELECT id FROM users WHERE username_lc = ?").bind(id).first();
      if (!u || !(await removeProfileAscii(env.DB, u.id, tipo === "profile_avatar" ? "avatar" : "arte"))) return errorJson("Já não há arte para remover.", 404);
    } else if (tipo === "wiki") {
      const w = await wikiContext(request, env);
      const p = await getPagina(env.DB, id);
      if (!p) return errorJson("Página não encontrada.", 404);
      if (!p.oculta) {
        const r = await gravarRevisao(env.DB, w, { ...p, oculta: 1 }, "ocultar", "Página ocultada (denúncia)", p.rev_id);
        if (r.conflito) return errorJson("A página mudou agora há pouco. Recarregue e tente de novo.", 409);
      }
    }
    acaoFeita = acao;
    if (!notaFinal) notaFinal = NOTA_PADRAO[acao];
  }

  const agora = new Date().toISOString();
  const por = ctx.user ? ctx.user.username : "ADM";
  let r;
  if (abrir) {
    r = await env.DB.prepare(
      `UPDATE OR IGNORE denuncias SET status = 'aberta', resolution_note = NULL, action = NULL, resolved_by_id = NULL, resolved_by_name = NULL, resolved_at = NULL
        WHERE target_type = ? AND target_id = ? AND status <> 'aberta'`
    ).bind(tipo, id).run();
  } else {
    r = await env.DB.prepare(
      `UPDATE denuncias SET status = ?, resolution_note = ?, action = ?, resolved_by_id = ?, resolved_by_name = ?, resolved_at = ?
        WHERE target_type = ? AND target_id = ? AND status = 'aberta'`
    ).bind(status, notaFinal || null, acaoFeita, ctx.user ? ctx.user.id : null, por, agora, tipo, id).run();
  }
  await syncAuraForTargetAuthor(env.DB, tipo, id);
  return json({ ok: true, status, acao: acaoFeita, atualizadas: (r.meta && r.meta.changes) || 0 });
}
