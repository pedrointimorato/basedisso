(function () {
  "use strict";

  var STORAGE = "basedisso-intemore-edicao-v1";
  var LAUDA = 1400;
  var WPM = 200;
  var MAX_HIST = 60;

  var state = null;
  var selected = { pageId: null, blockId: null };
  var history = [];
  var future = [];
  var saveTimer = 0;
  var histTimer = 0;
  var applying = false;
  var preview = false;
  var zoom = 100;
  var guias = false;

  var els = {};

  function $(id) {
    return document.getElementById(id);
  }

  function uid(prefix) {
    return (prefix || "id") + "-" + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function srcSeguro(src) {
    var s = String(src || "").trim();
    if (/^https?:\/\//i.test(s)) return s;
    if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(s)) return s;
    if (/^\/intemore\/img\/[0-9a-f-]{36}\.(webp|jpg|png)$/i.test(s)) return s;
    return "";
  }

  function alturaFotoMm(b) {
    var mm = parseFloat(b && b.alturaMm);
    if (mm > 0) return Math.max(12, Math.min(280, mm));
    var px = parseInt(b && b.altura, 10) || 180;
    return Math.max(12, Math.min(280, Math.round(px * 0.2646)));
  }

  function focoCss(foco) {
    if (foco === "topo") return "center top";
    if (foco === "base") return "center bottom";
    return "center center";
  }

  function proporcaoValor(nome) {
    if (nome === "16:9") return 16 / 9;
    if (nome === "4:3") return 4 / 3;
    if (nome === "1:1") return 1;
    if (nome === "3:4") return 3 / 4;
    return 0;
  }

  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function sanitizeHtml(html) {
    var box = document.createElement("div");
    box.innerHTML = String(html || "");
    var walk = function (node) {
      var kids = Array.prototype.slice.call(node.childNodes);
      kids.forEach(function (child) {
        if (child.nodeType === 1) {
          var tag = child.tagName.toLowerCase();
          if (["script", "style", "iframe", "object", "embed", "link", "meta"].indexOf(tag) >= 0) {
            child.remove();
            return;
          }
          Array.prototype.slice.call(child.attributes).forEach(function (attr) {
            var name = attr.name.toLowerCase();
            var val = String(attr.value || "");
            if (name.indexOf("on") === 0) child.removeAttribute(attr.name);
            if ((name === "href" || name === "src") && /^\s*javascript:/i.test(val)) {
              child.removeAttribute(attr.name);
            }
          });
          walk(child);
        }
      });
    };
    walk(box);
    return box.innerHTML;
  }

  function textOf(html) {
    var box = document.createElement("div");
    box.innerHTML = String(html || "");
    return (box.textContent || "").replace(/\s+/g, " ").trim();
  }

  function statsFromText(text) {
    var t = String(text || "").replace(/\s+/g, " ").trim();
    var chars = t.length;
    var words = t ? t.split(" ").filter(Boolean).length : 0;
    var laudas = chars / LAUDA;
    var leitura = words ? Math.max(1, Math.round(words / WPM)) : 0;
    return { palavras: words, caracteres: chars, laudas: laudas, leitura: leitura };
  }

  function formatLaudas(n) {
    return n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function mastheadClassico() {
    return {
      preset: "classico",
      kickerEsq: "Editorial periódico",
      kickerCentro: "“Informação e opinião que se passa intêmore”",
      kickerDir: "Primeira página",
      titulo: "Intêmore",
      orelhaEsq: true,
      orelhaDir: true,
      oeKicker: "Divulgação",
      oeForte: "basedisso.com/f/",
      oeTexto: "Ferramentas no navegador",
      odKicker: "Nesta edição",
      odForte: "Quatro cadernos",
      odTexto: "Atualizações, Literatura, Opinião e Recomendações",
      data: "Segunda-feira, 28 de dezembro de 2026",
      local: "Campo Grande · Mato Grosso do Sul",
      edicao: "Edição nº 1",
    };
  }

  function bloco(tipo, extra) {
    var b = { id: uid("b"), tipo: tipo, span: 1 };
    var defaults = {
      manchete: {
        span: 4,
        chapeu: "03 · Opinião",
        titulo: "Título principal da edição",
        linhaFina: "Linha-fina com o fato central e o contexto imediato.",
      },
      materia: {
        span: 1,
        titulo: "Título da matéria",
        html: "<p>Escreva aqui o texto da matéria. A hifenização em português e a capitular podem ser ligadas no inspetor.</p>",
        capitular: false,
        hifen: true,
      },
      assinatura: {
        autor: "Nome do autor",
        cargo: "Repórter",
        local: "Campo Grande",
        data: "28 de dezembro de 2026",
      },
      olho: {
        frase: "Uma frase de destaque puxada do texto, para prender o olhar.",
        atribuicao: "Da reportagem",
      },
      foto: {
        src: "",
        alt: "",
        legenda: "Legenda da foto.",
        credito: "Foto: Arquivo",
        altura: 180,
        alturaMm: 48,
        filtro: "",
        fit: "cover",
        foco: "centro",
        proporcao: "livre",
        travar: false,
        filete: false,
        larguraModo: "colunas",
        larguraPct: 100,
        encaixe: true,
        variante: "normal",
        lado: "esq",
        texto: "<p>Texto da matéria contornando a foto.</p>",
        imagens: [],
        disposicao: "linha",
      },
      boxe: {
        estilo: "simples",
        titulo: "Saiba mais",
        html: "<p>Informação de serviço, contexto ou nota editorial.</p>",
      },
      breves: {
        titulo: "Breves",
        itens: [
          { titulo: "Nota curta", texto: "Texto breve da nota." },
          { titulo: "Outra nota", texto: "Segunda nota da coluna." },
        ],
      },
      tabela: {
        titulo: "Quadro",
        cabecalho: ["Item", "Valor"],
        linhas: [
          ["Exemplo", "10"],
          ["Outro", "20"],
        ],
      },
      cronologia: {
        titulo: "Cronologia",
        itens: [
          { quando: "Manhã", texto: "Primeiro fato do dia." },
          { quando: "Tarde", texto: "Desdobramento seguinte." },
        ],
      },
      selo: { texto: "EXCLUSIVO" },
      filete: { estilo: "duplo" },
      expediente: {
        titulo: "Expediente",
        html: "<p><strong>Intêmore</strong><br>Direção: redação basedisso<br>Campo Grande · Mato Grosso do Sul</p>",
      },
      sumario: {
        titulo: "Nesta edição",
        itens: [
          { num: "01", nome: "Atualizações", pagina: "1" },
          { num: "02", nome: "Literatura", pagina: "1" },
          { num: "03", nome: "Opinião", pagina: "1" },
          { num: "04", nome: "Recomendações", pagina: "1" },
        ],
      },
      classificado: {
        titulo: "Anúncio",
        texto: "Procura-se revisor de provas para edição semanal. Tratar na redação.",
        contato: "basedisso.com",
      },
      caderno: { num: "01", nome: "Atualizações", span: 4 },
      folio: {
        span: 4,
        jornal: "Intêmore",
        caderno: "Capa",
        data: "28 de dezembro de 2026",
        pagina: "1",
      },
    };
    Object.assign(b, defaults[tipo] || {}, extra || {});
    return b;
  }

  function paginaBase(extra) {
    return Object.assign(
      {
        id: uid("p"),
        nome: "Página 1",
        colunas: "6",
        filetes: true,
        cadernoNum: "01",
        cadernoNome: "Capa",
        mostrarMasthead: true,
        blocos: [],
      },
      extra || {}
    );
  }

  function modeloIntemore() {
    var p1 = paginaBase({
      nome: "Capa",
      colunas: "4",
      cadernoNum: "01",
      cadernoNome: "Capa",
      blocos: [
        bloco("manchete", {
          chapeu: "03 · Opinião",
          titulo: "A vantagem industrial que empurra a China à frente na robótica militar",
          linhaFina:
            "Com 354 mil robôs industriais instalados no último ano, Pequim acelera testes em terra, mar e espaço, embora ainda esbarre em limites de IA e baterias.",
        }),
        bloco("materia", {
          titulo: "Chuva excessiva ameaça escoamento da soja em MS",
          html:
            "<p>Em Mato Grosso do Sul, 29 municípios que respondem por 41% da soja estadual acumularam mais de 800 mm de chuva em três meses, levando a Aprosoja/MS a alertar para riscos nas estradas e no escoamento da safra.</p><p>No ecossistema digital, o basedisso.com/f/ consolidou quatro ferramentas leves que rodam direto no navegador.</p>",
        }),
        bloco("materia", {
          span: 2,
          titulo: "A corrida das máquinas autônomas",
          capitular: true,
          html:
            "<p>A corrida para levar máquinas autônomas ao campo de batalha deixou de ser exercício de futurologia e virou teste direto de capacidade industrial. Apoiada em uma base fabril que instalou 354 mil robôs no último ano, a China multiplicou ensaios militares em terra, no mar e no espaço.</p><p>Mesmo com gargalos reais em inteligência artificial e autonomia de baterias, o ritmo de experimentação mostra que escala produtiva pesa tanto quanto código avançado.</p>",
        }),
        bloco("materia", {
          titulo: "Bíblia Amarela abre cinco livros",
          html:
            "<p>Criada na wiki do r/BrasilSocial e hospedada em basedisso.com/l/biblia-amarela.html, a Bíblia Amarela usa paródia em estilo bíblico para satirizar o MBL/MISSÃO e o “livro amarelo”.</p><p>O projeto mantém cinco livros do sumário abertos a quem quiser escrever.</p>",
        }),
        bloco("olho", {
          span: 2,
          frase: "Quem domina a fábrica hoje dita o passo da doutrina militar de amanhã.",
          atribuicao: "Opinião · Intêmore",
        }),
        bloco("boxe", {
          estilo: "sombra",
          titulo: "Números",
          html: "<p><strong>354 mil</strong> robôs industriais instalados na China no último ano.</p>",
        }),
        bloco("breves", {
          span: 4,
          titulo: "04 · Recomendações",
          itens: [
            { titulo: "Cinema fora do streaming", texto: "Pablo Billard, CEO da Cinépolis, defende que abrir salas não basta." },
            { titulo: "Estratégia medieval", texto: "DiezLife revelou o trailer de The Last Province." },
            { titulo: "Gestão grátis no PC", texto: "The Lords Next Door entrou no catálogo do Steam." },
            { titulo: "Ciência e curiosidades", texto: "Uma “chaminé” profunda nas correntes do Atlântico e um fóssil de 236 milhões de anos." },
          ],
        }),
        bloco("folio", { jornal: "Intêmore", caderno: "Capa", pagina: "1" }),
      ],
    });
    return {
      versao: 1,
      numero: 1,
      papel: "creme",
      fonte: 16,
      entrelinha: 1.5,
      tipo: "serif",
      masthead: mastheadClassico(),
      paginas: [p1],
    };
  }

  function modeloBranco() {
    var p = paginaBase({
      blocos: [
        bloco("manchete", { titulo: "Manchete da nova edição", linhaFina: "Linha-fina da capa." }),
        bloco("materia", { span: 4, titulo: "", html: "<p>Comece a escrever a matéria principal.</p>" }),
        bloco("folio"),
      ],
    });
    return {
      versao: 1,
      numero: 1,
      papel: "creme",
      fonte: 16,
      entrelinha: 1.5,
      tipo: "serif",
      masthead: mastheadClassico(),
      paginas: [p],
    };
  }

  function colsOf(page) {
    if (page.colunas === "lead") return 3;
    var n = parseInt(page.colunas, 10);
    return n >= 1 && n <= 6 ? n : 6;
  }

  function pageById(id) {
    return (state.paginas || []).find(function (p) {
      return p.id === id;
    });
  }

  function currentPage() {
    return pageById(selected.pageId) || state.paginas[0];
  }

  function blockById(page, id) {
    if (!page) return null;
    return (page.blocos || []).find(function (b) {
      return b.id === id;
    });
  }

  function selectedBlock() {
    return blockById(pageById(selected.pageId), selected.blockId);
  }

  function setStatus(msg) {
    if (els.status) els.status.textContent = msg;
  }

  function pushHistory() {
    history.push(clone(state));
    if (history.length > MAX_HIST) history.shift();
    future = [];
    updateUndoButtons();
  }

  function updateUndoButtons() {
    if (els.desfazer) els.desfazer.disabled = history.length === 0;
    if (els.refazer) els.refazer.disabled = future.length === 0;
  }

  function scheduleHistory() {
    clearTimeout(histTimer);
    histTimer = setTimeout(function () {
      pushHistory();
    }, 700);
  }

  function persist() {
    try {
      localStorage.setItem(STORAGE, JSON.stringify(state));
      setStatus("Salvo neste navegador · " + new Date().toLocaleTimeString("pt-BR"));
    } catch (e) {
      setStatus("Não foi possível salvar (armazenamento cheio).");
    }
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persist, 350);
    updateCounters();
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.paginas && parsed.masthead) return parsed;
      }
    } catch (e) {}
    return null;
  }

  function numeroDaEdicao() {
    if (state && Number.isInteger(state.numero) && state.numero > 0) return state.numero;
    var m = String((state && state.masthead && state.masthead.edicao) || "").match(/(\d+)/);
    return m ? parseInt(m[1], 10) : 1;
  }

  function fillAuto() {
    return fetch("/api/intemore/proxima", { credentials: "same-origin", headers: { Accept: "application/json" } })
      .then(function (r) {
        return r.json().then(function (data) {
          if (!r.ok) throw new Error(data.erro || "Não foi possível obter a próxima edição.");
          return data;
        });
      })
      .then(function (data) {
        state.numero = Number(data.numero) || 1;
        state.masthead.data = data.data || state.masthead.data;
        state.masthead.edicao = data.edicao || "Edição nº " + state.numero;
        render();
        persist();
        setStatus("Data e número preenchidos automaticamente.");
      })
      .catch(function () {
        setStatus("Não foi possível preencher data e número pelo servidor.");
      });
  }

  function applyPaper() {
    document.documentElement.style.setProperty("--fonte", state.fonte + "px");
    document.documentElement.style.setProperty("--entrelinha", String(state.entrelinha));
  }

  function ce(html, campo, extra) {
    var edit = preview ? "false" : "true";
    return (
      '<div contenteditable="' +
      edit +
      '" data-campo="' +
      campo +
      '" spellcheck="true"' +
      (extra || "") +
      ">" +
      (html || "") +
      "</div>"
    );
  }

  function renderMasthead(page, index) {
    if (!page.mostrarMasthead && index > 0) {
      return (
        '<div class="folio"><span>' +
        escapeHtml(state.masthead.titulo) +
        "</span><span>" +
        escapeHtml(page.cadernoNome) +
        "</span><span>" +
        escapeHtml(state.masthead.data) +
        "</span><span>Pág. " +
        (index + 1) +
        "</span></div>"
      );
    }
    var m = state.masthead;
    var ears = m.orelhaEsq || m.orelhaDir;
    var html = "";
    html += '<div class="topo-linha">';
    html += "<span " + editAttr("kickerEsq") + ">" + escapeHtml(m.kickerEsq) + "</span>";
    html += "<span " + editAttr("kickerCentro") + ">" + escapeHtml(m.kickerCentro) + "</span>";
    html += "<span " + editAttr("kickerDir") + ">" + escapeHtml(m.kickerDir) + "</span>";
    html += "</div>";
    html +=
      '<header class="masthead preset-' +
      escapeHtml(m.preset) +
      (ears ? "" : " sem-orelhas") +
      '">';
    if (m.orelhaEsq) {
      html += '<div class="orelha">';
      html += '<span class="kicker" ' + editAttr("oeKicker") + ">" + escapeHtml(m.oeKicker) + "</span>";
      html += "<strong " + editAttr("oeForte") + ">" + escapeHtml(m.oeForte) + "</strong>";
      html += "<span " + editAttr("oeTexto") + ">" + escapeHtml(m.oeTexto) + "</span>";
      html += "</div>";
    }
    html += "<h1 " + editAttr("titulo") + ">" + escapeHtml(m.titulo) + "</h1>";
    if (m.orelhaDir) {
      html += '<div class="orelha">';
      html += '<span class="kicker" ' + editAttr("odKicker") + ">" + escapeHtml(m.odKicker) + "</span>";
      html += "<strong " + editAttr("odForte") + ">" + escapeHtml(m.odForte) + "</strong>";
      html += "<span " + editAttr("odTexto") + ">" + escapeHtml(m.odTexto) + "</span>";
      html += "</div>";
    }
    html += "</header>";
    html += '<div class="dateline">';
    html += "<span " + editAttr("data") + ">" + escapeHtml(m.data) + "</span>";
    html += "<span " + editAttr("local") + ">" + escapeHtml(m.local) + "</span>";
    html += "<span " + editAttr("edicao") + ">" + escapeHtml(m.edicao) + "</span>";
    html += "</div>";
    return html;
  }

  function editAttr(campo) {
    return preview
      ? ""
      : 'contenteditable="true" data-mast="' + campo + '" spellcheck="true"';
  }

  function acoesHtml() {
    if (preview) return "";
    return (
      '<div class="bloco-acoes" draggable="true">' +
      '<button type="button" data-acao="sobe" title="Subir">↑</button>' +
      '<button type="button" data-acao="desce" title="Descer">↓</button>' +
      '<button type="button" data-acao="dup" title="Duplicar">⧉</button>' +
      '<button type="button" data-acao="span" title="Largura">↔</button>' +
      '<button type="button" data-acao="apaga" title="Excluir">✕</button>' +
      "</div>"
    );
  }

  function imagensDaFoto(b) {
    if (b.imagens && b.imagens.length) return b.imagens;
    return [{ src: b.src || "", alt: b.alt || "", legenda: "" }];
  }

  function garantirImagens(b) {
    if (!b.imagens || !b.imagens.length) b.imagens = [{ src: b.src || "", alt: b.alt || "", legenda: "" }];
    b.src = (b.imagens[0] && b.imagens[0].src) || "";
    b.alt = (b.imagens[0] && b.imagens[0].alt) || "";
    return b.imagens;
  }

  function alcasFoto() {
    return '<span class="foto-alca" data-alca="nw"></span><span class="foto-alca" data-alca="n"></span><span class="foto-alca" data-alca="ne"></span><span class="foto-alca" data-alca="e"></span><span class="foto-alca" data-alca="se"></span><span class="foto-alca" data-alca="s"></span><span class="foto-alca" data-alca="sw"></span><span class="foto-alca" data-alca="w"></span>';
  }

  function quadroFoto(item, b, edit, alcas, indice) {
    var src = srcSeguro(item && item.src);
    var mm = alturaFotoMm(b);
    var fit = b.fit === "contain" ? "contain" : "cover";
    var estilo =
      "height:" +
      mm +
      "mm;object-fit:" +
      fit +
      ";object-position:" +
      focoCss(b.foco);
    var img = src
      ? '<img src="' +
        escapeHtml(src) +
        '" alt="' +
        escapeHtml((item && item.alt) || "") +
        '" loading="lazy" style="' +
        estilo +
        '">'
      : '<div class="foto-vazia" style="height:' +
        mm +
        'mm">Sem imagem — envie um arquivo ou cole uma URL</div>';
    var aviso =
      edit === "true" && !String((item && item.alt) || "").trim()
        ? '<p class="foto-aviso">Texto alternativo obrigatório.</p>'
        : "";
    var legendaItem =
      item && item.legenda
        ? '<span class="foto-legenda-item" contenteditable="' +
          edit +
          '" data-campo="img-legenda" data-i="' +
          indice +
          '">' +
          escapeHtml(item.legenda) +
          "</span>"
        : edit === "true"
          ? '<span class="foto-legenda-item" contenteditable="true" data-campo="img-legenda" data-i="' +
            indice +
            '"></span>'
          : "";
    return '<div class="foto-quadro foto-item">' + img + legendaItem + aviso + (alcas ? alcasFoto() : "") + "</div>";
  }

  function renderFoto(b, edit, alcas) {
    var variante = b.variante || "normal";
    var lista = imagensDaFoto(b);
    if (variante === "galeria" && lista.length < 2) lista = lista.concat([{ src: "", alt: "", legenda: "" }]);
    var varias = lista.length > 1 || variante === "galeria";
    var pct = Math.max(10, Math.min(100, parseInt(b.larguraPct, 10) || 100));
    var estiloLargura = b.larguraModo === "pct" ? ' style="width:' + pct + '%"' : "";
    var cls =
      "foto " +
      escapeHtml(b.filtro || "") +
      " foto-" +
      escapeHtml(variante) +
      (b.filete ? " foto-filete" : "") +
      (b.disposicao === "pilha" ? " foto-pilha" : "") +
      (b.lado === "dir" ? " lado-dir" : " lado-esq");
    var miolo = varias
      ? '<div class="foto-galeria">' +
        lista
          .map(function (item, i) {
            return quadroFoto(item, b, edit, false, i);
          })
          .join("") +
        "</div>"
      : quadroFoto(lista[0], b, edit, false, 0);
    var texto =
      variante === "contorno"
        ? '<div class="foto-texto" contenteditable="' +
          edit +
          '" data-campo="texto" data-rico="1">' +
          sanitizeHtml(b.texto || "") +
          "</div>"
        : "";
    return (
      '<figure class="' +
      cls +
      '"' +
      estiloLargura +
      ">" +
      miolo +
      (alcas ? '<div class="foto-quadro foto-quadro-galeria">' + alcasFoto() + "</div>" : "") +
      '<figcaption><span contenteditable="' +
      edit +
      '" data-campo="legenda">' +
      escapeHtml(b.legenda) +
      '</span><span class="credito" contenteditable="' +
      edit +
      '" data-campo="credito">' +
      escapeHtml(b.credito) +
      "</span></figcaption>" +
      texto +
      "</figure>"
    );
  }

  function renderBloco(page, b) {
    var cols = colsOf(page);
    var span = Math.max(1, Math.min(cols, parseInt(b.span, 10) || 1));
    var full = span >= cols ? "1" : "0";
    var sel = !preview && selected.blockId === b.id ? " selecionado" : "";
    var inner = "";
    var edit = preview ? "false" : "true";

    if (b.tipo === "manchete") {
      inner =
        '<div class="manchete">' +
        '<p class="kicker" contenteditable="' +
        edit +
        '" data-campo="chapeu">' +
        escapeHtml(b.chapeu) +
        "</p>" +
        '<h2 contenteditable="' +
        edit +
        '" data-campo="titulo">' +
        escapeHtml(b.titulo) +
        "</h2>" +
        '<p class="linha-fina" contenteditable="' +
        edit +
        '" data-campo="linhaFina">' +
        escapeHtml(b.linhaFina) +
        "</p></div>";
    } else if (b.tipo === "materia") {
      inner =
        '<div class="materia' +
        (b.capitular ? " capitular" : "") +
        (b.hifen ? " hifen" : "") +
        '">' +
        (b.titulo
          ? '<h3 contenteditable="' + edit + '" data-campo="titulo">' + escapeHtml(b.titulo) + "</h3>"
          : '<h3 contenteditable="' + edit + '" data-campo="titulo"></h3>') +
        '<div class="texto" contenteditable="' +
        edit +
        '" data-campo="html" data-rico="1">' +
        sanitizeHtml(b.html) +
        "</div></div>";
    } else if (b.tipo === "assinatura") {
      inner =
        '<div class="assinatura"><strong contenteditable="' +
        edit +
        '" data-campo="autor">' +
        escapeHtml(b.autor) +
        '</strong><span contenteditable="' +
        edit +
        '" data-campo="cargo">' +
        escapeHtml(b.cargo) +
        "</span> · <span contenteditable=\"" +
        edit +
        '" data-campo="local">' +
        escapeHtml(b.local) +
        '</span> · <span contenteditable="' +
        edit +
        '" data-campo="data">' +
        escapeHtml(b.data) +
        "</span></div>";
    } else if (b.tipo === "olho") {
      inner =
        '<div class="olho"><blockquote contenteditable="' +
        edit +
        '" data-campo="frase">' +
        escapeHtml(b.frase) +
        '</blockquote><cite contenteditable="' +
        edit +
        '" data-campo="atribuicao">' +
        escapeHtml(b.atribuicao) +
        "</cite></div>";
    } else if (b.tipo === "foto") {
      inner = renderFoto(b, edit, !preview);
    } else if (b.tipo === "boxe") {
      inner =
        '<div class="boxe ' +
        escapeHtml(b.estilo || "simples") +
        '"><h3 contenteditable="' +
        edit +
        '" data-campo="titulo">' +
        escapeHtml(b.titulo) +
        '</h3><div class="texto" contenteditable="' +
        edit +
        '" data-campo="html" data-rico="1">' +
        sanitizeHtml(b.html) +
        "</div></div>";
    } else if (b.tipo === "breves") {
      inner = '<div class="breves"><h3 contenteditable="' + edit + '" data-campo="titulo">' + escapeHtml(b.titulo) + "</h3><ul>";
      (b.itens || []).forEach(function (item, i) {
        inner +=
          '<li><strong contenteditable="' +
          edit +
          '" data-campo="item-titulo" data-i="' +
          i +
          '">' +
          escapeHtml(item.titulo) +
          '</strong><span contenteditable="' +
          edit +
          '" data-campo="item-texto" data-i="' +
          i +
          '">' +
          escapeHtml(item.texto) +
          "</span></li>";
      });
      inner += "</ul></div>";
    } else if (b.tipo === "tabela") {
      inner = '<div class="tabela"><h3 contenteditable="' + edit + '" data-campo="titulo">' + escapeHtml(b.titulo) + "</h3><table><thead><tr>";
      (b.cabecalho || []).forEach(function (c, i) {
        inner += '<th contenteditable="' + edit + '" data-campo="th" data-i="' + i + '">' + escapeHtml(c) + "</th>";
      });
      inner += "</tr></thead><tbody>";
      (b.linhas || []).forEach(function (row, r) {
        inner += "<tr>";
        row.forEach(function (cell, c) {
          inner +=
            '<td contenteditable="' +
            edit +
            '" data-campo="td" data-r="' +
            r +
            '" data-c="' +
            c +
            '">' +
            escapeHtml(cell) +
            "</td>";
        });
        inner += "</tr>";
      });
      inner += "</tbody></table></div>";
    } else if (b.tipo === "cronologia") {
      inner = '<div class="cronologia"><h3 contenteditable="' + edit + '" data-campo="titulo">' + escapeHtml(b.titulo) + "</h3><ol>";
      (b.itens || []).forEach(function (item, i) {
        inner +=
          '<li><strong contenteditable="' +
          edit +
          '" data-campo="cron-quando" data-i="' +
          i +
          '">' +
          escapeHtml(item.quando) +
          '</strong><span contenteditable="' +
          edit +
          '" data-campo="cron-texto" data-i="' +
          i +
          '">' +
          escapeHtml(item.texto) +
          "</span></li>";
      });
      inner += "</ol></div>";
    } else if (b.tipo === "selo") {
      inner = '<div class="selo"><span contenteditable="' + edit + '" data-campo="texto">' + escapeHtml(b.texto) + "</span></div>";
    } else if (b.tipo === "filete") {
      if (b.estilo === "asterismo") inner = '<div class="filete-asterismo">⁂</div>';
      else inner = '<hr class="filete-' + escapeHtml(b.estilo || "fino") + '">';
    } else if (b.tipo === "expediente") {
      inner =
        '<div class="expediente"><h3 contenteditable="' +
        edit +
        '" data-campo="titulo">' +
        escapeHtml(b.titulo) +
        '</h3><div contenteditable="' +
        edit +
        '" data-campo="html" data-rico="1">' +
        sanitizeHtml(b.html) +
        "</div></div>";
    } else if (b.tipo === "sumario") {
      inner = '<div class="sumario"><h3 contenteditable="' + edit + '" data-campo="titulo">' + escapeHtml(b.titulo) + "</h3><ol>";
      (b.itens || []).forEach(function (item, i) {
        inner +=
          "<li><span contenteditable=\"" +
          edit +
          '" data-campo="sum-num" data-i="' +
          i +
          '">' +
          escapeHtml(item.num) +
          "</span> · <span contenteditable=\"" +
          edit +
          '" data-campo="sum-nome" data-i="' +
          i +
          '">' +
          escapeHtml(item.nome) +
          '</span> · p. <span contenteditable="' +
          edit +
          '" data-campo="sum-pag" data-i="' +
          i +
          '">' +
          escapeHtml(item.pagina) +
          "</span></li>";
      });
      inner += "</ol></div>";
    } else if (b.tipo === "classificado") {
      inner =
        '<div class="classificado"><h3 contenteditable="' +
        edit +
        '" data-campo="titulo">' +
        escapeHtml(b.titulo) +
        '</h3><p contenteditable="' +
        edit +
        '" data-campo="texto">' +
        escapeHtml(b.texto) +
        '</p><p contenteditable="' +
        edit +
        '" data-campo="contato">' +
        escapeHtml(b.contato) +
        "</p></div>";
    } else if (b.tipo === "caderno") {
      inner =
        '<div class="caderno-cab"><span contenteditable="' +
        edit +
        '" data-campo="num">' +
        escapeHtml(b.num) +
        '</span> <span contenteditable="' +
        edit +
        '" data-campo="nome">' +
        escapeHtml(b.nome) +
        "</span></div>";
    } else if (b.tipo === "folio") {
      inner =
        '<footer class="folio"><span contenteditable="' +
        edit +
        '" data-campo="jornal">' +
        escapeHtml(b.jornal) +
        '</span><span contenteditable="' +
        edit +
        '" data-campo="caderno">' +
        escapeHtml(b.caderno) +
        '</span><span contenteditable="' +
        edit +
        '" data-campo="data">' +
        escapeHtml(b.data) +
        '</span><span>Pág. <span contenteditable="' +
        edit +
        '" data-campo="pagina">' +
        escapeHtml(b.pagina) +
        "</span></span></footer>";
    } else {
      inner = "<p>Bloco desconhecido</p>";
    }

    return (
      '<article class="bloco' +
      sel +
      '" data-bloco="' +
      b.id +
      '" data-tipo="' +
      b.tipo +
      '" data-span-full="' +
      full +
      '" style="grid-column: span ' +
      span +
      '" draggable="' +
      (preview ? "false" : "true") +
      '">' +
      acoesHtml() +
      inner +
      "</article>"
    );
  }

  function aplicarEscala() {
    if (!els.zoomWrap) return;
    var mesa = $("mesa");
    var folha = document.querySelector(".folha");
    var natural = folha ? folha.offsetWidth : 1122;
    var avail = mesa ? Math.max(240, mesa.clientWidth - 24) : natural;
    var fit = natural ? Math.min(1, avail / natural) : 1;
    var scale = fit * (zoom / 100);
    els.zoomWrap.style.transform = "";
    els.zoomWrap.style.marginBottom = "";
    els.zoomWrap.style.zoom = String(scale);
  }

  function render() {
    applying = true;
    applyPaper();
    var html = "";
    state.paginas.forEach(function (page, index) {
      var cols = colsOf(page);
      html +=
        '<article class="folha papel-' +
        escapeHtml(state.papel) +
        " tipo-" +
        escapeHtml(state.tipo) +
        (page.filetes ? " filetes" : "") +
        (guias ? " guias" : "") +
        '" data-pagina="' +
        page.id +
        '" style="--cols:' +
        cols +
        ";--fonte:" +
        state.fonte +
        "px;--entrelinha:" +
        state.entrelinha +
        '">';
      html += renderMasthead(page, index);
      html +=
        '<div class="caderno-cab"><span>' +
        escapeHtml(page.cadernoNum) +
        "</span> " +
        escapeHtml(page.cadernoNome) +
        "</div>";
      html += '<div class="corpo">';
      (page.blocos || []).forEach(function (b) {
        html += renderBloco(page, b);
      });
      html += "</div></article>";
    });
    els.paginas.innerHTML = html;
    aplicarEscala();
    renderPageList();
    fillMastheadPanel();
    fillPagePanel();
    fillInspector();
    updateCounters();
    updateUndoButtons();
    applying = false;
  }

  function renderPageList() {
    els.listaPaginas.innerHTML = state.paginas
      .map(function (p, i) {
        return (
          '<li><button type="button" data-pagina="' +
          p.id +
          '" class="' +
          (p.id === selected.pageId ? "ativa" : "") +
          '">' +
          (i + 1) +
          ". " +
          escapeHtml(p.nome || "Página") +
          "</button></li>"
        );
      })
      .join("");
  }

  function fillMastheadPanel() {
    var m = state.masthead;
    els.preset.value = m.preset;
    els.titulo.value = m.titulo;
    els.kickerEsq.value = m.kickerEsq;
    els.kickerCentro.value = m.kickerCentro;
    els.kickerDir.value = m.kickerDir;
    els.orelhaEsq.checked = !!m.orelhaEsq;
    els.orelhaDir.checked = !!m.orelhaDir;
    els.oeKicker.value = m.oeKicker;
    els.oeForte.value = m.oeForte;
    els.oeTexto.value = m.oeTexto;
    els.odKicker.value = m.odKicker;
    els.odForte.value = m.odForte;
    els.odTexto.value = m.odTexto;
    els.data.value = m.data;
    els.local.value = m.local;
    els.edicao.value = m.edicao;
    els.papel.value = state.papel;
    els.fonte.value = state.fonte;
    els.fonteValor.textContent = state.fonte + " px";
    els.entrelinha.value = Math.round(state.entrelinha * 100);
    els.linhaValor.textContent = state.entrelinha.toLocaleString("pt-BR", { minimumFractionDigits: 2 });
    els.tipo.value = state.tipo;
    els.zoom.value = zoom;
    els.zoomValor.textContent = zoom + "%";
    els.guias.checked = guias;
  }

  function fillPagePanel() {
    var page = currentPage();
    if (!page) return;
    els.colunas.value = page.colunas;
    els.filetes.checked = !!page.filetes;
    els.cadernoNum.value = page.cadernoNum;
    els.cadernoNome.value = page.cadernoNome;
  }

  function fillInspector() {
    var b = selectedBlock();
    if (!b) {
      els.inspetorVazio.hidden = false;
      els.inspetorCampos.hidden = true;
      els.inspetorCampos.innerHTML = "";
      return;
    }
    els.inspetorVazio.hidden = true;
    els.inspetorCampos.hidden = false;
    var page = currentPage();
    var cols = colsOf(page);
    var html = "<p><strong>" + escapeHtml(labelTipo(b.tipo)) + "</strong></p>";
    if (b.tipo !== "foto") {
      html +=
        '<label>Largura (colunas)<input type="number" min="1" max="' +
        cols +
        '" data-insp="span" value="' +
        (b.span || 1) +
        '"></label>';
    }
    if (b.tipo === "materia") {
      html += '<label class="chk"><input type="checkbox" data-insp="capitular"' + (b.capitular ? " checked" : "") + "> Capitular</label>";
      html += '<label class="chk"><input type="checkbox" data-insp="hifen"' + (b.hifen ? " checked" : "") + "> Hifenização pt-BR</label>";
    }
    if (b.tipo === "foto") {
      html +=
        '<label>Variação<select data-insp="variante"><option value="normal"' +
        ((b.variante || "normal") === "normal" ? " selected" : "") +
        '>Foto com legenda</option><option value="manchete"' +
        (b.variante === "manchete" ? " selected" : "") +
        '>Foto de manchete</option><option value="contorno"' +
        (b.variante === "contorno" ? " selected" : "") +
        '>Foto com texto contornando</option><option value="galeria"' +
        (b.variante === "galeria" ? " selected" : "") +
        ">Galeria</option></select></label>";
      html +=
        '<label>Disposição<select data-insp="disposicao"><option value="linha"' +
        ((b.disposicao || "linha") === "linha" ? " selected" : "") +
        '>Lado a lado</option><option value="pilha"' +
        (b.disposicao === "pilha" ? " selected" : "") +
        ">Empilhar</option></select></label>";
      var fotos = imagensDaFoto(b);
      html += '<div class="linha-btns"><button type="button" data-insp-acao="foto-add">Adicionar imagem</button></div>';
      fotos.forEach(function (item, gi) {
        html += "<p><strong>Imagem " + (gi + 1) + "</strong></p>";
        html += '<label>Arquivo<input type="file" accept="image/*" data-galeria-arquivo="' + gi + '"></label>';
        html += '<label>URL<input type="text" data-galeria-src="' + gi + '" value="' + escapeHtml(item.src && String(item.src).indexOf("data:") === 0 ? "" : item.src || "") + '"></label>';
        html += '<label>Texto alternativo<input type="text" data-galeria-alt="' + gi + '" value="' + escapeHtml(item.alt || "") + '"></label>';
        html += '<label>Legenda da imagem<input type="text" data-galeria-legenda="' + gi + '" value="' + escapeHtml(item.legenda || "") + '"></label>';
        if (!String(item.alt || "").trim()) html += '<p class="foto-aviso">Texto alternativo obrigatório na imagem ' + (gi + 1) + ".</p>";
        html +=
          '<div class="linha-btns"><button type="button" data-foto-mover="' +
          gi +
          '" data-dir="-1">Subir</button><button type="button" data-foto-mover="' +
          gi +
          '" data-dir="1">Descer</button><button type="button" data-foto-remover="' +
          gi +
          '">Remover</button></div>';
      });
      html +=
        '<label>Largura<select data-insp="larguraModo"><option value="colunas"' +
        ((b.larguraModo || "colunas") === "colunas" ? " selected" : "") +
        '>Colunas</option><option value="pct"' +
        (b.larguraModo === "pct" ? " selected" : "") +
        ">Porcentagem</option></select></label>";
      html += '<label>Colunas (1 a 6)<input type="number" min="1" max="6" data-insp="span" value="' + (b.span || 1) + '"></label>';
      html += '<label>Largura (%)<input type="number" min="10" max="100" data-insp="larguraPct" value="' + (b.larguraPct || 100) + '"></label>';
      html += '<label>Altura (mm)<input type="number" min="12" max="280" step="1" data-insp="alturaMm" value="' + alturaFotoMm(b) + '"></label>';
      html +=
        '<label>Proporção<select data-insp="proporcao"><option value="livre"' +
        ((b.proporcao || "livre") === "livre" ? " selected" : "") +
        '>Livre</option><option value="16:9"' +
        (b.proporcao === "16:9" ? " selected" : "") +
        '>16:9</option><option value="4:3"' +
        (b.proporcao === "4:3" ? " selected" : "") +
        '>4:3</option><option value="1:1"' +
        (b.proporcao === "1:1" ? " selected" : "") +
        '>1:1</option><option value="3:4"' +
        (b.proporcao === "3:4" ? " selected" : "") +
        ">3:4</option></select></label>";
      html += '<label class="chk"><input type="checkbox" data-insp="travar"' + (b.travar ? " checked" : "") + "> Travar proporção</label>";
      html += '<label class="chk"><input type="checkbox" data-insp="encaixe"' + (b.encaixe !== false ? " checked" : "") + "> Encaixar na grade</label>";
      html +=
        '<label>Ajuste<select data-insp="fit"><option value="cover"' +
        ((b.fit || "cover") === "cover" ? " selected" : "") +
        '>Cobrir</option><option value="contain"' +
        (b.fit === "contain" ? " selected" : "") +
        ">Conter</option></select></label>";
      html +=
        '<label>Ponto focal<select data-insp="foco"><option value="centro"' +
        ((b.foco || "centro") === "centro" ? " selected" : "") +
        '>Centro</option><option value="topo"' +
        (b.foco === "topo" ? " selected" : "") +
        '>Topo</option><option value="base"' +
        (b.foco === "base" ? " selected" : "") +
        ">Base</option></select></label>";
      html += '<label class="chk"><input type="checkbox" data-insp="filete"' + (b.filete ? " checked" : "") + "> Filete</label>";
      html +=
        '<label>Filtro<select data-insp="filtro"><option value="">Original</option><option value="pb"' +
        (b.filtro === "pb" ? " selected" : "") +
        '>P&amp;B jornalístico</option><option value="contraste"' +
        (b.filtro === "contraste" ? " selected" : "") +
        ">Alto contraste</option></select></label>";
      if (b.variante === "contorno") {
        html +=
          '<label>Lado<select data-insp="lado"><option value="esq"' +
          ((b.lado || "esq") === "esq" ? " selected" : "") +
          '>Esquerda</option><option value="dir"' +
          (b.lado === "dir" ? " selected" : "") +
          ">Direita</option></select></label>";
      }
    }
    if (b.tipo === "boxe") {
      html +=
        '<label>Estilo<select data-insp="estilo"><option value="simples"' +
        (b.estilo === "simples" ? " selected" : "") +
        '>Borda simples</option><option value="dupla"' +
        (b.estilo === "dupla" ? " selected" : "") +
        '>Borda dupla</option><option value="sombra"' +
        (b.estilo === "sombra" ? " selected" : "") +
        ">Destaque sombreado</option></select></label>";
    }
    if (b.tipo === "filete") {
      html +=
        '<label>Estilo<select data-insp="estilo"><option value="fino">Fio fino</option><option value="duplo">Duplo</option><option value="grossofino">Grosso-fino</option><option value="pontilhado">Pontilhado</option><option value="asterismo">Asterismo ⁂</option></select></label>';
    }
    if (b.tipo === "selo") {
      html +=
        '<div class="linha-btns">' +
        ["EDIÇÃO EXTRA", "EXCLUSIVO", "OPINIÃO", "ANÁLISE", "ESPECIAL"]
          .map(function (s) {
            return '<button type="button" data-selo="' + s + '">' + s + "</button>";
          })
          .join("") +
        "</div>";
    }
    if (b.tipo === "breves" || b.tipo === "cronologia" || b.tipo === "sumario") {
      html += '<button type="button" data-insp-acao="add-item">Acrescentar item</button>';
    }
    if (b.tipo === "tabela") {
      html += '<div class="linha-btns"><button type="button" data-insp-acao="add-linha">Linha</button><button type="button" data-insp-acao="add-col">Coluna</button></div>';
    }
    els.inspetorCampos.innerHTML = html;
    var estilo = els.inspetorCampos.querySelector('[data-insp="estilo"]');
    if (estilo && b.estilo) estilo.value = b.estilo;
  }

  function labelTipo(tipo) {
    return (
      {
        manchete: "Manchete",
        materia: "Matéria",
        assinatura: "Assinatura",
        olho: "Olho",
        foto: "Foto",
        galeria: "Galeria",
        boxe: "Boxe editorial",
        breves: "Breves",
        tabela: "Tabela",
        cronologia: "Cronologia",
        selo: "Selo",
        filete: "Filete",
        expediente: "Expediente",
        sumario: "Sumário",
        classificado: ClassificadoLabel(),
        caderno: "Caderno",
        folio: "Fólio",
      }[tipo] || tipo
    );
  }

  function ClassificadoLabel() {
    return "Classificado";
  }

  function collectPageText(page) {
    var parts = [];
    (page.blocos || []).forEach(function (b) {
      parts.push(blockText(b));
    });
    return parts.join(" ");
  }

  function blockText(b) {
    if (!b) return "";
    var bits = [];
    Object.keys(b).forEach(function (k) {
      if (k === "id" || k === "tipo" || k === "span" || k === "src" || k === "filtro") return;
      var v = b[k];
      if (typeof v === "string") bits.push(k === "html" ? textOf(v) : v);
      else if (Array.isArray(v)) {
        v.forEach(function (item) {
          if (typeof item === "string") bits.push(item);
          else if (Array.isArray(item)) bits.push(item.join(" "));
          else if (item && typeof item === "object") bits.push(Object.values(item).join(" "));
        });
      }
    });
    return bits.join(" ");
  }

  function editionText() {
    var m = state.masthead;
    var bits = [m.titulo, m.kickerCentro, m.data, m.local, m.edicao];
    state.paginas.forEach(function (p) {
      bits.push(collectPageText(p));
    });
    return bits.join(" ");
  }

  function writeStats(root, st) {
    if (!root) return;
    root.querySelector('[data-c="palavras"]').textContent = String(st.palavras);
    root.querySelector('[data-c="caracteres"]').textContent = String(st.caracteres);
    root.querySelector('[data-c="laudas"]').textContent = formatLaudas(st.laudas);
    root.querySelector('[data-c="leitura"]').textContent = st.leitura + " min";
  }

  function updateCounters() {
    writeStats(els.contagemEdicao, statsFromText(editionText()));
    writeStats(els.contagemBloco, statsFromText(blockText(selectedBlock())));
  }

  function syncFromDom(target) {
    if (!target) return;
    var mast = target.getAttribute("data-mast");
    if (mast) {
      state.masthead[mast] = target.textContent.trim();
      fillMastheadPanel();
      scheduleSave();
      scheduleHistory();
      return;
    }
    var blocoEl = target.closest("[data-bloco]");
    if (!blocoEl) return;
    var pageEl = target.closest("[data-pagina]");
    var page = pageById(pageEl && pageEl.getAttribute("data-pagina"));
    var b = blockById(page, blocoEl.getAttribute("data-bloco"));
    if (!b) return;
    var campo = target.getAttribute("data-campo");
    var rico = target.getAttribute("data-rico") === "1";
    var val = rico ? sanitizeHtml(target.innerHTML) : target.textContent.trim();
    var i = target.getAttribute("data-i");
    if (campo === "item-titulo") b.itens[i].titulo = val;
    else if (campo === "item-texto") b.itens[i].texto = val;
    else if (campo === "cron-quando") b.itens[i].quando = val;
    else if (campo === "cron-texto") b.itens[i].texto = val;
    else if (campo === "sum-num") b.itens[i].num = val;
    else if (campo === "sum-nome") b.itens[i].nome = val;
    else if (campo === "sum-pag") b.itens[i].pagina = val;
    else if (campo === "th") b.cabecalho[i] = val;
    else if (campo === "td") b.linhas[target.getAttribute("data-r")][target.getAttribute("data-c")] = val;
    else if (campo === "img-legenda") {
      garantirImagens(b);
      if (b.imagens[i]) b.imagens[i].legenda = val;
    } else if (campo) b[campo] = val;
    scheduleSave();
    scheduleHistory();
  }

  function mutate(fn) {
    pushHistory();
    fn();
    persist();
    render();
  }

  function insertBlock(tipo) {
    var page = currentPage();
    if (!page) return;
    mutate(function () {
      var extra = {};
      if (tipo === "manchete" || tipo === "caderno" || tipo === "folio" || tipo === "breves" || tipo === "foto") extra.span = colsOf(page);
      if (tipo === "materia" && page.colunas === "lead") extra.span = 2;
      if (tipo === "foto-manchete" || tipo === "foto-contorno" || tipo === "galeria") {
        extra.variante = tipo === "foto-manchete" ? "manchete" : tipo === "foto-contorno" ? "contorno" : "galeria";
        extra.span = tipo === "foto-contorno" ? Math.min(2, colsOf(page)) : colsOf(page);
        if (tipo === "foto-manchete") extra.alturaMm = 90;
        if (tipo === "galeria") extra.imagens = [{ src: "", alt: "" }, { src: "", alt: "" }];
        tipo = "foto";
      }
      var b = bloco(tipo, extra);
      var idx = page.blocos.findIndex(function (x) {
        return x.id === selected.blockId;
      });
      if (idx >= 0) page.blocos.splice(idx + 1, 0, b);
      else page.blocos.push(b);
      selected.blockId = b.id;
      selected.pageId = page.id;
    });
    var novo = document.querySelector('[data-bloco="' + selected.blockId + '"]');
    if (novo) novo.scrollIntoView({ block: "center" });
  }

  function moveBlock(dir) {
    var page = pageById(selected.pageId);
    if (!page) return;
    var idx = page.blocos.findIndex(function (b) {
      return b.id === selected.blockId;
    });
    var dest = idx + dir;
    if (idx < 0 || dest < 0 || dest >= page.blocos.length) return;
    mutate(function () {
      var tmp = page.blocos[idx];
      page.blocos[idx] = page.blocos[dest];
      page.blocos[dest] = tmp;
    });
  }

  function applyPreset(name) {
    mutate(function () {
      var m = state.masthead;
      var titulo = m.titulo || "Intêmore";
      if (name === "classico") {
        state.masthead = mastheadClassico();
        state.masthead.titulo = titulo;
      } else if (name === "gazeta") {
        m.preset = "gazeta";
        m.orelhaEsq = false;
        m.orelhaDir = false;
        m.kickerEsq = "Gazeta";
        m.kickerCentro = "Edição compacta";
        m.kickerDir = "Circulação diária";
      } else if (name === "extra") {
        m.preset = "extra";
        m.orelhaEsq = true;
        m.orelhaDir = true;
        m.kickerEsq = "Plantão";
        m.kickerCentro = "Edição extraordinária";
        m.kickerDir = "Edição extra";
        m.oeKicker = "Urgente";
        m.oeForte = "Plantão";
        m.oeTexto = "Fatos em atualização";
        m.odKicker = "Nesta edição";
        m.odForte = "Extra";
        m.odTexto = "Cobertura especial";
      }
    });
  }

  function canvasParaImagem(img, cb) {
    var max = 1600;
    var lado = Math.max(img.width, img.height) || 1;
    var scale = Math.min(1, max / lado);
    var canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    var ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    var webp = canvas.toDataURL("image/webp", 0.8);
    cb(webp.indexOf("data:image/webp") === 0 ? webp : canvas.toDataURL("image/jpeg", 0.8));
  }

  function guardarImagem(dataUrl, cb) {
    fetch("/api/intemore/imagem", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ data: dataUrl }),
    })
      .then(function (r) {
        return r.json().then(function (data) {
          return { ok: r.ok, data: data };
        });
      })
      .then(function (res) {
        if (res.ok && res.data && res.data.url) cb(res.data.url);
        else cb(dataUrl);
      })
      .catch(function () {
        cb(dataUrl);
      });
  }

  function compressImage(file, cb) {
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        canvasParaImagem(img, function (data) {
          guardarImagem(data, cb);
        });
      };
      img.onerror = function () {
        cb("");
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function recomprimirUrl(url, cb) {
    var segura = srcSeguro(url);
    if (!segura || segura.indexOf("data:") === 0 || segura.indexOf("/intemore/img/") === 0) {
      cb(segura);
      return;
    }
    var img = new Image();
    img.onload = function () {
      canvasParaImagem(img, function (data) {
        guardarImagem(data, cb);
      });
    };
    img.onerror = function () {
      cb(segura);
    };
    img.src = segura;
  }

  function avisoTamanho() {
    var bytes = JSON.stringify(state || {}).length;
    if (bytes > 1500000) {
      setStatus("A edição passou de 1,5 MB. O D1 aceita no máximo 2 MB por linha; publique menos imagens ou use o R2.");
    }
    return bytes;
  }

  function fotosSemAlt() {
    var faltas = 0;
    (state.paginas || []).forEach(function (page) {
      (page.blocos || []).forEach(function (b) {
        if (b.tipo !== "foto") return;
        imagensDaFoto(b).forEach(function (item) {
          if (!String((item && item.alt) || "").trim()) faltas += 1;
        });
      });
    });
    return faltas;
  }

  function download(name, text, type) {
    var blob = new Blob([text], { type: type || "text/plain;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
    }, 500);
  }

  function exportJson() {
    download("edicao-intemore.json", JSON.stringify(state, null, 2), "application/json");
  }

  function publishedHtml(css) {
    var wasPreview = preview;
    preview = true;
    render();
    var pages = els.paginas.innerHTML;
    preview = wasPreview;
    render();
    var title = (state.masthead.titulo || "Edição") + " — jornal";
    return (
      "<!DOCTYPE html>\n<html lang=\"pt-BR\" translate=\"no\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"google\" content=\"notranslate\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>" +
      escapeHtml(title) +
      "</title>\n<style>\n" +
      css +
      "\nbody.publicado{background:#e4dfd3} .bloco-acoes,.barra,.painel,.formato,.sair-previa{display:none!important}\n</style>\n</head>\n<body class=\"publicado\">\n<div class=\"paginas\">\n" +
      pages +
      "\n</div>\n</body>\n</html>\n"
    );
  }

  function exportHtml() {
    fetch("/intemore/edicao/edicao.css?v=20261229f", { credentials: "same-origin" })
      .then(function (r) {
        return r.text();
      })
      .then(function (css) {
        download("intemore-edicao.html", publishedHtml(css), "text/html;charset=utf-8");
        setStatus("HTML exportado.");
      })
      .catch(function () {
        download("edicao.html", publishedHtml(""), "text/html;charset=utf-8");
      });
  }

  function setPreview(on) {
    preview = !!on;
    document.body.classList.toggle("preview", preview);
    els.sairPrevia.hidden = !preview;
    els.formato.hidden = true;
    render();
  }

  function bind() {
    els.barra = $("barra");
    els.status = $("status-salvo");
    els.paginas = $("paginas");
    els.zoomWrap = $("mesa-zoom");
    els.listaPaginas = $("lista-paginas");
    els.formato = $("barra-formato");
    els.sairPrevia = $("btn-sair-previa");
    els.inspetorVazio = $("inspetor-vazio");
    els.inspetorCampos = $("inspetor-campos");
    els.contagemEdicao = $("contagem-edicao");
    els.contagemBloco = $("contagem-bloco");
    els.desfazer = $("btn-desfazer");
    els.refazer = $("btn-refazer");
    els.preset = $("sel-preset");
    els.titulo = $("fld-titulo");
    els.kickerEsq = $("fld-kicker-esq");
    els.kickerCentro = $("fld-kicker-centro");
    els.kickerDir = $("fld-kicker-dir");
    els.orelhaEsq = $("fld-orelha-esq");
    els.orelhaDir = $("fld-orelha-dir");
    els.oeKicker = $("fld-oe-kicker");
    els.oeForte = $("fld-oe-forte");
    els.oeTexto = $("fld-oe-texto");
    els.odKicker = $("fld-od-kicker");
    els.odForte = $("fld-od-forte");
    els.odTexto = $("fld-od-texto");
    els.data = $("fld-data");
    els.local = $("fld-local");
    els.edicao = $("fld-edicao");
    els.colunas = $("sel-colunas");
    els.filetes = $("fld-filetes");
    els.guias = $("fld-guias");
    els.cadernoNum = $("fld-caderno-num");
    els.cadernoNome = $("fld-caderno-nome");
    els.zoom = $("fld-zoom");
    els.zoomValor = $("zoom-valor");
    els.papel = $("sel-papel");
    els.fonte = $("fld-fonte");
    els.fonteValor = $("fonte-valor");
    els.entrelinha = $("fld-entrelinha");
    els.linhaValor = $("linha-valor");
    els.tipo = $("sel-tipo");

    $("btn-desfazer").addEventListener("click", function () {
      if (!history.length) return;
      future.push(clone(state));
      state = history.pop();
      persist();
      render();
    });
    $("btn-refazer").addEventListener("click", function () {
      if (!future.length) return;
      history.push(clone(state));
      state = future.pop();
      persist();
      render();
    });
    $("btn-salvar").addEventListener("click", persist);
    $("btn-previa").addEventListener("click", function () {
      setPreview(true);
    });
    $("btn-sair-previa").addEventListener("click", function () {
      setPreview(false);
    });
    $("btn-imprimir").addEventListener("click", function () {
      window.print();
    });
    $("btn-publicar").addEventListener("click", publicarEdicao);
    $("btn-exportar-json").addEventListener("click", exportJson);
    $("btn-exportar-html").addEventListener("click", exportHtml);
    $("inp-importar").addEventListener("change", function (ev) {
      var file = ev.target.files && ev.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var parsed = JSON.parse(String(reader.result || ""));
          if (!parsed || !parsed.paginas || !parsed.masthead) throw new Error("inválido");
          mutate(function () {
            state = parsed;
            selected.pageId = state.paginas[0].id;
            selected.blockId = null;
          });
        } catch (e) {
          setStatus("JSON inválido.");
        }
      };
      reader.readAsText(file);
      ev.target.value = "";
    });

    $("btn-modelo").addEventListener("click", function () {
      if (!confirm("Restaurar o modelo Intêmore? A edição atual será substituída.")) return;
        mutate(function () {
          state = modeloIntemore();
          selected.pageId = state.paginas[0].id;
          selected.blockId = null;
        });
        fillAuto();
    });
    $("btn-branco").addEventListener("click", function () {
      if (!confirm("Começar uma edição em branco? O cabeçalho Intêmore permanece.")) return;
        mutate(function () {
          state = modeloBranco();
          selected.pageId = state.paginas[0].id;
          selected.blockId = null;
        });
        fillAuto();
    });

    $("grade-impl").addEventListener("click", function (ev) {
      var btn = ev.target.closest("[data-inserir]");
      if (btn) insertBlock(btn.getAttribute("data-inserir"));
    });

    $("btn-trocar-orelhas").addEventListener("click", function () {
      mutate(function () {
        var m = state.masthead;
        var tmp = { k: m.oeKicker, f: m.oeForte, t: m.oeTexto, s: m.orelhaEsq };
        m.oeKicker = m.odKicker;
        m.oeForte = m.odForte;
        m.oeTexto = m.odTexto;
        m.orelhaEsq = m.orelhaDir;
        m.odKicker = tmp.k;
        m.odForte = tmp.f;
        m.odTexto = tmp.t;
        m.orelhaDir = tmp.s;
      });
    });

    function mastField(el, key, isCheck) {
      el.addEventListener("input", function () {
        if (applying) return;
        state.masthead[key] = isCheck ? el.checked : el.value;
        scheduleSave();
        scheduleHistory();
        render();
      });
      el.addEventListener("change", function () {
        if (applying) return;
        state.masthead[key] = isCheck ? el.checked : el.value;
        scheduleSave();
        render();
      });
    }
    mastField(els.titulo, "titulo");
    mastField(els.kickerEsq, "kickerEsq");
    mastField(els.kickerCentro, "kickerCentro");
    mastField(els.kickerDir, "kickerDir");
    mastField(els.orelhaEsq, "orelhaEsq", true);
    mastField(els.orelhaDir, "orelhaDir", true);
    mastField(els.oeKicker, "oeKicker");
    mastField(els.oeForte, "oeForte");
    mastField(els.oeTexto, "oeTexto");
    mastField(els.odKicker, "odKicker");
    mastField(els.odForte, "odForte");
    mastField(els.odTexto, "odTexto");
    mastField(els.data, "data");
    mastField(els.local, "local");
    mastField(els.edicao, "edicao");

    els.preset.addEventListener("change", function () {
      applyPreset(els.preset.value);
    });

    els.papel.addEventListener("change", function () {
      mutate(function () {
        state.papel = els.papel.value;
      });
    });
    els.tipo.addEventListener("change", function () {
      mutate(function () {
        state.tipo = els.tipo.value;
      });
    });
    els.fonte.addEventListener("input", function () {
      state.fonte = parseInt(els.fonte.value, 10) || 16;
      els.fonteValor.textContent = state.fonte + " px";
      applyPaper();
      scheduleSave();
    });
    els.entrelinha.addEventListener("input", function () {
      state.entrelinha = (parseInt(els.entrelinha.value, 10) || 150) / 100;
      els.linhaValor.textContent = state.entrelinha.toLocaleString("pt-BR", { minimumFractionDigits: 2 });
      applyPaper();
      scheduleSave();
    });
    els.zoom.addEventListener("input", function () {
      zoom = parseInt(els.zoom.value, 10) || 100;
      els.zoomValor.textContent = zoom + "%";
      aplicarEscala();
    });
    window.addEventListener("resize", aplicarEscala);
    els.guias.addEventListener("change", function () {
      guias = els.guias.checked;
      render();
    });
    els.colunas.addEventListener("change", function () {
      mutate(function () {
        currentPage().colunas = els.colunas.value;
      });
    });
    els.filetes.addEventListener("change", function () {
      mutate(function () {
        currentPage().filetes = els.filetes.checked;
      });
    });
    els.cadernoNum.addEventListener("input", function () {
      currentPage().cadernoNum = els.cadernoNum.value;
      scheduleSave();
      var cab = document.querySelector('[data-pagina="' + selected.pageId + '"] .caderno-cab span');
      if (cab) cab.textContent = els.cadernoNum.value;
    });
    els.cadernoNome.addEventListener("input", function () {
      currentPage().cadernoNome = els.cadernoNome.value;
      scheduleSave();
      var cab = document.querySelector('[data-pagina="' + selected.pageId + '"] .caderno-cab');
      if (cab && cab.childNodes[1]) cab.childNodes[1].textContent = " " + els.cadernoNome.value;
    });

    document.querySelectorAll("[data-caderno]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var parts = btn.getAttribute("data-caderno").split("|");
        mutate(function () {
          currentPage().cadernoNum = parts[0];
          currentPage().cadernoNome = parts[1];
        });
      });
    });

    $("btn-pag-nova").addEventListener("click", function () {
      mutate(function () {
        var p = paginaBase({
          nome: "Página " + (state.paginas.length + 1),
          mostrarMasthead: false,
          cadernoNum: currentPage().cadernoNum,
          cadernoNome: currentPage().cadernoNome,
          blocos: [bloco("materia", { span: colsOf(currentPage()), titulo: "Nova página" }), bloco("folio", { pagina: String(state.paginas.length + 1) })],
        });
        state.paginas.push(p);
        selected.pageId = p.id;
        selected.blockId = null;
      });
    });
    $("btn-pag-dup").addEventListener("click", function () {
      mutate(function () {
        var src = currentPage();
        var copy = clone(src);
        copy.id = uid("p");
        copy.nome = (src.nome || "Página") + " (cópia)";
        copy.blocos.forEach(function (b) {
          b.id = uid("b");
        });
        var idx = state.paginas.findIndex(function (p) {
          return p.id === src.id;
        });
        state.paginas.splice(idx + 1, 0, copy);
        selected.pageId = copy.id;
      });
    });
    $("btn-pag-sobe").addEventListener("click", function () {
      var idx = state.paginas.findIndex(function (p) {
        return p.id === selected.pageId;
      });
      if (idx <= 0) return;
      mutate(function () {
        var tmp = state.paginas[idx - 1];
        state.paginas[idx - 1] = state.paginas[idx];
        state.paginas[idx] = tmp;
      });
    });
    $("btn-pag-desce").addEventListener("click", function () {
      var idx = state.paginas.findIndex(function (p) {
        return p.id === selected.pageId;
      });
      if (idx < 0 || idx >= state.paginas.length - 1) return;
      mutate(function () {
        var tmp = state.paginas[idx + 1];
        state.paginas[idx + 1] = state.paginas[idx];
        state.paginas[idx] = tmp;
      });
    });
    $("btn-pag-apaga").addEventListener("click", function () {
      if (state.paginas.length < 2) {
        setStatus("A edição precisa de ao menos uma página.");
        return;
      }
      if (!confirm("Remover esta página?")) return;
      mutate(function () {
        state.paginas = state.paginas.filter(function (p) {
          return p.id !== selected.pageId;
        });
        selected.pageId = state.paginas[0].id;
        selected.blockId = null;
      });
    });

    els.listaPaginas.addEventListener("click", function (ev) {
      var btn = ev.target.closest("[data-pagina]");
      if (!btn) return;
      selected.pageId = btn.getAttribute("data-pagina");
      selected.blockId = null;
      render();
      var folha = document.querySelector('[data-pagina="' + selected.pageId + '"]');
      if (folha) folha.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    els.paginas.addEventListener("click", function (ev) {
      var acao = ev.target.closest("[data-acao]");
      var blocoEl = ev.target.closest("[data-bloco]");
      var pageEl = ev.target.closest("[data-pagina]");
      if (pageEl) selected.pageId = pageEl.getAttribute("data-pagina");
      if (blocoEl) selected.blockId = blocoEl.getAttribute("data-bloco");
      if (acao && blocoEl) {
        ev.preventDefault();
        var act = acao.getAttribute("data-acao");
        if (act === "sobe") moveBlock(-1);
        else if (act === "desce") moveBlock(1);
        else if (act === "dup") {
          mutate(function () {
            var page = currentPage();
            var idx = page.blocos.findIndex(function (b) {
              return b.id === selected.blockId;
            });
            var copy = clone(page.blocos[idx]);
            copy.id = uid("b");
            page.blocos.splice(idx + 1, 0, copy);
            selected.blockId = copy.id;
          });
        } else if (act === "span") {
          mutate(function () {
            var page = currentPage();
            var b = selectedBlock();
            var cols = colsOf(page);
            b.span = (parseInt(b.span, 10) || 1) % cols + 1;
          });
        } else if (act === "apaga") {
          mutate(function () {
            var page = currentPage();
            page.blocos = page.blocos.filter(function (b) {
              return b.id !== selected.blockId;
            });
            selected.blockId = null;
          });
        }
        return;
      }
      if (blocoEl) {
        document.querySelectorAll(".bloco.selecionado").forEach(function (n) {
          n.classList.remove("selecionado");
        });
        blocoEl.classList.add("selecionado");
        fillInspector();
        fillPagePanel();
        updateCounters();
      }
    });

    els.paginas.addEventListener("input", function (ev) {
      syncFromDom(ev.target);
    });
    els.paginas.addEventListener("focusin", function (ev) {
      if (preview) return;
      if (ev.target.closest("[contenteditable='true']")) els.formato.hidden = false;
    });

    var dragId = null;
    els.paginas.addEventListener("dragstart", function (ev) {
      if (ev.target.closest("[data-alca]")) {
        ev.preventDefault();
        return;
      }
      var blocoEl = ev.target.closest("[data-bloco]");
      if (!blocoEl) return;
      dragId = blocoEl.getAttribute("data-bloco");
      ev.dataTransfer.setData("text/plain", dragId);
    });
    els.paginas.addEventListener("dragover", function (ev) {
      if (ev.target.closest("[data-bloco]")) ev.preventDefault();
    });

    var resizeFoto = null;
    els.paginas.addEventListener("pointerdown", function (ev) {
      var alca = ev.target.closest("[data-alca]");
      if (!alca || preview) return;
      var blocoEl = alca.closest("[data-bloco]");
      var pageEl = alca.closest("[data-pagina]");
      var quadro = alca.closest(".foto-quadro") || alca.closest(".foto");
      if (!blocoEl || !pageEl || !quadro) return;
      ev.preventDefault();
      ev.stopPropagation();
      var page = pageById(pageEl.getAttribute("data-pagina"));
      var b = blockById(page, blocoEl.getAttribute("data-bloco"));
      if (!b || b.tipo !== "foto") return;
      var rect = quadro.getBoundingClientRect();
      resizeFoto = {
        pageId: page.id,
        blockId: b.id,
        dir: alca.getAttribute("data-alca"),
        x: ev.clientX,
        y: ev.clientY,
        w: rect.width,
        h: rect.height,
        mm: alturaFotoMm(b),
        span: parseInt(b.span, 10) || 1,
        pct: parseInt(b.larguraPct, 10) || 100,
        cols: colsOf(page),
        corpo: (pageEl.querySelector(".corpo") || pageEl).getBoundingClientRect().width,
      };
      selected.blockId = b.id;
      selected.pageId = page.id;
    });
    document.addEventListener("pointermove", function (ev) {
      if (!resizeFoto) return;
      var page = pageById(resizeFoto.pageId);
      var b = blockById(page, resizeFoto.blockId);
      if (!b) return;
      var dx = ev.clientX - resizeFoto.x;
      var dy = ev.clientY - resizeFoto.y;
      var dir = resizeFoto.dir;
      var novoW = resizeFoto.w;
      var novoH = resizeFoto.h;
      if (dir.indexOf("e") >= 0) novoW = resizeFoto.w + dx;
      if (dir.indexOf("w") >= 0) novoW = resizeFoto.w - dx;
      if (dir.indexOf("s") >= 0) novoH = resizeFoto.h + dy;
      if (dir.indexOf("n") >= 0) novoH = resizeFoto.h - dy;
      novoW = Math.max(40, novoW);
      novoH = Math.max(30, novoH);
      var ratio = b.travar ? proporcaoValor(b.proporcao) || resizeFoto.w / resizeFoto.h : 0;
      if (ratio && (dir === "e" || dir === "w" || dir === "n" || dir === "s" || dir.length === 2)) {
        if (dir === "n" || dir === "s") novoW = novoH * ratio;
        else novoH = novoW / ratio;
      }
      var mm = Math.max(12, Math.min(280, resizeFoto.mm * (novoH / resizeFoto.h)));
      b.alturaMm = Math.round(mm);
      if (b.larguraModo === "pct") {
        b.larguraPct = Math.max(10, Math.min(100, Math.round((novoW / resizeFoto.w) * resizeFoto.pct)));
      } else {
        var colW = resizeFoto.corpo / resizeFoto.cols;
        var span = Math.round(novoW / colW);
        if (b.encaixe === false) span = Math.max(1, Math.min(resizeFoto.cols, Math.ceil(novoW / colW)));
        b.span = Math.max(1, Math.min(6, Math.min(resizeFoto.cols, span || 1)));
      }
      var blocoEl = document.querySelector('[data-bloco="' + b.id + '"]');
      if (blocoEl) {
        blocoEl.style.gridColumn = "span " + (b.span || 1);
        var fig = blocoEl.querySelector(".foto");
        if (fig && b.larguraModo === "pct") fig.style.width = b.larguraPct + "%";
        Array.prototype.forEach.call(blocoEl.querySelectorAll(".foto img, .foto-vazia"), function (el) {
          el.style.height = b.alturaMm + "mm";
        });
      }
    });
    document.addEventListener("pointerup", function () {
      if (!resizeFoto) return;
      resizeFoto = null;
      pushHistory();
      persist();
      render();
    });
    els.paginas.addEventListener("drop", function (ev) {
      var arquivos = ev.dataTransfer && ev.dataTransfer.files;
      var fotoEl = ev.target.closest("[data-bloco]");
      if (arquivos && arquivos[0] && fotoEl) {
        var pageDrop = pageById((ev.target.closest("[data-pagina]") || {}).getAttribute && ev.target.closest("[data-pagina]").getAttribute("data-pagina"));
        var blocoDrop = blockById(pageDrop, fotoEl.getAttribute("data-bloco"));
        if (blocoDrop && blocoDrop.tipo === "foto") {
          ev.preventDefault();
          var listaDrop = Array.prototype.slice.call(arquivos);
          var vagas = Math.max(0, 3 - imagensDaFoto(blocoDrop).filter(function (item) { return item && item.src; }).length);
          if (!vagas && imagensDaFoto(blocoDrop).some(function (item) { return item && item.src; })) {
            setStatus("Esta caixa aceita no máximo 3 imagens.");
            return;
          }
          listaDrop.slice(0, Math.max(1, vagas || 1)).forEach(function (file) {
            compressImage(file, function (data) {
              if (!data) return;
              mutate(function () {
                var imgs = garantirImagens(blocoDrop);
                var vazio = imgs.findIndex(function (item) { return !item.src; });
                if (vazio >= 0) imgs[vazio].src = data;
                else if (imgs.length < 3) imgs.push({ src: data, alt: "", legenda: "" });
                else setStatus("Esta caixa aceita no máximo 3 imagens.");
                garantirImagens(blocoDrop);
                avisoTamanho();
              });
            });
          });
          if (listaDrop.length > 3) setStatus("Esta caixa aceita no máximo 3 imagens.");
          return;
        }
      }
      var alvo = ev.target.closest("[data-bloco]");
      var pageEl = ev.target.closest("[data-pagina]");
      if (!alvo || !pageEl || !dragId) return;
      ev.preventDefault();
      var page = pageById(pageEl.getAttribute("data-pagina"));
      var from = page.blocos.findIndex(function (b) {
        return b.id === dragId;
      });
      var to = page.blocos.findIndex(function (b) {
        return b.id === alvo.getAttribute("data-bloco");
      });
      if (from < 0 || to < 0 || from === to) return;
      mutate(function () {
        var item = page.blocos.splice(from, 1)[0];
        page.blocos.splice(to, 0, item);
        selected.blockId = item.id;
        selected.pageId = page.id;
      });
      dragId = null;
    });

    els.inspetorCampos.addEventListener("input", function (ev) {
      var b = selectedBlock();
      if (!b) return;
      var key = ev.target.getAttribute("data-insp");
      if (!key || key === "arquivo") return;
      if (ev.target.type === "checkbox") b[key] = ev.target.checked;
      else if (key === "span" || key === "altura" || key === "larguraPct" || key === "galeriaN") b[key] = parseInt(ev.target.value, 10) || 1;
      else if (key === "alturaMm") b[key] = parseFloat(ev.target.value) || 12;
      else b[key] = ev.target.value;
      scheduleSave();
      if (key !== "src") render();
    });
    els.inspetorCampos.addEventListener("change", function (ev) {
      var b = selectedBlock();
      if (!b) return;
      if (ev.target.getAttribute("data-insp") === "arquivo") {
        var file = ev.target.files && ev.target.files[0];
        if (!file) return;
        compressImage(file, function (data) {
          if (!data) return;
          mutate(function () {
            var imgs = garantirImagens(b);
            imgs[0].src = data;
            garantirImagens(b);
            avisoTamanho();
          });
        });
        return;
      }
      if (ev.target.getAttribute("data-galeria-arquivo") != null) {
        var gi = parseInt(ev.target.getAttribute("data-galeria-arquivo"), 10);
        var gfile = ev.target.files && ev.target.files[0];
        if (!gfile) return;
        compressImage(gfile, function (data) {
          if (!data) return;
          mutate(function () {
            var imgs = garantirImagens(b);
            if (!imgs[gi]) imgs[gi] = { src: "", alt: "", legenda: "" };
            imgs[gi].src = data;
            garantirImagens(b);
            avisoTamanho();
          });
        });
        return;
      }
      if (ev.target.getAttribute("data-insp") === "src") {
        recomprimirUrl(ev.target.value.trim(), function (data) {
          mutate(function () {
            var imgs = garantirImagens(b);
            imgs[0].src = data;
            garantirImagens(b);
            avisoTamanho();
          });
        });
      }
      if (ev.target.getAttribute("data-galeria-src") != null) {
        var gs = parseInt(ev.target.getAttribute("data-galeria-src"), 10);
        recomprimirUrl(ev.target.value.trim(), function (data) {
          mutate(function () {
            var imgsSrc = garantirImagens(b);
            if (!imgsSrc[gs]) imgsSrc[gs] = { src: "", alt: "", legenda: "" };
            imgsSrc[gs].src = data;
            garantirImagens(b);
          });
        });
      }
      if (ev.target.getAttribute("data-galeria-alt") != null) {
        var ga = parseInt(ev.target.getAttribute("data-galeria-alt"), 10);
        mutate(function () {
          var imgsAlt = garantirImagens(b);
          if (!imgsAlt[ga]) imgsAlt[ga] = { src: "", alt: "", legenda: "" };
          imgsAlt[ga].alt = ev.target.value.trim();
          garantirImagens(b);
        });
      }
      if (ev.target.getAttribute("data-galeria-legenda") != null) {
        var gl = parseInt(ev.target.getAttribute("data-galeria-legenda"), 10);
        mutate(function () {
          var imgsLeg = garantirImagens(b);
          if (!imgsLeg[gl]) imgsLeg[gl] = { src: "", alt: "", legenda: "" };
          imgsLeg[gl].legenda = ev.target.value.trim();
        });
      }
      if (ev.target.getAttribute("data-insp") === "galeriaN") {
        mutate(function () {
          var n = Math.max(2, Math.min(4, parseInt(ev.target.value, 10) || 2));
          if (!b.imagens) b.imagens = [];
          while (b.imagens.length < n) b.imagens.push({ src: "", alt: "" });
          b.imagens = b.imagens.slice(0, n);
        });
      }
      if (ev.target.getAttribute("data-insp") === "proporcao" || ev.target.getAttribute("data-insp") === "variante") {
        mutate(function () {
          b[ev.target.getAttribute("data-insp")] = ev.target.value;
          if (b.proporcao && b.proporcao !== "livre") b.travar = true;
          if (b.variante === "galeria" && (!b.imagens || b.imagens.length < 2)) b.imagens = [{ src: b.src || "", alt: b.alt || "" }, { src: "", alt: "" }];
        });
      }
      if (ev.target.getAttribute("data-insp") === "estilo" || ev.target.getAttribute("data-insp") === "filtro" || ev.target.getAttribute("data-insp") === "fit" || ev.target.getAttribute("data-insp") === "foco" || ev.target.getAttribute("data-insp") === "lado" || ev.target.getAttribute("data-insp") === "larguraModo" || ev.target.getAttribute("data-insp") === "disposicao") {
        mutate(function () {
          b[ev.target.getAttribute("data-insp")] = ev.target.value;
        });
      }
    });
    els.inspetorCampos.addEventListener("click", function (ev) {
      var b = selectedBlock();
      if (!b) return;
      var selo = ev.target.getAttribute("data-selo");
      if (selo) {
        mutate(function () {
          b.texto = selo;
        });
        return;
      }
      var mover = ev.target.getAttribute("data-foto-mover");
      if (mover != null) {
        mutate(function () {
          var imgs = garantirImagens(b);
          var i = parseInt(mover, 10);
          var j = i + parseInt(ev.target.getAttribute("data-dir"), 10);
          if (j < 0 || j >= imgs.length) return;
          var tmp = imgs[i];
          imgs[i] = imgs[j];
          imgs[j] = tmp;
          garantirImagens(b);
        });
        return;
      }
      var remover = ev.target.getAttribute("data-foto-remover");
      if (remover != null) {
        mutate(function () {
          var imgs = garantirImagens(b);
          if (imgs.length <= 1) {
            imgs[0] = { src: "", alt: "", legenda: "" };
          } else imgs.splice(parseInt(remover, 10), 1);
          garantirImagens(b);
        });
        return;
      }
      var acao = ev.target.getAttribute("data-insp-acao");
      if (acao === "foto-add") {
        if (imagensDaFoto(b).length >= 3) {
          setStatus("Esta caixa aceita no máximo 3 imagens.");
          return;
        }
        mutate(function () {
          garantirImagens(b).push({ src: "", alt: "", legenda: "" });
        });
        return;
      }
      if (acao === "add-item") {
        mutate(function () {
          if (b.tipo === "breves") b.itens.push({ titulo: "Nova nota", texto: "Texto da nota." });
          if (b.tipo === "cronologia") b.itens.push({ quando: "Hora", texto: "Fato." });
          if (b.tipo === "sumario") b.itens.push({ num: "00", nome: "Seção", pagina: "1" });
        });
      }
      if (acao === "add-linha") {
        mutate(function () {
          b.linhas.push(b.cabecalho.map(function () {
            return "";
          }));
        });
      }
      if (acao === "add-col") {
        mutate(function () {
          b.cabecalho.push("Coluna");
          b.linhas.forEach(function (row) {
            row.push("");
          });
        });
      }
    });

    els.formato.addEventListener("click", function (ev) {
      var btn = ev.target.closest("[data-cmd]");
      if (!btn) return;
      var cmd = btn.getAttribute("data-cmd");
      if (cmd === "smallcaps") {
        var sel = window.getSelection();
        var txt = sel ? String(sel) : "";
        document.execCommand("insertHTML", false, '<span class="versalete">' + escapeHtml(txt) + "</span>");
      } else if (cmd === "link") {
        var url = prompt("Endereço do link:", "https://");
        if (url) document.execCommand("createLink", false, url);
      } else if (cmd === "capitular") {
        var b = selectedBlock();
        if (b && b.tipo === "materia") {
          mutate(function () {
            b.capitular = !b.capitular;
          });
        }
      } else {
        document.execCommand(cmd, false, null);
      }
    });

    document.addEventListener("keydown", function (ev) {
      var meta = ev.ctrlKey || ev.metaKey;
      if (meta && ev.key.toLowerCase() === "z") {
        ev.preventDefault();
        if (ev.shiftKey) $("btn-refazer").click();
        else $("btn-desfazer").click();
      } else if (meta && ev.key.toLowerCase() === "y") {
        ev.preventDefault();
        $("btn-refazer").click();
      } else if (meta && ev.key.toLowerCase() === "s") {
        ev.preventDefault();
        persist();
      } else if (meta && ev.key.toLowerCase() === "p") {
        ev.preventDefault();
        window.print();
      } else if (ev.key === "Escape" && preview) {
        setPreview(false);
      }
    });
  }

  function publicarEdicao() {
    var numero = numeroDaEdicao();
    if (!confirm("Publicar a edição nº " + numero + "? Ela ficará pública em /intemore/edicoes/" + numero + ". Se esse número já existir, a edição será atualizada.")) {
      return;
    }
    var faltas = fotosSemAlt();
    if (faltas && !confirm("Há " + faltas + " imagem(ns) sem texto alternativo. Publicar mesmo assim?")) return;
    if (avisoTamanho() > 1500000 && !confirm("A edição passou de 1,5 MB. O D1 limita cada linha a 2 MB. Publicar mesmo assim?")) return;
    setStatus("Publicando…");
    fetch("/intemore/edicao/edicao.css?v=20261229f", { credentials: "same-origin" })
      .then(function (r) {
        return r.text();
      })
      .then(function (css) {
        return fetch("/api/intemore/publicar", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            numero: numero,
            titulo: state.masthead.titulo || "Intêmore",
            data: state.masthead.data || "",
            html: publishedHtml(css),
            json: state,
          }),
        });
      })
      .then(function (r) {
        return r.json().then(function (data) {
          if (!r.ok) throw new Error(data.erro || "Não foi possível publicar.");
          return data;
        });
      })
      .then(function (data) {
        setStatus((data.atualizada ? "Edição atualizada: " : "Edição publicada: ") + data.url);
        window.open(data.url, "_blank", "noopener");
      })
      .catch(function (e) {
        setStatus(e.message || "Falha ao publicar.");
      });
  }

  function init() {
    bind();
    ligarMural();
    var saved = loadState();
    state = saved || modeloIntemore();
    if (!state.paginas || !state.paginas.length) state = modeloIntemore();
    selected.pageId = state.paginas[0].id;
    selected.blockId = null;
    if (window.innerWidth < 820) {
      zoom = 100;
    }
    render();
    persist();
    document.body.classList.add("js-ok");
    if (!saved) fillAuto();
    carregarMural();
  }

  function carregarMural() {
    var lista = $("lista-mural");
    if (!lista) return;
    fetch("/api/intemore/links", { credentials: "same-origin", headers: { Accept: "application/json" } })
      .then(function (r) {
        return r.json();
      })
      .then(function (data) {
        var links = (data && data.links) || [];
        if (!links.length) {
          lista.innerHTML = "<li>Nenhum link no mural ainda.</li>";
          return;
        }
        lista.innerHTML = links
          .map(function (item) {
            return (
              '<li><button type="button" data-mural-id="' +
              escapeHtml(item.id) +
              '">Remover · ' +
              escapeHtml(item.titulo) +
              "</button></li>"
            );
          })
          .join("");
      })
      .catch(function () {
        lista.innerHTML = "<li>Não foi possível ler o mural.</li>";
      });
  }

  function ligarMural() {
    var add = $("btn-mural-add");
    var lista = $("lista-mural");
    if (add) {
      add.addEventListener("click", function () {
        fetch("/api/intemore/links", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            url: $("mural-url").value,
            titulo: $("mural-titulo").value,
            fonte: $("mural-fonte").value,
            tipo: $("mural-tipo").value,
            miniatura: $("mural-miniatura").value,
          }),
        })
          .then(function (r) {
            return r.json().then(function (data) {
              if (!r.ok) throw new Error(data.erro || "Não foi possível salvar o link.");
              return data;
            });
          })
          .then(function () {
            $("mural-url").value = "";
            $("mural-titulo").value = "";
            $("mural-fonte").value = "";
            $("mural-miniatura").value = "";
            setStatus("Link adicionado ao mural.");
            carregarMural();
          })
          .catch(function (e) {
            setStatus(e.message || "Falha ao salvar o link.");
          });
      });
    }
    if (lista) {
      lista.addEventListener("click", function (ev) {
        var btn = ev.target.closest("[data-mural-id]");
        if (!btn) return;
        if (!confirm("Remover este link do mural?")) return;
        fetch("/api/intemore/links/" + encodeURIComponent(btn.getAttribute("data-mural-id")), {
          method: "DELETE",
          credentials: "same-origin",
          headers: { Accept: "application/json" },
        })
          .then(function (r) {
            return r.json().then(function (data) {
              if (!r.ok) throw new Error(data.erro || "Não foi possível remover.");
              return data;
            });
          })
          .then(function () {
            setStatus("Link removido do mural.");
            carregarMural();
          })
          .catch(function (e) {
            setStatus(e.message || "Falha ao remover o link.");
          });
      });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
