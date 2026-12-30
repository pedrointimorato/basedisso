/**
 * Alterna as abas internas do corpo da sidebar e atualiza o estado dos botões do rodapé.
 * * @param {string} idAba - O sufixo do ID da aba (ex: 'meu', 'configuracoes', 'ofertas').
 * @param {Event} event - O evento de clique para capturar o botão ativo.
 */
function mudarAbaSidebar(idAba, tituloCabecalho, event) {
    // 1. Oculta todas as abas de conteúdo da sidebar
    const abas = document.querySelectorAll('.sidebar-tab-content');
    abas.forEach(aba => aba.classList.remove('active'));

    // 2. Exibe a aba de conteúdo que foi clicada
    const abaAlvo = document.getElementById(`tab-${idAba}`);
    if (abaAlvo) {
        abaAlvo.classList.add('active');
    }

    // 3. Atualiza o título no cabeçalho da sidebar
    var title = tituloCabecalho;
    if (window.BDI18n && BDI18n.trText) title = BDI18n.trText(tituloCabecalho);
    document.getElementById('sidebar-tab-title').innerText = title;

    // 4. Remove a classe de ativo de todos os botões do rodapé
    const botoesRodape = document.querySelectorAll('.footer-tab-btn');
    botoesRodape.forEach(btn => btn.classList.remove('active'));

    // 5. Adiciona o destaque visual ao botão do rodapé que foi clicado
    if (event && event.currentTarget) {
        event.currentTarget.classList.add('active');
    }
}  
// --- TEMAS: Escuro / Papel (exclusivos; os dois desligados = padrão) ---
// O <head> de cada página já aplica o tema salvo antes de desenhar (sem piscar).
(function () {
    var TEMAS = ["dark", "papel"];
    function lerTema() {
        try { var t = localStorage.getItem("tema"); return TEMAS.indexOf(t) >= 0 ? t : ""; } catch (e) { return ""; }
    }
    function aplicarTema(t) {
        if (t) document.documentElement.setAttribute("data-theme", t);
        else document.documentElement.removeAttribute("data-theme");
        var chaves = document.querySelectorAll("input[data-tema]");
        for (var i = 0; i < chaves.length; i++) {
            chaves[i].checked = chaves[i].getAttribute("data-tema") === t;
            chaves[i].setAttribute("aria-checked", chaves[i].checked ? "true" : "false");
        }
    }
    function salvarTema(t) {
        try { if (t) localStorage.setItem("tema", t); else localStorage.setItem("tema", "light"); } catch (e) {}
        aplicarTema(t);
    }
    window.BDTema = { get: lerTema, set: salvarTema };
    aplicarTema(lerTema());
    document.addEventListener("change", function (ev) {
        var el = ev.target;
        if (!el || !el.matches || !el.matches("input[data-tema]")) return;
        salvarTema(el.checked ? el.getAttribute("data-tema") : "");
    });
    document.addEventListener("DOMContentLoaded", function () { aplicarTema(lerTema()); });
    // Outra aba mudou o tema.
    window.addEventListener("storage", function (ev) { if (ev.key === "tema") aplicarTema(lerTema()); });
})();

// --- NAVEGAÇÃO COMPACTA (Ajustes): nas b/, o feed volta à lista compacta (sem abrir as threads) ---
(function () {
    var KEY = "navegacao-compacta";
    function ler() { try { return localStorage.getItem(KEY) === "1"; } catch (e) { return false; } }
    function aplicar(on, avisar) {
        document.documentElement.classList.toggle("nav-compacta", on);
        var chaves = document.querySelectorAll("input[data-pref='compacta']");
        for (var i = 0; i < chaves.length; i++) { chaves[i].checked = on; chaves[i].setAttribute("aria-checked", on ? "true" : "false"); }
        if (avisar) { try { document.dispatchEvent(new CustomEvent("bd:compacta", { detail: { on: on } })); } catch (e) {} }
    }
    function salvar(on) { try { if (on) localStorage.setItem(KEY, "1"); else localStorage.removeItem(KEY); } catch (e) {} aplicar(on, true); }
    window.BDCompacta = { get: ler, set: salvar };
    aplicar(ler(), false);
    document.addEventListener("change", function (ev) {
        var el = ev.target;
        if (!el || !el.matches || !el.matches("input[data-pref='compacta']")) return;
        salvar(el.checked);
    });
    document.addEventListener("DOMContentLoaded", function () { aplicar(ler(), false); });
    window.addEventListener("storage", function (ev) { if (ev.key === KEY) aplicar(ler(), true); });
})();

