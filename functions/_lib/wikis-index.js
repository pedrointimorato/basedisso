// /w: índice da wiki do site, das wikis avulsas (/w/<slug>) e das wikis de cada b/.
import { communityAvatarMap, communitySnooHtml } from "./b-avatar.js";
import { NEW_SLUG_RE, getCommunityDb } from "./comunidades.js";
import { intlAllowsSlug } from "./intl.js";
import { localTimeHtml } from "./hora.js";
import { esc } from "./wiki-md.js";

function metaLinha(pageCount, lastEdited) {
  const n = Number(pageCount) || 0;
  const pagesPt = n === 1 ? "1 página" : `${n} páginas`;
  const pagesEn = n === 1 ? "1 page" : `${n} pages`;
  if (!lastEdited) {
    return `<span data-i18n-en="${esc(pagesEn)}">${esc(pagesPt)}</span>`;
  }
  const tempo = localTimeHtml(lastEdited);
  return `<span data-i18n-en="${esc(pagesEn + " · updated ")}">${esc(pagesPt)} · atualizada em </span>${tempo}`;
}

function avatarMark(slug, avatar) {
  const html = communitySnooHtml(slug, `/b/${slug}/wiki/`, avatar);
  return html
    .replace(/^<a\b/, '<span role="img"')
    .replace(/<\/a>$/, "</span>")
    .replace(/\s+href="[^"]*"/, "");
}

function siteMark() {
  return `<span class="wiki-index-mark" aria-hidden="true">W</span>`;
}

export async function siteWikiResumo(db) {
  const out = { pageCount: 0, lastEdited: null, titulo: "Wiki", resumo: "" };
  if (!db) return out;
  try {
    const idx = await db.prepare("SELECT titulo, resumo, atualizado_em FROM wiki_paginas WHERE slug = 'index'").first();
    if (idx) {
      out.titulo = idx.titulo || out.titulo;
      out.resumo = idx.resumo || "";
      out.lastEdited = idx.atualizado_em || null;
    }
    const c = await db.prepare("SELECT COUNT(*) AS n, MAX(atualizado_em) AS last_edited FROM wiki_paginas WHERE oculta = 0").first();
    if (c) {
      out.pageCount = Number(c.n) || 0;
      if (c.last_edited) out.lastEdited = c.last_edited;
    }
  } catch { /* tabela ausente em ambiente local */ }
  return out;
}

export async function listarWikisAvulsas(db) {
  if (!db) return [];
  try {
    const q = await db
      .prepare(
        `SELECT w.slug, w.title, w.description, w.created_at,
                COUNT(p.slug) AS page_count,
                MAX(p.atualizado_em) AS last_edited
           FROM w_wikis w
           LEFT JOIN w_wiki_paginas p ON p.wiki_slug = w.slug AND p.oculta = 0
          GROUP BY w.slug
          ORDER BY title COLLATE NOCASE ASC, w.slug ASC`
      )
      .all();
    return (q.results || []).map((r) => ({
      slug: r.slug,
      title: r.title || r.slug,
      description: r.description || "",
      pageCount: Number(r.page_count) || 0,
      lastEdited: r.last_edited || r.created_at || null,
    }));
  } catch {
    return [];
  }
}

export async function listarWikisComunidade(db, request) {
  if (!db) return [];
  let rows = [];
  try {
    const q = await db
      .prepare(
        `SELECT w.community_slug AS slug,
                COALESCE(c.name, w.community_slug) AS name,
                w.created_at AS created_at,
                COUNT(p.slug) AS page_count,
                MAX(p.atualizado_em) AS last_edited
           FROM community_wikis w
           LEFT JOIN communities c ON c.slug = w.community_slug
           LEFT JOIN community_wiki_paginas p ON p.community_slug = w.community_slug AND p.oculta = 0
          GROUP BY w.community_slug
          ORDER BY name COLLATE NOCASE ASC, w.community_slug ASC`
      )
      .all();
    rows = q.results || [];
  } catch {
    return [];
  }
  const avatars = await communityAvatarMap(db);
  return rows
    .filter((r) => r.slug && intlAllowsSlug(request, r.slug))
    .map((r) => ({
      slug: r.slug,
      name: r.name || r.slug,
      pageCount: Number(r.page_count) || 0,
      lastEdited: r.last_edited || r.created_at || null,
      avatar: avatars[r.slug] || null,
    }));
}

