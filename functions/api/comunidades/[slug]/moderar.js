// GET/POST /api/comunidades/:slug/moderar — painel de moderação da b/.
import { errorJson, isSameOrigin, json } from "../../../_lib/shared.js";
import { canModerate, findUserByRef, getAdminContext, listCommunityAdmins } from "../../../_lib/admins.js";
import { cleanCardInput, getCommunityDb } from "../../../_lib/comunidades.js";
import {
  BLACKLIST_MAX, BLACKLIST_PHRASE_MAX, canAccessPanel, canAppointMods, cleanBonus, cleanMult,
  flairSettings, isCommunityOwner, loadBlacklist, listModLog, writeModLog, authorsOfTag,
} from "../../../_lib/painel-mod.js";
import { TAGS_MAX_SCOPE, cleanTagColor, cleanTagDesc, cleanTagName, slugifyTag } from "../../../_lib/etiquetas.js";
import { modTag } from "../../../_lib/etiquetas-adm.js";
import { recomputeUsersAura } from "../../../_lib/aura.js";

async function gate(context, write) {
  const { request, env, params } = context;
  if (!env.DB) return { res: errorJson("Serviço indisponível.", 503) };
  const community = await getCommunityDb(env.DB, params.slug);
  if (!community) return { res: errorJson("Comunidade não encontrada.", 404) };
  const ctx = await getAdminContext(request, env);
  if (!ctx.loggedIn) return { res: errorJson("Entre na sua conta.", 401) };
  if (!canAccessPanel(ctx, community)) return { res: errorJson("Você não modera esta comunidade.", 403) };
  if (write && !isSameOrigin(request)) return { res: errorJson("Origem não permitida.", 403) };
  return { env, community, ctx, slug: community.slug };
}

async function listFlairs(db, slug) {
  try {
    const { results } = await db.prepare(
      `SELECT t.*, (SELECT COUNT(*) FROM item_tags it WHERE it.tag_id = t.id) AS usos
         FROM tags t WHERE t.scope = ? ORDER BY t.position, t.name`
    ).bind(slug).all();
    return (results || []).map(modTag);
  } catch {
    return [];
  }
}

async function modsOf(db, community) {
  const all = await listCommunityAdmins(db);
  const list = all[community.slug] || [];
  const ownerId = community.created_by || null;
  let ownerName = null;
  if (ownerId) {
    const u = await db.prepare("SELECT id, username FROM users WHERE id = ?").bind(ownerId).first();
    ownerName = u ? u.username : null;
  }
  const mods = list.map((u) => ({
    username: u.username,
    is_dono: Boolean(ownerName && u.username && u.username.toLowerCase() === ownerName.toLowerCase()),
  }));
  if (ownerName && !mods.some((m) => m.is_dono)) mods.unshift({ username: ownerName, is_dono: true });
  return { dono: ownerName, dono_id: ownerId, moderadores: mods };
}

async function payload(db, community, ctx) {
  const fl = flairSettings(community);
  const mods = await modsOf(db, community);
  return {
    comunidade: {
      slug: community.slug,
      nome: community.name,
      subtitle: community.subtitle || "",
      regras: community.sidebar_text || "",
      flairs_posts: fl.flairs_posts,
      flairs_comments: fl.flairs_comments,
    },
    eu: {
      username: ctx.user ? ctx.user.username : "ADM",
      dono: isCommunityOwner(community, ctx.user),
      site: Boolean(ctx.site),
      pode_nomear: canAppointMods(ctx, community),
    },
    etiquetas: await listFlairs(db, community.slug),
    max_etiquetas: TAGS_MAX_SCOPE,
    lista_proibida: await loadBlacklist(db, community.slug),
    max_lista: BLACKLIST_MAX,
    ...mods,
    registro: await listModLog(db, community.slug, 40),
  };
}

export async function onRequestGet(context) {
  const g = await gate(context, false);
  if (g.res) return g.res;
  return json(await payload(g.env.DB, g.community, g.ctx), 200, { "Cache-Control": "no-store" });
}

