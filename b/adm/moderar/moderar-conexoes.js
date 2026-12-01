// Moderação: aba tx("Conexões banidas", "Banned connections") (site: todos os bans; ADM de b/: só os da própria b/).
(function () {
  "use strict";
  function isEn() { return document.documentElement.getAttribute("data-lang") === "en" || (window.BDI18n && BDI18n.lang && BDI18n.lang() === "en"); }
  function tx(pt, en) { return isEn() ? en : pt; }
  var root = document.getElementById("mod-conexoes-list");
  var status = document.getElementById("mod-conexoes-status");
  if (!root) return;
  function el(tag, attrs) {
    var n = document.createElement(tag);
    for (var k in attrs || {}) if (attrs[k] != null) { if (k === "class") n.className = attrs[k]; else n.setAttribute(k, attrs[k]); }
    for (var i = 2; i < arguments.length; i++) { var c = arguments[i]; if (c == null || c === false) continue; n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); }
    return n;
  }
  function st(t, k) { status.textContent = t || ""; status.className = "mod-status" + (k ? " " + k : ""); }
  function loc() { return (window.BDI18n && BDI18n.locale && BDI18n.locale()) || (isEn() ? "en-US" : "pt-BR"); }
  function fmt(iso) { if (window.BDAccount && window.BDAccount.localTimeNode) return window.BDAccount.localTimeNode(iso); try { return new Date(iso).toLocaleString(loc()); } catch (e) { return iso || ""; } }
  function load() {
    fetch("/api/moderation/conexoes", { credentials: "same-origin", headers: { Accept: "application/json" } })
      .then(function (res) { return res.json().catch(function () { return {}; }).then(function (d) { return { res: res, d: d }; }); })
      .then(function (o) {
        while (root.firstChild) root.removeChild(root.firstChild);
        if (!o.res.ok) { st((o.d && o.d.erro) || tx("Não foi possível carregar.", "Could not load."), "erro"); return; }
        var list = o.d.conexoes || [];
        st(list.length ? list.length + (list.length === 1 ? tx(" conexão banida.", " banned connection.") : tx(" conexões banidas.", " banned connections.")) : tx("Nenhuma conexão banida.", "No banned connections."));
        if (!list.length) { root.appendChild(el("p", { class: "mod-empty" }, tx("Para banir, use \"banir conexão\" num item publicado sem conta (feed, postagem, comentários ou nesta página).", "To ban, use “ban connection” on an item published without an account (feed, post, comments or this page)."))); return; }
        list.forEach(function (b) {
          var un = el("button", { type: "button", class: "mod-btn secondary", "data-desbanir": b.id }, "Desbanir");
          un.addEventListener("click", function () {
            if (!confirm(tx("Desbanir ", "Unban ") + b.rotulo + "?")) return;
            un.disabled = true;
            fetch("/api/moderation/conexoes/" + encodeURIComponent(b.id), { method: "DELETE", credentials: "same-origin", headers: { Accept: "application/json" } })
              .then(function (res) { if (res.ok) load(); else { un.disabled = false; st(tx("Não foi possível desbanir.", "Could not unban."), "erro"); } })
              .catch(function () { un.disabled = false; st(tx("Falha de rede.", "Network failure."), "erro"); });
          });
          root.appendChild(el("article", { class: "mod-item mod-ban-item", "data-ban-id": b.id },
            el("p", { class: "mod-meta" },
              el("strong", { class: "mod-ban-label" }, b.rotulo),
              b.rotulo_site ? el("span", { class: "mod-ban-site", title: tx("rótulo desta conexão no escopo do site", "label of this connection in the site scope") }, " (" + b.rotulo_site.replace(tx("conexão ", "connection "), "") + tx(" no site)", " on the site)")) : null,
              " · ", el("span", { class: "mod-ban-scope" }, b.escopo === "site" ? tx("site todo", "whole site") : "b/" + b.escopo),
              " · ", b.expira_em ? tx("até ", "until ") : "permanente", b.expira_em ? fmt(b.expira_em) : null),
            el("p", { class: "mod-body" }, tx("Banida por ", "Banned by "), b.por ? el("a", { class: "user-mention", href: "/@" + b.por }, ">>" + b.por) : tx("senha de ADM", "ADM password"), tx(" em ", " on "), fmt(b.criado_em),
              b.motivo ? el("span", { class: "mod-ban-motivo" }, tx(" · motivo: ", " · reason: ") + b.motivo) : null),
            el("div", { class: "mod-actions" }, un)));
        });
      })
      .catch(function () { st(tx("Falha de rede.", "Network failure."), "erro"); });
  }
  window.BDModConexoes = { load: load };
})();
