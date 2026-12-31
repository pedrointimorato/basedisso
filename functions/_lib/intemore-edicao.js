// Acesso restrito e publicação das edições do Intêmore.
// Entram a sessão de moderação (ADMIN_TOKEN) e as contas editoras >>Intimorato e >>Curupira.
// O nome comparado vem da sessão no servidor (users.username_lc), nunca do cliente.
// username_lc é o nome canônico em minúsculas, sem o prefixo >>.

import { getSessionUser } from "./auth.js";
import { escapeHtml, isAdmin, isSameOrigin } from "./shared.js";

export const EDITORES_LC = new Set(["intimorato", "curupira"]);

export function ehContaEditora(user) {
  if (!user) return false;
  const lc = String(user.username_lc || "").trim().toLowerCase();
  return EDITORES_LC.has(lc);
}

const TABLE_SQL = `CREATE TABLE IF NOT EXISTS intemore_edicoes (
  numero INTEGER PRIMARY KEY,
  titulo TEXT NOT NULL,
  data_edicao TEXT NOT NULL,
  html TEXT NOT NULL,
  json TEXT NOT NULL,
  publicado_em TEXT NOT NULL,
  atualizado_em TEXT NOT NULL
)`;

export function dataCuiaba(now = new Date()) {
  const parts = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Cuiaba",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).formatToParts(now);
  const get = (type) => (parts.find((p) => p.type === type) || {}).value || "";
  const weekday = get("weekday");
  const cap = weekday ? weekday.charAt(0).toUpperCase() + weekday.slice(1) : "";
  return `${cap}, ${get("day")} de ${get("month")} de ${get("year")}`;
}

export async function isPedroEditor(request, env) {
  if (await isAdmin(request, env)) return { ok: true, via: "token" };
  let user = null;
  try {
    user = await getSessionUser(request, env);
  } catch {
    user = null;
  }
  if (ehContaEditora(user)) {
    return { ok: true, via: "conta", user };
  }
  return { ok: false, user: user || null };
}

export async function ensureEdicoesTable(db) {
  if (!db) return false;
  await db.prepare(TABLE_SQL).run();
  return true;
}

export async function proximoNumero(db) {
  if (!db) return 1;
  await ensureEdicoesTable(db);
  const row = await db.prepare("SELECT MAX(numero) AS n FROM intemore_edicoes").first();
  return (row && row.n ? Number(row.n) : 0) + 1;
}

export async function listarEdicoes(db) {
  if (!db) return [];
  await ensureEdicoesTable(db);
  const { results } = await db
    .prepare("SELECT numero, titulo, data_edicao, publicado_em, atualizado_em FROM intemore_edicoes ORDER BY numero DESC")
    .all();
  return results || [];
}

export async function lerEdicao(db, numero) {
  if (!db) return null;
  await ensureEdicoesTable(db);
  return db.prepare("SELECT * FROM intemore_edicoes WHERE numero = ?").bind(numero).first();
}