export async function onRequestPost(context) {
  const g = await gate(context, true);
  if (g.res) return g.res;
  const { env, community, ctx, slug } = g;
  let data;
  try { data = await requestJson(context.request); } catch { return errorJson("Pedido inválido.", 400); }
  const acao = String(data?.acao || "");
  const db = env.DB;

  if (acao === "ajustes") {
    const sets = [];
    const binds = [];
    if ("flairs_posts" in data) { sets.push("flairs_posts = ?"); binds.push(data.flairs_posts ? 1 : 0); }
    if ("flairs_comments" in data) { sets.push("flairs_comments = ?"); binds.push(data.flairs_comments ? 1 : 0); }
    if ("nome" in data || "subtitle" in data || "regras" in data) {
      const c = cleanCardInput({
        title: data.nome != null ? data.nome : community.name,
        subtitle: data.subtitle != null ? data.subtitle : (community.subtitle || ""),
        body: data.regras != null ? data.regras : (community.sidebar_text || ""),
      });
      if (c.erro) return errorJson(c.erro, 400);
      if (c.title.length < 2) return errorJson("O nome precisa ter ao menos 2 caracteres.", 400);
      sets.push("name = ?", "subtitle = ?", "sidebar_text = ?");
      binds.push(c.title, c.subtitle, c.body);
    }
    if (!sets.length) return errorJson("Nada para mudar.", 400);
    binds.push(slug);
    await db.prepare(`UPDATE communities SET ${sets.join(", ")} WHERE slug = ?`).bind(...binds).run();
    await writeModLog(db, { slug, ctx, action: "ajustes", detail: summarizeAjustes(data) });
  } else if (acao === "etiqueta_criar") {
    const made = await createFlair(db, slug, ctx, data);
    if (made.erro) return errorJson(made.erro, made.status || 400);
    await writeModLog(db, { slug, ctx, action: "etiqueta_criar", detail: made.etiqueta.nome });
  } else if (acao === "etiqueta_editar") {
    const ed = await editFlair(db, slug, ctx, data);
    if (ed.erro) return errorJson(ed.erro, ed.status || 400);
    if (ed.recompute) await recomputeUsersAura(db, await authorsOfTag(db, ed.id));
    await writeModLog(db, { slug, ctx, action: "etiqueta_editar", detail: ed.nome });
  } else if (acao === "etiqueta_apagar") {
    const id = String(data?.id || "");
    const row = await db.prepare("SELECT * FROM tags WHERE id = ? AND scope = ?").bind(id, slug).first();
    if (!row) return errorJson("Etiqueta não encontrada.", 404);
    const uids = await authorsOfTag(db, id);
    await db.prepare("DELETE FROM item_tags WHERE tag_id = ?").bind(id).run();
    await db.prepare("DELETE FROM tags WHERE id = ?").bind(id).run();
    await recomputeUsersAura(db, uids);
    await writeModLog(db, { slug, ctx, action: "etiqueta_apagar", detail: row.name });
  } else if (acao === "lista_add") {
    const phrase = String(data?.frase || data?.phrase || "").replace(/\s+/g, " ").trim();
    if (!phrase) return errorJson("Informe a palavra ou expressão.", 400);
    if ([...phrase].length > BLACKLIST_PHRASE_MAX) return errorJson(`A expressão pode ter até ${BLACKLIST_PHRASE_MAX} caracteres.`, 400);
    const n = await db.prepare("SELECT COUNT(*) AS n FROM community_blacklist WHERE community_slug = ?").bind(slug).first();
    if (Number(n?.n || 0) >= BLACKLIST_MAX) return errorJson(`Limite de ${BLACKLIST_MAX} expressões.`, 400);
    const dup = await db.prepare("SELECT id FROM community_blacklist WHERE community_slug = ? AND lower(phrase) = lower(?)").bind(slug, phrase).first();
    if (dup) return errorJson("Essa expressão já está na lista.", 409);
    const id = crypto.randomUUID();
    await db.prepare(
      "INSERT INTO community_blacklist (id, community_slug, phrase, created_by, created_at) VALUES (?, ?, ?, ?, ?)"
    ).bind(id, slug, phrase, ctx.user ? ctx.user.id : "token", new Date().toISOString()).run();
    await writeModLog(db, { slug, ctx, action: "lista_add", detail: phrase });
  } else if (acao === "lista_del") {
    const id = String(data?.id || "");
    const row = await db.prepare("SELECT phrase FROM community_blacklist WHERE id = ? AND community_slug = ?").bind(id, slug).first();
    if (!row) return errorJson("Item não encontrado.", 404);
    await db.prepare("DELETE FROM community_blacklist WHERE id = ? AND community_slug = ?").bind(id, slug).run();
    await writeModLog(db, { slug, ctx, action: "lista_del", detail: row.phrase });
  } else if (acao === "mod_add" || acao === "mod_del") {
    if (!canAppointMods(ctx, community)) return errorJson("Só o dono da b/ ou um ADM do site pode nomear ou remover moderadores.", 403);
    const user = await findUserByRef(db, data?.username);
    if (!user) return errorJson("Usuário não encontrado. Use >>Nome, @Nome ou Nome de uma conta existente.", 404);
    if (acao === "mod_add") {
      await db.prepare(
        "INSERT OR IGNORE INTO community_admins (community_slug, user_id, added_by, created_at) VALUES (?, ?, ?, ?)"
      ).bind(slug, user.id, ctx.user ? ctx.user.id : "token", new Date().toISOString()).run();
      await writeModLog(db, { slug, ctx, action: "mod_add", detail: user.username });
    } else {
      if (community.created_by && user.id === community.created_by) {
        return errorJson("O dono da comunidade não pode ser removido da moderação por aqui.", 400);
      }
      await db.prepare("DELETE FROM community_admins WHERE community_slug = ? AND user_id = ?").bind(slug, user.id).run();
      await writeModLog(db, { slug, ctx, action: "mod_del", detail: user.username });
    }
  } else {
    return errorJson("Ação inválida.", 400);
  }

  const updated = await getCommunityDb(db, slug);
  return json({ ok: true, ...(await payload(db, updated, ctx)) });
}

