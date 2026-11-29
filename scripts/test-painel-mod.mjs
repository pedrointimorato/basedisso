import { combineFlairFactors } from "../functions/_lib/aura.js";
import { findForbidden, foldText } from "../functions/_lib/painel-mod.js";

function eq(name, a, b) {
  const as = JSON.stringify(a);
  const bs = JSON.stringify(b);
  if (as !== bs) {
    console.error("FAIL", name, "got", a, "expected", b);
    process.exitCode = 1;
  } else {
    console.log("ok", name);
  }
}

// lista proibida: acentos, maiúsculas, palavra inteira
eq("fold", foldText("PÃo De AÇúcar"), "pao de acucar");
eq("hit exact", findForbidden("isso é um meme", ["meme"]), "meme");
eq("hit accent case", findForbidden("Que Meme absurdo", ["meme"]), "meme");
eq("hit phrase", findForbidden("foi só uma brincadeira de mau gosto", ["brincadeira de mau gosto"]), "brincadeira de mau gosto");
eq("miss substring", findForbidden("fundamentalmente errado", ["menta"]), null);
eq("miss prefix", findForbidden("memes demais", ["meme"]), null);
eq("multi phrase first hit", findForbidden("texto com spam aqui", ["xyz", "spam"]), "spam");

// anula / multiplicador 0 zera ganhos, perdas e bônus
eq("sem etiquetas", combineFlairFactors([]), { mult: 1, bonus: 0, anula: false });
eq("mult 2 bonus 5", combineFlairFactors([{ aura_mult: 2, bonus: 5 }]), { mult: 2, bonus: 5, anula: false });
eq("produto 2*1.5 cap", combineFlairFactors([{ aura_mult: 2 }, { aura_mult: 1.5, bonus: 1 }]).mult, 3);
eq("anula checkbox", combineFlairFactors([{ aura_mult: 2, anula: 1, bonus: 10 }]), { mult: 0, bonus: 0, anula: true });
eq("mult 0 anula tudo", combineFlairFactors([{ aura_mult: 0, bonus: 8 }, { aura_mult: 2, bonus: -3 }]), { mult: 0, bonus: 0, anula: true });
eq("dois fatores um anula", combineFlairFactors([{ aura_mult: 1.2, bonus: 2 }, { aura_mult: 1, anula: true, bonus: 4 }]), { mult: 0, bonus: 0, anula: true });

if (process.exitCode) {
  console.error("test-painel-mod: houve falhas");
  process.exit(1);
}
console.log("test-painel-mod: ok");