// --- BARRA LATERAL: encolher no computador; o estado vale para o site todo ---
(function () {
    var KEY = "barra-lateral";
    function fechada() {
        try { return localStorage.getItem(KEY) === "fechada"; } catch (e) { return false; }
    }
    function rotulo(fechadaAgora) {
        var texto = fechadaAgora ? "Expandir barra lateral" : "Encolher barra lateral";
        if (window.BDI18n && BDI18n.trText) texto = BDI18n.trText(texto);
        return texto;
    }
    function aplicar(fechadaAgora) {
        document.documentElement.classList.toggle("sidebar-recolhida", fechadaAgora);
        var btn = document.getElementById("btn-encolher-sidebar");
        if (!btn) return;
        btn.textContent = fechadaAgora ? "<" : ">";
        btn.setAttribute("aria-expanded", fechadaAgora ? "false" : "true");
        btn.setAttribute("aria-label", rotulo(fechadaAgora));
    }
    function montar() {
        if (!document.querySelector(".right-sidebar") || document.getElementById("btn-encolher-sidebar")) {
            aplicar(fechada());
            return;
        }
        var btn = document.createElement("button");
        btn.type = "button";
        btn.id = "btn-encolher-sidebar";
        btn.className = "btn-encolher-sidebar";
        btn.addEventListener("click", function () {
            var next = !document.documentElement.classList.contains("sidebar-recolhida");
            try { localStorage.setItem(KEY, next ? "fechada" : "aberta"); } catch (e) {}
            aplicar(next);
            window.dispatchEvent(new Event("resize"));
        });
        document.body.appendChild(btn);
        aplicar(fechada());
    }
    aplicar(fechada());
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", montar);
    else montar();
    window.addEventListener("storage", function (ev) {
        if (ev.key === KEY) aplicar(fechada());
    });
})();

