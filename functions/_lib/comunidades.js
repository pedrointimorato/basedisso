import { anonUsuario, bAdminOf, isAnonRow } from "./anonimo.js";
import { maskFor } from "./ascii.js";
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,23}$/;
export const NEW_SLUG_RE = /^[a-z0-9][a-z0-9_-]{1,23}$/;
export const RESERVED_SLUGS = new Set([
  "membros", "moderar", "criar", "novo", "api", "p", "admin", "index", "busca",
  "cadastro", "entrar", "s", "l", "f", "assets", "wiki",
]);
// Pastas estáticas dentro de /b/ (servidas pelos arquivos, não pela Function dinâmica).
export const STATIC_B_DIRS = new Set(["adm", "atoa", "membros", "todas"]);

export const COMMUNITIES = {
  adm: {
    slug: "adm",
    name: "adm",
    title: "adm",
    description:
      "Solicitações, queixas, elogios, sugestões e ofertas ao administrador. Qualquer pessoa pode postar, com nome opcional ou em conta.",
    posting: "open",
  },
  atoa: {
    slug: "atoa",
    name: "À toa",
    title: "atoa",
    description: "Off topic. Conversa à toa, sem assunto definido. Qualquer pessoa pode postar, com nome opcional ou em conta.",
    posting: "open",
  },
};

export function getCommunity(slug) {
  if (!slug || typeof slug !== "string") return null;
  return COMMUNITIES[slug.trim().toLowerCase()] || null;
}

export function listCommunities() {
  return Object.values(COMMUNITIES);
}

function rowToCommunity(row) {
  const base = COMMUNITIES[row.slug];
  return {
    slug: row.slug,
    name: row.name || (base ? base.name : row.slug),
    title: base ? base.title : row.slug,
    description: base ? base.description : row.description || "",
    posting: row.posting || "open",
    created_at: row.created_at || null,
    created_by: row.created_by || null,
    subtitle: row.subtitle || null,
    sidebar_text: row.sidebar_text || null,
    flairs_posts: row.flairs_posts == null ? 1 : (Number(row.flairs_posts) ? 1 : 0),
    flairs_comments: row.flairs_comments == null ? 1 : (Number(row.flairs_comments) ? 1 : 0),
    dynamic: !base,
  };
}

// Busca a comunidade no D1 (com os textos fixos de adm/atoa como base).
export async function getCommunityDb(db, slug) {
  if (!slug || typeof slug !== "string") return null;
  const s = slug.trim().toLowerCase();
  if (!SLUG_RE.test(s)) return null;
  if (!db) return COMMUNITIES[s] || null;
  let row = null;
  try {
    row = await db.prepare("SELECT * FROM communities WHERE slug = ?").bind(s).first();
  } catch {
    row = null;
  }
  if (row) return rowToCommunity(row);
  return COMMUNITIES[s] ? { ...COMMUNITIES[s], dynamic: false } : null;
}

export async function listCommunitiesDb(db) {
  if (!db) return listCommunities();
  let rows = [];
  try {
    const out = await db.prepare("SELECT * FROM communities ORDER BY created_at ASC, slug ASC").all();
    rows = out.results || [];
  } catch {
    rows = [];
  }
  const seen = new Set(rows.map((r) => r.slug));
  const list = rows.map(rowToCommunity);
  for (const c of listCommunities()) if (!seen.has(c.slug)) list.unshift({ ...c, dynamic: false });
  return list;
}

export const CARD_DEFAULTS = {
  adm: {
    subtitle: "solicitações · >>Intimorato",
    body: "Espaço para solicitações, queixas, elogios, sugestões ou ofertas. Qualquer pessoa pode criar uma postagem, anônima ou com nome.\n\nDeixe um comentário no aviso fixado ou me envie um e-mail: adm@basedisso.com",
  },
  atoa: {
    subtitle: "off topic · b/atoa",
    body: "Comunidade livre, sem assunto definido. Qualquer pessoa pode criar uma postagem, anônima ou com nome.",
  },
  rf: {
    subtitle: "via r/reclamacoesfuteis",
    body: "Posts do r/reclamacoesfuteis, trazidos automaticamente do Reddit. Cada postagem tem o link para o original e dá para comentar e votar aqui.",
  },
  random: {
    subtitle: "random stuff / assuntos aleatórios",
    body: "Random stuff / assuntos aleatórios. Anyone can post, with a name or anonymously.\n\nAssuntos aleatórios. Qualquer pessoa pode postar, com nome ou anônimo.",
  },
};

export const PANEL_DEFAULT = {
  title: "Comunidades",
  subtitle: "painel do basedisso",
  body: "Um espaço para comunidades no estilo do fórum antigo. Entre em uma delas para ler e criar postagens.",
};

