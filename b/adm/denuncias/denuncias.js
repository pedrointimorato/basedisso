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
    try { return document.createTextNode(new Date(iso).toLocaleString("pt-BR")); } catch (e) { return document.createTextNode(iso || ""); }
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
    (d.locais || []).forEach(function (l) { selB.appendChild(el("option", { value: l }, l === "_site" ? "Fora das /b/ (site)" : "b/" + l)); });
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
        if (o.res.status === 401) { showLogin("Entre na sua conta de ADM para ver as denúncias."); return; }
        if (o.res.status === 403) { showLogin("Só ADMs (do site ou de uma /b/) podem ver as denúncias."); return; }
        if (!o.res.ok) { loginEl.hidden = true; panelEl.hidden = false; st((o.d && o.d.erro) || "Não foi possível carregar.", "erro"); return; }
        loginEl.hidden = true; panelEl.hidden = false;
        fillFiltros(o.d);
        render(o.d);
      })
      .catch(function () { st("Falha de rede.", "erro"); });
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
    if (a.estado === "oculto") box.appendChild(el("p", { class: "den-estado is-oculto" }, "Conteúdo oculto (só ADMs veem)."));
    if (a.estado === "removido") box.appendChild(el("p", { class: "den-estado is-removido" }, "Conteúdo já removido" + (a.preview ? ". Cópia guardada na denúncia:" : ".")));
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
        if (!o.res.ok) { botao.disabled = false; st((o.d && o.d.erro) || "Não foi possível concluir.", "erro"); return; }
        st("Feito.", "ok");
        load().then(function () { st("Feito.", "ok"); });
      })
      .catch(function () { botao.disabled = false; st("Falha de rede.", "erro"); });
  }

  function acoesDe(g) {
    if (g.conteudo_seu) return el("p", { class: "den-seu" }, "Esta denúncia é sobre um conteúdo seu. Por isso você não vê os detalhes nem pode tratá-la: outro ADM vai avaliar.");
    if (!g.abertas) {
      var fechadas = el("div", { class: "den-acoes" });
      var nota = g.denuncias.filter(function (d) { return d.status !== "aberta"; })[0];
      if (nota) {
        fechadas.appendChild(el("p", { class: "den-fechada" }, nota.status === "resolvida" ? "Resolvida" : "Descartada",
          nota.resolvida_por ? " por " + nota.resolvida_por : "", " em ", when(nota.resolvida_em),
          nota.acao ? " · ação: " + (nota.acao === "ocultar" ? "ocultado" : "apagado") : "",
          nota.nota ? " · nota: " + nota.nota : ""));
      }
      var reabrir = el("button", { type: "button", class: "mod-btn secondary mod-btn-sm", "data-den-acao": "reabrir" }, "Reabrir");
      reabrir.addEventListener("click", function () { enviar(g, "aberta", null, "", reabrir); });
      fechadas.appendChild(reabrir);
      return fechadas;
    }
    var nota = el("input", { type: "text", class: "den-nota", maxlength: "500", placeholder: "Nota (obrigatória para só resolver)", "aria-label": "Nota da decisão" });
    var bar = el("div", { class: "den-botoes" });
    function btn(rotulo, cls, acaoId, fn) {
      var b = el("button", { type: "button", class: "mod-btn " + cls + " mod-btn-sm", "data-den-acao": acaoId }, rotulo);
      b.addEventListener("click", function () { fn(b); });
      bar.appendChild(b);
    }
    btn("Descartar", "secondary", "descartar", function (b) { enviar(g, "descartada", null, nota.value, b); });
    btn("Resolver", "secondary", "resolver", function (b) {
      if (!nota.value.trim()) { st("Escreva uma nota explicando como foi resolvida (ou use Ocultar/Apagar).", "erro"); nota.focus(); return; }
      enviar(g, "resolvida", null, nota.value, b);
    });
    var acoes = g.acoes || [];
    var tipoArte = g.tipo === "profile_arte" || g.tipo === "profile_avatar";
    if (acoes.indexOf("ocultar") >= 0) btn(g.tipo === "wiki" ? "Ocultar página e resolver" : "Ocultar e resolver", "", "ocultar", function (b) {
      if (!confirm("Ocultar este conteúdo e marcar as denúncias como resolvidas?")) return;
      enviar(g, "resolvida", "ocultar", nota.value, b);
    });
    if (acoes.indexOf("apagar") >= 0) btn(tipoArte ? "Remover arte e resolver" : "Apagar e resolver", "danger", "apagar", function (b) {
      if (!confirm((tipoArte ? "Remover a arte do perfil" : "Apagar este conteúdo de vez") + " e marcar as denúncias como resolvidas? Não dá para desfazer.")) return;
      enviar(g, "resolvida", "apagar", nota.value, b);
    });
    return el("div", { class: "den-acoes" }, nota, bar);
  }

  function listaDe(g) {
    if (!g.denuncias.length) return null;
    var ul = el("ul", { class: "den-denuncias" });
    g.denuncias.forEach(function (d) {
      var por = d.por.tipo === "visitante" ? "visitante sem conta" : d.por.username ? "conta >>" + d.por.username : "conta";
      ul.appendChild(el("li", { class: "den-d", "data-status": d.status },
        el("p", { class: "den-d-meta" }, el("strong", null, MOTIVOS[d.motivo] || d.motivo), " · ", por, " · ", when(d.criado_em), d.status !== "aberta" ? " · " + d.status : ""),
        d.texto ? el("p", { class: "den-d-texto" }, d.texto) : null));
    });
    return el("details", { class: "den-detalhes" }, el("summary", null, "Ver " + plural(g.denuncias.length, "denúncia", "denúncias")), ul);
  }

  function render(d) {
    clear(listaEl);
    var gs = d.grupos || [];
    var abertas = d.resumo ? d.resumo.abertas : 0;
    st(gs.length ? plural(d.total_grupos, "item denunciado", "itens denunciados") + (d.total_grupos > gs.length ? " (mostrando " + gs.length + ")" : "") + (estado.status === "aberta" && abertas ? " · " + plural(abertas, "denúncia aberta", "denúncias abertas") : "") + "." : "Nenhuma denúncia por aqui.");
    if (!gs.length) { listaEl.appendChild(el("p", { class: "mod-empty" }, estado.status === "aberta" ? "Fila vazia. Nada a tratar agora." : "Nada nesta lista.")); return; }
    gs.forEach(function (g) {
      var onde = g.b ? "b/" + g.b : "site";
      var head = el("header", { class: "den-head" },
        g.prioridade ? el("span", { class: "den-prio", title: "Abuso de menores / conteúdo ilegal: trate primeiro" }, "PRIORIDADE") : null,
        el("strong", { class: "den-tipo" }, g.rotulo_tipo),
        el("span", { class: "den-onde" }, onde),
        el("span", { class: "den-count" }, plural(g.total, "denúncia", "denúncias"), g.sem_conta ? " (" + g.sem_conta + " sem conta)" : ""),
        g.alvo && g.alvo.href ? el("a", { class: "den-ver", href: g.alvo.href, target: "_blank", rel: "noopener" }, "ver no site ↗") : null);
      listaEl.appendChild(el("article", { class: "den-grupo mod-card" + (g.prioridade ? " is-prio" : "") + (g.abertas ? "" : " is-fechado"), "data-den-tipo": g.tipo, "data-den-id": g.id },
        head, chipsDe(g), previewDe(g), listaDe(g), el("p", { class: "den-quando" }, "Primeira: ", when(g.primeira), " · última: ", when(g.ultima)), acoesDe(g)));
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
