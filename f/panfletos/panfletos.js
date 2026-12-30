/**
 * Editor de panfletos (/f/panfletos/).
 * Modelos em modelos/. Edição, imagens e cores ficam só neste navegador.
 */
(function () {
    const STORAGE_KEY = "basedisso-panfletos";
    const MODELOS = [
        {
            id: "biblia-folheto",
            arquivo: "modelos/biblia-amarela-folheto.html",
            nome: "Bíblia Amarela em uma folha",
            kicker: "Folheto de mão · A4 vertical",
            desc: "Frontispício com moldura, amarelo dourado e os livros abertos a contribuidores."
        },
        {
            id: "biblia-panfleto",
            arquivo: "modelos/biblia-amarela-panfleto.html",
            nome: "Bíblia Amarela em três painéis",
            kicker: "Panfleto tríptico · A4 horizontal",
            desc: "Capa amarela e preta, guias de dobra e convite para contribuir."
        },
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
<html lang="pt-BR">
<head>
<meta charset="utf-8">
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
    const frame = document.getElementById("panfletos-frame");
    const statusEl = document.getElementById("panfletos-status");
    const galeriaStatus = document.getElementById("panfletos-galeria-status");
    const autosaveEl = document.getElementById("panfletos-autosave");
    const nomeEl = document.getElementById("panfletos-modelo-nome");
    const coresEl = document.getElementById("panfletos-cores");
    const fontesEl = document.getElementById("panfletos-fontes");
    const alvoEl = document.getElementById("panfletos-imagem-alvo");

    let modeloAtual = null;
    let htmlOriginal = "";
    let historico = [];
    let histIndex = -1;
    let aplicando = false;
    let alvoImagem = null;
    let saveTimer = 0;
    let editTimer = 0;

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

    function baixar(blob, nome) {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = nome;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    }

    function htmlLimpo() {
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
        return "<!DOCTYPE html>\n" + clone.outerHTML;
    }

    function empilhar() {
        if (aplicando) return;
        const html = htmlLimpo();
        if (!html) return;
        if (historico[histIndex] === html) return;
        historico = historico.slice(0, histIndex + 1);
        historico.push(html);
        if (historico.length > 40) historico.shift();
        histIndex = historico.length - 1;
        agendarSalvar();
    }

    function agendarSalvar() {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(salvar, 350);
    }

    function salvar() {
        if (!modeloAtual) return;
        const html = htmlLimpo();
        if (!html) return;
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({
                modelo: modeloAtual.id,
                html: html,
                em: Date.now()
            }));
            autosaveEl.textContent = "Salvo automaticamente neste navegador.";
        } catch (e) {
            autosaveEl.textContent = "Não deu para salvar neste navegador. Baixe o HTML para não perder o trabalho.";
        }
    }

    function lerSalvo() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return null;
            const data = JSON.parse(raw);
            if (!data || typeof data.html !== "string" || !data.modelo) return null;
            return data;
        } catch (e) {
            return null;
        }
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
        s.textContent = "[contenteditable=true]{outline:none}[contenteditable=true]:focus{outline:2px solid #1f3a5f;outline-offset:2px}.panfleto-alvo{outline:3px solid #8c1d1d!important;outline-offset:2px}img,svg.emblema,.tool-icon,.use-icon,.mini-icon,.logo-mark{cursor:pointer}";
        d.head.appendChild(s);
    }

    function ligarFolha() {
        const d = doc();
        if (!d) return;
        estiloEditor(d);
        marcarEditaveis(d);
        d.addEventListener("click", onClickFolha);
        d.addEventListener("input", onInputFolha);
        d.addEventListener("keydown", onKeyFolha);
        montarCores();
        montarFontes();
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
        clearTimeout(editTimer);
        editTimer = setTimeout(empilhar, 400);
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

    function aplicarHtml(html, empilharDepois) {
        aplicando = true;
        alvoImagem = null;
        frame.onload = function () {
            ligarFolha();
            aplicando = false;
            if (empilharDepois) empilhar();
            else agendarSalvar();
        };
        frame.srcdoc = html;
    }

    function mostrarEditor() {
        galeria.classList.add("is-hidden");
        editor.classList.remove("is-hidden");
    }

    function mostrarGaleria() {
        editor.classList.add("is-hidden");
        galeria.classList.remove("is-hidden");
        st("");
    }

    async function carregarModelo(id, htmlSalvo) {
        const modelo = modeloPorId(id);
        if (!modelo) return;
        modeloAtual = modelo;
        nomeEl.textContent = modelo.nome;
        historico = [];
        histIndex = -1;
        try {
            if (modelo.id === "branco") htmlOriginal = BRANCO;
            else {
                const res = await fetch(modelo.arquivo);
                if (!res.ok) throw new Error("modelo");
                htmlOriginal = await res.text();
            }
        } catch (e) {
            galeriaStatus.textContent = "Não deu para abrir este modelo.";
            galeriaStatus.className = "panfletos-status erro";
            return;
        }
        mostrarEditor();
        aplicarHtml(htmlSalvo || htmlOriginal, true);
        st(htmlSalvo ? "Trabalho recuperado deste navegador." : "Modelo aberto. Clique em um texto para editar.", "ok");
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

    function colocarImagem(src) {
        const d = doc();
        if (!d || !src) return;
        let img;
        if (alvoImagem && alvoImagem.tagName === "IMG") {
            img = alvoImagem;
            img.src = src;
        } else if (alvoImagem) {
            img = d.createElement("img");
            img.alt = "";
            img.src = src;
            img.style.maxWidth = "100%";
            img.style.height = "auto";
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
                    const escala = Math.min(max / w, max / h);
                    w = Math.round(w * escala);
                    h = Math.round(h * escala);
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
        const win = frame.contentWindow;
        if (!win) return;
        win.focus();
        win.print();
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
                carregarModelo(modelo.id, null);
            });
            cards.appendChild(btn);
        });
    }

    document.getElementById("panfletos-voltar").addEventListener("click", function () {
        salvar();
        mostrarGaleria();
    });
    document.getElementById("panfletos-desfazer").addEventListener("click", desfazer);
    document.getElementById("panfletos-refazer").addEventListener("click", refazer);
    document.getElementById("panfletos-restaurar").addEventListener("click", function () {
        if (!modeloAtual) return;
        if (!confirm("Restaurar o modelo original? As edições desta folha serão desfeitas.")) return;
        historico = [];
        histIndex = -1;
        aplicarHtml(htmlOriginal, true);
        st("Modelo restaurado.", "ok");
    });
    document.getElementById("panfletos-imprimir").addEventListener("click", imprimir);
    document.getElementById("panfletos-baixar-html").addEventListener("click", function () {
        const html = htmlLimpo();
        if (!html) return;
        baixar(new Blob([html], { type: "text/html;charset=utf-8" }), (modeloAtual ? modeloAtual.id : "panfleto") + ".html");
        st("HTML baixado.", "ok");
    });
    document.getElementById("panfletos-exportar-json").addEventListener("click", function () {
        const html = htmlLimpo();
        if (!html || !modeloAtual) return;
        const pacote = { versao: 1, modelo: modeloAtual.id, html: html };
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
            if (file.name.toLowerCase().endsWith(".json") || texto.trim().startsWith("{")) {
                try {
                    const data = JSON.parse(texto);
                    if (!data || typeof data.html !== "string") throw new Error("json");
                    if (data.modelo && modeloPorId(data.modelo)) modeloAtual = modeloPorId(data.modelo);
                    if (!modeloAtual) modeloAtual = modeloPorId("branco");
                    nomeEl.textContent = modeloAtual.nome;
                    mostrarEditor();
                    historico = [];
                    histIndex = -1;
                    aplicarHtml(data.html, true);
                    st("JSON importado.", "ok");
                } catch (e) {
                    st("Esse JSON não é um panfleto.", "erro");
                }
                return;
            }
            if (!/<html/i.test(texto)) {
                st("Esse arquivo não parece um HTML de panfleto.", "erro");
                return;
            }
            if (!modeloAtual) modeloAtual = modeloPorId("branco");
            nomeEl.textContent = modeloAtual.nome;
            mostrarEditor();
            historico = [];
            histIndex = -1;
            aplicarHtml(texto, true);
            st("HTML importado.", "ok");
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

    montarGaleria();

    const salvo = lerSalvo();
    const pedido = new URLSearchParams(location.search).get("modelo");
    if (pedido && modeloPorId(pedido)) {
        carregarModelo(pedido, salvo && salvo.modelo === pedido ? salvo.html : null);
    } else if (salvo && modeloPorId(salvo.modelo)) {
        galeriaStatus.textContent = "Há um panfleto salvo neste navegador. Abra o mesmo modelo para continuar, ou escolha outro.";
        galeriaStatus.className = "panfletos-status ok";
        cards.querySelectorAll(".panfleto-card").forEach(function (card) {
            if (card.dataset.modelo !== salvo.modelo) return;
            card.addEventListener("click", function continuar(ev) {
                ev.stopImmediatePropagation();
                card.removeEventListener("click", continuar);
                carregarModelo(salvo.modelo, salvo.html);
            }, true);
        });
    }
})();
