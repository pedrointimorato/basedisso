// MOR-50: denúncias. Qualquer pessoa (com ou sem conta) denuncia um item; só ADMs veem a fila.
// O denunciante nunca é mostrado a quem foi denunciado; ADMs de b/ nunca veem a conta do denunciante
// (só "conta" ou "visitante"); ADMs do site veem o nome da conta, exceto nas denúncias sobre o próprio conteúdo.
import { canModerate, communityOfPage } from "./admins.js";
import { UUID_RE } from "./comunidades.js";
import { foldName, ANON_NAME } from "./anonimo.js";
import { normalizeUsername } from "./auth.js";
import { hmacHex, parseCookies, safeEqual, sha256Hex } from "./shared.js";
import { SLUG_RE as WIKI_SLUG_RE } from "./wiki.js";

export const MOTIVOS = [
  { id: "ilegal_menores", rotulo: "Conteúdo ilegal / abuso de menores", ajuda: "Crianças ou adolescentes em contexto sexual, aliciamento, outro crime. Prioridade máxima.", prioridade: true },
  { id: "ameaca_assedio", rotulo: "Ameaça ou assédio", ajuda: "Ameaças, perseguição, intimidação." },
  { id: "discriminacao", rotulo: "Discriminação / ódio", ajuda: "Racismo, LGBTfobia, xenofobia, intolerância religiosa e afins." },
  { id: "dados_pessoais", rotulo: "Dados pessoais (doxxing)", ajuda: "Endereço, documentos, telefone, fotos íntimas, conversas privadas expostas." },
  { id: "nudez", rotulo: "Nudez / pornografia", ajuda: "Conteúdo sexual explícito ou nudez." },
  { id: "spam_golpe", rotulo: "Spam / golpe", ajuda: "Propaganda, phishing, malware, fraude." },
  { id: "direitos_autorais", rotulo: "Direitos autorais", ajuda: "Obra copiada sem autorização." },
  { id: "identidade", rotulo: "Falsidade de identidade", ajuda: "Alguém se passando por outra pessoa ou por um ADM." },
  { id: "outro", rotulo: "Outro", ajuda: "Algo que viole as regras e não está acima. Explique no texto." },
];
export const MOTIVO_IDS = new Set(MOTIVOS.map((m) => m.id));
export const MOTIVO_PRIORITARIO = "ilegal_menores";

export const TIPOS = new Set(["post", "comment", "profile_post", "profile", "profile_arte", "profile_avatar", "wiki"]);
export const TEXTO_MAX = 1000;
export const NOTA_MAX = 500;
export const LIMITE_HORA = 10;
export const LIMITE_DIA = 30;
export const RATE_KIND = "denuncia";
export const COOKIE = "bd_denuncia";
export const COOKIE_TTL_SEC = 400 * 24 * 3600;
const COOKIE_MSG = "denuncia-cookie|";
const PREVIEW_MAX = 600;

function secret(env) {
  return env.IP_HASH_SALT || env.ADMIN_TOKEN || "local-dev-salt";
}

// Cookie assinada só para recusar a mesma denúncia repetida; não identifica ninguém.
export async function readCookieId(request, env) {
  const raw = parseCookies(request.headers.get("Cookie"))[COOKIE];
  if (!raw) return null;
  const dot = raw.indexOf(".");
  if (dot < 1) return null;
  const id = raw.slice(0, dot);
  const sig = raw.slice(dot + 1);
  if (!UUID_RE.test(id) || !sig) return null;
  return safeEqual(sig, await hmacHex(secret(env), COOKIE_MSG + id)) ? id : null;
}

export async function mintCookie(env) {
  const id = crypto.randomUUID();
  const sig = await hmacHex(secret(env), COOKIE_MSG + id);
  return { id, header: `${COOKIE}=${id}.${sig}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${COOKIE_TTL_SEC}` };
}

export async function cookieHash(env, id) {
  return sha256Hex(`${secret(env)}|denuncia-cookie-hash|${id}`);
}

export async function userRateKey(userId) {
  return "u|" + (await sha256Hex("denuncia-user|" + userId)).slice(0, 40);
}

