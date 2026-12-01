// MOR-35 — moderação: aba tx("Votos", "Votes") (recentes + por conta). Site: tudo; ADM de b/: só a própria b/.
(function () {
  "use strict";
  function isEn() { return document.documentElement.getAttribute("data-lang") === "en" || (window.BDI18n && BDI18n.lang && BDI18n.lang() === "en"); }
  function tx(pt, en) { return isEn() ? en : pt; }
  var root = document.getElementById("mod-votos-list");
  var status = document.getElementById("mod-votos-status");
  var filtro = document.getElementById("mod-votos-filtro");
  var reload = document.getElementById("mod-votos-recarregar");
  if (!root) return;
  var data = null;
  function el(tag, attrs) {
    var n = document.createElement(tag);
    for (var k in attrs || {}) if (attrs[k] != null) { if (k === "class") n.className = attrs[k]; else n.setAttribute(k, attrs[k]); }
    for (var i = 2; i < arguments.length; i++) { var c = arguments[i]; if (c == null || c === false) continue; n.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c); }
    return n;
  }
  function st(t, k) { status.textContent = t || ""; status.className = "mod-status" + (k ? " " + k : ""); }
  function loc() { return (window.BDI18n && BDI18n.locale && BDI18n.locale()) || (isEn() ? "en-US" : "pt-BR"); }
  function fmt(iso) { if (window.BDAccount && window.BDAccount.localTimeNode) return window.BDAccount.localTimeNode(iso); try { return document.createTextNode(new Date(iso).toLocaleString(loc())); } catch (e) { return document.createTextNode(iso || ""); } }
  function num(x) { return x == null ? "—" : (isEn() ? String(x) : String(x).replace(".", ",")); }
  function conta(c) { return el("a", { class: "user-mention", href: "/@" + encodeURIComponent(c) }, ">>" + c); }
  function th() { var tr = el("tr"); for (var i = 0; i < arguments.length; i++) tr.appendChild(el("th", { scope: "col" }, arguments[i])); return el("thead", null, tr); }
  function td(label, child, cls) { return el("td", { "data-label": label, class: cls || null }, child); }
  function render() {
    while (root.firstChild) root.removeChild(root.firstChild);
    if (!data) return;
    var q = (filtro && filtro.value || "").trim().toLowerCase().replace(/^>>|^@/, "");
    var contas = (data.contas || []).filter(function (c) { return !q || c.conta.toLowerCase().indexOf(q) >= 0; });
    var rec = (data.recentes || []).filter(function (r) { return !q || r.conta.toLowerCase().indexOf(q) >= 0; });
    root.appendChild(el("h3", { class: "mod-votos-h" }, tx("Por conta", "By account")));
    if (!contas.length) root.appendChild(el("p", { class: "mod-empty" }, q ? tx("Nenhuma conta com esse nome votou.", "No account with that name has voted.") : tx("Ninguém votou ainda.", "No one has voted yet.")));
    else {
      var t1 = el("table", { class: "mod-res-table mod-votos-contas" }, th(tx("conta", "account"), "▲ +1", "▼ −1", tx("notas", "ratings"), tx("média ★", "avg ★"), tx("último", "last")));
      var b1 = el("tbody");
      contas.forEach(function (c) {
        b1.appendChild(el("tr", { "data-conta": c.conta }, td(tx("conta", "account"), conta(c.conta)), td("▲ +1", String(c.up), "mod-votos-up"), td("▼ −1", String(c.down), "mod-votos-down"),
          td(tx("notas", "ratings"), String(c.notas)), td(tx("média ★", "avg ★"), num(c.media)), td(tx("último", "last"), fmt(c.ultimo))));
      });
      t1.appendChild(b1);
      root.appendChild(el("div", { class: "mod-table-scroll" }, t1));
    }
    root.appendChild(el("h3", { class: "mod-votos-h" }, "Recentes"));
    if (!rec.length) { root.appendChild(el("p", { class: "mod-empty" }, tx("Nada por aqui.", "Nothing here."))); return; }
    var t2 = el("table", { class: "mod-res-table mod-votos-recentes" }, th(tx("quando", "when"), tx("conta", "account"), tx("o quê", "what"), tx("item", "item"), tx("onde", "where")));
    var b2 = el("tbody");
    rec.forEach(function (r) {
      var acao = r.tipo === "voto" ? el("span", { class: r.valor > 0 ? "mod-votos-up" : "mod-votos-down" }, r.valor > 0 ? "▲ +1" : "▼ −1") : el("span", { class: "mod-votos-nota" }, "★ " + r.valor);
      var nome = (r.item_tipo === "post" ? tx("postagem: ", "post: ") : tx("comentário: ", "comment: ")) + (r.titulo || tx("(sem texto)", "(no text)"));
      var item = r.href ? el("a", { href: r.href }, nome) : document.createTextNode(nome);
      b2.appendChild(el("tr", { "data-item": r.item_id }, td(tx("quando", "when"), fmt(r.em)), td(tx("conta", "account"), conta(r.conta)), td(tx("o quê", "what"), acao), td(tx("item", "item"), item, "mod-votos-item"), td(tx("onde", "where"), r.b ? "b/" + r.b : "site")));
    });
    t2.appendChild(b2);
    root.appendChild(el("div", { class: "mod-table-scroll" }, t2));
  }
  function load() {
    st(tx("Carregando…", "Loading…"));
    fetch("/api/moderation/votos", { credentials: "same-origin", headers: { Accept: "application/json" } })
      .then(function (res) { return res.json().catch(function () { return {}; }).then(function (d) { return { res: res, d: d }; }); })
      .then(function (o) {
        if (!o.res.ok) { data = null; render(); st((o.d && o.d.erro) || tx("Não foi possível carregar.", "Could not load."), "erro"); return; }
        data = o.d;
        var n = (data.recentes || []).length, c = (data.contas || []).length;
        st(c ? c + (c === 1 ? tx(" conta votou", " account voted") : tx(" contas votaram", " accounts voted")) + " · " + n + (n === 1 ? tx(" registro recente", " recent record") : tx(" registros recentes", " recent records")) + (Array.isArray(data.escopo) ? tx(" · escopo: ", " · scope: ") + data.escopo.map(function (s) { return "b/" + s; }).join(", ") : tx(" · escopo: site todo", " · scope: whole site")) : tx("Nenhum voto ainda.", "No votes yet."));
        render();
      })
      .catch(function () { st(tx("Falha de rede.", "Network failure."), "erro"); });
  }
  if (filtro) filtro.addEventListener("input", render);
  if (reload) reload.addEventListener("click", load);
  load();
})();
