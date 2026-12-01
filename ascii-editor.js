// Editor de arte ASCII com camadas, cores e pincel. Usado no perfil (/perfil.js) e na ferramenta /f/arte.html.
// As regras de limpeza e de composição são as mesmas de functions/_lib/ascii.js (o servidor sempre revalida).
(function () {
  "use strict";
  function isEn() {
    try { return (window.BDI18n && BDI18n.lang && BDI18n.lang() === "en") || (location.hostname || "").replace(/^www\./, "") === "basediss.com"; }
    catch (e) { return false; }
  }
  function tx(pt, en) { return isEn() ? en : pt; }

  function el() { return window.BDAccount.el.apply(null, arguments); }

  // ---------- Arte ASCII (mesmas regras de functions/_lib/ascii.js) ----------
  var ASCII_LINES = 16;
  var ASCII_COLS = 48;
  var STRIP_RE = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u00AD\u200B-\u200F\u2028\u2029\u202A-\u202E\u2060-\u2064\u2066-\u206F\uFEFF\uFFF9-\uFFFB]/g;
  var MARK_RE = null, WIDE_RE = null;
  try {
    MARK_RE = new RegExp("\\p{M}", "gu");
    WIDE_RE = new RegExp("[\\p{Extended_Pictographic}\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Hangul}\\u3000-\\u303F\\uFF00-\\uFF60\\uFFE0-\\uFFE6\\u{1F000}-\\u{1FAFF}\\uFE0F]", "u");
  } catch (e) { /* navegador antigo: o servidor valida */ }

  function cpLen(str) { return Array.from(str).length; }

  var AVATAR_LINES = 8;
  var AVATAR_COLS = 16;

  // keepLead: camada (linhas vazias do topo contam para a posição; pode ficar vazia).
  function cleanAscii(raw, maxLines, maxCols, keepLead) {
    var ML = maxLines || ASCII_LINES, MC = maxCols || ASCII_COLS;
    var s = String(raw == null ? "" : raw).replace(/\r\n?/g, "\n").replace(/\t/g, "    ");
    try { s = s.normalize("NFC"); } catch (e) {}
    s = s.replace(STRIP_RE, "");
    if (MARK_RE) s = s.replace(MARK_RE, "");
    var lines = s.split("\n").map(function (l) { return l.replace(/\s+$/, ""); });
    while (lines.length && lines[lines.length - 1] === "") lines.pop();
    if (!keepLead) while (lines.length && lines[0] === "") lines.shift();
    var cols = 0, longest = 0, errs = [];
    lines.forEach(function (l, i) {
      var n = cpLen(l);
      if (n > cols) { cols = n; longest = i + 1; }
    });
    if (WIDE_RE && WIDE_RE.test(s)) errs.push(tx("Emojis e caracteres largos não são aceitos (quebram o alinhamento).", "Emojis and wide characters are not allowed (they break alignment)."));
    if (!lines.length && !keepLead) errs.push(tx("A arte está vazia.", "The art is empty."));
    if (lines.length > ML) errs.push(tx("Máximo de " + ML + " linhas (tem " + lines.length + ").", "Maximum of " + ML + " lines (there are " + lines.length + ")."));
    if (cols > MC) errs.push(tx("A linha " + longest + " tem " + cols + " colunas; o máximo é " + MC + ".", "Line " + longest + " has " + cols + " columns; the maximum is " + MC + "."));
    return { arte: lines.join("\n"), lines: lines, linhas: lines.length, colunas: cols, erros: errs };
  }

  function pad(str, n) {
    var len = cpLen(str);
    return len >= n ? str : str + new Array(n - len + 1).join(" ");
  }

  function framedText(lines, moldura) {
    if (moldura === "nenhuma") return { text: lines.join("\n"), cols: lines.reduce(function (m, l) { return Math.max(m, cpLen(l)); }, 0) };
    var w = lines.reduce(function (m, l) { return Math.max(m, cpLen(l)); }, 0);
    var bar = new Array(w + 3).join("─");
    var out = ["┌" + bar + "┐"];
    lines.forEach(function (l) { out.push("│ " + pad(l, w) + " │"); });
    out.push("└" + bar + "┘");
    return { text: out.join("\n"), cols: w + 4 };
  }

  // Bloco <pre> com textContent (nunca innerHTML): o texto é sempre escapado.
  function framedMask(lines, mask, moldura) {
    if (!mask) return null;
    var ml = String(mask).split("\n");
    if (moldura === "nenhuma") return ml.join("\n");
    var w = lines.reduce(function (m, l) { return Math.max(m, cpLen(l)); }, 0);
    var dots = function (n) { return new Array(n + 1).join("."); };
    var out = [dots(w + 4)];
    lines.forEach(function (l, i) { var m = (ml[i] || "").slice(0, cpLen(l)); out.push(".." + m + dots(w - m.length) + ".."); });
    out.push(dots(w + 4));
    return out.join("\n");
  }

  function asciiBlock(arte, moldura, label, cores) {
    var lines = String(arte || "").split("\n");
    var f = framedText(lines, moldura);
    var pre = el("pre", { class: "ascii-art" + (moldura === "nenhuma" ? " sem-moldura" : " com-moldura"), role: "img", "aria-label": label || tx("Arte ASCII", "ASCII art") });
    window.BDAccount.colorize(pre, f.text, framedMask(lines, cores, moldura));
    pre.style.setProperty("--cols", String(Math.max(f.cols, 12)));
    return el("div", { class: "ascii-wrap" }, pre);
  }



  // ---------- Pintura (cores por caractere) ----------
  // A máscara de cores fica alinhada ao texto CRU do textarea (um código por caractere digitado);
  // editar o texto desloca as cores junto (prefixo/sufixo comuns preservados).
  var STRIP1 = new RegExp("^" + STRIP_RE.source + "$");
  var MARK1 = null;
  try { MARK1 = new RegExp("^\\p{M}$", "u"); } catch (e) {}
  function cellsFrom(rawChars, keepLead) {
    var lines = [[]];
    for (var i = 0; i < rawChars.length; i++) {
      var ch = rawChars[i];
      if (ch === "\r") { if (rawChars[i + 1] === "\n") continue; lines.push([]); continue; }
      if (ch === "\n") { lines.push([]); continue; }
      if (ch === "\t") { for (var t = 0; t < 4; t++) lines[lines.length - 1].push({ ch: " ", raw: i }); continue; }
      if (STRIP1.test(ch)) continue;
      if (MARK1 && MARK1.test(ch)) continue;
      lines[lines.length - 1].push({ ch: ch, raw: i });
    }
    lines = lines.map(function (l) { var n = l.length; while (n && /\s/.test(l[n - 1].ch)) n--; return l.slice(0, n); });
    while (lines.length && !lines[lines.length - 1].length) lines.pop();
    if (!keepLead) while (lines.length && !lines[0].length) lines.shift();
    return lines;
  }
  function maskOf(cells, mk) {
    var any = false;
    var s = cells.map(function (l) {
      return l.map(function (c) { var v = /\s/.test(c.ch) ? "." : mk[c.raw] || "."; if (v !== ".") any = true; return v; }).join("");
    }).join("\n");
    return any ? s : null;
  }
  // caret: posição (em code points) do cursor depois da edição; desempata repetições ("A" digitado antes de "A").
  // fill: cor do pincel para o texto novo (digitado, colado ou que substituiu uma seleção); espaços ficam padrão.
  function shiftMask(oldChars, newChars, mk, caret, fill) {
    var a = oldChars.length, b = newChars.length;
    var sMax = caret == null ? Math.min(a, b) : Math.max(0, Math.min(b - caret, a));
    var s = 0;
    while (s < sMax && oldChars[a - 1 - s] === newChars[b - 1 - s]) s++;
    var p = 0;
    while (p < a - s && p < b - s && oldChars[p] === newChars[p]) p++;
    var mid = [];
    for (var i = p; i < b - s; i++) mid.push(fill && fill !== "." && !/\s/.test(newChars[i]) ? fill : ".");
    return mk.slice(0, p).concat(mid, mk.slice(a - s));
  }
  function maskToRaw(arte, cores) {
    var mk = [], al = String(arte || "").split("\n"), ml = String(cores || "").split("\n");
    al.forEach(function (l, i) { if (i) mk.push("."); var n = cpLen(l), m = ml[i] || ""; for (var j = 0; j < n; j++) mk.push(/^[1-8]$/.test(m.charAt(j)) ? m.charAt(j) : "."); });
    return mk;
  }

  // Desloca a camada uma casa. Não envolve nem corta: se um caractere sairia
  // da tela (maxLines × maxCols) ou cruzaria a origem, devolve ok: false.
  var MOVER_MOTIVO = {
    vazio: tx("Não há o que mover: o desenho desta camada está vazio.", "Nothing to move: this layer’s drawing is empty."),
    esquerda: tx("Não dá para mover para a esquerda: há caracteres na borda.", "Cannot move left: there are characters on the edge."),
    direita: tx("Não dá para mover para a direita: o desenho já ocupa a largura máxima.", "Cannot move right: the drawing already uses the maximum width."),
    cima: tx("Não dá para mover para cima: há caracteres na borda de cima.", "Cannot move up: there are characters on the top edge."),
    baixo: tx("Não dá para mover para baixo: o desenho já ocupa a altura máxima.", "Cannot move down: the drawing already uses the maximum height."),
  };
  function shiftLayer(arte, cores, dir, maxLines, maxCols) {
    var cells = cellsFrom(Array.from(String(arte == null ? "" : arte)), true);
    var mk = maskToRaw(arte, cores);
    if (!cells.length) return { ok: false, motivo: "vazio" };
    var dx = dir === "left" ? -1 : dir === "right" ? 1 : 0;
    var dy = dir === "up" ? -1 : dir === "down" ? 1 : 0;
    if (!dx && !dy) return { ok: false, motivo: "dir" };
    if (dx < 0 && cells.some(function (l) { return l.length && !/\s/.test(l[0].ch); })) return { ok: false, motivo: "esquerda" };
    if (dx > 0 && cells.some(function (l) { return l.length >= maxCols; })) return { ok: false, motivo: "direita" };
    if (dy < 0 && cells[0].length) return { ok: false, motivo: "cima" };
    if (dy > 0 && cells.length >= maxLines) return { ok: false, motivo: "baixo" };
    var txt = [], msk = [];
    if (dy > 0) { txt.push(""); msk.push(""); }
    for (var r = dy < 0 ? 1 : 0; r < cells.length; r++) {
      var line = cells[r], t = "", m = "";
      if (dx > 0) { t += " "; m += "."; }
      for (var c = dx < 0 ? 1 : 0; c < line.length; c++) {
        var cell = line[c];
        t += cell.ch;
        m += /\s/.test(cell.ch) ? "." : (mk[cell.raw] || ".");
      }
      txt.push(t); msk.push(m);
    }
    var arte2 = txt.join("\n");
    var cores2 = /[1-8]/.test(msk.join("")) ? msk.join("\n") : null;
    return { ok: true, arte: arte2, cores: cores2 };
  }

  var CHAR_MOTIVO = {
    sem_caractere: tx("Selecione um caractere: toque nele na grade ou coloque o cursor sobre ele.", "Select a character: tap it on the grid or place the cursor on it."),
    ocupado: tx("Não dá para mover: já tem um caractere nessa casa.", "Cannot move: that cell already has a character."),
    esquerda: tx("Não dá para mover para a esquerda: o caractere já está na borda.", "Cannot move left: the character is already on the edge."),
    direita: tx("Não dá para mover para a direita: o caractere já está na borda.", "Cannot move right: the character is already on the edge."),
    cima: tx("Não dá para mover para cima: o caractere já está na borda.", "Cannot move up: the character is already on the edge."),
    baixo: tx("Não dá para mover para baixo: o caractere já está na borda.", "Cannot move down: the character is already on the edge."),
  };
  function gridLines(arte) { return String(arte == null ? "" : arte).split("\n").map(function (l) { return Array.from(l); }); }
  function maskLines(cores) { return String(cores || "").split("\n").map(function (l) { return Array.from(l); }); }
  function chAtGrid(grid, r, c) {
    if (r < 0 || c < 0 || r >= grid.length) return " ";
    return c < grid[r].length ? grid[r][c] : " ";
  }
  function colorAtGrid(grid, ml, r, c) {
    var ch = chAtGrid(grid, r, c);
    if (/\s/.test(ch)) return ".";
    var row = ml[r] || [];
    var x = c < row.length ? row[c] : ".";
    return /^[1-8]$/.test(x) ? x : ".";
  }
  // Move um único caractere em (row, col). Não envolve, não corta, não troca com o vizinho.
  function shiftChar(arte, cores, row, col, dir, maxLines, maxCols) {
    var dx = dir === "left" ? -1 : dir === "right" ? 1 : 0;
    var dy = dir === "up" ? -1 : dir === "down" ? 1 : 0;
    if (!dx && !dy) return { ok: false, motivo: "dir" };
    var grid = gridLines(arte), ml = maskLines(cores);
    if (row == null || col == null || /\s/.test(chAtGrid(grid, row, col))) return { ok: false, motivo: "sem_caractere" };
    var nr = row + dy, nc = col + dx;
    if (nc < 0) return { ok: false, motivo: "esquerda" };
    if (nr < 0) return { ok: false, motivo: "cima" };
    if (nc >= maxCols) return { ok: false, motivo: "direita" };
    if (nr >= maxLines) return { ok: false, motivo: "baixo" };
    if (!/\s/.test(chAtGrid(grid, nr, nc))) return { ok: false, motivo: "ocupado" };
    var maxR = Math.max(grid.length - 1, nr, row);
    var txt = [], msk = [];
    for (var r = 0; r <= maxR; r++) {
      var width = Math.max(grid[r] ? grid[r].length : 0, r === nr ? nc + 1 : 0, r === row ? col + 1 : 0);
      var chars = [], cols = [];
      for (var c = 0; c < width; c++) {
        if (r === nr && c === nc) { chars.push(chAtGrid(grid, row, col)); cols.push(colorAtGrid(grid, ml, row, col)); }
        else if (r === row && c === col) { chars.push(" "); cols.push("."); }
        else { chars.push(chAtGrid(grid, r, c)); cols.push(colorAtGrid(grid, ml, r, c)); }
      }
      var n = chars.length; while (n && /\s/.test(chars[n - 1])) n--;
      txt.push(chars.slice(0, n).join("")); msk.push(cols.slice(0, n).join(""));
    }
    while (txt.length && txt[txt.length - 1] === "") { txt.pop(); msk.pop(); }
    var arte2 = txt.join("\n");
    var cores2 = /[1-8]/.test(msk.join("")) ? msk.join("\n") : null;
    return { ok: true, arte: arte2, cores: cores2, row: nr, col: nc };
  }
  function indexAt(arte, r, c) {
    var chars = Array.from(String(arte == null ? "" : arte)), rr = 0, cc = 0;
    for (var i = 0; i < chars.length; i++) {
      if (rr === r && cc === c) return i;
      if (chars[i] === "\n") { rr++; cc = 0; } else cc++;
    }
    return -1;
  }
  function utf16At(str, cp) { return Array.from(str).slice(0, cp).join("").length; }
  function cellFromCaret(text, startCp, endCp) {
    var chars = Array.from(String(text == null ? "" : text));
    function at(i) {
      if (i < 0 || i >= chars.length || chars[i] === "\n" || /\s/.test(chars[i])) return null;
      var r = 0, c = 0;
      for (var k = 0; k < i; k++) { if (chars[k] === "\n") { r++; c = 0; } else c++; }
      return { r: r, c: c };
    }
    if (endCp == null) endCp = startCp;
    if (endCp === startCp + 1) { var s = at(startCp); if (s) return s; }
    return at(startCp - 1) || at(startCp);
  }

  // ---------- Camadas (mesma regra de functions/_lib/ascii.js) ----------
  // list: [{ text, mask, idx }] de baixo para cima. Um caractere que não é espaço cobre o de baixo;
  // espaços são transparentes. origin: índice da camada de cada caractere ('.' = espaço).
  var LAYERS_MAX = 4;
  function compositeC(list) {
    var L = list.map(function (l) { return { lines: String(l.text || "").split("\n").map(function (x) { return Array.from(x); }), ml: String(l.mask || "").split("\n"), idx: l.idx }; });
    var rows = 0;
    L.forEach(function (l) { var n = l.lines.length === 1 && !l.lines[0].length ? 0 : l.lines.length; if (n > rows) rows = n; });
    var art = [], mask = [], orig = [];
    for (var r = 0; r < rows; r++) {
      var w = 0;
      L.forEach(function (l) { if (l.lines[r] && l.lines[r].length > w) w = l.lines[r].length; });
      var a = [], m = "", o = "";
      for (var c = 0; c < w; c++) {
        var ch = " ", code = ".", oi = ".";
        for (var k = L.length - 1; k >= 0; k--) {
          var x = L[k].lines[r] && L[k].lines[r][c];
          if (x != null && !/\s/.test(x)) { ch = x; var mc = (L[k].ml[r] || "").charAt(c); code = /^[1-8]$/.test(mc) ? mc : "."; oi = String(L[k].idx); break; }
        }
        a.push(ch); m += code; o += oi;
      }
      var n = a.length; while (n && /\s/.test(a[n - 1])) n--;
      art.push(a.slice(0, n).join("")); mask.push(m.slice(0, n)); orig.push(o.slice(0, n));
    }
    while (art.length && art[art.length - 1] === "") { art.pop(); mask.pop(); orig.pop(); }
    while (art.length && art[0] === "") { art.shift(); mask.shift(); orig.shift(); }
    var any = mask.some(function (x) { return /[1-8]/.test(x); });
    return { arte: art.join("\n"), cores: any ? mask.join("\n") : null, origem: orig.join("\n"), lines: art };
  }
  // Pré-visualização com as outras camadas esmaecidas (só textContent).
  function dimBlock(comp, active, moldura, framed) {
    var lines = comp.lines;
    var f = framed ? framedText(lines, moldura) : { text: comp.arte, cols: lines.reduce(function (m, l) { return Math.max(m, cpLen(l)); }, 0) };
    var fm = framed ? framedMask(lines, comp.cores || lines.map(function (l) { return new Array(cpLen(l) + 1).join("."); }).join("\n"), moldura) : (comp.cores || "");
    var fo = framed ? framedMask(lines, comp.origem, moldura) : comp.origem;
    var pre = el("pre", { class: "ascii-art ascii-layer-preview" + (framed ? (moldura === "nenhuma" ? " sem-moldura" : " com-moldura") : " sem-moldura"), role: "img", "aria-label": tx("Pré-visualização com as outras camadas esmaecidas", "Preview with the other layers faded") });
    var tl = f.text.split("\n"), ml = String(fm || "").split("\n"), ol = String(fo || "").split("\n");
    tl.forEach(function (line, i) {
      if (i) pre.appendChild(document.createTextNode("\n"));
      var chars = Array.from(line), run = "", key = "";
      function flush() { if (!run) return; var cls = key.split("|"); var sp = document.createElement("span"); sp.className = [cls[0] !== "." ? "ac-" + cls[0] : "", cls[1] === "d" ? "ascii-dim" : ""].join(" ").trim(); if (!sp.className) pre.appendChild(document.createTextNode(run)); else { sp.textContent = run; pre.appendChild(sp); } run = ""; }
      for (var j = 0; j < chars.length; j++) {
        var c = (ml[i] || "").charAt(j); if (!/^[1-8]$/.test(c) || /\s/.test(chars[j])) c = ".";
        var o = (ol[i] || "").charAt(j); var d = /^[0-9]$/.test(o) && o !== String(active) ? "d" : "";
        var k2 = c + "|" + d; if (k2 !== key) { flush(); key = k2; } run += chars[j];
      }
      flush();
    });
    pre.style.setProperty("--cols", String(Math.max(f.cols, 12)));
    return el("div", { class: "ascii-wrap" }, pre);
  }

  // ---------- Editor de arte com camadas (perfil e ferramenta /f/arte.html) ----------
  // o: { prefix, title, lines, cols, rows, kind: 'arte'|'avatar'|'livre', layers: [{arte, cores, visivel}],
  //      hint (nó), extras (nós depois das cores), previewLabel, previewWrapClass, previewHost (nó; senão fica no editor),
  //      renderPreview(preview, sc, info), onChange(api), tools (desfazer, preencher, caracteres), minFont, maxFont, minCols }
  var CHARS = ["─", "│", "┌", "┐", "└", "┘", "├", "┤", "┬", "┴", "┼", "═", "║", "╔", "╗", "╚", "╝", "╠", "╣", "╦", "╩", "╬",
    "█", "▓", "▒", "░", "▀", "▄", "▌", "▐", "■", "□", "▪", "▫", "●", "○", "◆", "◇", "▲", "▼", "◀", "▶",
    "·", "•", "°", "×", "÷", "±", "→", "←", "↑", "↓", "~", "^", "*", "#", "@", "%", "&", "+", "=", "-", "_", "/", "\\", "|", "<", ">", "(", ")", "[", "]", "{", "}", ".", ",", ":", ";", "'", "\"", "`"];

  var LS_ENCOLHIDO = "bd-ascii-editor-encolhido";

  function whenConnected(node, fn) {
    if (node.isConnected) { fn(); return function () {}; }
    var o = new MutationObserver(function () {
      if (node.isConnected) { o.disconnect(); fn(); }
    });
    o.observe(document.documentElement, { childList: true, subtree: true });
    return function () { o.disconnect(); };
  }

  function sidebarDockHost() {
    var side = document.querySelector("aside.right-sidebar") || document.querySelector(".right-sidebar");
    if (!side) return null;
    var host = document.getElementById("bd-ascii-sidebar-dock");
    if (!host) {
      host = el("div", { id: "bd-ascii-sidebar-dock", class: "ascii-sidebar-dock" });
      var header = side.querySelector(".sidebar-header");
      if (header && header.nextSibling) side.insertBefore(host, header.nextSibling);
      else if (header) side.appendChild(host);
      else side.insertBefore(host, side.firstChild);
    }
    return host;
  }

  function bindDock(dock, editorNode) {
    var cancelled = false;
    var unwatchConn = null;
    function place() {
      if (cancelled || !editorNode.isConnected) return;
      var sh = sidebarDockHost();
      if (sh) sh.appendChild(dock);
    }
    document.body.classList.add("bd-ascii-aberto");
    unwatchConn = whenConnected(editorNode, function () { if (!cancelled) place(); });
    return function destroy() {
      if (cancelled) return;
      cancelled = true;
      if (unwatchConn) unwatchConn();
      document.body.classList.remove("bd-ascii-aberto");
      if (dock.parentNode) dock.parentNode.removeChild(dock);
      var sh = document.getElementById("bd-ascii-sidebar-dock");
      if (sh && sh.parentNode) sh.parentNode.removeChild(sh);
    };
  }

  function create(o) {
    var P = o.prefix, ML = o.lines, MC = o.cols, kind = o.kind || "arte";
    var ta = el("textarea", { id: P + "-input", class: "ascii-input" + (kind === "avatar" ? " avatar-input" : "") + (kind === "livre" ? " livre-input" : ""), rows: o.rows || "12", wrap: "off", spellcheck: "false",
      autocapitalize: "off", autocomplete: "off", "aria-label": o.title, maxlength: String(o.rawMax || 4000),
      placeholder: o.placeholder || tx("Desenhe com texto. Até " + ML + " linhas × " + MC + " colunas.", "Draw with text. Up to " + ML + " lines × " + MC + " columns.") });
    var layers = [];
    var active = 0, viewMode = "tudo", rawChars = [], mk = [], brush = ".";
    function toInner(list) {
      var src = list && list.length ? list : [{ arte: "", cores: null, visivel: true }];
      return src.slice(0, LAYERS_MAX).map(function (l) { return { raw: String(l.arte || ""), mk: l.cores ? maskToRaw(l.arte, l.cores) : Array.from(String(l.arte || "")).map(function () { return "."; }), visivel: l.visivel !== false }; });
    }
    layers = toInner(o.layers);
    active = layers.length - 1;
    ta.value = layers[active].raw; rawChars = Array.from(ta.value); mk = layers[active].mk.slice();
    // Botões de controle não devem focar o textarea (no Android isso abre o teclado).
    // preventDefault em pointerdown/mousedown/touchstart; se o toque suprimir o click, o pointerup dispara a ação.
    var lastPointerTouch = false;
    function pointerIsTouch(ev) {
      if (!ev) return lastPointerTouch;
      if (ev.pointerType) return ev.pointerType === "touch" || ev.pointerType === "pen";
      if (ev.type && ev.type.indexOf("touch") === 0) return true;
      return false;
    }
    function bindNoKeyboard(btn, onActivate, opts) {
      if (!btn) return;
      var fired = false;
      function down(ev) {
        ev.preventDefault();
        lastPointerTouch = pointerIsTouch(ev) || ev.type === "touchstart";
      }
      function run(ev) {
        if (ev) ev.preventDefault();
        if (fired) return;
        fired = true;
        if (onActivate) onActivate(ev);
        if (lastPointerTouch) {
          if (document.activeElement === ta) ta.blur();
        } else if (opts && opts.focus) {
          ta.focus();
        }
        setTimeout(function () { fired = false; }, 50);
      }
      btn.addEventListener("pointerdown", down);
      btn.addEventListener("mousedown", down);
      btn.addEventListener("touchstart", down, { passive: false });
      btn.addEventListener("click", run);
      btn.addEventListener("pointerup", function (ev) {
        if (lastPointerTouch) run(ev);
      });
    }

    var NOMES = { ".": tx("padrão", "default") };
    window.BDAccount.asciiCores.forEach(function (c) { NOMES[c.c] = c.nome; });
    var typingDot = el("span", { class: "ascii-typing-dot", "aria-hidden": "true" }, "█");
    var typingName = el("strong", { class: "ascii-typing-name" });
    var typing = el("p", { class: "ascii-typing", id: P + "-digitando", "aria-live": "polite" }, typingDot, " Digitando em: ", typingName,
      el("span", { class: "ascii-typing-hint" }, tx(" — o texto novo sai nessa cor (espaços nunca têm cor)", " — new text uses this color (spaces never have a color)")));
    var palette = el("div", { class: "ascii-palette", role: "radiogroup", "aria-label": "Pincel de cor", id: P + "-paleta" });
    var swatches = [];
    function swatch(code, label, cls) {
      var b = el("button", { type: "button", class: "ascii-swatch" + (cls ? " " + cls : ""), role: "radio", "data-cor": code, title: label, "aria-label": label },
        el("span", { class: "ascii-swatch-dot" + (code === "." ? "" : " ac-" + code), "aria-hidden": "true" }, code === "." ? "⌫" : "█"), el("span", { class: "ascii-swatch-name" }, label));
      bindNoKeyboard(b, function () { brush = code; syncBrush(); changed(); });
      swatches.push(b); palette.appendChild(b);
    }
    window.BDAccount.asciiCores.forEach(function (c) { swatch(c.c, c.nome); });
    swatch(".", tx("padrão / borracha", "default / eraser"), "is-eraser");
    function syncBrush() {
      swatches.forEach(function (b) { var on = b.getAttribute("data-cor") === brush; b.setAttribute("aria-checked", on ? "true" : "false"); b.classList.toggle("is-on", on); });
      typingName.textContent = NOMES[brush] || tx("padrão", "default");
      typingName.className = "ascii-typing-name" + (brush !== "." ? " ac-" + brush : "");
      typingDot.className = "ascii-typing-dot" + (brush !== "." ? " ac-" + brush : " is-default");
      typing.className = "ascii-typing" + (brush !== "." ? " has-color" : "");
      ta.classList.remove("ac-caret-1", "ac-caret-2", "ac-caret-3", "ac-caret-4", "ac-caret-5", "ac-caret-6", "ac-caret-7", "ac-caret-8");
      if (brush !== ".") ta.classList.add("ac-caret-" + brush);
    }
    syncBrush();
    var clearColors = el("button", { type: "button", class: "ascii-btn secondary ascii-limpar", id: P + "-limpar-cores" }, tx("Limpar cores", "Clear colors"));
    var grid = el("div", { class: "ascii-paint", id: P + "-pintura", "aria-label": tx("Toque ou arraste sobre os caracteres para pintar", "Tap or drag over characters to paint") });
    var colorsBox = el("div", { class: "ascii-cores" },
      el("p", { class: "ascii-preview-label" }, tx("Cores — escolha uma cor para digitar nela, ou toque/arraste sobre os caracteres para pintar:", "Colors — pick a color to type in it, or tap/drag over characters to paint:")),
      palette, el("div", { class: "ascii-paint-scroll" }, grid), el("div", { class: "ascii-actions" }, clearColors));
    var gridWrap = grid.parentNode;
    var cells = [];
    var painting = false, pending = false;
    var selCell = null, moverModo = "desenho";
    var maxFont = o.maxFont || (kind === "avatar" ? 26 : 20), minFont = o.minFont || 10, minCols = o.minCols || (kind === "avatar" ? 16 : 24);
    function renderGrid() {
      while (grid.firstChild) grid.removeChild(grid.firstChild);
      var maxw = 1;
      cells.slice(0, ML + 8).forEach(function (line, r) {
        var row = el("div", { class: "ascii-paint-row" });
        line.slice(0, MC + 16).forEach(function (c, col) {
          var sp = /\s/.test(c.ch);
          var code = sp ? "." : mk[c.raw] || ".";
          var on = selCell && selCell.r === r && selCell.c === col && !sp;
          row.appendChild(el("span", { class: "ascii-cell" + (sp ? " is-space" : "") + (code !== "." ? " ac-" + code : "") + (on ? " is-selected" : ""), "data-raw": String(c.raw), "data-row": String(r), "data-col": String(col) }, sp ? " " : c.ch));
        });
        if (!line.length) row.appendChild(document.createTextNode(" "));
        maxw = Math.max(maxw, Math.min(line.length, MC + 16));
        grid.appendChild(row);
      });
      grid.style.setProperty("--cols", String(maxw));
      var avail = (grid.parentNode && grid.parentNode.clientWidth) || 320;
      var fs = Math.max(minFont, Math.min(maxFont, Math.floor((avail - 12) / (Math.max(maxw, minCols) * 0.62))));
      grid.style.fontSize = fs + "px";
      gridWrap.hidden = !cells.length;
    }
    function paintAt(x, y) {
      var t = document.elementFromPoint(x, y);
      if (!t || !t.classList || !t.classList.contains("ascii-cell") || t.classList.contains("is-space") || !grid.contains(t)) return;
      var raw = Number(t.getAttribute("data-raw"));
      if (mk[raw] === brush) return;
      mk[raw] = brush;
      t.className = "ascii-cell" + (brush !== "." ? " ac-" + brush : "");
      if (!pending) { pending = true; requestAnimationFrame(function () { pending = false; update(true); recordSoon(); }); }
    }
    grid.addEventListener("pointerdown", function (ev) { painting = true; try { grid.setPointerCapture(ev.pointerId); } catch (e) {} paintAt(ev.clientX, ev.clientY); ev.preventDefault(); });
    grid.addEventListener("pointermove", function (ev) { if (painting) { paintAt(ev.clientX, ev.clientY); ev.preventDefault(); } });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (n) { grid.addEventListener(n, function () { painting = false; }); });
    // Reserva para navegadores/emulações sem Pointer Events (pintar duas vezes a mesma célula não faz nada).
    grid.addEventListener("mousedown", function (ev) { painting = true; paintAt(ev.clientX, ev.clientY); ev.preventDefault(); });
    grid.addEventListener("mousemove", function (ev) { if (painting) paintAt(ev.clientX, ev.clientY); });
    document.addEventListener("mouseup", function () { painting = false; });
    grid.addEventListener("touchstart", function (ev) { var t = ev.touches[0]; if (!t) return; painting = true; paintAt(t.clientX, t.clientY); ev.preventDefault(); }, { passive: false });
    grid.addEventListener("touchmove", function (ev) { var t = ev.touches[0]; if (t) paintAt(t.clientX, t.clientY); ev.preventDefault(); }, { passive: false });
    grid.addEventListener("touchend", function () { painting = false; });
    // No modo Caractere, toque escolhe o caractere (não pinta).
    function pickChar(ev) {
      if (moverModo !== "char") return;
      var t = ev.target;
      if (!t || !t.classList || !t.classList.contains("ascii-cell") || !grid.contains(t)) return;
      ev.preventDefault();
      ev.stopPropagation();
      painting = false;
      if (t.classList.contains("is-space")) return;
      selectCell(Number(t.getAttribute("data-row")), Number(t.getAttribute("data-col")));
    }
    grid.addEventListener("pointerdown", pickChar, true);
    grid.addEventListener("mousedown", pickChar, true);
    grid.addEventListener("touchstart", pickChar, { capture: true, passive: false });
    bindNoKeyboard(clearColors, function () { mk = rawChars.map(function () { return "."; }); update(); record(); });
    var counter = el("p", { class: "ascii-counter", id: P + "-counter", "aria-live": "polite" });
    var errBox = el("ul", { class: "ascii-erros", id: P + "-erros" });
    var layersBox = el("div", { class: "ascii-camadas", id: P + "-camadas" });
    function commit() { layers[active].raw = ta.value; layers[active].mk = mk.slice(); }
    function load(i) { active = i; ta.value = layers[i].raw; rawChars = Array.from(ta.value); mk = layers[i].mk.slice(); selCell = null; renderLayers(); update(); }
    function hasContent(l) { return /\S/.test(l.raw); }
    function lbtn(cls, label, title, onClick, disabled) {
      var b = el("button", { type: "button", class: "ascii-layer-btn " + cls, title: title, "aria-label": title }, label);
      if (disabled) b.disabled = true;
      bindNoKeyboard(b, function (ev) { onClick(ev); record(); });
      return b;
    }
    function renderLayers() {
      while (layersBox.firstChild) layersBox.removeChild(layersBox.firstChild);
      var n = layers.length;
      layersBox.appendChild(el("p", { class: "ascii-preview-label" }, tx("Camadas (até " + LAYERS_MAX + ") — a de cima cobre a de baixo; espaços são transparentes. O texto, as cores e o pincel valem para a camada ativa.", "Layers (up to " + LAYERS_MAX + ") — the top one covers the one below; spaces are transparent. Text, colors and the brush apply to the active layer.")));
      var list = el("ul", { class: "ascii-layer-list", id: P + "-camadas-lista" });
      for (var i = n - 1; i >= 0; i--) (function (i) {
        var l = layers[i];
        var name = tx("Camada ", "Layer ") + (i + 1) + (n > 1 && i === 0 ? " (base)" : "") + (n > 1 && i === n - 1 ? " (topo)" : "");
        var sel = el("button", { type: "button", class: "ascii-layer-sel", "aria-pressed": i === active ? "true" : "false", "data-i": String(i) }, name, hasContent(l) ? null : el("span", { class: "ascii-layer-empty" }, tx(" · vazia", " · empty")));
        bindNoKeyboard(sel, function () { if (i === active) return; commit(); load(i); changed(); });
        list.appendChild(el("li", { class: "ascii-layer" + (i === active ? " is-active" : "") + (l.visivel ? "" : " is-hidden"), "data-i": String(i) }, sel,
          lbtn("ascii-layer-eye" + (l.visivel ? "" : " is-off"), l.visivel ? tx("◉ visível", "◉ visible") : tx("○ oculta", "○ hidden"), (l.visivel ? tx("Ocultar", "Hide") : tx("Mostrar", "Show")) + tx(" a camada ", " layer ") + (i + 1), function () { commit(); l.visivel = !l.visivel; renderLayers(); update(); }),
          lbtn("ascii-layer-up", "↑", tx("Subir a camada ", "Move layer up: ") + (i + 1), function () { commit(); var t = layers[i]; layers[i] = layers[i + 1]; layers[i + 1] = t; if (active === i) active = i + 1; else if (active === i + 1) active = i; load(active); }, i === n - 1),
          lbtn("ascii-layer-down", "↓", tx("Descer a camada ", "Move layer down: ") + (i + 1), function () { commit(); var t = layers[i]; layers[i] = layers[i - 1]; layers[i - 1] = t; if (active === i) active = i - 1; else if (active === i - 1) active = i; load(active); }, i === 0),
          lbtn("ascii-layer-del", "✕", tx("Apagar a camada ", "Delete layer ") + (i + 1), function () {
            commit();
            if (hasContent(layers[i]) && !confirm(tx("Apagar a camada ", "Delete layer ") + (i + 1) + " e o que tem nela?")) return;
            layers.splice(i, 1);
            if (active > i || active >= layers.length) active = Math.max(0, active - 1);
            load(active);
          }, n === 1)));
      })(i);
      layersBox.appendChild(list);
      var add = el("button", { type: "button", class: "ascii-btn secondary ascii-layer-add", id: P + "-camada-nova" }, tx("+ Nova camada (por cima)", "+ New layer (on top)"));
      if (n >= LAYERS_MAX) { add.disabled = true; add.textContent = tx("Máximo de " + LAYERS_MAX + " camadas", "Maximum of " + LAYERS_MAX + " layers"); }
      bindNoKeyboard(add, function () { if (layers.length >= LAYERS_MAX) return; commit(); layers.push({ raw: "", mk: [], visivel: true }); load(layers.length - 1); record(); }, { focus: true });
      layersBox.appendChild(el("div", { class: "ascii-actions ascii-layer-tools" }, add));
      if (n > 1) {
        var modes = el("fieldset", { class: "ascii-frames ascii-layer-view", id: P + "-camadas-ver" }, el("legend", null, tx("Ao editar, mostrar", "While editing, show")));
        [["tudo", tx("tudo", "all")], ["esmaecer", tx("outras esmaecidas", "others faded")], ["so", tx("só a ativa", "active only")]].forEach(function (m) {
          var input = el("input", { type: "radio", name: P + "-ver", value: m[0], id: P + "-ver-" + m[0] });
          input.checked = viewMode === m[0];
          input.addEventListener("change", function () { if (input.checked) { viewMode = m[0]; update(); changed(); } });
          modes.appendChild(el("label", { class: "ascii-radio", for: P + "-ver-" + m[0] }, input, " " + m[1]));
        });
        layersBox.appendChild(modes);
      }
      ta.setAttribute("aria-label", o.title + tx(" — camada ", " — layer ") + (active + 1));
    }
    // ---- Ferramentas (desfazer/refazer, limpar/preencher camada, caracteres) ----
    var hist = [], hidx = -1, htimer = null;
    function snapshot() { commit(); return JSON.stringify({ l: layers.map(function (l) { return [l.raw, l.mk.join(""), l.visivel]; }), a: active, v: viewMode }); }
    function restore(json) {
      var d; try { d = JSON.parse(json); } catch (e) { return false; }
      if (!d || !Array.isArray(d.l) || !d.l.length) return false;
      layers = d.l.slice(0, LAYERS_MAX).map(function (x) { var raw = String(x[0] || ""); var m = String(x[1] || "").split(""); var n = Array.from(raw).length; while (m.length < n) m.push("."); return { raw: raw, mk: m.slice(0, n), visivel: x[2] !== false }; });
      viewMode = d.v === "esmaecer" || d.v === "so" ? d.v : "tudo";
      load(Math.min(Math.max(0, d.a | 0), layers.length - 1));
      return true;
    }
    function record() {
      if (!o.tools) { changed(); return; }
      if (htimer) { clearTimeout(htimer); htimer = null; }
      var s = snapshot();
      if (s !== hist[hidx]) { hist = hist.slice(0, hidx + 1); hist.push(s); if (hist.length > 100) hist.shift(); hidx = hist.length - 1; }
      syncUndo(); changed();
    }
    function recordSoon() { if (!o.tools) { changed(); return; } if (htimer) clearTimeout(htimer); htimer = setTimeout(record, 400); }
    var undoB = null, redoB = null, toolsBar = null, picker = null, fillIn = null;
    function syncUndo() { if (undoB) { undoB.disabled = hidx <= 0; redoB.disabled = hidx >= hist.length - 1; } }
    function undo() { if (htimer) record(); if (hidx > 0) { hidx--; restore(hist[hidx]); syncUndo(); changed(); } }
    function redo() { if (htimer) record(); if (hidx < hist.length - 1) { hidx++; restore(hist[hidx]); syncUndo(); changed(); } }
    function applySel(arte, cell) {
      if (!cell) return;
      var i = indexAt(arte, cell.r, cell.c);
      if (i < 0) return;
      try { ta.setSelectionRange(utf16At(arte, i), utf16At(arte, i + 1)); } catch (e) {}
    }
    function setText(text, maskStr, cell) {
      ta.value = text;
      rawChars = Array.from(text);
      mk = maskToRaw(text, maskStr);
      if (cell) selCell = { r: cell.r, c: cell.c };
      update();
      if (cell) applySel(text, cell);
      record();
    }
    function selectCell(r, c) {
      if (r == null || c == null || r < 0 || c < 0) { selCell = null; renderGrid(); syncMover(); return; }
      selCell = { r: r, c: c };
      applySel(ta.value, selCell);
      renderGrid();
      syncMover();
    }
    function syncSelFromCaret() {
      var a = 0, b = 0;
      try {
        a = Array.from(ta.value.slice(0, ta.selectionStart)).length;
        b = Array.from(ta.value.slice(0, ta.selectionEnd)).length;
      } catch (e) { return; }
      var cell = cellFromCaret(ta.value, a, b);
      var same = (cell && selCell && cell.r === selCell.r && cell.c === selCell.c) || (!cell && !selCell);
      selCell = cell;
      if (!same) { renderGrid(); syncMover(); }
    }
    var moverBtns = {}, modoBtns = {}, moverDica = null;
    function currentMove(dir) {
      var cores = maskOf(cellsFrom(rawChars, true), mk);
      if (moverModo === "char") return shiftChar(ta.value, cores, selCell && selCell.r, selCell && selCell.c, dir, ML, MC);
      return shiftLayer(ta.value, cores, dir, ML, MC);
    }
    function syncMover() {
      var char = moverModo === "char";
      ["up", "down", "left", "right"].forEach(function (dir) {
        var b = moverBtns[dir]; if (!b) return;
        var r = currentMove(dir);
        b.disabled = !r.ok;
        var base = char ? b.getAttribute("data-label-char") : b.getAttribute("data-label-desenho");
        var dic = char ? CHAR_MOTIVO : MOVER_MOTIVO;
        b.title = r.ok ? base : (dic[r.motivo] || base);
        b.setAttribute("aria-label", b.title);
      });
      if (moverDica) moverDica.hidden = !char;
      if (grid) grid.classList.toggle("is-char-pick", char);
      Object.keys(modoBtns).forEach(function (k) {
        var on = k === moverModo;
        modoBtns[k].setAttribute("aria-checked", on ? "true" : "false");
        modoBtns[k].classList.toggle("is-on", on);
      });
    }
    function moveLayer(dir) {
      var r = shiftLayer(ta.value, maskOf(cellsFrom(rawChars, true), mk), dir, ML, MC);
      if (!r.ok) { syncMover(); return; }
      var next = null;
      if (selCell) {
        var dx = dir === "left" ? -1 : dir === "right" ? 1 : 0;
        var dy = dir === "up" ? -1 : dir === "down" ? 1 : 0;
        next = { r: selCell.r + dy, c: selCell.c + dx };
        if (next.r < 0 || next.c < 0) next = null;
      }
      setText(r.arte, r.cores, next);
    }
    function moveChar(dir) {
      if (!selCell) syncSelFromCaret();
      var r = shiftChar(ta.value, maskOf(cellsFrom(rawChars, true), mk), selCell && selCell.r, selCell && selCell.c, dir, ML, MC);
      if (!r.ok) { syncMover(); return; }
      setText(r.arte, r.cores, { r: r.row, c: r.col });
    }
    function movePad(dir) { if (moverModo === "char") moveChar(dir); else moveLayer(dir); }
    function setMoverModo(m) {
      moverModo = m === "char" ? "char" : "desenho";
      if (moverModo === "char") syncSelFromCaret();
      syncMover();
      renderGrid();
    }
    function buildMover() {
      var dirs = [
        ["up", "↑", "cima"],
        ["left", "←", "a esquerda"],
        ["right", "→", "a direita"],
        ["down", "↓", "baixo"],
      ];
      var modos = el("div", { class: "ascii-mover-modos", role: "radiogroup", "aria-label": "O que as setas movem", id: P + "-mover-modos" });
      [["desenho", tx("Desenho", "Drawing")], ["char", tx("Caractere", "Character")]].forEach(function (m) {
        var b = el("button", { type: "button", class: "ascii-mover-modo", id: P + "-mover-modo-" + m[0], role: "radio", "aria-checked": m[0] === "desenho" ? "true" : "false", "data-modo": m[0] }, m[1]);
        bindNoKeyboard(b, function () { setMoverModo(m[0]); });
        modoBtns[m[0]] = b;
        modos.appendChild(b);
      });
      var pad = el("div", { class: "ascii-mover", id: P + "-mover", role: "group", "aria-label": "Setas para mover" });
      dirs.forEach(function (d) {
        var ld = tx("Mover o desenho para ", "Move the drawing ") + d[2] + " (Alt+" + d[1] + ")";
        var lc = tx("Mover o caractere para ", "Move the character ") + d[2] + " (Alt+Shift+" + d[1] + ")";
        var b = el("button", { type: "button", class: "ascii-btn secondary ascii-mover-btn ascii-mover-" + d[0], id: P + "-mover-" + d[0], "data-mover": d[0], "data-label-desenho": ld, "data-label-char": lc, title: ld, "aria-label": ld }, d[1]);
        bindNoKeyboard(b, function () { movePad(d[0]); if (selCell) applySel(ta.value, selCell); }, { focus: true });
        moverBtns[d[0]] = b;
        pad.appendChild(b);
      });
      moverDica = el("p", { class: "ascii-mover-dica", id: P + "-mover-dica", hidden: "hidden" }, tx("Toque no caractere (ou coloque o cursor sobre ele) para selecioná-lo. A casa antiga fica vazia.", "Tap the character (or place the cursor on it) to select it. The old cell is left empty."));
      return el("div", { class: "ascii-mover-wrap" },
        el("span", { class: "ascii-mover-legend", id: P + "-mover-legenda" }, tx("Mover desenho", "Move drawing")),
        modos, pad, moverDica);
    }
    var mover = buildMover();
    ta.addEventListener("keydown", function (ev) {
      if (!ev.altKey || ev.ctrlKey || ev.metaKey) return;
      var dir = ev.key === "ArrowUp" ? "up" : ev.key === "ArrowDown" ? "down" : ev.key === "ArrowLeft" ? "left" : ev.key === "ArrowRight" ? "right" : null;
      if (!dir) return;
      ev.preventDefault();
      if (ev.shiftKey) moveChar(dir);
      else moveLayer(dir);
    });
    ["keyup", "click", "mouseup", "select"].forEach(function (n) { ta.addEventListener(n, syncSelFromCaret); });
    if (o.tools) {
      undoB = el("button", { type: "button", class: "ascii-btn secondary", id: P + "-desfazer", title: tx("Desfazer (Ctrl+Z)", "Undo (Ctrl+Z)") }, tx("↶ Desfazer", "↶ Undo"));
      redoB = el("button", { type: "button", class: "ascii-btn secondary", id: P + "-refazer", title: tx("Refazer (Ctrl+Shift+Z)", "Redo (Ctrl+Shift+Z)") }, tx("↷ Refazer", "↷ Redo"));
      var clearL = el("button", { type: "button", class: "ascii-btn secondary", id: P + "-limpar-camada" }, tx("Limpar camada", "Clear layer"));
      fillIn = el("input", { type: "text", class: "ascii-fill-char", id: P + "-preencher-char", maxlength: "2", value: ".", "aria-label": tx("Caractere para preencher", "Fill character"), size: "2" });
      var fillB = el("button", { type: "button", class: "ascii-btn secondary", id: P + "-preencher" }, tx("Preencher vazios com", "Fill empty cells with"));
      bindNoKeyboard(undoB, undo);
      bindNoKeyboard(redoB, redo);
      bindNoKeyboard(clearL, function () { if (hasContent({ raw: ta.value }) && !confirm(tx("Limpar tudo da camada ", "Clear everything on layer ") + (active + 1) + "?")) return; setText("", null); });
      bindNoKeyboard(fillB, function () {
        var ch = Array.from(fillIn.value || "")[0] || ".";
        if (/\s/.test(ch) || STRIP1.test(ch) || (WIDE_RE && WIDE_RE.test(ch))) { fillIn.value = "."; ch = "."; }
        commit();
        var H = 0, Wd = 0;
        layers.forEach(function (l) { var lc = cellsFrom(Array.from(l.raw), true); if (lc.length > H) H = lc.length; lc.forEach(function (x) { if (x.length > Wd) Wd = x.length; }); });
        if (!H || !Wd) { H = Math.min(ML, 8); Wd = Math.min(MC, 24); }
        var lc = cellsFrom(rawChars, true), txt = [], msk = [];
        for (var r = 0; r < H; r++) {
          var line = lc[r] || [], t = "", m = "";
          for (var c = 0; c < Wd; c++) {
            var cell = line[c];
            if (cell && !/\s/.test(cell.ch)) { t += cell.ch; m += mk[cell.raw] || "."; } else { t += ch; m += brush; }
          }
          txt.push(t); msk.push(m);
        }
        setText(txt.join("\n"), msk.join("\n"));
      });
      toolsBar = el("div", { class: "ascii-actions ascii-tools-bar", id: P + "-ferramentas" }, undoB, redoB, clearL, el("span", { class: "ascii-fill" }, fillB, fillIn));
      picker = el("div", { class: "ascii-chars", id: P + "-caracteres", role: "group", "aria-label": tx("Caracteres", "Characters") });
      CHARS.forEach(function (ch) {
        var b = el("button", { type: "button", class: "ascii-char", "data-ch": ch, title: "Inserir " + ch }, ch);
        bindNoKeyboard(b, function () {
          var s0 = ta.selectionStart == null ? ta.value.length : ta.selectionStart, e0 = ta.selectionEnd == null ? s0 : ta.selectionEnd;
          ta.value = ta.value.slice(0, s0) + ch + ta.value.slice(e0);
          try { ta.setSelectionRange(s0 + ch.length, s0 + ch.length); } catch (e) {}
          ta.dispatchEvent(new Event("input", { bubbles: true }));
        }, { focus: true });
        picker.appendChild(b);
      });
      ta.addEventListener("keydown", function (ev) {
        var k = (ev.key || "").toLowerCase();
        if (!(ev.ctrlKey || ev.metaKey)) return;
        if (k === "z" && !ev.shiftKey) { ev.preventDefault(); undo(); }
        else if ((k === "z" && ev.shiftKey) || k === "y") { ev.preventDefault(); redo(); }
      });
    } else {
      toolsBar = null;
    }
    var preview = el("div", { class: "ascii-preview", id: P + "-preview" });
    var previewWrap = el("div", { class: o.previewWrapClass || "ascii-preview-phone" }, preview);
    var titleEl = el("h2", { class: "ascii-editor-title" }, o.title);
    var topo = el("div", { class: "ascii-editor-topo" }, titleEl, o.hint || null, layersBox);
    var corpo = el("div", { class: "ascii-editor-corpo" });
    [toolsBar, ta, typing, counter, errBox, colorsBox].concat(o.extras || []).forEach(function (p) { if (p) corpo.appendChild(p); });
    if (!o.previewHost) {
      corpo.appendChild(el("p", { class: "ascii-preview-label" }, o.previewLabel || tx("Pré-visualização", "Preview")));
      corpo.appendChild(previewWrap);
    } else {
      o.previewHost.appendChild(el("p", { class: "ascii-preview-label" }, o.previewLabel || tx("Pré-visualização", "Preview")));
      o.previewHost.appendChild(previewWrap);
    }
    var node = el("div", { class: "ascii-editor" + (kind === "avatar" ? " avatar-editor" : "") + (kind === "livre" ? " livre-editor" : ""), id: P + "-editor" });
    var toggle = el("button", { type: "button", class: "ascii-editor-encolher", id: P + "-encolher" });
    function applyEncolhido(on) {
      node.classList.toggle("is-encolhido", !!on);
      toggle.setAttribute("aria-expanded", on ? "false" : "true");
      toggle.setAttribute("aria-label", on ? "Expandir o editor" : "Encolher o editor");
      toggle.title = on ? "Expandir o editor" : "Encolher o editor";
      toggle.textContent = on ? "▾" : "▴";
      try { localStorage.setItem(LS_ENCOLHIDO, on ? "1" : "0"); } catch (e) {}
    }
    bindNoKeyboard(toggle, function () { applyEncolhido(!node.classList.contains("is-encolhido")); });
    var encolhido = false;
    try { encolhido = localStorage.getItem(LS_ENCOLHIDO) === "1"; } catch (e) {}
    applyEncolhido(encolhido);
    var dock = el("div", { class: "ascii-dock", id: P + "-dock" });
    dock.appendChild(mover);
    if (picker) {
      dock.appendChild(el("p", { class: "ascii-dock-titulo" }, tx("Caracteres", "Characters")));
      dock.appendChild(picker);
    }
    node.appendChild(toggle);
    node.appendChild(topo);
    node.appendChild(corpo);
    var destroyDock = bindDock(dock, node);
    var goneObs = null;
    var destroyed = false;
    function destroy() {
      if (destroyed) return;
      destroyed = true;
      if (goneObs) goneObs.disconnect();
      if (destroyDock) destroyDock();
    }
    whenConnected(node, function () {
      if (destroyed) return;
      goneObs = new MutationObserver(function () {
        if (!node.isConnected) destroy();
      });
      goneObs.observe(document.body, { childList: true, subtree: true });
    });
    var cur = null;
    function layerData() {
      return layers.map(function (l, i) {
        var lc = i === active ? cells : cellsFrom(Array.from(l.raw), true);
        var m = i === active ? mk : l.mk;
        return { text: lc.map(function (x) { return x.map(function (c) { return c.ch; }).join(""); }).join("\n"), mask: maskOf(lc, m), idx: i, linhas: lc.length, colunas: lc.reduce(function (a, x) { return Math.max(a, x.length); }, 0) };
      });
    }
    function update(fromPaint) {
      if (!fromPaint) { cells = cellsFrom(rawChars, true); renderGrid(); }
      var n = layers.length;
      var LD = layerData();
      var errs = [];
      layers.forEach(function (l, i) {
        cleanAscii(i === active ? ta.value : l.raw, ML, MC, true).erros.forEach(function (e) { errs.push((n > 1 ? tx("Camada ", "Layer ") + (i + 1) + ": " : "") + e); });
      });
      var comp = compositeC(LD.filter(function (d, i) { return layers[i].visivel; }));
      if (!comp.arte) errs.push(layers.some(function (l) { return !l.visivel && hasContent(l); }) ? tx("A arte está vazia: as camadas com desenho estão ocultas.", "The art is empty: the layers with a drawing are hidden.") : tx("A arte está vazia.", "The art is empty."));
      var cols = comp.lines.reduce(function (m, l) { return Math.max(m, cpLen(l)); }, 0);
      cur = { erros: errs, texto: comp.arte, mascara: comp.cores, linhas: comp.lines.length, colunas: cols, camadas: LD, comp: comp };
      counter.textContent = "Linhas: " + cur.linhas + "/" + ML + " · Colunas: " + Math.min(cols, 999) + "/" + MC +
        " · " + cpLen(comp.arte) + tx(" caracteres", " characters") + (n > 1 ? tx(" · editando a camada ", " · editing layer ") + (active + 1) + " de " + n : "");
      counter.className = "ascii-counter" + (errs.length ? " erro" : "");
      while (errBox.firstChild) errBox.removeChild(errBox.firstChild);
      errs.forEach(function (e) { errBox.appendChild(el("li", null, e)); });
      while (preview.firstChild) preview.removeChild(preview.firstChild);
      var shownComp = viewMode === "so" && n > 1 ? compositeC([LD[active]]) : comp;
      var ok = shownComp.lines.length && !(WIDE_RE && WIDE_RE.test(shownComp.arte));
      var PL = Math.max(40, ML), PC = Math.max(80, MC);
      var cut = function (c) { var ls = c.lines.slice(0, PL).map(function (l) { return Array.from(l).slice(0, PC).join(""); }); return { lines: ls, arte: ls.join("\n"), cores: c.cores ? c.cores.split("\n").slice(0, PL).map(function (x) { return x.slice(0, PC); }).join("\n") : null, origem: c.origem.split("\n").slice(0, PL).map(function (x) { return x.slice(0, PC); }).join("\n") }; };
      if (!ok) preview.appendChild(el("p", { class: "ascii-vazio" }, viewMode === "so" && n > 1 ? tx("A camada ativa está vazia.", "The active layer is empty.") : tx("A pré-visualização aparece aqui.", "The preview appears here.")));
      else o.renderPreview(preview, cut(shownComp), { dim: viewMode === "esmaecer" && n > 1, active: active, n: n });
      syncMover();
      if (o.onUpdate) o.onUpdate(api);
    }
    function changed() { if (o.onChange) o.onChange(api); }
    ta.addEventListener("input", function () {
      var nc = Array.from(ta.value);
      var caret = null;
      try { caret = Array.from(ta.value.slice(0, ta.selectionEnd)).length; } catch (e) { caret = null; }
      mk = shiftMask(rawChars, nc, mk, caret, brush);
      rawChars = nc;
      var had = hasContent(layers[active]); commit();
      if (hasContent(layers[active]) !== had) renderLayers(); // atualiza o " · vazia" da lista
      selCell = caret != null ? cellFromCaret(ta.value, caret, caret) : null;
      update();
      recordSoon();
    });
    var api = {
      node: node, ta: ta, preview: preview, destroy: destroy,
      update: function () { update(); },
      state: function () { return cur; },
      // Camadas como o servidor recebe: [{ arte, cores, visivel }] (posições preservadas).
      layersData: function () { return cur.camadas.map(function (d, i) { return { arte: d.text, cores: d.mask, visivel: layers[i].visivel }; }); },
      setLayers: function (list) { layers = toInner(list); viewMode = "tudo"; load(layers.length - 1); record(); },
      snapshot: snapshot,
      restore: function (json) { var ok = restore(json); if (ok) { hist = []; hidx = -1; record(); } return ok; },
      focus: function () { ta.focus(); },
      active: function () { return active; },
    };
    renderLayers();
    update();
    if (o.tools) { hist = [snapshot()]; hidx = 0; syncUndo(); }
    return api;
  }

  window.BDAsciiEditor = {
    create: create,
    LAYERS_MAX: LAYERS_MAX,
    CHARS: CHARS,
    util: {
      ASCII_LINES: ASCII_LINES, ASCII_COLS: ASCII_COLS, AVATAR_LINES: AVATAR_LINES, AVATAR_COLS: AVATAR_COLS,
      WIDE_RE: WIDE_RE, cpLen: cpLen, cleanAscii: cleanAscii, framedText: framedText, framedMask: framedMask, asciiBlock: asciiBlock,
      cellsFrom: cellsFrom, maskOf: maskOf, shiftMask: shiftMask, maskToRaw: maskToRaw, shiftLayer: shiftLayer, shiftChar: shiftChar, cellFromCaret: cellFromCaret, indexAt: indexAt, MOVER_MOTIVO: MOVER_MOTIVO, CHAR_MOTIVO: CHAR_MOTIVO, compositeC: compositeC, dimBlock: dimBlock,
    },
  };
})();