function criarFormHtml() {
  return `<form class="wiki-form wiki-criar-form" id="w-criar-form" action="/api/w" method="post" autocomplete="off" novalidate>
  <h2 data-i18n-en="Create a wiki">Criar wiki</h2>
  <p class="wiki-resumo" data-i18n-en="Only site ADMs can create a wiki here for now. It is not tied to a community; it will live at /w/… and anyone can read it.">Por enquanto, só ADMs do site podem criar uma wiki aqui. Ela não fica ligada a uma b/; o endereço será /w/… e qualquer pessoa poderá ler.</p>
  <label data-i18n-en="Address (<code>/w/…/</code>)">Endereço (<code>/w/…/</code>) <input type="text" name="slug" maxlength="40" required pattern="[a-z0-9][a-z0-9-]{1,38}[a-z0-9]" placeholder="ex.: regras-internas" autocomplete="off"><small data-i18n-en="3 to 40 characters: lowercase letters without accents, numbers and hyphens. It cannot be changed later, and cannot be an existing community slug.">3 a 40 caracteres: letras minúsculas sem acento, números e hífens. Não dá para mudar depois, e não pode ser o slug de uma b/ que já existe.</small></label>
  <label data-i18n-en="Title">Título <input type="text" name="title" maxlength="120" required></label>
  <label data-i18n-en="Summary (optional, shown in the list)">Resumo (opcional, aparece na lista) <textarea name="description" rows="2" maxlength="400"></textarea></label>
  <div class="wiki-form-botoes">
    <button type="submit" class="wiki-btn primario" id="w-criar-salvar" data-i18n-en="Create wiki">Criar wiki</button>
    <span class="wiki-status" id="w-criar-status" role="status" aria-live="polite"></span>
  </div>
</form>`;
}

