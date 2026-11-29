(function () {
  var form = document.getElementById("redefinir-senha-form");
  var status = document.getElementById("redefinir-senha-status");
  var lead = document.getElementById("redefinir-senha-lead");
  var conta = document.getElementById("redefinir-senha-conta");
  if (!form) return;

  function setMsg(text, kind) {
    if (!status) return;
    status.textContent = text || "";
    status.className = "auth-status" + (kind ? " " + kind : "");
  }

  var params = new URLSearchParams(location.search);
  var token = (params.get("token") || "").trim();
  if (!token) {
    form.hidden = true;
    setMsg("Este link é inválido. Peça um novo à administração.", "erro");
    return;
  }

  fetch("/api/auth/redefinir-senha?token=" + encodeURIComponent(token), {
    credentials: "same-origin",
    headers: { Accept: "application/json" },
  })
    .then(function (res) {
      return res.json().then(function (data) { return { res: res, data: data }; });
    })
    .then(function (out) {
      if (!out.res.ok) {
        form.hidden = true;
        setMsg((out.data && out.data.erro) || "Este link é inválido ou expirou.", "erro");
        return;
      }
      form.hidden = false;
      var nome = out.data.usuario && out.data.usuario.username;
      if (nome && conta) conta.textContent = "Conta: >>" + nome;
      if (lead) lead.textContent = "Defina uma nova senha. O link vale por 1 hora e só pode ser usado uma vez.";
      var first = document.getElementById("nova-senha");
      if (first) first.focus();
    })
    .catch(function () {
      form.hidden = true;
      setMsg("Não foi possível conferir o link. Tente de novo.", "erro");
    });

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var pw = document.getElementById("nova-senha").value;
    var pw2 = document.getElementById("confirmar-senha").value;
    setMsg("");
    if (pw !== pw2) {
      setMsg("As senhas não coincidem.", "erro");
      return;
    }
    if (pw.length < 8) {
      setMsg("A senha deve ter pelo menos 8 caracteres.", "erro");
      return;
    }
    var btn = document.getElementById("redefinir-senha-btn");
    if (btn) btn.disabled = true;
    fetch("/api/auth/redefinir-senha", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        token: token,
        password: pw,
        password2: pw2,
        website: form.website ? form.website.value : "",
      }),
    })
      .then(function (res) {
        return res.json().then(function (data) { return { res: res, data: data }; });
      })
      .then(function (out) {
        if (!out.res.ok) {
          setMsg((out.data && out.data.erro) || "Não foi possível salvar a senha.", "erro");
          return;
        }
        form.hidden = true;
        setMsg("Senha redefinida. Entre com a nova senha.", "ok");
        setTimeout(function () { location.href = "/entrar"; }, 1200);
      })
      .catch(function () { setMsg("Falha de rede. Tente de novo.", "erro"); })
      .then(function () { if (btn) btn.disabled = false; });
  });
})();
