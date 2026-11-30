(function () {
  "use strict";
  function isEn() { return window.BDI18n && BDI18n.lang && BDI18n.lang() === "en"; }
  function tx(pt, en) { return isEn() ? en : pt; }
  function loc() { return (window.BDI18n && BDI18n.locale && BDI18n.locale()) || "pt-BR"; }

  var status = document.getElementById("retorno-status");
  var lead = document.getElementById("retorno-lead");
  var details = document.getElementById("retorno-detalhes");
  var form = document.getElementById("claim-pw-form");
  var linkBox = document.getElementById("claim-link-box");
  var claimLink = document.getElementById("claim-link");
  var params = new URLSearchParams(location.search);
  var rid = params.get("rid") || "";
  var token = params.get("t") || "";
  var preferenceId = params.get("preference_id") || "";
  var timer = null;
  var current = null;

  function setMsg(node, text, kind) {
    node.textContent = text || "";
    node.className = "auth-status" + (kind ? " " + kind : "");
  }

  function el(tag, attrs) {
    return window.BDAccount ? window.BDAccount.el.apply(null, arguments) : document.createElement(tag);
  }

  function showDetails(res) {
    while (details.firstChild) details.removeChild(details.firstChild);
    if (!res) return;
    var p = document.createElement("p");
    p.className = "retorno-nome";
    p.appendChild(document.createTextNode("Nome: "));
    var strong = document.createElement("strong");
    strong.textContent = ">>" + res.username;
    p.appendChild(strong);
    if (res.primordial_n != null) {
      p.appendChild(document.createTextNode(" · primordial #" + res.primordial_n));
    }
    details.appendChild(p);
  }

  function showClaimLink(url) {
    if (!url) {
      linkBox.hidden = true;
      return;
    }
    var abs = new URL(url, location.origin).href;
    claimLink.href = abs;
    claimLink.textContent = abs;
    linkBox.hidden = false;
  }

  function apply(data) {
    current = data && data.reserva;
    if (!current) {
      setMsg(status, (data && data.erro) || tx("Reserva não encontrada.", "Reservation not found."), "erro");
      return;
    }
    showDetails(current);
    var st = current.status;
    if (st === "paid") {
      setMsg(status, tx("Pagamento confirmado. Defina uma senha para criar a conta >>", "Payment confirmed. Set a password to create the account >>") + current.username + ".", "ok");
      lead.textContent = tx("A reserva foi paga. Crie a senha e entre no basedisso com o seu nome primordial.", "The reservation is paid. Create a password and sign in to basediss with your primordial name.");
      form.hidden = false;
      showClaimLink(data.sua ? current.claim_url : null);
      if (timer) clearInterval(timer);
      return;
    }
    if (st === "claimed") {
      setMsg(status, tx("Esta reserva já foi reivindicada. Entre com a sua senha.", "This reservation has already been claimed. Sign in with your password."), "ok");
      form.hidden = true;
      linkBox.hidden = true;
      if (timer) clearInterval(timer);
      return;
    }
    if (st === "expired") {
      setMsg(status, tx("A reserva expirou antes do pagamento. Você pode tentar de novo em /cadastro.", "The reservation expired before payment. You can try again at /cadastro."), "erro");
      form.hidden = true;
      linkBox.hidden = true;
      if (timer) clearInterval(timer);
      return;
    }
    setMsg(status, tx("Aguardando a confirmação do pagamento… isso pode levar alguns instantes.", "Waiting for payment confirmation… this may take a few moments."), "");
    form.hidden = true;
    showClaimLink(null);
  }

  function poll() {
    var q = new URLSearchParams();
    if (rid) q.set("rid", rid);
    if (token) q.set("t", token);
    if (preferenceId) q.set("preference_id", preferenceId);
    fetch("/api/reservas/minha?" + q.toString(), {
      credentials: "same-origin",
      headers: { Accept: "application/json" },
    })
      .then(function (res) {
        return res.json().then(function (data) { return { res: res, data: data }; });
      })
      .then(function (out) {
        if (!out.res.ok) {
          setMsg(status, out.data && out.data.erro ? out.data.erro : tx("Não foi possível consultar a reserva.", "Could not look up the reservation."), "erro");
          return;
        }
        apply(out.data);
      })
      .catch(function () {
        setMsg(status, "Falha de rede ao consultar a reserva.", "erro");
      });
  }

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var pw = document.getElementById("claim-pw").value;
    var pw2 = document.getElementById("claim-pw2").value;
    var st = document.getElementById("claim-pw-status");
    setMsg(st, "");
    if (pw !== pw2) {
      setMsg(st, tx("As senhas não coincidem.", "The passwords do not match."), "erro");
      return;
    }
    var aceite = document.getElementById("aceite-termos-claim");
    if (aceite && !aceite.checked) {
      setMsg(st, tx("É preciso aceitar os Termos de Uso e a Política de Privacidade.", "You must accept the Terms of Use and the Privacy Policy."), "erro");
      aceite.focus();
      return;
    }
    var btn = form.querySelector(".auth-submit");
    btn.disabled = true;
    fetch("/api/reservas/claim", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        password: pw,
        token: token || undefined,
        rid: (current && current.id) || rid || undefined,
        aceite: !!(aceite && aceite.checked),
      }),
    })
      .then(function (res) {
        return res.json().then(function (data) { return { res: res, data: data }; });
      })
      .then(function (out) {
        if (!out.res.ok) {
          setMsg(st, out.data && out.data.erro ? out.data.erro : tx("Não foi possível criar a conta.", "Could not create the account."), "erro");
          return;
        }
        var name = out.data.usuario && out.data.usuario.username;
        location.href = name ? "/@" + name : "/";
      })
      .catch(function () { setMsg(st, "Falha de rede. Tente de novo.", "erro"); })
      .then(function () { btn.disabled = false; });
  });

  document.getElementById("copy-claim-link").addEventListener("click", function () {
    var href = claimLink.href;
    if (navigator.clipboard && href) {
      navigator.clipboard.writeText(href).then(function () {
        document.getElementById("copy-claim-link").textContent = "Link copiado";
      }).catch(function () {});
    }
  });

  poll();
  timer = setInterval(poll, 2500);
})();