function toggleSidebarMobile() {
    // Seleciona a barra lateral pela classe
    const sidebar = document.querySelector('.right-sidebar');
    
    // O ".classList.toggle" adiciona a classe se ela não existir, ou remove se já existir
    sidebar.classList.toggle('mobile-open');
}
// ===== FEED: CARDS INTERATIVOS =====
document.addEventListener("DOMContentLoaded", () => {
    // Ações do rodapé (curtir / salvar alternam estado)
    document.querySelectorAll(".card-action").forEach(btn => {
        btn.addEventListener("click", () => {
            const acao = btn.dataset.action;
            if (acao === "comentar") return;
            btn.classList.toggle("on");
            const icone = btn.querySelector("i");
            icone.classList.toggle("fa-regular");
            icone.classList.toggle("fa-solid");
        });
    });

    // Vídeo: troca a miniatura pelo player
    document.querySelectorAll(".video-wrap").forEach(wrap => {
        wrap.querySelector(".video-play").addEventListener("click", () => {
            const video = document.createElement("video");
            video.src = wrap.dataset.src;
            video.controls = true;
            video.autoplay = true;
            wrap.innerHTML = "";
            wrap.appendChild(video);
        });
    });

    // Checklist
    document.querySelectorAll(".card-ferramenta").forEach(card => {
        const lista = card.querySelector(".tool-checklist");
        if (!lista) return;
        const dica = card.querySelector(".tool-hint");
        const atualizar = () => {
            const itens = lista.querySelectorAll("li");
            let feitos = 0;
            itens.forEach(li => {
                const ok = li.querySelector("input").checked;
                li.classList.toggle("done", ok);
                if (ok) feitos++;
            });
            dica.textContent = `${feitos} de ${itens.length} concluídas`;
        };
        lista.addEventListener("change", atualizar);
        card.querySelector(".tool-add").addEventListener("submit", e => {
            e.preventDefault();
            const campo = e.target.querySelector("input");
            const texto = campo.value.trim();
            if (!texto) return;
            const li = document.createElement("li");
            const label = document.createElement("label");
            const cb = document.createElement("input");
            cb.type = "checkbox";
            label.append(cb, " " + texto);
            li.appendChild(label);
            lista.appendChild(li);
            campo.value = "";
            atualizar();
        });
        atualizar();
    });

    // Enquete
    document.querySelectorAll(".tool-poll").forEach(poll => {
        const votos = poll.dataset.votes.split(",").map(Number);
        const opcoes = poll.querySelectorAll(".poll-opt");
        const dica = poll.parentElement.querySelector(".tool-hint");
        let votou = false;
        opcoes.forEach((op, i) => {
            op.innerHTML = `<span class="poll-bar" style="width:0"></span><span class="poll-label">${op.textContent}</span><span class="poll-pct"></span>`;
            op.addEventListener("click", () => {
                if (votou) return;
                votou = true;
                votos[i]++;
                op.classList.add("voted");
                const total = votos.reduce((a, b) => a + b, 0);
                opcoes.forEach((o, j) => {
                    const pct = Math.round(votos[j] / total * 100);
                    o.querySelector(".poll-bar").style.width = pct + "%";
                    o.querySelector(".poll-pct").textContent = pct + "%";
                });
                dica.textContent = `${total} votos · obrigado por votar!`;
            });
        });
    });

    // Timer Pomodoro
    document.querySelectorAll(".tool-timer").forEach(t => {
        const inicial = Number(t.dataset.seconds);
        let resta = inicial, intervalo = null;
        const visor = t.querySelector(".timer-display");
        const btnStart = t.querySelector(".timer-start");
        const mostrar = () => {
            const m = String(Math.floor(resta / 60)).padStart(2, "0");
            const s = String(resta % 60).padStart(2, "0");
            visor.textContent = `${m}:${s}`;
        };
        const parar = () => {
            clearInterval(intervalo); intervalo = null;
            btnStart.innerHTML = '<i class="fa-solid fa-play"></i> Iniciar';
        };
        btnStart.addEventListener("click", () => {
            if (intervalo) { parar(); return; }
            btnStart.innerHTML = '<i class="fa-solid fa-pause"></i> Pausar';
            intervalo = setInterval(() => {
                if (resta > 0) { resta--; mostrar(); } else { parar(); }
            }, 1000);
        });
        t.querySelector(".timer-reset").addEventListener("click", () => { parar(); resta = inicial; mostrar(); });
        mostrar();
    });

    // Mini calendário
    document.querySelectorAll(".tool-calendar").forEach(cal => {
        const meses = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
        const hoje = new Date();
        let ano = hoje.getFullYear(), mes = hoje.getMonth();
        const render = () => {
            const primeiro = new Date(ano, mes, 1).getDay();
            const dias = new Date(ano, mes + 1, 0).getDate();
            let html = `<div class="cal-head"><button data-d="-1"><i class="fa-solid fa-chevron-left"></i></button><span>${meses[mes]} ${ano}</span><button data-d="1"><i class="fa-solid fa-chevron-right"></i></button></div><div class="cal-grid">`;
            ["D","S","T","Q","Q","S","S"].forEach(d => html += `<span class="dow">${d}</span>`);
            for (let i = 0; i < primeiro; i++) html += "<span></span>";
            for (let d = 1; d <= dias; d++) {
                const eHoje = d === hoje.getDate() && mes === hoje.getMonth() && ano === hoje.getFullYear();
                html += `<span class="day${eHoje ? " today" : ""}">${d}</span>`;
            }
            cal.innerHTML = html + "</div>";
            cal.querySelectorAll(".cal-head button").forEach(b => b.addEventListener("click", () => {
                mes += Number(b.dataset.d);
                if (mes < 0) { mes = 11; ano--; } else if (mes > 11) { mes = 0; ano++; }
                render();
            }));
            cal.querySelectorAll(".day").forEach(d => d.addEventListener("click", () => {
                cal.querySelectorAll(".day.sel").forEach(x => x.classList.remove("sel"));
                d.classList.add("sel");
            }));
        };
        render();
    });
});

document.addEventListener("DOMContentLoaded", () => {
    if (location.hash === "#adm") {
        const btn = document.querySelector('.footer-tab-btn[onclick*="ofertas"]');
        mudarAbaSidebar("ofertas", "ADM", btn ? { currentTarget: btn } : null);
    }
});

