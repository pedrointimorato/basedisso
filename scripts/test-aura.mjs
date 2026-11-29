import {
  voteWeight, starContribution, voteContribution, hotScore, displayAura, roundAura,
  AURA_WEIGHT_K, AURA_WEIGHT_CAP, DENUNCIA_PENALTY, HOT_GRAVITY, HOT_OFFSET_HOURS,
  normalizePeriodo, periodoSinceIso,
} from "../functions/_lib/aura.js";

let failed = 0;
function eq(name, got, want, eps = 1e-9) {
  const ok = typeof want === "number" ? Math.abs(got - want) <= eps : got === want;
  if (!ok) { failed++; console.error("FAIL", name, "got", got, "want", want); }
  else console.log("ok", name, got);
}

eq("new account weight", voteWeight(0), 1);
eq("null aura weight", voteWeight(null), 1);
eq("negative aura weight", voteWeight(-20), 1);
eq("aura 9", voteWeight(9), 1.5);
eq("aura 99", voteWeight(99), 2);
eq("aura 999", voteWeight(999), 2.5);
eq("cap", voteWeight(99999) <= AURA_WEIGHT_CAP, true);
eq("cap value", voteWeight(10 ** (AURA_WEIGHT_K * (AURA_WEIGHT_CAP - 1)) * 10 - 1) <= AURA_WEIGHT_CAP, true);
eq("no negative weight", voteWeight(-100), 1);
eq("star 1", starContribution(1, 2), 0);
eq("star 2", starContribution(2, 2), 0);
eq("star 3", starContribution(3, 1), 0.5);
eq("star 4", starContribution(4, 1), 1);
eq("star 5", starContribution(5, 1), 1.5);
eq("star 5 weighted", starContribution(5, 2), 3);
eq("star invalid", starContribution(0, 1), 0);
eq("up vote", voteContribution(1, 1.5), 1.5);
eq("down vote", voteContribution(-1, 2), -2);
eq("display round", displayAura(12.4), 12);
eq("display round up", displayAura(12.5), 13);
eq("round 2dp", roundAura(1.239), 1.24);
eq("periodo default", normalizePeriodo("", "melhores"), "30d");
eq("periodo ignored", normalizePeriodo("7d", "alta"), null);
eq("hot at t0", hotScore(8, new Date().toISOString()), 8 / (2 ** HOT_GRAVITY), 1e-9);
eq("hot older smaller", hotScore(8, new Date(Date.now() - 10 * 3600000).toISOString()) < hotScore(8, new Date().toISOString()), true);
eq("penalty const", DENUNCIA_PENALTY, 3);
eq("k", AURA_WEIGHT_K, 2);
const since = periodoSinceIso("7d", new Date("2026-11-29T12:00:00.000Z"));
eq("since 7d", since, new Date("2026-11-22T12:00:00.000Z").toISOString());

if (failed) { console.error(failed, "failed"); process.exit(1); }
console.log("all tests passed");
