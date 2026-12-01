// Consulta de registros de acesso (IP + data/hora) — só ADMs do site.
(function () {
  "use strict";
  function isEn() { return document.documentElement.getAttribute("data-lang") === "en" || (window.BDI18n && BDI18n.lang && BDI18n.lang() === "en"); }
  function tx(pt, en) { return isEn() ? en : pt; }
  var form = document.getElementById("mod-acessos-form");
  var status = document.getElementById("mod-acessos-status");
  var out = document.getElementById("mod-acessos-out");
  if (!form || !out) return;
  function el(tag, attrs) {
    var n = document.createElement(tag);
    for (var k in attrs || {}) if (attrs[k] != null && attrs[k] !== false) { if (k === "class") n.className = attrs[k]; else n.setAttribute(k, attrs[k]); }
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c == null || c === false) continue;
      n.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c);
    }
    return n;
  }
  function st(t, k) { if (!status) return; status.textContent = t || ""; status.className = "mod-status" + (k ? " " + k : ""); }
  function acaoLabel(a) {
    return ({ signup: "cadastro", login: "entrada", post: tx("postagem", "post"), comment: tx("comentário", "comment"), denuncia: tx("denúncia", "report"), wiki_edit: tx("edição na wiki", "wiki edit") })[a] || a;
  }
  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var q = (form.username.value || "").trim();
    if (!q) return;
    st("buscando…");
    out.textContent = "";
    fetch("/api/moderation/acessos?user=" + encodeURIComponent(q), { credentials: "same-origin", headers: { Accept: "application/json" } })
      .then(function (res) { return res.json().catch(function () { return {}; }).then(function (d) { return { res: res, d: d }; }); })
      .then(function (r) {
        if (!r.res.ok) { st(r.d.erro || tx("Não foi possível consultar.", "Could not look up."), "err"); return; }
        var rows = r.d.registros || [];
        st(rows.length ? (r.d.usuario.username + " — " + rows.length + tx(" registro(s)", " record(s)")) : (tx("Nenhum registro de acesso para >>", "No access records for >>") + r.d.usuario.username + "."), "ok");
        if (!rows.length) return;
        var table = el("table", { class: "mod-table" });
        var thead = el("thead", null, el("tr", null, el("th", null, tx("Quando", "When")), el("th", null, tx("Ação", "Action")), el("th", null, "IP"), el("th", null, tx("Item", "Item"))));
        var tb = el("tbody");
        rows.forEach(function (row) {
          tb.appendChild(el("tr", null,
            el("td", null, row.em || ""),
            el("td", null, acaoLabel(row.acao)),
            el("td", null, el("code", null, row.ip || "")),
            el("td", null, [row.tipo, row.item].filter(Boolean).join(" ") || "—")
          ));
        });
        table.appendChild(thead);
        table.appendChild(tb);
        out.appendChild(table);
      })
      .catch(function () { st(tx("Não foi possível consultar.", "Could not look up."), "err"); });
  });
})();
