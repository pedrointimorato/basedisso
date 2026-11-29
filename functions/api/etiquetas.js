// GET /api/etiquetas?b=<slug>  ou  ?page=<página de comentários>
// Etiquetas ativas que podem ser escolhidas ali (as do site + as da b/). Público: não tem dados de contas.
import { errorJson, json, normalizePage } from "../_lib/shared.js";
import { SLUG_RE, getCommunityDb } from "../_lib/comunidades.js";
import { TAGS_MAX_ITEM, availableTags, authorVisibleTags, publicTag, scopeOfPage } from "../_lib/etiquetas.js";
import { canModerate, getAdminContext } from "../_lib/admins.js";
import { getSessionUser } from "../_lib/auth.js";
import { flairSettings } from "../_lib/painel-mod.js";

export async function onRequestGet(context) {
  const { request, env } = context;
  if (!env.DB) return json({ etiquetas: [], max: TAGS_MAX_ITEM });
  const url = new URL(request.url);
  let slug = null;
  if (url.searchParams.has("b")) {
    slug = String(url.searchParams.get("b") || "").toLowerCase();
    if (!SLUG_RE.test(slug)) return errorJson("Comunidade inválida.", 400);
  } else if (url.searchParams.has("page")) {
    const page = normalizePage(url.searchParams.get("page") || "");
    if (!page) return errorJson("Página inválida.", 400);
    slug = scopeOfPage(page);
  }
  const rows = await availableTags(env.DB, slug);
  const comm = slug ? await getCommunityDb(env.DB, slug) : null;
  const fl = flairSettings(comm);
  const user = await getSessionUser(request, env);
  const ctx = user ? await getAdminContext(request, env) : null;
  const isMod = Boolean(ctx && slug && canModerate(ctx, slug));
  const tipoRaw = String(url.searchParams.get("tipo") || "").toLowerCase();
  const tipo = tipoRaw === "comment" || tipoRaw === "comentario" ? "comment" : tipoRaw === "post" || tipoRaw === "postagem" ? "post" : null;
  const visible = authorVisibleTags(rows, {
    slug, isMod, tipo: tipo || "post",
    flairs_posts: fl.flairs_posts, flairs_comments: fl.flairs_comments,
  });
  // Sem tipo (seletor genérico): esconde só as de mods, e as da b/ se os dois tipos estiverem desligados para autores.
  const list = tipo ? visible : authorVisibleTags(rows, {
    slug, isMod, tipo: fl.flairs_posts || isMod ? "post" : "comment",
    flairs_posts: fl.flairs_posts, flairs_comments: fl.flairs_comments,
  });
  return json({
    escopo: slug || "site",
    max: TAGS_MAX_ITEM,
    flairs_posts: fl.flairs_posts,
    flairs_comments: fl.flairs_comments,
    is_mod: isMod,
    etiquetas: list.map(publicTag),
  });
}