function cut(s, n) {
  const t = String(s ?? "");
  return t.length > n ? t.slice(0, n) + "…" : t;
}

export function limparTexto(raw, max) {
  return String(raw ?? "")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .replace(/\r\n/g, "\n")
    .trim()
    .slice(0, max);
}

// Procura o item denunciado. estado: "visivel" | "oculto" | "removido". Devolve null se o item não existe.
// ownerId: conta dona do item (inclui o autor real de itens >>anônimo); nunca sai do servidor.
export async function carregarAlvo(db, tipo, id) {
  if (!TIPOS.has(tipo) || typeof id !== "string" || !id || id.length > 120) return null;
  if (tipo === "post") {
    if (!UUID_RE.test(id)) return null;
    const r = await db.prepare("SELECT id, community, title, body, user_id, anon_by, hidden, author_deleted_at FROM posts WHERE id = ?").bind(id).first();
    if (!r) return null;
    return {
      tipo, id: r.id, community: r.community, ownerId: r.user_id || r.anon_by || null,
      estado: r.author_deleted_at ? "removido" : r.hidden ? "oculto" : "visivel",
      titulo: r.title, preview: cut(r.author_deleted_at ? "" : `${r.title || ""}\n${r.body || ""}`.trim(), PREVIEW_MAX),
      href: `/b/${r.community}/p/${r.id}/`,
    };
  }
  if (tipo === "comment") {
    if (!UUID_RE.test(id)) return null;
    const r = await db.prepare("SELECT id, page, body, user_id, anon_by, hidden, author_deleted_at FROM comments WHERE id = ?").bind(id).first();
    if (!r) return null;
    return {
      tipo, id: r.id, community: communityOfPage(r.page), ownerId: r.user_id || r.anon_by || null,
      estado: r.author_deleted_at ? "removido" : r.hidden ? "oculto" : "visivel",
      titulo: null, preview: cut(r.author_deleted_at ? "" : r.body, PREVIEW_MAX), href: `${r.page}#c-${r.id}`,
    };
  }
  if (tipo === "profile_post") {
    if (!UUID_RE.test(id)) return null;
    const r = await db.prepare("SELECT p.id, p.user_id, p.body, p.hidden, p.author_deleted_at, u.username FROM profile_posts p JOIN users u ON u.id = p.user_id WHERE p.id = ?").bind(id).first();
    if (!r) return null;
    return {
      tipo, id: r.id, community: null, ownerId: r.user_id,
      estado: r.author_deleted_at ? "removido" : r.hidden ? "oculto" : "visivel",
      titulo: ">>" + r.username, preview: cut(r.author_deleted_at ? "" : r.body, PREVIEW_MAX), href: `/@${r.username}#pp-${r.id}`,
    };
  }
  if (tipo === "profile" || tipo === "profile_arte" || tipo === "profile_avatar") {
    const parsed = normalizeUsername(String(id).replace(/^(>>|@)/, ""));
    if (!parsed || foldName(parsed.username) === foldName(ANON_NAME)) return null;
    const u = await db.prepare("SELECT id, username, username_lc FROM users WHERE username_lc = ?").bind(parsed.username_lc).first();
    if (!u) return null;
    const base = { tipo, id: u.username_lc, community: null, ownerId: u.id, estado: "visivel", titulo: ">>" + u.username, href: `/@${u.username}` };
    if (tipo === "profile") return { ...base, preview: `Perfil >>${u.username}` };
    const tabela = tipo === "profile_arte" ? "profile_ascii" : "profile_avatar";
    const a = await db.prepare(`SELECT art FROM ${tabela} WHERE user_id = ?`).bind(u.id).first();
    if (!a) return { ...base, estado: "removido", preview: "" };
    return { ...base, preview: cut(a.art, PREVIEW_MAX), arte: true };
  }
  if (tipo === "wiki") {
    const slug = String(id).toLowerCase();
    if (!WIKI_SLUG_RE.test(slug)) return null;
    const r = await db.prepare("SELECT slug, titulo, resumo, oculta FROM wiki_paginas WHERE slug = ?").bind(slug).first();
    if (!r) return null;
    return {
      tipo, id: r.slug, community: null, ownerId: null, estado: r.oculta ? "oculto" : "visivel",
      titulo: r.titulo, preview: cut(`${r.titulo}\n${r.resumo || ""}`.trim(), PREVIEW_MAX), href: r.slug === "index" ? "/wiki/" : `/wiki/${r.slug}/`,
    };
  }
  return null;
}

