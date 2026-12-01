(function (global) {
  "use strict";

  function el(tag, attrs) {
    var node = document.createElement(tag);
    var key, val, i, child;
    attrs = attrs || {};
    for (key in attrs) {
      if (!Object.prototype.hasOwnProperty.call(attrs, key)) continue;
      val = attrs[key];
      if (val == null) continue;
      if (key === "class") node.className = val;
      else if (key === "dataset") {
        for (var d in val) {
          if (Object.prototype.hasOwnProperty.call(val, d)) node.dataset[d] = val[d];
        }
      } else if (key.slice(0, 2) === "on" && typeof val === "function") {
        node.addEventListener(key.slice(2).toLowerCase(), val);
      } else if (key === "href") node.setAttribute("href", val);
      else if (key === "title") node.setAttribute("title", val);
      else if (key === "disabled") node.disabled = !!val;
      else node.setAttribute(key, val);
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

  function displayName(username) {
    return ">>" + username;
  }

  function profileHref(username) {
    return "/@" + username;
  }

  function badgesFor(user) {
    var nodes = [];
    if (user && user.is_admin) {
      nodes.push(el("span", { class: "user-badge", title: "administrador" }, "[M]"));
    } else if (user && user.b_admin) {
      nodes.push(el("span", { class: "user-badge user-badge-b", title: "ADM de b/" + user.b_admin }, "[b]"));
    }
    if (user && user.is_primordial) {
      var label = user.primordial_n != null ? "primordial #" + user.primordial_n : "primordial";
      nodes.push(el("span", { class: "user-badge primordial", title: tx("usuário primordial", "primordial user") }, label));
    }
    return nodes;
  }

  // Aura ao lado do nome: só o número, e só se arredondada ≠ 0 (sem poluir). No perfil a aura aparece sempre.
  function auraNode(user) {
    if (!user || user.aura == null || user.aura === "") return null;
    var n = Math.round(Number(user.aura));
    if (!n) return null;
    return el("span", { class: "user-aura", title: "aura " + n + " — farmar aura" }, String(n));
  }

  function userLink(username, isAdminOrUser, extraClass) {
    var user = null;
    var name = username;
    if (username && typeof username === "object") {
      user = username;
      name = username.username;
      extraClass = isAdminOrUser;
    } else if (isAdminOrUser && typeof isAdminOrUser === "object") {
      user = isAdminOrUser;
    } else {
      user = { username: name, is_admin: !!isAdminOrUser };
    }
    var a = el(
      "a",
      { class: ("user-mention" + (extraClass ? " " + extraClass : "")), href: profileHref(name) },
      displayName(name)
    );
    var badges = badgesFor(user);
    var aura = auraNode(user);
    if (!badges.length && !aura) return a;
    var wrap = el("span", { class: "user-with-badge" }, a);
    badges.forEach(function (b) { wrap.appendChild(b); });
    if (aura) wrap.appendChild(aura);
    return wrap;
  }

  // >>anônimo: marcas privadas. tx("(você)", "(you)") só chega para o autor real; "por >>Nome" só chega para ADMs.
  function anonExtras(item) {
    var out = [];
    if (!item || !item.anonimo) return out;
    if (item.proprio) out.push(el("span", { class: "bd-anon-voce", title: tx("só você vê esta marca", "only you see this mark") }, tx("(você)", "(you)")));
    if (item.autor_real) {
      var r = item.autor_real;
      out.push(el("span", { class: "bd-autor-real", title: tx("autor real — visível só para ADMs", "real author — visible only to ADMs") },
        "por ", r.username ? userLink(r) : tx("[conta removida]", "[account removed]")));
    }
    return out;
  }
  function appendAnonExtras(node, item) {
    anonExtras(item).forEach(function (n) { node.appendChild(document.createTextNode(" ")); node.appendChild(n); });
    return node;
  }

  // Caixinha "como >>anônimo" abaixo da linha "Postar/Comentar como >>Nome".
  function anonCheckbox(verbo) {
    var input = el("input", { type: "checkbox", name: "anonimo", value: "1", "data-anonimo": "1" });
    var label = el("label", { class: "bd-anon-toggle" }, input, " " + tx(verbo || "publicar", (verbo === "comentar" ? "comment" : "publish")) + tx(" como ", " as "), el("span", { class: "user-mention" }, ">>" + anonName()));
    label.title = tx("Aparece como >>anônimo para todos. Os ADMs continuam vendo quem publicou.", "Shows as >>anonymous to everyone. ADMs can still see who posted.");
    label._input = input;
    return label;
  }

  // ---- Banir conexão (itens sem conta; só ADMs recebem item.conexao do servidor) ----
  function banDur() { return [["24h", tx("24 horas", "24 hours")], ["7d", tx("7 dias", "7 days")], ["30d", tx("30 dias", "30 days")], ["perm", tx("permanente", "permanent")]]; }
  function isEn() { return window.BDI18n && BDI18n.lang && BDI18n.lang() === "en"; }
  function tx(pt, en) { return isEn() ? en : pt; }
  function anonName() { return (window.BDI18n && BDI18n.anonName) ? BDI18n.anonName() : (isEn() ? "anonymous" : "anônimo"); }
  function shownName(name, isAnon) { return (window.BDI18n && BDI18n.shownName) ? BDI18n.shownName(name, isAnon) : (isAnon || !name ? anonName() : name); }
  function loc() { return (window.BDI18n && BDI18n.locale && BDI18n.locale()) || "pt-BR"; }
  function fmtAte(iso) {
    if (!iso) return isEn() ? "permanent" : "permanente";
    try { return (isEn() ? "until " : "até ") + new Date(iso).toLocaleString(loc()); } catch (e) { return (isEn() ? "until " : "até ") + iso; }
  }
  function banButton(tipo, id, cx) {
    var b = el("button", { type: "button", class: "bd-ban-btn", "data-banir-conexao": id, "data-tipo": tipo, "data-rotulo": cx.rotulo,
      "data-pode-site": cx.pode_site ? "1" : "0", "data-b": cx.b || "", "data-banida": JSON.stringify(cx.banida || []) },
      tx("banir conexão", "ban connection") + (cx.banida && cx.banida.length ? tx(" (banida)", " (banned)") : ""));
    return b;
  }
  function openBanDialog(btn) {
    var opts = { id: btn.getAttribute("data-banir-conexao"), tipo: btn.getAttribute("data-tipo"), rotulo: btn.getAttribute("data-rotulo") || tx("conexão", "connection"),
      podeSite: btn.getAttribute("data-pode-site") === "1", b: btn.getAttribute("data-b") || "" };
    var banida = [];
    try { banida = JSON.parse(btn.getAttribute("data-banida") || "[]") || []; } catch (e) { banida = []; }
    var old = document.getElementById("bd-ban-dialog");
    if (old) old.parentNode.removeChild(old);
    var status = el("p", { class: "bd-ban-status", role: "status" });
    var scopes = el("fieldset", { class: "bd-ban-scopes" }, el("legend", null, tx("Onde", "Where")));
    var first = true;
    function radio(val, label) {
      var r = el("input", { type: "radio", name: "bd-ban-escopo", value: val });
      if (first) { r.checked = true; first = false; }
      scopes.appendChild(el("label", { class: "bd-ban-opt" }, r, " " + label));
    }
    if (opts.b) radio("b", tx("só em b/", "only in b/") + opts.b);
    if (opts.podeSite) radio("site", tx("no site todo", "on the whole site"));
    var dur = el("select", { name: "duracao", class: "bd-ban-select", id: "bd-ban-duracao" });
    banDur().forEach(function (d) { dur.appendChild(el("option", { value: d[0] }, d[1])); });
    var motivo = el("input", { type: "text", name: "motivo", maxlength: "200", placeholder: tx("opcional", "optional"), class: "bd-ban-motivo", id: "bd-ban-motivo" });
    var ocultar = el("input", { type: "checkbox", name: "ocultar", id: "bd-ban-ocultar" });
    var go = el("button", { type: "button", class: "bd-ban-go", id: "bd-ban-go" }, tx("Banir conexão", "Ban connection"));
    var cancel = el("button", { type: "button", class: "bd-ban-cancel" }, tx("Cancelar", "Cancel"));
    var box = el("div", { class: "bd-ban-box", role: "dialog", "aria-modal": "true", "aria-labelledby": "bd-ban-title" },
      el("h2", { id: "bd-ban-title" }, tx("Banir conexão", "Ban connection")),
      el("p", { class: "bd-ban-label" }, el("strong", null, opts.rotulo), tx(" — impede esta conexão de postar e comentar ", " — stops this connection from posting and commenting "), el("em", null, tx("sem conta", "without an account")), tx(". Contas nunca são afetadas: quem entrar na conta continua participando.", ". Accounts are never affected: anyone who signs in can still take part.")),
      banida.length ? el("p", { class: "bd-ban-ja" }, tx("Já banida: ", "Already banned: ") + banida.map(function (x) { return (x.escopo === "site" ? tx("site todo", "whole site") : "b/" + x.escopo) + " (" + fmtAte(x.ate) + ")"; }).join("; ") + tx(". Banir de novo substitui o prazo.", ". Banning again replaces the term.")) : null,
      scopes,
      el("label", { class: "bd-ban-field" }, tx("Duração", "Duration"), dur),
      el("label", { class: "bd-ban-field" }, tx("Motivo", "Reason"), motivo),
      el("label", { class: "bd-ban-check" }, ocultar, tx(" ocultar também os itens sem conta dessa conexão (no escopo escolhido; dá para reexibir na moderação)", " also hide items without an account from this connection (in the chosen scope; they can be shown again in moderation)")),
      el("div", { class: "bd-ban-actions" }, go, cancel),
      status);
    var overlay = el("div", { class: "bd-ban-overlay", id: "bd-ban-dialog" }, box);
    function close() { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); document.removeEventListener("keydown", onKey); }
    function onKey(ev) { if (ev.key === "Escape") close(); }
    overlay.addEventListener("click", function (ev) { if (ev.target === overlay) close(); });
    document.addEventListener("keydown", onKey);
    cancel.addEventListener("click", close);
    go.addEventListener("click", function () {
      var esc = scopes.querySelector("input:checked");
      go.disabled = true; status.textContent = tx("Banindo…", "Banning…"); status.className = "bd-ban-status";
      fetch("/api/moderation/conexoes", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ tipo: opts.tipo, id: opts.id, escopo: esc ? esc.value : "b", duracao: dur.value, motivo: motivo.value, ocultar: ocultar.checked }) })
        .then(function (res) { return res.json().catch(function () { return {}; }).then(function (d) { return { res: res, d: d }; }); })
        .then(function (o) {
          if (!o.res.ok) { go.disabled = false; status.textContent = (o.d && o.d.erro) || tx("Não foi possível banir.", "Could not ban."); status.className = "bd-ban-status erro"; return; }
          var oc = o.d.ocultados || {};
          status.textContent = o.d.rotulo + tx(" banida ", " banned ") + (o.d.escopo === "site" ? tx("no site todo", "on the whole site") : tx("em b/", "in b/") + o.d.escopo) + " (" + fmtAte(o.d.expira_em) + ")." +
            (ocultar.checked ? tx(" Ocultados: ", " Hidden: ") + (oc.postagens || 0) + tx(" postagem(ns), ", " post(s), ") + (oc.comentarios || 0) + tx(" comentário(s).", " comment(s).") : "");
          status.className = "bd-ban-status ok";
          go.style.display = "none"; cancel.textContent = tx("Fechar", "Close");
          btn.textContent = tx("banir conexão (banida)", "ban connection (banned)");
          try { document.dispatchEvent(new CustomEvent("bd-conexao-banida", { detail: { ocultou: ocultar.checked } })); } catch (e) {}
          if (ocultar.checked) cancel.addEventListener("click", function () { location.reload(); });
        })
        .catch(function () { go.disabled = false; status.textContent = tx("Falha de rede.", "Network error."); status.className = "bd-ban-status erro"; });
    });
    document.body.appendChild(overlay);
    (scopes.querySelector("input:checked") || dur).focus();
  }
  document.addEventListener("click", function (ev) {
    var btn = ev.target && ev.target.closest ? ev.target.closest("[data-banir-conexao]") : null;
    if (!btn) return;
    ev.preventDefault();
    openBanDialog(btn);
  });

  // ---- Denunciar (MOR-50): botão discreto + diálogo; só a administração vê a denúncia ----
  function denMotivos() {
    return isEn() ? [
      ["ilegal_menores", "Illegal content / child abuse", "Children or adolescents in a sexual context, grooming, or another crime."],
      ["ameaca_assedio", "Threats or harassment", "Threats, stalking, intimidation."],
      ["discriminacao", "Discrimination / hate", "Racism, anti-LGBT hostility, xenophobia, religious intolerance and the like."],
      ["dados_pessoais", "Personal data (doxxing)", "Address, documents, phone number, intimate photos, private conversations."],
      ["nudez", "Nudity / pornography", "Explicit sexual content or nudity."],
      ["spam_golpe", "Spam / scam", "Ads, phishing, malware, fraud."],
      ["direitos_autorais", "Copyright", "A work copied without permission."],
      ["identidade", "Identity fraud", "Someone posing as another person or as an ADM."],
      ["outro", "Other", "Explain in the details."]
    ] : [
      ["ilegal_menores", "Conteúdo ilegal / abuso de menores", "Crianças ou adolescentes em contexto sexual, aliciamento, outro crime."],
      ["ameaca_assedio", "Ameaça ou assédio", "Ameaças, perseguição, intimidação."],
      ["discriminacao", "Discriminação / ódio", "Racismo, LGBTfobia, xenofobia, intolerância religiosa e afins."],
      ["dados_pessoais", "Dados pessoais (doxxing)", "Endereço, documentos, telefone, fotos íntimas, conversas privadas."],
      ["nudez", "Nudez / pornografia", "Conteúdo sexual explícito ou nudez."],
      ["spam_golpe", "Spam / golpe", "Propaganda, phishing, malware, fraude."],
      ["direitos_autorais", "Direitos autorais", "Obra copiada sem autorização."],
      ["identidade", "Falsidade de identidade", "Alguém se passando por outra pessoa ou por um ADM."],
      ["outro", "Outro", "Explique nos detalhes."]
    ];
  }
  function denTipos() {
    return isEn()
      ? { post: "post", comment: "comment", profile_post: "profile post", profile: "profile", profile_arte: "profile ASCII art", profile_avatar: "profile ASCII avatar", wiki: "wiki page" }
      : { post: "postagem", comment: "comentário", profile_post: "postagem de perfil", profile: "perfil", profile_arte: "arte ASCII do perfil", profile_avatar: "avatar ASCII do perfil", wiki: "página da wiki" };
  }
  function denunciarButton(tipo, id, label, extraClass) {
    return el("button", { type: "button", class: "bd-denunciar-btn" + (extraClass ? " " + extraClass : ""), "data-denunciar": tipo, "data-id": id,
      title: tx("Denunciar à administração (a denúncia é anônima para quem postou)", "Report to the administration (the report is anonymous to the person who posted)") }, label || tx("denunciar", "report"));
  }
  function openDenunciaDialog(btn) {
    var tipo = btn.getAttribute("data-denunciar");
    var id = btn.getAttribute("data-id");
    if (!denTipos()[tipo] || !id) return;
    var old = document.getElementById("bd-rep-dialog");
    if (old) old.parentNode.removeChild(old);
    var status = el("p", { class: "bd-rep-status", role: "status" });
    var motivos = el("fieldset", { class: "bd-rep-motivos" }, el("legend", null, tx("Motivo", "Reason")));
    denMotivos().forEach(function (m) {
      var r = el("input", { type: "radio", name: "bd-rep-motivo", value: m[0] });
      motivos.appendChild(el("label", { class: "bd-rep-opt" }, r, el("span", null, el("strong", null, m[1]), el("small", null, m[2]))));
    });
    var texto = el("textarea", { name: "texto", maxlength: "1000", rows: "4", class: "bd-rep-texto", id: "bd-rep-texto",
      placeholder: tx("Conte o que há de errado, se quiser (até 1000 caracteres).", "Say what is wrong, if you want (up to 1000 characters).") });
    var contador = el("span", { class: "bd-rep-contador" }, "0/1000");
    var hp = el("input", { type: "text", name: "website", class: "bd-hp", tabindex: "-1", autocomplete: "off", "aria-hidden": "true" });
    var aviso = el("p", { class: "bd-rep-prio", hidden: "hidden" }, tx("A administração trata este tipo de denúncia com prioridade. Se houver risco imediato para alguém, procure também as autoridades (Disque 100).", "The administration treats this kind of report as a priority. If someone is in immediate danger, also contact the authorities (in Brazil, Disque 100)."));
    var go = el("button", { type: "button", class: "bd-rep-go" }, tx("Enviar denúncia", "Submit report"));
    var cancel = el("button", { type: "button", class: "bd-rep-cancel" }, tx("Cancelar", "Cancel"));
    var form = el("div", { class: "bd-rep-form" }, motivos, aviso,
      el("label", { class: "bd-rep-field", for: "bd-rep-texto" }, tx("Detalhes (opcional)", "Details (optional)"), contador), texto, hp);
    var box = el("div", { class: "bd-ban-box bd-rep-box", role: "dialog", "aria-modal": "true", "aria-labelledby": "bd-rep-title" },
      el("h2", { id: "bd-rep-title" }, tx("Denunciar ", "Report ") + denTipos()[tipo]),
      el("p", { class: "bd-rep-lead" }, tx("Só a administração vê a denúncia. Quem postou não fica sabendo quem denunciou. Denúncias falsas ou repetidas podem ser ignoradas.", "Only the administration sees the report. The person who posted is not told who reported it. False or repeated reports may be ignored.")),
      form, el("div", { class: "bd-rep-actions" }, go, cancel), status);
    var overlay = el("div", { class: "bd-ban-overlay bd-rep-overlay", id: "bd-rep-dialog" }, box);
    function close() { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); document.removeEventListener("keydown", onKey); try { btn.focus(); } catch (e) {} }
    function onKey(ev) { if (ev.key === "Escape") close(); }
    function marcar() { btn.textContent = tx("denunciado", "reported"); btn.disabled = true; btn.classList.add("is-done"); }
    overlay.addEventListener("click", function (ev) { if (ev.target === overlay) close(); });
    document.addEventListener("keydown", onKey);
    cancel.addEventListener("click", close);
    texto.addEventListener("input", function () { contador.textContent = texto.value.length + "/1000"; });
    motivos.addEventListener("change", function () {
      var sel = motivos.querySelector("input:checked");
      aviso.hidden = !(sel && sel.value === "ilegal_menores");
      if (status.className.indexOf("erro") >= 0) { status.textContent = ""; status.className = "bd-rep-status"; }
    });
    go.addEventListener("click", function () {
      var sel = motivos.querySelector("input:checked");
      if (!sel) { status.textContent = tx("Escolha um motivo.", "Choose a reason."); status.className = "bd-rep-status erro"; return; }
      if (sel.value === "outro" && texto.value.trim().length < 5) { status.textContent = tx("Para \"Outro\", explique em poucas palavras o que há de errado.", "For \"Other\", briefly explain what is wrong."); status.className = "bd-rep-status erro"; texto.focus(); return; }
      go.disabled = true; status.textContent = tx("Enviando…", "Sending…"); status.className = "bd-rep-status";
      fetch("/api/denuncias", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ tipo: tipo, id: id, motivo: sel.value, texto: texto.value, website: hp.value }) })
        .then(function (res) { return res.json().catch(function () { return {}; }).then(function (d) { return { res: res, d: d }; }); })
        .then(function (o) {
          if (o.res.status === 201 || (o.res.status === 409 && o.d && o.d.ja_denunciado)) {
            status.textContent = o.res.status === 201 ? tx("Denúncia enviada. Obrigado: a administração vai analisar.", "Report sent. Thank you: the administration will review it.") : o.d.erro;
            status.className = "bd-rep-status ok";
            form.hidden = true; go.hidden = true; cancel.textContent = tx("Fechar", "Close");
            marcar();
            return;
          }
          go.disabled = false; status.textContent = (o.d && o.d.erro) || tx("Não foi possível enviar a denúncia.", "Could not send the report."); status.className = "bd-rep-status erro";
        })
        .catch(function () { go.disabled = false; status.textContent = tx("Falha de rede. Tente de novo.", "Network error. Try again."); status.className = "bd-rep-status erro"; });
    });
    document.body.appendChild(overlay);
    var first = motivos.querySelector("input");
    if (first) first.focus();
  }
  document.addEventListener("click", function (ev) {
    var btn = ev.target && ev.target.closest ? ev.target.closest("[data-denunciar]") : null;
    if (!btn || btn.disabled) return;
    ev.preventDefault();
    openDenunciaDialog(btn);
  });

  // Contador de denúncias abertas para ADMs (menu lateral, botão do menu no celular e aba da moderação).
  function denunciasBadge(user) {
    var adm = Boolean(user && (user.is_site_admin || (user.admin_communities && user.admin_communities.length)));
    if (!adm && !document.querySelector("[data-denuncias-count]")) return;
    fetch("/api/moderation/denuncias/resumo", { credentials: "same-origin", headers: { Accept: "application/json" } })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (d) {
        if (!d) return;
        var n = Number(d.abertas || 0);
        var nodes = document.querySelectorAll("[data-denuncias-count]");
        for (var i = 0; i < nodes.length; i++) {
          nodes[i].textContent = n > 0 ? String(n) : "";
          nodes[i].hidden = n <= 0;
          nodes[i].classList.toggle("is-prio", Number(d.prioridade || 0) > 0);
          nodes[i].setAttribute("title", n + (n === 1 ? " denúncia aberta" : " denúncias abertas") + (d.prioridade ? " (" + d.prioridade + " com prioridade)" : ""));
        }
        var tg = document.getElementById("sidebar-toggle");
        if (tg && adm) {
          tg.classList.toggle("has-den", n > 0);
          tg.classList.toggle("has-den-prio", Number(d.prioridade || 0) > 0);
          if (n > 0) tg.setAttribute("aria-label", "Menu (" + n + (n === 1 ? " denúncia aberta)" : " denúncias abertas)"));
        }
      })
      .catch(function () {});
  }

  // ---- Turnstile: só nos formulários de quem está sem conta ----
  var TURNSTILE_SITEKEY = "0x4AAAAAAGUg7y8y8hPDor4e";
  var tsLoading = null;
  function loadTurnstile() {
    if (global.turnstile) return Promise.resolve(global.turnstile);
    if (tsLoading) return tsLoading;
    tsLoading = new Promise(function (resolve, reject) {
      global.__bdTurnstileReady = function () { resolve(global.turnstile); };
      var sc = document.createElement("script");
      sc.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=__bdTurnstileReady";
      sc.async = true; sc.defer = true;
      sc.onerror = function () { tsLoading = null; reject(new Error("turnstile")); };
      document.head.appendChild(sc);
    });
    return tsLoading;
  }
  function tsTheme() {
    return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  }
  var tsWidgets = [];
  function turnstileMount(container, action) {
    var w = { id: null, container: container, action: action, active: false };
    function render() {
      loadTurnstile().then(function (ts) {
        if (!w.active) return;
        if (w.id != null) { try { ts.remove(w.id); } catch (e) {} w.id = null; }
        w.id = ts.render(container, { sitekey: TURNSTILE_SITEKEY, action: action, theme: tsTheme(), size: "flexible", language: "pt-br", "refresh-expired": "auto" });
      }).catch(function () {
        container.textContent = "Não foi possível carregar a verificação anti-robô. Recarregue a página ou entre na sua conta.";
      });
    }
    w.show = function () { if (w.active) return; w.active = true; container.hidden = false; render(); };
    w.hide = function () { w.active = false; container.hidden = true; if (w.id != null && global.turnstile) { try { global.turnstile.remove(w.id); } catch (e) {} } w.id = null; };
    w.token = function () { return w.id != null && global.turnstile ? (global.turnstile.getResponse(w.id) || "") : ""; };
    w.reset = function () { if (w.id != null && global.turnstile) { try { global.turnstile.reset(w.id); } catch (e) {} } };
    w.rerender = function () { if (w.active) render(); };
    tsWidgets.push(w);
    return w;
  }
  try {
    new MutationObserver(function () { tsWidgets.forEach(function (w) { w.rerender(); }); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  } catch (e) {}

  // Cores das artes ASCII: máscara com o mesmo formato da arte ('.' = padrão, '1'..'8' = paleta).
  // Junta sequências da mesma cor num só <span class="ac-N"> (texto via textNode, nunca HTML).
  var ASCII_CORES = [
    { c: "1", nome: "vermelho" }, { c: "2", nome: "laranja" }, { c: "3", nome: "amarelo" }, { c: "4", nome: "verde" },
    { c: "5", nome: "ciano" }, { c: "6", nome: "azul" }, { c: "7", nome: "roxo" }, { c: "8", nome: "cinza" },
  ];
  function colorize(node, art, mask) {
    art = String(art || "");
    if (!mask || typeof mask !== "string") { node.appendChild(document.createTextNode(art)); return node; }
    var lines = art.split("\n"), ml = mask.split("\n");
    lines.forEach(function (line, i) {
      if (i) node.appendChild(document.createTextNode("\n"));
      var chars = Array.from(line), m = ml[i] || "", run = "", cur = ".";
      function flush() {
        if (!run) return;
        if (cur === ".") node.appendChild(document.createTextNode(run));
        else { var sp = document.createElement("span"); sp.className = "ac-" + cur; sp.textContent = run; node.appendChild(sp); }
        run = "";
      }
      for (var j = 0; j < chars.length; j++) {
        var c = m.charAt(j);
        if (!/^[1-8]$/.test(c) || /\s/.test(chars[j])) c = ".";
        if (c !== cur) { flush(); cur = c; }
        run += chars[j];
      }
      flush();
    });
    return node;
  }

  // Avatar ASCII (até 8×16) num espaço fixo, como foto de perfil. Só textContent.
  // size: "sm" (comentários/postagens), "xs" (lista de postagens), "lg" (perfil).
  function avatarNode(user, size) {
    var art = user && typeof user.avatar === "string" ? user.avatar : "";
    if (!art) return null;
    // <span> (não <pre>): pode ficar dentro de <p> sem o HTML fechar o parágrafo.
    var pre = document.createElement("span");
    pre.className = "av-pre";
    colorize(pre, art, user.avatar_cores || null);
    var a = el("a", {
      class: "ascii-avatar ascii-avatar-" + (size || "sm"),
      href: profileHref(user.username),
      "aria-hidden": "true",
      tabindex: "-1",
    });
    a.appendChild(pre);
    return a;
  }

  function tokenizeMentions(text) {
    var s = String(text || "");
    var parts = [];
    var re = /(?:^|[^A-Za-z0-9_])>>([A-Za-z0-9_]{3,20})(?![A-Za-z0-9_])|(?:^|[^A-Za-z0-9._])@([A-Za-z0-9_]{3,20})(?![A-Za-z0-9_])/g;
    var last = 0;
    var m;
    while ((m = re.exec(s))) {
      var name = m[1] || m[2];
      var token = m[1] ? ">>" + m[1] : "@" + m[2];
      var start = m.index;
      if (!(m[0].charAt(0) === ">" || m[0].charAt(0) === "@")) {
        start = m.index + 1;
      }
      if (last < start) parts.push({ type: "text", value: s.slice(last, start) });
      parts.push({ type: "mention", name: name, raw: token });
      last = start + token.length;
    }
    if (last < s.length) parts.push({ type: "text", value: s.slice(last) });
    if (!parts.length) parts.push({ type: "text", value: s });
    return parts;
  }

  // MOR-40: greentext (estilo chan). Uma linha que começa com ">" (espaços/tab antes também contam) fica verde,
  // menos ">>Nome" / ">>123" (menções e citações: ">>" seguido de letra, número ou _). Feito na hora de mostrar:
  // o texto guardado não muda, e tudo continua sendo nó de texto (sem HTML).
  var GREEN_RE = /^[ \t]*>(?!>[A-Za-z0-9_])/;
  function isGreenLine(line) { return GREEN_RE.test(String(line || "")); }
  function appendGreen(node, text, each) {
    String(text == null ? "" : text).split(/\r?\n/).forEach(function (line, i) {
      if (i) node.appendChild(document.createTextNode("\n"));
      if (!line) return;
      var target = node;
      if (isGreenLine(line)) { target = document.createElement("span"); target.className = "bd-green"; node.appendChild(target); }
      if (each) each(target, line); else target.appendChild(document.createTextNode(line));
    });
    return node;
  }

  function appendBodyWithMentions(node, text, mencoes) {
    return appendGreen(node, text, function (target, line) { appendMentionsOnly(target, line, mencoes); });
  }

  function appendMentionsOnly(node, text, mencoes) {
    var map = mencoes || {};
    tokenizeMentions(text).forEach(function (part) {
      if (part.type !== "mention") {
        node.appendChild(document.createTextNode(part.value));
        return;
      }
      var info = map[part.name.toLowerCase()];
      if (!info) {
        node.appendChild(document.createTextNode(part.raw));
        return;
      }
      node.appendChild(userLink(info));
    });
    return node;
  }

  function me() {
    return fetch("/api/auth/me", { credentials: "same-origin", headers: { Accept: "application/json" } })
      .then(function (res) { return res.json(); })
      .then(function (data) { return data && data.usuario ? data.usuario : null; })
      .catch(function () { return null; });
  }

  function logout() {
    fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" }).finally(function () {
      window.location.reload();
    });
  }

  function fillNav(user) {
    var nodes = document.querySelectorAll("[data-nav-account]");
    for (var i = 0; i < nodes.length; i++) {
      var box = nodes[i];
      while (box.firstChild) box.removeChild(box.firstChild);
      if (user) {
        box.appendChild(userLink(user, "nav-account-link"));
        box.appendChild(el("button", { type: "button", class: "btn-account-sair", onClick: logout }, "Sair"));
      } else {
        box.appendChild(el("a", { href: "/entrar" }, "Entrar"));
        box.appendChild(el("a", { href: "/cadastro", class: "nav-account-cadastro" }, "Cadastrar"));
      }
    }
  }

  function fillSidebarAccount(user) {
    var nodes = document.querySelectorAll("[data-sidebar-account]");
    for (var i = 0; i < nodes.length; i++) {
      var box = nodes[i];
      while (box.firstChild) box.removeChild(box.firstChild);
      if (user) {
        var row = el("div", { class: "sidebar-account-user" },
          userLink(user, "nav-account-link"),
          el("button", { type: "button", class: "btn-account-sair", onClick: logout }, "Sair")
        );
        box.appendChild(row);
        var links = el("div", { class: "sidebar-account-links" },
          el("a", { href: "/convites/", class: "sidebar-link-sutil" }, "Códigos de convite"),
          el("a", { href: "/f/arte.html", class: "sidebar-link-sutil sidebar-link-arte" }, "Arte ASCII")
        );
        if (user.is_site_admin) {
          links.appendChild(el("a", { href: "/b/adm/moderar/", class: "sidebar-link-sutil" }, "Moderação"));
        }
        if (user.is_site_admin || (user.admin_communities && user.admin_communities.length)) {
          links.appendChild(el("a", { href: "/b/adm/denuncias/", class: "sidebar-link-sutil sidebar-link-denuncias" }, "Denúncias ",
            el("span", { class: "bd-den-badge", "data-denuncias-count": "", hidden: "hidden" })));
        }
        box.appendChild(links);
      } else {
        box.appendChild(el("p", { class: "sidebar-acesso-label" }, "Acesso sem conta"));
        var actions = el("div", { class: "sidebar-account-actions" },
          el("a", { href: "/entrar", class: "sidebar-btn-entrar" }, "Entrar"),
          el("a", { href: "/cadastro", class: "sidebar-btn-cadastro" }, "Cadastrar")
        );
        box.appendChild(actions);
        box.appendChild(el("div", { class: "sidebar-account-links" },
          el("a", { href: "/f/arte.html", class: "sidebar-link-sutil sidebar-link-arte" }, "Arte ASCII")));
      }
    }
  }

  function fillAccountUI(user) {
    fillNav(user);
    fillSidebarAccount(user);
  }

  function initNav() {
    me().then(function (user) {
      fillAccountUI(user);
      denunciasBadge(user);
    });
  }


  // ---- Imagens por link (espelhado em functions/_lib/imagens.js) ----
  var IMG_MAX = 4;
  var IMG_EXT_RE = /\.(jpe?g|png|gif|webp|avif)$/i;
  var IMG_HOSTS = { "i.imgur.com": 1, "i.redd.it": 1, "pbs.twimg.com": 1 };
  var IMGUR_PAGE_RE = /^\/([A-Za-z0-9]{5,10})(?:\.[a-z0-9]{3,4})?\/?$/;
  var IMG_PREF = "bd_imagens";

  function imageUrl(raw) {
    var s = String(raw == null ? "" : raw).trim();
    if (!s || s.length > 500 || !/^https?:\/\//i.test(s)) return null;
    var u;
    try { u = new URL(s); } catch (e) { return null; }
    if ((u.protocol !== "http:" && u.protocol !== "https:") || u.username || u.password) return null;
    var host = u.hostname.toLowerCase();
    if (host === "imgur.com" || host === "www.imgur.com" || host === "m.imgur.com") {
      var m = u.pathname.match(IMGUR_PAGE_RE);
      return m ? "https://i.imgur.com/" + m[1] + ".jpg" : null;
    }
    if (IMG_HOSTS[host] || IMG_EXT_RE.test(u.pathname)) return u.href;
    return null;
  }

  function imagesInText(text, max) {
    var out = [], seen = {};
    var toks = String(text || "").split(/\s+/);
    for (var i = 0; i < toks.length && out.length < (max || IMG_MAX); i++) {
      var src = imageUrl(toks[i]);
      if (src && !seen[src]) { seen[src] = 1; out.push({ src: src, href: toks[i] }); }
    }
    return out;
  }

  function imagesEnabled() {
    try { return localStorage.getItem(IMG_PREF) !== "off"; } catch (e) { return true; }
  }
  function applyImagePref() {
    document.documentElement.classList.toggle("bd-noimg", !imagesEnabled());
    var btns = document.querySelectorAll("[data-img-toggle]");
    for (var i = 0; i < btns.length; i++) btns[i].textContent = imagesEnabled() ? "ocultar imagens" : "mostrar imagens";
  }
  function setImagesEnabled(on) {
    try { if (on) localStorage.removeItem(IMG_PREF); else localStorage.setItem(IMG_PREF, "off"); } catch (e) {}
    applyImagePref();
  }
  function imageToggle() {
    var b = el("button", { type: "button", class: "bd-img-toggle", "data-img-toggle": "1" }, imagesEnabled() ? "ocultar imagens" : "mostrar imagens");
    return b;
  }

  document.addEventListener("click", function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest("[data-img-toggle]") : null;
    if (b) setImagesEnabled(!imagesEnabled());
  });

  // Imagem quebrada: some (o link no texto continua).
  function imgFailed(img) {
    var wrap = img.closest ? img.closest(".bd-img-link, .or-thumb-img") : null;
    if (wrap && wrap.classList.contains("or-thumb-img")) {
      wrap.classList.remove("or-thumb-img");
      img.parentNode.removeChild(img);
      // Miniatura quebrada: tira também o botão de expandir da mesma postagem.
      var thing = wrap.closest(".or-thing");
      var eb = thing && thing.querySelector(".or-expando-btn");
      var ex = thing && thing.querySelector(".or-expando");
      if (eb) eb.parentNode.removeChild(eb);
      if (ex) ex.parentNode.removeChild(ex);
      return;
    }
    if (wrap) { wrap.hidden = true; wrap.classList.add("bd-img-falhou"); }
    else img.hidden = true;
  }
  document.addEventListener("error", function (ev) {
    var t = ev.target;
    if (t && t.tagName === "IMG" && t.classList && t.classList.contains("bd-img")) imgFailed(t);
  }, true);
  function scanBroken() {
    var imgs = document.querySelectorAll("img.bd-img");
    for (var i = 0; i < imgs.length; i++) if (imgs[i].complete && imgs[i].naturalWidth === 0 && imgs[i].getAttribute("src")) imgFailed(imgs[i]);
  }

  function imageNode(src, href, cls) {
    var img = document.createElement("img");
    img.className = "bd-img";
    img.alt = "imagem (abre o original)";
    img.loading = "lazy";
    img.decoding = "async";
    img.referrerPolicy = "no-referrer";
    img.setAttribute("referrerpolicy", "no-referrer");
    img.src = src;
    var a = el("a", { class: "bd-img-link " + (cls || "bd-img-inline"), href: href || src, target: "_blank", rel: "noopener noreferrer nofollow" });
    a.appendChild(img);
    return a;
  }

  // Acrescenta abaixo do texto as imagens soltas (até 4). Devolve quantas.
  function appendImages(node, text, max) {
    var list = imagesInText(text, max);
    if (!list.length) return 0;
    var box = el("div", { class: "bd-img-list" });
    list.forEach(function (x) { box.appendChild(imageNode(x.src, imageUrl(x.href) ? x.href : x.src)); });
    node.appendChild(box);
    return list.length;
  }

  function initImages() { applyImagePref(); scanBroken(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initImages);
  else initImages();

  // <time datetime data-hora-local> no fuso do dispositivo (mesmo formato do /hora-local.js);
  // o texto inicial é UTC, rotulado, caso a formatação falhe.
  function utcText(d) {
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return p(d.getUTCDate()) + "/" + p(d.getUTCMonth() + 1) + "/" + d.getUTCFullYear() + ", " + p(d.getUTCHours()) + ":" + p(d.getUTCMinutes()) + ":" + p(d.getUTCSeconds()) + " UTC";
  }
  function localTimeNode(iso) {
    var d = new Date(iso);
    if (!iso || isNaN(d.getTime())) return document.createTextNode(String(iso || ""));
    var t = el("time", { datetime: d.toISOString(), "data-hora-local": "", title: utcText(d) }, utcText(d));
    try {
      t.textContent = d.toLocaleString(loc());
      t.setAttribute("title", d.toLocaleString(loc(), { dateStyle: "full", timeStyle: "long" }));
      t.setAttribute("data-hora-ok", "1");
    } catch (e) { /* fica em UTC */ }
    return t;
  }
  // Mensagem de conexão banida (resposta 403 com banida/escopo/ate) com a hora local.
  function banMessageNode(d) {
    var frag = document.createDocumentFragment();
    if (!d || !d.banida || !d.escopo) { frag.appendChild(document.createTextNode((d && d.erro) || "")); return frag; }
    frag.appendChild(document.createTextNode("Esta conexão está impedida de interagir sem conta " + (d.escopo === "site" ? "no basedisso" : "em b/" + d.escopo)));
    if (d.ate) { frag.appendChild(document.createTextNode(" até ")); frag.appendChild(localTimeNode(d.ate)); }
    else frag.appendChild(document.createTextNode(" permanentemente"));
    frag.appendChild(document.createTextNode(". Entre na sua conta para participar."));
    return frag;
  }
  function showError(node, d, fallback) {
    while (node.firstChild) node.removeChild(node.firstChild);
    if (d && d.banida) node.appendChild(banMessageNode(d));
    else node.textContent = (d && d.erro) || fallback;
  }

  global.BDAccount = {
    localTimeNode: localTimeNode,
    banMessageNode: banMessageNode,
    showError: showError,
    img: {
      MAX: IMG_MAX,
      url: imageUrl,
      inText: imagesInText,
      node: imageNode,
      append: appendImages,
      toggle: imageToggle,
      enabled: imagesEnabled,
      setEnabled: setImagesEnabled,
      scanBroken: scanBroken,
    },
    el: el,
    me: me,
    userLink: userLink,
    anonExtras: anonExtras,
    appendAnonExtras: appendAnonExtras,
    anonCheckbox: anonCheckbox,
    banButton: banButton,
    denunciarButton: denunciarButton,
    turnstile: { mount: turnstileMount, load: loadTurnstile },
    avatarNode: avatarNode,
    colorize: colorize,
    asciiCores: ASCII_CORES,
    displayName: displayName,
    profileHref: profileHref,
    appendBodyWithMentions: appendBodyWithMentions,
    appendGreen: appendGreen,
    isGreenLine: isGreenLine,
    tokenizeMentions: tokenizeMentions,
    fillNav: fillNav,
    fillSidebarAccount: fillSidebarAccount,
    fillAccountUI: fillAccountUI,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initNav);
  } else {
    initNav();
  }
})(window);
