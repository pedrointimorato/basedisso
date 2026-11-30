// MOR-58: na página de uma b/, o link público «wiki» quando a wiki já existe.
// A criação da wiki e a edição da arte ASCII ficam no painel de moderação (/b/<nome>/moderar/).
(function () {
  "use strict";

  function pathNorm() {
    return (location.pathname || "/").replace(/\/+$/, "") || "/";
  }
  function slugFromPage() {
    var p = pathNorm();
    if (p === "/b/adm/moderar") return null; // painel de moderação do site, não a página da b/adm
    var m = p.match(/^\/b\/([^/]+)/);
    if (!m) return null;
    var s = m[1].toLowerCase();
    if (s === "todas" || s === "membros") return null;
    return s;
  }

  function el(tag, attrs) {
    var n = document.createElement(tag), k, i, c;
    attrs = attrs || {};
    for (k in attrs) {
      if (!Object.prototype.hasOwnProperty.call(attrs, k)) continue;
      if (attrs[k] == null || attrs[k] === false) continue;
      if (k === "class") n.className = attrs[k];
      else n.setAttribute(k, attrs[k]);
    }
    for (i = 2; i < arguments.length; i++) {
      c = arguments[i];
      if (c == null || c === false) continue;
      n.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c);
    }
    return n;
  }

  var slug = slugFromPage();
  if (!slug) return;
  var header = document.querySelector(".or-header-main");
  if (!header) return;

  var wikiState = { existe: false, url: "/b/" + slug + "/wiki/" };

  function showWiki() {
    if (!wikiState.existe) return;
    var menu = header.querySelector(".or-tabmenu");
    if (menu && !menu.querySelector("[data-b-wiki-link]")) {
      var li = el("li", { class: pathNorm().indexOf("/b/" + slug + "/wiki") === 0 ? "selected" : "" },
        el("a", { href: wikiState.url, "data-b-wiki-link": "1" }, "wiki"));
      menu.appendChild(li);
    }
    var cardLinks = document.querySelector(".or-titlebox .or-card-links");
    if (cardLinks && !cardLinks.querySelector("[data-b-wiki-link]")) {
      cardLinks.appendChild(document.createTextNode(" · "));
      cardLinks.appendChild(el("a", { href: wikiState.url, "data-b-wiki-link": "1" }, "wiki"));
    }
  }

  function go() {
    fetch("/api/comunidades/" + encodeURIComponent(slug) + "/wiki", {
      credentials: "same-origin",
      headers: { Accept: "application/json" },
    })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (o) {
        if (!o.ok) return;
        wikiState.existe = o.d.existe === true;
        wikiState.url = o.d.url || ("/b/" + slug + "/wiki/");
        showWiki();
      })
      .catch(function () {});
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go);
  else go();
})();
