// Consulta de registros de acesso (IP + data/hora) — só ADMs do site.
(function () {
  "use strict";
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
    return ({ signup: "cadastro", login: "entrada", post: "postagem", comment: "comentário", denuncia: "denúncia", wiki_edit: "edição na wiki" })[a] || a;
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
        if (!r.res.ok) { st(r.d.erro || "Não foi possível consultar.", "err"); return; }
        var rows = r.d.registros || [];
        st(rows.length ? (r.d.usuario.username + " — " + rows.length + " registro(s)") : ("Nenhum registro de acesso para >>" + r.d.usuario.username + "."), "ok");
        if (!rows.length) return;
        var table = el("table", { class: "mod-table" });
        var thead = el("thead", null, el("tr", null, el("th", null, "Quando"), el("th", null, "Ação"), el("th", null, "IP"), el("th", null, "Item")));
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
      .catch(function () { st("Não foi possível consultar.", "err"); });
  });
})();