function paginaAcesso({ titulo, texto, mostrarLogin, status }) {
  const login = mostrarLogin
    ? `<form id="forma" method="post" action="/api/moderation/login">
        <label>Senha de administração<input type="password" name="password" autocomplete="current-password" required></label>
        <button type="submit">Entrar</button>
        <p class="erro" id="erro" hidden></p>
      </form>
      <p class="alt">Ou entre na conta <a href="/entrar">/@Intimorato</a> ou <a href="/entrar">/@Curupira</a> e volte a esta página.</p>
      <script>
      document.getElementById("forma").addEventListener("submit", async function (ev) {
        ev.preventDefault();
        var erro = document.getElementById("erro");
        erro.hidden = true;
        try {
          var res = await fetch("/api/moderation/login", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify({ password: ev.target.password.value })
          });
          var data = await res.json().catch(function () { return {}; });
          if (!res.ok) throw new Error(data.erro || "Não foi possível entrar.");
          location.reload();
        } catch (e) {
          erro.hidden = false;
          erro.textContent = e.message || "Senha incorreta.";
        }
      });
      </script>`
    : `<p class="alt"><a href="/intemore/">Voltar ao Intêmore</a></p>`;

  const html = `<!DOCTYPE html>
<html lang="pt-BR" translate="no">
<head>
<meta charset="utf-8">
<meta name="google" content="notranslate">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(titulo)} — Intêmore</title>
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #3a342c; color: #1b1713; font-family: Georgia, "Times New Roman", serif; }
  main { width: min(420px, calc(100vw - 32px)); background: #f5f2ea; padding: 28px 24px; box-shadow: 0 12px 40px rgba(0,0,0,.28); }
  h1 { margin: 0 0 8px; font-size: 1.8rem; }
  p { line-height: 1.45; }
  label { display: block; font: 600 .8rem/1.3 "Helvetica Neue", Arial, sans-serif; margin: 16px 0 8px; }
  input { width: 100%; box-sizing: border-box; padding: 8px; border: 1px solid #6c6255; background: #fffdf8; }
  button { margin-top: 12px; font: 700 .8rem/1 "Helvetica Neue", Arial, sans-serif; padding: 9px 12px; border: 1px solid #1b1713; background: #1b1713; color: #f5f2ea; cursor: pointer; }
  .erro { color: #8c1d1d; }
  .alt { font-size: .9rem; }
  a { color: inherit; }
</style>
</head>
<body>
<main>
  <h1>${escapeHtml(titulo)}</h1>
  <p>${escapeHtml(texto)}</p>
  ${login}
</main>
</body>
</html>`;
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export function telaLogin() {
  return paginaAcesso({
    titulo: "Acesso restrito",
    texto: "A oficina de edição do Intêmore é só das contas editoras. Entre com a senha de administração ou com >>Intimorato ou >>Curupira.",
    mostrarLogin: true,
    status: 200,
  });
}

export function telaNegada() {
  return paginaAcesso({
    titulo: "Acesso negado",
    texto: "Esta conta não pode editar nem publicar o Intêmore. Só >>Intimorato e >>Curupira têm acesso.",
    mostrarLogin: false,
    status: 403,
  });
}

export async function exigirPedro(request, env) {
  const acesso = await isPedroEditor(request, env);
  if (acesso.ok) return null;
  return acesso.user ? telaNegada() : telaLogin();
}

export async function exigirPedroApi(request, env) {
  const acesso = await isPedroEditor(request, env);
  if (acesso.ok) return null;
  return Response.json(
    { erro: "Acesso restrito." },
    { status: acesso.user ? 403 : 401, headers: { "Cache-Control": "no-store" } }
  );
}

export function statusAcesso(gate) {
  if (!gate) return 200;
  return gate.status === 403 ? 403 : 401;
}

export function listaEdicoesHtml(edicoes, aviso) {
  const itens = (edicoes || [])
    .map(
      (e) =>
        `<li><a href="/intemore/edicoes/${Number(e.numero)}"><strong>Edição nº ${Number(e.numero)}</strong><span>${escapeHtml(e.titulo || "Intêmore")}</span></a><em>${escapeHtml(e.data_edicao || "")}</em></li>`
    )
    .join("");
  const notice = aviso
    ? `<p class="edicoes-aviso">${escapeHtml(aviso)}</p>`
    : "";
  const corpo = itens
    ? `<ol class="edicoes-lista">${itens}</ol>`
    : `<p class="edicoes-vazio">Nenhuma edição publicada ainda</p>`;
  return `<!DOCTYPE html>
<html lang="pt-BR" translate="no">
<head>
<meta charset="utf-8">
<meta name="google" content="notranslate">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Edições — Intêmore</title>
<link rel="stylesheet" href="/intemore/intemore.css?v=20261229f">
</head>
<body>
<div class="utility"><div class="utility-inner"><nav class="nav" aria-label="Seções"><a href="/">basedisso</a><a href="/intemore/">Capa</a><a href="/intemore/edicoes/" aria-current="page">Edições</a></nav></div></div>
<div class="palco">
<article class="folha gazeta edicoes-folha">
  <div class="topo-linha"><span>Editorial periódico</span><span>“Informação e opinião que se passa intêmore”</span><span>Arquivo</span></div>
  <header class="masthead sem-orelhas">
    <h1>Intêmore</h1>
  </header>
  <div class="dateline"><span>Edições publicadas</span><span>Campo Grande · Mato Grosso do Sul</span><span><a href="/intemore/">Voltar à capa</a></span></div>
  <main class="edicoes-main">
    ${notice}
    ${corpo}
    <p class="edicoes-voltar"><a href="/intemore/">← Voltar à capa do Intêmore</a></p>
  </main>
</article>
</div>
</body>
</html>`;
}

export function sanitizePublishedHtml(html) {
  let out = String(html || "");
  out = out.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  out = out.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  out = out.replace(/\ssrc\s*=\s*("([^"]*)"|'([^']*)')/gi, function (full, _q, dq, sq) {
    const valor = String(dq || sq || "").trim();
    const ok =
      /^https?:\/\//i.test(valor) ||
      /^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(valor) ||
      /^\/intemore\/img\/[0-9a-f-]{36}\.(webp|jpg|png)$/i.test(valor);
    return ok ? full : ' src=""';
  });
  return out;
}