export const CARD_DEFAULTS_EN = {
  adm: {
    subtitle: "requests · >>Intimorato",
    description: "A place for requests, complaints, compliments, suggestions or offers.",
    body: "A place for requests, complaints, compliments, suggestions or offers. Anyone can post, anonymously or with a name.\n\nLeave a comment on the pinned notice or email me: adm@basediss.com",
  },
  random: {
    subtitle: "random stuff / miscellaneous topics",
    description: "Random stuff / miscellaneous topics. Anyone can post, with a name or anonymously.",
    body: "Random stuff / miscellaneous topics. Anyone can post, with a name or anonymously.",
  },
  anonymous: {
    subtitle: "the nameless · >>anonymous",
    description: "Community dedicated to the nameless. Official changes and interactions worth remembering.",
    body: "This b/ is the nameless space: official changes and interactions worth remembering. Anyone can post, with a name or as >>anonymous.\n\nThe collective profile is at /@anonymous.",
  },
  rf: {
    subtitle: "via r/reclamacoesfuteis",
    description: "Posts from r/reclamacoesfuteis",
    body: "Posts from r/reclamacoesfuteis, brought in automatically from Reddit. Each post links to the original, and you can comment and vote here.",
  },
  ascii: {
    subtitle: "ASCII art",
    description: "A community for ASCII art.",
    body: "A community for ASCII art. Anyone can post, with a name or anonymously.",
  },
};

export const PANEL_DEFAULT_EN = {
  title: "Communities",
  subtitle: "This is based",
  body: "A space for communities in the style of the old forum. Join one to read and write posts.",
};


export const CARD_LIMITS = { title: 80, subtitle: 120, body: 2000 };

// Cartão lateral da comunidade (título, subtítulo, texto) com padrões.
export function communityCard(c, opts) {
  const en = Boolean(opts && opts.en);
  const d = (en && CARD_DEFAULTS_EN[c.slug]) || CARD_DEFAULTS[c.slug] || {};
  return {
    slug: c.slug,
    title: c.name || c.slug,
    subtitle: (en && d.subtitle) || c.subtitle || d.subtitle || `b/${c.slug}`,
    body: (en && d.body) || c.sidebar_text || d.body || c.description || "",
  };
}

export function officialDescription(c, en) {
  if (!en) return c.description;
  const d = CARD_DEFAULTS_EN[c.slug];
  if (!d) return c.description;
  return d.description || d.body || c.description;
}

export function cleanCardInput(data) {
  const line = (v) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  const title = line(data?.title);
  const subtitle = line(data?.subtitle);
  const body = String(data?.body ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (!title) return { erro: "Informe o título." };
  if (title.length > CARD_LIMITS.title) return { erro: `Título longo demais (máx. ${CARD_LIMITS.title}).` };
  if (subtitle.length > CARD_LIMITS.subtitle) return { erro: `Subtítulo longo demais (máx. ${CARD_LIMITS.subtitle}).` };
  if (body.length > CARD_LIMITS.body) return { erro: `Texto longo demais (máx. ${CARD_LIMITS.body}).` };
  return { title, subtitle, body };
}

export function postPageKey(slug, id) {
  return `/b/${slug}/p/${id}`;
}

export function postHref(slug, id) {
  return `/b/${slug}/p/${id}`;
}

export function communityHref(slug) {
  return `/b/${slug}/`;
}

export function publicPost(row, extra = {}) {
  const excluida = Boolean(row.author_deleted_at);
  const anon = !excluida && isAnonRow(row);
  const usuario = anon ? anonUsuario(row, extra) : row.username && !excluida
    ? {
        username: row.username,
        is_admin: Boolean(row.is_admin),
        b_admin: bAdminOf(row),
        is_primordial: Boolean(row.is_primordial),
        primordial_n: row.primordial_n == null ? null : Number(row.primordial_n),
        aura: row.aura == null ? 0 : Number(row.aura),
        avatar: row.avatar || null,
        avatar_cores: row.avatar ? maskFor(row.avatar, row.avatar_colors) : null,
      }
    : null;
  return {
    id: row.id,
    community: row.community,
    title: row.title,
    body: row.body || "",
    link: row.link || null,
    name: excluida ? null : usuario ? usuario.username : row.name,
    anonimo: anon,
    usuario,
    created_at: row.created_at,
    excluida_pelo_autor: excluida,
    fixado: Boolean(row.pinned_at) && !excluida && !row.hidden,
    fixado_em: row.pinned_at || null,
    sticky: Boolean(row.sticky),
    url: postHref(row.community, row.id),
    comment_count: Number(row.comment_count || 0),
    enquete: row.poll_closes_at && !excluida
      ? { total: Number(row.poll_votes || 0), encerra_em: row.poll_closes_at, encerrada: Date.parse(row.poll_closes_at) <= Date.now() }
      : null,
    ...extra,
  };
}

export const TITLE_MAX = 200;
export const LINK_MAX = 500;

export function sanitizeTitle(raw) {
  return String(raw ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, TITLE_MAX);
}

export function sanitizeLink(raw) {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  if (s.length > LINK_MAX) return false;
  let u;
  try {
    u = new URL(s);
  } catch {
    return false;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return false;
  return u.toString();
}