async function requestJson(request) {
  return request.json();
}

function summarizeAjustes(data) {
  const bits = [];
  if ("flairs_posts" in data) bits.push("etiquetas em postagens: " + (data.flairs_posts ? "sim" : "não"));
  if ("flairs_comments" in data) bits.push("etiquetas em comentários: " + (data.flairs_comments ? "sim" : "não"));
  if ("nome" in data || "regras" in data || "subtitle" in data) bits.push("cartão/regras");
  return bits.join("; ") || "ajustes";
}

async function createFlair(db, slug, ctx, data) {
  const name = cleanTagName(data?.nome);
  if (name === false) return { erro: "Nome longo demais (máx. 24).", status: 400 };
  if (!name) return { erro: "Dê um nome à etiqueta.", status: 400 };
  const tagSlug = slugifyTag(name);
  if (!tagSlug) return { erro: "Use letras ou números no nome.", status: 400 };
  const color = cleanTagColor(data?.cor);
  if (color == null) return { erro: "Cor inválida.", status: 400 };
  const desc = cleanTagDesc(data?.descricao);
  if (desc === false) return { erro: "Descrição longa demais (máx. 120).", status: 400 };
  const anula = Boolean(data?.anula) || Number(data?.aura_mult) === 0;
  const aura_mult = anula ? 0 : (data?.aura_mult == null ? 1 : cleanMult(data.aura_mult));
  if (aura_mult == null) return { erro: "Multiplicador de aura inválido (0 a 5).", status: 400 };
  const aura_bonus = anula ? 0 : (data?.aura_bonus == null ? 0 : cleanBonus(data.aura_bonus));
  if (aura_bonus == null) return { erro: "Bônus de aura inválido (−25 a 25).", status: 400 };
  const n = await db.prepare("SELECT COUNT(*) AS n FROM tags WHERE scope = ?").bind(slug).first();
  if (Number(n?.n || 0) >= TAGS_MAX_SCOPE) return { erro: `Limite de ${TAGS_MAX_SCOPE} etiquetas nesta b/.`, status: 400 };
  const dup = await db.prepare("SELECT scope FROM tags WHERE slug = ? AND (scope = ? OR scope = 'site')").bind(tagSlug, slug).first();
  if (dup) return { erro: dup.scope === "site" ? "Já existe uma etiqueta do site com esse nome." : "Já existe uma etiqueta com esse nome aqui.", status: 409 };
  const pos = await db.prepare("SELECT COALESCE(MAX(position), 0) + 10 AS p FROM tags WHERE scope = ?").bind(slug).first();
  const id = crypto.randomUUID();
  const iso = new Date().toISOString();
  await db.prepare(
    `INSERT INTO tags (id, scope, name, slug, color, description, created_by, active, position, created_at, updated_at, aura_mult, aura_bonus, anula, mod_only)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    id, slug, name, tagSlug, color, desc || null, ctx.user ? ctx.user.id : "token",
    Number(pos?.p || 10), iso, iso, aura_mult, aura_bonus, anula ? 1 : 0, data?.somente_mods ? 1 : 0
  ).run();
  const row = await db.prepare("SELECT *, 0 AS usos FROM tags WHERE id = ?").bind(id).first();
  return { etiqueta: modTag(row) };
}

async function editFlair(db, slug, ctx, data) {
  const id = String(data?.id || "");
  const row = await db.prepare("SELECT * FROM tags WHERE id = ? AND scope = ?").bind(id, slug).first();
  if (!row) return { erro: "Etiqueta não encontrada.", status: 404 };
  const set = {};
  if ("nome" in data) {
    const name = cleanTagName(data.nome);
    if (name === false) return { erro: "Nome longo demais (máx. 24).", status: 400 };
    if (!name) return { erro: "Dê um nome à etiqueta.", status: 400 };
    const tagSlug = slugifyTag(name);
    if (!tagSlug) return { erro: "Use letras ou números no nome.", status: 400 };
    if (tagSlug !== row.slug) {
      const dup = await db.prepare("SELECT id FROM tags WHERE slug = ? AND id <> ? AND (scope = ? OR scope = 'site')").bind(tagSlug, id, slug).first();
      if (dup) return { erro: "Já existe uma etiqueta com esse nome.", status: 409 };
    }
    set.name = name; set.slug = tagSlug;
  }
  if ("cor" in data) {
    const c = cleanTagColor(data.cor);
    if (c == null) return { erro: "Cor inválida.", status: 400 };
    set.color = c;
  }
  if ("descricao" in data) {
    const d = cleanTagDesc(data.descricao);
    if (d === false) return { erro: "Descrição longa demais (máx. 120).", status: 400 };
    set.description = d || null;
  }
  if ("ativa" in data) set.active = data.ativa ? 1 : 0;
  let recompute = false;
  if ("anula" in data || "aura_mult" in data || "aura_bonus" in data) {
    const anula = data.anula != null ? Boolean(data.anula) : Number(data.aura_mult) === 0;
    if (anula) { set.anula = 1; set.aura_mult = 0; set.aura_bonus = 0; }
    else {
      set.anula = 0;
      const m = data.aura_mult == null ? Number(row.aura_mult == null ? 1 : row.aura_mult) : cleanMult(data.aura_mult);
      if (m == null) return { erro: "Multiplicador de aura inválido (0 a 5).", status: 400 };
      set.aura_mult = m === 0 ? 0 : m;
      if (m === 0) { set.anula = 1; set.aura_bonus = 0; }
      else if ("aura_bonus" in data) {
        const b = cleanBonus(data.aura_bonus);
        if (b == null) return { erro: "Bônus de aura inválido (−25 a 25).", status: 400 };
        set.aura_bonus = b;
      }
    }
    recompute = true;
  }
  if ("somente_mods" in data) set.mod_only = data.somente_mods ? 1 : 0;
  if (!Object.keys(set).length) return { erro: "Nada para mudar.", status: 400 };
  set.updated_at = new Date().toISOString();
  const ks = Object.keys(set);
  await db.prepare(`UPDATE tags SET ${ks.map((k) => k + " = ?").join(", ")} WHERE id = ?`).bind(...ks.map((k) => set[k]), id).run();
  return { id, nome: set.name || row.name, recompute };
}
