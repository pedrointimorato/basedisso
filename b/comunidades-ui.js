(function () {
    
  function isEn() { return window.BDI18n && BDI18n.lang && BDI18n.lang() === "en"; }
  function tx(pt, en) { return isEn() ? en : pt; }
  function loc() { return (window.BDI18n && BDI18n.locale && BDI18n.locale()) || "pt-BR"; }
function bind(root) {
        root = root || document;
        // MOR-35: votos de verdade ficam em /votos.js (rodapé); aqui só o "salvar" local.
        root.querySelectorAll(".or-save").forEach((btn) => {
            if (btn.dataset.bound) return;
            btn.dataset.bound = "1";
            btn.addEventListener("click", () => {
                const on = btn.classList.toggle("is-on");
                btn.textContent = on ? "salvo" : tx("salvar", "save");
            });
        });
    }
    window.BDComunidadesUI = { bind: bind };
    document.addEventListener("DOMContentLoaded", () => bind(document));
})();
