// MOR-43: feed da página inicial — literatura, catálogo em grade das b/, postagens de perfil.
(function () {
  "use strict";

  // Esconde a estante de livros do feed da inicial por enquanto.
  // Para reativar: volte esta flag para true (e a de mesmo nome em functions/api/inicio.js).
  var MOSTRAR_ESTANTE_NO_FEED = false;

  function el(tag, attrs) {
    var node = document.createElement(tag);
    var key, val, i, child;
    attrs = attrs || {};
    for (key in attrs) {
      if (!Object.prototype.hasOwnProperty.call(attrs, key)) continue;
      val = attrs[key];
      if (val == null || val === false) continue;
      if (key === "class") node.className = val;
      else if (key === "html") node.innerHTML = val;
      else node.setAttribute(key, val);
    }
    for (i = 2; i < arguments.length; i++) {
      child = arguments[i];
      if (child == null || child === false) continue;
      if (typeof child === "string" || typeof child === "number") node.appendChild(document.createTextNode(String(child)));
      else node.appendChild(child);
    }
    return node;
  }

  function rel(iso) {
    if (window.BDI18n && BDI18n.relativeTime) return BDI18n.relativeTime(iso);
    if (window.BDAccount && window.BDAccount.relativeTime) return window.BDAccount.relativeTime(iso);
    var t = Date.parse(iso);
    if (Number.isNaN(t)) return "";
    var sec = Math.round((Date.now() - t) / 1000);
    if (sec < 45) return "há poucos segundos";
    var min = Math.round(sec / 60);
    if (min < 60) return min === 1 ? "há 1 minuto" : "há " + min + " minutos";
    var hr = Math.round(min / 60);
    if (hr < 24) return hr === 1 ? "há 1 hora" : "há " + hr + " horas";
    var day = Math.round(hr / 24);
    if (day < 30) return day === 1 ? "há 1 dia" : "há " + day + " dias";
    try { return new Date(t).toLocaleDateString("pt-BR"); } catch (e) { return iso; }
  }

  function fitScale(arte) {
    var lines = String(arte || "").split("\n"), cols = 1;
    lines.forEach(function (l) { cols = Math.max(cols, Array.from(l).length); });
    return Math.max(0.3, Math.min(1.1, (34 - 6) / (cols * 6.02), (30 - 6) / (Math.max(1, lines.length) * 11))).toFixed(3);
  }

  function bIcon(slug, av) {
    if (window.BDBAvatar) return window.BDBAvatar.icon(slug, av, "mini");
    var cls = "or-b-icon or-b-icon-mini";
    if (!av || !av.arte) return el("span", { class: cls + " or-b-tile", "aria-hidden": "true" }, "b");
    var pre = el("span", { class: "av-pre" });
    if (window.BDAccount && window.BDAccount.colorize) window.BDAccount.colorize(pre, av.arte, av.cores || null);
    else pre.textContent = av.arte;
    return el("span", { class: cls + " ascii-avatar", "aria-hidden": "true", style: "--av-scale:" + fitScale(av.arte) }, pre);
  }

  function green(node, text) {
    if (window.BDAccount && window.BDAccount.appendGreen) return window.BDAccount.appendGreen(node, text);
    node.appendChild(document.createTextNode(text || ""));
    return node;
  }

  function isEn() { return window.BDI18n && BDI18n.lang && BDI18n.lang() === "en"; }
  function tx(pt, en) { return isEn() ? en : pt; }
  function commentsLabel(n) {
    n = Number(n || 0);
    if (isEn()) return n === 1 ? "1 comment" : n + " comments";
    return n === 1 ? tx("1 comentário", "1 comment") : n + tx(" comentários", " comments");
  }

  function litCard(item) {
    var a = el("a", { class: "feed-card inicio-lit-card", href: item.href || "/l/" });
    a.appendChild(el("img", { class: "inicio-lit-cover", src: "/l/biblia-amarela-capa.jpg", alt: "", loading: "lazy" }));
    a.appendChild(el("div", { class: "card-body" },
      el("span", { class: "card-badge" }, isEn() ? "literature" : "literatura"),
      el("h3", { class: "card-title" }, item.titulo || (isEn() ? "community library" : "literatura da comunidade")),
      item.subtitulo ? el("p", { class: "card-text" }, item.subtitulo) : null,
      el("span", { class: "read-more" }, isEn() ? "read in the community library" : "ler na literatura da comunidade")));
    return a;
  }

  function bCard(p) {
    var href = p.url || ("/b/" + p.community + "/p/" + p.id);
    var mid = p.midia;
    var card = el("a", { class: "feed-card inicio-b-card" + (mid && mid.miniatura ? " has-midia" : ""), href: href, "data-post-id": p.id });
    card.appendChild(el("div", { class: "inicio-b-head" },
      el("span", { class: "inicio-b-av" }, bIcon(p.community, p.avatar)),
      el("span", { class: "inicio-b-nome" }, p.community || "")));
    var main = el("div", { class: "inicio-b-main" });
    var copy = el("div", { class: "inicio-b-copy" });
    if (mid && mid.miniatura) {
      var thumb = el("div", { class: "inicio-b-thumb" });
      thumb.appendChild(el("img", { src: mid.miniatura, alt: "", loading: "lazy", decoding: "async" }));
      if (mid.tipo === "video") thumb.appendChild(el("span", { class: "inicio-b-play", "aria-hidden": "true" }, "▶"));
      copy.appendChild(thumb);
    }
    copy.appendChild(el("h3", { class: "card-title" }, p.title || tx("Sem título", "Untitled")));
    if (p.excerpt) copy.appendChild(green(el("p", { class: "card-text" }), p.excerpt));
    main.appendChild(copy);
    main.appendChild(el("div", { class: "inicio-b-foot" }, commentsLabel(p.comment_count)));
    card.appendChild(main);
    return card;
  }

  function lineBoxes(node) {
    var range = document.createRange(), out = [], i, r;
    try { range.selectNodeContents(node); } catch (e) { return out; }
    var list = range.getClientRects();
    for (i = 0; i < list.length; i++) {
      r = list[i];
      if (r.width > 0 && r.height > 0) out.push(r);
    }
    return out;
  }

  function copyLineBottoms(box) {
    var nodes = box.querySelectorAll(".card-title, .card-text"), all = [], i;
    for (i = 0; i < nodes.length; i++) all = all.concat(lineBoxes(nodes[i]));
    all.sort(function (a, b) { return a.top - b.top || a.bottom - b.bottom; });
    return all;
  }

  function clampBudget(box) {
    var text = box.querySelector(".card-text");
    var lineH = parseFloat(text ? getComputedStyle(text).lineHeight : getComputedStyle(box).lineHeight) || 21;
    var mobile = window.matchMedia("(max-width: 640px)").matches;
    var thumb = box.querySelector(".inicio-b-thumb");
    var boxTop = box.getBoundingClientRect().top;
    if (thumb) {
      return (thumb.getBoundingClientRect().bottom - boxTop) + 6 + lineH * (mobile ? 4 : 5);
    }
    var title = box.querySelector(".card-title");
    var titleH = title ? title.getBoundingClientRect().height : lineH;
    return titleH + 4 + lineH * (mobile ? 6 : 7);
  }

  var clampLock = false;
  function markClamped(root) {
    if (clampLock) return;
    clampLock = true;
    try { markClampedApply(root); }
    finally {
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { clampLock = false; });
      });
    }
  }
  function markClampedApply(root) {
    (root || document).querySelectorAll(".inicio-b-copy").forEach(function (box) {
      box.style.maxHeight = "";
      box.classList.remove("is-clamped");
      var budget = clampBudget(box);
      var natural = box.scrollHeight;
      if (natural <= budget + 0.5) return;
      var boxRect = box.getBoundingClientRect();
      var rects = copyLineBottoms(box);
      if (!rects.length) return;
      var last = null, i, relBottom;
      for (i = 0; i < rects.length; i++) {
        relBottom = rects[i].bottom - boxRect.top;
        if (relBottom <= budget + 0.6) last = i;
      }
      if (last == null) last = 0;
      if (last === rects.length - 1 && (rects[last].bottom - boxRect.top) <= natural + 0.5 && natural <= budget + 1) {
        return;
      }
      var topRel = rects[last].bottom - boxRect.top;
      var next = rects[last + 1];
      var maxH;
      if (next) {
        var nextTop = next.top - boxRect.top;
        maxH = Math.min((topRel + nextTop) / 2, nextTop - 0.5);
        maxH = Math.max(maxH, topRel);
      } else {
        maxH = topRel;
      }
      maxH = Math.round(maxH * 100) / 100;
      if (maxH < 1) return;
      box.style.maxHeight = maxH + "px";
      box.classList.add("is-clamped");
    });
  }

  function watchClamps(host) {
    markClamped(host);
    requestAnimationFrame(function () { markClamped(host); });
    if (host._inicioRO) try { host._inicioRO.disconnect(); } catch (e) {}
    if (typeof ResizeObserver !== "undefined") {
      var ro = new ResizeObserver(function () { markClamped(host); });
      host.querySelectorAll(".inicio-b-copy").forEach(function (box) { ro.observe(box); });
      host._inicioRO = ro;
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { markClamped(host); }).catch(function () {});
    }
  }

  function perfilCard(p) {
    var u = p.usuario || {};
    var href = p.url || (u.username ? "/@" + u.username + "#pp-" + p.id : "/");
    var av = (u.avatar && window.BDAccount && window.BDAccount.avatarNode) ? window.BDAccount.avatarNode(u, "xs") : el("span", { class: "card-avatar" }, (u.username || "?").charAt(0).toUpperCase());
    var name = el("a", { class: "card-author", href: u.username ? "/@" + u.username : href }, u.username ? ">>" + u.username : "perfil");
    var body = green(el("p", { class: "card-text" }), p.body || "");
    var media = null;
    if (p.midia && window.BDMidia) media = window.BDMidia.node(p.midia);
    var art = el("article", { class: "feed-card card-texto inicio-perfil-card", "data-pp-id": p.id },
      el("div", { class: "card-header" }, av, el("div", { class: "card-meta" }, name, el("span", { class: "card-time" }, rel(p.created_at))), el("span", { class: "card-badge" }, isEn() ? "profile" : "perfil")),
      el("div", { class: "card-body" }, body, media),
      el("div", { class: "card-actions" }, el("a", { class: "card-action", href: href }, isEn() ? "view on profile" : "ver no perfil")));
    return art;
  }

  function section(title, extra, children, emptyText) {
    var sec = el("section", { class: "inicio-sec" }, el("h2", { class: "inicio-sec-h" }, title, extra || null));
    if (!children || !children.length) {
      sec.appendChild(el("p", { class: "inicio-vazio" }, emptyText));
      return sec;
    }
    children.forEach(function (c) { sec.appendChild(c); });
    return sec;
  }

  var DEFAULT_SORT = "alta";
  var SORTS = { alta: 1, novos: 1, melhores: 1, links: 1 };
  var PERIODOS = { "7d": 1, "30d": 1, tudo: 1 };

  function canonSort(s) {
    s = String(s || "").toLowerCase();
    if (s === "links" || s === "em-alta" || s === "emalta") return "alta";
    return SORTS[s] ? s : DEFAULT_SORT;
  }
  function sortFromUrl() {
    var s = "";
    try { s = (new URLSearchParams(location.search).get("sort") || "").toLowerCase(); } catch (e) { s = ""; }
    return canonSort(s);
  }
  function periodoFromUrl() {
    var p = "";
    try { p = (new URLSearchParams(location.search).get("periodo") || "").toLowerCase(); } catch (e) { p = ""; }
    return PERIODOS[p] ? p : "30d";
  }
  function feedQuery(sort, periodo) {
    var q = [];
    sort = canonSort(sort);
    if (sort && sort !== DEFAULT_SORT) q.push("sort=" + encodeURIComponent(sort));
    if (sort === "melhores") q.push("periodo=" + encodeURIComponent(PERIODOS[periodo] ? periodo : "30d"));
    return q.length ? "?" + q.join("&") : "";
  }
  function tabsFor(sort, periodo) {
    var nav = el("nav", { class: "inicio-feed-nav", "aria-label": "Ordem do feed" });
    var ul = el("ul", { class: "inicio-tabs" });
    [["alta", isEn() ? "Hot" : "Em alta"], ["novos", isEn() ? "New" : "Novos"], ["melhores", isEn() ? "Top" : "Melhores"]].forEach(function (pair) {
      var href = "/" + feedQuery(pair[0], pair[0] === "melhores" ? periodo : null);
      var a = el("a", { href: href, "data-sort": pair[0] }, pair[1]);
      var li = el("li", { class: pair[0] === sort ? "selected" : "" }, a);
      if (pair[0] === sort) a.setAttribute("aria-current", "page");
      ul.appendChild(li);
    });
    nav.appendChild(ul);
    if (sort === "melhores") {
      var per = el("ul", { class: "inicio-periodo", "aria-label": tx("Período de Melhores", "Best period") });
      [["7d", "7 dias"], ["30d", "30 dias"], ["tudo", "tudo"]].forEach(function (pair) {
        var a = el("a", { href: "/" + feedQuery("melhores", pair[0]), "data-periodo": pair[0] }, pair[1]);
        var li = el("li", { class: pair[0] === periodo ? "selected" : "" }, a);
        if (pair[0] === periodo) a.setAttribute("aria-current", "page");
        per.appendChild(li);
      });
      nav.appendChild(per);
    }
    return nav;
  }

  function render(host, data) {
    while (host.firstChild) host.removeChild(host.firstChild);
    var sort = canonSort(data.sort || sortFromUrl());
    var periodo = data.periodo || periodoFromUrl();
    host.appendChild(tabsFor(sort, periodo));
    var lit = MOSTRAR_ESTANTE_NO_FEED ? (data.literatura || []) : [];
    var grade = (data.grade_b && data.grade_b.postagens) || [];
    var perfil = data.perfil || [];

    if (lit.length) {
      var wrap = el("div", { class: "inicio-lit" });
      lit.forEach(function (x) { wrap.appendChild(litCard(x)); });
      host.appendChild(section(isEn() ? "community library" : "literatura da comunidade", el("a", { href: "/l/" }, isEn() ? "open the shelf" : "abrir a estante"), [wrap]));
    }

    var gwrap = el("div", { class: "inicio-b-grid" });
    grade.forEach(function (p) { gwrap.appendChild(bCard(p)); });
    host.appendChild(section(isEn() ? "in the b/" : "nas b/", el("a", { href: "/b/todas/" }, isEn() ? "all posts" : "todas as postagens"),
      grade.length ? [gwrap] : null,
      isEn() ? "There are no community posts yet. " : "Ainda não há postagens nas comunidades. "));
    if (!grade.length) {
      var ev = host.querySelector(".inicio-sec:last-child .inicio-vazio");
      if (ev) ev.appendChild(el("a", { href: "/b/" }, isEn() ? "See the communities" : "Ver as comunidades"));
    }

    var pwrap = el("div", { class: "inicio-perfil" });
    perfil.forEach(function (p) { pwrap.appendChild(perfilCard(p)); });
    host.appendChild(section(isEn() ? "on profiles" : "nos perfis", null,
      perfil.length ? [pwrap] : null,
      isEn() ? "No profile posts yet. Sign in and write on your profile to appear here." : "Nenhuma postagem de perfil ainda. Entre na sua conta e escreva no seu perfil para aparecer aqui."));

    if (!lit.length && !grade.length && !perfil.length) {
      host.insertBefore(el("p", { class: "inicio-vazio" }, isEn() ? "The feed is still empty." : "O feed ainda está vazio."), host.firstChild);
    }
    watchClamps(host);
  }

  function loadFeed(host, sort, periodo) {
    var qs = feedQuery(sort, periodo);
    fetch("/api/inicio" + qs, { headers: { Accept: "application/json" }, credentials: "same-origin" })
      .then(function (r) { return r.json().then(function (d) { return { r: r, d: d }; }); })
      .then(function (out) {
        if (!out.r.ok) {
          host.textContent = "";
          host.appendChild(el("p", { class: "inicio-erro" }, (out.d && out.d.erro) || isEn() ? "Could not load the feed." : "Não foi possível carregar o feed."));
          return;
        }
        render(host, out.d);
      })
      .catch(function () {
        host.textContent = "";
        host.appendChild(el("p", { class: "inicio-erro" }, isEn() ? "Network error while loading the feed." : "Falha de rede ao carregar o feed."));
      });
  }

  function start() {
    var host = document.getElementById("inicio-feed");
    if (!host) return;
    host.addEventListener("click", function (ev) {
      var a = ev.target && ev.target.closest && ev.target.closest(".inicio-feed-nav a[data-sort], .inicio-feed-nav a[data-periodo]");
      if (!a || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      ev.preventDefault();
      var sort = a.getAttribute("data-sort") ? canonSort(a.getAttribute("data-sort")) : "melhores";
      var periodo = a.getAttribute("data-periodo") || periodoFromUrl();
      if (a.getAttribute("data-periodo")) sort = "melhores";
      if (window.history && history.replaceState) {
        history.replaceState(null, "", location.pathname + feedQuery(sort, periodo));
      }
      loadFeed(host, sort, periodo);
    });
    loadFeed(host, sortFromUrl(), periodoFromUrl());
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
