/* Wiki: no celular o índice começa recolhido; no computador fica sempre aberto. */
(function () {
  var d = document.querySelector(".wiki-nav details");
  if (!d || !window.matchMedia) return;
  var mq = window.matchMedia("(max-width: 900px)");
  function ajusta() { d.open = !mq.matches; }
  ajusta();
  if (mq.addEventListener) mq.addEventListener("change", ajusta);
  else if (mq.addListener) mq.addListener(ajusta);
})();

/* Criar wiki avulsa na página /w (só o servidor autoriza ADMs). */
(function () {
  "use strict";
  var form = document.getElementById("w-criar-form");
  if (!form) return;
  function isEn() { return window.BDI18n && BDI18n.lang && BDI18n.lang() === "en"; }
  function tx(pt, en) { return isEn() ? en : pt; }
  var statusEl = document.getElementById("w-criar-status");
  var btn = document.getElementById("w-criar-salvar");
  function status(msg, ok) {
    if (!statusEl) return;
    statusEl.textContent = msg || "";
    statusEl.className = "wiki-status" + (msg ? (ok ? " ok" : " erro") : "");
  }
  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (form.getAttribute("data-enviando") === "1") return;
    var slug = (form.elements.slug && form.elements.slug.value || "").trim().toLowerCase();
    var title = (form.elements.title && form.elements.title.value || "").trim();
    var description = (form.elements.description && form.elements.description.value || "").trim();
    form.setAttribute("data-enviando", "1");
    if (btn) btn.disabled = true;
    status(tx("Criando…", "Creating…"));
    fetch("/api/w", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug: slug, title: title, description: description }),
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) { d.__status = r.status; return d; });
    }).then(function (d) {
      if (d.ok && d.url) { window.location = d.url; return; }
      status(d.erro || tx("Não foi possível criar a wiki.", "Could not create the wiki."), false);
      form.setAttribute("data-enviando", "0");
      if (btn) btn.disabled = false;
    }).catch(function () {
      status(tx("Sem conexão. Tente de novo.", "No connection. Try again."), false);
      form.setAttribute("data-enviando", "0");
      if (btn) btn.disabled = false;
    });
  });
})();