export const ROTULO_TIPO = {
  post: "Postagem", comment: "Comentário", profile_post: "Postagem de perfil", profile: "Perfil",
  profile_arte: "Arte ASCII do perfil", profile_avatar: "Avatar ASCII do perfil", wiki: "Página da wiki",
};

// Escopo da fila: ADM do site vê tudo; ADM de b/ só as denúncias das suas b/ (itens fora de /b/ são do site).
function escopoSql(ctx) {
  if (ctx.site) return { sql: "", binds: [] };
  const coms = (ctx.communities || []).map((c) => String(c).toLowerCase());
  if (!coms.length) return { sql: " AND 0", binds: [] };
  return { sql: ` AND d.community IN (${coms.map(() => "?").join(",")})`, binds: coms };
}

// Lugares (b/ ou "_site") que têm denúncias no escopo do ADM; alimenta o filtro "Onde".
export async function locaisComDenuncias(db, ctx) {
  const esc = escopoSql(ctx);
  const { results } = await db
    .prepare(`SELECT DISTINCT d.community AS c FROM denuncias d WHERE 1 = 1${esc.sql} ORDER BY d.community`)
    .bind(...esc.binds)
    .all();
  return (results || []).map((r) => (r.c ? r.c : "_site"));
}

export async function resumoFila(db, ctx) {
  const esc = escopoSql(ctx);
  const row = await db
    .prepare(
      `SELECT COUNT(*) AS n,
              COUNT(DISTINCT d.target_type || ':' || d.target_id) AS itens,
              COUNT(DISTINCT CASE WHEN d.reason = '${MOTIVO_PRIORITARIO}' THEN d.target_type || ':' || d.target_id END) AS prioridade
         FROM denuncias d WHERE d.status = 'aberta'${esc.sql}`
    )
    .bind(...esc.binds)
    .first();
  return { abertas: Number(row?.n || 0), itens: Number(row?.itens || 0), prioridade: Number(row?.prioridade || 0) };
}

export async function contadoresPorStatus(db, ctx) {
  const esc = escopoSql(ctx);
  const { results } = await db
    .prepare(`SELECT d.status AS status, COUNT(DISTINCT d.target_type || ':' || d.target_id) AS itens FROM denuncias d WHERE 1 = 1${esc.sql} GROUP BY d.status`)
    .bind(...esc.binds)
    .all();
  const out = { aberta: 0, resolvida: 0, descartada: 0 };
  for (const r of results || []) out[r.status] = Number(r.itens || 0);
  return out;
}

