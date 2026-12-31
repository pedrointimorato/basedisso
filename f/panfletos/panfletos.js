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
    let historico = [];
    let histIndex = -1;
    let aplicando = false;
    let alvoImagem = null;
    let saveTimer = 0;
    let editTimer = 0;
    let sujo = false;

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
            if (data && Array.isArray(data.projetos)) return data;
            if (data && typeof data.html === "string" && data.modelo) {
                return {
                    projetos: [{
                        id: novoId(),
                        modelo: data.modelo,
                        nome: (modeloPorId(data.modelo) || {}).nome || "Panfleto",
                        html: data.html,
                        em: data.em || Date.now()
                    }]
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

    function htmlLimpo(paraArquivo) {
        const d = doc();
        if (!d || !d.documentElement) return "";
        const clone = d.documentElement.cloneNode(true);
        clone.querySelectorAll("[contenteditable]").forEach((el) => el.removeAttribute("contenteditable"));
        clone.querySelectorAll("[data-panfleto-edit]").forEach((el) => {
            el.removeAttribute("data-panfleto-edit");
            el.removeAttribute("spellcheck");
        });
        clone.querySelectorAll(".panfleto-alvo").forEach((el) => el.classList.remove("panfleto-alvo"));
        const estilo = clone.querySelector("#panfleto-editor-style");
        if (estilo) estilo.remove();
        if (paraArquivo) {
            clone.querySelectorAll("[href]").forEach((el) => {
                el.setAttribute("href", absolutizar(el.getAttribute("href")));
            });
        }
        let html = "<!DOCTYPE html>\n" + clone.outerHTML;
        if (paraArquivo) {
            html = html.replace(/<button type="button" class="imprimir">/g, '<button type="button" class="imprimir" onclick="window.print()">');
        }
        return html;
    }

    function limparSelecao() {
        const d = doc();
        if (!d) return;
        d.querySelectorAll(".panfleto-alvo").forEach((el) => el.classList.remove("panfleto-alvo"));
        if (d.activeElement && d.activeElement.blur) d.activeElement.blur();
        alvoImagem = null;
    }

    function empilhar() {
        if (aplicando) return;
        const html = htmlLimpo(false);
        if (!html) return;
        if (historico[histIndex] === html) {
            agendarSalvar();
            return;
        }
        historico = historico.slice(0, histIndex + 1);
        historico.push(html);
        if (historico.length > 40) historico.shift();
        histIndex = historico.length - 1;
        sujo = true;
        agendarSalvar();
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
        const html = htmlLimpo(false);
        if (!html) return;
        try {
            const loja = lerLoja();
            const atual = loja.projetos.find((p) => p.id === projetoAtual.id);
            if (atual) {
                atual.html = html;
                atual.em = Date.now();
                atual.nome = projetoAtual.nome;
                atual.modelo = modeloAtual.id;
            } else {
                loja.projetos.push({
                    id: projetoAtual.id,
                    modelo: modeloAtual.id,
                    nome: projetoAtual.nome,
                    html: html,
                    em: Date.now()
                });
            }
            gravarLoja(loja);
            projetoAtual.html = html;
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
        s.textContent = "[contenteditable=true]{outline:none}[contenteditable=true]:focus{outline:2px solid #1f3a5f;outline-offset:2px}.panfleto-alvo{outline:3px solid #8c1d1d!important;outline-offset:2px}img,svg.emblema,.tool-icon,.use-icon,.mini-icon,.logo-mark{cursor:pointer}@media print{.panfleto-alvo,[contenteditable=true],[contenteditable=true]:focus{outline:none!important;outline-offset:0!important}}";
        d.head.appendChild(s);
    }

    function prepararHtmlEditor(html) {
        return String(html || "").replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, "");
    }

    function ligarFolha() {
        const d = doc();
        if (!d) return;
        estiloEditor(d);
        marcarEditaveis(d);
        d.addEventListener("click", onClickFolha);
        d.addEventListener("input", onInputFolha);
        d.addEventListener("keydown", onKeyFolha);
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
    }

    function onClickFolha(ev) {
        const d = doc();
        const alvo = ev.target;
        if (!alvo || !d) return;
        const link = alvo.closest && alvo.closest("a");
        if (link) ev.preventDefault();
        const img = alvo.closest && alvo.closest("img");
        const icone = alvo.closest && alvo.closest("svg, .tool-icon, .use-icon, .mini-icon, .logo-mark, .emblema");
        d.querySelectorAll(".panfleto-alvo").forEach((el) => el.classList.remove("panfleto-alvo"));
        if (img) {
            alvoImagem = img;
            img.classList.add("panfleto-alvo");
            alvoEl.textContent = "Imagem selecionada. Envie um arquivo ou use uma URL para trocá-la.";
            return;
        }
        if (icone) {
            alvoImagem = icone;
            icone.classList.add("panfleto-alvo");
            alvoEl.textContent = "Ícone selecionado. Envie um arquivo ou use uma URL para colocar uma imagem no lugar.";
        }
    }

    function onInputFolha() {
        sujo = true;
        agendarSalvar();
        clearTimeout(editTimer);
        editTimer = setTimeout(function () {
            editTimer = 0;
            empilhar();
        }, 400);
    }

    function onKeyFolha(ev) {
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

    function ajustarPalco() {
        const d = doc();
        const desktop = window.matchMedia("(min-width: 861px)").matches;
        if (!desktop || !d || !d.body) {
            palcoWrap.classList.remove("is-folha-real");
            palcoWrap.style.height = "";
            escala.style.width = "";
            escala.style.height = "";
            escala.style.transform = "";
            frame.style.width = "";
            frame.style.height = "";
            return;
        }
        const paisagem = folhaPaisagem(d);
        const realW = paisagem ? 1123 : 794;
        palcoWrap.classList.add("is-folha-real");
        frame.style.width = realW + "px";
        const altura = Math.max(
            d.documentElement.scrollHeight || 0,
            d.body.scrollHeight || 0,
            paisagem ? 794 : 1123
        );
        frame.style.height = altura + "px";
        const disponivel = Math.max(280, palcoWrap.clientWidth - 2);
        const fator = Math.min(1, disponivel / realW);
        escala.style.width = realW + "px";
        escala.style.height = altura + "px";
        escala.style.transform = "scale(" + fator + ")";
        palcoWrap.style.height = Math.ceil(altura * fator) + "px";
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
        };
        frame.srcdoc = prepararHtmlEditor(html);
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
        if (modelo.id === "branco") return BRANCO;
        const res = await fetch(modelo.arquivo);
        if (!res.ok) throw new Error("modelo");
        return res.text();
    }

    async function abrirProjeto(projeto) {
        if (!projeto) return;
        let modelo = modeloPorId(projeto.modelo);
        flushSalvar();
        if (!modelo) {
            if (!projeto.html) {
                galeriaStatus.textContent = "Este panfleto usa um modelo que não está mais disponível.";
                galeriaStatus.className = "panfletos-status erro";
                return;
            }
            modelo = { id: projeto.modelo || "salvo", arquivo: "", nome: projeto.nome || "Panfleto salvo" };
            modeloAtual = modelo;
            projetoAtual = projeto;
            nomeEl.textContent = projeto.nome || modelo.nome;
            historico = [];
            histIndex = -1;
            htmlOriginal = projeto.html;
            mostrarEditor();
            aplicarHtml(projeto.html, true);
            st("Este modelo não está mais na galeria. O panfleto salvo foi aberto.", "ok");
            return;
        }
        modeloAtual = modelo;
        projetoAtual = projeto;
        nomeEl.textContent = projeto.nome;
        historico = [];
        histIndex = -1;
        try {
            htmlOriginal = await htmlDoModelo(modelo);
        } catch (e) {
            galeriaStatus.textContent = "Não deu para abrir este modelo.";
            galeriaStatus.className = "panfletos-status erro";
            return;
        }
        mostrarEditor();
        aplicarHtml(projeto.html || htmlOriginal, true);
        st("Trabalho recuperado deste navegador.", "ok");
    }

    async function carregarModelo(id) {
        const modelo = modeloPorId(id);
        if (!modelo) return;
        const salvos = projetosDoModelo(id);
        if (salvos.length) {
            await abrirProjeto(salvos[0]);
            return;
        }
        flushSalvar();
        modeloAtual = modelo;
        projetoAtual = { id: novoId(), modelo: modelo.id, nome: modelo.nome, html: "", em: Date.now() };
        nomeEl.textContent = modelo.nome;
        historico = [];
        histIndex = -1;
        try {
            htmlOriginal = await htmlDoModelo(modelo);
        } catch (e) {
            galeriaStatus.textContent = "Não deu para abrir este modelo.";
            galeriaStatus.className = "panfletos-status erro";
            return;
        }
        mostrarEditor();
        aplicarHtml(htmlOriginal, true);
        st("Modelo aberto. Clique em um texto para editar.", "ok");
    }

    function desfazer() {
        if (histIndex <= 0) return;
        histIndex -= 1;
        aplicarHtml(historico[histIndex], false);
        st("Desfeito.", "ok");
    }

    function refazer() {
        if (histIndex >= historico.length - 1) return;
        histIndex += 1;
        aplicarHtml(historico[histIndex], false);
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
        const cores = variaveis().filter((v) => corParaInput(v.valor) || /^#|^rgb/.test(valorAtual(v.nome, v.valor)));
        if (!cores.length) {
            coresEl.innerHTML = "<p class=\"panfletos-ajuda\">Este modelo não expõe cores em variáveis.</p>";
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
        const vars = variaveis().filter((v) => ["serif", "sans", "mono", "heavy"].includes(v.nome));
        if (!vars.length) {
            fontesEl.innerHTML = "<p class=\"panfletos-ajuda\">Este modelo não expõe fontes em variáveis.</p>";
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

    function colocarImagem(src) {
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
            const folha = d.querySelector(".folha") || d.body;
            img = d.createElement("img");
            img.alt = "Imagem";
            img.src = src;
            img.className = "foto";
            img.style.display = "block";
            img.style.maxWidth = "100%";
            img.style.height = "auto";
            img.style.objectFit = "contain";
            img.style.margin = "12px 0";
            folha.appendChild(img);
            alvoImagem = img;
        }
        img.classList.add("panfleto-alvo");
        alvoEl.textContent = "Imagem atualizada.";
        empilhar();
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

    function imprimir() {
        flushSalvar();
        limparSelecao();
        const win = frame.contentWindow;
        if (!win) return;
        win.focus();
        win.print();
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
        const origem = loja.projetos.find((p) => p.id === id) || (projetoAtual && projetoAtual.id === id ? projetoAtual : null);
        if (!origem || !origem.html) {
            if (projetoAtual && projetoAtual.id === id) {
                origem && (origem.html = htmlLimpo(false));
            }
        }
        const base = loja.projetos.find((p) => p.id === id);
        if (!base) return;
        const copia = {
            id: novoId(),
            modelo: base.modelo,
            nome: (base.nome || "Panfleto") + " (cópia)",
            html: base.html,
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
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "panfleto-card";
            btn.dataset.modelo = modelo.id;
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
                carregarModelo(modelo.id);
            });
            cards.appendChild(btn);
        });
    }

    document.getElementById("panfletos-voltar").addEventListener("click", mostrarGaleria);
    document.getElementById("panfletos-desfazer").addEventListener("click", desfazer);
    document.getElementById("panfletos-refazer").addEventListener("click", refazer);
    document.getElementById("panfletos-restaurar").addEventListener("click", function () {
        if (!modeloAtual) return;
        if (!confirm("Restaurar o modelo original? O panfleto salvo deste trabalho será substituído.")) return;
        historico = [];
        histIndex = -1;
        aplicarHtml(htmlOriginal, true);
        st("Modelo restaurado.", "ok");
    });
    document.getElementById("panfletos-duplicar").addEventListener("click", function () {
        if (!projetoAtual) return;
        flushSalvar();
        duplicarProjeto(projetoAtual.id);
        st("Cópia salva em Meus panfletos.", "ok");
    });
    document.getElementById("panfletos-imprimir").addEventListener("click", imprimir);
    document.getElementById("panfletos-baixar-html").addEventListener("click", function () {
        flushSalvar();
        const html = htmlLimpo(true);
        if (!html) return;
        baixar(new Blob([html], { type: "text/html;charset=utf-8" }), (modeloAtual ? modeloAtual.id : "panfleto") + ".html");
        st("HTML baixado.", "ok");
    });
    document.getElementById("panfletos-exportar-json").addEventListener("click", function () {
        flushSalvar();
        const html = htmlLimpo(true);
        if (!html || !modeloAtual || !projetoAtual) return;
        const pacote = { versao: 2, id: projetoAtual.id, modelo: modeloAtual.id, nome: projetoAtual.nome, html: html };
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
            let modeloId = modeloAtual ? modeloAtual.id : "branco";
            let nome = modeloAtual ? modeloAtual.nome : "Panfleto importado";
            if (file.name.toLowerCase().endsWith(".json") || texto.trim().startsWith("{")) {
                try {
                    const data = JSON.parse(texto);
                    if (!data || typeof data.html !== "string") throw new Error("json");
                    html = data.html;
                    if (data.modelo && modeloPorId(data.modelo)) modeloId = data.modelo;
                    if (data.nome) nome = data.nome;
                } catch (e) {
                    st("Esse JSON não é um panfleto.", "erro");
                    return;
                }
            } else if (/<html/i.test(texto)) {
                html = texto;
            } else {
                st("Esse arquivo não parece um HTML de panfleto.", "erro");
                return;
            }
            if (projetoAtual && projetoAtual.html && !confirm("Importar substitui o panfleto aberto. Continuar?")) return;
            const modelo = modeloPorId(modeloId) || modeloPorId("branco");
            modeloAtual = modelo;
            projetoAtual = { id: novoId(), modelo: modelo.id, nome: nome, html: html, em: Date.now() };
            nomeEl.textContent = nome;
            mostrarEditor();
            historico = [];
            histIndex = -1;
            htmlDoModelo(modelo).then(function (orig) {
                htmlOriginal = orig;
                aplicarHtml(html, true);
                st("Arquivo importado.", "ok");
            }).catch(function () {
                htmlOriginal = html;
                aplicarHtml(html, true);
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
        if (!editor.classList.contains("is-hidden")) ajustarPalco();
    });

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