document.addEventListener("DOMContentLoaded", () => {
    const hash = location.hash || "";
    if (!hash.startsWith("#post-") && !hash.startsWith("#c-")) return;
    const alvo = document.getElementById(hash.slice(1));
    if (!alvo) return;
    alvo.classList.add("busca-target");
    alvo.scrollIntoView({ block: "start" });
});


document.addEventListener("DOMContentLoaded", () => {
    const btn = document.getElementById("sidebar-ajuda");
    if (!btn) return;

    function pathNorm() {
        return (location.pathname || "/").replace(/\/+$/, "") || "/";
    }
    function isArte() {
        const p = pathNorm();
        if (/^\/f\/arte(\.html)?$/.test(p)) return true;
        return document.body.classList.contains("bd-ascii-aberto") || Boolean(document.querySelector(".ascii-editor"));
    }
    function isAnonPerfil() {
        const m = pathNorm().match(/^\/@([^/]+)$/);
        if (!m) return false;
        var raw;
        try { raw = decodeURIComponent(m[1]); } catch (e) { raw = m[1]; }
        return raw.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase() === "anonimo";
    }
    function isComunidade() {
        const p = pathNorm();
        const m = p.match(/^\/b\/([^/]+)(?:\/p\/[^/]+|\/wiki(?:\/.*)?)?$/);
        if (!m) return false;
        return m[1] !== "todas" && m[1] !== "membros";
    }
    function isPainelMod() {
        const p = pathNorm();
        const m = p.match(/^\/b\/([^/]+)\/moderar$/);
        return Boolean(m && m[1] !== "adm" && m[1] !== "todas" && m[1] !== "membros");
    }
    function isCompose() {
        if (isComunidade()) return true;
        const p = pathNorm();
        if (p === "/l" || p.indexOf("/l/") === 0) return true;
        if (/^\/@/.test(p)) return true;
        // Ignora o formulário da aba ADM na barra lateral, presente em quase toda página.
        const nodes = document.querySelectorAll(".bd-comments-form, [data-post-status]");
        for (let i = 0; i < nodes.length; i++) {
            if (nodes[i].closest(".right-sidebar, .bd-comments-sidebar")) continue;
            return true;
        }
        return false;
    }
    function temFerramentasArte() {
        return Boolean(document.querySelector(".ascii-chars, #arte-caracteres, #arte-desfazer"));
    }

    function section(title, items) {
        const wrap = document.createElement("section");
        const h = document.createElement("h3");
        h.textContent = title;
        wrap.appendChild(h);
        const ul = document.createElement("ul");
        items.forEach(function (t) {
            const li = document.createElement("li");
            li.textContent = t;
            ul.appendChild(li);
        });
        wrap.appendChild(ul);
        return wrap;
    }

    function isEnHelp() { return window.BDI18n && BDI18n.lang && BDI18n.lang() === "en"; }
    function fillBody(host) {
        const en = isEnHelp();
        // Se o editor ASCII está aberto, a ajuda dele tem prioridade sobre o texto de composição.
        if (isArte()) {
            const itens = en ? [
                "The Move drawing block is in the sidebar. On a phone, open the bar with the navigation button.",
                "There are two modes: Drawing moves the whole layer; Character moves only the selected character (tap it on the grid or place the cursor on it).",
                "Use the block arrows, or Alt+arrows (drawing) and Alt+Shift+arrows (character). If the destination already has a character or is at the edge, the arrow is disabled.",
                "The button in the corner of the board hides the title, the help and the layers, and leaves the drawing."
            ] : [
                "O bloco Mover desenho fica na barra lateral. No celular, abra a barra pelo botão da navegação.",
                "Há dois modos: Desenho move a camada inteira; Caractere move só o caractere selecionado (toque nele na grade ou coloque o cursor sobre ele).",
                "Use as setas do bloco, ou Alt+setas (desenho) e Alt+Shift+setas (caractere). Se o destino já tem um caractere ou está na borda, a seta fica desativada.",
                "O botão no canto do quadro esconde o título, a ajuda e as camadas, e deixa o desenho."
            ];
            if (temFerramentasArte()) {
                itens.splice(1, 0, en ? "The character set is also in the sidebar." : "O conjunto de caracteres também fica na barra lateral.");
                itens.splice(4, 0, en ? "Ctrl+Z undoes; Ctrl+Shift+Z or Ctrl+Y redoes." : "Ctrl+Z desfaz; Ctrl+Shift+Z ou Ctrl+Y refaz.");
            }
            host.appendChild(section(en ? "Art editor" : "Editor de arte", itens));
        } else if (isPainelMod()) {
            host.appendChild(section(en ? "Moderation panel" : "Painel de moderação", en ? [
                "This panel is only for the community owner, people they appoint, and site ADMs. The owner (and site ADMs) add or remove moderators by account name.",
                "Here you can also edit or remove the community's ASCII art (the header icon) and create the community wiki if it does not exist yet. When the wiki already exists, the link to read it is in this panel and in the community header; page editing stays on the wiki itself.",
                "Each tag can have an aura multiplier (0 to 5, default 1) and a fixed bonus (−25 to 25) credited when it is applied. The “zero score” box sets the multiplier to 0 and zeros aura gains and losses for that item (votes, ratings and bonuses). There is no separate button to zero the score: apply the tag.",
                "The banned-word list blocks posts and comments that use those words, with a notice that quotes the phrase. Case and accents do not matter; the whole word or phrase counts."
            ] : [
                "Este painel é só do dono da b/, das pessoas que ele nomear e dos ADMs do site. O dono (e os ADMs do site) nomeia ou remove moderadores pelo nome da conta.",
                "Aqui também dá para editar ou remover a arte ASCII da b/ (o ícone do cabeçalho) e criar a wiki da comunidade, se ela ainda não existe. Quando a wiki já existe, o link para lê-la está neste painel e no cabeçalho da b/; a edição das páginas continua na própria wiki.",
                "Cada etiqueta pode ter um multiplicador de aura (0 a 5, padrão 1) e um bônus fixo (−25 a 25) creditado quando ela é aplicada. A caixa «anula pontuação» põe o multiplicador em 0 e zera ganhos e perdas de aura daquele item (votos, notas e bônus). Não há um botão separado para anular a pontuação: aplica-se a etiqueta.",
                "A lista de palavras proibidas barre postagens e comentários que as usem, com um aviso que cita a expressão. Maiúsculas e acentos não importam; vale a palavra ou a expressão inteira."
            ]));
        } else if (isCompose()) {
            host.appendChild(section(en ? "When writing" : "Ao escrever", en ? [
                "A line that starts with > turns green.",
                "Where the form offers it, you can choose up to 3 tags and attach an image (JPEG, PNG, GIF or WebP, up to 8 MB) or a video (MP4 or WebM, up to 50 MB).",
                "In communities, you can add a poll (2 to 6 options, with a deadline). By default only people with an account can vote (1 vote per account, no changing it); you can allow votes from people without an account.",
                "In comments, you can mention someone with >>Name or @Name."
            ] : [
                "Uma linha que começa com > fica verde.",
                "Onde o formulário oferecer, dá para escolher até 3 etiquetas e anexar uma imagem (JPEG, PNG, GIF ou WebP, até 8 MB) ou um vídeo (MP4 ou WebM, até 50 MB).",
                "Nas comunidades, dá para acrescentar uma enquete (2 a 6 opções, com prazo). Por padrão só quem tem conta vota (1 voto por conta, sem troca); você pode permitir votos de quem não tem conta.",
                "Nos comentários, dá para mencionar alguém com >>Nome ou @Nome."
            ]));
        }
        if (isAnonPerfil() && !isArte()) {
            host.appendChild(section(en ? ">>anonymous profile" : "Perfil >>anônimo", en ? [
                "This is the collective profile: it gathers posts and comments published as >>anonymous, by anyone who checked the box or posted without an account and without a name.",
                "The aura here sums what those items received (votes, ratings and tag bonuses, minus upheld reports), with the same rules as an account. It does not replace the aura of whoever posted with the box checked, and it does not weight votes, because >>anonymous is not an account.",
                "Posting as >>anonymous hides the name from other users. ADMs can see the account of anyone who posted while signed in. The access IP is kept in the logs for 6 months, for moderation only, and is then deleted."
            ] : [
                "Este é o perfil coletivo: reúne as postagens e os comentários publicados como >>anônimo, por quem marcou a caixinha ou postou sem conta e sem nome.",
                "A aura daqui soma o que esses itens receberam (votos, notas e bônus de etiqueta, menos denúncias acatadas), com as mesmas regras de uma conta. Não substitui a aura de quem postou com a caixinha, e não pesa votos, porque >>anônimo não é uma conta.",
                "Postar como >>anônimo esconde o nome dos outros usuários. Os ADMs podem ver a conta de quem postou logado. O endereço IP do acesso fica nos registros por 6 meses, só para a moderação, e depois é apagado."
            ]));
        }
        if (isComunidade() && !isArte()) {
            host.appendChild(section(en ? "Community art and wiki" : "Arte e wiki da b/", en ? [
                "The ADMs and moderators of this community (and site ADMs) edit the ASCII art and create the wiki in the moderation panel (the Moderate link, in the header). The editor opens with the current art, saves it as the community icon, and lets you remove the art.",
                "Each community can have its own wiki at /b/name/wiki/. When it exists, the “wiki” link appears in the header, and anyone can read it. Page editing stays on the wiki itself."
            ] : [
                "Os ADMs e moderadores desta b/ (e os ADMs do site) editam a arte ASCII e criam a wiki no painel de moderação (o link Moderar, no cabeçalho). O editor já abre com a arte atual, salva no ícone da b/ e permite remover a arte.",
                "Cada b/ pode ter uma wiki própria em /b/nome/wiki/. Quando existe, o link «wiki» aparece no cabeçalho, e qualquer pessoa pode ler. A edição das páginas continua na própria wiki."
            ]));
            host.appendChild(section(en ? "Votes and reports" : "Votos e denúncias", en ? [
                "The ▲ and ▼ arrows change the score of the post or comment. The star is a 1-to-5 relevance and coherence rating. You cannot vote or rate your own item.",
                "An account’s aura goes up with ▲ and with 3-to-5 ratings others give its posts and comments, and goes down with ▼ and with reports the staff upholds. Higher aura makes a vote a little heavier, with a cap. Polls do not change aura. The collective profile /@anonymous shows the summed aura of everything published as >>anonymous; that does not take aura from the account of whoever posted with the box checked, and it does not weight votes.",
                "A tag can multiply that aura, add a bonus, or zero it: multiplier 0 (or the “zero score” box) zeros gains and losses for that item. The community banned-word list blocks the text at publish time.",
                "The default feed order is Hot (a weighted score that falls over time). New is by date. Top is the highest weighted score, with a window of 7 days, 30 days, or all time.",
                "If something breaks the rules, use report in the item footer. Only the staff sees the report; the author is not told who reported it."
            ] : [
                "As setas ▲ e ▼ mudam a pontuação da postagem ou do comentário. A estrela é uma nota de 1 a 5 de relevância e coerência. Não dá para votar ou dar nota no próprio item.",
                "A aura de uma conta sobe com os ▲ e com as notas 3 a 5 que os outros dão nas postagens e nos comentários dela, e desce com os ▼ e com denúncias que a administração acatar. Quem tem mais aura tem o voto um pouco mais pesado, com um teto. Enquetes não mudam a aura. No perfil coletivo /@anônimo aparece a aura somada de tudo o que foi publicado como >>anônimo; isso não tira a aura da conta de quem postou com a caixinha, e não pesa votos.",
                "Uma etiqueta pode multiplicar essa aura, somar um bônus ou anulá-la: multiplicador 0 (ou a caixa «anula pontuação») zera ganhos e perdas daquele item. A lista de palavras proibidas da b/ barre o texto na hora de publicar.",
                "A ordem padrão do feed é Em alta (pontuação ponderada que cai com o tempo). Novos é por data. Melhores é a maior pontuação ponderada, com recorte de 7 dias, 30 dias ou tudo.",
                "Se algo foge das regras, use denunciar no rodapé do item. Só a administração vê a denúncia; quem postou não fica sabendo quem denunciou."
            ]));
        }
        const geral = document.createElement("p");
        geral.className = "bd-ajuda-geral";
        if (en) {
            geral.appendChild(document.createTextNode("The full guide is in the "));
            const wiki = document.createElement("a");
            wiki.href = "/wiki/";
            wiki.textContent = "wiki";
            geral.appendChild(wiki);
            geral.appendChild(document.createTextNode(". The "));
            const termos = document.createElement("a");
            termos.href = "/termos";
            termos.textContent = "Terms of Use";
            geral.appendChild(termos);
            geral.appendChild(document.createTextNode(" are at /termos (in Portuguese). To reach the staff, use the profile "));
            const perfil = document.createElement("a");
            perfil.href = "/@Intimorato";
            perfil.textContent = "/@Intimorato";
            geral.appendChild(perfil);
            geral.appendChild(document.createTextNode(", the ADM tab, or the email "));
            const mail = document.createElement("a");
            mail.href = "mailto:adm@basedisso.com";
            mail.textContent = "adm@basedisso.com";
            geral.appendChild(mail);
            geral.appendChild(document.createTextNode("."));
        } else {
            geral.appendChild(document.createTextNode("O guia completo está na "));
            const wiki = document.createElement("a");
            wiki.href = "/wiki/";
            wiki.textContent = "wiki";
            geral.appendChild(wiki);
            geral.appendChild(document.createTextNode(". Os "));
            const termos = document.createElement("a");
            termos.href = "/termos";
            termos.textContent = "Termos de Uso";
            geral.appendChild(termos);
            geral.appendChild(document.createTextNode(" estão em /termos. Para falar com a administração, use o perfil "));
            const perfil = document.createElement("a");
            perfil.href = "/@Intimorato";
            perfil.textContent = "/@Intimorato";
            geral.appendChild(perfil);
            geral.appendChild(document.createTextNode(", a aba ADM ou o e-mail "));
            const mail = document.createElement("a");
            mail.href = "mailto:adm@basedisso.com";
            mail.textContent = "adm@basedisso.com";
            geral.appendChild(mail);
            geral.appendChild(document.createTextNode("."));
        }
        host.appendChild(geral);
        const ver = document.createElement("p");
        const verLink = document.createElement("a");
        verLink.href = "/wiki/";
        verLink.textContent = en ? "See the wiki" : "Ver na wiki";
        ver.appendChild(verLink);
        host.appendChild(ver);
    }

    function focusables(root) {
        return [...root.querySelectorAll('a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])')]
            .filter(function (el) { return el.offsetParent !== null || getComputedStyle(el).position === "fixed"; });
    }

    function openAjuda() {
        if (document.getElementById("bd-ajuda-dialog")) return;
        const overlay = document.createElement("div");
        overlay.className = "bd-ajuda-overlay";
        overlay.id = "bd-ajuda-dialog";
        const box = document.createElement("div");
        box.className = "bd-ajuda-box";
        box.setAttribute("role", "dialog");
        box.setAttribute("aria-modal", "true");
        box.setAttribute("aria-labelledby", "bd-ajuda-titulo");
        box.tabIndex = -1;
        const title = document.createElement("h2");
        title.id = "bd-ajuda-titulo";
        title.textContent = (window.BDI18n && BDI18n.lang && BDI18n.lang() === "en") ? "Help" : "Ajuda";
        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "bd-ajuda-fechar";
        closeBtn.setAttribute("aria-label", (window.BDI18n && BDI18n.lang && BDI18n.lang() === "en") ? "Close help" : "Fechar ajuda");
        closeBtn.textContent = "×";
        const body = document.createElement("div");
        body.className = "bd-ajuda-corpo";
        fillBody(body);
        box.appendChild(title);
        box.appendChild(closeBtn);
        box.appendChild(body);
        overlay.appendChild(box);
        document.body.appendChild(overlay);
        btn.setAttribute("aria-expanded", "true");

        function close() {
            if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
            document.removeEventListener("keydown", onKey, true);
            btn.setAttribute("aria-expanded", "false");
            try { btn.focus(); } catch (e) {}
        }
        function onKey(ev) {
            if (ev.key === "Escape") { ev.preventDefault(); close(); return; }
            if (ev.key !== "Tab") return;
            const list = focusables(box);
            if (!list.length) { ev.preventDefault(); return; }
            const first = list[0], last = list[list.length - 1];
            if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
            else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
        }
        closeBtn.addEventListener("click", close);
        overlay.addEventListener("click", function (ev) { if (ev.target === overlay) close(); });
        document.addEventListener("keydown", onKey, true);
        closeBtn.focus();
    }

    btn.addEventListener("click", function (ev) {
        ev.preventDefault();
        openAjuda();
    });
});
