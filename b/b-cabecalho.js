// MOR-39 + MOR-58: na página de uma b/, o botão «editar arte» (quem pode) e o link/botão da wiki da b/.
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

  function req(method, url, body) {
    var o = { method: method, credentials: "same-origin", headers: { Accept: "application/json" } };
    if (body !== undefined) { o.headers["Content-Type"] = "application/json"; o.body = JSON.stringify(body); }
    return fetch(url, o).then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { res: r, d: d }; }); });
  }

  var slug = slugFromPage();
  if (!slug) return;
  var header = document.querySelector(".or-header-main");
  var snoo = header && header.querySelector("a.or-snoo");
  if (!header || !snoo) return;

  var arteState = { avatar: null, camadas: null, pode: false, limites: null };
  var wikiState = { existe: false, pode_criar: false, url: "/b/" + slug + "/wiki/" };

  function wrapSnoo() {
    if (snoo.parentNode && snoo.parentNode.classList.contains("or-arte-wrap")) return snoo.parentNode;
    var wrap = el("div", { class: "or-arte-wrap" });
    snoo.parentNode.insertBefore(wrap, snoo);
    wrap.appendChild(snoo);
    return wrap;
  }

  function applySnoo(av) {
    var a = snoo;
    a.setAttribute("data-b-ssr", "");
    if (av && av.arte) {
      a.className = "or-snoo or-snoo-art ascii-avatar ascii-avatar-b";
      a.setAttribute("data-b-avatar", slug);
      if (window.BDBAvatar && window.BDBAvatar.fitScale) a.style.setProperty("--av-scale", window.BDBAvatar.fitScale(av.arte, "b"));
      a.textContent = "";
      var pre = el("span", { class: "av-pre", "aria-hidden": "true" });
      if (window.BDAccount && window.BDAccount.colorize) window.BDAccount.colorize(pre, av.arte, av.cores || null);
      else pre.textContent = av.arte;
      a.appendChild(pre);
    } else {
      a.className = "or-snoo";
      a.removeAttribute("data-b-avatar");
      a.removeAttribute("style");
      a.textContent = "b";
    }
  }

  function ensureHost() {
    var host = document.getElementById("b-arte-editor-host");
    if (host) return host;
    host = el("div", { class: "or-arte-editor-host", id: "b-arte-editor-host", hidden: "" });
    var headerEl = document.querySelector(".or-header");
    var joinMsg = document.querySelector(".or-join-msg");
    var after = joinMsg || headerEl;
    if (after && after.parentNode) after.parentNode.insertBefore(host, after.nextSibling);
    else document.querySelector(".or-listing") && document.querySelector(".or-listing").insertBefore(host, document.querySelector(".or-listing").firstChild);
    return host;
  }

  function closeEditor() {
    var host = document.getElementById("b-arte-editor-host");
    if (!host) return;
    host.hidden = true;
    host.textContent = "";
    var btn = document.getElementById("or-editar-arte");
    if (btn) btn.disabled = false;
  }

  function openEditor() {
    if (!arteState.pode || !window.BDAsciiEditor) return;
    var host = ensureHost();
    if (host.querySelector(".ascii-editor")) return;
    var AU = window.BDAsciiEditor.util;
    var existing = arteState.avatar;
    var start = arteState.camadas && arteState.camadas.length
      ? arteState.camadas
      : existing ? [{ arte: existing.arte, cores: existing.cores, visivel: true }] : null;
    host.hidden = false;
    host.textContent = "";
    var btn = document.getElementById("or-editar-arte");
    if (btn) btn.disabled = true;
    var status = el("p", { class: "ascii-status", role: "status", id: "b-arte-status" });
    var save = el("button", { type: "button", class: "ascii-btn", id: "b-arte-salvar" }, "Salvar");
    var cancel = el("button", { type: "button", class: "ascii-btn secondary", id: "b-arte-cancelar" }, "Cancelar");
    var remove = existing ? el("button", { type: "button", class: "ascii-btn danger", id: "b-arte-remover" }, "Remover arte") : null;
    var hint = el("p", { class: "ascii-hint" }, "Um desenho pequeno, como o ícone desta b/. Até " + AU.AVATAR_LINES + " linhas × " + AU.AVATAR_COLS + " colunas; emojis e caracteres largos não.");
    var toolLink = el("p", { class: "ascii-hint ascii-tool-link" }, "Quer mais espaço, desfazer ou exportar? Use a ",
      el("a", { href: "/f/arte.html" }, "ferramenta de arte ASCII"), " e traga o desenho de volta para cá.");
    var ed = window.BDAsciiEditor.create({
      prefix: "b-arte", title: "Editar arte de b/" + slug, lines: AU.AVATAR_LINES, cols: AU.AVATAR_COLS, rows: "8", kind: "avatar",
      layers: start, hint: el("div", null, hint, toolLink),
      previewLabel: "Pré-visualização (cabeçalho da b/)", previewWrapClass: "avatar-preview-sizes",
      renderPreview: function (preview, sc, info) {
        if (info.dim) preview.appendChild(el("div", { class: "avatar-preview-item avatar-preview-camadas" }, AU.dimBlock(sc, info.active, "nenhuma", false), el("span", null, "camadas")));
        var av = sc.arte ? { arte: sc.arte, cores: sc.cores } : null;
        var box = el("div", { class: "or-arte-prev-head" });
        if (av) {
          var ic = el("span", { class: "or-snoo or-snoo-art ascii-avatar ascii-avatar-b", "aria-hidden": "true" });
          if (window.BDBAvatar && window.BDBAvatar.fitScale) ic.style.setProperty("--av-scale", window.BDBAvatar.fitScale(av.arte, "b"));
          var pre = el("span", { class: "av-pre" });
          if (window.BDAccount && window.BDAccount.colorize) window.BDAccount.colorize(pre, av.arte, av.cores || null);
          else pre.textContent = av.arte;
          ic.appendChild(pre);
          box.appendChild(ic);
        } else {
          box.appendChild(el("span", { class: "or-snoo", "aria-hidden": "true" }, "b"));
        }
        box.appendChild(el("strong", null, slug));
        preview.appendChild(el("div", { class: "avatar-preview-item" }, box, el("span", null, "cabeçalho")));
      },
      onUpdate: function (api) { save.disabled = api.state().erros.length > 0; },
    });
    ed.node.appendChild(el("div", { class: "ascii-actions" }, save, remove, cancel));
    host.appendChild(ed.node);
    host.appendChild(status);
    save.disabled = ed.state().erros.length > 0;
    ed.focus();
    cancel.addEventListener("click", closeEditor);
    save.addEventListener("click", function () {
      ed.update();
      if (ed.state().erros.length) return;
      save.disabled = true;
      status.textContent = "Salvando…";
      status.className = "ascii-status";
      req("PUT", "/api/comunidades/" + encodeURIComponent(slug) + "/avatar", { camadas: ed.layersData() }).then(function (o) {
        if (!o.res.ok) { save.disabled = false; status.textContent = o.d.erro || "Não foi possível salvar."; status.className = "ascii-status erro"; return; }
        arteState.avatar = o.d.avatar;
        arteState.camadas = o.d.camadas;
        applySnoo(arteState.avatar);
        closeEditor();
      }).catch(function () { save.disabled = false; status.textContent = "Falha de rede."; status.className = "ascii-status erro"; });
    });
    if (remove) remove.addEventListener("click", function () {
      if (!confirm("Remover a arte ASCII de b/" + slug + "? Volta o “b” laranja.")) return;
      remove.disabled = true;
      req("DELETE", "/api/comunidades/" + encodeURIComponent(slug) + "/avatar").then(function (o) {
        if (!o.res.ok) { remove.disabled = false; status.textContent = o.d.erro || "Não foi possível remover."; status.className = "ascii-status erro"; return; }
        arteState.avatar = null;
        arteState.camadas = null;
        applySnoo(null);
        closeEditor();
      }).catch(function () { remove.disabled = false; status.textContent = "Falha de rede."; status.className = "ascii-status erro"; });
    });
  }

  function showArteButton() {
    if (!arteState.pode) return;
    var wrap = wrapSnoo();
    if (document.getElementById("or-editar-arte")) return;
    var btn = el("button", { type: "button", class: "or-editar-arte", id: "or-editar-arte", title: "Editar a arte ASCII de b/" + slug }, "editar arte");
    btn.addEventListener("click", openEditor);
    wrap.appendChild(btn);
  }

  function showWiki() {
    if (wikiState.existe) {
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
      return;
    }
    if (wikiState.pode_criar) {
      var actions = header.querySelector(".or-head-actions") || wrapSnoo();
      if (document.getElementById("or-criar-wiki")) return;
      var btn = el("button", { type: "button", class: "or-criar-wiki", id: "or-criar-wiki", title: "Criar a wiki de b/" + slug }, "criar wiki");
      var st = el("p", { class: "or-wiki-msg", id: "or-wiki-msg", role: "status", hidden: "" });
      btn.addEventListener("click", function () {
        btn.disabled = true;
        st.hidden = false;
        st.textContent = "Criando a wiki…";
        req("POST", "/api/comunidades/" + encodeURIComponent(slug) + "/wiki", {}).then(function (o) {
          if (!o.res.ok) { btn.disabled = false; st.textContent = o.d.erro || "Não foi possível criar a wiki."; return; }
          location.href = o.d.url || ("/b/" + slug + "/wiki/");
        }).catch(function () { btn.disabled = false; st.textContent = "Falha de rede."; });
      });
      actions.appendChild(btn);
      if (actions.parentNode) actions.parentNode.insertBefore(st, actions.nextSibling);
    }
  }

  function go() {
    var avUrl = "/api/comunidades/" + encodeURIComponent(slug) + "/avatar";
    var wikiUrl = "/api/comunidades/" + encodeURIComponent(slug) + "/wiki";
    Promise.all([
      req("GET", avUrl).catch(function () { return { res: { ok: false }, d: {} }; }),
      req("GET", wikiUrl).catch(function () { return { res: { ok: false }, d: {} }; }),
    ]).then(function (pair) {
      var av = pair[0], wk = pair[1];
      if (av.res.ok) {
        arteState.avatar = av.d.avatar || null;
        arteState.camadas = av.d.camadas || null;
        arteState.pode = av.d.pode_editar === true;
        if (arteState.pode) showArteButton();
      }
      if (wk.res.ok) {
        wikiState.existe = wk.d.existe === true;
        wikiState.pode_criar = wk.d.pode_criar === true;
        wikiState.url = wk.d.url || ("/b/" + slug + "/wiki/");
        showWiki();
      }
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go);
  else go();
})();
