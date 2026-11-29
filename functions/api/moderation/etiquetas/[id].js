// PATCH /api/moderation/etiquetas/<id>  { nome?, cor?, descricao?, ativa?, ordem? }
// Etiquetas não são apagadas: desative (some dos seletores e dos itens; volta se reativar).
import { errorJson, isSameOrigin, json } from "../../../_lib/shared.js";
import { cleanTagColor, cleanTagDesc, cleanTagName, slugifyTag } from "../../../_lib/etiquetas.js";
import { authorsOfTag, cleanBonus, cleanMult } from "../../../_lib/painel-mod.js";
import { recomputeUsersAura } from "../../../_lib/aura.js";
import { authzTags, canManageScope, modTag, rateTagDef } from "../../../_lib/etiquetas-adm.js";

export async function onRequestPatch(context) {
  const { request, env, params } = context;
  if (!isSameOrigin(request)) return errorJson("Origem não permitida.", 403);
  const a = await authzTags(request, env);
  if (a.res) return a.res;
  const ctx = a.ctx;
  const id = String(params.id || "");
  const row = await env.DB.prepare("SELECT * FROM tags WHERE id = ?").bind(id).first();
  if (!row) return errorJson("Etiqueta não encontrada.", 404);
  if (!canManageScope(ctx, row.scope)) return errorJson(row.scope === "site" ? "Só ADMs do site mudam etiquetas do site." : "Você não modera esta b/.", 403);
  let data;
  try { data = await request.json(); } catch { return errorJson("Pedido inválido.", 400); }
  const set = {};
  if (data && "nome" in data) {
    const name = cleanTagName(data.nome);
    if (name === false) return errorJson("Nome longo demais (máx. 24).", 400);
    if (!name) return errorJson("Dê um nome à etiqueta.", 400);
    const slug = slugifyTag(name);
    if (!slug) return errorJson("Use letras ou números no nome.", 400);
    if (slug !== row.slug) {
      const dup = await env.DB.prepare("SELECT scope FROM tags WHERE slug = ? AND id <> ? AND (scope = ? OR scope = 'site' OR ? = 'site')").bind(slug, id, row.scope, row.scope).first();
      if (dup) return errorJson("Já existe uma etiqueta com esse nome.", 409);
    }
    set.name = name; set.slug = slug;
  }
  if (data && "cor" in data) { const c = cleanTagColor(data.cor); if (c == null) return errorJson("Cor inválida.", 400); set.color = c; }
  if (data && "descricao" in data) { const d = cleanTagDesc(data.descricao); if (d === false) return errorJson("Descrição longa demais (máx. 120).", 400); set.description = d || null; }
  if (data && "ativa" in data) set.active = data.ativa ? 1 : 0;
  if (data && "ordem" in data) { const o = Number(data.ordem); if (!Number.isInteger(o) || o < 0 || o > 100000) return errorJson("Ordem inválida.", 400); set.position = o; }
  if (data && ("anula" in data || "aura_mult" in data || "aura_bonus" in data || "somente_mods" in data)) {
    const anula = data.anula != null ? Boolean(data.anula) : (data.aura_mult != null && Number(data.aura_mult) === 0);
    if (anula) { set.anula = 1; set.aura_mult = 0; set.aura_bonus = 0; }
    else {
      set.anula = 0;
      if ("aura_mult" in data) {
        const m = cleanMult(data.aura_mult);
        if (m == null) return errorJson("Multiplicador de aura inválido (0 a 5).", 400);
        set.aura_mult = m;
        if (m === 0) { set.anula = 1; set.aura_bonus = 0; }
      }
      if ("aura_bonus" in data && set.anula !== 1) {
        const b = cleanBonus(data.aura_bonus);
        if (b == null) return errorJson("Bônus de aura inválido (−25 a 25).", 400);
        set.aura_bonus = b;
      }
    }
    if ("somente_mods" in data) set.mod_only = data.somente_mods ? 1 : 0;
  }
  const keys = Object.keys(set);
  if (!keys.length) return errorJson("Nada para mudar.", 400);
  const lim = await rateTagDef(env, ctx);
  if (lim) return lim;
  set.updated_at = new Date().toISOString();
  const ks = Object.keys(set);
  await env.DB.prepare(`UPDATE tags SET ${ks.map((k) => k + " = ?").join(", ")} WHERE id = ?`).bind(...ks.map((k) => set[k]), id).run();
  const out = await env.DB.prepare("SELECT t.*, (SELECT COUNT(*) FROM item_tags it WHERE it.tag_id = t.id) AS usos FROM tags t WHERE t.id = ?").bind(id).first();
  if ("aura_mult" in set || "aura_bonus" in set || "anula" in set) {
    const uids = await authorsOfTag(env.DB, id);
    await recomputeUsersAura(env.DB, uids);
  }
  return json({ ok: true, etiqueta: modTag(out) });
}