export async function publicarEdicao(context) {
  const { request, env } = context;
  if (request.method !== "POST") {
    return new Response("Método não permitido.", { status: 405, headers: { Allow: "POST", "Content-Type": "text/plain; charset=utf-8" } });
  }
  if (!isSameOrigin(request)) {
    return Response.json({ erro: "Origem não permitida." }, { status: 403 });
  }
  const gate = await exigirPedroApi(request, env);
  if (gate) return gate;
  if (!env.DB) return Response.json({ erro: "Banco indisponível." }, { status: 503 });

  let data;
  try {
    data = await request.json();
  } catch {
    return Response.json({ erro: "Pedido inválido." }, { status: 400 });
  }

  const numero = Number(data && data.numero);
  if (!Number.isInteger(numero) || numero < 1 || numero > 99999) {
    return Response.json({ erro: "Número de edição inválido." }, { status: 400 });
  }
  const html = sanitizePublishedHtml(data && data.html);
  if (!html || html.length < 40 || html.length > 1800000) {
    return Response.json({ erro: "HTML da edição inválido." }, { status: 400 });
  }
  const json = typeof data.json === "string" ? data.json : JSON.stringify(data.json || {});
  if (json.length > 1800000) return Response.json({ erro: "Edição grande demais." }, { status: 400 });

  await ensureEdicoesTable(env.DB);
  const agora = new Date().toISOString();
  const existente = await lerEdicao(env.DB, numero);
  const titulo = String((data && data.titulo) || "Intêmore").slice(0, 120);
  const dataEdicao = String((data && data.data) || dataCuiaba()).slice(0, 80);
  if (existente) {
    await env.DB.prepare(
      "UPDATE intemore_edicoes SET titulo = ?, data_edicao = ?, html = ?, json = ?, atualizado_em = ? WHERE numero = ?"
    )
      .bind(titulo, dataEdicao, html, json, agora, numero)
      .run();
  } else {
    await env.DB.prepare(
      "INSERT INTO intemore_edicoes (numero, titulo, data_edicao, html, json, publicado_em, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, ?)"
    )
      .bind(numero, titulo, dataEdicao, html, json, agora, agora)
      .run();
  }
  return Response.json({
    ok: true,
    numero,
    atualizada: Boolean(existente),
    url: `/intemore/edicoes/${numero}`,
  });
}

const LINKS_SQL = `CREATE TABLE IF NOT EXISTS intemore_links (
  id TEXT PRIMARY KEY,
  url TEXT NOT NULL,
  titulo TEXT NOT NULL,
  fonte TEXT NOT NULL DEFAULT '',
  tipo TEXT NOT NULL DEFAULT 'materia',
  miniatura TEXT NOT NULL DEFAULT '',
  ordem INTEGER NOT NULL DEFAULT 0,
  criado_em TEXT NOT NULL
)`;

export async function ensureLinksTable(db) {
  if (!db) return false;
  await db.prepare(LINKS_SQL).run();
  return true;
}

export function urlHttp(raw) {
  try {
    const u = new URL(String(raw || "").trim());
    if (u.protocol !== "http:" && u.protocol !== "https:") return "";
    return u.toString();
  } catch {
    return "";
  }
}

