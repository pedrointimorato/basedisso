// Geração de link de redefinição de senha — só ADMs do site.
(function () {
  "use strict";
  function isEn() { return document.documentElement.getAttribute("data-lang") === "en" || (window.BDI18n && BDI18n.lang && BDI18n.lang() === "en"); }
  function tx(pt, en) { return isEn() ? en : pt; }
  var form = document.getElementById("mod-senha-form");
  var status = document.getElementById("mod-senha-status");
  var out = document.getElementById("mod-senha-out");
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
  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var q = (form.username.value || "").trim();
    if (!q) return;
    st("gerando…");
    out.textContent = "";
    fetch("/api/moderation/senha-redefinir", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ user: q }),
    })
      .then(function (res) { return res.json().catch(function () { return {}; }).then(function (d) { return { res: res, d: d }; }); })
      .then(function (r) {
        if (!r.res.ok) { st(r.d.erro || tx("Não foi possível gerar o link.", "Could not generate the link."), "err"); return; }
        var nome = r.d.usuario && r.d.usuario.username;
        st(tx("Link gerado para >>", "Link generated for >>") + nome + tx(". Vale até ", ". Valid until ") + (r.d.expira_em || "") + tx(" (1 hora, uso único). Copie agora — ele não aparece de novo.", " (1 hour, one-time use). Copy it now — it will not appear again."), "ok");
        var input = el("input", { type: "text", id: "mod-senha-url", value: r.d.url || "", readonly: true, autocomplete: "off" });
        input.style.width = "100%";
        var btn = el("button", { type: "button", class: "mod-btn" }, "Copiar");
        btn.addEventListener("click", function () {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(input.value).then(function () { btn.textContent = "Copiado"; }).catch(function () { input.select(); document.execCommand("copy"); });
          } else { input.select(); document.execCommand("copy"); }
        });
        out.appendChild(el("p", { class: "mod-lead" }, tx("Envie este endereço à pessoa da conta. Não publique o link.", "Send this address to the account holder. Do not publish the link.")));
        out.appendChild(input);
        out.appendChild(btn);
      })
      .catch(function () { st(tx("Não foi possível gerar o link.", "Could not generate the link."), "err"); });
  });
})();
