/* Edição da wiki (MOR-46): editor com prévia, salvar, reverter, ocultar/apagar e editores autorizados.
   A permissão de verdade é conferida no servidor; este script só cuida da tela. */
(function () {
  "use strict";
  function isEn() { return window.BDI18n && BDI18n.lang && BDI18n.lang() === "en"; }
  function tx(pt, en) { return isEn() ? en : pt; }
  function loc() { return (window.BDI18n && BDI18n.locale && BDI18n.locale()) || "pt-BR"; }
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var WIKI_BASE = (document.body.getAttribute("data-wiki-base") || "/wiki").replace(/\/+$/, "");
  var WIKI_API = (document.body.getAttribute("data-wiki-api") || "/api/wiki").replace(/\/+$/, "");

  function api(method, url, body) {
    return fetch(url, {
      method: method,
      credentials: "same-origin",
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) { d.__status = r.status; return d; });
    }).catch(function () { return { erro: tx("Sem conexão. Tente de novo.", "No connection. Try again."), __status: 0 }; });
  }
  function status(msg, ok) {
    var el = $("#wiki-status");
    if (!el) return;
    el.textContent = msg || "";
    el.className = "wiki-status" + (msg ? (ok ? " ok" : " erro") : "");
  }

  // ---- editor ----
  var form = $("#wiki-form");
  if (form) {
    var modo = form.getAttribute("data-modo");
    var slug = form.getAttribute("data-slug");
    var base = form.getAttribute("data-base");
    var corpo = $("#wiki-corpo");
    var previa = $("#wiki-previa");
    var salvando = false;
    var sujo = false;
    var salvo = false;
    form.addEventListener("input", function () { sujo = true; if (previa) previa.setAttribute("data-velha", "1"); });
    window.addEventListener("beforeunload", function (e) {
      if (sujo && !salvo) { e.preventDefault(); e.returnValue = ""; }
    });

    var abas = $$("[data-wiki-aba]", form);
    function aba(qual) {
      abas.forEach(function (b) {
        var on = b.getAttribute("data-wiki-aba") === qual;
        b.classList.toggle("ativa", on);
        b.setAttribute("aria-selected", on ? "true" : "false");
      });
      var ver = qual === "ver";
      corpo.hidden = ver;
      previa.hidden = !ver;
      if (ver) carregarPrevia();
    }
    abas.forEach(function (b) { b.addEventListener("click", function () { aba(b.getAttribute("data-wiki-aba")); }); });

    var pedido = 0;
    function carregarPrevia() {
      var n = ++pedido;
      previa.innerHTML = '<p class="wiki-vazio">' + tx("Carregando a prévia…", "Loading the preview…") + "</p>";
      api("POST", WIKI_API + "/preview", { corpo: corpo.value }).then(function (d) {
        if (n !== pedido) return;
        if (d.html != null) { previa.innerHTML = d.html; previa.removeAttribute("data-velha"); }
        else { previa.textContent = d.erro || tx("Não foi possível gerar a prévia.", "Could not generate the preview."); }
      });
    }

    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (salvando) return;
      var f = form.elements;
      var dados = {
        titulo: f.titulo.value,
        nav: f.nav.value,
        resumo: f.resumo.value,
        corpo: f.corpo.value,
        resumo_edicao: f.resumo_edicao.value,
      };
      if (f.grupo) dados.grupo = f.grupo.value;
      if (f.ordem) dados.ordem = f.ordem.value;
      var url, method;
      if (modo === "nova") { dados.slug = f.slug.value; url = WIKI_API + "/paginas"; method = "POST"; }
      else { dados.base_rev = base; url = WIKI_API + "/paginas/" + encodeURIComponent(slug); method = "PUT"; }
      salvando = true;
      var btn = $("#wiki-salvar");
      btn.disabled = true;
      status("Salvando…", true);
      api(method, url, dados).then(function (d) {
        salvando = false;
        btn.disabled = false;
        if (d.ok) {
          salvo = true;
          status(modo === "nova" ? tx("Página criada.", "Page created.") : "Salvo.", true);
          window.location.href = d.url || (WIKI_BASE + "/");
          return;
        }
        if (d.__status === 409 && d.conflito) {
          status(d.erro || tx("Conflito de edição.", "Edit conflict."), false);
          var a = $("#wiki-status");
          if (a && slug) {
            var l = document.createElement("a");
            l.href = WIKI_BASE + "/" + (slug) + "/editar/";
            l.textContent = tx(" Abrir a versão atual", " Open the current version");
            l.target = "_blank";
            l.rel = "noopener";
            a.appendChild(l);
          }
          return;
        }
        status(d.erro || tx("Não foi possível salvar.", "Could not save."), false);
      });
    });

    // ---- colar, soltar e botão de envio de imagem/vídeo (reusa POST /api/midia)
    function wikiCampo() {
      var b = (document.body.getAttribute("data-wiki-base") || "/wiki").replace(/\/+$/, "");
      var m = b.match(/^\/b\/([^/]+)\/wiki$/);
      if (m) return "b/" + m[1];
      var w = b.match(/^\/w\/([^/]+)$/);
      if (w) return "w/" + w[1];
      return "site";
    }
    function paginaCampo() {
      if (modo === "nova") {
        var s = form.elements.slug;
        return s && s.value ? String(s.value).trim().toLowerCase() : "";
      }
      return slug || "";
    }
    function arquivosDe(dt) {
      if (!dt) return [];
      var out = [], i, f;
      if (dt.files && dt.files.length) {
        for (i = 0; i < dt.files.length; i++) out.push(dt.files[i]);
        return out;
      }
      if (dt.items) {
        for (i = 0; i < dt.items.length; i++) {
          if (dt.items[i].kind === "file") {
            f = dt.items[i].getAsFile();
            if (f) out.push(f);
          }
        }
      }
      return out;
    }
    function tipoDe(file) {
      return window.BDMidia && BDMidia.realType ? BDMidia.realType(file) : "";
    }
    function inserirNoCursor(texto) {
      if (!corpo) return 0;
      var start = corpo.selectionStart, end = corpo.selectionEnd, v = corpo.value;
      if (typeof start !== "number") { start = end = v.length; }
      var before = v.slice(0, start);
      var pad = before.length && !/\n$/.test(before) && start === end ? "\n" : "";
      var ins = pad + texto;
      corpo.value = before + ins + v.slice(end);
      var pos = start + ins.length;
      corpo.selectionStart = corpo.selectionEnd = pos;
      corpo.dispatchEvent(new Event("input", { bubbles: true }));
      return start + pad.length;
    }
    function trocarTrecho(token, novo) {
      if (!corpo) return;
      var v = corpo.value;
      var i = v.indexOf(token);
      if (i < 0) {
        if (novo) inserirNoCursor(novo);
        return;
      }
      corpo.value = v.slice(0, i) + novo + v.slice(i + token.length);
      var pos = i + novo.length;
      corpo.selectionStart = corpo.selectionEnd = pos;
      corpo.dispatchEvent(new Event("input", { bubbles: true }));
    }
    var fila = [];
    var enviando = false;
    function enviarArquivo(file) {
      if (!file) return;
      fila.push(file);
      if (!enviando) processarFila();
    }
    function processarFila() {
      if (enviando || !fila.length) return;
      var file = fila.shift();
      enviando = true;
      var type = tipoDe(file);
      var kind = window.BDMidia && BDMidia.TIPOS ? BDMidia.TIPOS[type] : "";
      var imgMax = (window.BDMidia && BDMidia.IMG_MAX) || 8 * 1024 * 1024;
      var vidMax = (window.BDMidia && BDMidia.VID_MAX) || 50 * 1024 * 1024;
      if (!kind) {
        status(tx("Tipo não aceito. Use JPG, PNG, GIF, WebP, MP4 ou WebM.", "Type not accepted. Use JPG, PNG, GIF, WebP, MP4 or WebM."), false);
        enviando = false;
        processarFila();
        return;
      }
      if (file.size > (kind === "video" ? vidMax : imgMax)) {
        status(kind === "video" ? tx("Vídeo grande demais (máx. 50 MB).", "Video too large (max. 50 MB).") : tx("Imagem grande demais (máx. 8 MB).", "Image too large (max. 8 MB)."), false);
        enviando = false;
        processarFila();
        return;
      }
      if (!window.BDMidia || !BDMidia.makeThumb || !BDMidia.uploadFile) {
        status(tx("Não foi possível enviar o arquivo.", "Could not upload the file."), false);
        enviando = false;
        processarFila();
        return;
      }
      var ph = kind === "video" ? tx("Enviando vídeo…", "Uploading video…") : tx("Enviando imagem…", "Uploading image…");
      var token = ph + "\u2060" + Math.random().toString(16).slice(2, 8) + "\u2060";
      inserirNoCursor(token);
      status(ph, true);
      BDMidia.makeThumb(file, kind)
        .then(function (th) {
          return BDMidia.uploadFile(file, th, { wiki: wikiCampo(), pagina: paginaCampo() });
        })
        .then(function (m) {
          var md = kind === "video" ? "!video[](/m/o/" + m.id + ")" : "![](/m/o/" + m.id + ")";
          trocarTrecho(token, md);
          status(tx("Arquivo inserido.", "File inserted."), true);
        })
        .catch(function (e) {
          trocarTrecho(token, "");
          status((e && e.message) || tx("Não foi possível enviar o arquivo.", "Could not upload the file."), false);
        })
        .then(function () {
          enviando = false;
          processarFila();
        });
    }
    if (corpo) {
      corpo.addEventListener("paste", function (ev) {
        var files = arquivosDe(ev.clipboardData).filter(function (f) { return Boolean(tipoDe(f)); });
        if (!files.length) return;
        ev.preventDefault();
        files.forEach(enviarArquivo);
      });
      corpo.addEventListener("dragover", function (ev) {
        if (!arquivosDe(ev.dataTransfer).length) return;
        ev.preventDefault();
        ev.dataTransfer.dropEffect = "copy";
        corpo.classList.add("wiki-corpo-soltar");
      });
      corpo.addEventListener("dragleave", function () { corpo.classList.remove("wiki-corpo-soltar"); });
      corpo.addEventListener("drop", function (ev) {
        corpo.classList.remove("wiki-corpo-soltar");
        var files = arquivosDe(ev.dataTransfer).filter(function (f) { return Boolean(tipoDe(f)); });
        if (!files.length) return;
        ev.preventDefault();
        files.forEach(enviarArquivo);
      });
    }
    var escolher = $("#wiki-arquivo");
    var btnMidia = $("#wiki-enviar-midia");
    if (btnMidia && escolher) {
      btnMidia.addEventListener("click", function () { escolher.click(); });
      escolher.addEventListener("change", function () {
        var list = escolher.files ? Array.prototype.slice.call(escolher.files) : [];
        escolher.value = "";
        list.forEach(enviarArquivo);
      });
    }
  }

  // ---- ações por clique (reverter, ocultar, apagar, revogar) ----
  document.addEventListener("click", function (ev) {
    var t = ev.target.closest ? ev.target.closest("[data-wiki-reverter],[data-wiki-ocultar],[data-wiki-apagar],[data-wiki-revogar],[data-wiki-trancar]") : null;
    if (!t) return;
    ev.preventDefault();
    var slug = t.getAttribute("data-slug");
    if (t.hasAttribute("data-wiki-reverter")) {
      if (!window.confirm(tx("Reverter a página para esta versão? Isso cria uma nova versão e mantém o histórico.", "Revert the page to this version? This creates a new version and keeps the history."))) return;
      t.disabled = true;
      api("POST", WIKI_API + "/paginas/" + encodeURIComponent(slug) + "/reverter", { rev: t.getAttribute("data-wiki-reverter") }).then(function (d) {
        if (d.ok) { window.location.href = d.url || (WIKI_BASE + "/"); return; }
        t.disabled = false;
        status(d.erro || tx("Não foi possível reverter.", "Could not revert."), false);
      });
    } else if (t.hasAttribute("data-wiki-ocultar")) {
      var ocultar = t.getAttribute("data-wiki-ocultar") === "1";
      if (ocultar && !window.confirm(tx("Ocultar esta página? Só ADMs e editores continuarão a vê-la.", "Hide this page? Only ADMs and editors will still see it."))) return;
      t.disabled = true;
      api("POST", WIKI_API + "/paginas/" + encodeURIComponent(slug) + "/ocultar", { oculta: ocultar }).then(function (d) {
        if (d.ok) { window.location.reload(); return; }
        t.disabled = false;
        window.alert(d.erro || tx("Não foi possível mudar a página.", "Could not change the page."));
      });
    } else if (t.hasAttribute("data-wiki-apagar")) {
      if (!window.confirm(tx("Apagar esta página e todo o histórico dela? Não dá para desfazer.", "Delete this page and all of its history? This cannot be undone."))) return;
      t.disabled = true;
      api("DELETE", WIKI_API + "/paginas/" + encodeURIComponent(slug)).then(function (d) {
        if (d.ok) { window.location.href = WIKI_BASE + "/"; return; }
        t.disabled = false;
        window.alert(d.erro || tx("Não foi possível apagar.", "Could not delete."));
      });
    } else if (t.hasAttribute("data-wiki-trancar")) {
      var trancar = t.getAttribute("data-wiki-trancar") === "1";
      if (trancar && !window.confirm(tx("Trancar esta página? Contas autorizadas deixam de poder editá-la. ADMs continuam podendo.", "Lock this page? Authorized accounts will no longer be able to edit it. ADMs still can."))) return;
      t.disabled = true;
      api("POST", WIKI_API + "/paginas/" + encodeURIComponent(slug) + "/trancar", { trancada: trancar }).then(function (d) {
        if (d.ok) { window.location.reload(); return; }
        t.disabled = false;
        window.alert(d.erro || tx("Não foi possível mudar o trancamento.", "Could not change the lock."));
      });
    } else if (t.hasAttribute("data-wiki-revogar")) {
      var nome = t.getAttribute("data-wiki-revogar");
      if (!window.confirm(tx("Tirar de ", "Revoke ") + nome + tx(" a permissão de editar a wiki?", "'s permission to edit the wiki?"))) return;
      t.disabled = true;
      api("DELETE", "/api/wiki/editores/" + encodeURIComponent(nome)).then(function (d) {
        if (d.ok) { removerItem(nome); status(tx("Autorização de ", "Authorization for ") + nome + tx(" retirada.", " revoked."), true); return; }
        t.disabled = false;
        status(d.erro || tx("Não foi possível revogar.", "Could not revoke."), false);
      });
    }
  });

  // ---- editores autorizados ----
  var lista = $("#wiki-editores-lista");
  function removerItem(nome) {
    $$("li[data-editor]", lista).forEach(function (li) { if (li.getAttribute("data-editor") === nome) li.remove(); });
    if (!lista.querySelector("li[data-editor]") && !lista.querySelector("[data-vazio]")) {
      var li = document.createElement("li");
      li.className = "wiki-vazio";
      li.setAttribute("data-vazio", "");
      li.textContent = tx("Nenhuma conta autorizada além dos ADMs.", "No authorized accounts besides the ADMs.");
      lista.appendChild(li);
    }
  }
  function adicionarItem(nome) {
    var vazio = lista.querySelector("[data-vazio]");
    if (vazio) vazio.remove();
    var li = document.createElement("li");
    li.setAttribute("data-editor", nome);
    var a = document.createElement("span");
    a.className = "wiki-editor-nome";
    var link = document.createElement("a");
    link.href = "/@" + encodeURIComponent(nome);
    link.textContent = ">>" + nome;
    a.appendChild(link);
    var info = document.createElement("span");
    info.className = "wiki-editor-info";
    info.textContent = "autorizado agora";
    var b = document.createElement("button");
    b.type = "button";
    b.className = "wiki-btn perigo";
    b.setAttribute("data-wiki-revogar", nome);
    b.textContent = "Revogar";
    li.appendChild(a); li.appendChild(info); li.appendChild(b);
    lista.insertBefore(li, lista.firstChild);
  }
  var fe = $("#wiki-editores-form");
  if (fe) {
    fe.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var campo = fe.elements.usuario;
      var btn = fe.querySelector("button[type=submit]");
      btn.disabled = true;
      api("POST", "/api/wiki/editores", { usuario: campo.value }).then(function (d) {
        btn.disabled = false;
        if (d.ok) { adicionarItem(d.username); campo.value = ""; status(d.username + tx(" agora pode editar a wiki.", " can now edit the wiki."), true); return; }
        status(d.erro || tx("Não foi possível autorizar.", "Could not authorize."), false);
      });
    });
  }
})();