export function youtubeId(url) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    if (host === "youtu.be") return u.pathname.replace(/^\//, "").slice(0, 20);
    if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
      if (u.searchParams.get("v")) return u.searchParams.get("v").slice(0, 20);
      const parts = u.pathname.split("/").filter(Boolean);
      if (parts[0] === "embed" || parts[0] === "shorts" || parts[0] === "live") return (parts[1] || "").slice(0, 20);
    }
  } catch {
    return "";
  }
  return "";
}

export function miniaturaDe(url, manual) {
  const custom = urlHttp(manual);
  if (custom) return custom;
  const id = youtubeId(url);
  if (id && /^[\w-]{6,20}$/.test(id)) return `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
  return "";
}

export async function lerUltimaEdicao(db) {
  if (!db) return null;
  await ensureEdicoesTable(db);
  return db
    .prepare("SELECT numero, titulo, data_edicao, html FROM intemore_edicoes ORDER BY numero DESC LIMIT 1")
    .first();
}

export function extrairFolhas(html) {
  const src = String(html || "");
  const folhas = [];
  const startRe = /<article\b[^>]*class="[^"]*\bfolha\b[^"]*"[^>]*>/gi;
  let m;
  while ((m = startRe.exec(src))) {
    const start = m.index;
    let i = start + m[0].length;
    let depth = 1;
    while (i < src.length && depth > 0) {
      const nextOpen = src.toLowerCase().indexOf("<article", i);
      const nextClose = src.toLowerCase().indexOf("</article>", i);
      if (nextClose < 0) break;
      if (nextOpen >= 0 && nextOpen < nextClose) {
        depth += 1;
        i = nextOpen + 8;
      } else {
        depth -= 1;
        i = nextClose + 10;
      }
    }
    folhas.push(src.slice(start, i));
  }
  return folhas;
}

export function extrairEstilo(html) {
  const m = String(html || "").match(/<style\b[^>]*>([\s\S]*?)<\/style>/i);
  return m ? m[1] : "";
}

export async function listarLinks(db) {
  if (!db) return [];
  await ensureLinksTable(db);
  const { results } = await db
    .prepare("SELECT id, url, titulo, fonte, tipo, miniatura, ordem FROM intemore_links ORDER BY ordem ASC, criado_em DESC")
    .all();
  return (results || []).map((row) => ({
    id: row.id,
    url: row.url,
    titulo: row.titulo,
    fonte: row.fonte,
    tipo: row.tipo === "video" ? "video" : "materia",
    miniatura: row.miniatura || miniaturaDe(row.url, ""),
  }));
}

export function muralHtml(links) {
  if (!links || !links.length) {
    return '<p class="mural-vazio">Nenhum link no mural ainda.</p>';
  }
  return links
    .map((item) => {
      const thumb = item.miniatura
        ? `<img src="${escapeHtml(item.miniatura)}" alt="">`
        : `<span class="mural-sem-foto">${item.tipo === "video" ? "Vídeo" : "Matéria"}</span>`;
      return `<a class="mural-card" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${thumb}<span class="mural-tipo">${item.tipo === "video" ? "Vídeo" : "Matéria"}</span><strong>${escapeHtml(item.titulo)}</strong><span class="mural-fonte">${escapeHtml(item.fonte || "")}</span></a>`;
    })
    .join("");
}

export const A3_OVERRIDE = `<style id="intemore-a3">
@page { size: A3 portrait; margin: 0; }
html, body { overflow-x: hidden; }
.palco, .paginas { overflow-x: hidden; }
.folha { width: min(297mm, 100%) !important; max-width: 100% !important; min-height: 420mm !important; }
@media print {
  .folha { width: 297mm !important; min-height: 420mm !important; max-width: none !important; }
}
</style>`;

export const FOTO_OVERRIDE = `<style id="intemore-foto">
figure.foto, .foto {
  margin: 0 !important;
  box-sizing: border-box !important;
  width: 100% !important;
  max-width: 100% !important;
}
.foto, .foto img, .foto-vazia, .foto-quadro {
  background: transparent !important;
  border: 0 !important;
  box-shadow: none !important;
}
.foto-filete {
  border-top: 1px solid #181512 !important;
  border-bottom: 1px solid #181512 !important;
}
.foto-galeria { display: flex; gap: 6px; }
.foto-galeria .foto-item, .foto-galeria .foto-quadro { flex: 1 1 0; min-width: 0; }
.foto-pilha .foto-galeria { flex-direction: column; }
@media (max-width: 760px) {
  .bloco:has(.foto-galeria) { grid-column: 1 / -1 !important; }
  .foto-galeria { flex-wrap: wrap; }
  .foto-galeria .foto-item, .foto-galeria .foto-quadro { flex: 1 1 42%; }
}
@media print {
  figure.foto, .foto { margin: 0 !important; box-sizing: border-box !important; width: 100% !important; max-width: 100% !important; }
  .foto, .foto img, .foto-vazia { background: transparent !important; box-shadow: none !important; }
}
</style>`;

export const PAGINAS_CSS = `<style id="intemore-paginas">
.folha.pagina-oculta { display: none !important; }
body.com-paginador .paginas { padding: 24px 68px 12px; }
.paginador { pointer-events: none; }
.pagina-seta {
  pointer-events: auto;
  position: fixed;
  top: 50%;
  z-index: 16;
  width: 44px;
  height: 64px;
  border: 1px solid #1b1713;
  background: #fbf8f0;
  color: #1b1713;
  font: 700 1.8rem/1 Georgia, serif;
  cursor: pointer;
  transform: translateY(-50%);
}
.pagina-ant { left: 10px; }
.pagina-prox { right: 10px; }
.pagina-seta:disabled { opacity: 0.28; cursor: default; }
.pagina-indicador {
  position: fixed;
  left: 50%;
  bottom: 14px;
  z-index: 16;
  transform: translateX(-50%);
  margin: 0;
  padding: 4px 8px;
  background: rgba(251, 248, 240, 0.92);
  border: 1px solid rgba(24, 21, 18, 0.25);
  font: 600 0.72rem/1 "Helvetica Neue", Helvetica, Arial, sans-serif;
  letter-spacing: 0.08em;
  opacity: 1;
  visibility: visible;
  pointer-events: none;
  transition: opacity 0.35s ease, visibility 0.35s ease;
}
.pagina-indicador.indicador-oculto {
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
}
@media (prefers-reduced-motion: reduce) {
  .pagina-indicador { transition: none; }
}
@media (max-width: 760px) {
  body.com-paginador .paginas { padding: 12px 8px 4px; }
  .paginador {
    pointer-events: auto;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
    padding: 8px 8px 16px;
  }
  .pagina-seta {
    position: static;
    transform: none;
    width: 36px;
    height: 36px;
    font-size: 1.3rem;
    opacity: 0.72;
  }
  .pagina-indicador {
    position: static;
    transform: none;
    background: transparent;
    border: 0;
  }
}
@media print {
  .paginador { display: none !important; }
  .folha.pagina-oculta, .folha[hidden] { display: block !important; }
  body.com-paginador .paginas { padding: 0 !important; }
}
</style>`;

export function comFolhaA3(html) {
  let src = String(html || "");
  if (!src.includes('id="intemore-a3"')) {
    if (src.includes("</head>")) src = src.replace("</head>", A3_OVERRIDE + "\n</head>");
    else src = A3_OVERRIDE + src;
  }
  if (!src.includes('id="intemore-foto"')) {
    if (src.includes("</head>")) src = src.replace("</head>", FOTO_OVERRIDE + "\n</head>");
    else src = FOTO_OVERRIDE + src;
  }
  if (!src.includes('id="intemore-paginas"')) {
    if (src.includes("</head>")) src = src.replace("</head>", PAGINAS_CSS + "\n</head>");
    else src = PAGINAS_CSS + src;
  }
  if (!src.includes("/intemore/intemore.js")) {
    const script = '<script src="/intemore/intemore.js?v=20261229f"></script>\n';
    if (src.includes("</body>")) src = src.replace("</body>", script + "</body>");
    else src += script;
  }
  return src;
}

export async function montarCapaHtml(baseHtml, env) {
  let html = String(baseHtml || "");
  let links = [];
  try {
    links = await listarLinks(env && env.DB);
  } catch {
    links = [];
  }
  const gradeOpen = '<div class="mural-grade" id="mural-grade">';
  const gradeAt = html.indexOf(gradeOpen);
  if (gradeAt >= 0) {
    const gradeEnd = html.indexOf("</div>", gradeAt);
    if (gradeEnd > gradeAt) {
      html = html.slice(0, gradeAt) + gradeOpen + muralHtml(links) + html.slice(gradeEnd);
    }
  }

  let ultima = null;
  try {
    ultima = await lerUltimaEdicao(env && env.DB);
  } catch {
    ultima = null;
  }
  if (!ultima || !ultima.html) return html;

  const folhas = extrairFolhas(ultima.html);
  if (!folhas.length) return html;
  const estilo = extrairEstilo(ultima.html);
  if (estilo) {
    html = html.replace("</head>", `<style id="edicao-publicada-css">${estilo}</style>\n${A3_OVERRIDE}\n${FOTO_OVERRIDE}\n</head>`);
  } else {
    html = comFolhaA3(html);
  }
  html = html.replace(/<body([^>]*)>/i, '<body$1 class="publicado">');
  const palcoAt = html.indexOf('<div class="palco" id="palco">');
  const muralAt = html.indexOf('<section class="mural"');
  if (palcoAt >= 0 && muralAt > palcoAt) {
    html =
      html.slice(0, palcoAt) +
      `<div class="palco" id="palco" data-edicao="${Number(ultima.numero)}">\n${folhas.join("\n")}\n</div>\n` +
      html.slice(muralAt);
  }
  return html;
}

export async function gravarLink(context) {
  const { request, env } = context;
  if (!isSameOrigin(request)) return Response.json({ erro: "Origem não permitida." }, { status: 403 });
  const gate = await exigirPedroApi(request, env);
  if (gate) return gate;
  if (!env.DB) return Response.json({ erro: "Banco indisponível." }, { status: 503 });

  let data;
  try {
    data = await request.json();
  } catch {
    return Response.json({ erro: "Pedido inválido." }, { status: 400 });
  }
  const url = urlHttp(data && data.url);
  const titulo = String((data && data.titulo) || "").trim().slice(0, 160);
  const fonte = String((data && data.fonte) || "").trim().slice(0, 80);
  const tipo = data && data.tipo === "video" ? "video" : "materia";
  const miniatura = miniaturaDe(url, data && data.miniatura);
  if (!url || !titulo) return Response.json({ erro: "Informe um link http/https e um título." }, { status: 400 });
  if (data && data.miniatura && !urlHttp(data.miniatura)) {
    return Response.json({ erro: "A miniatura precisa ser um endereço http/https." }, { status: 400 });
  }

  await ensureLinksTable(env.DB);
  const id = crypto.randomUUID();
  const ordemRow = await env.DB.prepare("SELECT MAX(ordem) AS n FROM intemore_links").first();
  const ordem = (ordemRow && ordemRow.n ? Number(ordemRow.n) : 0) + 1;
  await env.DB.prepare(
    "INSERT INTO intemore_links (id, url, titulo, fonte, tipo, miniatura, ordem, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  )
    .bind(id, url, titulo, fonte, tipo, miniatura, ordem, new Date().toISOString())
    .run();
  return Response.json({ ok: true, id, links: await listarLinks(env.DB) });
}

export async function apagarLink(context, id) {
  const { request, env } = context;
  if (!isSameOrigin(request)) return Response.json({ erro: "Origem não permitida." }, { status: 403 });
  const gate = await exigirPedroApi(request, env);
  if (gate) return gate;
  if (!env.DB) return Response.json({ erro: "Banco indisponível." }, { status: 503 });
  await ensureLinksTable(env.DB);
  await env.DB.prepare("DELETE FROM intemore_links WHERE id = ?").bind(String(id || "")).run();
  return Response.json({ ok: true, links: await listarLinks(env.DB) });
}
