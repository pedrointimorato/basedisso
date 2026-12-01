// Painel de moderação por b/: arte ASCII, wiki, etiquetas (multiplicador, bônus, anula pontuação), lista proibida, mods e registro.
(function () {
  "use strict";
  function isEn() { return document.documentElement.getAttribute("data-lang") === "en" || (window.BDI18n && BDI18n.lang && BDI18n.lang() === "en"); }
  function tx(pt, en) { return isEn() ? en : pt; }
  var root = document.getElementById("mp-root");
  if (!root) return;
  var slug = root.getAttribute("data-slug");
  var statusEl = root.querySelector("[data-mp-status]");
  var CORES = [["0", tx("padrão", "default")], ["1", tx("vermelho", "red")], ["2", tx("laranja", "orange")], ["3", tx("amarelo", "yellow")], ["4", tx("verde", "green")], ["5", tx("ciano", "cyan")], ["6", tx("azul", "blue")], ["7", tx("roxo", "purple")], ["8", tx("cinza", "gray")]];
  var data = null;
  var arteState = { avatar: null, camadas: null, pode: false, loaded: false };
  var wikiState = { existe: false, pode_criar: false, url: "/b/" + slug + "/wiki/", loaded: false };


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
  function st(msg, kind) {
    if (!statusEl) return;
    statusEl.textContent = msg || "";
    statusEl.className = "mp-status" + (kind ? " " + kind : "");
  }
  function req(acao, extra) {
    var body = Object.assign({ acao: acao }, extra || {});
    return fetch("/api/comunidades/" + encodeURIComponent(slug) + "/moderar", {
      method: "POST",
      credentials: "same-origin",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(body)
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (d) { return { res: res, d: d }; });
    });
  }
  function onOk(r, okMsg) {
    if (!r.res.ok) { st(r.d.erro || tx("Não foi possível salvar.", "Could not save."), "is-err"); return false; }
    data = r.d;
    render();
    st(okMsg || "Salvo.", "is-ok");
    return true;
  }
  function chip(t) {
    return el("span", { class: "bd-tag bd-tag-c" + (t.cor || "0") + (t.anula ? " mp-tag-anula" : ""), title: t.anula ? tx("anula pontuação de aura", "cancels aura score") : (t.descricao || t.nome) }, t.nome || tx("etiqueta", "tag"));
  }
  function corSelect(v, name) {
    var s = el("select", { class: "mp-select", name: name || tx("cor", "color"), "aria-label": tx("cor", "color") });
    CORES.forEach(function (c) {
      var o = el("option", { value: c[0] }, c[1]);
      if (c[0] === String(v || "0")) o.selected = true;
      s.appendChild(o);
    });
    return s;
  }
  function field(label, input, cls) { return el("label", { class: "mp-field" + (cls ? " " + cls : "") }, label, input); }

  function getJson(url) {
    return fetch(url, { credentials: "same-origin", headers: { Accept: "application/json" } }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (d) { return { res: res, d: d }; });
    });
  }

  function applyHeaderSnoo(av) {
    var a = document.querySelector(".or-header-main a.or-snoo");
    if (!a) return;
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

  function snooPreview(av) {
    if (av && av.arte) {
      var ic = el("span", { class: "or-snoo or-snoo-art ascii-avatar ascii-avatar-b", "aria-hidden": "true" });
      if (window.BDBAvatar && window.BDBAvatar.fitScale) ic.style.setProperty("--av-scale", window.BDBAvatar.fitScale(av.arte, "b"));
      var pre = el("span", { class: "av-pre" });
      if (window.BDAccount && window.BDAccount.colorize) window.BDAccount.colorize(pre, av.arte, av.cores || null);
      else pre.textContent = av.arte;
      ic.appendChild(pre);
      return ic;
    }
    return el("span", { class: "or-snoo", "aria-hidden": "true" }, "b");
  }

  function closeArteEditor() {
    var host = document.getElementById("mp-arte-editor-host");
    if (!host) return;
    host.hidden = true;
    host.textContent = "";
    var btn = document.getElementById("mp-editar-arte");
    if (btn) btn.disabled = false;
  }

  function openArteEditor() {
    if (!arteState.pode || !window.BDAsciiEditor) {
      st(tx("O editor de arte não carregou. Recarregue a página.", "The art editor did not load. Reload the page."), "is-err");
      return;
    }
    var host = document.getElementById("mp-arte-editor-host");
    if (!host || host.querySelector(".ascii-editor")) return;
    var AU = window.BDAsciiEditor.util;
    var existing = arteState.avatar;
    var start = arteState.camadas && arteState.camadas.length
      ? arteState.camadas
      : existing ? [{ arte: existing.arte, cores: existing.cores, visivel: true }] : null;
    host.hidden = false;
    host.textContent = "";
    var editBtn = document.getElementById("mp-editar-arte");
    if (editBtn) editBtn.disabled = true;
    var status = el("p", { class: "ascii-status", role: "status", id: "mp-arte-status" });
    var save = el("button", { type: "button", class: "mp-btn", id: "mp-arte-salvar" }, tx("Salvar", "Save"));
    var cancel = el("button", { type: "button", class: "mp-btn", id: "mp-arte-cancelar" }, tx("Cancelar", "Cancel"));
    var remove = existing ? el("button", { type: "button", class: "mp-btn danger", id: "mp-arte-remover" }, tx("Remover arte", "Remove art")) : null;
    var hint = el("p", { class: "ascii-hint" }, tx("Um desenho pequeno, como o ícone desta b/. Até ", "A small drawing, like this b/’s icon. Up to ") + AU.AVATAR_LINES + tx(" linhas × ", " lines × ") + AU.AVATAR_COLS + tx(" colunas; emojis e caracteres largos não.", " columns; no emojis or wide characters."));
    var toolLink = el("p", { class: "ascii-hint ascii-tool-link" }, tx("Quer mais espaço, desfazer ou exportar? Use a ", "Want more room, undo or export? Use the "),
      el("a", { href: "/f/arte.html" }, tx("ferramenta de arte ASCII", "ASCII art tool")), tx(" e traga o desenho de volta para cá.", " and bring the drawing back here."));
    var ed = window.BDAsciiEditor.create({
      prefix: "mp-arte", title: tx("Editar arte de b/", "Edit b/ art") + slug, lines: AU.AVATAR_LINES, cols: AU.AVATAR_COLS, rows: "8", kind: "avatar",
      layers: start, hint: el("div", null, hint, toolLink),
      previewLabel: tx("Pré-visualização (cabeçalho da b/)", "Preview (b/ header)"), previewWrapClass: "avatar-preview-sizes",
      renderPreview: function (preview, sc, info) {
        if (info.dim) preview.appendChild(el("div", { class: "avatar-preview-item avatar-preview-camadas" }, AU.dimBlock(sc, info.active, tx("nenhuma", "none"), false), el("span", null, "camadas")));
        var av = sc.arte ? { arte: sc.arte, cores: sc.cores } : null;
        var box = el("div", { class: "or-arte-prev-head" });
        box.appendChild(snooPreview(av));
        box.appendChild(el("strong", null, slug));
        preview.appendChild(el("div", { class: "avatar-preview-item" }, box, el("span", null, tx("cabeçalho", "header"))));
      },
      onUpdate: function (api) { save.disabled = api.state().erros.length > 0; },
    });
    ed.node.appendChild(el("div", { class: "ascii-actions" }, save, remove, cancel));
    host.appendChild(ed.node);
    host.appendChild(status);
    save.disabled = ed.state().erros.length > 0;
    ed.focus();
    cancel.addEventListener("click", closeArteEditor);
    save.addEventListener("click", function () {
      ed.update();
      if (ed.state().erros.length) return;
      save.disabled = true;
      status.textContent = "Salvando…";
      status.className = "ascii-status";
      fetch("/api/comunidades/" + encodeURIComponent(slug) + "/avatar", {
        method: "PUT", credentials: "same-origin",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ camadas: ed.layersData() })
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (d) { return { res: res, d: d }; });
      }).then(function (o) {
        if (!o.res.ok) { save.disabled = false; status.textContent = o.d.erro || tx("Não foi possível salvar.", "Could not save."); status.className = "ascii-status erro"; return; }
        arteState.avatar = o.d.avatar;
        arteState.camadas = o.d.camadas;
        applyHeaderSnoo(arteState.avatar);
        closeArteEditor();
        render();
        st(tx("Arte salva.", "Art saved."), "is-ok");
      }).catch(function () { save.disabled = false; status.textContent = tx("Falha de rede.", "Network failure."); status.className = "ascii-status erro"; });
    });
    if (remove) remove.addEventListener("click", function () {
      if (!confirm(tx("Remover a arte ASCII de b/", "Remove the ASCII art of b/") + slug + tx("? Volta o “b” laranja.", "? The orange “b” comes back."))) return;
      remove.disabled = true;
      fetch("/api/comunidades/" + encodeURIComponent(slug) + "/avatar", {
        method: "DELETE", credentials: "same-origin", headers: { Accept: "application/json" }
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (d) { return { res: res, d: d }; });
      }).then(function (o) {
        if (!o.res.ok) { remove.disabled = false; status.textContent = o.d.erro || tx("Não foi possível remover.", "Could not remove."); status.className = "ascii-status erro"; return; }
        arteState.avatar = null;
        arteState.camadas = null;
        applyHeaderSnoo(null);
        closeArteEditor();
        render();
        st(tx("Arte removida.", "Art removed."), "is-ok");
      }).catch(function () { remove.disabled = false; status.textContent = tx("Falha de rede.", "Network failure."); status.className = "ascii-status erro"; });
    });
  }

  function arteSection() {
    var prev = el("div", { class: "mp-arte-prev or-arte-prev-head" }, snooPreview(arteState.avatar), el("strong", null, "b/" + slug));
    var note = el("p", { class: "mp-note" }, tx("Este desenho aparece no cabeçalho da b/, na lista de comunidades e no painel lateral. Até 8 linhas × 16 colunas, cores e até 4 camadas; emojis não. Sem arte, fica o “b” laranja.", "This drawing appears in the b/ header, the community list and the side panel. Up to 8 lines × 16 columns, colors and up to 4 layers; no emojis. Without art, the orange “b” stays."));
    var actions = el("div", { class: "mp-row" });
    if (arteState.pode) {
      var edit = el("button", { type: "button", class: "mp-btn", id: "mp-editar-arte" }, arteState.avatar ? tx("Editar arte", "Edit art") : tx("Adicionar arte", "Add art"));
      edit.addEventListener("click", openArteEditor);
      actions.appendChild(edit);
      if (arteState.avatar) {
        var rm = el("button", { type: "button", class: "mp-btn danger", id: "mp-arte-remover-sec" }, tx("Remover arte", "Remove art"));
        rm.addEventListener("click", function () {
          if (!confirm(tx("Remover a arte ASCII de b/", "Remove the ASCII art of b/") + slug + tx("? Volta o “b” laranja.", "? The orange “b” comes back."))) return;
          rm.disabled = true;
          fetch("/api/comunidades/" + encodeURIComponent(slug) + "/avatar", {
            method: "DELETE", credentials: "same-origin", headers: { Accept: "application/json" }
          }).then(function (res) {
            return res.json().catch(function () { return {}; }).then(function (d) { return { res: res, d: d }; });
          }).then(function (o) {
            if (!o.res.ok) { rm.disabled = false; st(o.d.erro || tx("Não foi possível remover.", "Could not remove."), "is-err"); return; }
            arteState.avatar = null;
            arteState.camadas = null;
            applyHeaderSnoo(null);
            render();
            st(tx("Arte removida.", "Art removed."), "is-ok");
          }).catch(function () { rm.disabled = false; st(tx("Falha de rede.", "Network failure."), "is-err"); });
        });
        actions.appendChild(rm);
      }
    }
    var host = el("div", { class: "mp-arte-editor-host", id: "mp-arte-editor-host", hidden: "" });
    return el("section", { class: "mp-sec", id: "mp-arte" },
      el("h3", null, tx("Arte da b/", "b/ art")),
      note, prev, actions, host
    );
  }

  function wikiSection() {
    var kids = [el("h3", null, tx("Wiki da b/", "b/ wiki"))];
    if (wikiState.existe) {
      kids.push(el("p", { class: "mp-note" }, tx("A wiki já existe. Qualquer pessoa pode ler pelo link no cabeçalho da b/. A edição das páginas continua na própria wiki.", "The wiki already exists. Anyone can read it from the link in the b/ header. Editing pages still happens in the wiki itself.")));
      kids.push(el("p", { class: "mp-row" },
        el("a", { class: "mp-btn", href: wikiState.url }, tx("Abrir a wiki", "Open the wiki"))
      ));
    } else if (wikiState.pode_criar) {
      kids.push(el("p", { class: "mp-note" }, tx("Esta b/ ainda não tem wiki. Ao criar, qualquer pessoa poderá ler em /b/", "This b/ has no wiki yet. Once created, anyone will be able to read it at /b/") + slug + tx("/wiki/; só os ADMs e moderadores desta b/ e os ADMs do site poderão editar.", "/wiki/; only this b/’s ADMs and moderators and the site ADMs will be able to edit.")));
      var btn = el("button", { type: "button", class: "mp-btn", id: "mp-criar-wiki" }, tx("Criar wiki", "Create wiki"));
      var msg = el("p", { class: "mp-status", id: "mp-wiki-msg", role: "status" });
      btn.addEventListener("click", function () {
        btn.disabled = true;
        msg.textContent = tx("Criando a wiki…", "Creating the wiki…");
        fetch("/api/comunidades/" + encodeURIComponent(slug) + "/wiki", {
          method: "POST", credentials: "same-origin",
          headers: { Accept: "application/json", "Content-Type": "application/json" },
          body: "{}"
        }).then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (d) { return { res: res, d: d }; });
        }).then(function (o) {
          if (!o.res.ok) { btn.disabled = false; msg.textContent = o.d.erro || tx("Não foi possível criar a wiki.", "Could not create the wiki."); msg.className = "mp-status is-err"; return; }
          location.href = o.d.url || ("/b/" + slug + "/wiki/");
        }).catch(function () { btn.disabled = false; msg.textContent = tx("Falha de rede.", "Network failure."); msg.className = "mp-status is-err"; });
      });
      kids.push(el("div", { class: "mp-row" }, btn));
      kids.push(msg);
    } else {
      kids.push(el("p", { class: "mp-note" }, tx("Esta b/ ainda não tem wiki.", "This b/ has no wiki yet.")));
    }
    var sec = el("section", { class: "mp-sec", id: "mp-wiki" });
    kids.forEach(function (k) { sec.appendChild(k); });
    return sec;
  }


  function bindAnula(anula, mult, bonus) {
    function sync() {
      var on = anula.checked;
      if (on) { mult.value = "0"; bonus.value = "0"; }
      if (!on && Number(mult.value) === 0) mult.value = "1";
      mult.disabled = on;
      bonus.disabled = on;
    }
    anula.addEventListener("change", sync);
    mult.addEventListener("input", function () {
      if (Number(mult.value) === 0) { anula.checked = true; sync(); }
    });
    sync();
  }

  function acaoLabel(a) {
    return ({
      ajustes: "ajustes",
      etiqueta_criar: tx("criou etiqueta", "created a tag"),
      etiqueta_editar: tx("editou etiqueta", "edited a tag"),
      etiqueta_apagar: tx("apagou etiqueta", "deleted a tag"),
      lista_add: "proibiu",
      lista_del: "liberou",
      mod_add: tx("nomeou moderador", "appointed a moderator"),
      mod_del: tx("removeu moderador", "removed a moderator")
    })[a] || a;
  }

  function render() {
    var keepStatus = statusEl;
    var kids = [];
    root.textContent = "";
    root.appendChild(el("h2", null, tx("Moderar b/", "Moderate b/") + slug));
    root.appendChild(el("p", { class: "mp-lead" }, tx("Só o dono, as pessoas que ele nomear e os ADMs do site entram aqui. As etiquetas da b/ podem multiplicar, somar ou anular a aura que uma postagem ou um comentário gera — a anulação vem da própria etiqueta (multiplicador 0 ou a caixa «anula pontuação»), não de um botão à parte.", "Only the owner, the people they appoint and the site ADMs come in here. The b/ tags can multiply, add or cancel the aura a post or comment generates — cancellation comes from the tag itself (multiplier 0 or the “cancel score” box), not from a separate button.")));
    root.appendChild(keepStatus);

    root.appendChild(arteSection());
    root.appendChild(wikiSection());

    // --- cartão / toggles ---
    var c = data.comunidade || {};
    var nome = el("input", { type: "text", name: "nome", maxlength: "80", value: c.nome || "" });
    var sub = el("input", { type: "text", name: "subtitle", maxlength: "120", value: c.subtitle || "" });
    var regras = el("textarea", { name: "regras", maxlength: "2000" }, c.regras || "");
    regras.value = c.regras || "";
    var fp = el("input", { type: "checkbox" }); fp.checked = !!c.flairs_posts;
    var fc = el("input", { type: "checkbox" }); fc.checked = !!c.flairs_comments;
    var saveCard = el("button", { type: "button", class: "mp-btn" }, tx("Salvar ajustes", "Save settings"));
    saveCard.addEventListener("click", function () {
      saveCard.disabled = true;
      req("ajustes", {
        nome: nome.value, subtitle: sub.value, regras: regras.value,
        flairs_posts: fp.checked, flairs_comments: fc.checked
      }).then(function (r) { onOk(r, tx("Ajustes salvos.", "Settings saved.")); }).finally(function () { saveCard.disabled = false; });
    });
    root.appendChild(el("section", { class: "mp-sec" },
      el("h3", null, tx("Cartão, regras e etiquetas", "Card, rules and tags")),
      el("p", { class: "mp-note" }, tx("Se desligar etiquetas em postagens ou em comentários, quem publica deixa de poder escolher as da b/; moderadores ainda podem aplicá-las (incluindo as de bônus, só-mods e as que anulam a pontuação). As etiquetas do site continuam disponíveis, salvo as marcadas só para moderadores.", "If you turn off tags on posts or comments, publishers can no longer choose the b/ ones; moderators can still apply them (including bonus, mods-only and score-cancelling tags). Site tags remain available, except those marked for moderators only.")),
      el("div", { class: "mp-form" },
        field(tx("Nome", "Name"), nome),
        field(tx("Subtítulo", "Subtitle"), sub),
        field(tx("Regras / texto do cartão", "Rules / card text"), regras)
      ),
      el("div", { class: "mp-row" },
        el("label", { class: "mp-field mp-check" }, fp, tx(" Etiquetas em postagens", " Tags on posts")),
        el("label", { class: "mp-field mp-check" }, fc, tx(" Etiquetas em comentários", " Tags on comments")),
        saveCard
      )
    ));

    // --- flairs list + create ---
    var list = el("ul", { class: "mp-list" });
    (data.etiquetas || []).forEach(function (t) { list.appendChild(flairRow(t)); });
    if (!(data.etiquetas || []).length) list.appendChild(el("li", { class: "mp-note" }, tx("Nenhuma etiqueta desta b/ ainda.", "No tags for this b/ yet.")));

    var cn = el("input", { type: "text", name: "nome", maxlength: "24", placeholder: tx("nome", "name") });
    var cc = corSelect("0");
    var cd = el("input", { type: "text", name: "descricao", maxlength: "120", placeholder: tx("descrição (opcional)", "description (optional)") });
    var cm = el("input", { type: "number", name: "aura_mult", min: "0", max: "5", step: "0.01", value: "1" });
    var cb = el("input", { type: "number", name: "aura_bonus", min: "-25", max: "25", step: "0.01", value: "0" });
    var ca = el("input", { type: "checkbox", name: "anula" });
    var cs = el("input", { type: "checkbox", name: "somente_mods" });
    bindAnula(ca, cm, cb);
    var addBtn = el("button", { type: "button", class: "mp-btn" }, tx("Criar etiqueta", "Create tag"));
    addBtn.addEventListener("click", function () {
      addBtn.disabled = true;
      req("etiqueta_criar", {
        nome: cn.value, cor: cc.value, descricao: cd.value,
        aura_mult: Number(cm.value), aura_bonus: Number(cb.value),
        anula: ca.checked, somente_mods: cs.checked
      }).then(function (r) { if (onOk(r, tx("Etiqueta criada.", "Tag created."))) { cn.value = ""; cd.value = ""; } }).finally(function () { addBtn.disabled = false; });
    });
    root.appendChild(el("section", { class: "mp-sec", id: "mp-etiquetas" },
      el("h3", null, tx("Etiquetas da b/", "b/ tags")),
      el("p", { class: "mp-note" }, tx("Multiplicador (0 a 5, padrão 1) entra na aura dos votos e das notas desta postagem ou comentário. O bônus (−25 a 25) é creditado uma vez quando a etiqueta é aplicada e tirado se ela sair. Marque «anula pontuação» (ou ponha multiplicador 0) para zerar ganhos e perdas de aura daquele item — útil, por exemplo, para um meme numa comunidade séria. Recomenda-se «somente moderadores» nas etiquetas com bônus ou que anulam, para ninguém se auto-atribuir.", "The multiplier (0 to 5, default 1) goes into the aura of votes and ratings on that post or comment. The bonus (−25 to 25) is credited once when the tag is applied and removed if it is taken off. Check “cancel score” (or set the multiplier to 0) to zero aura gains and losses on that item — useful, for example, for a meme in a serious community. “Moderators only” is recommended on bonus or cancelling tags, so no one can assign them to themselves.")),
      list,
      el("div", { class: "mp-form" },
        field(tx("Nome", "Name"), cn), field(tx("Cor", "Color"), cc), field(tx("Descrição", "Description"), cd),
        field(tx("Multiplicador de aura", "Aura multiplier"), cm), field(tx("Bônus de aura", "Aura bonus"), cb),
        el("label", { class: "mp-field mp-check" }, ca, tx(" Anula pontuação", " Cancel score")),
        el("label", { class: "mp-field mp-check" }, cs, tx(" Somente moderadores", " Moderators only")),
        addBtn
      )
    ));

    // --- blacklist ---
    var bl = el("ul", { class: "mp-list" });
    (data.lista_proibida || []).forEach(function (row) {
      var del = el("button", { type: "button", class: "mp-btn danger" }, tx("remover", "remove"));
      del.addEventListener("click", function () {
        del.disabled = true;
        req("lista_del", { id: row.id }).then(function (r) { onOk(r, tx("Expressão removida.", "Phrase removed.")); });
      });
      bl.appendChild(el("li", null, el("code", null, row.phrase), del));
    });
    if (!(data.lista_proibida || []).length) bl.appendChild(el("li", { class: "mp-note" }, tx("Nenhuma palavra ou expressão proibida.", "No banned words or phrases.")));
    var frase = el("input", { type: "text", maxlength: "40", placeholder: tx("palavra ou expressão", "word or phrase") });
    var addBl = el("button", { type: "button", class: "mp-btn" }, "Proibir");
    addBl.addEventListener("click", function () {
      addBl.disabled = true;
      req("lista_add", { frase: frase.value }).then(function (r) { if (onOk(r, tx("Expressão adicionada.", "Phrase added."))) frase.value = ""; }).finally(function () { addBl.disabled = false; });
    });
    root.appendChild(el("section", { class: "mp-sec", id: "mp-lista" },
      el("h3", null, tx("Lista de palavras proibidas", "Banned-word list")),
      el("p", { class: "mp-note" }, tx("Postagens e comentários que usarem uma destas palavras ou expressões (maiúsculas e acentos não importam; vale a palavra inteira) são barrados com um aviso que cita o trecho proibido.", "Posts and comments that use one of these words or phrases (capitals and accents do not matter; the whole word counts) are blocked with a notice that quotes the banned excerpt.")),
      bl,
      el("div", { class: "mp-row" }, field(tx("Nova expressão", "New phrase"), frase), addBl)
    ));

    // --- mods ---
    var eu = data.eu || {};
    var mods = el("ul", { class: "mp-list" });
    var donoBit = data.dono ? tx("Dono: >>", "Owner: >>") + data.dono : tx("Esta b/ não tem dono registrado (só ADMs do site nomeiam moderadores).", "This b/ has no registered owner (only site ADMs appoint moderators).");
    (data.moderadores || []).forEach(function (m) {
      var label = ">>" + m.username + (m.is_dono ? tx(" (dono)", " (owner)") : "");
      var row = el("li", null, label);
      if (eu.pode_nomear && !m.is_dono) {
        var rm = el("button", { type: "button", class: "mp-btn danger" }, tx("remover", "remove"));
        rm.addEventListener("click", function () {
          rm.disabled = true;
          req("mod_del", { username: m.username }).then(function (r) { onOk(r, tx("Moderador removido.", "Moderator removed.")); });
        });
        row.appendChild(rm);
      }
      mods.appendChild(row);
    });
    var modsSec = el("section", { class: "mp-sec" }, el("h3", null, "Moderadores"), el("p", { class: "mp-note" }, donoBit + tx(" Você entra como ", " You are entering as ") + (eu.site ? tx("ADM do site", "Site ADM") : eu.dono ? "dono" : "moderador") + "."));
    modsSec.appendChild(mods);
    if (eu.pode_nomear) {
      var uname = el("input", { type: "text", placeholder: tx(">>Nome, @Nome ou Nome", ">>Name, @Name or Name"), maxlength: "40" });
      var addMod = el("button", { type: "button", class: "mp-btn" }, "Nomear");
      addMod.addEventListener("click", function () {
        addMod.disabled = true;
        req("mod_add", { username: uname.value }).then(function (r) { if (onOk(r, tx("Moderador nomeado.", "Moderator appointed."))) uname.value = ""; }).finally(function () { addMod.disabled = false; });
      });
      modsSec.appendChild(el("div", { class: "mp-row" }, field(tx("Nomear moderador", "Appoint moderator"), uname), addMod));
    }
    root.appendChild(modsSec);

    // --- log ---
    var log = el("ul", { class: "mp-list mp-log" });
    (data.registro || []).forEach(function (r) {
      var when = r.created_at ? el("time", { datetime: r.created_at }, r.created_at) : "";
      log.appendChild(el("li", null, when, " · ", r.actor_name || "ADM", " · ", acaoLabel(r.action), r.detail ? " — " + r.detail : ""));
    });
    if (!(data.registro || []).length) log.appendChild(el("li", { class: "mp-note" }, tx("Nenhuma ação registrada ainda.", "No actions recorded yet.")));
    root.appendChild(el("section", { class: "mp-sec" }, el("h3", null, tx("Registro recente", "Recent log")), log));
  }

  function flairRow(t) {
    var nome = el("input", { type: "text", maxlength: "24", value: t.nome || "" });
    var cor = corSelect(t.cor);
    var desc = el("input", { type: "text", maxlength: "120", value: t.descricao || "" });
    var mult = el("input", { type: "number", min: "0", max: "5", step: "0.01", value: String(t.anula ? 0 : (t.aura_mult == null ? 1 : t.aura_mult)) });
    var bonus = el("input", { type: "number", min: "-25", max: "25", step: "0.01", value: String(t.anula ? 0 : (t.aura_bonus || 0)) });
    var anula = el("input", { type: "checkbox" }); anula.checked = !!t.anula;
    var mods = el("input", { type: "checkbox" }); mods.checked = !!t.somente_mods;
    var ativa = el("input", { type: "checkbox" }); ativa.checked = t.ativa !== false;
    bindAnula(anula, mult, bonus);
    var save = el("button", { type: "button", class: "mp-btn" }, tx("Salvar", "Save"));
    var del = el("button", { type: "button", class: "mp-btn danger" }, tx("Apagar", "Delete"));
    save.addEventListener("click", function () {
      save.disabled = true;
      req("etiqueta_editar", {
        id: t.id, nome: nome.value, cor: cor.value, descricao: desc.value,
        aura_mult: Number(mult.value), aura_bonus: Number(bonus.value),
        anula: anula.checked, somente_mods: mods.checked, ativa: ativa.checked
      }).then(function (r) { onOk(r, tx("Etiqueta atualizada.", "Tag updated.")); }).finally(function () { save.disabled = false; });
    });
    del.addEventListener("click", function () {
      if (!window.confirm(tx("Apagar a etiqueta «", "Delete the tag “") + t.nome + tx("» de todos os itens? A aura dos autores será recalculada.", "” from every item? Authors’ aura will be recalculated."))) return;
      del.disabled = true;
      req("etiqueta_apagar", { id: t.id }).then(function (r) { onOk(r, tx("Etiqueta apagada.", "Tag deleted.")); });
    });
    var meta = [];
    if (t.anula) meta.push(tx("anula pontuação", "cancel score"));
    else {
      if (Number(t.aura_mult) !== 1 && t.aura_mult != null) meta.push("×" + t.aura_mult);
      if (Number(t.aura_bonus)) meta.push((Number(t.aura_bonus) > 0 ? "+" : "") + t.aura_bonus + " aura");
    }
    if (t.somente_mods) meta.push(tx("somente mods", "mods only"));
    if (t.ativa === false) meta.push("desativada");
    if (t.usos) meta.push(t.usos === 1 ? tx("1 uso", "1 use") : t.usos + tx(" usos", " uses"));
    return el("li", null,
      chip(t),
      el("span", { class: "mp-flair-meta" }, meta.join(" · ") || tx("multiplicador 1", "multiplier 1")),
      el("div", { class: "mp-form" },
        field(tx("Nome", "Name"), nome), field(tx("Cor", "Color"), cor), field(tx("Descrição", "Description"), desc),
        field("Multiplicador", mult), field("Bônus", bonus),
        el("label", { class: "mp-field mp-check" }, anula, tx(" Anula pontuação", " Cancel score")),
        el("label", { class: "mp-field mp-check" }, mods, tx(" Somente moderadores", " Moderators only")),
        el("label", { class: "mp-field mp-check" }, ativa, tx(" Ativa", " Active")),
        save, del
      )
    );
  }

  Promise.all([
    getJson("/api/comunidades/" + encodeURIComponent(slug) + "/moderar"),
    getJson("/api/comunidades/" + encodeURIComponent(slug) + "/avatar").catch(function () { return { res: { ok: false }, d: {} }; }),
    getJson("/api/comunidades/" + encodeURIComponent(slug) + "/wiki").catch(function () { return { res: { ok: false }, d: {} }; })
  ]).then(function (pair) {
    var pan = pair[0], av = pair[1], wk = pair[2];
    if (!pan.res.ok) { st(pan.d.erro || (pan.res.status === 403 ? tx("Você não modera esta comunidade.", "You do not moderate this community.") : tx("Não foi possível abrir o painel.", "Could not open the panel.")), "is-err"); return; }
    data = pan.d;
    if (av.res.ok) {
      arteState.avatar = av.d.avatar || null;
      arteState.camadas = av.d.camadas || null;
      arteState.pode = av.d.pode_editar === true;
      arteState.loaded = true;
    }
    if (wk.res.ok) {
      wikiState.existe = wk.d.existe === true;
      wikiState.pode_criar = wk.d.pode_criar === true;
      wikiState.url = wk.d.url || ("/b/" + slug + "/wiki/");
      wikiState.loaded = true;
    }
    render();
    st("");
  }).catch(function () { st(tx("Não foi possível abrir o painel.", "Could not open the panel."), "is-err"); });
})();
