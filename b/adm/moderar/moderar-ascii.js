// Moderação: artes ASCII dos perfis (só ADMs do site).
(function () {
  "use strict";
  function isEn() { return document.documentElement.getAttribute("data-lang") === "en" || (window.BDI18n && BDI18n.lang && BDI18n.lang() === "en"); }
  function tx(pt, en) { return isEn() ? en : pt; }
  var started = false;
  function el(tag, attrs) {
    var node = document.createElement(tag);
    attrs = attrs || {};
    for (var key in attrs) {
      if (!Object.prototype.hasOwnProperty.call(attrs, key)) continue;
      var val = attrs[key];
      if (val == null) continue;
      if (key === "class") node.className = val;
      else if (key.slice(0, 2) === "on" && typeof val === "function") node.addEventListener(key.slice(2).toLowerCase(), val);
      else node.setAttribute(key, val);
    }
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c == null || c === false) continue;
      node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    }
    return node;
  }
  function setStatus(n, text, kind) { n.textContent = text || ""; n.className = "mod-status" + (kind ? " " + kind : ""); }
  function loc() { return (window.BDI18n && BDI18n.locale && BDI18n.locale()) || (isEn() ? "en-US" : "pt-BR"); }
  function fmt(iso) { try { return new Date(iso).toLocaleString(loc(), { dateStyle: "short", timeStyle: "short" }); } catch (e) { return iso || ""; } }

  function load() {
    var root = document.getElementById("ma-list");
    var st = document.getElementById("ma-status");
    if (!root) return;
    setStatus(st, tx("Carregando artes…", "Loading art…"));
    fetch("/api/moderation/ascii", { credentials: "same-origin", headers: { Accept: "application/json" } })
      .then(function (res) { return res.json().catch(function () { return {}; }).then(function (d) { return { res: res, data: d }; }); })
      .then(function (out) {
        if (!out.res.ok) { setStatus(st, (out.data && out.data.erro) || tx("Falha ao listar artes.", "Failed to list art."), "erro"); return; }
        while (root.firstChild) root.removeChild(root.firstChild);
        var items = out.data.artes || [];
        var nAv = items.filter(function (x) { return x.tipo === "avatar"; }).length;
        setStatus(st, (items.length - nAv) + tx(" arte(s) · ", " artwork(s) · ") + nAv + tx(" avatar(es).", " avatar(s)."));
        if (!items.length) { root.appendChild(el("p", { class: "mod-empty" }, tx("Nenhum perfil com arte ou avatar ASCII.", "No profile with ASCII art or avatar."))); return; }
        items.forEach(function (a) {
          var isAv = a.tipo === "avatar";
          var pre = el("pre", { class: "ma-art" + (isAv ? " ma-avatar" : "") });
          if (window.BDAccount && window.BDAccount.colorize) window.BDAccount.colorize(pre, a.arte, a.cores || null); // textNodes/spans, nunca HTML
          else pre.textContent = a.arte; // texto puro, sempre escapado
          var del = el("button", { type: "button", class: "mod-btn danger mod-btn-sm ma-del" }, isAv ? tx("Remover avatar", "Remove avatar") : tx("Remover arte", "Remove art"));
          del.addEventListener("click", function () {
            if (!confirm((isAv ? tx("Remover o avatar ASCII de >>", "Remove the ASCII avatar of >>") : tx("Remover a arte ASCII de >>", "Remove the ASCII art of >>")) + a.username + "?")) return;
            del.disabled = true;
            fetch("/api/moderation/ascii/" + encodeURIComponent(a.username) + "?tipo=" + (isAv ? "avatar" : "arte"), { method: "DELETE", credentials: "same-origin", headers: { Accept: "application/json" } })
              .then(function (res) { return res.json().catch(function () { return {}; }).then(function (d) {
                if (res.ok) load();
                else { del.disabled = false; setStatus(st, (d && d.erro) || tx("Não foi possível remover.", "Could not remove."), "erro"); }
              }); })
              .catch(function () { del.disabled = false; setStatus(st, tx("Falha de rede.", "Network failure."), "erro"); });
          });
          root.appendChild(el("div", { class: "ma-item", "data-tipo": isAv ? "avatar" : "arte", "data-user": a.username },
            el("div", { class: "ma-head" },
              el("a", { class: "user-mention", href: "/@" + a.username }, ">>" + a.username),
              el("span", { class: "ma-tipo" + (isAv ? " avatar" : "") }, isAv ? "avatar" : "arte"),
              el("span", { class: "ma-meta" }, (isAv ? "8×16" : a.moldura === "nenhuma" ? tx("sem moldura", "no frame") : tx("moldura simples", "simple frame")) + " · " + fmt(a.atualizada_em)),
              del),
            el("div", { class: "ma-scroll" }, pre)));
        });
      })
      .catch(function () { setStatus(st, tx("Falha de rede ao listar artes.", "Network failure while listing art."), "erro"); });
  }
  window.BDModAscii = { init: function () { if (started) return; started = true; load(); }, reload: load };
})();
