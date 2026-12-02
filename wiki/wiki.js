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


/* Clique (ou Enter/Espaço) numa imagem da wiki, se ela não estiver num link, alterna entre caber na coluna e o tamanho original. */
(function () {
  "use strict";
  function isEn() { return window.BDI18n && BDI18n.lang && BDI18n.lang() === "en"; }
  function tx(pt, en) { return isEn() ? en : pt; }
  function label(zoomed) {
    return zoomed
      ? tx("Voltar ao tamanho ajustado", "Return to fitted size")
      : tx("Ver no tamanho original", "View at original size");
  }
  function boxOf(img) {
    return img && img.closest ? img.closest(".wiki-img-box") : null;
  }
  function isZoomed(img) {
    var box = boxOf(img);
    return !!(box && box.classList.contains("is-zoom"));
  }
  function enhance(root) {
    var scope = root && root.querySelectorAll ? root : document;
    var list = scope.querySelectorAll ? scope.querySelectorAll("img.wiki-img") : [];
    for (var i = 0; i < list.length; i++) {
      var img = list[i];
      if (img.closest && img.closest("a")) {
        img.removeAttribute("tabindex");
        img.removeAttribute("role");
        img.removeAttribute("aria-pressed");
        img.removeAttribute("aria-label");
        continue;
      }
      img.setAttribute("tabindex", "0");
      img.setAttribute("role", "button");
      img.setAttribute("aria-pressed", isZoomed(img) ? "true" : "false");
      img.setAttribute("aria-label", label(isZoomed(img)));
    }
  }
  function toggle(img) {
    var box = boxOf(img);
    if (!box) return;
    var on = box.classList.toggle("is-zoom");
    var item = img.closest && img.closest(".wiki-gallery-item");
    if (item) item.classList.toggle("is-zoom", on);
    img.setAttribute("aria-pressed", on ? "true" : "false");
    img.setAttribute("aria-label", label(on));
  }
  function targetImg(ev) {
    var t = ev.target;
    if (!t || !t.closest) return null;
    var img = t.closest("img.wiki-img");
    if (!img || (img.closest && img.closest("a"))) return null;
    return img;
  }
  document.addEventListener("click", function (ev) {
    var img = targetImg(ev);
    if (!img) return;
    ev.preventDefault();
    toggle(img);
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.key !== "Enter" && ev.key !== " ") return;
    var img = targetImg(ev);
    if (!img) return;
    ev.preventDefault();
    toggle(img);
  });
  enhance(document);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { enhance(document); });
  }
  if (window.MutationObserver) {
    var obs = new MutationObserver(function (recs) {
      for (var i = 0; i < recs.length; i++) {
        var r = recs[i];
        if (r.addedNodes && r.addedNodes.length) {
          enhance(r.target || document);
          return;
        }
      }
    });
    var start = function () {
      if (document.body) obs.observe(document.body, { childList: true, subtree: true });
    };
    if (document.body) start();
    else document.addEventListener("DOMContentLoaded", start);
  }
})();
