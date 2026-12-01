// MOR-50: fila de denúncias (ADMs). Agrupa por item; ações: descartar, resolver com nota, ocultar/apagar.
(function () {
  "use strict";
  function isEn() { return document.documentElement.getAttribute("data-lang") === "en" || (window.BDI18n && BDI18n.lang && BDI18n.lang() === "en"); }
  function tx(pt, en) { return isEn() ? en : pt; }
  var API = "/api/moderation/denuncias";
  var MOTIVOS = {};
  var estado = { status: "aberta", motivo: "", b: "" };
  var listaEl = document.getElementById("den-lista");
  var statusEl = document.getElementById("den-status");
  var loginEl = document.getElementById("den-login");
  var panelEl = document.getElementById("den-panel");
  var selMotivo = document.getElementById("den-f-motivo");
  var selB = document.getElementById("den-f-b");

  function el(tag, attrs) {
    var n = document.createElement(tag);
    for (var k in attrs || {}) if (attrs[k] != null && attrs[k] !== false) { if (k === "class") n.className = attrs[k]; else n.setAttribute(k, attrs[k]); }
    for (var i = 2; i < arguments.length; i++) { var c = arguments[i]; if (c == null || c === false) continue; n.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c); }
    return n;
  }
  function st(t, k) { statusEl.textContent = t || ""; statusEl.className = "mod-status" + (k ? " " + k : ""); }
  function when(iso) {
    if (window.BDAccount && window.BDAccount.localTimeNode) return window.BDAccount.localTimeNode(iso);
    var loc = (window.BDI18n && BDI18n.locale && BDI18n.locale()) || (isEn() ? "en-US" : "pt-BR");
    try { return document.createTextNode(new Date(iso).toLocaleString(loc)); } catch (e) { return document.createTextNode(iso || ""); }
  }
  function plural(n, um, varios) { return n + " " + (n === 1 ? um : varios); }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }

  function showLogin(msg) {
    panelEl.hidden = true;
    loginEl.hidden = false;
    if (msg) document.getElementById("den-login-msg").textContent = msg;
  }

  function fillFiltros(d) {
    if (selMotivo.options.length <= 1) {
      (d.motivos || []).forEach(function (m) { MOTIVOS[m.id] = m.rotulo; selMotivo.appendChild(el("option", { value: m.id }, m.rotulo)); });
    }
    var atual = selB.value;
    while (selB.options.length > 1) selB.remove(1);
    (d.locais || []).forEach(function (l) { selB.appendChild(el("option", { value: l }, l === "_site" ? tx("Fora das /b/ (site)", "Outside /b/ (site)") : "b/" + l)); });
    selB.value = atual;
    var c = d.contadores || {};
    ["aberta", "resolvida", "descartada"].forEach(function (s) {
      var n = document.querySelector('[data-n="' + s + '"]');
      if (n) n.textContent = c[s] ? "(" + c[s] + ")" : "";
    });
  }

  function load() {
    st(tx("Carregando…", "Loading…"));
    var qs = "?status=" + encodeURIComponent(estado.status) + (estado.motivo ? "&motivo=" + encodeURIComponent(estado.motivo) : "") + (estado.b ? "&b=" + encodeURIComponent(estado.b) : "");
    return fetch(API + qs, { credentials: "same-origin", headers: { Accept: "application/json" } })
      .then(function (res) { return res.json().catch(function () { return {}; }).then(function (d) { return { res: res, d: d }; }); })
      .then(function (o) {
        if (o.res.status === 401) { showLogin(tx("Entre na sua conta de ADM para ver as denúncias.", "Sign in to your ADM account to see the reports.")); return; }
        if (o.res.status === 403) { showLogin(tx("Só ADMs (do site ou de uma /b/) podem ver as denúncias.", "Only ADMs (site or /b/) can see the reports.")); return; }
        if (!o.res.ok) { loginEl.hidden = true; panelEl.hidden = false; st((o.d && o.d.erro) || tx("Não foi possível carregar.", "Could not load."), "erro"); return; }
        loginEl.hidden = true; panelEl.hidden = false;
        fillFiltros(o.d);
        render(o.d);
      })
      .catch(function () { st(tx("Falha de rede.", "Network failure."), "erro"); });
  }

  function chipsDe(g) {
    var box = el("div", { class: "den-chips" });
    Object.keys(g.motivos).sort(function (a, b) { return (a === "ilegal_menores" ? -1 : 0) - (b === "ilegal_menores" ? -1 : 0) || g.motivos[b] - g.motivos[a]; }).forEach(function (m) {
      box.appendChild(el("span", { class: "den-chip" + (m === "ilegal_menores" ? " is-prio" : ""), "data-motivo": m }, (MOTIVOS[m] || m) + " ×" + g.motivos[m]));
    });
    return box;
  }

  function previewDe(g) {
    var a = g.alvo || {};
    var box = el("div", { class: "den-preview" });
    if (a.estado === "oculto") box.appendChild(el("p", { class: "den-estado is-oculto" }, tx("Conteúdo oculto (só ADMs veem).", "Hidden content (ADMs only).")));
    if (a.estado === "removido") box.appendChild(el("p", { class: "den-estado is-removido" }, tx("Conteúdo já removido", "Content already removed") + (a.preview ? tx(". Cópia guardada na denúncia:", ". Copy kept in the report:") : ".")));
    if (a.titulo && g.tipo !== "post") box.appendChild(el("p", { class: "den-alvo-titulo" }, a.titulo));
    if (a.preview) box.appendChild(el(a.arte ? "pre" : "p", { class: a.arte ? "den-arte" : "den-texto" }, a.preview));
    return box;
  }

  function enviar(g, status, acao, nota, botao) {
    var payload = { tipo: g.tipo, id: g.id, status: status, nota: nota };
    if (acao) payload.acao = acao;
    botao.disabled = true;
    return fetch(API + "/resolver", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(payload) })
      .then(function (res) { return res.json().catch(function () { return {}; }).then(function (d) { return { res: res, d: d }; }); })
      .then(function (o) {
        if (!o.res.ok) { botao.disabled = false; st((o.d && o.d.erro) || tx("Não foi possível concluir.", "Could not complete."), "erro"); return; }
        st("Feito.", "ok");
        load().then(function () { st("Feito.", "ok"); });
      })
      .catch(function () { botao.disabled = false; st(tx("Falha de rede.", "Network failure."), "erro"); });
  }

  function acoesDe(g) {
    if (g.conteudo_seu) return el("p", { class: "den-seu" }, tx("Esta denúncia é sobre um conteúdo seu. Por isso você não vê os detalhes nem pode tratá-la: outro ADM vai avaliar.", "This report is about content of yours. That is why you cannot see the details or handle it: another ADM will review it."));
    if (!g.abertas) {
      var fechadas = el("div", { class: "den-acoes" });
      var nota = g.denuncias.filter(function (d) { return d.status !== "aberta"; })[0];
      if (nota) {
        fechadas.appendChild(el("p", { class: "den-fechada" }, nota.status === "resolvida" ? tx("Resolvida", "Resolved") : tx("Descartada", "Dismissed"),
          nota.resolvida_por ? tx(" por ", " by ") + nota.resolvida_por : "", tx(" em ", " on "), when(nota.resolvida_em),
          nota.acao ? tx(" · ação: ", " · action: ") + (nota.acao === "ocultar" ? tx("ocultado", "hidden") : tx("apagado", "deleted")) : "",
          nota.nota ? tx(" · nota: ", " · note: ") + nota.nota : ""));
      }
      var reabrir = el("button", { type: "button", class: "mod-btn secondary mod-btn-sm", "data-den-acao": "reabrir" }, "Reabrir");
      reabrir.addEventListener("click", function () { enviar(g, "aberta", null, "", reabrir); });
      fechadas.appendChild(reabrir);
      return fechadas;
    }
    var nota = el("input", { type: "text", class: "den-nota", maxlength: "500", placeholder: tx("Nota (obrigatória para só resolver)", "Note (required to resolve only)"), "aria-label": tx("Nota da decisão", "Decision note") });
    var bar = el("div", { class: "den-botoes" });
    function btn(rotulo, cls, acaoId, fn) {
      var b = el("button", { type: "button", class: "mod-btn " + cls + " mod-btn-sm", "data-den-acao": acaoId }, rotulo);
      b.addEventListener("click", function () { fn(b); });
      bar.appendChild(b);
    }
    btn(tx("Descartar", "Dismiss"), "secondary", "descartar", function (b) { enviar(g, "descartada", null, nota.value, b); });
    btn(tx("Resolver", "Resolve"), "secondary", "resolver", function (b) {
      if (!nota.value.trim()) { st(tx("Escreva uma nota explicando como foi resolvida (ou use Ocultar/Apagar).", "Write a note explaining how it was resolved (or use Hide/Delete)."), "erro"); nota.focus(); return; }
      enviar(g, "resolvida", null, nota.value, b);
    });
    var acoes = g.acoes || [];
    var tipoArte = g.tipo === "profile_arte" || g.tipo === "profile_avatar";
    if (acoes.indexOf("ocultar") >= 0) btn(g.tipo === "wiki" ? tx("Ocultar página e resolver", "Hide page and resolve") : tx("Ocultar e resolver", "Hide and resolve"), "", "ocultar", function (b) {
      if (!confirm(tx("Ocultar este conteúdo e marcar as denúncias como resolvidas?", "Hide this content and mark the reports as resolved?"))) return;
      enviar(g, "resolvida", "ocultar", nota.value, b);
    });
    if (acoes.indexOf("apagar") >= 0) btn(tipoArte ? tx("Remover arte e resolver", "Remove art and resolve") : tx("Apagar e resolver", "Delete and resolve"), "danger", "apagar", function (b) {
      if (!confirm((tipoArte ? tx("Remover a arte do perfil", "Remove the profile art") : tx("Apagar este conteúdo de vez", "Permanently delete this content")) + tx(" e marcar as denúncias como resolvidas? Não dá para desfazer.", " and mark the reports as resolved? This cannot be undone."))) return;
      enviar(g, "resolvida", "apagar", nota.value, b);
    });
    return el("div", { class: "den-acoes" }, nota, bar);
  }

  function listaDe(g) {
    if (!g.denuncias.length) return null;
    var ul = el("ul", { class: "den-denuncias" });
    g.denuncias.forEach(function (d) {
      var por = d.por.tipo === "visitante" ? tx("visitante sem conta", "visitor without an account") : d.por.username ? tx("conta >>", "account >>") + d.por.username : tx("conta", "account");
      ul.appendChild(el("li", { class: "den-d", "data-status": d.status },
        el("p", { class: "den-d-meta" }, el("strong", null, MOTIVOS[d.motivo] || d.motivo), " · ", por, " · ", when(d.criado_em), d.status !== "aberta" ? " · " + d.status : ""),
        d.texto ? el("p", { class: "den-d-texto" }, d.texto) : null));
    });
    return el("details", { class: "den-detalhes" }, el("summary", null, tx("Ver ", "View ") + plural(g.denuncias.length, tx("denúncia", "report"), tx("denúncias", "reports"))), ul);
  }

  function render(d) {
    clear(listaEl);
    var gs = d.grupos || [];
    var abertas = d.resumo ? d.resumo.abertas : 0;
    st(gs.length ? plural(d.total_grupos, tx("item denunciado", "reported item"), tx("itens denunciados", "reported items")) + (d.total_grupos > gs.length ? tx(" (mostrando ", " (showing ") + gs.length + ")" : "") + (estado.status === "aberta" && abertas ? " · " + plural(abertas, tx("denúncia aberta", "open report"), tx("denúncias abertas", "open reports")) : "") + "." : tx("Nenhuma denúncia por aqui.", "No reports here."));
    if (!gs.length) { listaEl.appendChild(el("p", { class: "mod-empty" }, estado.status === "aberta" ? tx("Fila vazia. Nada a tratar agora.", "Queue empty. Nothing to handle now.") : tx("Nada nesta lista.", "Nothing in this list."))); return; }
    gs.forEach(function (g) {
      var onde = g.b ? "b/" + g.b : "site";
      var head = el("header", { class: "den-head" },
        g.prioridade ? el("span", { class: "den-prio", title: tx("Abuso de menores / conteúdo ilegal: trate primeiro", "Child abuse / illegal content: handle first") }, "PRIORIDADE") : null,
        el("strong", { class: "den-tipo" }, g.rotulo_tipo),
        el("span", { class: "den-onde" }, onde),
        el("span", { class: "den-count" }, plural(g.total, tx("denúncia", "report"), tx("denúncias", "reports")), g.sem_conta ? " (" + g.sem_conta + tx(" sem conta)", " without an account)") : ""),
        g.alvo && g.alvo.href ? el("a", { class: "den-ver", href: g.alvo.href, target: "_blank", rel: "noopener" }, tx("ver no site ↗", "view on the site ↗")) : null);
      listaEl.appendChild(el("article", { class: "den-grupo mod-card" + (g.prioridade ? " is-prio" : "") + (g.abertas ? "" : " is-fechado"), "data-den-tipo": g.tipo, "data-den-id": g.id },
        head, chipsDe(g), previewDe(g), listaDe(g), el("p", { class: "den-quando" }, tx("Primeira: ", "First: "), when(g.primeira), tx(" · última: ", " · last: "), when(g.ultima)), acoesDe(g)));
    });
  }

  document.getElementById("den-status-tabs").addEventListener("click", function (ev) {
    var b = ev.target.closest ? ev.target.closest(".den-tab") : null;
    if (!b) return;
    estado.status = b.getAttribute("data-status");
    var tabs = document.querySelectorAll(".den-tab");
    for (var i = 0; i < tabs.length; i++) tabs[i].setAttribute("aria-pressed", tabs[i] === b ? "true" : "false");
    load();
  });
  selMotivo.addEventListener("change", function () { estado.motivo = selMotivo.value; load(); });
  selB.addEventListener("change", function () { estado.b = selB.value; load(); });
  load();
})();
