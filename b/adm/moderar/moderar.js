(function () {
  "use strict";
  function isEn() { return document.documentElement.getAttribute("data-lang") === "en" || (window.BDI18n && BDI18n.lang && BDI18n.lang() === "en"); }
  function tx(pt, en) { return isEn() ? en : pt; }
  function anonName() { return (window.BDI18n && BDI18n.anonName) ? BDI18n.anonName() : (isEn() ? "anonymous" : "anônimo"); }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    var key, val, i, child;
    attrs = attrs || {};
    for (key in attrs) {
      if (!Object.prototype.hasOwnProperty.call(attrs, key)) continue;
      val = attrs[key];
      if (val == null) continue;
      if (key === "class") node.className = val;
      else if (key.slice(0, 2) === "on" && typeof val === "function") {
        node.addEventListener(key.slice(2).toLowerCase(), val);
      } else if (key === "disabled") node.disabled = !!val;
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

  function setStatus(node, text, kind) {
    node.textContent = text || "";
    node.className = "mod-status" + (kind ? " " + kind : "");
  }

  // tx("banir conexão", "ban connection") em itens sem conta (o servidor só manda item.conexao para quem modera aquele item).
  function modBan(tipo, it) {
    if (!it.conexao || !window.BDAccount || !window.BDAccount.banButton) return null;
    var b = window.BDAccount.banButton(tipo, it.id, it.conexao);
    b.className = "mod-btn secondary bd-ban-btn";
    var wrap = el("span", { class: "mod-conexao" }, el("span", { class: "mod-conexao-label" }, it.conexao.rotulo), b);
    return wrap;
  }
  document.addEventListener("bd-conexao-banida", function (ev) {
    if (window.BDModConexoes) window.BDModConexoes.load();
    if (ev.detail && ev.detail.ocultou) { loadList(); loadPosts(); }
  });

  function loc() { return (window.BDI18n && BDI18n.locale && BDI18n.locale()) || (isEn() ? "en-US" : "pt-BR"); }
  function fmtTime(iso) {
    if (window.BDAccount && window.BDAccount.localTimeNode) {
      var n = window.BDAccount.localTimeNode(iso);
      return n && n.textContent != null ? n.textContent : (iso || "");
    }
    try {
      return new Date(iso).toLocaleString(loc());
    } catch (e) {
      return iso || "";
    }
  }

  var listRoot = document.getElementById("mod-list");
  var loginStatus = document.getElementById("mod-login-status");
  var listStatus = document.getElementById("mod-list-status");

  function loadList() {
    setStatus(listStatus, tx("Carregando…", "Loading…"));
    fetch("/api/moderation/comments?limit=100", {
      credentials: "same-origin",
      headers: { Accept: "application/json" },
    })
      .then(function (res) {
        return res.json().then(function (data) {
          return { res: res, data: data };
        });
      })
      .then(function (out) {
        if (out.res.status === 401 || out.res.status === 403) {
          document.body.classList.remove("mod-in");
          setStatus(loginStatus, tx("Entre novamente.", "Sign in again."), "erro");
          return;
        }
        if (!out.res.ok) {
          setStatus(listStatus, out.data && out.data.erro ? out.data.erro : tx("Falha ao listar.", "Failed to list."), "erro");
          return;
        }
        while (listRoot.firstChild) listRoot.removeChild(listRoot.firstChild);
        var items = out.data.comentarios || [];
        if (!items.length) {
          listRoot.appendChild(el("p", { class: "mod-empty" }, tx("Nenhum comentário ainda.", "No comments yet.")));
          setStatus(listStatus, tx("0 comentário(s).", "0 comment(s)."));
          return;
        }
        items.forEach(function (c) {
          var hideBtn = el(
            "button",
            { type: "button", class: "mod-btn secondary" },
            c.hidden ? "Mostrar" : tx("Ocultar", "Hide")
          );
          var delBtn = el("button", { type: "button", class: "mod-btn danger" }, tx("Apagar", "Delete"));
          hideBtn.addEventListener("click", function () {
            fetch("/api/moderation/comments/" + encodeURIComponent(c.id), {
              method: "PATCH",
              credentials: "same-origin",
              headers: { "Content-Type": "application/json", Accept: "application/json" },
              body: JSON.stringify({ hidden: !c.hidden }),
            }).then(function (res) {
              if (res.ok) loadList();
              else setStatus(listStatus, tx("Não foi possível atualizar.", "Could not update."), "erro");
            });
          });
          delBtn.addEventListener("click", function () {
            if (!confirm(tx("Apagar este comentário de vez? As respostas dele também serão apagadas.", "Permanently delete this comment? Its replies will also be deleted."))) return;
            fetch("/api/moderation/comments/" + encodeURIComponent(c.id), {
              method: "DELETE",
              credentials: "same-origin",
              headers: { Accept: "application/json" },
            }).then(function (res) {
              if (res.ok) loadList();
              else setStatus(listStatus, tx("Não foi possível apagar.", "Could not delete."), "erro");
            });
          });
          listRoot.appendChild(
            el(
              "article",
              { class: "mod-item" },
              el(
                "p",
                { class: "mod-meta" },
                (c.usuario && c.usuario.username && window.BDAccount)
                  ? (c.anonimo && window.BDAccount.appendAnonExtras ? window.BDAccount.appendAnonExtras(el("span", { class: "bd-anon-author" }, window.BDAccount.userLink(c.usuario)), c) : window.BDAccount.userLink(c.usuario))
                  : el("span", { class: "mod-name" }, c.name || anonName()),
                " · ",
                el("span", { class: "mod-page" }, c.page || ""),
                " · ",
                fmtTime(c.created_at),
                c.parent_id ? tx(" · resposta", " · reply") : null,
                c.hidden ? el("span", { class: "mod-hidden-flag" }, "oculto") : null,
                c.excluido_pelo_autor ? el("span", { class: "mod-hidden-flag" }, tx("excluído pelo autor", "deleted by the author")) : null,
                c.fixado ? el("span", { class: "mod-hidden-flag mod-fixado-flag" }, "fixado") : null
              ),
              el("p", { class: "mod-body" }, c.excluido_pelo_autor ? tx("[comentário excluído pelo autor — a casca fica por causa das respostas]", "[comment deleted by the author — the shell remains because of the replies]") : (c.body || "")),
              el("div", { class: "mod-actions" }, hideBtn, delBtn, modBan("comentario", c))
            )
          );
        });
        setStatus(listStatus, items.length + tx(" comentário(s).", " comment(s)."));
      })
      .catch(function () {
        setStatus(listStatus, tx("Falha de rede.", "Network failure."), "erro");
      });
  }



  var resRoot = document.getElementById("mod-res-list");
  var resStatus = document.getElementById("mod-res-status");

  var bulkBtn = document.getElementById("mod-res-limpar");
  function updateBulk(n) {
    if (!bulkBtn) return;
    bulkBtn.hidden = !n;
    bulkBtn.disabled = false;
    bulkBtn.dataset.n = String(n);
    bulkBtn.textContent = tx("Excluir expirados (", "Delete expired (") + n + ")";
  }
  if (bulkBtn) {
    bulkBtn.addEventListener("click", function () {
      var n = Number(bulkBtn.dataset.n || 0);
      if (!n) return;
      if (!confirm(tx("Excluir ", "Delete ") + n + (n === 1 ? tx(" reserva expirada", " expired reservation") : tx(" reservas expiradas", " expired reservations")) + tx("? Reservas pagas, reivindicadas ou pendentes no prazo não são afetadas.", "? Paid, claimed or still-pending reservations are not affected."))) return;
      bulkBtn.disabled = true;
      fetch("/api/moderation/reservas?expired=1", { method: "DELETE", credentials: "same-origin", headers: { Accept: "application/json" } })
        .then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (d) {
            if (!res.ok) { bulkBtn.disabled = false; setStatus(resStatus, (d && d.erro) || tx("Não foi possível excluir.", "Could not delete."), "erro"); return; }
            loadReservas();
          });
        })
        .catch(function () { bulkBtn.disabled = false; setStatus(resStatus, tx("Falha de rede.", "Network failure."), "erro"); });
    });
  }

  function loadReservas() {
    if (!resRoot) return;
    setStatus(resStatus, tx("Carregando reservas…", "Loading reservations…"));
    fetch("/api/moderation/reservas", {
      credentials: "same-origin",
      headers: { Accept: "application/json" },
    })
      .then(function (res) {
        return res.json().then(function (data) { return { res: res, data: data }; });
      })
      .then(function (out) {
        if (!out.res.ok) {
          setStatus(resStatus, out.data && out.data.erro ? out.data.erro : tx("Falha ao listar reservas.", "Failed to list reservations."), "erro");
          return;
        }
        while (resRoot.firstChild) resRoot.removeChild(resRoot.firstChild);
        var items = out.data.reservas || [];
        if (!items.length) {
          resRoot.appendChild(el("p", { class: "mod-empty" }, tx("Nenhuma reserva ainda.", "No reservations yet.")));
          setStatus(resStatus, tx("0 reserva(s).", "0 reservation(s)."));
          updateBulk(0);
          return;
        }
        var table = el("table", { class: "mod-res-table" });
        var thead = el("thead", null, el("tr", null,
          el("th", null, tx("Nome", "Name")),
          el("th", null, tx("Estado", "Status")),
          el("th", null, tx("Nº", "No.")),
          el("th", null, tx("E-mail", "Email")),
          el("th", null, tx("Criada", "Created")),
          el("th", null, tx("Pagamento", "Payment")),
          el("th", null, "")
        ));
        var tbody = el("tbody");
        items.forEach(function (r) {
          var payBtn = null;
          if (r.status === "pending" || r.status === "expired") {
            payBtn = el("button", { type: "button", class: "mod-btn secondary" }, tx("Marcar como paga", "Mark as paid"));
            payBtn.addEventListener("click", function () {
              if (!confirm(tx("Confirmar manualmente o pagamento de >>", "Manually confirm payment for >>") + r.username + "?")) return;
              fetch("/api/moderation/reservas/" + encodeURIComponent(r.id), {
                method: "POST",
                credentials: "same-origin",
                headers: { "Content-Type": "application/json", Accept: "application/json" },
                body: JSON.stringify({ acao: "pagar" }),
              }).then(function (res) {
                if (res.ok) loadReservas();
                else setStatus(resStatus, tx("Não foi possível atualizar a reserva.", "Could not update the reservation."), "erro");
              });
            });
          }
          var delBtn = null;
          if (r.status === "expired") {
            delBtn = el("button", { type: "button", class: "mod-btn danger mod-btn-sm mod-res-del", "data-id": r.id }, tx("Excluir", "Delete"));
            delBtn.addEventListener("click", function () {
              delBtn.disabled = true;
              fetch("/api/moderation/reservas/" + encodeURIComponent(r.id), {
                method: "DELETE",
                credentials: "same-origin",
                headers: { Accept: "application/json" },
              }).then(function (res) {
                return res.json().catch(function () { return {}; }).then(function (d) {
                  if (res.ok) loadReservas();
                  else { delBtn.disabled = false; setStatus(resStatus, (d && d.erro) || tx("Não foi possível excluir a reserva.", "Could not delete the reservation."), "erro"); }
                });
              }).catch(function () { delBtn.disabled = false; setStatus(resStatus, tx("Falha de rede.", "Network failure."), "erro"); });
            });
          }
          tbody.appendChild(el("tr", null,
            el("td", { class: "mod-res-nome" }, ">>" + (r.username || "")),
            el("td", { class: "mod-res-estado" }, el("span", { class: "mod-res-status " + (r.status || "") }, r.status || "")),
            el("td", { "data-label": tx("Nº", "No."), class: r.primordial_n != null ? null : "mod-res-vazio" }, r.primordial_n != null ? "#" + r.primordial_n : "—"),
            el("td", { "data-label": tx("E-mail", "Email"), class: r.email ? null : "mod-res-vazio" }, r.email || "—"),
            el("td", { "data-label": tx("Criada", "Created") }, fmtTime(r.created_at)),
            el("td", { "data-label": tx("Pagamento", "Payment"), class: r.paid_at ? null : "mod-res-vazio" }, r.paid_at ? fmtTime(r.paid_at) : "—"),
            el("td", { class: "mod-res-acoes" + (payBtn || delBtn ? "" : " mod-res-vazio") }, payBtn, delBtn)
          ));
        });
        table.appendChild(thead);
        table.appendChild(tbody);
        resRoot.appendChild(el("div", { class: "mod-table-scroll" }, table));
        setStatus(resStatus, items.length + tx(" reserva(s).", " reservation(s)."));
        updateBulk(items.filter(function (r) { return r.status === "expired"; }).length);
      })
      .catch(function () {
        setStatus(resStatus, tx("Falha de rede ao listar reservas.", "Network failure while listing reservations."), "erro");
      });
  }

  document.getElementById("mod-login-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var input = document.getElementById("mod-password");
    var password = input.value;
    input.value = "";
    setStatus(loginStatus, "Verificando…");
    fetch("/api/moderation/login", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ password: password }),
    })
      .then(function (res) {
        return res.json().then(function (data) {
          return { res: res, data: data };
        });
      })
      .then(function (out) {
        if (!out.res.ok) {
          setStatus(loginStatus, out.data && out.data.erro ? out.data.erro : tx("Não autorizado.", "Not authorized."), "erro");
          return;
        }
        setStatus(loginStatus, "");
        initPanel();
      })
      .catch(function () {
        setStatus(loginStatus, tx("Falha de rede.", "Network failure."), "erro");
      });
  });

  document.getElementById("mod-logout").addEventListener("click", function () {
    fetch("/api/moderation/logout", { method: "POST", credentials: "same-origin" }).finally(function () {
      window.location.reload();
    });
  });

  /* ---------- ADMs (sessão de conta ou senha) ---------- */
  var adminState = null;

  function api(method, url, body) {
    var opts = { method: method, credentials: "same-origin", headers: { Accept: "application/json" } };
    if (body) {
      opts.headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(body);
    }
    return fetch(url, opts).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        return { res: res, data: data || {} };
      });
    });
  }

  function clearNode(n) {
    while (n && n.firstChild) n.removeChild(n.firstChild);
  }

  function admUser(u) {
    return window.BDAccount ? window.BDAccount.userLink(u) : el("span", { class: "mod-name" }, ">>" + u.username);
  }

  function renderSiteAdmins(list) {
    var ul = document.getElementById("mod-site-list");
    var st = document.getElementById("mod-site-status");
    clearNode(ul);
    (list || []).forEach(function (u) {
      var rm = null;
      if (!u.fundador) {
        rm = el("button", { type: "button", class: "mod-btn secondary mod-btn-sm" }, tx("Remover", "Remove"));
        rm.addEventListener("click", function () {
          if (!confirm(tx("Remover >>", "Remove >>") + u.username + tx(" dos ADMs do site?", " from the site ADMs?"))) return;
          api("DELETE", "/api/adms/site", { username: u.username }).then(function (out) {
            if (!out.res.ok) return setStatus(st, out.data.erro || tx("Não foi possível remover.", "Could not remove."), "erro");
            setStatus(st, ">>" + u.username + tx(" removido.", " removed."), "ok");
            refreshAdmins();
          });
        });
      }
      ul.appendChild(el("li", null, admUser(u), u.fundador ? el("span", { class: "mod-tag" }, "fundador") : null, rm));
    });
    if (!(list || []).length) ul.appendChild(el("li", { class: "mod-empty" }, tx("Nenhum ADM do site.", "No site ADMs.")));
  }

  function renderCommAdmins() {
    var sel = document.getElementById("mod-comm-select");
    var ul = document.getElementById("mod-comm-list");
    var st = document.getElementById("mod-comm-status");
    clearNode(ul);
    if (!adminState) return;
    var slug = sel.value;
    var list = (adminState.adms_comunidades || {})[slug] || [];
    list.forEach(function (u) {
      var rm = el("button", { type: "button", class: "mod-btn secondary mod-btn-sm" }, tx("Remover", "Remove"));
      rm.addEventListener("click", function () {
        if (!confirm(tx("Remover >>", "Remove >>") + u.username + tx(" dos ADMs de b/", " from the ADMs of b/") + slug + "?")) return;
        api("DELETE", "/api/adms/comunidade", { slug: slug, username: u.username }).then(function (out) {
          if (!out.res.ok) return setStatus(st, out.data.erro || tx("Não foi possível remover.", "Could not remove."), "erro");
          setStatus(st, ">>" + u.username + tx(" removido de b/", " removed from b/") + slug + ".", "ok");
          refreshAdmins();
        });
      });
      ul.appendChild(el("li", null, admUser(u), rm));
    });
    if (!list.length) ul.appendChild(el("li", { class: "mod-empty" }, tx("Nenhum ADM em b/", "No ADMs in b/") + slug + "."));
  }

  function fillCommSelect() {
    var sel = document.getElementById("mod-comm-select");
    var prev = sel.value;
    clearNode(sel);
    (adminState.comunidades || []).forEach(function (c) {
      sel.appendChild(el("option", { value: c.slug }, "b/" + c.slug));
    });
    if (prev) sel.value = prev;
    if (!sel.value && sel.options.length) sel.value = sel.options[0].value;
    renderCommAdmins();
  }

  function refreshAdmins() {
    return api("GET", "/api/adms").then(function (out) {
      if (!out.res.ok || !out.data.autorizado) return out;
      adminState = out.data;
      if (adminState.voce && adminState.voce.is_site_admin) {
        renderSiteAdmins(adminState.adms_site);
        fillCommSelect();
      }
      return out;
    });
  }

  function initPanel() {
    refreshAdmins().then(function (out) {
      if (!out.res.ok || !out.data.autorizado) {
        document.body.classList.remove("mod-in");
        if (out.data && out.data.motivo === "sem_permissao") {
          setStatus(loginStatus, tx("Sua conta não é ADM do site nem de nenhuma /b/.", "Your account is not a site ADM or a /b/ ADM."), "erro");
        }
        return;
      }
      var v = adminState.voce || {};
      document.body.classList.add("mod-in");
      document.body.classList.toggle("mod-site", !!v.is_site_admin);
      document.getElementById("mod-logout").hidden = !v.via_token;
      var who = document.getElementById("mod-whoami");
      clearNode(who);
      who.appendChild(document.createTextNode(v.username ? tx("Você: ", "You: ") : tx("Você entrou com a senha de administração · ", "You signed in with the administration password · ")));
      if (v.username) {
        who.appendChild(el("a", { class: "user-mention", href: "/@" + v.username }, ">>" + v.username));
        who.appendChild(document.createTextNode(" · "));
      }
      who.appendChild(el("strong", null, v.is_site_admin
        ? tx("ADM do site", "Site ADM")
        : tx("ADM de ", "ADM of ") + (v.comunidades || []).map(function (s) { return "b/" + s; }).join(", ")));
      var lead = document.getElementById("mod-comments-lead");
      if (lead && !v.is_site_admin) {
        lead.textContent = tx("Comentários das comunidades que você modera: ", "Comments from the communities you moderate: ") + (v.comunidades || []).map(function (s) { return "b/" + s; }).join(", ") + ".";
      }
      loadList();
      loadPosts();
      if (window.BDModConexoes) window.BDModConexoes.load();
      if (v.is_site_admin) loadReservas();
      if (v.is_site_admin && window.BDModConvites) window.BDModConvites.init();
      if (v.is_site_admin && window.BDModAscii) window.BDModAscii.init();
    });
  }

  document.getElementById("mod-comm-select").addEventListener("change", renderCommAdmins);

  document.getElementById("mod-site-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var input = document.getElementById("mod-site-user");
    var st = document.getElementById("mod-site-status");
    setStatus(st, "Adicionando…");
    api("POST", "/api/adms/site", { username: input.value }).then(function (out) {
      if (!out.res.ok) return setStatus(st, out.data.erro || tx("Não foi possível adicionar.", "Could not add."), "erro");
      setStatus(st, tx("ADM do site adicionado.", "Site ADM added."), "ok");
      input.value = "";
      refreshAdmins();
    });
  });

  document.getElementById("mod-comm-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var input = document.getElementById("mod-comm-user");
    var st = document.getElementById("mod-comm-status");
    var slug = document.getElementById("mod-comm-select").value;
    setStatus(st, "Adicionando…");
    api("POST", "/api/adms/comunidade", { slug: slug, username: input.value }).then(function (out) {
      if (!out.res.ok) return setStatus(st, out.data.erro || tx("Não foi possível adicionar.", "Could not add."), "erro");
      setStatus(st, tx("ADM adicionado em b/", "ADM added to b/") + slug + ".", "ok");
      input.value = "";
      refreshAdmins();
    });
  });

  document.getElementById("mod-criar-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var form = ev.target;
    var st = document.getElementById("mod-criar-status");
    var fd = new FormData(form);
    setStatus(st, "Criando…");
    api("POST", "/api/comunidades", {
      slug: String(fd.get("slug") || "").trim().toLowerCase(),
      name: String(fd.get("name") || "").trim(),
      description: String(fd.get("description") || "").trim(),
    }).then(function (out) {
      if (!out.res.ok) return setStatus(st, out.data.erro || tx("Não foi possível criar.", "Could not create."), "erro");
      var c = out.data.comunidade;
      form.reset();
      clearNode(st);
      st.className = "mod-status ok";
      st.appendChild(document.createTextNode(tx("Comunidade criada: ", "Community created: ")));
      st.appendChild(el("a", { href: c.href }, "b/" + c.slug));
      refreshAdmins();
    });
  });

  initPanel();

  var postsRoot = document.getElementById("mod-posts-list");
  var postsStatus = document.getElementById("mod-posts-status");

  function loadPosts() {
    if (!postsRoot || !postsStatus) return;
    setStatus(postsStatus, tx("Carregando…", "Loading…"));
    fetch("/api/moderation/posts?limit=100", {
      credentials: "same-origin",
      headers: { Accept: "application/json" },
    })
      .then(function (res) {
        return res.json().then(function (data) {
          return { res: res, data: data };
        });
      })
      .then(function (out) {
        if (out.res.status === 401 || out.res.status === 403) return;
        if (!out.res.ok) {
          setStatus(postsStatus, out.data && out.data.erro ? out.data.erro : tx("Falha ao listar postagens.", "Failed to list posts."), "erro");
          return;
        }
        while (postsRoot.firstChild) postsRoot.removeChild(postsRoot.firstChild);
        var items = out.data.postagens || [];
        if (!items.length) {
          postsRoot.appendChild(el("p", { class: "mod-empty" }, tx("Nenhuma postagem ainda.", "No posts yet.")));
          setStatus(postsStatus, tx("0 postagens.", "0 posts."));
          return;
        }
        items.forEach(function (p) {
          var hideBtn = el(
            "button",
            { type: "button", class: "mod-btn secondary" },
            p.hidden ? "Mostrar" : tx("Ocultar", "Hide")
          );
          var delBtn = el("button", { type: "button", class: "mod-btn danger" }, tx("Apagar", "Delete"));
          hideBtn.addEventListener("click", function () {
            fetch("/api/moderation/posts/" + encodeURIComponent(p.id), {
              method: "PATCH",
              credentials: "same-origin",
              headers: { "Content-Type": "application/json", Accept: "application/json" },
              body: JSON.stringify({ hidden: !p.hidden }),
            }).then(function (res) {
              if (res.ok) loadPosts();
            });
          });
          delBtn.addEventListener("click", function () {
            if (!confirm(tx("Apagar esta postagem e os comentários dela?", "Delete this post and its comments?"))) return;
            fetch("/api/moderation/posts/" + encodeURIComponent(p.id), {
              method: "DELETE",
              credentials: "same-origin",
              headers: { Accept: "application/json" },
            }).then(function (res) {
              if (res.ok) loadPosts();
            });
          });
          postsRoot.appendChild(
            el(
              "div",
              { class: "mod-item" },
              el(
                "p",
                { class: "mod-meta" },
                p.anonimo && !p.excluida_pelo_autor && window.BDAccount && window.BDAccount.appendAnonExtras ? window.BDAccount.appendAnonExtras(el("span", { class: "mod-name bd-anon-author" }, ">>" + anonName()), p) : el("span", { class: "mod-name" }, p.excluida_pelo_autor ? tx("[excluída]", "[deleted]") : (p.name || anonName())),
                " · ",
                el("a", { class: "mod-page", href: p.url || ("/b/" + p.community + "/p/" + p.id) }, "b/" + p.community),
                " · ",
                fmtTime(p.created_at),
                p.hidden ? el("span", { class: "mod-hidden-flag" }, "oculta") : null,
                p.excluida_pelo_autor ? el("span", { class: "mod-hidden-flag" }, tx("excluída pelo autor", "deleted by the author")) : null,
                p.fixado ? el("span", { class: "mod-hidden-flag mod-fixado-flag" }, "fixado") : null
              ),
              el("p", { class: "mod-body" }, p.excluida_pelo_autor ? tx("[postagem excluída pelo autor — os comentários continuam legíveis]", "[post deleted by the author — the comments remain readable]") : (p.title || "")),
              p.body ? el("p", { class: "mod-body" }, p.body) : null,
              el("div", { class: "mod-actions" }, hideBtn, delBtn, modBan("postagem", p))
            )
          );
        });
        setStatus(postsStatus, items.length + (items.length === 1 ? tx(" postagem.", " post.") : tx(" postagens.", " posts.")));
      })
      .catch(function () {
        setStatus(postsStatus, tx("Falha de rede ao carregar postagens.", "Network failure while loading posts."), "erro");
      });
  }
})();