// Fila agrupada por item. Prioridade (abuso de menores) primeiro, depois a denúncia mais recente.
export async function listarFila(db, ctx, { status = "aberta", motivo = null, b = null, limite = 50 } = {}) {
  const esc = escopoSql(ctx);
  const cond = [];
  const binds = [...esc.binds];
  if (status !== "todas") { cond.push("d.status = ?"); binds.push(status); }
  if (motivo) { cond.push("d.reason = ?"); binds.push(motivo); }
  if (b) {
    if (b === "_site") cond.push("d.community IS NULL");
    else { cond.push("d.community = ?"); binds.push(String(b).toLowerCase()); }
  }
  const { results } = await db
    .prepare(
      `SELECT d.id, d.target_type, d.target_id, d.community, d.reason, d.text, d.preview, d.reporter_user_id, d.status,
              d.resolution_note, d.action, d.resolved_by_name, d.resolved_at, d.created_at, u.username AS reporter_name
         FROM denuncias d LEFT JOIN users u ON u.id = d.reporter_user_id
        WHERE 1 = 1${esc.sql}${cond.length ? " AND " + cond.join(" AND ") : ""}
        ORDER BY d.created_at DESC LIMIT 2000`
    )
    .bind(...binds)
    .all();
  const mapa = new Map();
  for (const r of results || []) {
    const k = `${r.target_type}:${r.target_id}`;
    let g = mapa.get(k);
    if (!g) {
      g = { tipo: r.target_type, id: r.target_id, community: r.community, total: 0, motivos: {}, sem_conta: 0, com_conta: 0, prioridade: false,
        primeira: r.created_at, ultima: r.created_at, snapshot: r.preview || "", denuncias: [], _status: new Set() };
      mapa.set(k, g);
    }
    g.total += 1;
    g.motivos[r.reason] = (g.motivos[r.reason] || 0) + 1;
    if (r.reporter_user_id) g.com_conta += 1; else g.sem_conta += 1;
    if (r.reason === MOTIVO_PRIORITARIO && r.status === "aberta") g.prioridade = true;
    if (r.created_at < g.primeira) g.primeira = r.created_at;
    if (r.created_at > g.ultima) g.ultima = r.created_at;
    g._status.add(r.status);
    g.denuncias.push({ ...r });
  }
  let grupos = [...mapa.values()];
  grupos.sort((a, b2) => (b2.prioridade ? 1 : 0) - (a.prioridade ? 1 : 0) || b2.ultima.localeCompare(a.ultima));
  const totalGrupos = grupos.length;
  grupos = grupos.slice(0, Math.max(1, Math.min(100, Number(limite) || 50)));
  const meuId = ctx.user ? ctx.user.id : null;
  const out = [];
  for (const g of grupos) {
    const alvo = await carregarAlvo(db, g.tipo, g.id);
    const ehMeu = Boolean(alvo && meuId && alvo.ownerId === meuId);
    const item = {
      tipo: g.tipo, rotulo_tipo: ROTULO_TIPO[g.tipo] || g.tipo, id: g.id, b: g.community,
      total: g.total, motivos: g.motivos, com_conta: g.com_conta, sem_conta: g.sem_conta, prioridade: g.prioridade,
      primeira: g.primeira, ultima: g.ultima, abertas: g.denuncias.filter((d) => d.status === "aberta").length,
      conteudo_seu: ehMeu,
      alvo: alvo
        ? { estado: alvo.estado, titulo: alvo.titulo, href: alvo.href, preview: alvo.estado === "removido" ? g.snapshot : alvo.preview, arte: Boolean(alvo.arte), snapshot_antigo: alvo.estado === "removido" }
        : { estado: "removido", titulo: null, href: null, preview: g.snapshot, arte: false, snapshot_antigo: true },
      acoes: acoesPossiveis(ctx, g.tipo, alvo, g.community),
    };
    if (!ehMeu) {
      item.denuncias = g.denuncias.map((d) => ({
        id: d.id, motivo: d.reason, texto: d.text || "", criado_em: d.created_at, status: d.status,
        por: d.reporter_user_id ? (ctx.site ? { tipo: "conta", username: d.reporter_name || null } : { tipo: "conta" }) : { tipo: "visitante" },
        nota: d.resolution_note || "", acao: d.action || "", resolvida_por: d.resolved_by_name || "", resolvida_em: d.resolved_at || null,
      }));
    } else {
      item.denuncias = [];
    }
    out.push(item);
  }
  return { grupos: out, total_grupos: totalGrupos };
}

// Ações diretas de moderação possíveis para o item, para este ADM.
export function acoesPossiveis(ctx, tipo, alvo, community) {
  const pode = canModerate(ctx, community || null);
  if (!pode || !alvo || alvo.estado === "removido") return [];
  const site = Boolean(ctx.site);
  if (tipo === "post" || tipo === "comment") return alvo.estado === "visivel" ? ["ocultar", "apagar"] : ["apagar"];
  if (tipo === "profile_post") return site ? (alvo.estado === "visivel" ? ["ocultar", "apagar"] : ["apagar"]) : [];
  if (tipo === "profile_arte" || tipo === "profile_avatar") return site ? ["apagar"] : [];
  if (tipo === "wiki") return site && alvo.id !== "index" && alvo.estado === "visivel" ? ["ocultar"] : [];
  return [];
}
