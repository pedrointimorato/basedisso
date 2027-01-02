/**
 * Editor de panfletos (/f/panfletos/).
 * Modelos em modelos/. Edição, imagens e cores ficam só neste navegador.
 */
(function () {
    const STORAGE_KEY = "basedisso-panfletos";
    const SITE = "https://basedisso.com";
    const MODELOS = [
        {
            id: "ferramentas-folheto",
            arquivo: "modelos/basedisso-ferramentas-folheto.html",
            nome: "Quatro ferramentas prontas no navegador",
            kicker: "Folheto vitrine · A4 vertical",
            desc: "Cabeçalho escuro e grade com as quatro ferramentas do basedisso."
        },
        {
            id: "ferramentas-panfleto",
            arquivo: "modelos/basedisso-ferramentas-panfleto.html",
            nome: "Guia de bolso",
            kicker: "Guia de bolso · A4 horizontal",
            desc: "Tríptico com capa escura, situações de uso e diretório do site."
        },
        {
            id: "branco",
            arquivo: "",
            nome: "Em branco",
            kicker: "Folha livre · A4 vertical",
            desc: "Comece com título, texto e um espaço para imagem."
        }
    ];

    const FONTES = [
        { id: "serif", label: "Serifada", css: 'Georgia,"Times New Roman","Liberation Serif",serif' },
        { id: "sans", label: "Sem serifa", css: '"Helvetica Neue",Helvetica,Arial,"Liberation Sans",sans-serif' },
        { id: "mono", label: "Monoespaçada", css: 'ui-monospace,"SFMono-Regular",Menlo,Consolas,"Liberation Mono",monospace' },
        { id: "heavy", label: "Pesada", css: 'Impact,"Arial Black","Helvetica Neue",Arial,sans-serif' },
        { id: "times", label: "Times", css: '"Times New Roman",Times,Georgia,serif' },
        { id: "system", label: "Do sistema", css: 'system-ui,-apple-system,"Segoe UI",sans-serif' }
    ];

    const BRANCO = `<!DOCTYPE html>
<html lang="pt-BR" translate="no">
<head>
<meta charset="utf-8">
<meta name="google" content="notranslate">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Panfleto em branco</title>
<style>
@page{size:A4 portrait;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
:root{--papel:#f8f7f3;--tinta:#1b1713;--destaque:#8c1d1d;--serif:Georgia,"Times New Roman",serif;--sans:"Helvetica Neue",Helvetica,Arial,sans-serif}
body{background:#e4dfd3;color:var(--tinta);font-family:var(--serif)}
.palco{padding:32px 24px 44px}
.folha{max-width:794px;margin:0 auto;background:var(--papel);min-height:1000px;padding:48px 42px;box-shadow:0 2px 4px rgba(0,0,0,.12),0 18px 45px rgba(30,24,15,.18)}
.kicker{font-family:var(--sans);font-size:.75rem;letter-spacing:.14em;text-transform:uppercase;color:var(--destaque);font-weight:700}
h1{font-size:2.6rem;line-height:1.05;margin:12px 0 16px}
p{font-size:1.05rem;line-height:1.5;margin:0 0 14px}
img.foto{display:block;width:100%;max-height:280px;object-fit:cover;margin:18px 0;background:#efe8d8}
@media print{
 html,body{background:var(--papel)!important}
 .palco{padding:0!important}
 .folha{max-width:none!important;min-height:297mm;box-shadow:none!important;padding:16mm}
}
</style>
</head>
<body>
<div class="palco">
<article class="folha">
<p class="kicker">Panfleto</p>
<h1>Título do panfleto</h1>
<p>Clique neste texto para editar. Troque a imagem abaixo por um arquivo ou por um endereço.</p>
<img class="foto" alt="Imagem do panfleto" src="data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="360"><rect width="100%" height="100%" fill="#efe8d8"/><text x="50%" y="50%" text-anchor="middle" fill="#6c6255" font-family="Georgia,serif" font-size="28">Imagem</text></svg>')}">
<p>Escreva aqui o recado, o endereço e a data.</p>
</article>
</div>
</body>
</html>`;

    const galeria = document.getElementById("panfletos-galeria");
    const editor = document.getElementById("panfletos-editor");
    const cards = document.getElementById("panfletos-cards");
    const projetosEl = document.getElementById("panfletos-projetos");
    const frame = document.getElementById("panfletos-frame");
    const palcoWrap = document.getElementById("panfletos-palco-wrap");
    const escala = document.getElementById("panfletos-escala");
    const statusEl = document.getElementById("panfletos-status");
    const galeriaStatus = document.getElementById("panfletos-galeria-status");
    const autosaveEl = document.getElementById("panfletos-autosave");
    const nomeEl = document.getElementById("panfletos-modelo-nome");
    const coresEl = document.getElementById("panfletos-cores");
    const fontesEl = document.getElementById("panfletos-fontes");
    const alvoEl = document.getElementById("panfletos-imagem-alvo");

    let modeloAtual = null;
    let projetoAtual = null;
    let htmlOriginal = "";
    let htmlVerso = "";
    let paginas = [];
    let paginaAtual = 0;
    let historico = [];
    let histIndex = -1;
    let aplicando = false;
    let alvoImagem = null;
    let alvoFundo = null;
    let caixaSelecionada = null;
    let ultimaCaixa = null;
    let elementoCaixa = null;
    let insercaoCaixa = false;
    let modoCaixa = false;
    let temaEscuro = true;
    let mostrarDobrasExport = false;
    let dobraSelecionada = null;
    let dobraGesto = null;
    let formatoImagemPendente = null;
    let exportandoImagem = false;
    const TEMA_CSS = "html.panfleto-sem-escuro .tp-capa,html.panfleto-sem-escuro .f-head{background:#fff!important;color:#181c20!important}html.panfleto-sem-escuro .tp-capa .porque p:last-child,html.panfleto-sem-escuro .tp-capa .painel-meta,html.panfleto-sem-escuro .tp-capa .mini-n,html.panfleto-sem-escuro .f-head>p,html.panfleto-sem-escuro .f-head>p a{color:#181c20!important}html.panfleto-sem-escuro .mini-icon{background:#f3f4f6!important}html.panfleto-sem-escuro .tp-capa .kicker,html.panfleto-sem-escuro .f-head .kicker{color:#0f766e!important}";
    const SOBRANCELHA_CSS = ".kicker,.panfleto-sobrancelha{font-family:var(--sans,\"Helvetica Neue\",Helvetica,Arial,sans-serif);font-size:.72rem;font-weight:700;letter-spacing:.16em;text-transform:uppercase;line-height:1.3;color:var(--teal,var(--destaque,#0f766e))}.tp-capa .kicker,.f-head .kicker,.tp-capa .panfleto-sobrancelha,.f-head .panfleto-sobrancelha{color:#5eead4}.panfleto-caixa-miolo .kicker{margin:0}";
    let caixaGesto = null;
    let ignorarCliqueCaixa = false;
    let fundoPos = "50% 50%";
    let saveTimer = 0;
    let editTimer = 0;
    let sujo = false;
    let toqueX = 0;
    let toqueY = 0;

    function st(texto, tipo) {
        statusEl.textContent = texto || "";
        statusEl.className = "panfletos-status" + (tipo ? " " + tipo : "");
    }

    function modeloPorId(id) {
        return MODELOS.find((m) => m.id === id) || null;
    }

    function doc() {
        return frame.contentDocument;
    }

    function novoId() {
        return "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    }

    function lerLoja() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return { projetos: [] };
            const data = JSON.parse(raw);
            if (data && Array.isArray(data.projetos)) {
                data.projetos = data.projetos.map(normalizarProjeto);
                return data;
            }
            if (data && typeof data.html === "string" && data.modelo) {
                return {
                    projetos: [normalizarProjeto({
                        id: novoId(),
                        modelo: data.modelo,
                        nome: (modeloPorId(data.modelo) || {}).nome || "Panfleto",
                        html: data.html,
                        em: data.em || Date.now()
                    })]
                };
            }
        } catch (e) { /* loja ilegível */ }
        return { projetos: [] };
    }

    function gravarLoja(loja) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(loja));
    }

    function projetosDoModelo(modeloId) {
        return lerLoja().projetos.filter((p) => p.modelo === modeloId).sort((a, b) => (b.em || 0) - (a.em || 0));
    }

    function projetoPorId(id) {
        return lerLoja().projetos.find((p) => p.id === id) || null;
    }

    function tirarImpressao(raiz) {
        if (!raiz || !raiz.querySelectorAll) return;
        raiz.querySelectorAll(".utility, .imprimir").forEach((el) => el.remove());
        raiz.querySelectorAll("button").forEach((el) => {
            if (/imprimir\s*\/\s*pdf/i.test(el.textContent || "")) el.remove();
        });
    }

    function tirarNavHtml(html) {
        const texto = String(html || "");
        if (!texto) return "";
        try {
            const parsed = new DOMParser().parseFromString(texto, "text/html");
            tirarImpressao(parsed);
            return "<!DOCTYPE html>\n" + parsed.documentElement.outerHTML;
        } catch (e) {
            return texto.replace(/<div class="utility">[\s\S]*?<\/div>\s*<\/div>/i, "");
        }
    }

    function paginasDe(projeto) {
        if (projeto && Array.isArray(projeto.paginas) && projeto.paginas.length) {
            const lista = projeto.paginas.map((html) => tirarNavHtml(html)).filter(Boolean);
            if (lista.length) return lista;
        }
        if (projeto && typeof projeto.html === "string" && projeto.html) {
            return [tirarNavHtml(projeto.html)];
        }
        return [];
    }

    function normalizarProjeto(projeto) {
        if (!projeto || typeof projeto !== "object") return projeto;
        const lista = paginasDe(projeto);
        if (lista.length) {
            projeto.paginas = lista;
            projeto.html = lista[0];
        }
        return projeto;
    }

    function capturarPaginaAtual() {
        if (!paginas.length) return;
        const html = htmlLimpo(false);
        if (html) paginas[paginaAtual] = html;
    }

    function instantaneo() {
        capturarPaginaAtual();
        return JSON.stringify({ paginas: paginas.slice(), paginaAtual: paginaAtual, escuro: temaEscuro, mostrarDobras: mostrarDobrasExport });
    }

    function baixar(blob, nome) {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = nome;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    }

    function absolutizar(href) {
        if (!href) return href;
        if (/^(https?:|mailto:|data:|blob:|#)/i.test(href)) return href;
        if (href.startsWith("//")) return "https:" + href;
        if (href.startsWith("/")) return SITE + href;
        if (href === "index.html") return SITE + "/f/panfletos/modelos/index.html";
        if (/^[\w.-]+\.html$/.test(href)) return SITE + "/f/panfletos/modelos/" + href;
        return SITE + "/f/panfletos/" + href.replace(/^\.\//, "");
    }

    function limparDocumento(clone, paraArquivo) {
        tirarImpressao(clone);
        clone.querySelectorAll("[contenteditable]").forEach((el) => el.removeAttribute("contenteditable"));
        clone.querySelectorAll("[data-panfleto-edit]").forEach((el) => {
            el.removeAttribute("data-panfleto-edit");
            el.removeAttribute("spellcheck");
        });
        clone.querySelectorAll(".panfleto-alvo, .panfleto-selecao, .panfleto-alvo-painel").forEach((el) => {
            el.classList.remove("panfleto-alvo");
            el.classList.remove("panfleto-selecao");
            el.classList.remove("panfleto-alvo-painel");
        });
        clone.querySelectorAll(".panfleto-medida").forEach((el) => el.remove());
        clone.querySelectorAll(".panfleto-medida-host").forEach((el) => el.classList.remove("panfleto-medida-host"));
        clone.querySelectorAll("[data-panfleto-ui]").forEach((el) => el.remove());
        clone.querySelectorAll(".panfleto-dobra.is-selecionada").forEach((el) => el.classList.remove("is-selecionada"));
        clone.querySelectorAll(".panfleto-dobra-medida").forEach((el) => el.remove());
        clone.querySelectorAll(".panfleto-caixa.is-selecionada").forEach((el) => el.classList.remove("is-selecionada"));
        clone.querySelectorAll(".panfleto-container.is-selecionado").forEach((el) => el.classList.remove("is-selecionado"));
        clone.querySelectorAll("[data-panfleto-movel]").forEach((el) => el.removeAttribute("data-panfleto-movel"));
        clone.querySelectorAll(".panfleto-movel-sel").forEach((el) => el.classList.remove("panfleto-movel-sel"));
        const estilo = clone.querySelector("#panfleto-editor-style");
        if (estilo) estilo.remove();
        if (paraArquivo) {
            clone.querySelectorAll("[href]").forEach((el) => {
                el.setAttribute("href", absolutizar(el.getAttribute("href")));
            });
        }
        return "<!DOCTYPE html>\n" + clone.outerHTML;
    }

    function htmlLimpoDe(html, paraArquivo) {
        const parsed = new DOMParser().parseFromString(tirarNavHtml(html), "text/html");
        return limparDocumento(parsed.documentElement, paraArquivo);
    }

    function aplicarTemaNoDocumento(d) {
        if (!d || !d.documentElement) return;
        d.documentElement.classList.toggle("panfleto-sem-escuro", !temaEscuro);
        d.documentElement.classList.toggle("panfleto-mostrar-dobras", !!mostrarDobrasExport);
        d.documentElement.classList.remove("panfleto-sem-cores");
        let estilo = d.getElementById("panfleto-tema");
        if (!estilo) {
            estilo = d.createElement("style");
            estilo.id = "panfleto-tema";
            (d.head || d.documentElement).appendChild(estilo);
        }
        estilo.textContent = TEMA_CSS;
    }

    function aplicarTemaNoHtml(html) {
        const parsed = new DOMParser().parseFromString(tirarNavHtml(html), "text/html");
        aplicarTemaNoDocumento(parsed);
        return "<!DOCTYPE html>\n" + parsed.documentElement.outerHTML;
    }

    function sincronizarTemaControles() {
        const escuro = document.getElementById("panfletos-tema-escuro");
        if (escuro) escuro.checked = temaEscuro;
        const dobras = document.getElementById("panfletos-dobras-exportar");
        if (dobras) dobras.checked = mostrarDobrasExport;
    }

    function definirTema(escuro) {
        temaEscuro = !!escuro;
        capturarPaginaAtual();
        paginas = paginas.map(aplicarTemaNoHtml);
        sincronizarTemaControles();
        aplicarHtml(paginas[paginaAtual], true);
    }

    function lerTemaDoProjeto(projeto) {
        temaEscuro = !projeto || projeto.escuro !== false;
        mostrarDobrasExport = !!(projeto && projeto.mostrarDobras);
        sincronizarTemaControles();
    }

    function htmlLimpo(paraArquivo) {
        const d = doc();
        if (!d || !d.documentElement) return "";
        return limparDocumento(d.documentElement.cloneNode(true), paraArquivo);
    }

    function paginaEmBranco(baseHtml) {
        const parsed = new DOMParser().parseFromString(tirarNavHtml(baseHtml || htmlOriginal || BRANCO), "text/html");
        const folha = parsed.querySelector(".folha") || parsed.body;
        if (folha.classList.contains("triptico")) {
            folha.innerHTML = '<section class="painel"><p class="kicker">Painel</p><h2>Título</h2><p>Clique para editar este painel.</p></section><section class="painel"><span class="dobra">Dobra 1</span><p class="kicker">Painel</p><h2>Título</h2><p>Clique para editar este painel.</p></section><section class="painel"><span class="dobra">Dobra 2</span><p class="kicker">Painel</p><h2>Título</h2><p>Clique para editar este painel.</p></section>';
        } else {
            folha.innerHTML = '<p class="kicker">Página nova</p><h1>Título da página</h1><p>Clique neste texto para editar. Esta página usa o mesmo formato do modelo.</p>';
        }
        return "<!DOCTYPE html>\n" + parsed.documentElement.outerHTML;
    }

    function marcarDobrasNoHtml(html) {
        if (!html) return "";
        const parsed = new DOMParser().parseFromString(html, "text/html");
        parsed.documentElement.classList.toggle("panfleto-mostrar-dobras", !!mostrarDobrasExport);
        return "<!DOCTYPE html>\n" + parsed.documentElement.outerHTML;
    }

    function htmlCombinado(paraArquivo) {
        capturarPaginaAtual();
        const limpas = paginas.map((html) => htmlLimpoDe(html, paraArquivo));
        if (limpas.length <= 1) return marcarDobrasNoHtml(limpas[0] || "");
        const primeira = new DOMParser().parseFromString(limpas[0], "text/html");
        const estilos = [];
        limpas.forEach(function (html) {
            const parsed = new DOMParser().parseFromString(html, "text/html");
            parsed.querySelectorAll("style").forEach(function (s) {
                const css = s.textContent.replace(/:root/g, ".folha-pagina");
                if (estilos.indexOf(css) === -1) estilos.push(css);
            });
        });
        const secoes = limpas.map(function (html, i) {
            const parsed = new DOMParser().parseFromString(html, "text/html");
            const estiloRaiz = parsed.documentElement.getAttribute("style") || "";
            const miolo = parsed.body ? parsed.body.innerHTML : "";
            return '<section class="folha-pagina" data-pagina="' + (i + 1) + '" style="' + estiloRaiz.replace(/"/g, "&quot;") + '">' + miolo + "</section>";
        }).join("\n");
        const titulo = (primeira.querySelector("title") && primeira.querySelector("title").textContent) || "Panfleto";
        const classes = (temaEscuro ? "" : "panfleto-sem-escuro") + (mostrarDobrasExport ? " panfleto-mostrar-dobras" : "");
        return "<!DOCTYPE html>\n<html lang=\"pt-BR\" translate=\"no\" class=\"" + classes.trim() + "\"><head><meta charset=\"utf-8\"><meta name=\"google\" content=\"notranslate\"><title>" + titulo + "</title><style>" + estilos.join("\n") + "\n" + FUNDO_CSS + "\n" + TEMA_CSS + "\n" + SOBRANCELHA_CSS + "\n.folha-pagina{break-after:page;page-break-after:always}.folha-pagina:last-child{break-after:auto;page-break-after:auto}@media print{.dobra{display:none!important}*{print-color-adjust:exact!important;-webkit-print-color-adjust:exact!important}.folha-pagina{break-after:page;page-break-after:always}.folha-pagina:last-child{break-after:auto;page-break-after:auto}}</style></head><body>" + secoes + "</body></html>";
    }

    function limparSelecao() {
        const d = doc();
        if (!d) return;
        d.querySelectorAll(".panfleto-caixa-rascunho").forEach((el) => el.remove());
        d.querySelectorAll(".panfleto-caixa.is-selecionada").forEach((el) => el.classList.remove("is-selecionada"));
        caixaSelecionada = null;
        d.querySelectorAll(".panfleto-alvo, .panfleto-selecao").forEach((el) => {
            el.classList.remove("panfleto-alvo");
            el.classList.remove("panfleto-selecao");
        });
        if (d.activeElement && d.activeElement.blur) d.activeElement.blur();
        alvoImagem = null;
    }

    function empilhar() {
        if (aplicando) return;
        const snap = instantaneo();
        if (!snap || snap === "{\"paginas\":[],\"paginaAtual\":0}") return;
        if (historico[histIndex] === snap) {
            agendarSalvar();
            return;
        }
        historico = historico.slice(0, histIndex + 1);
        historico.push(snap);
        if (historico.length > 40) historico.shift();
        histIndex = historico.length - 1;
        sujo = true;
        agendarSalvar();
        montarFaixa();
    }

    function agendarSalvar() {
        sujo = true;
        clearTimeout(saveTimer);
        saveTimer = setTimeout(salvar, 250);
    }

    function salvar() {
        clearTimeout(saveTimer);
        saveTimer = 0;
        if (!modeloAtual || !projetoAtual) return;
        if (editor.classList.contains("is-hidden")) return;
        capturarPaginaAtual();
        const html = paginas[0] || "";
        if (!html) return;
        try {
            const loja = lerLoja();
            const atual = loja.projetos.find((p) => p.id === projetoAtual.id);
            if (atual) {
                atual.html = html;
                atual.paginas = paginas.slice();
                atual.em = Date.now();
                atual.nome = projetoAtual.nome;
                atual.modelo = modeloAtual.id;
                atual.escuro = temaEscuro;
                atual.mostrarDobras = mostrarDobrasExport;
            } else {
                loja.projetos.push({
                    id: projetoAtual.id,
                    modelo: modeloAtual.id,
                    nome: projetoAtual.nome,
                    html: html,
                    paginas: paginas.slice(),
                    escuro: temaEscuro,
                    mostrarDobras: mostrarDobrasExport,
                    em: Date.now()
                });
            }
            gravarLoja(loja);
            projetoAtual.html = html;
            projetoAtual.paginas = paginas.slice();
            sujo = false;
            autosaveEl.textContent = "Salvo automaticamente neste navegador.";
        } catch (e) {
            autosaveEl.textContent = "Não deu para salvar neste navegador. Baixe o HTML para não perder o trabalho.";
        }
    }

    function flushSalvar() {
        if (!sujo && !saveTimer && !editTimer) return;
        clearTimeout(editTimer);
        editTimer = 0;
        if (!aplicando) empilhar();
        salvar();
    }

    function marcarEditaveis(d) {
        const raiz = d.querySelector(".folha") || d.body;
        const todos = raiz.querySelectorAll("*");
        todos.forEach((el) => {
            if (el.closest("svg")) return;
            if (el.closest("[data-panfleto-caixa]") && !el.closest(".panfleto-caixa-miolo")) return;
            if (el.matches("script,style,svg,img,button,input,textarea,select")) return;
            let temTexto = false;
            for (const no of el.childNodes) {
                if (no.nodeType === 3 && no.textContent.trim()) temTexto = true;
            }
            if (!temTexto) return;
            el.setAttribute("contenteditable", "true");
            el.setAttribute("data-panfleto-edit", "1");
            el.setAttribute("spellcheck", "true");
        });
    }

    function estiloEditor(d) {
        if (d.getElementById("panfleto-editor-style")) return;
        const s = d.createElement("style");
        s.id = "panfleto-editor-style";
        s.textContent = "[contenteditable=true]{outline:none}[contenteditable=true]:focus{outline:2px solid #1f3a5f;outline-offset:2px}.panfleto-alvo{outline:3px solid #8c1d1d!important;outline-offset:2px}.panfleto-alvo-painel{outline:2px solid #1f3a5f;outline-offset:-2px}.panfleto-selecao{outline:2px solid #1f3a5f!important;outline-offset:2px}.panfleto-medida-host{position:relative}.panfleto-medida{position:absolute;z-index:5;top:0;right:0;transform:translateY(-100%);background:#1f3a5f;color:#fff;font:600 11px/1.3 sans-serif;padding:2px 6px;border-radius:3px 3px 0 0;pointer-events:none;white-space:nowrap}img,svg.emblema,.tool-icon,.use-icon,.mini-icon,.logo-mark{cursor:pointer}[data-panfleto-movel]{position:relative}.panfleto-alca-mover{position:absolute;left:0;top:0;z-index:6;width:22px;height:22px;border:0;padding:0;background:#1b1713;color:#f4efe3;font:700 13px/22px sans-serif;cursor:grab;pointer-events:auto;opacity:0}[data-panfleto-movel]:hover>.panfleto-alca-mover,.panfleto-movel-sel>.panfleto-alca-mover{opacity:1}.panfleto-acoes{display:none;position:absolute;top:-28px;right:0;z-index:7;gap:3px;background:#1b1713;padding:3px;pointer-events:auto}.panfleto-movel-sel>.panfleto-acoes,[data-panfleto-movel]:hover>.panfleto-acoes{display:flex}.panfleto-acoes button{border:0;padding:4px 6px;background:#f4efe3;color:#1b1713;cursor:pointer;font:700 12px/1 sans-serif}.panfleto-solta{display:block;position:absolute;z-index:20;height:6px;background:#1f3a5f;pointer-events:none;box-shadow:0 0 0 2px #fff}.panfleto-guia{display:block;position:absolute;z-index:21;background:#8c1d1d;pointer-events:none}.panfleto-guia-v{width:3px;top:0;bottom:0}.panfleto-guia-h{height:3px;left:0;right:0}.panfleto-guia-v{width:1px;top:0;bottom:0}.panfleto-guia-h{height:1px;left:0;right:0}.panfleto-icone{display:inline-block;line-height:0;vertical-align:middle}.panfleto-icone svg,.panfleto-icone img{width:100%;height:100%;display:block}@media print{.panfleto-alvo,.panfleto-selecao,.panfleto-medida,[contenteditable=true],[contenteditable=true]:focus{outline:none!important;outline-offset:0!important}.panfleto-medida,.panfleto-alca-mover,.panfleto-acoes,.panfleto-solta,.panfleto-guia{display:none!important}}";
        d.head.appendChild(s);
    }

    function prepararHtmlEditor(html) {
        return String(html || "").replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, "");
    }

    const FUNDO_CSS = ".panfleto-com-fundo{position:relative;isolation:isolate}.panfleto-fundo{position:absolute;inset:0;z-index:0;pointer-events:none;overflow:hidden;border-radius:inherit;print-color-adjust:exact;-webkit-print-color-adjust:exact}.panfleto-fundo-img,.panfleto-fundo-veu{position:absolute;inset:0;background-repeat:no-repeat;print-color-adjust:exact;-webkit-print-color-adjust:exact}.panfleto-com-fundo>.panfleto-fundo-frente{position:relative;z-index:1}@media print{.panfleto-fundo,.panfleto-fundo-img,.panfleto-fundo-veu{print-color-adjust:exact!important;-webkit-print-color-adjust:exact!important}}";
    const CAIXA_CSS = ".folha{position:relative}.folha.tem-caixa>:not(.panfleto-caixas){position:relative;z-index:1}.panfleto-caixas{position:absolute;inset:0;z-index:auto;pointer-events:none}.panfleto-caixa{position:absolute;box-sizing:border-box;margin:0;padding:0;background:rgba(140,29,29,.16);border:1.5px solid #8c1d1d;overflow:visible;}.panfleto-caixa-miolo{position:relative;z-index:1;height:100%;padding:10px 12px;display:flex;flex-direction:column;gap:6px;overflow:hidden;pointer-events:none}.panfleto-caixa.tem-conteudo .panfleto-caixa-miolo>*{pointer-events:auto}.panfleto-caixa.is-selecionada.tem-conteudo{z-index:5}.panfleto-caixa.is-selecionada.tem-conteudo .panfleto-caixa-miolo{pointer-events:auto}.panfleto-caixa-miolo h2,.panfleto-caixa-miolo p{margin:0;max-width:100%;overflow-wrap:anywhere}.panfleto-caixa-miolo img{display:block;max-width:100%;height:auto}.panfleto-caixa.is-overflow::after{content:\"\";position:absolute;right:5px;bottom:5px;width:8px;height:8px;border-radius:50%;background:#8c1d1d;pointer-events:none;z-index:4}print-color-adjust:exact;-webkit-print-color-adjust:exact}.panfleto-caixa.is-atras{z-index:0;pointer-events:none}.panfleto-caixa.is-frente{z-index:6;pointer-events:auto}.panfleto-caixa-pega,.panfleto-caixa-alca{pointer-events:auto;position:absolute;z-index:3}.panfleto-caixa.is-selecionada{z-index:6}.panfleto-caixa-mover{display:none;position:absolute;left:0;top:-22px;z-index:8;width:22px;height:22px;border:0;padding:0;background:#1b1713;color:#f4efe3;font:700 13px/22px sans-serif;cursor:grab;pointer-events:auto}.panfleto-caixa.is-selecionada>.panfleto-caixa-mover{display:block}.panfleto-caixa-pega[data-lado=n]{left:0;right:0;top:-8px;height:16px;cursor:move}.panfleto-caixa-pega[data-lado=s]{left:0;right:0;bottom:-8px;height:16px;cursor:move}.panfleto-caixa-pega[data-lado=e]{top:0;bottom:0;right:-8px;width:16px;cursor:move}.panfleto-caixa-pega[data-lado=w]{top:0;bottom:0;left:-8px;width:16px;cursor:move}.panfleto-caixa-alca{width:10px;height:10px;background:#fff;border:1.5px solid #1f3a5f;display:none}.panfleto-caixa.is-selecionada .panfleto-caixa-alca{display:block}.panfleto-caixa-alca[data-alca=nw]{left:-5px;top:-5px;cursor:nwse-resize}.panfleto-caixa-alca[data-alca=ne]{right:-5px;top:-5px;cursor:nesw-resize}.panfleto-caixa-alca[data-alca=sw]{left:-5px;bottom:-5px;cursor:nesw-resize}.panfleto-caixa-alca[data-alca=se]{right:-5px;bottom:-5px;cursor:nwse-resize}.panfleto-caixa-alca[data-alca=n]{left:50%;top:-5px;margin-left:-5px;cursor:ns-resize}.panfleto-caixa-alca[data-alca=s]{left:50%;bottom:-5px;margin-left:-5px;cursor:ns-resize}.panfleto-caixa-alca[data-alca=e]{right:-5px;top:50%;margin-top:-5px;cursor:ew-resize}.panfleto-caixa-alca[data-alca=w]{left:-5px;top:50%;margin-top:-5px;cursor:ew-resize}.panfleto-caixa-rascunho{position:absolute;border:1.5px dashed #8c1d1d;background:rgba(140,29,29,.12);pointer-events:none;z-index:7}@media print{.panfleto-caixa-pega,.panfleto-caixa-alca,.panfleto-caixa-rascunho{display:none!important}.panfleto-caixa{pointer-events:none!important}}";

    function estiloFundo(d) {
        if (!d || d.getElementById("panfleto-fundo-style")) return;
        const s = d.createElement("style");
        s.id = "panfleto-fundo-style";
        s.textContent = FUNDO_CSS;
        (d.head || d.documentElement).appendChild(s);
    }

    function folhaAtual() {
        const d = doc();
        return d ? (d.querySelector(".folha") || d.body) : null;
    }

    function colunaDe(el) {
        const folha = folhaAtual();
        if (!el || !folha) return folha;
        const container = el.closest && el.closest(".panfleto-container");
        if (container && folha.contains(container)) return container;
        const coluna = el.closest && el.closest(".painel, .tool, .verso-bloco, .f-head, .f-cta");
        if (coluna && folha.contains(coluna) && coluna !== folha) return coluna;
        return folha;
    }

    function alvoDoFundo() {
        const modo = (document.querySelector('input[name="panfletos-fundo-alvo"]:checked') || {}).value || "elemento";
        const folha = folhaAtual();
        if (modo === "folha") return folha;
        if (modo === "coluna") return colunaDe(alvoFundo || folha);
        return alvoFundo && folha && folha.contains(alvoFundo) ? alvoFundo : folha;
    }

    function nomeDoAlvo(el) {
        if (!el) return "nada";
        if (el.classList.contains("panfleto-caixa")) return "a caixa";
        if (el.classList.contains("folha")) return "a folha";
        if (el.classList.contains("panfleto-container")) return "o container";
        if (el.classList.contains("painel")) return "a coluna";
        if (el.classList.contains("tool") || el.classList.contains("verso-bloco")) return "o cartão";
        const texto = (el.textContent || "").replace(/\s+/g, " ").trim();
        return texto ? "“" + texto.slice(0, 42) + (texto.length > 42 ? "…" : "") + "”" : el.tagName.toLowerCase();
    }

    function marcarSelecaoFundo() {
        const d = doc();
        if (!d) return;
        d.querySelectorAll(".panfleto-selecao").forEach((el) => el.classList.remove("panfleto-selecao"));
        const alvo = alvoDoFundo();
        if (alvo) alvo.classList.add("panfleto-selecao");
        const ajuda = document.getElementById("panfletos-fundo-alvo");
        if (ajuda) ajuda.textContent = "O fundo entra em " + nomeDoAlvo(alvo) + ".";
        atualizarMedida();
    }

    let medidaObserver = null;
    let medindo = false;

    function proporcao(w, h) {
        if (!w || !h) return "";
        const r = w / h;
        return r.toFixed(2).replace(".", ",") + ":1";
    }

    function tipoSelecao(el) {
        if (!el) return "nenhuma";
        if (el.classList && el.classList.contains("panfleto-icone")) return "Ícone";
        if (el.tagName === "IMG") return "Imagem";
        if (el.classList.contains("panfleto-caixa")) return "Caixa";
        if (el.classList.contains("panfleto-container")) return rotuloContainer(el);
        if (el.classList.contains("folha")) return "Folha";
        if (el.classList.contains("painel") || el.classList.contains("tool") || el.classList.contains("verso-bloco")) {
            const folha = el.closest(".folha");
            return folha && folha.classList.contains("layout-faixas") ? "Faixa" : "Coluna";
        }
        if (el.getAttribute("data-panfleto-edit") === "1") return "Texto";
        return "Elemento";
    }

    function elementoMedido() {
        if (elementoCaixa && elementoCaixa.isConnected) return elementoCaixa;
        if (caixaSelecionada && caixaSelecionada.isConnected) return caixaSelecionada;
        if (alvoImagem && alvoImagem.isConnected) return alvoImagem;
        return alvoDoFundo();
    }

    function atualizarMedida() {
        if (medindo) return;
        medindo = true;
        try {
            atualizarMedidaAgora();
        } finally {
            medindo = false;
        }
    }

    function atualizarMedidaAgora() {
        const d = doc();
        const el = elementoMedido();
        const linha = document.getElementById("panfletos-selecao-medida");
        if (!d || !el) {
            if (linha) linha.textContent = "Seleção: nenhuma";
            return;
        }
        const w = Math.round(el.offsetWidth || 0);
        const h = Math.round(el.offsetHeight || 0);
        let texto = "Seleção: " + tipoSelecao(el) + " — " + w + " × " + h + " px · " + proporcao(w, h) + " · tamanho na página";
        if (el.tagName === "IMG" && el.naturalWidth) {
            texto += " · arquivo " + el.naturalWidth + " × " + el.naturalHeight + " px";
        } else if (el.getAttribute("data-fundo-arquivo")) {
            const partes = el.getAttribute("data-fundo-arquivo").split("x");
            if (partes.length === 2) texto += " · arquivo " + partes[0] + " × " + partes[1] + " px";
        }
        if (linha) linha.textContent = texto;
        d.querySelectorAll(".panfleto-medida").forEach((badge) => badge.remove());
        const badge = d.createElement("div");
        badge.className = "panfleto-medida";
        badge.textContent = w + " × " + h + " px · " + proporcao(w, h);
        const pos = d.defaultView.getComputedStyle(el).position;
        if (pos === "static") el.classList.add("panfleto-medida-host");
        el.appendChild(badge);
        if (medidaObserver) medidaObserver.disconnect();
        if (d.defaultView.ResizeObserver) {
            medidaObserver = new d.defaultView.ResizeObserver(function () { atualizarMedida(); });
            medidaObserver.observe(el);
        }
    }

    function lerOpcoesFundo() {
        return {
            encaixe: document.getElementById("panfletos-fundo-encaixe").value,
            pos: fundoPos,
            opacidade: Number(document.getElementById("panfletos-fundo-opacidade").value),
            veu: document.getElementById("panfletos-fundo-veu").value,
            veuOpacidade: Number(document.getElementById("panfletos-fundo-veu-opacidade").value)
        };
    }

    function cssUrl(src) {
        return 'url("' + String(src || "").replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\n\r]/g, "") + '")';
    }

    function carregarImagem(src) {
        return new Promise(function (resolve, reject) {
            const im = new Image();
            im.onload = function () {
                resolve({ w: im.naturalWidth || im.width, h: im.naturalHeight || im.height });
            };
            im.onerror = function () { reject(new Error("imagem")); };
            im.src = src;
        });
    }

    function tamanhoFundo(encaixe) {
        if (encaixe === "conter") return { size: "contain", repeat: "no-repeat" };
        if (encaixe === "repetir") return { size: "auto", repeat: "repeat" };
        if (encaixe === "original") return { size: "auto", repeat: "no-repeat" };
        return { size: "cover", repeat: "no-repeat" };
    }

    function aplicarFundo(src) {
        const d = doc();
        const alvo = alvoDoFundo();
        if (!d || !alvo || !src) return;
        carregarImagem(src).then(function (medida) {
            aplicarFundoCarregado(src, medida);
        }).catch(function () {
            st("Essa imagem de fundo não carregou. Confira o endereço ou o arquivo.", "erro");
        });
    }

    function aplicarFundoCarregado(src, medida) {
        const d = doc();
        const alvo = alvoDoFundo();
        if (!d || !alvo || !src) return;
        estiloFundo(d);
        const op = lerOpcoesFundo();
        const tam = tamanhoFundo(op.encaixe);
        alvo.classList.add("panfleto-com-fundo");
        alvo.setAttribute("data-fundo-src", src);
        alvo.setAttribute("data-fundo-encaixe", op.encaixe);
        alvo.setAttribute("data-fundo-pos", op.pos);
        alvo.setAttribute("data-fundo-opacidade", String(op.opacidade));
        alvo.setAttribute("data-fundo-veu", op.veu);
        alvo.setAttribute("data-fundo-veu-opacidade", String(op.veuOpacidade));
        if (medida) alvo.setAttribute("data-fundo-arquivo", medida.w + "x" + medida.h);
        let caixa = alvo.querySelector(":scope > .panfleto-fundo");
        if (!caixa) {
            caixa = d.createElement("div");
            caixa.className = "panfleto-fundo";
            caixa.setAttribute("aria-hidden", "true");
            caixa.innerHTML = '<div class="panfleto-fundo-img"></div><div class="panfleto-fundo-veu"></div>';
            alvo.insertBefore(caixa, alvo.firstChild);
        }
        const img = caixa.querySelector(".panfleto-fundo-img");
        const veu = caixa.querySelector(".panfleto-fundo-veu");
        img.style.backgroundImage = cssUrl(src);
        img.style.backgroundSize = tam.size;
        img.style.backgroundRepeat = tam.repeat;
        img.style.backgroundPosition = op.pos;
        img.style.opacity = String(op.opacidade / 100);
        veu.style.background = op.veu;
        veu.style.opacity = String(op.veuOpacidade / 100);
        Array.from(alvo.children).forEach(function (filho) {
            if (filho.classList.contains("panfleto-fundo")) return;
            const pos = d.defaultView.getComputedStyle(filho).position;
            if (pos === "static") filho.classList.add("panfleto-fundo-frente");
        });
        marcarSelecaoFundo();
        empilhar();
        st("Fundo aplicado.", "ok");
    }

    function atualizarFundoExistente() {
        const alvo = alvoDoFundo();
        if (!alvo || !alvo.getAttribute("data-fundo-src")) return;
        aplicarFundo(alvo.getAttribute("data-fundo-src"));
    }

    function removerFundo() {
        const alvo = alvoDoFundo();
        if (!alvo) return;
        const caixa = alvo.querySelector(":scope > .panfleto-fundo");
        if (caixa) caixa.remove();
        alvo.classList.remove("panfleto-com-fundo");
        alvo.querySelectorAll(":scope > .panfleto-fundo-frente").forEach((el) => el.classList.remove("panfleto-fundo-frente"));
        ["data-fundo-src", "data-fundo-encaixe", "data-fundo-pos", "data-fundo-opacidade", "data-fundo-veu", "data-fundo-veu-opacidade", "data-fundo-arquivo"].forEach((nome) => alvo.removeAttribute(nome));
        const d = doc();
        if (d && !d.querySelector(".panfleto-com-fundo")) {
            const estilo = d.getElementById("panfleto-fundo-style");
            if (estilo) estilo.remove();
        }
        empilhar();
        st("Fundo removido.", "ok");
    }

    function preencherPainelFundo() {
        const alvo = alvoDoFundo();
        if (!alvo) return;
        const encaixe = alvo.getAttribute("data-fundo-encaixe");
        if (encaixe) document.getElementById("panfletos-fundo-encaixe").value = encaixe;
        fundoPos = alvo.getAttribute("data-fundo-pos") || fundoPos;
        if (alvo.hasAttribute("data-fundo-opacidade")) document.getElementById("panfletos-fundo-opacidade").value = alvo.getAttribute("data-fundo-opacidade");
        if (alvo.getAttribute("data-fundo-veu")) document.getElementById("panfletos-fundo-veu").value = alvo.getAttribute("data-fundo-veu");
        if (alvo.hasAttribute("data-fundo-veu-opacidade")) document.getElementById("panfletos-fundo-veu-opacidade").value = alvo.getAttribute("data-fundo-veu-opacidade");
        if (alvo.getAttribute("data-fundo-src")) document.getElementById("panfletos-fundo-url").value = alvo.getAttribute("data-fundo-src").indexOf("data:") === 0 ? "" : alvo.getAttribute("data-fundo-src");
        document.querySelectorAll("#panfletos-fundo-grade button").forEach((btn) => {
            btn.classList.toggle("is-atual", btn.dataset.pos === fundoPos);
        });
        marcarSelecaoFundo();
        atualizarMedida();
    }

    function montarGradeFundo() {
        const grade = document.getElementById("panfletos-fundo-grade");
        if (!grade || grade.childNodes.length) return;
        ["0% 0%", "50% 0%", "100% 0%", "0% 50%", "50% 50%", "100% 50%", "0% 100%", "50% 100%", "100% 100%"].forEach((pos) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.dataset.pos = pos;
            btn.setAttribute("aria-label", "Posição " + pos);
            btn.addEventListener("click", function () {
                fundoPos = pos;
                preencherPainelFundo();
                atualizarFundoExistente();
            });
            grade.appendChild(btn);
        });
    }

    function estiloCaixa(d) {
        if (!d || d.getElementById("panfleto-caixa-style")) return;
        const s = d.createElement("style");
        s.id = "panfleto-caixa-style";
        s.textContent = CAIXA_CSS;
        (d.head || d.documentElement).appendChild(s);
    }

    function camadaCaixas(folha) {
        let camada = folha.querySelector(":scope > .panfleto-caixas");
        if (!camada) {
            camada = folha.ownerDocument.createElement("div");
            camada.className = "panfleto-caixas";
            folha.appendChild(camada);
        }
        return camada;
    }

    function caixasDaFolha() {
        const folha = folhaAtual();
        return folha ? Array.from(folha.querySelectorAll(".panfleto-caixa")) : [];
    }

    function limitarCaixa(x, y, w, h) {
        w = Math.max(2, Math.min(100, w));
        h = Math.max(2, Math.min(100, h));
        x = Math.max(0, Math.min(100 - w, x));
        y = Math.max(0, Math.min(100 - h, y));
        return { x: x, y: y, w: w, h: h };
    }

    function gravarCaixa(el, caixa) {
        const limpa = limitarCaixa(caixa.x, caixa.y, caixa.w, caixa.h);
        el.style.left = limpa.x + "%";
        el.style.top = limpa.y + "%";
        el.style.width = limpa.w + "%";
        el.style.height = limpa.h + "%";
        el.setAttribute("data-x", String(Math.round(limpa.x * 100) / 100));
        el.setAttribute("data-y", String(Math.round(limpa.y * 100) / 100));
        el.setAttribute("data-w", String(Math.round(limpa.w * 100) / 100));
        el.setAttribute("data-h", String(Math.round(limpa.h * 100) / 100));
    }

    function lerCaixa(el) {
        return {
            x: Number(el.getAttribute("data-x") || 0),
            y: Number(el.getAttribute("data-y") || 0),
            w: Number(el.getAttribute("data-w") || 20),
            h: Number(el.getAttribute("data-h") || 16)
        };
    }

    function pontoNaFolha(ev) {
        const folha = folhaAtual();
        if (!folha) return null;
        const r = folha.getBoundingClientRect();
        if (!r.width || !r.height) return null;
        return {
            x: ((ev.clientX - r.left) / r.width) * 100,
            y: ((ev.clientY - r.top) / r.height) * 100
        };
    }

    function montarUiCaixa(el) {
        if (el.querySelector("[data-panfleto-ui]")) return;
        const d = el.ownerDocument;
        ["n", "s", "e", "w"].forEach(function (lado) {
            const pega = d.createElement("i");
            pega.className = "panfleto-caixa-pega";
            pega.dataset.lado = lado;
            pega.setAttribute("data-panfleto-ui", "1");
            el.appendChild(pega);
        });
        const mover = d.createElement("button");
        mover.type = "button";
        mover.className = "panfleto-caixa-mover";
        mover.setAttribute("data-panfleto-ui", "1");
        mover.title = "Mover caixa";
        mover.textContent = "⋮";
        el.appendChild(mover);
        ["nw", "ne", "sw", "se", "n", "s", "e", "w"].forEach(function (alca) {
            const ponto = d.createElement("i");
            ponto.className = "panfleto-caixa-alca";
            ponto.dataset.alca = alca;
            ponto.setAttribute("data-panfleto-ui", "1");
            el.appendChild(ponto);
        });
    }

    function atualizarListaCaixas() {
        const lista = document.getElementById("panfletos-caixa-lista");
        if (!lista) return;
        lista.innerHTML = "";
        caixasDaFolha().forEach(function (el, i) {
            const linha = document.createElement("div");
            linha.className = "panfletos-caixa-linha";
            linha.setAttribute("role", "listitem");
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "panfletos-caixa-escolher";
            btn.textContent = "Caixa " + (i + 1);
            btn.classList.toggle("is-atual", el === caixaSelecionada);
            btn.addEventListener("click", function () { selecionarCaixa(el); });
            const lixo = document.createElement("button");
            lixo.type = "button";
            lixo.className = "panfletos-caixa-excluir";
            lixo.setAttribute("aria-label", "Excluir caixa " + (i + 1));
            lixo.title = "Excluir caixa " + (i + 1);
            lixo.innerHTML = '<i class="fa-solid fa-trash-can" aria-hidden="true"></i>';
            lixo.addEventListener("click", function (ev) {
                ev.stopPropagation();
                removerCaixa(el);
            });
            linha.appendChild(btn);
            linha.appendChild(lixo);
            lista.appendChild(linha);
        });
    }

    function sincronizarRaio() {
        const el = elementoDoRaio();
        const valor = el ? Number(el.getAttribute("data-raio") || 0) : 0;
        const faixa = document.getElementById("panfletos-raio");
        const numero = document.getElementById("panfletos-raio-num");
        const alvo = document.getElementById("panfletos-raio-alvo");
        if (faixa) faixa.value = String(valor);
        if (numero) numero.value = String(valor);
        if (alvo) alvo.textContent = "vale para o item selecionado";
    }

    function elementoDoRaio() {
        if (elementoCaixa && elementoCaixa.isConnected) return elementoCaixa;
        if (caixaSelecionada && caixaSelecionada.isConnected) return caixaSelecionada;
        if (alvoImagem && alvoImagem.isConnected) return alvoImagem;
        const folha = folhaAtual();
        if (alvoFundo && folha && folha.contains(alvoFundo) && alvoFundo !== folha) return alvoFundo;
        return null;
    }

    function aplicarRaio(valor) {
        const el = elementoDoRaio();
        if (!el) return;
        const raio = Math.max(0, Math.min(50, Number(valor) || 0));
        el.setAttribute("data-raio", String(raio));
        el.style.borderRadius = raio + "%";
        if (raio > 0 && !el.classList.contains("panfleto-caixa")) el.style.overflow = "hidden";
        if (el.classList.contains("panfleto-caixa")) el.style.overflow = "visible";
        const miolo = el.classList.contains("panfleto-caixa") ? el.querySelector(".panfleto-caixa-miolo") : null;
        if (miolo) miolo.style.borderRadius = "inherit";
        sincronizarRaio();
        agendarSalvar();
    }

    function mioloDaCaixa(caixa) {
        let miolo = caixa.querySelector(":scope > .panfleto-caixa-miolo");
        if (!miolo) {
            miolo = caixa.ownerDocument.createElement("div");
            miolo.className = "panfleto-caixa-miolo";
            caixa.insertBefore(miolo, caixa.firstChild);
        }
        return miolo;
    }

    function atualizarOverflowCaixa(caixa) {
        if (!caixa) return;
        const miolo = caixa.querySelector(".panfleto-caixa-miolo");
        const tem = !!(miolo && miolo.children.length);
        caixa.classList.toggle("tem-conteudo", tem);
        caixa.classList.toggle("is-overflow", !!(miolo && miolo.scrollHeight > miolo.clientHeight + 1));
    }

    function caixaAlvo() {
        if (elementoCaixa && elementoCaixa.isConnected) {
            const caixa = elementoCaixa.closest(".panfleto-caixa");
            if (caixa) return caixa;
        }
        if (caixaSelecionada && caixaSelecionada.isConnected) return caixaSelecionada;
        return null;
    }

    function painelDoCartao() {
        if (caixaAlvo()) return null;
        const folha = folhaAtual();
        if (!folha || !alvoFundo || !folha.contains(alvoFundo)) return null;
        const painel = colunaDe(alvoFundo);
        if (!painel || painel === folha) return null;
        if (!painel.classList.contains("panfleto-container") && !painel.classList.contains("painel") && !painel.classList.contains("tool") && !painel.classList.contains("verso-bloco")) return null;
        return painel;
    }

    function rotuloDoCartao() {
        const caixa = caixaAlvo();
        if (caixa) {
            const indice = caixasDaFolha().indexOf(caixa);
            return "Alvo: Caixa " + (indice + 1);
        }
        const painel = painelDoCartao();
        if (!painel) return "Alvo: nenhum";
        if (painel.classList.contains("panfleto-container")) return "Alvo: " + rotuloContainer(painel);
        const folha = folhaAtual();
        const nome = folha && folha.classList.contains("layout-faixas") ? "Faixa" : "Coluna";
        return "Alvo: " + nome + " " + (paineisDaFolha().indexOf(painel) + 1);
    }

    function atualizarBotoesCaixa() {
        const ativo = !!(caixaAlvo() || painelDoCartao());
        ["panfletos-caixa-sobrancelha", "panfletos-caixa-titulo", "panfletos-caixa-texto", "panfletos-caixa-imagem", "panfletos-caixa-icone"].forEach(function (id) {
            const btn = document.getElementById(id);
            if (btn) btn.disabled = !ativo;
        });
        const dica = document.getElementById("panfletos-caixa-dica");
        if (dica) {
            dica.hidden = ativo;
            dica.textContent = "Selecione uma caixa, coluna ou faixa";
        }
        const alvo = document.getElementById("panfletos-caixa-alvo");
        if (alvo) alvo.textContent = rotuloDoCartao();
        const d = doc();
        if (d) d.querySelectorAll(".panfleto-alvo-painel").forEach((el) => el.classList.remove("panfleto-alvo-painel"));
        const painel = painelDoCartao();
        if (painel && !painel.classList.contains("panfleto-container")) painel.classList.add("panfleto-alvo-painel");
        atualizarSetasFluxo();
    }

    function irmaoMovel(item, passo) {
        let irmao = item && (passo < 0 ? item.previousElementSibling : item.nextElementSibling);
        while (irmao && (irmao.classList.contains("dobra") || irmao.classList.contains("panfleto-fundo") || irmao.hasAttribute("data-panfleto-ui"))) {
            irmao = passo < 0 ? irmao.previousElementSibling : irmao.nextElementSibling;
        }
        return irmao;
    }

    function podeMoverFluxo(passo) {
        if (elementoCaixa && elementoCaixa.isConnected) return !!irmaoMovel(elementoCaixa, passo);
        if (caixaSelecionada && caixaSelecionada.isConnected && !elementoCaixa) {
            const frente = caixaSelecionada.classList.contains("is-frente");
            return passo < 0 ? !frente : frente;
        }
        const painel = painelDoCartao();
        if (!painel || !alvoFundo || alvoFundo === painel || !painel.contains(alvoFundo)) return false;
        const item = blocoDoPainel(painel, alvoFundo);
        return !!(item && irmaoMovel(item, passo));
    }

    function atualizarSetasFluxo() {
        [
            ["panfletos-mover-cima", -1],
            ["panfletos-caixa-subir", -1],
            ["panfletos-mover-baixo", 1],
            ["panfletos-caixa-descer", 1]
        ].forEach(function (par) {
            const btn = document.getElementById(par[0]);
            if (btn) btn.disabled = !podeMoverFluxo(par[1]);
        });
    }

    function blocoDoPainel(painel, el) {
        let atual = el;
        while (atual && atual.parentElement && atual.parentElement !== painel) atual = atual.parentElement;
        return atual && atual.parentElement === painel ? atual : null;
    }

    function selecionarElementoCaixa(el) {
        const caixa = el && el.closest ? el.closest(".panfleto-caixa") : null;
        if (!caixa) return;
        selecionarCaixa(caixa);
        elementoCaixa = el;
        alvoFundo = el;
        if (el.tagName === "IMG") alvoImagem = el;
        else alvoImagem = null;
        el.classList.add("panfleto-alvo");
        atualizarMedida();
        sincronizarRaio();
        montarCores();
        montarFontes();
        atualizarBotoesCaixa();
        atualizarAjusteIcone();
    }

    function inserirNaCaixa(tipo) {
        const caixa = caixaAlvo();
        const painel = caixa ? null : painelDoCartao();
        if (!caixa && !painel) {
            st("Selecione uma caixa, coluna ou faixa.", "erro");
            return;
        }
        const d = (caixa || painel).ownerDocument;
        let el;
        if (tipo === "titulo") {
            el = d.createElement("h2");
            el.textContent = "Título";
        } else if (tipo === "sobrancelha") {
            el = d.createElement("p");
            el.className = "kicker panfleto-sobrancelha";
            el.textContent = "Sobrancelha";
        } else {
            el = d.createElement("p");
            el.textContent = "Clique para editar";
        }
        el.setAttribute("contenteditable", "true");
        el.setAttribute("data-panfleto-edit", "1");
        el.setAttribute("spellcheck", "true");
        if (caixa) {
            el.setAttribute("data-panfleto-caixa-item", "1");
            mioloDaCaixa(caixa).appendChild(el);
            atualizarOverflowCaixa(caixa);
            selecionarElementoCaixa(el);
        } else {
            const depois = alvoFundo && painel.contains(alvoFundo) && alvoFundo !== painel ? blocoDoPainel(painel, alvoFundo) : null;
            if (depois) depois.insertAdjacentElement("afterend", el);
            else painel.appendChild(el);
            prepararMovimento(d);
            alvoFundo = el;
            el.classList.add("panfleto-alvo");
        }
        empilhar();
        atualizarBotoesCaixa();
        st(tipo === "titulo" ? "Título inserido." : tipo === "sobrancelha" ? "Sobrancelha inserida." : "Texto inserido.", "ok");
    }

    function moverElementoCaixa(passo) {
        if (caixaSelecionada && caixaSelecionada.isConnected && !elementoCaixa) {
            if (!podeMoverFluxo(passo)) return;
            ordemCaixa(passo < 0);
            atualizarSetasFluxo();
            return;
        }
        const painel = painelDoCartao();
        if (painel && alvoFundo && painel.contains(alvoFundo) && alvoFundo !== painel) {
            const item = blocoDoPainel(painel, alvoFundo);
            const irmao = irmaoMovel(item, passo);
            if (!item || !irmao) return;
            if (passo < 0) painel.insertBefore(item, irmao);
            else painel.insertBefore(irmao, item);
            empilhar();
            atualizarSetasFluxo();
            return;
        }
        if (!elementoCaixa || !elementoCaixa.isConnected) return;
        const irmao = irmaoMovel(elementoCaixa, passo);
        if (!irmao) return;
        if (passo < 0) elementoCaixa.parentElement.insertBefore(elementoCaixa, irmao);
        else elementoCaixa.parentElement.insertBefore(irmao, elementoCaixa);
        empilhar();
        atualizarSetasFluxo();
    }

    function removerElementoCaixa() {
        if (!elementoCaixa || !elementoCaixa.isConnected) return false;
        const caixa = elementoCaixa.closest(".panfleto-caixa");
        elementoCaixa.remove();
        elementoCaixa = null;
        atualizarOverflowCaixa(caixa);
        atualizarMedida();
        empilhar();
        st("Elemento removido da caixa.", "ok");
        return true;
    }

    function selecionarCaixa(el) {
        const d = doc();
        if (d) d.querySelectorAll(".panfleto-caixa").forEach((caixa) => caixa.classList.toggle("is-selecionada", caixa === el));
        caixaSelecionada = el || null;
        if (el) ultimaCaixa = el;
        elementoCaixa = null;
        if (el) {
            alvoFundo = el;
            alvoImagem = null;
            const radio = document.querySelector('input[name="panfletos-fundo-alvo"][value="elemento"]');
            if (radio) radio.checked = true;
            preencherPainelFundo();
        }
        atualizarListaCaixas();
        sincronizarRaio();
        montarCores();
        atualizarMedida();
        atualizarBotoesCaixa();
    }

    function definirModoCaixa(ligado) {
        modoCaixa = !!ligado;
        ["panfletos-criar-espaco", "panfletos-criar-espaco-cartao"].forEach(function (id) {
            const caixa = document.getElementById(id);
            if (caixa) caixa.checked = modoCaixa;
        });
        ["panfletos-caixa-btn", "panfletos-caixa-inserir"].forEach(function (id) {
            const btn = document.getElementById(id);
            if (btn) btn.classList.toggle("is-ativo", modoCaixa);
        });
        const aviso = document.getElementById("panfletos-criar-aviso");
        if (aviso) aviso.hidden = !modoCaixa;
        const d = doc();
        if (d && d.body) d.body.style.cursor = modoCaixa ? "crosshair" : "";
        const frameEl = document.getElementById("panfletos-frame");
        if (frameEl) frameEl.style.cursor = modoCaixa ? "crosshair" : "";
        if (modoCaixa) st("Arraste na folha para criar um espaço.", "ok");
    }

    function criarCaixa(caixa) {
        const d = doc();
        const folha = folhaAtual();
        if (!d || !folha) return null;
        estiloCaixa(d);
        const el = d.createElement("div");
        el.className = "panfleto-caixa is-atras";
        el.setAttribute("data-panfleto-caixa", "1");
        el.setAttribute("data-z", "atras");
        el.style.backgroundColor = "#f4d6d6";
        el.style.borderColor = "#8c1d1d";
        gravarCaixa(el, caixa);
        camadaCaixas(folha).appendChild(el);
        folha.classList.add("tem-caixa");
        montarUiCaixa(el);
        selecionarCaixa(el);
        empilhar();
        st("Caixa criada.", "ok");
        return el;
    }

    function prepararCaixas(d) {
        const folha = d.querySelector(".folha") || d.body;
        estiloCaixa(d);
        const caixas = Array.from(folha.querySelectorAll(".panfleto-caixa"));
        folha.classList.toggle("tem-caixa", caixas.length > 0);
        if (caixas.length) {
            const camada = camadaCaixas(folha);
            caixas.forEach(function (el) { if (el.parentElement !== camada) camada.appendChild(el); });
        }
        caixas.forEach(function (el) {
            el.classList.add("panfleto-caixa");
            const frente = el.getAttribute("data-z") === "frente";
            el.classList.toggle("is-frente", frente);
            el.classList.toggle("is-atras", !frente);
            gravarCaixa(el, lerCaixa(el));
            if (el.getAttribute("data-raio")) {
                el.style.borderRadius = el.getAttribute("data-raio") + "%";
                el.style.overflow = "visible";
            }
            if (el.querySelector(".panfleto-caixa-miolo")) {
                el.querySelectorAll(".panfleto-caixa-miolo h2, .panfleto-caixa-miolo p").forEach(function (item) {
                    item.setAttribute("contenteditable", "true");
                    item.setAttribute("data-panfleto-edit", "1");
                    item.setAttribute("spellcheck", "true");
                });
            }
            montarUiCaixa(el);
            atualizarOverflowCaixa(el);
        });
        caixaSelecionada = null;
        atualizarListaCaixas();
        sincronizarRaio();
        atualizarBotoesCaixa();
    }

    function ordemCaixa(frente) {
        if (!caixaSelecionada) {
            st("Selecione uma caixa.", "erro");
            return;
        }
        caixaSelecionada.setAttribute("data-z", frente ? "frente" : "atras");
        caixaSelecionada.classList.toggle("is-frente", frente);
        caixaSelecionada.classList.toggle("is-atras", !frente);
        empilhar();
        atualizarSetasFluxo();
    }

    function removerCaixa(alvo) {
        const caixa = alvo && alvo.nodeType === 1 ? alvo : caixaSelecionada;
        if (!caixa || !caixa.isConnected) {
            st("Selecione uma caixa para removê-la.", "erro");
            return;
        }
        const folha = folhaAtual();
        caixa.remove();
        if (caixaSelecionada === caixa) caixaSelecionada = null;
        if (folha) folha.classList.toggle("tem-caixa", caixasDaFolha().length > 0);
        atualizarListaCaixas();
        sincronizarRaio();
        montarCores();
        atualizarMedida();
        empilhar();
        st("Caixa removida.", "ok");
    }

    function moverCaixaTeclado(ev) {
        if (!caixaSelecionada || !caixaSelecionada.isConnected) return false;
        const mapa = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
        const passo = mapa[ev.key];
        if (!passo) return false;
        if (ev.target && (ev.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName))) return false;
        const folha = folhaAtual();
        if (!folha) return false;
        const px = ev.shiftKey ? 10 : 1;
        const atual = lerCaixa(caixaSelecionada);
        gravarCaixa(caixaSelecionada, {
            x: atual.x + (passo[0] * px / folha.offsetWidth) * 100,
            y: atual.y + (passo[1] * px / folha.offsetHeight) * 100,
            w: atual.w,
            h: atual.h
        });
        atualizarMedida();
        empilhar();
        return true;
    }

    function ligarCaixas(d) {
        d.addEventListener("pointerdown", function (ev) {
            if (ev.button && ev.button !== 0) return;
            if (ev.target.closest && ev.target.closest(".panfleto-alca-mover, .panfleto-acoes")) return;
            const folha = folhaAtual();
            if (!folha) return;
            const ponto = pontoNaFolha(ev);
            if (!ponto) return;
            const alca = ev.target.closest && ev.target.closest(".panfleto-caixa-alca");
            const pega = ev.target.closest && ev.target.closest(".panfleto-caixa-pega, .panfleto-caixa-mover, .panfleto-caixa");
            if (modoCaixa) {
                ev.preventDefault();
                caixaGesto = { tipo: "desenho", x0: ponto.x, y0: ponto.y, x1: ponto.x, y1: ponto.y };
                const rascunho = d.createElement("div");
                rascunho.className = "panfleto-caixa-rascunho";
                rascunho.setAttribute("data-panfleto-ui", "1");
                camadaCaixas(folha).appendChild(rascunho);
                caixaGesto.rascunho = rascunho;
                return;
            }
            const caixa = alca ? alca.closest(".panfleto-caixa") : (pega && pega.closest ? pega.closest(".panfleto-caixa") : null);
            if (!caixa) return;
            if (caixa.classList.contains("is-atras") && !alca && !(ev.target.closest && ev.target.closest(".panfleto-caixa-pega, .panfleto-caixa-mover"))) return;
            ev.preventDefault();
            selecionarCaixa(caixa);
            caixaGesto = {
                tipo: alca ? "redim" : "mover",
                alca: alca ? alca.dataset.alca : "",
                x0: ponto.x,
                y0: ponto.y,
                inicio: lerCaixa(caixa),
                el: caixa
            };
        });
        d.addEventListener("pointermove", function (ev) {
            if (!caixaGesto) return;
            const ponto = pontoNaFolha(ev);
            if (!ponto) return;
            if (caixaGesto.tipo === "desenho") {
                caixaGesto.x1 = ponto.x;
                caixaGesto.y1 = ponto.y;
                const x = Math.min(caixaGesto.x0, ponto.x);
                const y = Math.min(caixaGesto.y0, ponto.y);
                const w = Math.abs(ponto.x - caixaGesto.x0);
                const h = Math.abs(ponto.y - caixaGesto.y0);
                if (caixaGesto.rascunho) {
                    caixaGesto.rascunho.style.left = x + "%";
                    caixaGesto.rascunho.style.top = y + "%";
                    caixaGesto.rascunho.style.width = w + "%";
                    caixaGesto.rascunho.style.height = h + "%";
                }
                return;
            }
            const dx = ponto.x - caixaGesto.x0;
            const dy = ponto.y - caixaGesto.y0;
            const ini = caixaGesto.inicio;
            let caixa = { x: ini.x, y: ini.y, w: ini.w, h: ini.h };
            if (caixaGesto.tipo === "mover") {
                caixa.x = ini.x + dx;
                caixa.y = ini.y + dy;
                caixa = encaixarCaixa(caixaGesto.el, caixa, ev.altKey);
            } else {
                const a = caixaGesto.alca;
                if (a.indexOf("w") !== -1) { caixa.x = ini.x + dx; caixa.w = ini.w - dx; }
                if (a.indexOf("e") !== -1) caixa.w = ini.w + dx;
                if (a.indexOf("n") !== -1) { caixa.y = ini.y + dy; caixa.h = ini.h - dy; }
                if (a.indexOf("s") !== -1) caixa.h = ini.h + dy;
                if (caixa.w < 2) { caixa.w = 2; if (a.indexOf("w") !== -1) caixa.x = ini.x + ini.w - 2; }
                if (caixa.h < 2) { caixa.h = 2; if (a.indexOf("n") !== -1) caixa.y = ini.y + ini.h - 2; }
            }
            gravarCaixa(caixaGesto.el, caixa);
            atualizarMedida();
        });
        function fimGesto() {
            if (!caixaGesto) return;
            if (caixaGesto.tipo === "desenho") {
                const w = Math.abs(caixaGesto.x1 - caixaGesto.x0);
                const h = Math.abs(caixaGesto.y1 - caixaGesto.y0);
                if (caixaGesto.rascunho) caixaGesto.rascunho.remove();
                if (w < 1.5 && h < 1.5) criarCaixa({ x: caixaGesto.x0, y: caixaGesto.y0, w: 30, h: 18 });
                else criarCaixa({
                    x: Math.min(caixaGesto.x0, caixaGesto.x1),
                    y: Math.min(caixaGesto.y0, caixaGesto.y1),
                    w: Math.max(2, w),
                    h: Math.max(2, h)
                });
            } else {
                empilhar();
            }
            caixaGesto = null;
            ignorarCliqueCaixa = true;
            limparGuias();
        }
        d.addEventListener("pointerup", fimGesto);
        d.addEventListener("pointercancel", fimGesto);
    }

    const LAYOUT_CSS = ".folha.layout-faixas.triptico{grid-template-columns:minmax(0,1fr)!important;grid-template-rows:repeat(var(--qtd-paineis,3),minmax(min-content,1fr));min-height:760px}.folha.layout-faixas .painel+.painel::before{left:0;right:0;top:0;bottom:auto;border-left:0;border-top:1.5px dashed var(--dobra,rgba(80,65,35,.55))}.folha.layout-faixas .dobra{left:50%;top:0;transform:translate(-50%,-50%)}.folha.layout-faixas .f-grid,.folha.layout-faixas .verso-grid{grid-template-columns:minmax(0,1fr)!important}@media print{.folha.layout-faixas.triptico{height:209.5mm;min-height:0}}";

    function estiloLayout(d) {
        if (!d || d.getElementById("panfleto-layout-style")) return;
        const s = d.createElement("style");
        s.id = "panfleto-layout-style";
        s.textContent = LAYOUT_CSS;
        (d.head || d.documentElement).appendChild(s);
    }

    const DOBRA_CSS = ".folha{position:relative}.panfleto-dobras{position:absolute;inset:0;z-index:8;pointer-events:none}.panfleto-dobra{position:absolute;pointer-events:none}.panfleto-dobra-v{top:0;bottom:0;width:0}.panfleto-dobra-h{left:0;right:0;height:0}.panfleto-dobra-linha{position:absolute;pointer-events:none}.panfleto-dobra-v .panfleto-dobra-linha{top:0;bottom:0;left:0;border-left:1.5px dashed var(--dobra,rgba(80,65,35,.55))}.panfleto-dobra-h .panfleto-dobra-linha{left:0;right:0;top:0;border-top:1.5px dashed var(--dobra,rgba(80,65,35,.55))}.panfleto-dobra-pega{pointer-events:auto;position:absolute;z-index:2;background:transparent}.panfleto-dobra-v .panfleto-dobra-pega{top:0;bottom:0;left:-5px;width:10px;cursor:ew-resize}.panfleto-dobra-h .panfleto-dobra-pega{left:0;right:0;top:-5px;height:10px;cursor:ns-resize}.panfleto-dobra-rotulo{pointer-events:auto;position:absolute;z-index:3;font:600 .6rem/1 var(--sans,sans-serif);letter-spacing:.1em;text-transform:uppercase;background:var(--papel,#f8f7f3);color:#3d362e;border:1px solid rgba(60,50,30,.35);padding:4px 7px;border-radius:2px;white-space:nowrap;cursor:grab}.panfleto-dobra-v .panfleto-dobra-rotulo{top:10px;left:0;transform:translateX(-50%)}.panfleto-dobra-h .panfleto-dobra-rotulo{left:50%;top:0;transform:translate(-50%,-50%)}.panfleto-dobra.is-selecionada .panfleto-dobra-linha{border-color:#8c1d1d}.panfleto-dobra-medida{pointer-events:none;position:absolute;z-index:4;background:#1f3a5f;color:#fff;font:600 11px/1.3 sans-serif;padding:2px 6px;border-radius:3px;white-space:nowrap}.panfleto-dobra-v .panfleto-dobra-medida{top:36px;left:8px}.panfleto-dobra-h .panfleto-dobra-medida{left:8px;top:8px}@media print{.panfleto-dobras{display:none!important}html.panfleto-mostrar-dobras .panfleto-dobras{display:block!important}html.panfleto-mostrar-dobras .panfleto-dobra-linha{border-color:#c8c2b6!important}.panfleto-dobra-pega,.panfleto-dobra-rotulo,.panfleto-dobra-medida,.dobra{display:none!important}html.panfleto-mostrar-dobras .painel+.painel::before{border-color:#c8c2b6!important}}";

    function estiloSobrancelha(d) {
        if (!d || d.getElementById("panfleto-sobrancelha-style")) return;
        const s = d.createElement("style");
        s.id = "panfleto-sobrancelha-style";
        s.textContent = SOBRANCELHA_CSS;
        (d.head || d.documentElement).appendChild(s);
    }

    const CONTAINER_CSS = ".folha.tem-containers .painel,.folha.tem-containers .tool,.folha.tem-containers .verso-bloco{position:relative;padding:0!important;display:block!important;overflow:hidden}.panfleto-containers{position:absolute;inset:0;z-index:1}.panfleto-container{position:absolute;box-sizing:border-box;overflow:hidden;display:flex;flex-direction:column;gap:6px;padding:16px;background:transparent;color:inherit}.panfleto-container.is-escuro{background:#181c20;color:#f8f7f3}.panfleto-container.is-claro{background:#fff;color:#181c20}.panfleto-container.is-selecionado{outline:2px solid #1f3a5f;outline-offset:-2px;z-index:2}.panfleto-container>.dobra{display:none}@media print{.panfleto-container.is-selecionado{outline:none!important}}";
    let containerSelecionado = null;

    function estiloContainers(d) {
        if (!d || d.getElementById("panfleto-container-style")) return;
        const s = d.createElement("style");
        s.id = "panfleto-container-style";
        s.textContent = CONTAINER_CSS;
        (d.head || d.documentElement).appendChild(s);
    }

    function containersAtivos(folha) {
        return !!(folha && folha.getAttribute("data-containers") === "1");
    }

    function containersDaFolha() {
        const folha = folhaAtual();
        if (!folha) return [];
        return Array.from(folha.querySelectorAll(".panfleto-container"));
    }

    function cortesDoPainel(painel) {
        const folha = painel.closest(".folha") || folhaAtual();
        const fr = folha.getBoundingClientRect();
        const pr = painel.getBoundingClientRect();
        const xs = [0, 100];
        const ys = [0, 100];
        dobrasDaFolha().forEach(function (dobra) {
            const pos = Number(dobra.getAttribute("data-pos") || 50);
            if (dobra.getAttribute("data-eixo") === "h") {
                const y = fr.top + pos / 100 * fr.height;
                if (y > pr.top + 2 && y < pr.bottom - 2) ys.push((y - pr.top) / (pr.height || 1) * 100);
            } else {
                const x = fr.left + pos / 100 * fr.width;
                if (x > pr.left + 2 && x < pr.right - 2) xs.push((x - pr.left) / (pr.width || 1) * 100);
            }
        });
        function unicos(lista) {
            return lista.map(function (n) { return Math.round(n * 10) / 10; }).sort(function (a, b) { return a - b; }).filter(function (n, i, arr) { return i === 0 || Math.abs(n - arr[i - 1]) > 0.4; });
        }
        return { xs: unicos(xs), ys: unicos(ys) };
    }

    function ladoDoContainer(xi, yi, xs, ys) {
        const partes = [];
        if (xs.length > 2) partes.push(xi === 0 ? "esquerda" : xi === xs.length - 2 ? "direita" : "meio");
        if (ys.length > 2) partes.push(yi === 0 ? "cima" : yi === ys.length - 2 ? "baixo" : "meio");
        return partes.join(" · ") || "inteiro";
    }

    function rotuloContainer(el) {
        if (!el) return "Container";
        const lista = containersDaFolha();
        const n = lista.indexOf(el) + 1;
        const painel = el.closest(".painel, .tool, .verso-bloco");
        const folha = folhaAtual();
        const tipo = folha && folha.classList.contains("layout-faixas") ? "Faixa" : "Coluna";
        const pi = painel ? paineisDaFolha().indexOf(painel) + 1 : 1;
        const lado = el.getAttribute("data-lado") || "";
        return "Container " + n + " · " + tipo + " " + pi + (lado && lado !== "inteiro" ? " · " + lado : "");
    }

    function placeholderContainer(d) {
        const frag = d.createElement("div");
        frag.innerHTML = '<p class="kicker">Painel</p><h2>Título</h2><p>Clique para editar</p>';
        return Array.from(frag.childNodes);
    }

    function containerSoPlaceholder(el) {
        const clone = el.cloneNode(true);
        clone.querySelectorAll("[data-panfleto-ui], .panfleto-fundo").forEach(function (n) { n.remove(); });
        const texto = (clone.textContent || "").replace(/\s+/g, " ").trim();
        return texto === "Painel Título Clique para editar" && !clone.querySelector("img, svg, .panfleto-icone");
    }

    function filhosDeConteudo(raiz) {
        return Array.from(raiz.childNodes).filter(function (no) {
            if (no.nodeType !== 1) return !!(no.textContent || "").trim();
            if (no.classList.contains("dobra") || no.classList.contains("panfleto-fundo") || no.classList.contains("panfleto-containers") || no.hasAttribute("data-panfleto-ui")) return false;
            return true;
        });
    }

    function criarContainer(d, chave) {
        const el = d.createElement("div");
        el.className = "panfleto-container";
        el.setAttribute("data-chave", chave);
        el.setAttribute("data-padding", "16");
        return el;
    }

    function posicionarContainer(el, x0, y0, x1, y1, lado) {
        el.style.left = x0 + "%";
        el.style.top = y0 + "%";
        el.style.width = Math.max(0, x1 - x0) + "%";
        el.style.height = Math.max(0, y1 - y0) + "%";
        el.setAttribute("data-lado", lado);
    }

    function sincronizarContainers(remontarConteudo) {
        const d = doc();
        const folha = folhaAtual();
        if (!d || !folha) return;
        estiloContainers(d);
        const ligado = containersAtivos(folha);
        folha.classList.toggle("tem-containers", ligado);
        const caixa = document.getElementById("panfletos-containers");
        if (caixa) caixa.checked = ligado;
        if (!ligado) {
            folha.querySelectorAll(".panfleto-containers").forEach(function (wrap) {
                const painel = wrap.parentElement;
                Array.from(wrap.querySelectorAll(".panfleto-container")).forEach(function (container) {
                    filhosDeConteudo(container).forEach(function (no) { painel.appendChild(no); });
                });
                wrap.remove();
            });
            containerSelecionado = null;
            atualizarAjusteContainer();
            return;
        }
        paineisDaFolha().forEach(function (painel, pi) {
            let wrap = painel.querySelector(":scope > .panfleto-containers");
            if (!wrap) {
                wrap = d.createElement("div");
                wrap.className = "panfleto-containers";
                painel.appendChild(wrap);
            }
            const antigos = {};
            Array.from(wrap.querySelectorAll(":scope > .panfleto-container")).forEach(function (el) {
                antigos[el.getAttribute("data-chave")] = el;
            });
            const cortes = cortesDoPainel(painel);
            const usados = {};
            const novos = [];
            for (let yi = 0; yi < cortes.ys.length - 1; yi++) {
                for (let xi = 0; xi < cortes.xs.length - 1; xi++) {
                    const chave = "p" + pi + "-x" + xi + "-y" + yi;
                    let el = antigos[chave];
                    if (!el) {
                        el = criarContainer(d, chave);
                        if (!remontarConteudo && xi === 0 && yi === 0 && !Object.keys(antigos).length) {
                            filhosDeConteudo(painel).forEach(function (no) { el.appendChild(no); });
                        } else {
                            placeholderContainer(d).forEach(function (no) { el.appendChild(no); });
                        }
                        wrap.appendChild(el);
                    }
                    posicionarContainer(el, cortes.xs[xi], cortes.ys[yi], cortes.xs[xi + 1], cortes.ys[yi + 1], ladoDoContainer(xi, yi, cortes.xs, cortes.ys));
                    usados[chave] = el;
                    novos.push(el);
                }
            }
            Object.keys(antigos).forEach(function (chave) {
                if (usados[chave]) return;
                const morto = antigos[chave];
                const partes = chave.split("-");
                const xi = Number((partes[1] || "x0").slice(1));
                const yi = Number((partes[2] || "y0").slice(1));
                const vizinho = usados["p" + pi + "-x" + Math.max(0, xi - 1) + "-y" + yi] || usados["p" + pi + "-x" + xi + "-y" + Math.max(0, yi - 1)] || novos[0];
                if (vizinho && !containerSoPlaceholder(morto)) {
                    filhosDeConteudo(morto).forEach(function (no) { vizinho.appendChild(no); });
                }
                if (containerSelecionado === morto) containerSelecionado = vizinho || null;
                morto.remove();
            });
        });
        marcarEditaveis(d);
        prepararMovimento(d);
        if (containerSelecionado && !containerSelecionado.isConnected) containerSelecionado = null;
        atualizarAjusteContainer();
        atualizarBotoesCaixa();
    }

    function selecionarContainer(el) {
        const d = doc();
        if (d) d.querySelectorAll(".panfleto-container.is-selecionado").forEach(function (n) { n.classList.remove("is-selecionado"); });
        containerSelecionado = el && el.isConnected ? el : null;
        if (containerSelecionado) {
            containerSelecionado.classList.add("is-selecionado");
            alvoFundo = containerSelecionado;
        }
        atualizarAjusteContainer();
        atualizarMedida();
        atualizarBotoesCaixa();
        sincronizarRaio();
    }

    function atualizarAjusteContainer() {
        const caixa = document.getElementById("panfletos-container-ajuste");
        const nome = document.getElementById("panfletos-container-nome");
        if (!caixa) return;
        caixa.hidden = !containerSelecionado;
        if (!containerSelecionado) return;
        if (nome) nome.textContent = rotuloContainer(containerSelecionado);
        const fundo = document.getElementById("panfletos-container-fundo");
        const texto = document.getElementById("panfletos-container-texto");
        const escuro = document.getElementById("panfletos-container-escuro");
        const pad = document.getElementById("panfletos-container-padding");
        if (fundo) fundo.value = corParaInput(containerSelecionado.style.backgroundColor) || "#f8f7f3";
        if (texto) texto.value = corParaInput(containerSelecionado.style.color) || "#1b1713";
        if (escuro) escuro.checked = containerSelecionado.classList.contains("is-escuro");
        if (pad) pad.value = containerSelecionado.getAttribute("data-padding") || "16";
    }

    function definirContainers(ligado) {
        const folha = folhaAtual();
        if (!folha) return;
        folha.setAttribute("data-containers", ligado ? "1" : "0");
        sincronizarContainers(false);
        empilhar();
        st(ligado ? "Página dividida em containers." : "Containers desfeitos.", "ok");
    }

    function estiloDobras(d) {
        if (!d || d.getElementById("panfleto-dobra-style")) return;
        const s = d.createElement("style");
        s.id = "panfleto-dobra-style";
        s.textContent = DOBRA_CSS;
        (d.head || d.documentElement).appendChild(s);
    }

    function camadaDobras(folha) {
        let camada = folha.querySelector(":scope > .panfleto-dobras");
        if (!camada) {
            camada = folha.ownerDocument.createElement("div");
            camada.className = "panfleto-dobras";
            folha.appendChild(camada);
        }
        return camada;
    }

    function dobrasDaFolha() {
        const folha = folhaAtual();
        if (!folha) return [];
        return Array.from(folha.querySelectorAll(".panfleto-dobra"));
    }

    function folhaEhPaisagem(folha) {
        const d = folha && folha.ownerDocument;
        const css = d ? Array.from(d.querySelectorAll("style")).map((s) => s.textContent || "").join("\n") : "";
        return /size:\s*A4\s+landscape/i.test(css) || (folha && folha.offsetWidth > folha.offsetHeight);
    }

    function textoMedidaDobra(el) {
        const folha = folhaAtual();
        if (!folha || !el) return "";
        const eixo = el.getAttribute("data-eixo") === "h" ? "h" : "v";
        const pos = Math.max(0, Math.min(100, Number(el.getAttribute("data-pos") || 50)));
        const totalPx = eixo === "v" ? (folha.offsetWidth || 1) : (folha.offsetHeight || 1);
        const px = Math.round(pos / 100 * totalPx);
        const paisagem = folhaEhPaisagem(folha);
        const totalMm = eixo === "v" ? (paisagem ? 297 : 210) : (paisagem ? 210 : 297);
        const mm = (pos / 100 * totalMm).toFixed(1);
        return pos.toFixed(1).replace(/\.0$/, "") + "% · " + px + " px · " + mm + " mm";
    }

    function rotuloDobra(el, indiceV, indiceH) {
        return el.getAttribute("data-eixo") === "h" ? "DOBRA H" + indiceH : "DOBRA V" + indiceV;
    }

    function atualizarRotulosDobras() {
        let v = 0;
        let h = 0;
        dobrasDaFolha().forEach(function (el) {
            if (el.getAttribute("data-eixo") === "h") h += 1;
            else v += 1;
            const rotulo = el.querySelector(".panfleto-dobra-rotulo");
            if (rotulo) rotulo.textContent = rotuloDobra(el, v, h);
            el.classList.toggle("is-selecionada", el === dobraSelecionada);
            let medida = el.querySelector(".panfleto-dobra-medida");
            if (el === dobraSelecionada || (dobraGesto && dobraGesto.el === el)) {
                if (!medida) {
                    medida = el.ownerDocument.createElement("span");
                    medida.className = "panfleto-dobra-medida";
                    el.appendChild(medida);
                }
                medida.textContent = textoMedidaDobra(el);
            } else if (medida) {
                medida.remove();
            }
        });
        const saida = document.getElementById("panfletos-dobra-medida");
        if (saida) {
            saida.hidden = !dobraSelecionada;
            saida.textContent = dobraSelecionada ? textoMedidaDobra(dobraSelecionada) : "";
        }
        atualizarListaDobras();
    }

    function atualizarListaDobras() {
        const lista = document.getElementById("panfletos-dobra-lista");
        if (!lista) return;
        lista.innerHTML = "";
        let v = 0;
        let h = 0;
        dobrasDaFolha().forEach(function (el) {
            if (el.getAttribute("data-eixo") === "h") h += 1;
            else v += 1;
            const nome = rotuloDobra(el, v, h);
            const linha = document.createElement("div");
            linha.className = "panfletos-caixa-linha";
            linha.setAttribute("role", "listitem");
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "panfletos-caixa-escolher";
            btn.textContent = nome + " · " + textoMedidaDobra(el);
            btn.classList.toggle("is-atual", el === dobraSelecionada);
            btn.addEventListener("click", function () { selecionarDobra(el); });
            const lixo = document.createElement("button");
            lixo.type = "button";
            lixo.className = "panfletos-caixa-excluir";
            lixo.setAttribute("aria-label", "Excluir " + nome);
            lixo.title = "Excluir " + nome;
            lixo.innerHTML = '<i class="fa-solid fa-trash-can" aria-hidden="true"></i>';
            lixo.addEventListener("click", function (ev) {
                ev.stopPropagation();
                removerDobra(el);
            });
            linha.appendChild(btn);
            linha.appendChild(lixo);
            lista.appendChild(linha);
        });
    }

    function posicionarDobra(el, pos) {
        const valor = Math.max(0, Math.min(100, pos));
        el.setAttribute("data-pos", String(Math.round(valor * 10) / 10));
        if (el.getAttribute("data-eixo") === "h") el.style.top = valor + "%";
        else el.style.left = valor + "%";
    }

    function selecionarDobra(el) {
        dobraSelecionada = el && el.isConnected ? el : null;
        atualizarRotulosDobras();
    }

    function removerDobra(el) {
        if (!el) return;
        if (dobraSelecionada === el) dobraSelecionada = null;
        el.remove();
        atualizarRotulosDobras();
        if (containersAtivos(folhaAtual())) sincronizarContainers(true);
        empilhar();
        st("Dobra removida.", "ok");
    }

    function adicionarDobra(eixo) {
        const folha = folhaAtual();
        const d = doc();
        if (!folha || !d) return;
        estiloDobras(d);
        const camada = camadaDobras(folha);
        const el = d.createElement("div");
        el.className = "panfleto-dobra panfleto-dobra-" + (eixo === "h" ? "h" : "v");
        el.setAttribute("data-eixo", eixo === "h" ? "h" : "v");
        el.innerHTML = '<i class="panfleto-dobra-linha" aria-hidden="true"></i><i class="panfleto-dobra-pega" aria-hidden="true"></i><button type="button" class="panfleto-dobra-rotulo"></button>';
        posicionarDobra(el, 50);
        camada.appendChild(el);
        selecionarDobra(el);
        if (containersAtivos(folha)) sincronizarContainers(true);
        empilhar();
        st(eixo === "h" ? "Dobra horizontal no meio." : "Dobra vertical no meio.", "ok");
    }

    function encaixarDobra(el, pos, semEncaixe) {
        const folha = folhaAtual();
        limparGuias();
        if (!folha || semEncaixe) return pos;
        const eixo = el.getAttribute("data-eixo") === "h" ? "h" : "v";
        const total = eixo === "v" ? (folha.offsetWidth || 1) : (folha.offsetHeight || 1);
        const px = pos / 100 * total;
        const alvos = [0, total * 0.25, total / 3, total / 2, total * 2 / 3, total * 0.75, total];
        paineisDaFolha().forEach(function (painel) {
            if (eixo === "v") alvos.push(painel.offsetLeft, painel.offsetLeft + painel.offsetWidth);
            else alvos.push(painel.offsetTop, painel.offsetTop + painel.offsetHeight);
        });
        let escolhido = null;
        alvos.forEach(function (alvo) {
            const dist = Math.abs(px - alvo);
            if (dist <= 8 && (!escolhido || dist < escolhido.dist)) escolhido = { alvo: alvo, dist: dist };
        });
        if (!escolhido) return pos;
        mostrarGuia(folha, eixo === "v" ? "v" : "h", escolhido.alvo);
        return escolhido.alvo / total * 100;
    }

    function prepararDobras(d) {
        if (!d) return;
        estiloDobras(d);
        d.documentElement.classList.toggle("panfleto-mostrar-dobras", !!mostrarDobrasExport);
        const folha = d.querySelector(".folha") || d.body;
        if (!folha) return;
        if (folha.querySelector(".panfleto-dobra")) camadaDobras(folha);
        dobraSelecionada = null;
        atualizarRotulosDobras();
    }

    function ligarDobras(d) {
        if (!d || d.documentElement.getAttribute("data-dobras-ligadas") === "1") return;
        d.documentElement.setAttribute("data-dobras-ligadas", "1");
        d.addEventListener("pointerdown", function (ev) {
            const pega = ev.target.closest && ev.target.closest(".panfleto-dobra-pega, .panfleto-dobra-rotulo");
            if (!pega) return;
            const el = pega.closest(".panfleto-dobra");
            if (!el) return;
            ev.preventDefault();
            ev.stopPropagation();
            selecionarDobra(el);
            dobraGesto = { el: el, eixo: el.getAttribute("data-eixo") === "h" ? "h" : "v", x: ev.clientX, y: ev.clientY, moved: false };
            if (pega.setPointerCapture) pega.setPointerCapture(ev.pointerId);
        });
        d.addEventListener("pointermove", function (ev) {
            if (!dobraGesto) return;
            if (!dobraGesto.moved && Math.hypot(ev.clientX - dobraGesto.x, ev.clientY - dobraGesto.y) < 4) return;
            dobraGesto.moved = true;
            const folha = folhaAtual();
            if (!folha) return;
            const r = folha.getBoundingClientRect();
            const bruto = dobraGesto.eixo === "v"
                ? ((ev.clientX - r.left) / (r.width || 1)) * 100
                : ((ev.clientY - r.top) / (r.height || 1)) * 100;
            posicionarDobra(dobraGesto.el, encaixarDobra(dobraGesto.el, bruto, ev.altKey));
            atualizarRotulosDobras();
            if (containersAtivos(folhaAtual())) sincronizarContainers(true);
        });
        function cliqueAtravesDaDobra(ev) {
            const pegas = d.querySelectorAll(".panfleto-dobra-pega, .panfleto-dobra-rotulo");
            pegas.forEach(function (el) { el.style.pointerEvents = "none"; });
            const abaixo = d.elementFromPoint(ev.clientX, ev.clientY);
            if (abaixo) {
                const editavel = abaixo.closest && abaixo.closest("[contenteditable=true]");
                if (editavel && editavel.focus) editavel.focus();
                abaixo.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: d.defaultView, clientX: ev.clientX, clientY: ev.clientY }));
            }
            pegas.forEach(function (el) { el.style.pointerEvents = ""; });
        }
        function soltarDobra(ev) {
            if (!dobraGesto) return;
            const gesto = dobraGesto;
            dobraGesto = null;
            limparGuias();
            atualizarRotulosDobras();
            if (!gesto.moved) {
                cliqueAtravesDaDobra(ev || gesto);
                return;
            }
            empilhar();
        }
        d.addEventListener("pointerup", soltarDobra);
        d.addEventListener("pointercancel", soltarDobra);
    }

    function paineisDaFolha() {
        const folha = folhaAtual();
        if (!folha) return [];
        const tri = folha.querySelectorAll(":scope > .painel");
        if (tri.length) return Array.from(tri);
        const tools = folha.querySelectorAll(".f-grid > .tool");
        if (tools.length) return Array.from(tools);
        return Array.from(folha.querySelectorAll(".verso-grid > .verso-bloco"));
    }

    function painelTemConteudo(el) {
        const clone = el.cloneNode(true);
        clone.querySelectorAll(".dobra, .panfleto-fundo, [data-panfleto-ui]").forEach((n) => n.remove());
        return !!(clone.textContent || "").trim() || !!clone.querySelector("img,svg");
    }

    function atualizarRotuloColuna() {
        const folha = folhaAtual();
        const faixas = !!(folha && folha.classList.contains("layout-faixas"));
        const rotulo = document.getElementById("panfletos-fundo-coluna-rotulo");
        if (rotulo) rotulo.textContent = faixas ? "Faixa" : "Coluna";
    }

    function atualizarLayoutControle() {
        const folha = folhaAtual();
        const faixas = !!(folha && folha.classList.contains("layout-faixas"));
        const colunas = document.getElementById("panfletos-layout-colunas");
        const faixasBtn = document.getElementById("panfletos-layout-faixas");
        const qtd = document.getElementById("panfletos-layout-qtd");
        if (colunas) colunas.setAttribute("aria-pressed", faixas ? "false" : "true");
        if (faixasBtn) faixasBtn.setAttribute("aria-pressed", faixas ? "true" : "false");
        if (qtd) qtd.value = String(Math.max(1, paineisDaFolha().length || 1));
        atualizarRotuloColuna();
    }

    function aplicarQuantidadePaineis(folha, quantidade) {
        const paineis = paineisDaFolha();
        if (!folha || !paineis.length) return;
        folha.style.setProperty("--qtd-paineis", String(quantidade));
        if (!folha.classList.contains("layout-faixas")) {
            if (folha.classList.contains("triptico") && quantidade === 3) folha.style.gridTemplateColumns = "";
            else folha.style.gridTemplateColumns = "repeat(" + quantidade + ", minmax(0, 1fr))";
        } else {
            folha.style.gridTemplateColumns = "";
        }
        const grade = folha.querySelector(".f-grid, .verso-grid");
        if (grade && !folha.classList.contains("triptico")) {
            grade.style.gridTemplateColumns = folha.classList.contains("layout-faixas") ? "minmax(0, 1fr)" : "repeat(" + Math.min(quantidade, 2) + ", minmax(0, 1fr))";
        }
    }

    function definirLayout(faixas) {
        const d = doc();
        const folha = folhaAtual();
        if (!d || !folha) return;
        estiloLayout(d);
        folha.classList.toggle("layout-faixas", !!faixas);
        folha.setAttribute("data-layout", faixas ? "faixas" : "colunas");
        aplicarQuantidadePaineis(folha, paineisDaFolha().length || 1);
        if (containersAtivos(folha)) sincronizarContainers(true);
        atualizarLayoutControle();
        ajustarPalco();
        atualizarBotoesCaixa();
        empilhar();
        st(faixas ? "Página em faixas." : "Página em colunas.", "ok");
    }

    function definirQuantidade(nova) {
        const d = doc();
        const folha = folhaAtual();
        const paineis = paineisDaFolha();
        if (!d || !folha || !paineis.length) return;
        nova = Math.max(1, Math.min(4, Number(nova) || paineis.length));
        if (nova === paineis.length) {
            atualizarLayoutControle();
            return;
        }
        if (nova > paineis.length) {
            const modelo = paineis[paineis.length - 1];
            const pai = modelo.parentElement;
            while (paineisDaFolha().length < nova) {
                const novo = d.createElement(modelo.tagName.toLowerCase());
                novo.className = modelo.className.replace(/\bpanfleto-[^\s]+\b/g, "").trim();
                if (folha.classList.contains("triptico")) {
                    novo.innerHTML = '<span class="dobra">Faixa</span><p class="kicker">Painel</p><h2>Título</h2><p>Clique para editar este painel.</p>';
                } else {
                    novo.innerHTML = "<h2>Título</h2><p>Clique para editar este painel.</p>";
                }
                pai.appendChild(novo);
            }
        } else {
            const sobra = paineis.slice(nova);
            const destino = paineis[nova - 1];
            const cheios = sobra.filter(painelTemConteudo);
            if (cheios.length && !confirm("Os painéis a mais têm conteúdo. Mover esse conteúdo para o último painel que fica?")) {
                atualizarLayoutControle();
                return;
            }
            sobra.forEach(function (painel) {
                if (painelTemConteudo(painel)) {
                    Array.from(painel.childNodes).forEach(function (no) {
                        if (no.nodeType === 1 && no.classList && no.classList.contains("dobra")) return;
                        destino.appendChild(no);
                    });
                }
                painel.remove();
            });
        }
        estiloLayout(d);
        aplicarQuantidadePaineis(folha, nova);
        if (containersAtivos(folha)) sincronizarContainers(true);
        marcarEditaveis(d);
        atualizarLayoutControle();
        ajustarPalco();
        empilhar();
        st("Quantidade atualizada.", "ok");
    }

    let movArrasto = null;
    let movLongo = 0;

    function limparGuias() {
        const d = doc();
        if (!d) return;
        d.querySelectorAll(".panfleto-guia, .panfleto-solta").forEach((el) => el.remove());
    }

    function mostrarGuia(folha, eixo, posPx) {
        const guia = folha.ownerDocument.createElement("i");
        guia.className = "panfleto-guia " + (eixo === "v" ? "panfleto-guia-v" : "panfleto-guia-h");
        guia.setAttribute("data-panfleto-ui", "1");
        if (eixo === "v") {
            guia.style.left = posPx + "px";
            guia.style.width = "3px";
        } else {
            guia.style.top = posPx + "px";
            guia.style.height = "3px";
        }
        camadaCaixas(folha).appendChild(guia);
    }

    function encaixarCaixa(el, caixa, semEncaixe) {
        const folha = folhaAtual();
        limparGuias();
        if (!folha || semEncaixe) return caixa;
        const fw = folha.offsetWidth || 1;
        const fh = folha.offsetHeight || 1;
        const px = { x: caixa.x / 100 * fw, y: caixa.y / 100 * fh, w: caixa.w / 100 * fw, h: caixa.h / 100 * fh };
        const alvosX = [0, fw, fw / 2];
        const alvosY = [0, fh, fh / 2];
        folha.querySelectorAll(".painel").forEach(function (painel) {
            alvosX.push(painel.offsetLeft, painel.offsetLeft + painel.offsetWidth);
        });
        caixasDaFolha().forEach(function (outra) {
            if (outra === el) return;
            const o = lerCaixa(outra);
            alvosX.push(o.x / 100 * fw, (o.x + o.w) / 100 * fw, (o.x + o.w / 2) / 100 * fw);
            alvosY.push(o.y / 100 * fh, (o.y + o.h) / 100 * fh, (o.y + o.h / 2) / 100 * fh);
        });
        function melhor(valor, alvos) {
            let escolhido = null;
            alvos.forEach(function (alvo) {
                const dist = Math.abs(valor - alvo);
                if (dist <= 6 && (!escolhido || dist < escolhido.dist)) escolhido = { alvo: alvo, dist: dist };
            });
            return escolhido;
        }
        const esq = melhor(px.x, alvosX);
        const dir = melhor(px.x + px.w, alvosX);
        const meioX = melhor(px.x + px.w / 2, alvosX);
        if (esq) { px.x = esq.alvo; mostrarGuia(folha, "v", esq.alvo); }
        else if (dir) { px.x = dir.alvo - px.w; mostrarGuia(folha, "v", dir.alvo); }
        else if (meioX) { px.x = meioX.alvo - px.w / 2; mostrarGuia(folha, "v", meioX.alvo); }
        else { px.x = Math.round(px.x / 8) * 8; mostrarGuia(folha, "v", px.x); }
        const topo = melhor(px.y, alvosY);
        const base = melhor(px.y + px.h, alvosY);
        const meioY = melhor(px.y + px.h / 2, alvosY);
        if (topo) { px.y = topo.alvo; mostrarGuia(folha, "h", topo.alvo); }
        else if (base) { px.y = base.alvo - px.h; mostrarGuia(folha, "h", base.alvo); }
        else if (meioY) { px.y = meioY.alvo - px.h / 2; mostrarGuia(folha, "h", meioY.alvo); }
        else { px.y = Math.round(px.y / 8) * 8; mostrarGuia(folha, "h", px.y); }
        return { x: px.x / fw * 100, y: px.y / fh * 100, w: caixa.w, h: caixa.h };
    }

    function elementosMoveis(d) {
        const folha = d.querySelector(".folha") || d.body;
        const lista = [];
        folha.querySelectorAll(".panfleto-container, .painel, .tool, .verso-bloco, .panfleto-caixa-miolo").forEach(function (raiz) {
            if (raiz.classList.contains("painel") && raiz.querySelector(":scope > .panfleto-containers")) return;
            Array.from(raiz.children).forEach(function (el) {
                if (el.classList.contains("dobra") || el.classList.contains("panfleto-fundo") || el.hasAttribute("data-panfleto-ui")) return;
                lista.push(el);
            });
        });
        folha.querySelectorAll(".painel h1, .painel h2, .painel h3, .painel p, .painel img, .painel li, .painel figure, .tool h1, .tool h2, .tool h3, .tool p, .tool img, .tool li, .verso-bloco h1, .verso-bloco h2, .verso-bloco h3, .verso-bloco p, .verso-bloco img, .verso-bloco li, .panfleto-caixa-miolo h1, .panfleto-caixa-miolo h2, .panfleto-caixa-miolo h3, .panfleto-caixa-miolo p, .panfleto-caixa-miolo img").forEach(function (el) {
            if (lista.indexOf(el) === -1) lista.push(el);
        });
        return lista;
    }

    function acoesElemento(d) {
        const barra = d.createElement("div");
        barra.className = "panfleto-acoes";
        barra.setAttribute("data-panfleto-ui", "1");
        [["sobe", "↑", "Subir"], ["desce", "↓", "Descer"], ["dup", "⧉", "Duplicar"], ["apaga", "✕", "Excluir"]].forEach(function (item) {
            const btn = d.createElement("button");
            btn.type = "button";
            btn.dataset.acao = item[0];
            btn.title = item[2];
            btn.textContent = item[1];
            barra.appendChild(btn);
        });
        return barra;
    }

    function prepararMovimento(d) {
        elementosMoveis(d).forEach(function (el) {
            if (el.querySelector(":scope > .panfleto-alca-mover")) return;
            el.setAttribute("data-panfleto-movel", "1");
            const alca = d.createElement("button");
            alca.type = "button";
            alca.className = "panfleto-alca-mover";
            alca.setAttribute("data-panfleto-ui", "1");
            alca.title = "Arrastar";
            alca.textContent = "⋮";
            el.insertBefore(alca, el.firstChild);
            el.appendChild(acoesElemento(d));
        });
    }

    function selecionarMovel(el) {
        const d = doc();
        if (!d) return;
        d.querySelectorAll(".panfleto-movel-sel").forEach((n) => n.classList.remove("panfleto-movel-sel"));
        if (el) el.classList.add("panfleto-movel-sel");
    }

    function destinoSoltura(d, x, y, arrastado) {
        const sob = d.elementFromPoint(x, y);
        if (!sob) return null;
        let caixa = sob.closest && sob.closest(".panfleto-caixa");
        if (!caixa) {
            caixa = Array.from(d.querySelectorAll(".panfleto-caixa")).find(function (item) {
                if (arrastado.contains(item)) return false;
                const r = item.getBoundingClientRect();
                return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
            }) || null;
        }
        const movel = sob.closest && sob.closest("[data-panfleto-movel]");
        const movelNaCaixa = !!(caixa && movel && caixa.contains(movel));
        if (caixa && !arrastado.contains(caixa) && !movelNaCaixa) {
            const miolo = mioloDaCaixa(caixa);
            return { pai: miolo, ref: null, marca: caixa, depois: true };
        }
        if (movel && movel !== arrastado && !arrastado.contains(movel)) {
            const r = movel.getBoundingClientRect();
            const depois = y > r.top + r.height / 2;
            return { pai: movel.parentElement, ref: depois ? movel.nextSibling : movel, marca: movel, depois: depois };
        }
        const container = sob.closest && sob.closest(".panfleto-container");
        if (container && !arrastado.contains(container)) return { pai: container, ref: null, marca: container, depois: true };
        const painel = sob.closest && sob.closest(".painel, .tool, .verso-bloco");
        if (painel && !arrastado.contains(painel)) return { pai: painel, ref: null, marca: painel, depois: true };
        return null;
    }

    function mostrarSoltura(d, destino) {
        d.querySelectorAll(".panfleto-solta").forEach((el) => el.remove());
        if (!destino || !destino.marca) return;
        const folha = d.querySelector(".folha") || d.body;
        const fr = folha.getBoundingClientRect();
        const mr = destino.marca.getBoundingClientRect();
        const linha = d.createElement("i");
        linha.className = "panfleto-solta";
        linha.setAttribute("data-panfleto-ui", "1");
        linha.style.left = (mr.left - fr.left) + "px";
        linha.style.width = mr.width + "px";
        linha.style.top = ((destino.depois ? mr.bottom : mr.top) - fr.top) + "px";
        camadaCaixas(folha).appendChild(linha);
    }

    function moverElementoPara(el, destino) {
        if (!el || !destino || !destino.pai || el === destino.pai || el.contains(destino.pai)) return;
        if (destino.ref && destino.ref.parentElement === destino.pai) destino.pai.insertBefore(el, destino.ref);
        else destino.pai.appendChild(el);
        const caixa = el.closest(".panfleto-caixa");
        if (caixa) atualizarOverflowCaixa(caixa);
        caixasDaFolha().forEach(atualizarOverflowCaixa);
    }

    function acaoElemento(el, acao) {
        if (!el) return;
        if (acao === "sobe" && el.previousElementSibling) el.parentElement.insertBefore(el, el.previousElementSibling);
        else if (acao === "desce" && el.nextElementSibling) el.parentElement.insertBefore(el.nextElementSibling, el);
        else if (acao === "dup") {
            const copia = el.cloneNode(true);
            copia.querySelectorAll("[data-panfleto-ui]").forEach((n) => n.remove());
            copia.classList.remove("panfleto-movel-sel", "panfleto-alvo");
            el.insertAdjacentElement("afterend", copia);
        } else if (acao === "apaga") el.remove();
        else return;
        const d = doc();
        if (d) prepararMovimento(d);
        empilhar();
        atualizarMedida();
    }

    function ligarMovimento(d) {
        d.addEventListener("pointerdown", function (ev) {
            const acao = ev.target.closest && ev.target.closest(".panfleto-acoes [data-acao]");
            if (acao) {
                ev.preventDefault();
                ev.stopPropagation();
                acaoElemento(acao.closest("[data-panfleto-movel]"), acao.dataset.acao);
                return;
            }
            const alca = ev.target.closest && ev.target.closest(".panfleto-alca-mover");
            if (!alca) return;
            const el = alca.closest("[data-panfleto-movel]");
            if (!el) return;
            ev.preventDefault();
            ev.stopPropagation();
            selecionarMovel(el);
            const iniciar = function () {
                movArrasto = { el: el, destino: null };
            };
            if (ev.pointerType === "touch") {
                clearTimeout(movLongo);
                movLongo = setTimeout(iniciar, 280);
                movArrasto = { el: el, pendente: true };
            } else iniciar();
        });
        d.addEventListener("pointermove", function (ev) {
            if (!movArrasto || movArrasto.pendente) return;
            const destino = destinoSoltura(d, ev.clientX, ev.clientY, movArrasto.el);
            movArrasto.destino = destino;
            mostrarSoltura(d, destino);
        });
        function soltar() {
            clearTimeout(movLongo);
            if (!movArrasto) return;
            if (!movArrasto.pendente && movArrasto.destino) {
                moverElementoPara(movArrasto.el, movArrasto.destino);
                empilhar();
            }
            movArrasto = null;
            limparGuias();
        }
        d.addEventListener("pointerup", soltar);
        d.addEventListener("pointercancel", soltar);
        d.addEventListener("click", function (ev) {
            const movel = ev.target.closest && ev.target.closest("[data-panfleto-movel]");
            if (movel) selecionarMovel(movel);
        });
    }

    function ligarFolha() {
        const d = doc();
        if (!d) return;
        tirarImpressao(d);
        estiloEditor(d);
        estiloLayout(d);
        estiloSobrancelha(d);
        estiloDobras(d);
        estiloContainers(d);
        aplicarTemaNoDocumento(d);
        prepararDobras(d);
        if (containersAtivos(d.querySelector(".folha"))) sincronizarContainers(true);
        montarGradeFundo();
        marcarEditaveis(d);
        prepararCaixas(d);
        prepararMovimento(d);
        ligarCaixas(d);
        ligarDobras(d);
        if (d.body) d.body.style.cursor = modoCaixa ? "crosshair" : "";
        d.addEventListener("keydown", function (ev) {
            if (ev.key === "Escape" && modoCaixa) definirModoCaixa(false);
        });
        ligarMovimento(d);
        atualizarLayoutControle();
        d.addEventListener("click", onClickFolha);
        d.addEventListener("input", onInputFolha);
        d.addEventListener("keydown", onKeyFolha);
        d.addEventListener("touchstart", function (ev) {
            if (!ev.changedTouches || !ev.changedTouches[0]) return;
            toqueX = ev.changedTouches[0].clientX;
            toqueY = ev.changedTouches[0].clientY;
        }, { passive: true });
        d.addEventListener("touchend", function (ev) {
            if (!ev.changedTouches || !ev.changedTouches[0] || paginas.length < 2) return;
            const dx = ev.changedTouches[0].clientX - toqueX;
            const dy = ev.changedTouches[0].clientY - toqueY;
            if (caixaGesto || modoCaixa) return;
            if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy)) return;
            irParaPagina(paginaAtual + (dx < 0 ? 1 : -1));
        }, { passive: true });
        const win = frame.contentWindow;
        if (win) {
            win.addEventListener("beforeprint", limparSelecao);
            win.addEventListener("afterprint", function () {
                alvoEl.textContent = "Nenhuma imagem selecionada. O arquivo ou a URL entra no ícone ou na imagem que você clicar; se nada estiver selecionado, a imagem é acrescentada na folha.";
            });
        }
        montarCores();
        montarFontes();
        ajustarPalco();
        observarPalco();
        montarFaixa();
        atualizarIndicador();
        alvoFundo = folhaAtual();
        preencherPainelFundo();
    }

    function onClickFolha(ev) {
        const d = doc();
        const alvo = ev.target;
        if (!alvo || !d) return;
        if (alvo.closest && alvo.closest(".panfleto-dobra-pega, .panfleto-dobra-rotulo")) return;
        const containerClique = alvo.closest && alvo.closest(".panfleto-container");
        if (containerClique) selecionarContainer(containerClique);
        else if (containerSelecionado) selecionarContainer(null);
        if (ignorarCliqueCaixa) {
            ignorarCliqueCaixa = false;
            return;
        }
        const link = alvo.closest && alvo.closest("a");
        if (link) ev.preventDefault();
        const caixaClique = alvo.closest && alvo.closest(".panfleto-caixa");
        const itemCaixa = alvo.closest && alvo.closest(".panfleto-caixa-miolo > *");
        if (itemCaixa) {
            selecionarElementoCaixa(itemCaixa);
            return;
        }
        if (caixaClique && (caixaClique.classList.contains("is-frente") || (alvo.closest && alvo.closest("[data-panfleto-ui]")))) {
            selecionarCaixa(caixaClique);
            return;
        }
        if (caixaSelecionada && !(alvo.closest && alvo.closest(".panfleto-caixa"))) selecionarCaixa(null);
        atualizarBotoesCaixa();
        const iconePanfleto = alvo.closest && alvo.closest(".panfleto-icone");
        const img = !iconePanfleto && alvo.closest && alvo.closest("img");
        const icone = !iconePanfleto && alvo.closest && alvo.closest("svg, .tool-icon, .use-icon, .mini-icon, .logo-mark, .emblema");
        d.querySelectorAll(".panfleto-alvo").forEach((el) => el.classList.remove("panfleto-alvo"));
        let bloco = alvo.nodeType === 1 ? alvo : alvo.parentElement;
        if (bloco && bloco.closest && bloco.closest(".panfleto-icone")) bloco = bloco.closest(".panfleto-icone");
        if (bloco && bloco.closest && bloco.closest(".panfleto-fundo")) bloco = bloco.closest(".panfleto-com-fundo");
        if (bloco && bloco !== d.body && bloco !== d.documentElement) {
            alvoFundo = bloco;
            preencherPainelFundo();
        }
        if (img) {
            alvoImagem = img;
            img.classList.add("panfleto-alvo");
            alvoEl.textContent = "Imagem selecionada. Envie um arquivo ou use uma URL para trocá-la.";
            return;
        }
        if (iconePanfleto) {
            alvoImagem = null;
            iconePanfleto.classList.add("panfleto-alvo");
            alvoEl.textContent = "Ícone selecionado.";
        } else if (icone) {
            alvoImagem = icone;
            icone.classList.add("panfleto-alvo");
            alvoEl.textContent = "Ícone selecionado. Envie um arquivo ou use uma URL para colocar uma imagem no lugar.";
        } else {
            alvoImagem = null;
            alvoEl.textContent = "Texto ou bloco selecionado. A imagem entra depois desse bloco, sem cortar o texto.";
        }
        atualizarMedida();
        sincronizarRaio();
        atualizarBotoesCaixa();
        atualizarAjusteIcone();
    }

    function onInputFolha() {
        sujo = true;
        agendarSalvar();
        if (caixaSelecionada) atualizarOverflowCaixa(caixaSelecionada);
        clearTimeout(editTimer);
        editTimer = setTimeout(function () {
            editTimer = 0;
            empilhar();
        }, 400);
    }

    function removerImagemSelecionada() {
        if (!alvoImagem || alvoImagem.tagName !== "IMG" || alvoImagem.getAttribute("data-panfleto-anexada") !== "1") {
            st("Selecione uma imagem acrescentada para removê-la.", "erro");
            return;
        }
        alvoImagem.remove();
        alvoImagem = null;
        alvoEl.textContent = "Imagem removida.";
        empilhar();
        atualizarMedida();
        st("Imagem removida.", "ok");
    }

    function onKeyFolha(ev) {
        if ((ev.key === "Delete" || ev.key === "Backspace") && elementoCaixa && !(ev.target && ev.target.isContentEditable)) {
            ev.preventDefault();
            removerElementoCaixa();
            return;
        }
        if (moverCaixaTeclado(ev)) {
            ev.preventDefault();
            return;
        }
        if ((ev.key === "Delete" || ev.key === "Backspace") && caixaSelecionada && !(ev.target && ev.target.isContentEditable)) {
            ev.preventDefault();
            removerCaixa();
            return;
        }
        if ((ev.key === "Delete" || ev.key === "Backspace") && alvoImagem && alvoImagem.tagName === "IMG" && alvoImagem.getAttribute("data-panfleto-anexada") === "1" && !(ev.target && ev.target.isContentEditable)) {
            ev.preventDefault();
            removerImagemSelecionada();
            return;
        }
        if ((ev.key === "ArrowLeft" || ev.key === "ArrowRight") && paginas.length > 1 && !caixaSelecionada && !(ev.target && ev.target.isContentEditable)) {
            ev.preventDefault();
            irParaPagina(paginaAtual + (ev.key === "ArrowRight" ? 1 : -1));
            return;
        }
        const meta = ev.ctrlKey || ev.metaKey;
        if (!meta) return;
        if (ev.key === "z" && !ev.shiftKey) {
            ev.preventDefault();
            desfazer();
        } else if (ev.key === "y" || (ev.key === "z" && ev.shiftKey)) {
            ev.preventDefault();
            refazer();
        }
    }

    function folhaPaisagem(d) {
        const css = Array.from(d.querySelectorAll("style")).map((s) => s.textContent).join("\n");
        return /@page\s*\{[^}]*landscape/i.test(css);
    }

    let palcoObserver = null;
    let palcoAjusteTimer = 0;
    let ajustandoPalco = false;

    function tamanhoPagina(d) {
        const paisagem = d ? folhaPaisagem(d) : false;
        return paisagem ? { w: 1123, h: 794 } : { w: 794, h: 1123 };
    }

    function agendarAjustePalco() {
        clearTimeout(palcoAjusteTimer);
        palcoAjusteTimer = setTimeout(function () {
            palcoAjusteTimer = 0;
            ajustarPalco();
        }, 40);
    }

    function ajustarPalco() {
        const d = doc();
        if (!d || !d.body || ajustandoPalco) return;
        ajustandoPalco = true;
        try {
            d.documentElement.style.overflow = "hidden";
            d.body.style.overflow = "hidden";
            const pagina = tamanhoPagina(d);
            const realW = pagina.w;
            palcoWrap.classList.add("is-folha-real");
            frame.style.width = realW + "px";
            const folha = d.querySelector(".folha");
            const medido = Math.max(
                d.documentElement.scrollHeight || 0,
                d.body.scrollHeight || 0,
                folha ? folha.scrollHeight || 0 : 0,
                folha ? folha.offsetHeight || 0 : 0
            );
            const altura = Math.max(medido, pagina.h);
            frame.style.height = altura + "px";
            const largura = palcoWrap.clientWidth;
            if (largura < 80) {
                const fatorMin = 160 / realW;
                palcoWrap.style.height = Math.ceil(pagina.h * fatorMin) + "px";
                agendarAjustePalco();
                return;
            }
            const fator = Math.min(1, largura / realW);
            escala.style.width = realW + "px";
            escala.style.height = altura + "px";
            escala.style.transform = "scale(" + fator + ")";
            palcoWrap.style.height = Math.max(Math.ceil(pagina.h * fator), Math.ceil(altura * fator)) + "px";
            palcoWrap.style.overflow = "hidden";
        } finally {
            ajustandoPalco = false;
        }
    }

    function observarPalco() {
        const d = doc();
        if (!d) return;
        if (palcoObserver) palcoObserver.disconnect();
        if (window.ResizeObserver) {
            palcoObserver = new ResizeObserver(function () { agendarAjustePalco(); });
            palcoObserver.observe(palcoWrap);
            if (d.body) palcoObserver.observe(d.body);
            const folha = d.querySelector(".folha");
            if (folha) palcoObserver.observe(folha);
        }
        if (d.fonts && d.fonts.ready) {
            d.fonts.ready.then(function () { ajustarPalco(); }).catch(function () {});
        }
        d.querySelectorAll("img").forEach(function (img) {
            img.addEventListener("load", agendarAjustePalco);
            img.addEventListener("error", agendarAjustePalco);
        });
        agendarAjustePalco();
        setTimeout(ajustarPalco, 250);
    }

    function ajustarMiniatura(mini, caixa) {
        const d = mini.contentDocument;
        if (!d || !d.body || !caixa) return;
        d.documentElement.style.overflow = "hidden";
        d.body.style.overflow = "hidden";
        const paisagem = folhaPaisagem(d);
        const realW = paisagem ? 1123 : 794;
        mini.style.width = realW + "px";
        mini.style.height = (paisagem ? 794 : 1123) + "px";
        const altura = Math.max(
            d.documentElement.scrollHeight || 0,
            d.body.scrollHeight || 0,
            paisagem ? 794 : 1123
        );
        mini.style.height = altura + "px";
        const fator = Math.min(caixa.clientWidth / realW, caixa.clientHeight / altura);
        mini.style.transform = "scale(" + fator + ")";
        const sobraX = Math.max(0, (caixa.clientWidth - realW * fator) / 2);
        const sobraY = Math.max(0, (caixa.clientHeight - altura * fator) / 2);
        mini.style.marginLeft = sobraX + "px";
        mini.style.marginTop = sobraY + "px";
    }

    function aplicarHtml(html, empilharDepois) {
        aplicando = true;
        alvoImagem = null;
        frame.onload = function () {
            ligarFolha();
            aplicando = false;
            if (empilharDepois) empilhar();
            else agendarSalvar();
            ajustarPalco();
            agendarAjustePalco();
        };
        frame.srcdoc = prepararHtmlEditor(tirarNavHtml(html));
    }

    function atualizarIndicador() {
        const ind = document.getElementById("panfletos-pagina-indicador");
        const ant = document.getElementById("panfletos-pagina-ant");
        const prox = document.getElementById("panfletos-pagina-prox");
        const duas = document.getElementById("panfletos-duas-paginas");
        const total = Math.max(1, paginas.length);
        if (ind) ind.textContent = "Página " + (paginaAtual + 1) + " de " + total;
        const menuBtn = document.getElementById("panfletos-paginas-btn");
        if (menuBtn) menuBtn.textContent = "Páginas (" + total + ")";
        if (ant) ant.disabled = paginaAtual <= 0;
        if (prox) prox.disabled = paginaAtual >= total - 1;
        if (duas) duas.classList.toggle("is-hidden", !(modeloAtual && modeloAtual.id !== "branco" && paginas.length === 1 && htmlVerso));
        const remover = document.getElementById("panfletos-pagina-remover");
        if (remover) remover.disabled = paginas.length <= 1;
    }

    function montarFaixa() {
        const faixa = document.getElementById("panfletos-faixa");
        if (!faixa) return;
        faixa.innerHTML = "";
        paginas.forEach(function (html, i) {
            const btn = document.createElement("button");
            btn.type = "button";
            const paisagem = /@page\s*\{[^}]*landscape/i.test(html);
            btn.className = "panfleto-mini" + (i === paginaAtual ? " is-atual" : "") + (paisagem ? " is-paisagem" : "");
            btn.setAttribute("role", "listitem");
            btn.setAttribute("aria-label", "Página " + (i + 1));
            btn.setAttribute("aria-current", i === paginaAtual ? "true" : "false");
            const caixa = document.createElement("span");
            caixa.className = "panfleto-mini-folha";
            const mini = document.createElement("iframe");
            mini.srcdoc = prepararHtmlEditor(tirarNavHtml(html));
            mini.tabIndex = -1;
            mini.setAttribute("aria-hidden", "true");
            mini.setAttribute("scrolling", "no");
            mini.addEventListener("load", function () { ajustarMiniatura(mini, caixa); });
            caixa.appendChild(mini);
            const num = document.createElement("span");
            num.textContent = String(i + 1);
            btn.appendChild(caixa);
            btn.appendChild(num);
            btn.addEventListener("click", function () { irParaPagina(i); });
            faixa.appendChild(btn);
        });
        atualizarIndicador();
    }

    function irParaPagina(indice) {
        if (indice < 0 || indice >= paginas.length || indice === paginaAtual) {
            atualizarIndicador();
            return;
        }
        capturarPaginaAtual();
        paginaAtual = indice;
        aplicarHtml(paginas[paginaAtual], false);
    }

    function aplicarInstantaneo(snap, empilharDepois) {
        let dados;
        try { dados = JSON.parse(snap); } catch (e) { return; }
        if (!dados || !Array.isArray(dados.paginas) || !dados.paginas.length) return;
        paginas = dados.paginas.map(tirarNavHtml);
        paginaAtual = Math.min(Math.max(0, dados.paginaAtual || 0), paginas.length - 1);
        if (typeof dados.escuro === "boolean") temaEscuro = dados.escuro;
        if (typeof dados.mostrarDobras === "boolean") mostrarDobrasExport = dados.mostrarDobras;
        sincronizarTemaControles();
        aplicarHtml(paginas[paginaAtual], empilharDepois);
    }

    function abrirPaginas(lista, empilharDepois) {
        paginas = (lista && lista.length ? lista : [htmlOriginal || BRANCO]).map(function (html) { return aplicarTemaNoHtml(tirarNavHtml(html)); });
        paginaAtual = 0;
        aplicarHtml(paginas[0], empilharDepois);
    }

    function mostrarEditor() {
        galeria.classList.add("is-hidden");
        editor.classList.remove("is-hidden");
    }

    function mostrarGaleria() {
        flushSalvar();
        editor.classList.add("is-hidden");
        galeria.classList.remove("is-hidden");
        st("");
        montarProjetos();
    }

    async function htmlDoModelo(modelo) {
        if (modelo.id === "branco") return tirarNavHtml(BRANCO);
        const res = await fetch(modelo.arquivo);
        if (!res.ok) throw new Error("modelo");
        return tirarNavHtml(await res.text());
    }

    async function htmlDoVerso(modelo) {
        if (!modelo || modelo.id === "branco") return paginaEmBranco(BRANCO);
        const arquivo = modelo.id === "ferramentas-folheto"
            ? "modelos/basedisso-ferramentas-folheto-verso.html"
            : modelo.id === "ferramentas-panfleto"
                ? "modelos/basedisso-ferramentas-panfleto-dentro.html"
                : "";
        if (!arquivo) return paginaEmBranco(htmlOriginal);
        const res = await fetch(arquivo);
        if (!res.ok) throw new Error("verso");
        return tirarNavHtml(await res.text());
    }

    async function abrirProjeto(projeto) {
        if (!projeto) return;
        let modelo = modeloPorId(projeto.modelo);
        flushSalvar();
        if (!modelo) {
            if (!projeto.html && !(projeto.paginas && projeto.paginas.length)) {
                galeriaStatus.textContent = "Este panfleto usa um modelo que não está mais disponível.";
                galeriaStatus.className = "panfletos-status erro";
                return;
            }
            modelo = { id: projeto.modelo || "salvo", arquivo: "", nome: projeto.nome || "Panfleto salvo" };
            modeloAtual = modelo;
            projetoAtual = normalizarProjeto(projeto);
            lerTemaDoProjeto(projetoAtual);
            nomeEl.textContent = projeto.nome || modelo.nome;
            historico = [];
            histIndex = -1;
            htmlOriginal = paginasDe(projeto)[0] || "";
            htmlVerso = "";
            mostrarEditor();
            abrirPaginas(paginasDe(projeto), true);
            st("Este modelo não está mais na galeria. O panfleto salvo foi aberto.", "ok");
            return;
        }
        modeloAtual = modelo;
        projetoAtual = normalizarProjeto(projeto);
        lerTemaDoProjeto(projetoAtual);
        nomeEl.textContent = projeto.nome;
        historico = [];
        histIndex = -1;
        try {
            htmlOriginal = await htmlDoModelo(modelo);
            htmlVerso = await htmlDoVerso(modelo);
        } catch (e) {
            galeriaStatus.textContent = "Não deu para abrir este modelo.";
            galeriaStatus.className = "panfletos-status erro";
            return;
        }
        mostrarEditor();
        const salvas = paginasDe(projeto);
        abrirPaginas(salvas.length ? salvas : [htmlOriginal], true);
        st("Trabalho recuperado deste navegador.", "ok");
    }

    async function carregarModelo(id, duas) {
        const modelo = modeloPorId(id);
        if (!modelo) return;
        if (!duas) {
            const salvos = projetosDoModelo(id);
            if (salvos.length) {
                await abrirProjeto(salvos[0]);
                return;
            }
        } else if (projetosDoModelo(id).length && !confirm("Começar um panfleto novo de 2 páginas? O trabalho salvo continua em Meus panfletos.")) {
            return;
        }
        flushSalvar();
        modeloAtual = modelo;
        projetoAtual = { id: novoId(), modelo: modelo.id, nome: modelo.nome, html: "", paginas: [], em: Date.now() };
        lerTemaDoProjeto(null);
        nomeEl.textContent = modelo.nome;
        historico = [];
        histIndex = -1;
        try {
            htmlOriginal = await htmlDoModelo(modelo);
            htmlVerso = await htmlDoVerso(modelo);
        } catch (e) {
            galeriaStatus.textContent = "Não deu para abrir este modelo.";
            galeriaStatus.className = "panfletos-status erro";
            return;
        }
        mostrarEditor();
        abrirPaginas(paginasPadrao(duas && htmlVerso), true);
        st(duas ? "Modelo aberto com 2 páginas." : "Modelo aberto. Clique em um texto para editar.", "ok");
    }

    function desfazer() {
        if (histIndex <= 0) return;
        histIndex -= 1;
        aplicarInstantaneo(historico[histIndex], false);
        st("Desfeito.", "ok");
    }

    function refazer() {
        if (histIndex >= historico.length - 1) return;
        histIndex += 1;
        aplicarInstantaneo(historico[histIndex], false);
        st("Refeito.", "ok");
    }

    function corParaInput(valor) {
        const v = (valor || "").trim();
        if (/^#[0-9a-fA-F]{6}$/.test(v)) return v;
        if (/^#[0-9a-fA-F]{3}$/.test(v)) {
            return "#" + v[1] + v[1] + v[2] + v[2] + v[3] + v[3];
        }
        const m = v.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
        if (!m) return null;
        return "#" + [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, "0")).join("");
    }

    function variaveis() {
        const d = doc();
        if (!d) return [];
        const texto = Array.from(d.querySelectorAll("style")).map((s) => s.textContent).join("\n");
        const achadas = [];
        const re = /--([a-z0-9-]+)\s*:\s*([^;}{]+)/gi;
        let m;
        while ((m = re.exec(texto))) {
            const nome = m[1];
            const valor = m[2].trim();
            if (achadas.some((v) => v.nome === nome)) continue;
            achadas.push({ nome: nome, valor: valor });
        }
        return achadas;
    }

    function valorAtual(nome, fallback) {
        const d = doc();
        const inline = d.documentElement.style.getPropertyValue("--" + nome).trim();
        if (inline) return inline;
        return fallback;
    }

    function montarCores() {
        coresEl.innerHTML = "";
        if (elementoCaixa && elementoCaixa.isConnected && elementoCaixa.tagName !== "IMG") {
            const linha = document.createElement("label");
            linha.className = "panfletos-cor";
            linha.innerHTML = "<span>Texto</span>";
            const input = document.createElement("input");
            input.type = "color";
            input.value = corParaInput(elementoCaixa.style.color) || "#1b1713";
            input.setAttribute("aria-label", "Cor do texto da caixa");
            input.addEventListener("input", function () {
                elementoCaixa.style.color = input.value;
                agendarSalvar();
            });
            input.addEventListener("change", empilhar);
            linha.appendChild(input);
            coresEl.appendChild(linha);
        }
        if (caixaSelecionada && caixaSelecionada.isConnected) {
            [["Preenchimento", "backgroundColor", caixaSelecionada.style.backgroundColor || "#8c1d1d"], ["Borda", "borderColor", caixaSelecionada.style.borderColor || "#8c1d1d"]].forEach(function (item) {
                const linha = document.createElement("label");
                linha.className = "panfletos-cor";
                linha.innerHTML = "<span></span>";
                linha.querySelector("span").textContent = item[0];
                const input = document.createElement("input");
                input.type = "color";
                input.value = corParaInput(item[2]) || "#8c1d1d";
                input.setAttribute("aria-label", item[0] + " da caixa");
                input.addEventListener("input", function () {
                    caixaSelecionada.style[item[1]] = input.value;
                    agendarSalvar();
                });
                input.addEventListener("change", empilhar);
                linha.appendChild(input);
                coresEl.appendChild(linha);
            });
        }
        const cores = variaveis().filter((v) => corParaInput(v.valor) || /^#|^rgb/.test(valorAtual(v.nome, v.valor)));
        if (!cores.length) {
            if (!coresEl.childNodes.length) coresEl.innerHTML = "<p class=\"panfletos-ajuda\">Este modelo não expõe cores em variáveis.</p>";
            return;
        }
        cores.forEach((v) => {
            const atual = valorAtual(v.nome, v.valor);
            const hex = corParaInput(atual);
            if (!hex) return;
            const linha = document.createElement("label");
            linha.className = "panfletos-cor";
            linha.innerHTML = "<span></span>";
            linha.querySelector("span").textContent = v.nome;
            const input = document.createElement("input");
            input.type = "color";
            input.value = hex;
            input.setAttribute("aria-label", "Cor " + v.nome);
            input.addEventListener("input", function () {
                doc().documentElement.style.setProperty("--" + v.nome, input.value);
                agendarSalvar();
            });
            input.addEventListener("change", empilhar);
            linha.appendChild(input);
            coresEl.appendChild(linha);
        });
    }

    function montarFontes() {
        fontesEl.innerHTML = "";
        if (elementoCaixa && elementoCaixa.isConnected && elementoCaixa.tagName !== "IMG") {
            const linha = document.createElement("label");
            linha.className = "panfletos-fonte";
            const span = document.createElement("span");
            span.textContent = "Seleção";
            const sel = document.createElement("select");
            sel.setAttribute("aria-label", "Fonte do elemento da caixa");
            FONTES.forEach((f) => {
                const opt = document.createElement("option");
                opt.value = f.css;
                opt.textContent = f.label;
                sel.appendChild(opt);
            });
            sel.value = FONTES.some((f) => f.css === elementoCaixa.style.fontFamily) ? elementoCaixa.style.fontFamily : FONTES[0].css;
            sel.addEventListener("change", function () {
                elementoCaixa.style.fontFamily = sel.value;
                empilhar();
            });
            linha.appendChild(span);
            linha.appendChild(sel);
            fontesEl.appendChild(linha);
        }
        const vars = variaveis().filter((v) => ["serif", "sans", "mono", "heavy"].includes(v.nome));
        if (!vars.length) {
            if (!fontesEl.childNodes.length) fontesEl.innerHTML = "<p class=\"panfletos-ajuda\">Este modelo não expõe fontes em variáveis.</p>";
            return;
        }
        vars.forEach((v) => {
            const linha = document.createElement("label");
            linha.className = "panfletos-fonte";
            const span = document.createElement("span");
            span.textContent = v.nome;
            const sel = document.createElement("select");
            sel.setAttribute("aria-label", "Fonte " + v.nome);
            FONTES.forEach((f) => {
                const opt = document.createElement("option");
                opt.value = f.css;
                opt.textContent = f.label;
                sel.appendChild(opt);
            });
            const atual = valorAtual(v.nome, v.valor);
            const conhecida = FONTES.find((f) => atual.replace(/\s+/g, "") === f.css.replace(/\s+/g, ""));
            if (conhecida) sel.value = conhecida.css;
            else {
                const opt = document.createElement("option");
                opt.value = atual;
                opt.textContent = "Original";
                sel.insertBefore(opt, sel.firstChild);
                sel.value = atual;
            }
            sel.addEventListener("change", function () {
                doc().documentElement.style.setProperty("--" + v.nome, sel.value);
                empilhar();
            });
            linha.appendChild(span);
            linha.appendChild(sel);
            fontesEl.appendChild(linha);
        });
    }

    function caixaOriginal(el) {
        const r = el.getBoundingClientRect();
        const cs = el.ownerDocument.defaultView.getComputedStyle(el);
        const w = Math.max(1, Math.round(r.width || parseFloat(cs.width) || 0));
        const h = Math.max(1, Math.round(r.height || parseFloat(cs.height) || 0));
        return { w: w, h: h, cs: cs };
    }

    function aplicarCaixa(img, caixa, classe) {
        if (classe) img.className = classe;
        img.style.width = caixa.w + "px";
        img.style.height = caixa.h + "px";
        img.style.maxWidth = caixa.w + "px";
        img.style.maxHeight = caixa.h + "px";
        img.style.objectFit = "contain";
        img.style.display = caixa.cs.display === "inline" ? "inline-block" : (caixa.cs.display || "block");
        img.style.margin = caixa.cs.margin;
        img.style.verticalAlign = caixa.cs.verticalAlign;
        img.style.flex = "none";
        img.setAttribute("width", String(caixa.w));
        img.setAttribute("height", String(caixa.h));
    }

    function blocoParaInserir(el) {
        const folha = folhaAtual();
        let atual = el;
        while (atual && atual !== folha && atual.parentElement !== folha && !/^(P|H1|H2|H3|LI|SECTION|ARTICLE|FIGURE|DIV)$/.test(atual.tagName)) {
            atual = atual.parentElement;
        }
        if (!atual || atual === folha) return folha;
        return atual;
    }

    function colocarImagem(src) {
        const d = doc();
        if (!d || !src) return;
        carregarImagem(src).then(function () {
            colocarImagemCarregada(src);
        }).catch(function () {
            st("Essa imagem não carregou. Nada foi inserido.", "erro");
        });
    }

    function colocarImagemCarregada(src) {
        const d = doc();
        if (!d || !src) return;
        let img;
        if (alvoImagem && alvoImagem.tagName === "IMG") {
            img = alvoImagem;
            const caixa = caixaOriginal(img);
            img.src = src;
            aplicarCaixa(img, caixa, img.className.replace(/\bpanfleto-alvo\b/g, "").trim());
        } else if (alvoImagem) {
            const caixa = caixaOriginal(alvoImagem);
            const classe = (alvoImagem.getAttribute("class") || "").replace(/\bpanfleto-alvo\b/g, "").trim();
            img = d.createElement("img");
            img.alt = alvoImagem.getAttribute("aria-label") || "";
            img.src = src;
            aplicarCaixa(img, caixa, classe);
            alvoImagem.replaceWith(img);
            alvoImagem = img;
        } else {
            img = d.createElement("img");
            img.alt = "Imagem";
            img.src = src;
            img.className = "foto";
            img.setAttribute("data-panfleto-anexada", "1");
            img.style.display = "block";
            img.style.maxWidth = "100%";
            img.style.height = "auto";
            img.style.objectFit = "contain";
            img.style.margin = "12px 0";
            const paraAlvo = insercaoCaixa;
            const caixa = paraAlvo ? caixaAlvo() : null;
            const painel = paraAlvo && !caixa ? painelDoCartao() : null;
            insercaoCaixa = false;
            if (paraAlvo && !caixa && !painel) {
                st("Selecione uma caixa, coluna ou faixa.", "erro");
                return;
            }
            if (caixa) {
                img.style.margin = "0";
                mioloDaCaixa(caixa).appendChild(img);
                atualizarOverflowCaixa(caixa);
                selecionarElementoCaixa(img);
            } else if (painel) {
                const depois = alvoFundo && painel.contains(alvoFundo) && alvoFundo !== painel ? blocoDoPainel(painel, alvoFundo) : null;
                if (depois) depois.insertAdjacentElement("afterend", img);
                else painel.appendChild(img);
                alvoImagem = img;
            } else {
                const bloco = alvoFundo ? blocoParaInserir(alvoFundo) : null;
                if (bloco && bloco !== folhaAtual() && bloco.parentElement) bloco.insertAdjacentElement("afterend", img);
                else (d.querySelector(".folha") || d.body).appendChild(img);
                alvoImagem = img;
            }
        }
        img.classList.add("panfleto-alvo");
        alvoEl.textContent = "Imagem atualizada.";
        empilhar();
        atualizarMedida();
        st("Imagem trocada.", "ok");
    }

    function comprimir(file) {
        return new Promise(function (resolve, reject) {
            const url = URL.createObjectURL(file);
            const im = new Image();
            im.onload = function () {
                const max = 1600;
                let w = im.naturalWidth || im.width;
                let h = im.naturalHeight || im.height;
                if (w > max || h > max) {
                    const escalaImg = Math.min(max / w, max / h);
                    w = Math.round(w * escalaImg);
                    h = Math.round(h * escalaImg);
                }
                const canvas = document.createElement("canvas");
                canvas.width = w;
                canvas.height = h;
                canvas.getContext("2d").drawImage(im, 0, 0, w, h);
                URL.revokeObjectURL(url);
                const tipo = file.type === "image/png" ? "image/png" : "image/jpeg";
                resolve(canvas.toDataURL(tipo, 0.82));
            };
            im.onerror = function () {
                URL.revokeObjectURL(url);
                reject(new Error("imagem"));
            };
            im.src = url;
        });
    }

    function nomeBaseArquivo() {
        const bruto = (projetoAtual && projetoAtual.nome) || (modeloAtual && modeloAtual.id) || "panfleto";
        const limpo = String(bruto).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
        return limpo || "panfleto";
    }

    function blobDeDataUrl(dataUrl) {
        const partes = String(dataUrl || "").split(",");
        const mime = ((partes[0] || "").match(/:(.*?);/) || [])[1] || "image/png";
        const bin = atob(partes[1] || "");
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        return new Blob([arr], { type: mime });
    }

    function tamanhoPaginaExport(html) {
        return /size:\s*A4\s+landscape/i.test(html || "") ? { w: 1123, h: 794 } : { w: 794, h: 1123 };
    }

    function regrasDeImpressao(d) {
        const partes = [];
        Array.from(d.styleSheets || []).forEach(function (sheet) {
            let rules;
            try { rules = sheet.cssRules; } catch (e) { return; }
            Array.from(rules || []).forEach(function (rule) {
                if (rule.type === CSSRule.MEDIA_RULE && /\bprint\b/.test(rule.media.mediaText || "")) {
                    Array.from(rule.cssRules || []).forEach(function (inner) { partes.push(inner.cssText); });
                }
            });
        });
        return partes.join("\n");
    }

    function urlAbsolutaExport(url, base) {
        try { return new URL(url, base || location.href).href; } catch (e) { return url; }
    }

    function dadosDeUrl(url) {
        if (!url || /^(data:|blob:)/i.test(url)) return Promise.resolve(url);
        return fetch(urlAbsolutaExport(url), { mode: "cors", credentials: "omit" }).then(function (res) {
            if (!res.ok) throw new Error("imagem");
            return res.blob();
        }).then(function (blob) {
            return new Promise(function (resolve, reject) {
                const leitor = new FileReader();
                leitor.onload = function () { resolve(leitor.result); };
                leitor.onerror = function () { reject(new Error("imagem")); };
                leitor.readAsDataURL(blob);
            });
        });
    }

    function embutirImagensExport(d) {
        const falhas = [];
        const tarefas = [];
        Array.from(d.images || []).forEach(function (img) {
            const src = img.getAttribute("src");
            if (!src || src.indexOf("data:") === 0) return;
            tarefas.push(dadosDeUrl(src).then(function (dados) {
                img.setAttribute("src", dados);
            }).catch(function () { falhas.push(src); }));
        });
        Array.from(d.querySelectorAll("*")).forEach(function (el) {
            const bg = el.style && el.style.backgroundImage;
            if (!bg || bg.indexOf("url(") === -1) return;
            const m = /url\(["']?([^"')]+)["']?\)/.exec(bg);
            if (!m || m[1].indexOf("data:") === 0) return;
            tarefas.push(dadosDeUrl(m[1]).then(function (dados) {
                el.style.backgroundImage = 'url("' + dados + '")';
            }).catch(function () { falhas.push(m[1]); }));
        });
        return Promise.all(tarefas).then(function () { return falhas; });
    }

    function esperarFrame(iframe, html) {
        return new Promise(function (resolve) {
            iframe.onload = function () { resolve(iframe.contentDocument); };
            iframe.srcdoc = html;
        });
    }

    function carregarHtmlToImage(win) {
        if (win.htmlToImage) return Promise.resolve(win.htmlToImage);
        return new Promise(function (resolve, reject) {
            const s = win.document.createElement("script");
            s.src = new URL("html-to-image.js?v=20270102c", location.href).href;
            s.onload = function () { resolve(win.htmlToImage); };
            s.onerror = function () { reject(new Error("lib")); };
            win.document.head.appendChild(s);
        });
    }

    function esperarImagensDoc(d) {
        return Promise.all(Array.from(d.images || []).map(function (img) {
            if (img.decode) return img.decode().catch(function () {});
            if (img.complete) return Promise.resolve();
            return new Promise(function (resolve) {
                img.onload = img.onerror = function () { resolve(); };
            });
        }));
    }

    async function renderizarPaginaImagem(html, formato) {
        const tam = tamanhoPaginaExport(html);
        let iframe = document.getElementById("panfletos-exportar-frame");
        if (!iframe) {
            iframe = document.createElement("iframe");
            iframe.id = "panfletos-exportar-frame";
            iframe.className = "panfletos-exportar-frame";
            iframe.setAttribute("aria-hidden", "true");
            document.body.appendChild(iframe);
        }
        iframe.style.width = tam.w + "px";
        iframe.style.height = tam.h + "px";
        const d = await esperarFrame(iframe, html);
        if (!d) throw new Error("folha");
        const estilo = d.createElement("style");
        estilo.textContent = regrasDeImpressao(d) + "\nhtml,body{margin:0!important;padding:0!important;background:#fff!important}.utility,.nav,.imprimir{display:none!important}.palco{padding:0!important;margin:0!important}.folha{width:" + tam.w + "px!important;max-width:none!important;margin:0!important;box-shadow:none!important}.panfleto-alvo,.panfleto-selecao,.panfleto-alvo-painel,.panfleto-medida,.panfleto-alca-mover,.panfleto-acoes,.panfleto-solta,.panfleto-guia,.panfleto-caixa-pega,.panfleto-caixa-alca,.panfleto-caixa-mover,.panfleto-caixa-rascunho,.panfleto-dobra-pega,.panfleto-dobra-rotulo,.panfleto-dobra-medida,.dobra{display:none!important;outline:none!important}.panfleto-container.is-selecionado{outline:none!important}.panfleto-caixa.is-overflow::after{display:none!important}.panfleto-dobras{display:" + (mostrarDobrasExport ? "block" : "none") + "!important}.panfleto-dobra-linha{border-color:#c8c2b6!important}" + (mostrarDobrasExport ? ".painel+.painel::before{border-color:#c8c2b6!important}" : "");
        (d.head || d.documentElement).appendChild(estilo);
        d.documentElement.classList.toggle("panfleto-mostrar-dobras", !!mostrarDobrasExport);
        const falhas = await embutirImagensExport(d);
        if (d.fonts && d.fonts.ready) await d.fonts.ready;
        await esperarImagensDoc(d);
        const folha = d.querySelector(".folha") || d.body;
        const largura = Math.max(tam.w, Math.ceil(folha.scrollWidth || tam.w));
        const altura = Math.max(tam.h, Math.ceil(folha.scrollHeight || tam.h));
        iframe.style.width = largura + "px";
        iframe.style.height = altura + "px";
        const lib = await carregarHtmlToImage(iframe.contentWindow);
        if (!lib) throw new Error("lib");
        const opcoes = { pixelRatio: 2, cacheBust: false, backgroundColor: "#ffffff", width: largura, height: altura };
        const dataUrl = formato === "jpg" ? await lib.toJpeg(folha, Object.assign({ quality: 0.92 }, opcoes)) : await lib.toPng(folha, opcoes);
        return { dataUrl: dataUrl, falhas: falhas };
    }

    async function exportarImagens(formato, indices) {
        if (exportandoImagem) return;
        exportandoImagem = true;
        fecharMenuExportar();
        flushSalvar();
        limparSelecao();
        capturarPaginaAtual();
        const tipo = formato === "jpg" ? "JPG" : "PNG";
        st("Gerando " + tipo + "…");
        const falhas = [];
        try {
            for (let i = 0; i < indices.length; i++) {
                const indice = indices[i];
                const html = marcarDobrasNoHtml(htmlLimpoDe(paginas[indice], false));
                const saida = await renderizarPaginaImagem(html, formato);
                falhas.push.apply(falhas, saida.falhas);
                const nome = nomeBaseArquivo() + (paginas.length > 1 ? "-pagina-" + (indice + 1) : "") + (formato === "jpg" ? ".jpg" : ".png");
                baixar(blobDeDataUrl(saida.dataUrl), nome);
                if (i < indices.length - 1) await new Promise(function (resolve) { setTimeout(resolve, 250); });
            }
            if (falhas.length) st(tipo + " baixado. Não deu para incluir uma imagem de outro site.", "erro");
            else st(tipo + " baixado.", "ok");
        } catch (e) {
            st("Não deu para gerar o " + tipo + ".", "erro");
        }
        exportandoImagem = false;
    }

    function pedirExportacaoImagem(formato) {
        fecharMenuExportar();
        capturarPaginaAtual();
        if (paginas.length > 1) {
            formatoImagemPendente = formato;
            const dialogo = document.getElementById("panfletos-imagem-escolha");
            if (dialogo) dialogo.hidden = false;
            return;
        }
        exportarImagens(formato, [paginaAtual]);
    }

    function imprimir() {
        flushSalvar();
        limparSelecao();
        capturarPaginaAtual();
        const html = htmlCombinado(false);
        if (!html) return;
        let caixa = document.getElementById("panfletos-print-frame");
        if (!caixa) {
            caixa = document.createElement("iframe");
            caixa.id = "panfletos-print-frame";
            caixa.setAttribute("aria-hidden", "true");
            caixa.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
            document.body.appendChild(caixa);
        }
        caixa.onload = function () {
            const win = caixa.contentWindow;
            if (!win) return;
            win.focus();
            win.print();
        };
        caixa.srcdoc = html;
    }

    function formatarQuando(em) {
        try {
            return new Date(em).toLocaleString("pt-BR");
        } catch (e) {
            return "";
        }
    }

    function montarProjetos() {
        const lista = lerLoja().projetos.slice().sort((a, b) => (b.em || 0) - (a.em || 0));
        projetosEl.innerHTML = "";
        if (!lista.length) {
            const vazio = document.createElement("p");
            vazio.className = "panfletos-vazio";
            vazio.textContent = "Nenhum panfleto salvo ainda.";
            projetosEl.appendChild(vazio);
            return;
        }
        lista.forEach(function (projeto) {
            const modelo = modeloPorId(projeto.modelo);
            const linha = document.createElement("article");
            linha.className = "panfleto-projeto";
            linha.dataset.projeto = projeto.id;
            const info = document.createElement("div");
            const titulo = document.createElement("h3");
            titulo.textContent = projeto.nome || (modelo && modelo.nome) || "Panfleto";
            const meta = document.createElement("p");
            meta.textContent = ((modelo && modelo.nome) || projeto.modelo) + " · " + formatarQuando(projeto.em);
            info.appendChild(titulo);
            info.appendChild(meta);
            const acoes = document.createElement("div");
            acoes.className = "panfleto-projeto-acoes";
            const abrir = document.createElement("button");
            abrir.type = "button";
            abrir.className = "tool-btn";
            abrir.textContent = "Abrir";
            abrir.addEventListener("click", function () { abrirProjeto(projeto); });
            const duplicar = document.createElement("button");
            duplicar.type = "button";
            duplicar.className = "tool-btn";
            duplicar.textContent = "Duplicar";
            duplicar.addEventListener("click", function () { duplicarProjeto(projeto.id); });
            const apagar = document.createElement("button");
            apagar.type = "button";
            apagar.className = "tool-btn";
            apagar.textContent = "Apagar";
            apagar.addEventListener("click", function () { apagarProjeto(projeto.id); });
            acoes.appendChild(abrir);
            acoes.appendChild(duplicar);
            acoes.appendChild(apagar);
            linha.appendChild(info);
            linha.appendChild(acoes);
            projetosEl.appendChild(linha);
        });
    }

    function duplicarProjeto(id) {
        flushSalvar();
        const loja = lerLoja();
        const base = loja.projetos.find((p) => p.id === id);
        if (!base) return;
        const lista = paginasDe(base);
        if (!lista.length) return;
        const copia = {
            id: novoId(),
            modelo: base.modelo,
            nome: (base.nome || "Panfleto") + " (cópia)",
            html: lista[0],
            paginas: lista,
            em: Date.now()
        };
        loja.projetos.push(copia);
        try {
            gravarLoja(loja);
        } catch (e) {
            galeriaStatus.textContent = "Não deu para duplicar neste navegador.";
            galeriaStatus.className = "panfletos-status erro";
            return;
        }
        montarProjetos();
        galeriaStatus.textContent = "Cópia criada.";
        galeriaStatus.className = "panfletos-status ok";
    }

    function apagarProjeto(id) {
        if (!confirm("Apagar este panfleto salvo? Esta ação não pode ser desfeita.")) return;
        const loja = lerLoja();
        loja.projetos = loja.projetos.filter((p) => p.id !== id);
        gravarLoja(loja);
        if (projetoAtual && projetoAtual.id === id) {
            projetoAtual = null;
            modeloAtual = null;
        }
        montarProjetos();
    }

    function montarGaleria() {
        MODELOS.forEach(function (modelo) {
            const card = document.createElement("article");
            card.className = "panfleto-card";
            card.dataset.modelo = modelo.id;
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "panfleto-card-abrir";
            const preview = document.createElement("div");
            preview.className = "panfleto-preview";
            if (modelo.arquivo) {
                const mini = document.createElement("iframe");
                mini.src = modelo.arquivo;
                mini.title = "";
                mini.tabIndex = -1;
                mini.setAttribute("aria-hidden", "true");
                preview.appendChild(mini);
            } else {
                preview.innerHTML = "<div style=\"padding:28px 18px;font-family:Georgia,serif\"><p style=\"letter-spacing:.12em;font-size:11px;color:#8c1d1d\">PANFLETO</p><p style=\"font-size:28px;margin-top:8px\">Em branco</p></div>";
            }
            const body = document.createElement("div");
            body.className = "panfleto-card-body";
            body.innerHTML = "<p class=\"panfleto-kicker\"></p><h3></h3><p></p>";
            body.querySelector(".panfleto-kicker").textContent = modelo.kicker;
            body.querySelector("h3").textContent = modelo.nome;
            body.querySelector("p:last-child").textContent = modelo.desc;
            btn.appendChild(preview);
            btn.appendChild(body);
            btn.addEventListener("click", function () {
                carregarModelo(modelo.id, false);
            });
            card.appendChild(btn);
            if (modelo.id !== "branco") {
                const duas = document.createElement("button");
                duas.type = "button";
                duas.className = "tool-btn panfleto-duas";
                duas.textContent = "Começar com 2 páginas";
                duas.addEventListener("click", function () {
                    carregarModelo(modelo.id, true);
                });
                card.appendChild(duas);
            }
            cards.appendChild(card);
        });
    }

    function inserirPagina(html) {
        capturarPaginaAtual();
        paginas.splice(paginaAtual + 1, 0, tirarNavHtml(html));
        paginaAtual += 1;
        historico = historico.slice(0, histIndex + 1);
        aplicarHtml(paginas[paginaAtual], true);
        st("Página acrescentada.", "ok");
    }

    document.getElementById("panfletos-pagina-nova-branco").addEventListener("click", function () {
        inserirPagina(paginaEmBranco(paginas[paginaAtual] || htmlOriginal));
    });
    document.getElementById("panfletos-pagina-nova-modelo").addEventListener("click", function () {
        const base = (paginaAtual === 0 ? htmlOriginal : htmlVerso) || htmlOriginal || paginas[paginaAtual];
        inserirPagina(modeloAtual && modeloAtual.id !== "branco" ? htmlPadrao(base) : base);
    });
    document.getElementById("panfletos-pagina-duplicar").addEventListener("click", function () {
        capturarPaginaAtual();
        inserirPagina(paginas[paginaAtual]);
    });
    document.getElementById("panfletos-pagina-subir").addEventListener("click", function () {
        if (paginaAtual <= 0) return;
        capturarPaginaAtual();
        const atual = paginas[paginaAtual];
        paginas[paginaAtual] = paginas[paginaAtual - 1];
        paginas[paginaAtual - 1] = atual;
        paginaAtual -= 1;
        aplicarHtml(paginas[paginaAtual], true);
        st("Página movida para cima.", "ok");
    });
    document.getElementById("panfletos-pagina-descer").addEventListener("click", function () {
        if (paginaAtual >= paginas.length - 1) return;
        capturarPaginaAtual();
        const atual = paginas[paginaAtual];
        paginas[paginaAtual] = paginas[paginaAtual + 1];
        paginas[paginaAtual + 1] = atual;
        paginaAtual += 1;
        aplicarHtml(paginas[paginaAtual], true);
        st("Página movida para baixo.", "ok");
    });
    document.getElementById("panfletos-pagina-remover").addEventListener("click", function () {
        if (paginas.length <= 1) {
            st("O panfleto precisa de pelo menos uma página.", "erro");
            return;
        }
        if (!confirm("Remover esta página? Esta ação pode ser desfeita.")) return;
        capturarPaginaAtual();
        paginas.splice(paginaAtual, 1);
        if (paginaAtual >= paginas.length) paginaAtual = paginas.length - 1;
        aplicarHtml(paginas[paginaAtual], true);
        st("Página removida.", "ok");
    });
    document.getElementById("panfletos-duas-paginas").addEventListener("click", function () {
        if (!htmlVerso || paginas.length !== 1) return;
        capturarPaginaAtual();
        paginas.push(htmlVerso);
        paginaAtual = 1;
        aplicarHtml(paginas[1], true);
        st("Verso acrescentado.", "ok");
    });
    document.getElementById("panfletos-pagina-ant").addEventListener("click", function () {
        irParaPagina(paginaAtual - 1);
    });
    document.getElementById("panfletos-pagina-prox").addEventListener("click", function () {
        irParaPagina(paginaAtual + 1);
    });
    palcoWrap.addEventListener("touchstart", function (ev) {
        if (!ev.changedTouches || !ev.changedTouches[0]) return;
        toqueX = ev.changedTouches[0].clientX;
        toqueY = ev.changedTouches[0].clientY;
    }, { passive: true });
    palcoWrap.addEventListener("touchend", function (ev) {
        if (!ev.changedTouches || !ev.changedTouches[0] || paginas.length < 2) return;
        const dx = ev.changedTouches[0].clientX - toqueX;
        const dy = ev.changedTouches[0].clientY - toqueY;
        if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy)) return;
        irParaPagina(paginaAtual + (dx < 0 ? 1 : -1));
    }, { passive: true });

    const menuPaginas = document.getElementById("panfletos-menu-paginas");
    const btnPaginas = document.getElementById("panfletos-paginas-btn");
    const painelPaginas = document.getElementById("panfletos-paginas");
    let menuFixo = false;
    let menuFechaTimer = 0;

    function remedirMiniaturas() {
        document.querySelectorAll(".panfleto-mini").forEach(function (btn) {
            const mini = btn.querySelector("iframe");
            const caixa = btn.querySelector(".panfleto-mini-folha");
            if (mini && caixa) ajustarMiniatura(mini, caixa);
        });
    }

    function abrirMenuPaginas(fixo) {
        clearTimeout(menuFechaTimer);
        menuFechaTimer = 0;
        if (fixo) menuFixo = true;
        fecharMenuModelo();
        painelPaginas.hidden = false;
        btnPaginas.setAttribute("aria-expanded", "true");
        painelPaginas.style.left = "0px";
        if (window.matchMedia("(max-width: 860px)").matches) {
            const caixa = btnPaginas.getBoundingClientRect();
            painelPaginas.style.top = Math.round(caixa.bottom + 6) + "px";
        } else {
            painelPaginas.style.top = "";
            const menu = painelPaginas.getBoundingClientRect();
            const seta = document.getElementById("panfletos-pagina-prox").getBoundingClientRect();
            if (menu.right > seta.left - 6) {
                painelPaginas.style.left = Math.round(seta.left - 6 - menu.right) + "px";
            }
        }
        requestAnimationFrame(remedirMiniaturas);
    }

    function fecharMenuPaginas() {
        clearTimeout(menuFechaTimer);
        menuFechaTimer = 0;
        menuFixo = false;
        painelPaginas.hidden = true;
        btnPaginas.setAttribute("aria-expanded", "false");
    }

    function agendarFecharMenu() {
        if (menuFixo) return;
        clearTimeout(menuFechaTimer);
        menuFechaTimer = setTimeout(fecharMenuPaginas, 280);
    }

    btnPaginas.addEventListener("click", function (ev) {
        ev.stopPropagation();
        if (painelPaginas.hidden) {
            fecharMenuExportar();
            abrirMenuPaginas(true);
        }
        else if (!menuFixo) menuFixo = true;
        else fecharMenuPaginas();
    });
    menuPaginas.addEventListener("mouseenter", function () {
        if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
        abrirMenuPaginas(false);
    });
    menuPaginas.addEventListener("mouseleave", function () {
        if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
        agendarFecharMenu();
    });
    document.addEventListener("click", function (ev) {
        if (painelPaginas.hidden) return;
        if (menuPaginas.contains(ev.target)) return;
        fecharMenuPaginas();
    });
    document.addEventListener("keydown", function (ev) {
        if (ev.key === "Escape" && !painelPaginas.hidden) {
            fecharMenuPaginas();
            btnPaginas.focus();
        }
    });

    document.getElementById("panfletos-voltar").addEventListener("click", mostrarGaleria);
    document.getElementById("panfletos-desfazer").addEventListener("click", desfazer);
    document.getElementById("panfletos-refazer").addEventListener("click", refazer);
    const menuModelo = document.getElementById("panfletos-menu-modelo");
    const btnModelo = document.getElementById("panfletos-modelo-btn");
    const painelModelo = document.getElementById("panfletos-modelo-menu");
    const dialogoLimpar = document.getElementById("panfletos-limpar-dialogo");
    let modeloFixo = false;
    let modeloFechaTimer = 0;

    function opcoesModelo() {
        return Array.from(painelModelo.querySelectorAll('[role="menuitem"]'));
    }

    function abrirMenuModelo(fixo) {
        clearTimeout(modeloFechaTimer);
        modeloFechaTimer = 0;
        if (fixo) modeloFixo = true;
        fecharMenuPaginas();
        fecharMenuExportar();
        painelModelo.hidden = false;
        btnModelo.setAttribute("aria-expanded", "true");
        if (window.matchMedia("(max-width: 768px)").matches) {
            const caixa = btnModelo.getBoundingClientRect();
            painelModelo.style.top = Math.round(caixa.bottom + 6) + "px";
        } else {
            painelModelo.style.top = "";
        }
    }

    function fecharMenuModelo() {
        clearTimeout(modeloFechaTimer);
        modeloFechaTimer = 0;
        modeloFixo = false;
        painelModelo.hidden = true;
        btnModelo.setAttribute("aria-expanded", "false");
    }

    function agendarFecharModelo() {
        if (modeloFixo) return;
        clearTimeout(modeloFechaTimer);
        modeloFechaTimer = setTimeout(fecharMenuModelo, 280);
    }

    function restaurarModelo() {
        if (!modeloAtual) return;
        if (!confirm("Restaurar o papel limpo e a capa? O panfleto salvo deste trabalho será substituído.")) return;
        historico = [];
        histIndex = -1;
        abrirPaginas(paginasPadrao(paginas.length > 1), true);
        st("Modelo restaurado.", "ok");
    }

    function paineisNoDocumento(d) {
        const folha = d.querySelector(".folha") || d.body;
        const tri = folha.querySelectorAll(":scope > .painel");
        if (tri.length) return Array.from(tri);
        const tools = folha.querySelectorAll(".f-grid > .tool, .verso-grid > .verso-bloco");
        if (tools.length) return Array.from(tools);
        return [folha];
    }

    function limparPaineisNoDocumento(d, manterCapa) {
        const folha = d.querySelector(".folha") || d.body;
        const paineis = paineisNoDocumento(d);
        const capaFrente = !!(manterCapa && folha.classList && folha.classList.contains("tp") && !folha.classList.contains("dentro"));
        paineis.forEach(function (painel, indice) {
            if (capaFrente && painel.classList.contains("tp-capa")) return;
            if (manterCapa && !capaFrente && !folha.querySelector(".f-head") && indice === 0 && paineis.length > 1) return;
            const manter = Array.from(painel.children).filter(function (el) {
                return el.classList.contains("dobra") || el.classList.contains("panfleto-fundo") || el.classList.contains("panfleto-caixas");
            });
            painel.innerHTML = "";
            manter.forEach(function (el) { painel.appendChild(el); });
            painel.insertAdjacentHTML("beforeend", '<p class="kicker">Painel</p><h2>Título</h2><p>Clique para editar</p>');
        });
    }

    function htmlPadrao(html) {
        const parsed = new DOMParser().parseFromString(html, "text/html");
        limparPaineisNoDocumento(parsed, true);
        return "<!DOCTYPE html>\n" + parsed.documentElement.outerHTML;
    }

    function exemploDaPagina(indice) {
        if (indice <= 0) return htmlOriginal;
        return htmlVerso || htmlOriginal;
    }

    function paginasPadrao(duas) {
        if (!modeloAtual || modeloAtual.id === "branco") return duas && htmlVerso ? [htmlOriginal, htmlVerso] : [htmlOriginal];
        const frente = htmlPadrao(htmlOriginal);
        if (duas && htmlVerso) return [frente, htmlPadrao(htmlVerso)];
        return [frente];
    }

    function limparUmPainel(painel) {
        const manter = Array.from(painel.children).filter(function (el) {
            return el.classList.contains("dobra") || el.classList.contains("panfleto-fundo") || el.classList.contains("panfleto-caixas");
        });
        painel.innerHTML = "";
        manter.forEach(function (el) { painel.appendChild(el); });
        painel.insertAdjacentHTML("beforeend", '<p class="kicker">Painel</p><h2>Título</h2><p>Clique para editar</p>');
    }

    function esvaziarCaixa(caixa) {
        const miolo = caixa.querySelector(".panfleto-caixa-miolo");
        if (miolo) miolo.innerHTML = "";
        caixa.classList.remove("tem-conteudo", "is-overflow");
    }

    function limparDocumentoPagina(d, limparCaixas) {
        paineisNoDocumento(d).forEach(limparUmPainel);
        if (limparCaixas) d.querySelectorAll(".panfleto-caixa").forEach(esvaziarCaixa);
    }

    function nomeItemLimpar() {
        const caixa = caixaAlvo();
        if (caixa) return "Caixa " + (caixasDaFolha().indexOf(caixa) + 1);
        const painel = painelDoCartao();
        if (!painel) return "";
        const folha = folhaAtual();
        const nome = folha && folha.classList.contains("layout-faixas") ? "Faixa" : "Coluna";
        return nome + " " + (paineisDaFolha().indexOf(painel) + 1);
    }

    function abrirEscolhaLimpar() {
        const dialogo = document.getElementById("panfletos-limpar-escolha");
        const item = document.getElementById("panfletos-limpar-item");
        const nome = nomeItemLimpar();
        item.disabled = !nome;
        item.textContent = nome ? "Item selecionado: " + nome : "Item selecionado";
        dialogo.hidden = false;
        (nome ? item : document.getElementById("panfletos-limpar-esta")).focus();
    }

    function aplicarLimpeza(escopo) {
        const dialogo = document.getElementById("panfletos-limpar-escolha");
        const limparCaixas = !!(document.getElementById("panfletos-limpar-caixas") || {}).checked;
        dialogo.hidden = true;
        if (escopo === "item") {
            const caixa = caixaAlvo();
            const painel = caixa ? null : painelDoCartao();
            if (!caixa && !painel) return;
            if (caixa) esvaziarCaixa(caixa);
            else limparUmPainel(painel);
            const d = doc();
            marcarEditaveis(d);
            prepararCaixas(d);
            prepararMovimento(d);
            atualizarListaCaixas();
            empilhar();
            st("Item limpo.", "ok");
            return;
        }
        capturarPaginaAtual();
        if (escopo === "todas") {
            paginas = paginas.map(function (html) {
                const parsed = new DOMParser().parseFromString(html, "text/html");
                limparDocumentoPagina(parsed, limparCaixas);
                return "<!DOCTYPE html>\n" + parsed.documentElement.outerHTML;
            });
        } else {
            const parsed = new DOMParser().parseFromString(paginas[paginaAtual], "text/html");
            limparDocumentoPagina(parsed, limparCaixas);
            paginas[paginaAtual] = "<!DOCTYPE html>\n" + parsed.documentElement.outerHTML;
        }
        aplicarHtml(paginas[paginaAtual], true);
        st(escopo === "todas" ? "Todas as páginas foram limpas." : "Página limpa.", "ok");
    }

    function aplicarExemplo(todas) {
        dialogoLimpar.hidden = true;
        capturarPaginaAtual();
        if (todas) paginas = paginas.map(function (_html, indice) { return exemploDaPagina(indice); });
        else paginas[paginaAtual] = exemploDaPagina(paginaAtual);
        aplicarHtml(paginas[paginaAtual], true);
        st(todas ? "Exemplo colocado em todas as páginas." : "Exemplo colocado nesta página.", "ok");
    }

    btnModelo.addEventListener("click", function (ev) {
        ev.stopPropagation();
        if (painelModelo.hidden) abrirMenuModelo(true);
        else if (!modeloFixo) modeloFixo = true;
        else fecharMenuModelo();
    });
    btnModelo.addEventListener("keydown", function (ev) {
        if (ev.key === "ArrowDown" || ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            abrirMenuModelo(true);
            const primeira = opcoesModelo()[0];
            if (primeira) primeira.focus();
        }
    });
    menuModelo.addEventListener("mouseenter", function () {
        if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
        abrirMenuModelo(false);
    });
    menuModelo.addEventListener("mouseleave", function () {
        if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
        agendarFecharModelo();
    });
    painelModelo.addEventListener("keydown", function (ev) {
        const itens = opcoesModelo();
        const atual = itens.indexOf(document.activeElement);
        if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
            ev.preventDefault();
            const passo = ev.key === "ArrowDown" ? 1 : -1;
            const proximo = itens[(atual + passo + itens.length) % itens.length];
            if (proximo) proximo.focus();
        }
    });
    document.getElementById("panfletos-restaurar").addEventListener("click", function () {
        fecharMenuModelo();
        restaurarModelo();
    });
    document.getElementById("panfletos-limpar").addEventListener("click", function () {
        fecharMenuModelo();
        dialogoLimpar.hidden = false;
        document.getElementById("panfletos-limpar-pagina").focus();
    });
    document.getElementById("panfletos-limpar-pagina").addEventListener("click", function () { aplicarExemplo(false); });
    document.getElementById("panfletos-limpar-todas").addEventListener("click", function () { aplicarExemplo(true); });
    document.getElementById("panfletos-limpar-cancelar").addEventListener("click", function () { dialogoLimpar.hidden = true; });
    document.getElementById("panfletos-modelo-limpar").addEventListener("click", function () {
        fecharMenuModelo();
        abrirEscolhaLimpar();
    });
    document.getElementById("panfletos-limpar-item").addEventListener("click", function () { aplicarLimpeza("item"); });
    document.getElementById("panfletos-limpar-esta").addEventListener("click", function () { aplicarLimpeza("pagina"); });
    document.getElementById("panfletos-limpar-todas-paginas").addEventListener("click", function () { aplicarLimpeza("todas"); });
    document.getElementById("panfletos-limpar-escolha-cancelar").addEventListener("click", function () {
        document.getElementById("panfletos-limpar-escolha").hidden = true;
    });
    document.addEventListener("click", function (ev) {
        if (painelModelo.hidden) return;
        if (menuModelo.contains(ev.target)) return;
        fecharMenuModelo();
    });
    document.addEventListener("keydown", function (ev) {
        const escolhaImagem = document.getElementById("panfletos-imagem-escolha");
        if (ev.key === "Escape" && escolhaImagem && !escolhaImagem.hidden) {
            escolhaImagem.hidden = true;
            return;
        }
        if (ev.key === "Escape" && !dialogoLimpar.hidden) {
            dialogoLimpar.hidden = true;
            return;
        }
        const escolhaLimpar = document.getElementById("panfletos-limpar-escolha");
        if (ev.key === "Escape" && escolhaLimpar && !escolhaLimpar.hidden) {
            escolhaLimpar.hidden = true;
            return;
        }
        if (ev.key === "Escape" && !painelModelo.hidden) {
            fecharMenuModelo();
            btnModelo.focus();
        }
    });
    document.getElementById("panfletos-duplicar").addEventListener("click", function () {
        if (!projetoAtual) return;
        flushSalvar();
        duplicarProjeto(projetoAtual.id);
        st("Cópia salva em Meus panfletos.", "ok");
    });
    const menuExportar = document.getElementById("panfletos-menu-exportar");
    const btnExportar = document.getElementById("panfletos-exportar-btn");
    const painelExportar = document.getElementById("panfletos-exportar-menu");
    let exportarFixo = false;
    let exportarFechaTimer = 0;

    function opcoesExportar() {
        return Array.from(painelExportar.querySelectorAll('[role="menuitem"]'));
    }

    function abrirMenuExportar(fixo) {
        clearTimeout(exportarFechaTimer);
        exportarFechaTimer = 0;
        if (fixo) exportarFixo = true;
        fecharMenuPaginas();
        fecharMenuModelo();
        painelExportar.hidden = false;
        btnExportar.setAttribute("aria-expanded", "true");
    }

    function fecharMenuExportar() {
        clearTimeout(exportarFechaTimer);
        exportarFechaTimer = 0;
        exportarFixo = false;
        painelExportar.hidden = true;
        btnExportar.setAttribute("aria-expanded", "false");
    }

    function agendarFecharExportar() {
        if (exportarFixo) return;
        clearTimeout(exportarFechaTimer);
        exportarFechaTimer = setTimeout(fecharMenuExportar, 280);
    }

    btnExportar.addEventListener("click", function (ev) {
        ev.stopPropagation();
        if (painelExportar.hidden) abrirMenuExportar(true);
        else if (!exportarFixo) exportarFixo = true;
        else fecharMenuExportar();
    });
    btnExportar.addEventListener("keydown", function (ev) {
        if (ev.key === "ArrowDown" || ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            abrirMenuExportar(true);
            const primeira = opcoesExportar()[0];
            if (primeira) primeira.focus();
        }
    });
    menuExportar.addEventListener("mouseenter", function () {
        if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
        abrirMenuExportar(false);
    });
    menuExportar.addEventListener("mouseleave", function () {
        if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
        agendarFecharExportar();
    });
    painelExportar.addEventListener("keydown", function (ev) {
        const itens = opcoesExportar();
        const atual = itens.indexOf(document.activeElement);
        if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
            ev.preventDefault();
            const passo = ev.key === "ArrowDown" ? 1 : -1;
            const proximo = itens[(atual + passo + itens.length) % itens.length];
            if (proximo) proximo.focus();
        } else if (ev.key === "Home") {
            ev.preventDefault();
            itens[0].focus();
        } else if (ev.key === "End") {
            ev.preventDefault();
            itens[itens.length - 1].focus();
        }
    });
    document.addEventListener("click", function (ev) {
        if (painelExportar.hidden) return;
        if (menuExportar.contains(ev.target)) return;
        fecharMenuExportar();
    });
    document.addEventListener("keydown", function (ev) {
        if (ev.key === "Escape" && !painelExportar.hidden) {
            fecharMenuExportar();
            btnExportar.focus();
        }
    });

    document.getElementById("panfletos-imprimir").addEventListener("click", function () {
        fecharMenuExportar();
        imprimir();
    });
    document.getElementById("panfletos-baixar-png").addEventListener("click", function () {
        pedirExportacaoImagem("png");
    });
    document.getElementById("panfletos-baixar-jpg").addEventListener("click", function () {
        pedirExportacaoImagem("jpg");
    });
    document.getElementById("panfletos-imagem-atual").addEventListener("click", function () {
        document.getElementById("panfletos-imagem-escolha").hidden = true;
        exportarImagens(formatoImagemPendente || "png", [paginaAtual]);
    });
    document.getElementById("panfletos-imagem-todas").addEventListener("click", function () {
        document.getElementById("panfletos-imagem-escolha").hidden = true;
        exportarImagens(formatoImagemPendente || "png", paginas.map(function (_html, i) { return i; }));
    });
    document.getElementById("panfletos-imagem-cancelar").addEventListener("click", function () {
        document.getElementById("panfletos-imagem-escolha").hidden = true;
    });
    document.getElementById("panfletos-dobra-h").addEventListener("click", function () { adicionarDobra("h"); });
    document.getElementById("panfletos-dobra-v").addEventListener("click", function () { adicionarDobra("v"); });
    document.getElementById("panfletos-containers").addEventListener("change", function () {
        definirContainers(this.checked);
    });
    document.getElementById("panfletos-container-fundo").addEventListener("input", function () {
        if (!containerSelecionado) return;
        containerSelecionado.style.backgroundColor = this.value;
        containerSelecionado.classList.remove("is-escuro", "is-claro");
        agendarSalvar();
    });
    document.getElementById("panfletos-container-fundo").addEventListener("change", empilhar);
    document.getElementById("panfletos-container-texto").addEventListener("input", function () {
        if (!containerSelecionado) return;
        containerSelecionado.style.color = this.value;
        agendarSalvar();
    });
    document.getElementById("panfletos-container-texto").addEventListener("change", empilhar);
    document.getElementById("panfletos-container-escuro").addEventListener("change", function () {
        if (!containerSelecionado) return;
        containerSelecionado.classList.toggle("is-escuro", this.checked);
        containerSelecionado.classList.toggle("is-claro", !this.checked);
        containerSelecionado.style.backgroundColor = "";
        containerSelecionado.style.color = "";
        empilhar();
        atualizarAjusteContainer();
    });
    document.getElementById("panfletos-container-padding").addEventListener("change", function () {
        if (!containerSelecionado) return;
        const valor = Math.max(0, Math.min(80, Number(this.value) || 0));
        containerSelecionado.setAttribute("data-padding", String(valor));
        containerSelecionado.style.padding = valor + "px";
        empilhar();
    });
    document.getElementById("panfletos-dobras-exportar").addEventListener("change", function () {
        mostrarDobrasExport = this.checked;
        const d = doc();
        if (d) d.documentElement.classList.toggle("panfleto-mostrar-dobras", mostrarDobrasExport);
        agendarSalvar();
    });
    document.getElementById("panfletos-baixar-html").addEventListener("click", function () {
        fecharMenuExportar();
        flushSalvar();
        const html = htmlCombinado(true);
        if (!html) return;
        baixar(new Blob([html], { type: "text/html;charset=utf-8" }), (modeloAtual ? modeloAtual.id : "panfleto") + ".html");
        st("HTML baixado.", "ok");
    });
    document.getElementById("panfletos-exportar-json").addEventListener("click", function () {
        fecharMenuExportar();
        flushSalvar();
        capturarPaginaAtual();
        const lista = paginas.map((html) => htmlLimpoDe(html, true));
        const html = lista[0] || "";
        if (!html || !modeloAtual || !projetoAtual) return;
        const pacote = { versao: 3, id: projetoAtual.id, modelo: modeloAtual.id, nome: projetoAtual.nome, html: html, paginas: lista, escuro: temaEscuro, mostrarDobras: mostrarDobrasExport };
        baixar(new Blob([JSON.stringify(pacote)], { type: "application/json" }), modeloAtual.id + ".json");
        st("JSON exportado.", "ok");
    });
    document.getElementById("panfletos-importar").addEventListener("change", function (ev) {
        const file = ev.target.files && ev.target.files[0];
        ev.target.value = "";
        if (!file) return;
        const leitor = new FileReader();
        leitor.onload = function () {
            const texto = String(leitor.result || "");
            let html = "";
            let lista = [];
            let modeloId = modeloAtual ? modeloAtual.id : "branco";
            let nome = modeloAtual ? modeloAtual.nome : "Panfleto importado";
            let temaImportado = null;
            if (file.name.toLowerCase().endsWith(".json") || texto.trim().startsWith("{")) {
                try {
                    const data = JSON.parse(texto);
                    if (!data) throw new Error("json");
                    lista = paginasDe(data);
                    html = lista[0] || "";
                    if (!html) throw new Error("json");
                    if (data.modelo && modeloPorId(data.modelo)) modeloId = data.modelo;
                    if (data.nome) nome = data.nome;
                    temaImportado = data;
                } catch (e) {
                    st("Esse JSON não é um panfleto.", "erro");
                    return;
                }
            } else if (/<html/i.test(texto)) {
                html = tirarNavHtml(texto);
                lista = [html];
            } else {
                st("Esse arquivo não parece um HTML de panfleto.", "erro");
                return;
            }
            if (projetoAtual && (projetoAtual.html || paginas.length) && !confirm("Importar substitui o panfleto aberto. Continuar?")) return;
            const modelo = modeloPorId(modeloId) || modeloPorId("branco");
            modeloAtual = modelo;
            projetoAtual = { id: novoId(), modelo: modelo.id, nome: nome, html: html, paginas: lista, escuro: temaImportado ? temaImportado.escuro : true, mostrarDobras: !!(temaImportado && temaImportado.mostrarDobras), em: Date.now() };
            lerTemaDoProjeto(projetoAtual);
            nomeEl.textContent = nome;
            mostrarEditor();
            historico = [];
            histIndex = -1;
            htmlDoModelo(modelo).then(function (orig) {
                htmlOriginal = orig;
                return htmlDoVerso(modelo);
            }).then(function (verso) {
                htmlVerso = verso;
                abrirPaginas(lista, true);
                st("Arquivo importado.", "ok");
            }).catch(function () {
                htmlOriginal = html;
                htmlVerso = "";
                abrirPaginas(lista, true);
                st("Arquivo importado.", "ok");
            });
        };
        leitor.readAsText(file);
    });
    document.getElementById("panfletos-imagem-arquivo").addEventListener("change", function (ev) {
        const file = ev.target.files && ev.target.files[0];
        ev.target.value = "";
        if (!file) return;
        comprimir(file).then(colocarImagem).catch(function () {
            st("Não deu para ler essa imagem.", "erro");
        });
    });
    document.querySelectorAll('input[name="panfletos-fundo-alvo"]').forEach(function (input) {
        input.addEventListener("change", preencherPainelFundo);
    });
    document.getElementById("panfletos-fundo-acima").addEventListener("click", function () {
        const folha = folhaAtual();
        if (!alvoFundo || !folha) return;
        const pai = alvoFundo.parentElement;
        if (pai && folha.contains(pai)) alvoFundo = pai;
        else alvoFundo = folha;
        const elemento = document.querySelector('input[name="panfletos-fundo-alvo"][value="elemento"]');
        if (elemento) elemento.checked = true;
        preencherPainelFundo();
        atualizarBotoesCaixa();
    });
    document.getElementById("panfletos-fundo-arquivo").addEventListener("change", function (ev) {
        const file = ev.target.files && ev.target.files[0];
        ev.target.value = "";
        if (!file) return;
        comprimir(file).then(aplicarFundo).catch(function () {
            st("Não deu para ler essa imagem.", "erro");
        });
    });
    document.getElementById("panfletos-fundo-aplicar").addEventListener("click", function () {
        const url = document.getElementById("panfletos-fundo-url").value.trim();
        if (!/^https?:\/\//i.test(url) && !/^data:image\//i.test(url)) {
            st("Use um endereço http, https ou uma imagem em data URL.", "erro");
            return;
        }
        aplicarFundo(url);
    });
    ["panfletos-fundo-encaixe", "panfletos-fundo-opacidade", "panfletos-fundo-veu", "panfletos-fundo-veu-opacidade"].forEach(function (id) {
        document.getElementById(id).addEventListener("change", atualizarFundoExistente);
    });
    document.getElementById("panfletos-fundo-remover").addEventListener("click", removerFundo);

    document.getElementById("panfletos-imagem-remover").addEventListener("click", removerImagemSelecionada);
    document.getElementById("panfletos-layout-colunas").addEventListener("click", function () { definirLayout(false); });
    document.getElementById("panfletos-layout-faixas").addEventListener("click", function () { definirLayout(true); });
    document.getElementById("panfletos-layout-qtd").addEventListener("change", function () { definirQuantidade(this.value); });
    ["panfletos-criar-espaco", "panfletos-criar-espaco-cartao"].forEach(function (id) {
        const caixa = document.getElementById(id);
        if (caixa) caixa.addEventListener("change", function () { definirModoCaixa(caixa.checked); });
    });
    document.getElementById("panfletos-caixa-sobrancelha").addEventListener("click", function () { inserirNaCaixa("sobrancelha"); });
    document.getElementById("panfletos-caixa-titulo").addEventListener("click", function () { inserirNaCaixa("titulo"); });
    document.getElementById("panfletos-caixa-texto").addEventListener("click", function () { inserirNaCaixa("texto"); });
    const PREFIXOS_ICONE = "lucide,tabler,ph,mdi,material-symbols,fa6-solid";
    let iconeSelecionado = null;

    function erroIcone(msg) {
        ["panfletos-icone-erro", "panfletos-icone-erro-ampla"].forEach(function (id) {
            const el = document.getElementById(id);
            if (!el) return;
            el.hidden = !msg;
            el.textContent = msg || "";
        });
    }

    function sanitizarSvg(texto) {
        const parsed = new DOMParser().parseFromString(texto, "image/svg+xml");
        if (parsed.querySelector("parsererror")) return null;
        const svg = parsed.querySelector("svg");
        if (!svg) return null;
        svg.querySelectorAll("script, foreignObject").forEach(function (no) { no.remove(); });
        [svg].concat(Array.from(svg.querySelectorAll("*"))).forEach(function (el) {
            Array.from(el.attributes).forEach(function (attr) {
                const nome = attr.name.toLowerCase();
                const valor = attr.value || "";
                if (nome.indexOf("on") === 0) el.removeAttribute(attr.name);
                if ((nome === "href" || nome === "xlink:href") && valor.charAt(0) !== "#") el.removeAttribute(attr.name);
                if ((nome === "fill" || nome === "stroke") && valor !== "none" && valor !== "currentColor") {
                    /* keep explicit paints from non-Iconify files */
                }
            });
        });
        svg.setAttribute("width", "100%");
        svg.setAttribute("height", "100%");
        svg.setAttribute("aria-hidden", "true");
        return svg;
    }

    function iconeAtual() {
        if (iconeSelecionado && iconeSelecionado.isConnected) return iconeSelecionado;
        if (alvoFundo && alvoFundo.classList && alvoFundo.classList.contains("panfleto-icone") && alvoFundo.isConnected) return alvoFundo;
        if (elementoCaixa && elementoCaixa.classList && elementoCaixa.classList.contains("panfleto-icone")) return elementoCaixa;
        return null;
    }

    function atualizarAjusteIcone() {
        const caixa = document.getElementById("panfletos-icone-ajuste");
        const icone = iconeAtual();
        if (!caixa) return;
        caixa.hidden = !icone;
        if (!icone) return;
        const tamanho = parseInt(icone.style.width, 10) || 32;
        document.getElementById("panfletos-icone-tamanho").value = String(Math.max(16, Math.min(128, tamanho)));
        document.getElementById("panfletos-icone-cor").value = corParaInput(icone.style.color) || "#1b1713";
    }

    function criarElementoIcone(d, conteudo, nome) {
        const caixa = d.createElement("span");
        caixa.className = "panfleto-icone";
        caixa.setAttribute("data-panfleto-icone", nome || "");
        caixa.style.display = "inline-block";
        caixa.style.width = "32px";
        caixa.style.height = "32px";
        caixa.style.lineHeight = "0";
        caixa.style.verticalAlign = "middle";
        caixa.style.color = "currentColor";
        if (conteudo) caixa.appendChild(d.importNode(conteudo, true));
        return caixa;
    }

    function colocarIcone(el) {
        const caixa = caixaAlvo();
        const painel = caixa ? null : painelDoCartao();
        if (!caixa && !painel) {
            erroIcone("Selecione uma caixa, coluna ou faixa.");
            return;
        }
        if (caixa) {
            el.setAttribute("data-panfleto-caixa-item", "1");
            mioloDaCaixa(caixa).appendChild(el);
            atualizarOverflowCaixa(caixa);
            selecionarElementoCaixa(el);
        } else {
            const depois = alvoFundo && painel.contains(alvoFundo) && alvoFundo !== painel ? blocoDoPainel(painel, alvoFundo) : null;
            if (depois) depois.insertAdjacentElement("afterend", el);
            else painel.appendChild(el);
            prepararMovimento(el.ownerDocument);
            alvoFundo = el;
            el.classList.add("panfleto-alvo");
        }
        iconeSelecionado = el;
        empilhar();
        atualizarBotoesCaixa();
        atualizarAjusteIcone();
        st("Ícone inserido.", "ok");
        fecharIconeAmplo();
    }

    function inserirSvgIcone(svg, nome) {
        const d = doc();
        if (!d || !svg) return;
        colocarIcone(criarElementoIcone(d, svg, nome));
    }

    function inserirImgIcone(url) {
        const d = doc();
        if (!d) return;
        const img = d.createElement("img");
        img.src = url;
        img.alt = "";
        img.style.width = "100%";
        img.style.height = "100%";
        img.style.objectFit = "contain";
        colocarIcone(criarElementoIcone(d, img, url));
    }

    const APELIDOS_ICONE = { estrela: "star", mapa: "map", casa: "home", coracao: "heart", "coração": "heart", busca: "search", telefone: "phone", email: "mail" };
    const COLECOES_ICONE = ["lucide", "tabler", "ph", "material-symbols", "mdi", "fa6-solid"];
    const PAGINA_ICONE_AMPLA = 200;
    let iconeAmploAberto = false;
    let iconeAmploPedido = 0;
    let iconeAmploNomes = [];
    let iconeAmploMostrados = 0;
    const cacheColecaoIcone = {};

    function termoIcone(consulta) {
        const texto = String(consulta || "").trim();
        return APELIDOS_ICONE[texto.toLowerCase()] || texto;
    }

    function prefixosIconeAtivos() {
        const chips = document.querySelectorAll("#panfletos-icone-chips .panfletos-icone-chip");
        const ativos = [];
        chips.forEach(function (chip) {
            if (chip.getAttribute("aria-pressed") === "true") ativos.push(chip.getAttribute("data-prefixo"));
        });
        return ativos;
    }

    const cachePreviewIcone = {};

    function svgPreviewIcone(nome) {
        const dados = cachePreviewIcone[nome];
        if (!dados) return null;
        const svg = sanitizarSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + dados.w + " " + dados.h + '">' + dados.body + "</svg>");
        return svg;
    }

    function guardarPreviewIcone(prefixo, dados, pedido) {
        const largura = (dados && dados.width) || 16;
        const altura = (dados && dados.height) || 16;
        const icones = (dados && dados.icons) || {};
        const aliases = (dados && dados.aliases) || {};
        function corpoDe(nome, visto) {
            if (icones[nome]) {
                return {
                    body: icones[nome].body,
                    w: icones[nome].width || largura,
                    h: icones[nome].height || altura
                };
            }
            const alias = aliases[nome];
            if (!alias || visto[nome]) return null;
            visto[nome] = true;
            const pai = corpoDe(alias.parent, visto);
            if (!pai) return null;
            return {
                body: pai.body,
                w: alias.width || pai.w,
                h: alias.height || pai.h
            };
        }
        pedido.forEach(function (nome) {
            const corpo = corpoDe(nome, {});
            if (corpo && corpo.body) cachePreviewIcone[prefixo + ":" + nome] = corpo;
        });
    }

    function pedirPreviasIcone(prefixo, nomes) {
        const faltando = nomes.filter(function (nome) { return !cachePreviewIcone[prefixo + ":" + nome]; });
        if (!faltando.length) return Promise.resolve();
        const fatias = [];
        for (let i = 0; i < faltando.length; i += 60) fatias.push(faltando.slice(i, i + 60));
        return fatias.reduce(function (fila, fatia) {
            return fila.then(function () {
                return fetch("https://api.iconify.design/" + encodeURIComponent(prefixo) + ".json?icons=" + fatia.map(encodeURIComponent).join(","))
                    .then(function (res) {
                        if (!res.ok) throw new Error("previa");
                        return res.json();
                    })
                    .then(function (dados) { guardarPreviewIcone(prefixo, dados, fatia); });
            });
        }, Promise.resolve());
    }

    function preencherPrevias(grade) {
        if (!grade) return Promise.resolve();
        const grupos = {};
        grade.querySelectorAll("button[data-icone]").forEach(function (btn) {
            if (btn.querySelector("svg")) return;
            const nome = btn.getAttribute("data-icone") || "";
            const partes = nome.split(":");
            if (partes.length !== 2) return;
            if (!grupos[partes[0]]) grupos[partes[0]] = [];
            grupos[partes[0]].push(partes[1]);
        });
        return Promise.all(Object.keys(grupos).map(function (prefixo) {
            return pedirPreviasIcone(prefixo, grupos[prefixo]);
        })).then(function () {
            grade.querySelectorAll("button[data-icone]").forEach(function (btn) {
                if (btn.querySelector("svg")) return;
                const svg = svgPreviewIcone(btn.getAttribute("data-icone"));
                if (svg) btn.appendChild(svg);
            });
        }).catch(function () {
            erroIcone("Não deu para carregar as prévias agora.");
        });
    }

    function botaoIcone(nome, amplo) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.title = nome;
        btn.setAttribute("aria-label", nome);
        btn.setAttribute("data-icone", nome);
        if (amplo) btn.setAttribute("data-nome", nome);
        const pronto = svgPreviewIcone(nome);
        if (pronto) btn.appendChild(pronto);
        btn.addEventListener("click", function () { inserirIconeNome(nome); });
        if (amplo) {
            btn.addEventListener("mouseenter", function () { mostrarDicaIcone(btn, nome); });
            btn.addEventListener("focus", function () { mostrarDicaIcone(btn, nome); });
            btn.addEventListener("mouseleave", esconderDicaIcone);
            btn.addEventListener("blur", esconderDicaIcone);
        }
        return btn;
    }

    function mostrarDicaIcone(btn, nome) {
        const dica = document.getElementById("panfletos-icone-dica");
        if (!dica) return;
        dica.hidden = false;
        dica.textContent = nome;
        const r = btn.getBoundingClientRect();
        const left = Math.min(window.innerWidth - 12, Math.max(12, r.left + r.width / 2));
        dica.style.left = left + "px";
        dica.style.top = Math.max(8, r.top - 8) + "px";
        dica.style.transform = "translate(-50%, -100%)";
    }

    function esconderDicaIcone() {
        const dica = document.getElementById("panfletos-icone-dica");
        if (dica) dica.hidden = true;
    }

    function buscarIcones(consulta) {
        const grade = document.getElementById("panfletos-icone-grade");
        if (!grade) return;
        grade.innerHTML = "";
        erroIcone("");
        if (!consulta) return;
        const termo = termoIcone(consulta);
        fetch("https://api.iconify.design/search?query=" + encodeURIComponent(termo) + "&limit=48&prefixes=" + PREFIXOS_ICONE)
            .then(function (res) {
                if (!res.ok) throw new Error("busca");
                return res.json();
            })
            .then(function (dados) {
                const icones = (dados && dados.icons) || [];
                if (!icones.length) {
                    erroIcone("Nenhum ícone encontrado.");
                    return;
                }
                icones.forEach(function (nome) {
                    grade.appendChild(botaoIcone(nome, false));
                });
                return preencherPrevias(grade);
            })
            .catch(function () {
                erroIcone("Não deu para buscar ícones agora.");
            });
    }

    function nomesDaColecao(prefixo) {
        if (cacheColecaoIcone[prefixo]) return Promise.resolve(cacheColecaoIcone[prefixo]);
        return fetch("https://api.iconify.design/collection?prefix=" + encodeURIComponent(prefixo))
            .then(function (res) {
                if (!res.ok) throw new Error("colecao");
                return res.json();
            })
            .then(function (dados) {
                const nomes = [];
                const vistos = {};
                function juntar(lista) {
                    (lista || []).forEach(function (nome) {
                        const completo = prefixo + ":" + nome;
                        if (vistos[completo]) return;
                        vistos[completo] = true;
                        nomes.push(completo);
                    });
                }
                juntar(dados && dados.uncategorized);
                const cats = (dados && dados.categories) || {};
                Object.keys(cats).forEach(function (cat) { juntar(cats[cat]); });
                cacheColecaoIcone[prefixo] = nomes;
                return nomes;
            });
    }

    function pintarIconesAmplos(reiniciar) {
        const grade = document.getElementById("panfletos-icone-grade-ampla");
        const mais = document.getElementById("panfletos-icone-mais");
        if (!grade) return;
        if (reiniciar) {
            grade.innerHTML = "";
            iconeAmploMostrados = 0;
        }
        const fim = Math.min(iconeAmploNomes.length, iconeAmploMostrados + PAGINA_ICONE_AMPLA);
        for (let i = iconeAmploMostrados; i < fim; i++) {
            grade.appendChild(botaoIcone(iconeAmploNomes[i], true));
        }
        iconeAmploMostrados = fim;
        if (mais) mais.hidden = iconeAmploMostrados >= iconeAmploNomes.length;
        preencherPrevias(grade);
    }

    function buscarIconesAmplos() {
        const busca = document.getElementById("panfletos-icone-busca-ampla");
        const consulta = busca ? busca.value.trim() : "";
        const prefixos = prefixosIconeAtivos();
        const pedido = ++iconeAmploPedido;
        erroIcone("");
        esconderDicaIcone();
        iconeAmploNomes = [];
        pintarIconesAmplos(true);
        if (!prefixos.length) {
            erroIcone("Escolha uma coleção.");
            return;
        }
        const termo = termoIcone(consulta);
        const tarefa = termo
            ? Promise.all(prefixos.map(function (prefixo) {
                return fetch("https://api.iconify.design/search?query=" + encodeURIComponent(termo) + "&limit=128&prefixes=" + encodeURIComponent(prefixo))
                    .then(function (res) {
                        if (!res.ok) throw new Error("busca");
                        return res.json();
                    })
                    .then(function (dados) { return (dados && dados.icons) || []; });
            })).then(function (listas) {
                const vistos = {};
                const nomes = [];
                listas.forEach(function (lista) {
                    lista.forEach(function (nome) {
                        if (vistos[nome]) return;
                        vistos[nome] = true;
                        nomes.push(nome);
                    });
                });
                return nomes;
            })
            : Promise.all(prefixos.map(nomesDaColecao)).then(function (listas) {
                const nomes = [];
                listas.forEach(function (lista) {
                    lista.forEach(function (nome) { nomes.push(nome); });
                });
                return nomes;
            });
        tarefa.then(function (nomes) {
            if (pedido !== iconeAmploPedido) return;
            iconeAmploNomes = nomes;
            pintarIconesAmplos(true);
            if (!nomes.length) erroIcone("Nenhum ícone encontrado.");
        }).catch(function () {
            if (pedido !== iconeAmploPedido) return;
            erroIcone("Não deu para buscar ícones agora.");
        });
    }

    function iconeAmploVisivel() {
        const modal = document.getElementById("panfletos-icone-modal");
        return !!(modal && !modal.hidden);
    }

    function abrirIconeAmplo() {
        const modal = document.getElementById("panfletos-icone-modal");
        const fundo = document.getElementById("panfletos-icone-fundo");
        const picker = document.getElementById("panfletos-icone-picker");
        const busca = document.getElementById("panfletos-icone-busca");
        const buscaAmpla = document.getElementById("panfletos-icone-busca-ampla");
        if (!modal || !fundo) return;
        if (picker) picker.hidden = false;
        if (buscaAmpla && busca) buscaAmpla.value = busca.value;
        modal.hidden = false;
        fundo.hidden = false;
        iconeAmploAberto = true;
        buscarIconesAmplos();
        if (buscaAmpla) buscaAmpla.focus();
    }

    function fecharIconeAmplo() {
        const modal = document.getElementById("panfletos-icone-modal");
        const fundo = document.getElementById("panfletos-icone-fundo");
        const busca = document.getElementById("panfletos-icone-busca");
        const buscaAmpla = document.getElementById("panfletos-icone-busca-ampla");
        if (!modal || modal.hidden) {
            iconeAmploAberto = false;
            return;
        }
        if (busca && buscaAmpla) {
            busca.value = buscaAmpla.value;
            buscarIcones(busca.value.trim());
        }
        modal.hidden = true;
        if (fundo) fundo.hidden = true;
        iconeAmploAberto = false;
        esconderDicaIcone();
        const expandir = document.getElementById("panfletos-icone-expandir");
        if (expandir) expandir.focus();
    }

    function inserirIconeNome(nome) {
        const partes = String(nome || "").trim().split(":");
        if (partes.length !== 2 || !partes[0] || !partes[1]) {
            erroIcone("Use um nome como lucide:star.");
            return;
        }
        erroIcone("");
        fetch("https://api.iconify.design/" + encodeURIComponent(partes[0]) + "/" + encodeURIComponent(partes[1]) + ".svg")
            .then(function (res) {
                if (!res.ok) throw new Error("icone");
                return res.text();
            })
            .then(function (texto) {
                const svg = sanitizarSvg(texto);
                if (!svg) throw new Error("svg");
                inserirSvgIcone(svg, partes[0] + ":" + partes[1]);
            })
            .catch(function () {
                erroIcone("Não deu para carregar esse ícone.");
            });
    }

    function inserirIconeEntrada(valor) {
        const texto = String(valor || "").trim();
        if (!texto) return;
        if (/^https?:\/\//i.test(texto)) {
            const pareceSvg = /\.svg(\?|#|$)/i.test(texto) || texto.indexOf("api.iconify.design") !== -1;
            if (!pareceSvg) {
                inserirImgIcone(texto);
                return;
            }
            fetch(texto)
                .then(function (res) {
                    if (!res.ok) throw new Error("link");
                    return res.text();
                })
                .then(function (corpo) {
                    const svg = sanitizarSvg(corpo);
                    if (!svg) throw new Error("svg");
                    inserirSvgIcone(svg, texto);
                })
                .catch(function () {
                    inserirImgIcone(texto);
                });
            return;
        }
        inserirIconeNome(texto);
    }

    document.getElementById("panfletos-caixa-icone").addEventListener("click", function () {
        const picker = document.getElementById("panfletos-icone-picker");
        if (!picker) return;
        picker.hidden = !picker.hidden;
        if (picker.hidden) fecharIconeAmplo();
        if (!picker.hidden) document.getElementById("panfletos-icone-busca").focus();
    });
    document.getElementById("panfletos-icone-busca").addEventListener("input", function () {
        buscarIcones(this.value.trim());
    });
    document.getElementById("panfletos-icone-inserir").addEventListener("click", function () {
        inserirIconeEntrada(document.getElementById("panfletos-icone-nome").value);
    });
    document.getElementById("panfletos-icone-expandir").addEventListener("click", function () {
        abrirIconeAmplo();
    });
    document.getElementById("panfletos-icone-recolher").addEventListener("click", function () {
        fecharIconeAmplo();
    });
    document.getElementById("panfletos-icone-fundo").addEventListener("click", function () {
        fecharIconeAmplo();
    });
    document.getElementById("panfletos-icone-mais").addEventListener("click", function () {
        pintarIconesAmplos(false);
    });
    let iconeAmploEspera = 0;
    document.getElementById("panfletos-icone-busca-ampla").addEventListener("input", function () {
        clearTimeout(iconeAmploEspera);
        iconeAmploEspera = setTimeout(buscarIconesAmplos, 180);
    });
    document.getElementById("panfletos-icone-chips").addEventListener("click", function (ev) {
        const chip = ev.target.closest(".panfletos-icone-chip");
        if (!chip) return;
        const ligado = chip.getAttribute("aria-pressed") === "true";
        chip.setAttribute("aria-pressed", ligado ? "false" : "true");
        buscarIconesAmplos();
    });
    document.addEventListener("keydown", function (ev) {
        if (ev.key !== "Escape" || !iconeAmploVisivel()) return;
        ev.preventDefault();
        ev.stopImmediatePropagation();
        fecharIconeAmplo();
    }, true);
    document.getElementById("panfletos-icone-tamanho").addEventListener("input", function () {
        const icone = iconeAtual();
        if (!icone) return;
        icone.style.width = this.value + "px";
        icone.style.height = this.value + "px";
        agendarSalvar();
    });
    document.getElementById("panfletos-icone-tamanho").addEventListener("change", empilhar);
    document.getElementById("panfletos-icone-cor").addEventListener("input", function () {
        const icone = iconeAtual();
        if (!icone) return;
        icone.style.color = this.value;
        agendarSalvar();
    });
    document.getElementById("panfletos-icone-cor").addEventListener("change", empilhar);

    document.getElementById("panfletos-caixa-imagem").addEventListener("click", function () {
        const url = (document.getElementById("panfletos-imagem-url").value || "").trim();
        insercaoCaixa = true;
        if (/^https?:\/\//i.test(url) || /^data:image\//i.test(url)) colocarImagem(url);
        else document.getElementById("panfletos-caixa-imagem-arquivo").click();
    });
    document.getElementById("panfletos-caixa-imagem-arquivo").addEventListener("change", function (ev) {
        const file = ev.target.files && ev.target.files[0];
        ev.target.value = "";
        if (!file) { insercaoCaixa = false; return; }
        insercaoCaixa = true;
        comprimir(file).then(colocarImagem).catch(function () {
            insercaoCaixa = false;
            st("Não deu para ler essa imagem.", "erro");
        });
    });
    ["panfletos-caixa-subir", "panfletos-mover-cima"].forEach(function (id) {
        document.getElementById(id).addEventListener("click", function () { moverElementoCaixa(-1); });
    });
    ["panfletos-caixa-descer", "panfletos-mover-baixo"].forEach(function (id) {
        document.getElementById(id).addEventListener("click", function () { moverElementoCaixa(1); });
    });
    document.getElementById("panfletos-caixa-frente").addEventListener("click", function () { ordemCaixa(true); });
    document.getElementById("panfletos-caixa-tras").addEventListener("click", function () { ordemCaixa(false); });
    document.getElementById("panfletos-caixa-remover").addEventListener("click", removerCaixa);
    document.getElementById("panfletos-raio").addEventListener("input", function () {
        aplicarRaio(this.value);
        document.getElementById("panfletos-raio-num").value = this.value;
    });
    document.getElementById("panfletos-raio").addEventListener("change", empilhar);
    document.getElementById("panfletos-raio-num").addEventListener("change", function () {
        aplicarRaio(this.value);
        empilhar();
    });
    document.getElementById("panfletos-tema-escuro").addEventListener("change", function () {
        definirTema(this.checked);
    });

    document.getElementById("panfletos-imagem-aplicar").addEventListener("click", function () {
        const url = document.getElementById("panfletos-imagem-url").value.trim();
        if (!/^https?:\/\//i.test(url) && !/^data:image\//i.test(url)) {
            st("Use um endereço http, https ou uma imagem em data URL.", "erro");
            return;
        }
        colocarImagem(url);
    });

    document.addEventListener("keydown", function (ev) {
        if (editor.classList.contains("is-hidden")) return;
        if (moverCaixaTeclado(ev)) {
            ev.preventDefault();
            return;
        }
        if ((ev.key === "ArrowLeft" || ev.key === "ArrowRight") && paginas.length > 1 && !caixaSelecionada) {
            const tag = (ev.target && ev.target.tagName) || "";
            const editando = ev.target && (ev.target.isContentEditable || tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT");
            if (!editando) {
                ev.preventDefault();
                irParaPagina(paginaAtual + (ev.key === "ArrowRight" ? 1 : -1));
                return;
            }
        }
        const meta = ev.ctrlKey || ev.metaKey;
        if (!meta) return;
        if (ev.key === "z" && !ev.shiftKey) {
            ev.preventDefault();
            desfazer();
        } else if (ev.key === "y" || (ev.key === "Z" && ev.shiftKey) || (ev.key === "z" && ev.shiftKey)) {
            ev.preventDefault();
            refazer();
        }
    });

    window.addEventListener("beforeunload", flushSalvar);
    window.addEventListener("pagehide", flushSalvar);
    document.addEventListener("visibilitychange", function () {
        if (document.visibilityState === "hidden") flushSalvar();
    });
    window.addEventListener("beforeprint", limparSelecao);
    window.addEventListener("resize", function () {
        if (editor.classList.contains("is-hidden")) return;
        ajustarPalco();
        remedirMiniaturas();
        atualizarMedida();
    });

    function podePairar() {
        return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    }

    function cartaoTemFoco(cartao) {
        return cartao.contains(document.activeElement);
    }

    function abrirCartao(cartao, fixar) {
        clearTimeout(Number(cartao.dataset.fecha || 0));
        cartao.dataset.fecha = "0";
        if (fixar) cartao.dataset.fixo = "1";
        cartao.classList.add("is-aberto");
        const corpo = cartao.querySelector(".panfletos-cartao-corpo");
        const titulo = cartao.querySelector(".panfletos-cartao-titulo");
        if (corpo) corpo.hidden = false;
        if (titulo) titulo.setAttribute("aria-expanded", "true");
    }

    function fecharCartao(cartao) {
        clearTimeout(Number(cartao.dataset.fecha || 0));
        cartao.dataset.fecha = "0";
        cartao.dataset.fixo = "0";
        cartao.classList.remove("is-aberto");
        const corpo = cartao.querySelector(".panfletos-cartao-corpo");
        const titulo = cartao.querySelector(".panfletos-cartao-titulo");
        if (corpo) corpo.hidden = true;
        if (titulo) titulo.setAttribute("aria-expanded", "false");
    }

    function agendarFecharCartao(cartao) {
        if (cartao.dataset.fixo === "1" || cartao.dataset.arquivo === "1" || cartaoTemFoco(cartao)) return;
        clearTimeout(Number(cartao.dataset.fecha || 0));
        const timer = setTimeout(function () {
            if (cartao.matches(":hover") || cartaoTemFoco(cartao) || cartao.dataset.fixo === "1" || cartao.dataset.arquivo === "1") return;
            fecharCartao(cartao);
        }, 300);
        cartao.dataset.fecha = String(timer);
    }

    function montarCartoes() {
        document.querySelectorAll(".panfletos-lado .tool-card").forEach(function (cartao, indice) {
            if (cartao.querySelector(".panfletos-cartao-titulo")) return;
            const titulo = cartao.querySelector("h2");
            if (!titulo) return;
            cartao.classList.add("panfletos-cartao");
            cartao.dataset.fixo = "0";
            const botao = document.createElement("button");
            botao.type = "button";
            botao.className = "panfletos-cartao-titulo";
            botao.id = "panfletos-cartao-titulo-" + indice;
            botao.setAttribute("aria-expanded", "false");
            botao.innerHTML = "<span></span><span class=\"panfletos-cartao-seta\" aria-hidden=\"true\">▾</span>";
            botao.querySelector("span").textContent = titulo.textContent;
            titulo.textContent = "";
            titulo.appendChild(botao);
            const corpo = document.createElement("div");
            corpo.className = "panfletos-cartao-corpo";
            corpo.id = "panfletos-cartao-corpo-" + indice;
            corpo.hidden = true;
            botao.setAttribute("aria-controls", corpo.id);
            while (titulo.nextSibling) corpo.appendChild(titulo.nextSibling);
            cartao.appendChild(corpo);
            botao.addEventListener("click", function () {
                if (cartao.dataset.fixo === "1") fecharCartao(cartao);
                else abrirCartao(cartao, true);
            });
            cartao.addEventListener("mouseenter", function () {
                if (!podePairar()) return;
                abrirCartao(cartao, false);
            });
            cartao.addEventListener("mouseleave", function () {
                if (!podePairar()) return;
                agendarFecharCartao(cartao);
            });
            cartao.addEventListener("focusin", function (ev) {
                if (ev.target === botao || botao.contains(ev.target)) return;
                abrirCartao(cartao, cartao.dataset.fixo === "1");
            });
            cartao.addEventListener("focusout", function () {
                setTimeout(function () { agendarFecharCartao(cartao); }, 0);
            });
            cartao.querySelectorAll('input[type="file"]').forEach(function (input) {
                input.addEventListener("click", function () { cartao.dataset.arquivo = "1"; });
                input.addEventListener("change", function () { cartao.dataset.arquivo = "0"; });
            });
        });
        window.addEventListener("focus", function () {
            document.querySelectorAll(".panfletos-cartao").forEach(function (cartao) {
                if (cartao.dataset.arquivo === "1") {
                    cartao.dataset.arquivo = "0";
                    agendarFecharCartao(cartao);
                }
            });
        });
    }

    const ladoEl = document.getElementById("panfletos-lado");
    const btnElementos = document.getElementById("panfletos-elementos-btn");
    const fundoElementos = document.getElementById("panfletos-elementos-fundo");
    const fecharElementos = document.getElementById("panfletos-elementos-fechar");

    function telaEstreita() {
        return window.matchMedia("(max-width: 768px)").matches;
    }

    function sincronizarGaveta() {
        if (!telaEstreita()) {
            ladoEl.removeAttribute("inert");
            ladoEl.removeAttribute("aria-hidden");
            return;
        }
        const aberta = ladoEl.classList.contains("is-aberta");
        if (aberta) {
            ladoEl.removeAttribute("inert");
            ladoEl.removeAttribute("aria-hidden");
        } else {
            ladoEl.setAttribute("inert", "");
            ladoEl.setAttribute("aria-hidden", "true");
        }
    }

    function abrirElementos() {
        if (!telaEstreita()) return;
        ladoEl.classList.add("is-aberta");
        fundoElementos.hidden = false;
        btnElementos.setAttribute("aria-expanded", "true");
        sincronizarGaveta();
        atualizarMedida();
        fecharElementos.focus();
    }

    function fecharGavetaElementos() {
        const estavaAberta = ladoEl.classList.contains("is-aberta");
        ladoEl.classList.remove("is-aberta");
        fundoElementos.hidden = true;
        btnElementos.setAttribute("aria-expanded", "false");
        sincronizarGaveta();
        if (estavaAberta && telaEstreita()) btnElementos.focus();
    }

    btnElementos.addEventListener("click", function () {
        if (ladoEl.classList.contains("is-aberta")) fecharGavetaElementos();
        else abrirElementos();
    });
    fecharElementos.addEventListener("click", fecharGavetaElementos);
    fundoElementos.addEventListener("click", fecharGavetaElementos);
    document.addEventListener("keydown", function (ev) {
        if (ev.key === "Escape" && modoCaixa) {
            definirModoCaixa(false);
            return;
        }
        if (ev.key === "Escape" && ladoEl.classList.contains("is-aberta")) fecharGavetaElementos();
    });
    window.addEventListener("resize", function () {
        if (!telaEstreita()) fecharGavetaElementos();
        sincronizarGaveta();
    });
    sincronizarGaveta();

    montarCartoes();
    montarGaleria();
    montarProjetos();

    const pedido = new URLSearchParams(location.search).get("modelo");
    const projetoPedido = new URLSearchParams(location.search).get("projeto");
    if (projetoPedido && projetoPorId(projetoPedido)) {
        abrirProjeto(projetoPorId(projetoPedido));
    } else if (pedido && modeloPorId(pedido)) {
        carregarModelo(pedido);
    } else if (pedido) {
        galeriaStatus.textContent = "Esse modelo não está mais disponível.";
        galeriaStatus.className = "panfletos-status erro";
    }
})();
