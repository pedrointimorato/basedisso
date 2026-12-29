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

  var paginaAtual = 0;
  var indicadorTimer = 0;
  var ultimoScrollIndicador = 0;

  function indicadorEl() {
    var box = document.getElementById("paginador");
    return box ? box.querySelector(".pagina-indicador") : null;
  }

  function mostrarIndicador() {
    var ind = indicadorEl();
    if (!ind || paginas().length < 2) return;
    ind.classList.remove("indicador-oculto");
    clearTimeout(indicadorTimer);
    indicadorTimer = setTimeout(function () {
      ind.classList.add("indicador-oculto");
    }, 3000);
  }

  function aoRolarIndicador() {
    var agora = Date.now();
    if (agora - ultimoScrollIndicador < 80) return;
    ultimoScrollIndicador = agora;
    mostrarIndicador();
  }

  function paginaDoHash() {
    var m = String(location.hash || "").match(/^#p(\d+)$/i);
    if (!m) return 0;
    var n = parseInt(m[1], 10) - 1;
    var total = paginas().length;
    if (!total) return 0;
    if (n < 0) return 0;
    if (n >= total) return total - 1;
    return n;
  }

  function atualizarPaginador() {
    var total = paginas().length;
    var box = document.getElementById("paginador");
    if (!box) return;
    if (total < 2) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    var ant = box.querySelector(".pagina-ant");
    var prox = box.querySelector(".pagina-prox");
    var ind = box.querySelector(".pagina-indicador");
    if (ant) ant.disabled = paginaAtual <= 0;
    if (prox) prox.disabled = paginaAtual >= total - 1;
    if (ind) ind.textContent = paginaAtual + 1 + " / " + total;
  }

  function mostrarPagina(n, opcoes) {
    var lista = paginas();
    if (!lista.length) return;
    if (n < 0) n = 0;
    if (n >= lista.length) n = lista.length - 1;
    paginaAtual = n;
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
    atualizarPaginador();
    var hash = "#p" + (n + 1);
    if (location.hash !== hash) {
      history.replaceState(null, "", hash);
    }
    caberFolhas();
    mostrarIndicador();
    if (!opcoes || opcoes.rolar !== false) {
      var alvo = lista[n];
      if (alvo) alvo.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function montarPaginador() {
    if (paginas().length < 2) return;
    var box = document.getElementById("paginador");
    if (!box) {
      box = document.createElement("div");
      box.id = "paginador";
      box.className = "paginador";
      box.innerHTML =
        '<button type="button" class="pagina-seta pagina-ant" aria-label="Página anterior">‹</button>' +
        '<p class="pagina-indicador" aria-live="polite"></p>' +
        '<button type="button" class="pagina-seta pagina-prox" aria-label="Próxima página">›</button>';
      var host = document.getElementById("palco") || document.querySelector(".paginas");
      if (host && host.parentNode) host.parentNode.insertBefore(box, host.nextSibling);
      else document.body.appendChild(box);
      document.body.classList.add("com-paginador");
    }
    box.querySelector(".pagina-ant").addEventListener("click", function () {
      mostrarPagina(paginaAtual - 1);
    });
    box.querySelector(".pagina-prox").addEventListener("click", function () {
      mostrarPagina(paginaAtual + 1);
    });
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
      });
      menu.appendChild(btn);
    });
    mostrarPagina(paginaDoHash(), { rolar: false });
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
    var palcoEl = document.getElementById("palco") || document.querySelector(".paginas");
    if (!palcoEl) return;
    var folhas = paginas();
    folhas.forEach(function (folha) {
      folha.style.transform = "";
      folha.style.marginBottom = "";
    });
    var estilo = window.getComputedStyle(palcoEl);
    var avail = palcoEl.clientWidth - parseFloat(estilo.paddingLeft || "0") - parseFloat(estilo.paddingRight || "0") - 8;
    folhas.forEach(function (folha) {
      if (folha.classList.contains("pagina-oculta")) return;
      var natural = folha.scrollWidth;
      if (!natural || natural <= avail) return;
      var scale = avail / natural;
      folha.style.transformOrigin = "top center";
      folha.style.transform = "scale(" + scale + ")";
      folha.style.marginBottom = (scale - 1) * folha.offsetHeight + "px";
    });
  }

  document.body.classList.add("js-paginas");
  montarMenu();
  if (!menu) {
    paginas().forEach(function (folha, i) {
      folha.setAttribute("data-pagina", String(i + 1));
    });
    mostrarPagina(paginaDoHash(), { rolar: false });
  }
  montarPaginador();
  atualizarPaginador();
  mostrarIndicador();
  caberFolhas();
  window.addEventListener("resize", caberFolhas);
  window.addEventListener("scroll", aoRolarIndicador, { passive: true });
  window.addEventListener("hashchange", function () {
    mostrarPagina(paginaDoHash());
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") return;
    var tag = (ev.target && ev.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (paginas().length < 2) return;
    ev.preventDefault();
    mostrarPagina(paginaAtual + (ev.key === "ArrowRight" ? 1 : -1));
  });
  var toqueX = 0;
  var toqueY = 0;
  document.addEventListener("touchstart", function (ev) {
    if (!ev.changedTouches || !ev.changedTouches[0]) return;
    toqueX = ev.changedTouches[0].clientX;
    toqueY = ev.changedTouches[0].clientY;
  }, { passive: true });
  document.addEventListener("touchend", function (ev) {
    if (!ev.changedTouches || !ev.changedTouches[0] || paginas().length < 2) return;
    var dx = ev.changedTouches[0].clientX - toqueX;
    var dy = ev.changedTouches[0].clientY - toqueY;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy)) return;
    mostrarPagina(paginaAtual + (dx < 0 ? 1 : -1));
  }, { passive: true });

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