export function indiceArtigo({ site, avulsas, comunidades, podeCriar }) {
  const siteResumo = site.resumo
    ? `<span class="wiki-index-desc">${esc(site.resumo)}</span>`
    : `<span class="wiki-index-desc" data-i18n-en="Rules and help.">Regras e ajuda.</span>`;
  const siteCard = `<a class="wiki-index-card" href="/wiki/">
  ${siteMark()}
  <span class="wiki-index-body">
    <b data-i18n-en="Site wiki">${esc(site.titulo || "Wiki")}</b>
    ${siteResumo}
    ${metaLinha(site.pageCount, site.lastEdited)}
  </span>
</a>`;

  let avulsaBlock;
  if (!avulsas.length) {
    avulsaBlock = `<p class="wiki-resumo" data-i18n-en="No standalone wiki has been created yet.">Nenhuma wiki avulsa foi criada ainda.</p>`;
  } else {
    const cards = avulsas
      .map((w) => {
        const desc = w.description ? `<span class="wiki-index-desc">${esc(w.description)}</span>` : "";
        return `<a class="wiki-index-card" href="/w/${esc(w.slug)}/">
  ${siteMark()}
  <span class="wiki-index-body">
    <b>${esc(w.title)}</b>
    ${desc}
    ${metaLinha(w.pageCount, w.lastEdited)}
  </span>
</a>`;
      })
      .join("\n");
    avulsaBlock = `<div class="wiki-index-list">\n${cards}\n</div>`;
  }

  let commBlock;
  if (!comunidades.length) {
    commBlock = `<p class="wiki-resumo" data-i18n-en="No community has a wiki yet.">Nenhuma comunidade tem wiki ainda.</p>`;
  } else {
    const cards = comunidades
      .map((c) => {
        const rotulo = `b/${c.slug}${c.name && c.name !== c.slug ? " — " + c.name : ""}`;
        return `<a class="wiki-index-card" href="/b/${esc(c.slug)}/wiki/">
  ${avatarMark(c.slug, c.avatar)}
  <span class="wiki-index-body">
    <b>${esc(rotulo)}</b>
    ${metaLinha(c.pageCount, c.lastEdited)}
  </span>
</a>`;
      })
      .join("\n");
    commBlock = `<div class="wiki-index-list">\n${cards}\n</div>`;
  }

  const criar = podeCriar ? criarFormHtml() : "";

  return `<p class="wiki-crumb"><a href="/w/" data-i18n-en="Wikis">Wikis</a></p>
<h1 data-i18n-en="Wikis">Wikis</h1>
<p class="wiki-resumo" data-i18n-en="The site wiki, standalone wikis, and the wiki of each community.">A wiki do site, as wikis avulsas e as wikis de cada comunidade.</p>
${criar}
<h2 class="wiki-grupo-titulo" data-i18n-en="Site wiki">Wiki do site</h2>
<div class="wiki-index-list">
${siteCard}
</div>
<h2 class="wiki-grupo-titulo" data-i18n-en="Standalone wikis">Wikis avulsas</h2>
${avulsaBlock}
<h2 class="wiki-grupo-titulo" data-i18n-en="Community wikis">Wikis das comunidades</h2>
${commBlock}`;
}

export function indiceNavHtml(avulsas, comunidades, atual = ":colecao") {
  const allCur = atual === ":colecao" ? " aria-current=\"page\"" : "";
  const av = (avulsas || [])
    .map((w) => `<li><a href="/w/${esc(w.slug)}/">${esc(w.title)}</a></li>`)
    .join("");
  const comm = (comunidades || [])
    .map((c) => `<li><a href="/b/${esc(c.slug)}/wiki/">b/${esc(c.slug)}</a></li>`)
    .join("");
  const gAv = av ? `<div class="wiki-nav-grupo"><h2 data-i18n-en="Standalone wikis">Wikis avulsas</h2><ul>${av}</ul></div>` : "";
  const gCo = comm ? `<div class="wiki-nav-grupo"><h2 data-i18n-en="Community wikis">Wikis das comunidades</h2><ul>${comm}</ul></div>` : "";
  return `<div class="wiki-nav-grupo"><h2 data-i18n-en="Wikis">Wikis</h2><ul>
<li><a href="/w/"${allCur} data-i18n-en="All wikis">Todas as wikis</a></li>
<li><a href="/wiki/" data-i18n-en="Site wiki">Wiki do site</a></li>
</ul></div>
${gAv}
${gCo}`;
}

export function wikisNavGrupo(atual, sc) {
  const allCur = sc && sc.colecao && atual === ":colecao" ? " aria-current=\"page\"" : "";
  const siteCur = sc && !sc.comunidade && !sc.colecao && !sc.wwiki && (!atual || atual === "index") ? " aria-current=\"page\"" : "";
  return `<div class="wiki-nav-grupo"><h2 data-i18n-en="Wikis">Wikis</h2><ul>
<li><a href="/w/"${allCur} data-i18n-en="All wikis">Todas as wikis</a></li>
<li><a href="/wiki/"${siteCur} data-i18n-en="Site wiki">Wiki do site</a></li>
</ul></div>`;
}

export function isWikiSlug(slug) {
  return Boolean(slug && NEW_SLUG_RE.test(slug));
}

export async function comunidadeVisivel(db, request, slug) {
  if (!isWikiSlug(slug) || !intlAllowsSlug(request, slug)) return null;
  return getCommunityDb(db, slug);
}
