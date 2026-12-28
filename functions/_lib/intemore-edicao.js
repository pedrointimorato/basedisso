// Acesso restrito e publicação das edições do Intêmore.
// Só o dono entra: sessão de moderação (ADMIN_TOKEN) ou a conta >>Intimorato.

import { getSessionUser } from "./auth.js";
import { FOUNDER_LC } from "./admins.js";
import { escapeHtml, isAdmin, isSameOrigin } from "./shared.js";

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
  if (user && String(user.username_lc || "").toLowerCase() === FOUNDER_LC) {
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
      <p class="alt">Ou entre na conta <a href="/entrar">/@Intimorato</a> e volte a esta página.</p>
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
<html lang="pt-BR">
<head>
<meta charset="utf-8">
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
    texto: "A oficina de edição do Intêmore é só do dono do basedisso. Entre com a senha de administração ou com a conta >>Intimorato.",
    mostrarLogin: true,
    status: 200,
  });
}

export function telaNegada() {
  return paginaAcesso({
    titulo: "Acesso negado",
    texto: "Esta conta não pode editar nem publicar o Intêmore. Só o dono do basedisso tem acesso.",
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
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Edições — Intêmore</title>
<link rel="stylesheet" href="/intemore/intemore.css?v=20261228d">
</head>
<body>
<div class="utility"><div class="utility-inner"><nav class="nav" aria-label="Seções"><a href="/">basedisso</a><a href="/intemore/">Capa</a><a href="/intemore/edicoes/" aria-current="page">Edições</a></nav></div></div>
<div class="palco">
<article class="folha gazeta edicoes-folha">
  <div class="topo-linha"><span>Editorial periódico</span><span>“Do que se fala, do que se lê, do que se recomenda.”</span><span>Arquivo</span></div>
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
