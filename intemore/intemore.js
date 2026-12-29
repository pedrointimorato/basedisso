(function () {
  var printBtn = document.getElementById("imprimir");
  if (printBtn) {
    printBtn.addEventListener("click", function () {
      window.print();
    });
  }

  var capaBtn = document.getElementById("btn-capa");
  var menu = document.getElementById("menu-capa");
  var palco = document.getElementById("palco");
  var hoverTimer = 0;
  var menuOrigem = "";

  function paginas() {
    return Array.prototype.slice.call((palco || document).querySelectorAll(".folha"));
  }

  function tituloPagina(folha, indice) {
    var heading = folha.querySelector(".manchete h2, .principal-cab h2, h2, h3");
    var texto = heading ? String(heading.textContent || "").replace(/\s+/g, " ").trim() : "";
    return texto ? "Página " + indice + " · " + texto : "Página " + indice;
  }

  function mostrarPagina(n) {
    var lista = paginas();
    lista.forEach(function (folha, i) {
      var ativa = i === n;
      folha.classList.toggle("pagina-oculta", !ativa);
      if (ativa) folha.removeAttribute("hidden");
      else folha.setAttribute("hidden", "");
    });
    if (menu) {
      Array.prototype.forEach.call(menu.querySelectorAll("button"), function (btn, i) {
        if (i === n) btn.setAttribute("aria-current", "true");
        else btn.removeAttribute("aria-current");
      });
    }
    if (capaBtn) capaBtn.setAttribute("aria-current", "page");
  }

  function montarMenu() {
    if (!menu) return;
    var lista = paginas();
    menu.innerHTML = "";
    lista.forEach(function (folha, i) {
      folha.setAttribute("data-pagina", String(i + 1));
      var btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("role", "menuitem");
      btn.textContent = tituloPagina(folha, i + 1);
      btn.addEventListener("click", function () {
        mostrarPagina(i);
        fecharMenu();
        folha.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      menu.appendChild(btn);
    });
    mostrarPagina(0);
  }

  function abrirMenu(origem) {
    if (!menu || !capaBtn) return;
    menu.hidden = false;
    capaBtn.setAttribute("aria-expanded", "true");
    if (origem) menuOrigem = origem;
  }

  function fecharMenu() {
    if (!menu || !capaBtn) return;
    menu.hidden = true;
    capaBtn.setAttribute("aria-expanded", "false");
    menuOrigem = "";
  }

  function menuAberto() {
    return menu && !menu.hidden;
  }

  if (capaBtn && menu) {
    capaBtn.addEventListener("click", function (ev) {
      ev.preventDefault();
      if (menuAberto() && menuOrigem === "click") fecharMenu();
      else abrirMenu("click");
    });
    capaBtn.addEventListener("mouseenter", function () {
      abrirMenu("hover");
    });
    capaBtn.parentNode.addEventListener("mouseleave", function () {
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(fecharMenu, 180);
    });
    capaBtn.parentNode.addEventListener("mouseenter", function () {
      clearTimeout(hoverTimer);
    });
    capaBtn.addEventListener("keydown", function (ev) {
      if (ev.key === "ArrowDown" || ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        abrirMenu("teclado");
        var first = menu.querySelector("button");
        if (first) first.focus();
      }
    });
    document.addEventListener("click", function (ev) {
      if (!capaBtn.parentNode.contains(ev.target)) fecharMenu();
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") fecharMenu();
    });
  }

  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderMural(itens) {
    var grade = document.getElementById("mural-grade");
    if (!grade) return;
    if (!itens || !itens.length) {
      grade.innerHTML = '<p class="mural-vazio">Nenhum link no mural ainda.</p>';
      return;
    }
    grade.innerHTML = itens
      .map(function (item) {
        var thumb = item.miniatura
          ? '<img src="' + escapeHtml(item.miniatura) + '" alt="">'
          : '<span class="mural-sem-foto">' + escapeHtml(item.tipo === "video" ? "Vídeo" : "Matéria") + "</span>";
        return (
          '<a class="mural-card" href="' +
          escapeHtml(item.url) +
          '" target="_blank" rel="noopener noreferrer">' +
          thumb +
          '<span class="mural-tipo">' +
          escapeHtml(item.tipo === "video" ? "Vídeo" : "Matéria") +
          "</span><strong>" +
          escapeHtml(item.titulo) +
          '</strong><span class="mural-fonte">' +
          escapeHtml(item.fonte || "") +
          "</span></a>"
        );
      })
      .join("");
  }

  function caberFolhas() {
    var palcoEl = document.getElementById("palco");
    if (!palcoEl) return;
    var folhas = paginas();
    folhas.forEach(function (folha) {
      folha.style.transform = "";
      folha.style.marginBottom = "";
    });
    var avail = palcoEl.clientWidth - 8;
    folhas.forEach(function (folha) {
      var natural = folha.scrollWidth;
      if (!natural || natural <= avail) return;
      var scale = avail / natural;
      folha.style.transformOrigin = "top center";
      folha.style.transform = "scale(" + scale + ")";
      folha.style.marginBottom = (scale - 1) * folha.offsetHeight + "px";
    });
  }

  montarMenu();
  caberFolhas();
  window.addEventListener("resize", caberFolhas);

  var grade = document.getElementById("mural-grade");
  if (grade && !grade.querySelector(".mural-card")) {
    fetch("/api/intemore/links", { headers: { Accept: "application/json" } })
      .then(function (r) {
        return r.json();
      })
      .then(function (data) {
        renderMural((data && data.links) || []);
      })
      .catch(function () {});
  }
})();
