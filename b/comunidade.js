(function () {
  "use strict";
  function isEn() { return window.BDI18n && BDI18n.lang && BDI18n.lang() === "en"; }
  function tx(pt, en) { return isEn() ? en : pt; }
  function anonName() { return (window.BDI18n && BDI18n.anonName) ? BDI18n.anonName() : (isEn() ? "anonymous" : "anônimo"); }
  function shownName(name, isAnon) { return (window.BDI18n && BDI18n.shownName) ? BDI18n.shownName(name, isAnon) : (isAnon || !name ? anonName() : name); }
  function loc() { return (window.BDI18n && BDI18n.locale && BDI18n.locale()) || "pt-BR"; }

  // MOR-40: greentext — mesmas regras de account.js (BDAccount.appendGreen); cópia local caso account.js ainda não tenha carregado.
  var GREEN_RE = /^[ \t]*>(?!>[A-Za-z0-9_])/;
  function greenText(node, text) {
    if (window.BDAccount && window.BDAccount.appendGreen) return window.BDAccount.appendGreen(node, text);
    String(text == null ? "" : text).split(/\r?\n/).forEach(function (line, i) {
      if (i) node.appendChild(document.createTextNode("\n"));
      if (!line) return;
      if (GREEN_RE.test(line)) { var sp = document.createElement("span"); sp.className = "bd-green"; sp.textContent = line; node.appendChild(sp); }
      else node.appendChild(document.createTextNode(line));
    });
    return node;
  }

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
      else if (key.slice(0, 2) === "on" && typeof val === "function") {
        node.addEventListener(key.slice(2).toLowerCase(), val);
      } else node.setAttribute(key, val);
    }
    for (i = 2; i < arguments.length; i++) {
      child = arguments[i];
      if (child == null || child === false) continue;
      if (typeof child === "string" || typeof child === "number") {
        node.appendChild(document.createTextNode(String(child)));
      } else node.appendChild(child);
    }
    return node;
  }

  function relativeTime(iso) {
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
    try {
      return new Date(t).toLocaleDateString("pt-BR");
    } catch (e) {
      return iso;
    }
  }

  function authorNode(p) {
    if (p.usuario && p.usuario.username && window.BDAccount) {
      var link = window.BDAccount.userLink(p.usuario, "or-author user-mention");
      if (!p.anonimo || !window.BDAccount.appendAnonExtras) return link;
      return window.BDAccount.appendAnonExtras(el("span", { class: "bd-anon-author" }, link), p);
    }
    return el("span", { class: "or-author" }, shownName(p.name, p.anonimo));
  }

  // b/rf: selo "via r/reclamacoesfuteis", autor original e link para a postagem no Reddit.
  function redditVia(p) {
    var r = p && p.reddit;
    if (!r || !r.permalink) return null;
    var sub = r.sub || "reclamacoesfuteis";
    return el("span", { class: "bd-reddit-via", title: tx("importada do r/", "imported from r/") + sub },
      el("a", { class: "bd-reddit-sub", href: "https://www.reddit.com/r/" + sub + "/", rel: "noopener noreferrer nofollow", target: "_blank" }, "via r/" + sub),
      r.autor ? el("span", { class: "bd-reddit-autor" }, " · " + tx("por", "by") + " u/" + r.autor) : null,
      " · ",
      el("a", { class: "bd-reddit-link", href: r.permalink, rel: "noopener noreferrer nofollow", target: "_blank" }, tx("ver no Reddit", "view on Reddit")));
  }

  function domainOf(link) {
    try {
      return new URL(link).hostname.replace(/^www\./, "");
    } catch (e) {
      return "";
    }
  }

  function pinTag() {
    return el("span", { class: "or-sticky-tag or-fixado-tag", title: "fixado por um ADM" }, el("i", { class: "fa-solid fa-thumbtack", "aria-hidden": "true" }), " fixado");
  }

  // MOR-41: feed geral (/b/todas/) — selo de origem: avatar ASCII da b/ (ou o "b" laranja) + "b/nome" com link.
  var TODAS = null; // { bases: { slug: { avatar } } } quando o feed é o geral
  function originBadge(p) {
    if (!TODAS) return null;
    var b = TODAS.bases && TODAS.bases[p.community];
    var icon = window.BDBAvatar ? window.BDBAvatar.icon(p.community, b && b.avatar, "mini") : null;
    return el("a", { class: "bd-origem", href: "/b/" + p.community + "/", title: "postado em b/" + p.community }, icon, el("span", { class: "bd-origem-nome" }, "b/" + p.community));
  }

  function renderPost(p, rank, podeFixar) {
    var href = p.url || "/b/" + p.community + "/p/" + p.id;
    var n = Number(p.comment_count || 0);
    var commentsLabel = n === 1 ? tx("1 comentário", "1 comment") : n + tx(" comentários", " comments");
    var IMG = window.BDAccount && window.BDAccount.img;
    var MID = p.midia && window.BDMidia ? p.midia : null;
    var imgSrc = !MID && p.link && IMG ? IMG.url(p.link) : null;
    var thumb = el("a", { class: "or-thumb" + (imgSrc ? " or-thumb-img" : "") + (MID ? " or-thumb-midia" : ""), href: imgSrc ? p.link : href, "aria-hidden": "true", tabindex: "-1" });
    if (imgSrc) { thumb.setAttribute("target", "_blank"); thumb.setAttribute("rel", "noopener noreferrer nofollow"); }
    if (p.link && !MID) thumb.style.background = "var(--t-info-bg, #cee3f8)";
    thumb.appendChild(el("i", { class: MID ? (MID.tipo === "video" ? "fa-solid fa-film" : "fa-regular fa-image") : p.link ? (imgSrc ? "fa-regular fa-image" : "fa-solid fa-link") : "fa-regular fa-file-lines" }));
    if (MID) thumb.appendChild(window.BDMidia.square(MID));
    if (imgSrc) {
      var ti = IMG.node(imgSrc, p.link).firstChild;
      thumb.appendChild(ti);
    }
    var expando = null, expBtn = null;
    if (MID) {
      // MOR-38: arquivo enviado — o quadradinho e o botão abrem o arquivo embaixo do título (clicar nele de novo fecha).
      expando = el("div", { class: "or-expando or-expando-midia", hidden: "hidden" });
      expBtn = el("button", { type: "button", class: "or-expando-btn", "aria-expanded": "false", title: "mostrar arquivo", "aria-label": "mostrar arquivo" }, el("i", { class: MID.tipo === "video" ? "fa-solid fa-play" : "fa-solid fa-image", "aria-hidden": "true" }));
      var setExp = function (open) {
        if (open && !expando.firstChild) expando.appendChild(window.BDMidia.node(MID, { nome: true, removivel: p.proprio || podeFixar }));
        var fig = expando.querySelector(".bd-midia");
        if (!open && fig) window.BDMidia.close(fig);
        expando.hidden = !open;
        if (open && fig) window.BDMidia.open(fig);
        expBtn.setAttribute("aria-expanded", open ? "true" : "false");
        expBtn.classList.toggle("is-open", open);
        expBtn.setAttribute("title", open ? "ocultar arquivo" : "mostrar arquivo");
        expBtn.setAttribute("aria-label", open ? "ocultar arquivo" : "mostrar arquivo");
      };
      expBtn.addEventListener("click", function () { setExp(expando.hidden); });
      thumb.setAttribute("href", MID.url);
      thumb.addEventListener("click", function (ev) { if (ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return; ev.preventDefault(); setExp(expando.hidden); });
    } else if (imgSrc) {
      expando = el("div", { class: "or-expando", hidden: "hidden" });
      expBtn = el("button", { type: "button", class: "or-expando-btn", "aria-expanded": "false", title: "mostrar imagem", "aria-label": "mostrar imagem" }, el("i", { class: "fa-solid fa-image", "aria-hidden": "true" }));
      expBtn.addEventListener("click", function () {
        var open = expando.hidden;
        if (open && !expando.firstChild) expando.appendChild(IMG.node(imgSrc, p.link, "bd-img-full"));
        expando.hidden = !open;
        expBtn.setAttribute("aria-expanded", open ? "true" : "false");
        expBtn.classList.toggle("is-open", open);
        expBtn.setAttribute("title", open ? "ocultar imagem" : "mostrar imagem");
        expBtn.setAttribute("aria-label", open ? "ocultar imagem" : "mostrar imagem");
      });
    }
    var title = el("p", { class: "or-title" }, originBadge(p), TODAS ? " " : null, el("a", { href: href }, p.title || tx("Sem título", "Untitled")));
    if (p.link) {
      title.appendChild(document.createTextNode(" "));
      title.appendChild(el("span", { class: "or-domain" }, "(" + (domainOf(p.link) || "link") + ")"));
    } else {
      title.appendChild(document.createTextNode(" "));
      title.appendChild(el("span", { class: "or-domain" }, "(self." + p.community + ")"));
    }
    var tg = tagParts(p, podeFixar);
    if (tg.chips) { title.appendChild(document.createTextNode(" ")); title.appendChild(tg.chips); }
    var av = p.usuario && window.BDAccount && window.BDAccount.avatarNode ? window.BDAccount.avatarNode(p.usuario, "xs") : null;
    var tagline = el("p", { class: "or-tagline" + (av ? " has-avatar" : "") }, "enviado " + relativeTime(p.created_at) + " por ", av, authorNode(p), redditVia(p) ? " " : null, redditVia(p));
    if (p.fixado) tagline.insertBefore(pinTag(), tagline.firstChild);
    if (expBtn) tagline.insertBefore(expBtn, tagline.firstChild);
    if (MID) { tagline.appendChild(document.createTextNode(" · ")); tagline.appendChild(el("span", { class: "or-midia-info" }, "[" + window.BDMidia.info(MID) + "]")); }
    if (p.enquete) {
      var tot = Number(p.enquete.total || 0);
      tagline.appendChild(document.createTextNode(" · "));
      tagline.appendChild(el("span", { class: "or-poll-badge" + (p.enquete.encerrada ? " is-closed" : "") }, "[enquete]"));
      tagline.appendChild(document.createTextNode(" " + (tot === 1 ? "1 voto" : tot + " votos") + (p.enquete.encerrada ? " · encerrada" : "")));
    }
    var exp = p.body ? greenText(el("p", { class: "or-exp" }), p.body.length > 220 ? p.body.slice(0, 220) + "…" : p.body) : null;
    return el(
      "article",
      { class: "or-thing" + (p.fixado ? " or-fixado" : ""), "data-post-id": p.id },
      el("div", { class: "or-rank" }, String(rank)),
      thumb,
      el(
        "div",
        { class: "or-entry" },
        title,
        tagline,
        expando,
        exp,
        el(
          "ul",
          { class: "or-buttons bd-post-foot" },
          votesLi(p, podeFixar),
          el("li", null, el("a", { href: href }, commentsLabel)),
          el("li", null, el("a", { href: href }, "compartilhar")),
          el("li", null, el("button", { type: "button", class: "or-save" }, tx("salvar", "save"))),
          tg.li,
          p.proprio ? el("li", null, el("button", { type: "button", class: "or-excluir", "data-excluir-post": p.id }, tx("excluir", "delete"))) : null,
          podeFixar && !TODAS
            ? el("li", null, el("button", { type: "button", class: "or-fixar", "data-fixar-post": p.id, "data-fixado": p.fixado ? "1" : "0" }, p.fixado ? tx("desafixar", "unpin") : tx("fixar", "pin")))
            : null,
          p.conexao && window.BDAccount && window.BDAccount.banButton ? el("li", null, window.BDAccount.banButton("postagem", p.id, p.conexao)) : null,
          denunciarLi(p)
        ),
        p.proprio || podeFixar ? el("p", { class: "or-excluir-msg", role: "status", hidden: "hidden" }) : null
      )
    );
  }

  // MOR-50: "denunciar" no rodapé da postagem (quem não é o autor).
  function denunciarLi(p) {
    if (p.proprio || !p.id || !window.BDAccount || !window.BDAccount.denunciarButton) return null;
    return el("li", null, window.BDAccount.denunciarButton("post", p.id));
  }

  // ---------- Thread aberta (estilo chan) — padrão; "Navegação Compacta" volta à lista acima ----------
  var FOLD_KEY = "bd-threads-encolhidas", FOLD_MAX = 500;
  function foldedList() {
    try { var a = JSON.parse(localStorage.getItem(FOLD_KEY) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function isFolded(id) { return foldedList().indexOf(id) >= 0; }
  function setFolded(id, on) {
    var a = foldedList().filter(function (x) { return x !== id; });
    if (on) a.push(id);
    if (a.length > FOLD_MAX) a = a.slice(a.length - FOLD_MAX);
    try { if (a.length) localStorage.setItem(FOLD_KEY, JSON.stringify(a)); else localStorage.removeItem(FOLD_KEY); } catch (e) {}
  }
  function isCompact() {
    return document.documentElement.classList.contains("nav-compacta") || Boolean(window.BDCompacta && window.BDCompacta.get());
  }

  var pollObserver = null;
  function watchPoll(box) {
    if (!window.BDEnquete) return;
    if (!("IntersectionObserver" in window)) { window.BDEnquete.load(box); return; }
    if (!pollObserver) {
      pollObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          pollObserver.unobserve(en.target);
          window.BDEnquete.load(en.target);
        });
      }, { rootMargin: "300px 0px" });
    }
    pollObserver.observe(box);
  }

  function renderThread(p, podeFixar) {
    var href = p.url || "/b/" + p.community + "/p/" + p.id;
    var n = Number(p.comment_count || 0);
    var commentsLabel = n === 1 ? tx("1 comentário", "1 comment") : n + tx(" comentários", " comments");
    var IMG = window.BDAccount && window.BDAccount.img;
    var linkImg = p.link && IMG ? IMG.url(p.link) : null;
    var folded = isFolded(p.id);

    var toggle = el("button", { type: "button", class: "bd-thread-toggle", "aria-expanded": folded ? "false" : "true",
      title: folded ? "mostrar a thread" : "encolher a thread", "aria-label": (folded ? "mostrar a thread: " : "encolher a thread: ") + (p.title || "") }, folded ? "[+]" : "[−]");
    var title = el("a", { class: "bd-thread-title", href: href }, p.title || tx("Sem título", "Untitled"));
    var domain = el("span", { class: "or-domain" }, "(" + (p.link ? domainOf(p.link) || "link" : "self." + p.community) + ")");
    var av = p.usuario && window.BDAccount && window.BDAccount.avatarNode ? window.BDAccount.avatarNode(p.usuario, "xs") : null;
    var when = window.BDAccount && window.BDAccount.localTimeNode ? window.BDAccount.localTimeNode(p.created_at) : document.createTextNode(p.created_at || "");
    var meta = el("span", { class: "bd-thread-meta" + (av ? " has-avatar" : "") }, av, authorNode(p), " ", when,
      el("span", { class: "bd-thread-rel" }, " (" + relativeTime(p.created_at) + ")"), redditVia(p) ? " " : null, redditVia(p));
    var summary = el("span", { class: "bd-thread-resumo" }, " · ", el("a", { href: href }, commentsLabel));
    var tgt = tagParts(p, podeFixar);
    var head = el("div", { class: "bd-thread-head" }, toggle, " ", p.fixado ? pinTag() : null, p.fixado ? " " : null,
      el("span", { class: "bd-thread-titleline" }, title, " ", domain), tgt.chips ? " " : null, tgt.chips, " ", meta,
      p.enquete ? el("span", { class: "or-poll-badge" + (p.enquete.encerrada ? " is-closed" : "") }, " [enquete]") : null, summary);

    var body = el("div", { class: "bd-thread-body", id: "thread-" + p.id });
    if (folded) body.hidden = true;
    if (p.link) body.appendChild(el("p", { class: "or-post-link" }, el("a", { href: p.link, rel: "noopener noreferrer nofollow", target: "_blank" }, p.link)));
    // MOR-38: arquivo enviado — miniatura à esquerda, texto ao lado (como no chan).
    if (p.midia && window.BDMidia) body.appendChild(window.BDMidia.node(p.midia, { removivel: p.proprio || podeFixar }));
    var media = el("div", { class: "bd-thread-media" });
    if (linkImg) media.appendChild(IMG.node(linkImg, p.link, "bd-img-thread"));
    if (p.body && IMG) IMG.inText(p.body).forEach(function (x) { if (x.src !== linkImg) media.appendChild(IMG.node(x.src, IMG.url(x.href) ? x.href : x.src, "bd-img-thread")); });
    if (media.firstChild) body.appendChild(media);
    if (p.body) body.appendChild(greenText(el("div", { class: "or-md or-post-body bd-thread-text" }), p.body));
    if (p.enquete) {
      var poll = el("section", { class: "bd-poll", "data-enquete": p.id, "aria-label": "Enquete" },
        el("p", { class: "bd-poll-head" }, el("span", { class: "bd-poll-tag" }, "[enquete]"),  " " + tx("carregando…", "loading…")));
      body.appendChild(poll);
      watchPoll(poll);
    }
    body.appendChild(el("ul", { class: "or-buttons bd-thread-actions bd-post-foot" },
      votesLi(p, podeFixar),
      el("li", null, el("a", { href: href, class: "bd-thread-comments" }, commentsLabel)),
      el("li", null, el("a", { href: href }, "compartilhar")),
      el("li", null, el("button", { type: "button", class: "or-save" }, tx("salvar", "save"))),
      tgt.li,
      p.proprio ? el("li", null, el("button", { type: "button", class: "or-excluir", "data-excluir-post": p.id }, tx("excluir", "delete"))) : null,
      podeFixar && !TODAS ? el("li", null, el("button", { type: "button", class: "or-fixar", "data-fixar-post": p.id, "data-fixado": p.fixado ? "1" : "0" }, p.fixado ? tx("desafixar", "unpin") : tx("fixar", "pin"))) : null,
      p.conexao && window.BDAccount && window.BDAccount.banButton ? el("li", null, window.BDAccount.banButton("postagem", p.id, p.conexao)) : null,
      denunciarLi(p)));
    if (p.proprio || podeFixar) body.appendChild(el("p", { class: "or-excluir-msg", role: "status", hidden: "hidden" }));
    toggle.setAttribute("aria-controls", body.id);

    var origem = originBadge(p);
    var art = el("article", { class: "or-thing bd-thread" + (p.fixado ? " or-fixado" : "") + (folded ? " is-collapsed" : "") + (origem ? " has-origem" : ""), "data-post-id": p.id },
      origem ? el("div", { class: "bd-origem-row" }, origem) : null, head, body);
    toggle.addEventListener("click", function () {
      var fold = !art.classList.contains("is-collapsed");
      art.classList.toggle("is-collapsed", fold);
      body.hidden = fold;
      toggle.textContent = fold ? "[+]" : "[−]";
      toggle.setAttribute("aria-expanded", fold ? "false" : "true");
      toggle.setAttribute("title", fold ? "mostrar a thread" : "encolher a thread");
      toggle.setAttribute("aria-label", (fold ? "mostrar a thread: " : "encolher a thread: ") + (p.title || ""));
      setFolded(p.id, fold);
    });
    return art;
  }

  // MOR-36: etiquetas — chips perto do título (clicar filtra o feed) e botão "etiquetas" no rodapé (autor com conta ou ADM).
  function tagParts(p, adm) {
    if (!window.BDEtiquetas) return { chips: null, li: null };
    var o = { tipo: "post", id: p.id, b: p.community, lista: p.etiquetas || [], adm: Boolean(adm), onChange: function (l) { p.etiquetas = l; } };
    var h = window.BDEtiquetas.host(o);
    var li = p.proprio || adm ? el("li", { class: "bd-tag-anchor" }, window.BDEtiquetas.editButton(h, o)) : null;
    return { chips: h, li: li };
  }

  // MOR-35: votos ▲/▼ + nota ★ no rodapé (servidor manda; ver /votos.js). "quem votou" só para ADM desta b/.
  function votesLi(p, adm) {
    if (!window.BDVotos) return null;
    var v = p.votos || {};
    return el("li", { class: "bd-votos-li" }, window.BDVotos.bar({
      tipo: "post", id: p.id, score: v.score, meu: v.meu, nota_media: v.nota_media, nota_total: v.nota_total, minha_nota: v.minha_nota,
      proprio: Boolean(p.proprio), adm: Boolean(adm),
      onChange: function (nv) { p.votos = nv; },
    }));
  }

  function bindVotes(root) {
    if (window.BDComunidadesUI && typeof window.BDComunidadesUI.bind === "function") {
      window.BDComunidadesUI.bind(root);
    }
  }

  var loadSeq = 0;

  var SORTS = { alta: 1, novos: 1, melhores: 1, links: 1 };
  var DEFAULT_SORT = "alta";
  var currentSort = "alta";
  var currentTag = "";
  var PERIODOS = { "7d": 1, "30d": 1, tudo: 1 };
  var currentPeriodo = "30d";
  function tagFromUrl() {
    try { var t = (new URLSearchParams(location.search).get("etiqueta") || "").toLowerCase().trim(); return /^[a-z0-9-]{1,24}$/.test(t) ? t : ""; } catch (e) { return ""; }
  }
  function canonSort(s) {
    s = String(s || "").toLowerCase();
    if (s === "links" || s === "em-alta" || s === "emalta") return "alta";
    return SORTS[s] ? s : DEFAULT_SORT;
  }
  function feedQuery(sort, tag, periodo) {
    var q = [];
    sort = canonSort(sort);
    if (sort && sort !== DEFAULT_SORT) q.push("sort=" + encodeURIComponent(sort));
    if (sort === "melhores") q.push("periodo=" + encodeURIComponent(PERIODOS[periodo] ? periodo : "30d"));
    if (tag) q.push("etiqueta=" + encodeURIComponent(tag));
    return q.length ? "?" + q.join("&") : "";
  }
  // Faixa "filtrando por etiqueta" com o link para tirar o filtro.
  function tagFilterBar(data) {
    if (!currentTag) return null;
    var t = (data && data.etiqueta) || { slug: currentTag, nome: currentTag, cor: "0" };
    var chip = window.BDEtiquetas ? window.BDEtiquetas.chips([t], {}) : el("strong", null, t.nome);
    return el("p", { class: "bd-tag-filtro", role: "status" }, "Filtrando por etiqueta ", chip,
      t.inexistente ? el("span", null, tx(" (não existe aqui)", " (not available here)")) : null,
      el("a", { class: "bd-tag-filtro-x", href: location.pathname + feedQuery(currentSort, "", currentPeriodo), "data-tirar-filtro": "1" }, "× tirar filtro"));
  }

  function sortFromUrl() {
    var s = "";
    try {
      s = (new URLSearchParams(location.search).get("sort") || "").toLowerCase();
    } catch (e) {
      s = "";
    }
    return canonSort(s);
  }
  function periodoFromUrl() {
    var p = "";
    try { p = (new URLSearchParams(location.search).get("periodo") || "").toLowerCase(); } catch (e) { p = ""; }
    return PERIODOS[p] ? p : "30d";
  }

  function markSortTab(sort) {
    var tabs = document.querySelectorAll(".or-tabmenu a[data-sort]");
    Array.prototype.forEach.call(tabs, function (a) {
      var key = a.getAttribute("data-sort");
      if (key === "links") key = "alta";
      var on = key === sort;
      if (a.parentElement) a.parentElement.classList.toggle("selected", on);
      if (on) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    ensurePeriodoNav();
  }

  function ensurePeriodoNav() {
    var menu = document.querySelector(".or-tabmenu");
    if (!menu) return;
    var wrap = document.querySelector("ul.or-periodo");
    if (!wrap) {
      wrap = document.createElement("ul");
      wrap.className = "or-periodo";
      wrap.setAttribute("aria-label", tx("Período de Melhores", "Best period"));
      [["7d", "7 dias"], ["30d", "30 dias"], ["tudo", "tudo"]].forEach(function (pair) {
        var li = document.createElement("li");
        var a = document.createElement("a");
        a.setAttribute("data-periodo", pair[0]);
        a.href = location.pathname + feedQuery("melhores", currentTag, pair[0]);
        a.textContent = pair[1];
        li.appendChild(a);
        wrap.appendChild(li);
      });
      menu.parentNode.insertBefore(wrap, menu.nextSibling);
    }
    wrap.hidden = currentSort !== "melhores";
    Array.prototype.forEach.call(wrap.querySelectorAll("a[data-periodo]"), function (a) {
      var on = a.getAttribute("data-periodo") === currentPeriodo;
      if (a.parentElement) a.parentElement.classList.toggle("selected", on);
      if (on) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
      a.href = location.pathname + feedQuery("melhores", currentTag, a.getAttribute("data-periodo"));
    });
  }

  function bindSortTabs(slug, host) {
    var tabs = document.querySelectorAll(".or-tabmenu a[data-sort]");
    Array.prototype.forEach.call(tabs, function (a) {
      a.addEventListener("click", function (ev) {
        if (ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
        ev.preventDefault();
        var sort = a.getAttribute("data-sort");
        currentSort = canonSort(sort);
        if (currentSort === "melhores" && !PERIODOS[currentPeriodo]) currentPeriodo = "30d";
        markSortTab(currentSort);
        if (window.history && history.replaceState) {
          history.replaceState(null, "", location.pathname + feedQuery(currentSort, currentTag, currentPeriodo));
        }
        loadPosts(slug, host);
      });
    });
    document.addEventListener("click", function (ev) {
      var a = ev.target && ev.target.closest && ev.target.closest("ul.or-periodo a[data-periodo]");
      if (!a || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      ev.preventDefault();
      currentPeriodo = PERIODOS[a.getAttribute("data-periodo")] ? a.getAttribute("data-periodo") : "30d";
      currentSort = "melhores";
      markSortTab(currentSort);
      if (window.history && history.replaceState) {
        history.replaceState(null, "", location.pathname + feedQuery(currentSort, currentTag, currentPeriodo));
      }
      loadPosts(slug, host);
    });
  }

  var lastFeed = null;
  function renderFeed(host, data) {
    var posts = data.postagens || [];
    while (host.firstChild) host.removeChild(host.firstChild);
    var compact = isCompact();
    host.classList.toggle("bd-feed-threads", !compact);
    host.classList.toggle("bd-feed-compacto", compact);
    var IMG = window.BDAccount && window.BDAccount.img;
    var hasImg = IMG && posts.some(function (p) { return p.midia || (p.link && IMG.url(p.link)) || (!compact && p.body && IMG.inText(p.body).length); });
    var fbar = tagFilterBar(data);
    if (fbar) host.appendChild(fbar);
    if (hasImg) host.appendChild(el("p", { class: "bd-img-toggle-row or-img-toggle-row" }, IMG.toggle()));
    posts.forEach(function (p, i) {
      var adm = data.todas ? Boolean(p.pode_moderar) : Boolean(data.pode_fixar);
      host.appendChild(compact ? renderPost(p, i + 1, adm) : renderThread(p, adm));
    });
    bindVotes(host);
    if (IMG && IMG.scanBroken) IMG.scanBroken();
  }
  document.addEventListener("bd:compacta", function () {
    if (lastFeed && lastFeed.host && (lastFeed.data.postagens || []).length) renderFeed(lastFeed.host, lastFeed.data);
  });

  function loadPosts(slug, host, emptyText) {
    var seq = ++loadSeq;
    var qs = feedQuery(currentSort, currentTag, currentPeriodo);
    var api = TODAS ? "/api/b/todas" : "/api/comunidades/" + encodeURIComponent(slug) + "/posts";
    return fetch(api + qs, {
      credentials: "same-origin",
      headers: { Accept: "application/json" },
    })
      .then(function (res) {
        return res.json().then(function (data) {
          return { res: res, data: data };
        });
      })
      .then(function (out) {
        if (seq !== loadSeq) return;
        while (host.firstChild) host.removeChild(host.firstChild);
        if (!out.res.ok) {
          host.appendChild(
            el("p", { class: "or-empty" }, out.data && out.data.erro ? out.data.erro : tx("Não foi possível carregar as postagens.", "Could not load the posts."))
          );
          return;
        }
        var posts = out.data.postagens || [];
        if (!posts.length) {
          var fb = tagFilterBar(out.data);
          if (fb) host.appendChild(fb);
          host.appendChild(el("p", { class: "or-empty" }, currentTag ? tx("Nenhuma postagem com esta etiqueta.", "No posts with this tag.") : (emptyText || tx("Nenhuma postagem ainda. Seja o primeiro.", "No posts yet. Be the first."))));
          return;
        }
        if (TODAS) TODAS.bases = out.data.bases || {};
        lastFeed = { host: host, data: out.data };
        renderFeed(host, out.data);
      })
      .catch(function () {
        if (seq !== loadSeq) return;
        while (host.firstChild) host.removeChild(host.firstChild);
        host.appendChild(el("p", { class: "or-empty" }, "Falha de rede ao carregar as postagens."));
      });
  }

  var POLL_MAX = 6, POLL_MIN = 2, POLL_LABEL_MAX = 80;
  var POLL_PRAZOS = [["1h", "1 hora"], ["24h", "24 horas"], ["3d", "3 dias"], ["7d", "7 dias"]];
  function buildPollEditor() {
    var open = false;
    var toggle = el("button", { type: "button", class: "or-poll-toggle", "aria-expanded": "false" }, "+ Adicionar enquete");
    var list = el("ol", { class: "or-poll-opts" });
    var addBtn = el("button", { type: "button", class: "or-poll-add" }, tx("+ opção", "+ option"));
    var sel = el("select", { name: "poll_prazo", class: "or-poll-prazo" });
    POLL_PRAZOS.forEach(function (p) { var o = el("option", { value: p[0] }, p[1]); if (p[0] === "24h") o.selected = true; sel.appendChild(o); });
    var anonBox = el("input", { type: "checkbox", name: "poll_permite_anon", class: "or-poll-anon" });
    var box = el("fieldset", { class: "or-poll-editor", hidden: "hidden" },
      el("legend", null, "Enquete"),
      list,
      el("p", { class: "or-poll-row" }, addBtn),
      el("label", { class: "or-poll-prazo-label" }, "Prazo ", sel),
      el("label", { class: "or-poll-anon-label" }, anonBox, tx(" Permitir votos de quem não tem conta", " Allow votes from people without an account")),
      el("p", { class: "or-poll-hint" }, tx("2 a 6 opções, até 80 caracteres cada. Por padrão, votar exige conta; 1 voto por conta, sem troca.", "2 to 6 options, up to 80 characters each. By default, voting requires an account; 1 vote per account, no changing it."))
    );
    function renumber() {
      var items = list.querySelectorAll("li");
      for (var i = 0; i < items.length; i++) {
        items[i].querySelector("input").setAttribute("placeholder", tx("Opção ", "Option ") + (i + 1));
        items[i].querySelector("input").setAttribute("aria-label", tx("Opção ", "Option ") + (i + 1));
        var rm = items[i].querySelector(".or-poll-rm");
        rm.hidden = items.length <= POLL_MIN;
      }
      addBtn.hidden = items.length >= POLL_MAX;
    }
    function addOption(v) {
      if (list.children.length >= POLL_MAX) return;
      var input = el("input", { type: "text", maxlength: String(POLL_LABEL_MAX), class: "or-poll-input", autocomplete: "off" });
      if (v) input.value = v;
      var rm = el("button", { type: "button", class: "or-poll-rm", "aria-label": tx("remover opção", "remove option") }, "×");
      var li = el("li", null, input, rm);
      rm.addEventListener("click", function () { if (list.children.length > POLL_MIN) { list.removeChild(li); renumber(); } });
      list.appendChild(li);
      renumber();
      return input;
    }
    function reset() {
      while (list.firstChild) list.removeChild(list.firstChild);
      addOption(); addOption();
      sel.value = "24h";
      anonBox.checked = false;
      setOpen(false);
    }
    function setOpen(v) {
      open = v;
      box.hidden = !v;
      toggle.setAttribute("aria-expanded", v ? "true" : "false");
      toggle.textContent = v ? "− Remover enquete" : "+ Adicionar enquete";
    }
    toggle.addEventListener("click", function () { setOpen(!open); if (open) { var f = list.querySelector("input"); if (f) f.focus(); } });
    addBtn.addEventListener("click", function () { var i = addOption(); if (i) i.focus(); });
    reset();
    box.addEventListener("input", function () {
      var form = box.closest("form"); var st = form && form.querySelector("[data-post-status]");
      if (st && st.classList.contains("erro")) { st.textContent = ""; st.classList.remove("erro"); }
    });
    return {
      node: el("div", { class: "or-poll-wrap" }, toggle, box),
      reset: reset,
      value: function () {
        if (!open) return null;
        var vals = [], seen = {};
        var inputs = list.querySelectorAll("input");
        for (var i = 0; i < inputs.length; i++) {
          var v = inputs[i].value.replace(/\s+/g, " ").trim();
          if (!v) continue;
          if (seen[v.toLowerCase()]) return { erro: tx("Há opções repetidas na enquete.", "The poll has duplicate options.") };
          seen[v.toLowerCase()] = 1;
          vals.push(v);
        }
        if (vals.length < POLL_MIN) return { erro: tx("A enquete precisa de pelo menos 2 opções preenchidas.", "The poll needs at least 2 filled-in options.") };
        return { opcoes: vals, prazo: sel.value, permite_anon: Boolean(anonBox.checked) };
      },
    };
  }

  function bindForm(form, slug, onCreated) {
    var status = form.querySelector("[data-post-status]");
    var nameField = form.querySelector("[data-name-field]");
    var asUser = form.querySelector("[data-as-user]");
    var nameInput = form.querySelector('input[name="name"]');
    var titleInput = form.querySelector('input[name="title"]');
    var bodyInput = form.querySelector('textarea[name="body"]');
    var linkInput = form.querySelector('input[name="link"]');
    var hp = form.querySelector('input[name="website"]');
    var submit = form.querySelector('button[type="submit"]');
    var linkPreview = null;
    function updateLinkPreview() {
      var IMG = window.BDAccount && window.BDAccount.img;
      if (!linkInput || !IMG) return;
      var src = IMG.url(linkInput.value);
      if (!linkPreview) {
        linkPreview = el("div", { class: "or-link-preview", hidden: "hidden", "aria-live": "polite" });
        var lbl = linkInput.closest("label") || linkInput;
        lbl.parentNode.insertBefore(linkPreview, lbl.nextSibling);
      }
      var cur = linkPreview.getAttribute("data-src") || "";
      if ((src || "") === cur) return;
      while (linkPreview.firstChild) linkPreview.removeChild(linkPreview.firstChild);
      linkPreview.setAttribute("data-src", src || "");
      linkPreview.hidden = !src;
      if (!src) return;
      linkPreview.appendChild(el("p", { class: "or-link-preview-label" }, tx("Prévia da imagem:", "Image preview:")));
      linkPreview.appendChild(IMG.node(src, linkInput.value.trim(), "bd-img-preview"));
    }
    // ---- Enquete (2 a 6 opções, prazo) ----
    var poll = buildPollEditor();
    if (linkInput) {
      var anchor = linkInput.closest("label") || linkInput;
      anchor.parentNode.insertBefore(poll.node, (linkPreview && linkPreview.parentNode === anchor.parentNode ? linkPreview : anchor).nextSibling);
    }
    if (linkInput) {
      linkInput.addEventListener("input", updateLinkPreview);
      linkInput.addEventListener("change", updateLinkPreview);
    }

    var anonBox = null;
    if (asUser && window.BDAccount && window.BDAccount.anonCheckbox) {
      anonBox = window.BDAccount.anonCheckbox("postar");
      anonBox.classList.add("bd-anon-post");
      anonBox.style.display = "none";
      asUser.parentNode.insertBefore(anonBox, asUser.nextSibling);
    }
    // MOR-36: etiquetas (opcional, até 3) logo abaixo de "Postar como" / anônimo.
    var tagPick = null;
    if (window.BDEtiquetas) {
      tagPick = window.BDEtiquetas.picker({ b: slug, tipo: "post" });
      tagPick.node.classList.add("bd-tag-picker-post");
      var after = anonBox || asUser || nameField;
      if (after && after.parentNode) after.parentNode.insertBefore(tagPick.node, after.nextSibling);
      else form.insertBefore(tagPick.node, form.firstChild);
    }
    // MOR-38: arquivo (imagem/vídeo) — só aparece para quem pode enviar nesta b/.
    var midPick = null;
    if (window.BDMidia) {
      midPick = window.BDMidia.picker({ b: slug });
      midPick.node.classList.add("bd-midia-picker-post");
      var anc = bodyInput ? bodyInput.closest("label") || bodyInput : null;
      if (anc && anc.parentNode) anc.parentNode.insertBefore(midPick.node, anc.nextSibling);
      else form.insertBefore(midPick.node, form.firstChild);
    }
    var tsBox = null, ts = null;
    if (submit && window.BDAccount && window.BDAccount.turnstile) {
      tsBox = el("div", { class: "bd-turnstile", hidden: "hidden" });
      var actions = submit.closest(".bd-comments-actions") || submit;
      actions.parentNode.insertBefore(tsBox, actions);
      ts = window.BDAccount.turnstile.mount(tsBox, "postagem");
    }
    var loggedIn = false;
    document.addEventListener("bd-composer-open", function () { if (ts && !loggedIn) ts.rerender(); });
    function applyUser(user) {
      loggedIn = Boolean(user && user.username);
      if (ts) { if (loggedIn) ts.hide(); else ts.show(); }
      if (!nameField || !asUser) return;
      if (user && user.username && window.BDAccount) {
        nameField.style.display = "none";
        asUser.style.display = "";
        while (asUser.firstChild) asUser.removeChild(asUser.firstChild);
        asUser.appendChild(document.createTextNode("Postar como "));
        asUser.appendChild(window.BDAccount.userLink(user));
        if (anonBox) anonBox.style.display = "";
      } else {
        nameField.style.display = "";
        asUser.style.display = "none";
        if (anonBox) { anonBox.style.display = "none"; anonBox._input.checked = false; }
      }
    }

    if (window.BDAccount && window.BDAccount.me) {
      window.BDAccount.me().then(applyUser);
    } else applyUser(null);

    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (status) {
        status.textContent = "";
        status.className = "bd-comments-status";
      }
      var title = titleInput ? titleInput.value.trim() : "";
      var body = bodyInput ? bodyInput.value.trim() : "";
      var link = linkInput ? linkInput.value.trim() : "";
      if (!title) {
        if (status) {
          status.textContent = tx("Informe um título.", "Enter a title.");
          status.classList.add("erro");
        }
        return;
      }
      var enquete = poll.value();
      if (enquete && enquete.erro) {
        if (status) {
          status.textContent = enquete.erro;
          status.classList.add("erro");
        }
        return;
      }
      if (midPick && midPick.busy()) {
        if (status) {
          status.textContent = "Espere o envio do arquivo terminar.";
          status.classList.add("erro");
        }
        return;
      }
      var midia = midPick ? midPick.value() : undefined;
      if (!body && !link && !enquete && !midia) {
        if (status) {
          status.textContent = "Escreva um texto, informe um link, anexe um arquivo ou adicione uma enquete.";
          status.classList.add("erro");
        }
        return;
      }
      if (submit) submit.disabled = true;
      fetch("/api/comunidades/" + encodeURIComponent(slug) + "/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          title: title,
          body: body,
          link: link,
          enquete: enquete || undefined,
          name: nameInput ? nameInput.value : "",
          anonimo: Boolean(anonBox && anonBox.style.display !== "none" && anonBox._input.checked),
          etiquetas: tagPick ? tagPick.value() : undefined,
          midia: midia,
          turnstile: ts && !loggedIn ? ts.token() : undefined,
          website: hp ? hp.value : "",
        }),
      })
        .then(function (res) {
          return res.json().then(function (data) {
            return { res: res, data: data };
          });
        })
        .then(function (out) {
          if (ts) ts.reset();
          if (!out.res.ok || !out.data.postagem) {
            if (status) {
              if (window.BDAccount && window.BDAccount.showError) window.BDAccount.showError(status, out.data, tx("Não foi possível publicar.", "Could not publish."));
              else status.textContent = out.data && out.data.erro ? out.data.erro : tx("Não foi possível publicar.", "Could not publish.");
              status.classList.add("erro");
            }
            return;
          }
          form.reset();
          updateLinkPreview();
          poll.reset();
          if (tagPick) tagPick.reset();
          if (midPick) midPick.reset();
          if (window.BDAccount && window.BDAccount.me) window.BDAccount.me().then(applyUser);
          else applyUser(null);
          if (status) {
            status.textContent = tx("Postagem publicada.", "Post published.");
            status.classList.add("ok");
          }
          if (typeof onCreated === "function") onCreated(out.data.postagem);
        })
        .catch(function () {
          if (ts) ts.reset();
          if (status) {
            status.textContent = "Falha de rede. Tente de novo.";
            status.classList.add("erro");
          }
        })
        .then(function () {
          if (submit) submit.disabled = false;
        });
    });
  }

  function loadPanel(host) {
    fetch("/api/comunidades", { headers: { Accept: "application/json" }, credentials: "same-origin" })
      .then(function (res) {
        return res.json().then(function (data) {
          return { res: res, data: data };
        });
      })
      .then(function (out) {
        var items = (out.data && out.data.comunidades) || [];
        items.forEach(function (c) {
          var row = host.querySelector("[data-slug=\"" + c.slug + "\"]");
          if (!row) return;
          var count = row.querySelector("[data-count]");
          var activity = row.querySelector("[data-activity]");
          if (count) {
            var n = Number(c.post_count || 0);
            count.textContent = n === 1 ? tx("1 postagem", "1 post") : n + tx(" postagens", " posts");
          }
          if (activity) {
            activity.textContent = c.last_activity ? "atividade " + relativeTime(c.last_activity) : "sem atividade recente";
          }
        });
      })
      .catch(function () {});
  }


  var COMPOSER_CLOSED = "[+] postar";
  var COMPOSER_OPEN_LABEL = "[-] fechar";

  function samePath(a, b) {
    function norm(p) {
      p = String(p || "/").replace(/\/+$/, "");
      return p || "/";
    }
    return norm(a) === norm(b);
  }

  function isComposerOpen() {
    var section = document.getElementById("criar");
    return !!(section && !section.hasAttribute("hidden"));
  }

  function setComposerOpen(open, opts) {
    opts = opts || {};
    var section = document.getElementById("criar");
    var btn = document.getElementById("or-postar-btn");
    if (!section || !btn) return;
    if (open) { section.removeAttribute("hidden"); try { document.dispatchEvent(new CustomEvent("bd-composer-open")); } catch (e) {} }
    else section.setAttribute("hidden", "");
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    btn.textContent = open ? COMPOSER_OPEN_LABEL : COMPOSER_CLOSED;
    if (open && opts.focus !== false) {
      var title = section.querySelector('input[name="title"]');
      if (title) {
        try {
          title.focus({ preventScroll: true });
        } catch (e) {
          title.focus();
        }
      }
    }
    if (open && opts.scroll) {
      if (typeof section.scrollIntoView === "function") {
        try {
          section.scrollIntoView({ behavior: "smooth", block: "start" });
        } catch (e) {
          section.scrollIntoView(true);
        }
      }
    }
    if (!open && location.hash === "#criar" && window.history && history.replaceState) {
      history.replaceState(null, "", location.pathname + location.search);
    }
  }

  function isLocalCriarHref(href) {
    if (!href) return false;
    if (href === "#criar") return true;
    try {
      var u = new URL(href, location.href);
      return u.hash === "#criar" && samePath(u.pathname, location.pathname);
    } catch (e) {
      return false;
    }
  }

  function bindComposer() {
    var section = document.getElementById("criar");
    var btn = document.getElementById("or-postar-btn");
    if (!section || !btn) return;

    btn.addEventListener("click", function () {
      var next = !isComposerOpen();
      setComposerOpen(next, { focus: next, scroll: false });
    });

    document.addEventListener("click", function (ev) {
      var a = ev.target && ev.target.closest ? ev.target.closest("a") : null;
      if (!a) return;
      if (ev.defaultPrevented || ev.button) return;
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      if (!isLocalCriarHref(a.getAttribute("href") || a.href)) return;
      ev.preventDefault();
      setComposerOpen(true, { focus: true, scroll: true });
      if (window.history && history.replaceState) {
        history.replaceState(null, "", location.pathname + location.search + "#criar");
      } else {
        location.hash = "criar";
      }
    });

    window.addEventListener("hashchange", function () {
      if (location.hash === "#criar") setComposerOpen(true, { focus: true, scroll: true });
    });

    var cancel = section.querySelector("[data-post-cancel]");
    if (cancel) {
      cancel.addEventListener("click", function () {
        setComposerOpen(false);
      });
    }

    if (location.hash === "#criar") {
      setComposerOpen(true, { focus: true, scroll: true });
    }
  }

  function start() {
    var host = document.getElementById("bd-posts");
    var form = document.getElementById("bd-post-form");
    var slug = (host && host.getAttribute("data-community")) || (form && form.getAttribute("data-community"));
    if (host && host.getAttribute("data-feed") === "todas") {
      // MOR-41: feed geral — sem formulário de postagem (posta-se dentro de uma b/).
      TODAS = { bases: {} };
      SORTS = { alta: 1, novos: 1, melhores: 1 };
      DEFAULT_SORT = "alta";
      slug = "todas";
      form = null;
    }
    if (slug && host) {
      currentSort = sortFromUrl();
      currentPeriodo = periodoFromUrl();
      currentTag = tagFromUrl();
      markSortTab(currentSort);
      bindSortTabs(slug, host);
      loadPosts(slug, host);
    }
    if (slug && form) {
      bindForm(form, slug, function () {
        setComposerOpen(false);
        if (host) loadPosts(slug, host);
      });
    }
    bindComposer();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
