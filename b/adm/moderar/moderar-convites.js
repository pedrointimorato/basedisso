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
      else if (key === "disabled") node.disabled = !!val;
      else if (key === "checked") node.checked = !!val;
      else node.setAttribute(key, val);
    }
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c == null || c === false) continue;
      node.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c);
    }
    return node;
  }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function setStatus(n, text, kind) { n.textContent = text || ""; n.className = "mod-status" + (kind ? " " + kind : ""); }
  function loc() { return (window.BDI18n && BDI18n.locale && BDI18n.locale()) || (isEn() ? "en-US" : "pt-BR"); }
  function fmt(iso) { try { return new Date(iso).toLocaleString(loc(), { dateStyle: "short", timeStyle: "short" }); } catch (e) { return iso || ""; } }
  function brl(c) { return "R$ " + (Number(c || 0) / 100).toFixed(2).replace(".", ","); }
  function brlShort(c) { var s = brl(c); return s.slice(-3) === ",00" ? s.slice(0, -3) : s; }
  function dur(min) {
    min = Number(min || 0);
    if (min >= 1440 && min % 1440 === 0) return min / 1440 === 1 ? "24h" : min / 1440 + tx(" dias", " days");
    if (min % 60 === 0) return min / 60 + "h";
    return min + " min";
  }
  function clock(ms) {
    if (ms <= 0) return "0min";
    var m = Math.ceil(ms / 60000), h = Math.floor(m / 60);
    return (h ? h + "h " : "") + (m % 60) + "min";
  }
  function api(method, url, body) {
    var opts = { method: method, credentials: "same-origin", headers: { Accept: "application/json" } };
    if (body !== undefined) { opts.headers["Content-Type"] = "application/json"; opts.body = JSON.stringify(body); }
    return fetch(url, opts).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) { return { res: res, data: data }; });
    });
  }
  var KIND = { adm: "ADM", primordial: "Primordial" };
  function linkFor(code) { return location.origin + "/cadastro/?codigo=" + encodeURIComponent(code); }
  function copy(text, btn, okLabel) {
    function done() {
      if (btn._orig == null) btn._orig = btn.textContent;
      btn.textContent = okLabel;
      clearTimeout(btn._t);
      btn._t = setTimeout(function () { btn.textContent = btn._orig; }, 1600);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done).catch(function () {});
  }
  function linkBtn(code, cls) {
    var b = el("button", { type: "button", class: cls || "mod-btn secondary mod-btn-sm", "data-link": linkFor(code) }, tx("Copiar link", "Copy link"));
    b.addEventListener("click", function () { copy(linkFor(code), b, tx("Link copiado!", "Link copied!")); });
    return b;
  }
  function kindLabel(c) { return c.kind === "collective" ? tx("Caixa R$ ", "Box R$ ") + c.tier_id : KIND[c.kind] || c.kind; }

  /* ---------- Códigos ---------- */
  var mcList = document.getElementById("mc-list");
  var mcListStatus = document.getElementById("mc-list-status");

  function loadCodes() {
    setStatus(mcListStatus, tx("Carregando códigos…", "Loading codes…"));
    return api("GET", "/api/adms/convites").then(function (out) {
      if (!out.res.ok) { setStatus(mcListStatus, out.data.erro || tx("Falha ao listar.", "Failed to list."), "erro"); return; }
      clear(mcList);
      var list = out.data.codigos || [];
      if (!list.length) { mcList.appendChild(el("p", { class: "mod-empty" }, tx("Nenhum código ainda.", "No codes yet."))); setStatus(mcListStatus, tx("0 códigos.", "0 codes.")); return; }
      list.forEach(function (c) {
        var head = el("div", { class: "mc-head" },
          el("span", { class: "mc-code" }, c.code),
          el("span", { class: "mc-kind " + c.kind }, kindLabel(c)),
          el("span", { class: "mc-st " + c.status }, c.status)
        );
        if (c.status === "ativo") {
          head.appendChild(linkBtn(c.code, "mod-btn secondary mod-btn-sm mc-linkbtn"));
          var rv = el("button", { type: "button", class: "mod-btn danger mod-btn-sm" }, "Revogar");
          rv.addEventListener("click", function () {
            if (!confirm(tx("Revogar o código ", "Revoke code ") + c.code + tx("? Ninguém mais poderá se cadastrar com ele.", "? No one else will be able to sign up with it."))) return;
            rv.disabled = true;
            api("POST", "/api/adms/convites/" + encodeURIComponent(c.id) + "/revogar", {}).then(function (o) {
              if (!o.res.ok) { setStatus(mcListStatus, o.data.erro || tx("Falha ao revogar.", "Failed to revoke."), "erro"); rv.disabled = false; return; }
              loadCodes();
            });
          });
          head.appendChild(rv);
        }
        var meta = [
          c.criador ? tx("por >>", "by >>") + c.criador : (c.kind === "collective" ? tx("gerado pela caixa", "generated by the box") : tx("por ADM (senha)", "by ADM (password)")),
          tx("duração ", "duration ") + dur(c.duration_minutes),
          tx("criado ", "created ") + fmt(c.created_at),
          (c.status === "ativo" ? tx("expira ", "expires ") : tx("expirou/expira ", "expired/expires ")) + fmt(c.expires_at),
          c.uses_count + (c.max_uses ? "/" + c.max_uses : "") + (c.uses_count === 1 ? tx(" uso", " use") : tx(" usos", " uses")),
        ];
        var item = el("div", { class: "mc-item" }, head, el("p", { class: "mc-meta" }, meta.join(" · ")));
        if (c.resgates && c.resgates.length) {
          var ul = el("ul", { class: "mc-reds" });
          c.resgates.forEach(function (r) {
            var who = window.BDAccount && r.username !== "(conta apagada)"
              ? window.BDAccount.userLink({ username: r.username, is_primordial: r.primordial_n != null, primordial_n: r.primordial_n })
              : el("span", null, ">>" + r.username + (r.primordial_n ? " #" + r.primordial_n : ""));
            ul.appendChild(el("li", null, who, el("span", { class: "mc-meta" }, "· " + fmt(r.created_at)),
              r.shared_ip_codes > 1 ? el("span", { class: "mc-flag", title: tx("A mesma rede (hash anônimo de IP) cadastrou contas em vários códigos", "The same network (anonymous IP hash) signed up accounts on several codes") }, tx("mesma rede em ", "same network on ") + r.shared_ip_codes + tx(" códigos (", " codes (") + r.shared_ip_count + tx(" contas)", " accounts)")) : null));
          });
          item.appendChild(ul);
        }
        mcList.appendChild(item);
      });
      setStatus(mcListStatus, list.length + (list.length === 1 ? tx(" código.", " code.") : tx(" códigos.", " codes.")));
    }).catch(function () { setStatus(mcListStatus, tx("Falha de rede.", "Network failure."), "erro"); });
  }

  function showResult(c) {
    var box = document.getElementById("mc-result");
    if (!box) return;
    clear(box);
    var url = linkFor(c.code);
    var cp = el("button", { type: "button", class: "mod-btn mod-btn-sm" }, tx("Copiar código", "Copy code"));
    cp.addEventListener("click", function () { copy(c.code, cp, tx("Código copiado!", "Code copied!")); });
    box.appendChild(el("div", { class: "mc-result-top" },
      el("span", { class: "mc-result-label" }, tx("Novo código · ", "New code · ") + dur(c.duration_minutes) + (c.max_uses ? tx(" · até ", " · until ") + c.max_uses + tx(" usos", " uses") : "")),
      el("span", { class: "mc-code mc-result-code" }, c.code)));
    box.appendChild(el("p", { class: "mc-result-link" }, tx("Link de autocompletar: ", "Autocomplete link: "), el("a", { href: url, target: "_blank", rel: "noopener" }, url)));
    box.appendChild(el("div", { class: "mod-actions" }, cp, linkBtn(c.code, "mod-btn secondary mod-btn-sm")));
    box.hidden = false;
  }

  var mcForm = document.getElementById("mc-form");
  if (mcForm) {
    mcForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var st = document.getElementById("mc-status");
      var code = document.getElementById("mc-code").value.trim();
      if (code && !/^[A-Za-z0-9]{6}$/.test(code)) { setStatus(st, tx("O código tem 6 caracteres: letras e/ou números.", "The code has 6 characters: letters and/or numbers."), "erro"); return; }
      api("POST", "/api/adms/convites", {
        duration_value: Number(document.getElementById("mc-dur").value),
        duration_unit: document.getElementById("mc-unit").value,
        code: code,
        max_uses: document.getElementById("mc-max").value.trim() || null,
      }).then(function (out) {
        if (!out.res.ok) { setStatus(st, out.data.erro || tx("Não foi possível gerar.", "Could not generate."), "erro"); return; }
        setStatus(st, tx("Código ", "Code ") + out.data.codigo.code + tx(" criado (expira ", " created (expires ") + fmt(out.data.codigo.expires_at) + ").", "ok");
        showResult(out.data.codigo);
        document.getElementById("mc-code").value = "";
        loadCodes();
      }).catch(function () { setStatus(st, tx("Falha de rede.", "Network failure."), "erro"); });
    });
    document.getElementById("mc-code").addEventListener("input", function (e) {
      var v = e.target.value.replace(/\s+/g, "").toUpperCase();
      if (v !== e.target.value) e.target.value = v;
    });
  }

  /* ---------- Caixas ---------- */
  var mxGrid = document.getElementById("mx-grid");
  var mxStatus = document.getElementById("mx-status");
  var mxContrib = document.getElementById("mx-contrib");
  var ESTADO = { aberta: "aberta", espera: tx("em espera", "waiting"), travada: tx("travada por ADM", "locked by ADM"), pausada: "pausada" };

  function tierCard(t) {
    var box = t.caixa;
    var card = el("div", { class: "mx-card" + (t.enabled ? "" : tx(" pausada", " paused")) });
    card.appendChild(el("div", { class: "mx-top" },
      el("span", { class: "mx-valor" }, brlShort(t.goal_cents)),
      el("span", { class: "mx-dur" }, tx("código ", "code ") + dur(t.code_duration_minutes) + tx(" · espera ", " · wait ") + dur(t.cooldown_minutes)),
      el("span", { class: "mx-estado " + t.estado }, ESTADO[t.estado] || t.estado)
    ));
    if (box) {
      var pct = Math.min(100, (box.raised_cents / box.goal_cents) * 100);
      card.appendChild(el("div", { class: "mx-bar" }, el("span", { style: "width:" + pct.toFixed(1) + "%" })));
      card.appendChild(el("p", { class: "mx-line" }, tx("Rodada #", "Round #") + box.round_n + ": " + brl(box.raised_cents) + " / " + brl(box.goal_cents)));
      card.appendChild(el("p", { class: "mx-line sub" }, box.first_pix_at
        ? tx("1º Pix em ", "1st Pix on ") + fmt(box.first_pix_at) + tx(" · próxima pode abrir a partir de ", " · next can open from ") + fmt(new Date(new Date(box.first_pix_at).getTime() + t.cooldown_minutes * 60000).toISOString())
        : tx("Aberta em ", "Opened on ") + fmt(box.opened_at) + tx(" · espera começa no 1º Pix", " · wait starts at the 1st Pix")));
    } else if (t.ultima) {
      card.appendChild(el("p", { class: "mx-line" }, tx("Última: rodada #", "Last: round #") + t.ultima.round_n + " (" + (t.ultima.status === "funded" ? "completa" : "fechada") + ")"));
      if (t.next_open_at) {
        var left = new Date(t.next_open_at).getTime() - Date.now();
        card.appendChild(el("p", { class: "mx-line sub" }, tx("1º Pix em ", "1st Pix on ") + fmt(t.ultima.first_pix_at) + " · " + (left > 0 ? tx("espera termina em ", "wait ends at ") + clock(left) + " (" + fmt(t.next_open_at) + ")" : tx("espera concluída", "wait finished") + (t.auto_reopen ? "" : tx(" · aguardando ADM", " · waiting for ADM")))));
      } else {
        card.appendChild(el("p", { class: "mx-line sub" }, tx("Sem Pix na rodada anterior · sem espera", "No Pix in the previous round · no wait") + (t.auto_reopen ? "" : tx(" · aguardando ADM", " · waiting for ADM"))));
      }
    } else {
      card.appendChild(el("p", { class: "mx-line sub" }, tx("Nenhuma rodada ainda.", "No rounds yet.")));
    }
    card.appendChild(el("p", { class: "mx-line sub" }, tx("Saldo transferido para a próxima rodada: ", "Balance carried to the next round: ") + brl(t.carryover_cents)));
    (t.codigos_ativos || []).forEach(function (c) {
      card.appendChild(el("p", { class: "mx-line" }, tx("Código ativo: ", "Active code: "), el("span", { class: "mx-code" }, c.code), tx(" · expira em ", " · expires in ") + clock(new Date(c.expires_at).getTime() - Date.now()) + " · " + c.uses_count + tx(" uso(s)", " use(s)")));
    });

    var en = el("input", { type: "checkbox", checked: t.enabled });
    var ar = el("input", { type: "checkbox", checked: t.auto_reopen });
    var enLbl = el("span", null, t.enabled ? tx("Ativa (visível e recebendo Pix)", "Active (visible and accepting Pix)") : tx("Pausada (oculta do público)", "Paused (hidden from the public)"));
    var arLbl = el("span", null, t.auto_reopen ? tx("Reabertura automática", "Automatic reopening") : tx("Travada por ADM (não reabre sozinha)", "Locked by ADM (does not reopen on its own)"));
    en.addEventListener("change", function () { patch(t.id, { enabled: en.checked }); });
    ar.addEventListener("change", function () { patch(t.id, { auto_reopen: ar.checked }); });
    card.appendChild(el("div", { class: "mx-toggles" },
      el("label", { class: "mx-toggle" }, en, enLbl),
      el("label", { class: "mx-toggle" }, ar, arLbl)
    ));
    var actions = el("div", { class: "mod-actions" });
    if (box) {
      var fechar = el("button", { type: "button", class: "mod-btn secondary mod-btn-sm" }, tx("Fechar caixa atual", "Close current box"));
      fechar.addEventListener("click", function () {
        if (!confirm(tx("Fechar a rodada #", "Close round #") + box.round_n + tx(" da caixa ", " of box ") + brlShort(t.goal_cents) + tx("? O valor já arrecadado passa para a próxima rodada.", "? The amount already collected moves to the next round."))) return;
        action("POST", "/api/adms/caixas/" + t.id + "/fechar", tx("Caixa fechada.", "Box closed."));
      });
      actions.appendChild(fechar);
    } else {
      var abrir = el("button", { type: "button", class: "mod-btn mod-btn-sm" }, tx("Abrir nova caixa agora", "Open a new box now"));
      abrir.addEventListener("click", function () { action("POST", "/api/adms/caixas/" + t.id + "/abrir", tx("Nova caixa aberta.", "New box opened.")); });
      actions.appendChild(abrir);
    }
    card.appendChild(actions);
    return card;
  }

  function patch(id, body) { action("PATCH", "/api/adms/caixas/" + id, tx("Classe atualizada.", "Class updated."), body); }
  function action(method, url, okMsg, body) {
    setStatus(mxStatus, "Salvando…");
    api(method, url, body || {}).then(function (out) {
      if (!out.res.ok) { setStatus(mxStatus, out.data.erro || tx("Falha.", "Failed."), "erro"); loadBoxes(); return; }
      setStatus(mxStatus, okMsg, "ok");
      loadBoxes();
      loadCodes();
    }).catch(function () { setStatus(mxStatus, tx("Falha de rede.", "Network failure."), "erro"); });
  }

  function renderContrib(list) {
    clear(mxContrib);
    var mxCount = document.getElementById("mx-contrib-status");
    if (mxCount) setStatus(mxCount, list.length + (list.length === 1 ? tx(" contribuição.", " contribution.") : tx(" contribuições.", " contributions.")));
    if (!list.length) { mxContrib.appendChild(el("p", { class: "mod-empty" }, tx("Nenhuma contribuição ainda.", "No contributions yet."))); return; }
    var tb = el("tbody");
    list.forEach(function (c) {
      var act = null;
      if (c.status !== "paid") {
        act = el("button", { type: "button", class: "mod-btn mod-btn-sm" }, tx("Confirmar pagamento", "Confirm payment"));
        act.addEventListener("click", function () {
          if (!confirm(tx("Confirmar manualmente a contribuição de ", "Manually confirm the contribution of ") + brl(c.amount_cents) + tx("? Use só se o Pix caiu e o site não confirmou.", "? Use only if the Pix went through and the site did not confirm it."))) return;
          action("POST", "/api/adms/caixas/contribuicoes/" + encodeURIComponent(c.id) + "/confirmar", tx("Contribuição confirmada.", "Contribution confirmed."));
        });
      }
      tb.appendChild(el("tr", null,
        el("td", null, fmt(c.created_at)),
        el("td", null, "R$ " + c.tier_id + (c.round_n ? " · #" + c.round_n : "")),
        el("td", null, brl(c.amount_cents)),
        el("td", null, c.email || "—"),
        el("td", null, el("span", { class: "mx-st " + c.status }, { paid: tx("pago", "paid"), pending: tx("pendente", "pending"), expired: tx("expirado", "expired"), failed: tx("falhou", "failed") }[c.status] || c.status), c.manual ? " (manual)" : null, c.paid_at ? el("div", { class: "mc-meta" }, fmt(c.paid_at)) : null),
        el("td", null, act)
      ));
    });
    mxContrib.appendChild(el("table", { class: "mx-table" },
      el("thead", null, el("tr", null, el("th", null, tx("Quando", "When")), el("th", null, tx("Caixa", "Box")), el("th", null, tx("Valor", "Amount")), el("th", null, tx("E-mail", "Email")), el("th", null, "Status"), el("th", null, ""))),
      tb));
  }

  function loadBoxes() {
    return api("GET", "/api/adms/caixas").then(function (out) {
      if (!out.res.ok) { setStatus(mxStatus, out.data.erro || tx("Falha ao carregar caixas.", "Failed to load boxes."), "erro"); return; }
      clear(mxGrid);
      (out.data.caixas || []).forEach(function (t) { mxGrid.appendChild(tierCard(t)); });
      renderContrib(out.data.contribuicoes || []);
    }).catch(function () { setStatus(mxStatus, tx("Falha de rede.", "Network failure."), "erro"); });
  }

  window.BDModConvites = {
    init: function () {
      if (started) return;
      started = true;
      loadCodes();
      loadBoxes();
      setInterval(function () { if (!document.hidden) loadBoxes(); }, 60000);
    },
    reload: function () { loadCodes(); loadBoxes(); },
  };
})();
