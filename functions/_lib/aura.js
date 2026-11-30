// Aura (reputação visível) e ordem do feed.
//
// Fórmulas (constantes fixas; mudar quebra o histórico dos pesos já gravados):
//
//   peso(aura) = min(3, 1 + log10(1 + max(aura, 0)) / 2)
//     conta nova (aura 0) → peso 1; peso nunca é negativo nem menor que 1; teto 3.
//     Exemplos: aura 9 → 1,5; 99 → 2; 999 → 2,5; 9999+ → 3.
//
//   contribuição de um voto: value × peso_gravado    (value é +1 ou −1)
//   contribuição de uma nota 1–5 (não negativa):
//     max(0, (estrelas − 2) × 0,5) × peso_gravado
//     1★ e 2★ → 0; 3★ → 0,5·p; 4★ → 1·p; 5★ → 1,5·p
//
//   aura(usuário) = Σ votos recebidos × item_mult
//                 + Σ contribuições das notas × item_mult
//                 + Σ bônus fotografados das etiquetas ainda aplicadas
//                 − 3 × N,  onde N é o número de itens distintos (tipo, id)
//                   com denúncia no estado resolvida (acatado pela ADM)
//                   contra conteúdo daquela conta.
//
//   item_mult = produto dos multiplicadores das etiquetas do item, limitado a [0, 5].
//     Sem etiquetas → 1. Se alguma etiqueta tem multiplicador 0 ou a caixa
//     «anula pontuação», item_mult = 0 e o item não contribui em votos, notas
//     nem bônus (ganhos e perdas). O bônus de cada etiqueta é fotografado
//     em item_tags.aura_bonus_snap na hora em que é aplicada; se a etiqueta
//     sai, o bônus sai. Multiplicador 0..5 (padrão 1); bônus −25..25 (padrão 0).
//   Votos e notas da própria pessoa não entram. Enquetes (poll_votes) não entram.
//   Postagens/comentários anônimos creditam a conta real (user_id ou anon_by),
//   mas a aura não é exibida na linha de autor anônimo.
//
//   Aura coletiva do perfil /@anônimo (computeAnonAura): a mesma fórmula,
//   aplicada ao conjunto de postagens e comentários publicados como >>anônimo
//   (user_id nulo e anon_by preenchido, ou nome anônimo / vazio). Votos e
//   notas de quem é o autor real (anon_by) não entram. Essa aura é só
//   exibida no perfil coletivo: não é guardada em users, não pesa votos e
//   não tira o crédito da conta real de quem postou com a caixinha. Itens
//   feitos sem conta (sem anon_by) só entram nesta soma coletiva.
//
//   Peso é uma fotografia no momento do voto/nota (coluna weight). Ganhos
//   posteriores de aura do votante não recalculam votos antigos — evita
//   loop de realimentação. Recálculo periódico (recomputeUserAura /
//   recomputeAllAuras) refaz a soma a partir dessas fotografias, sem
//   atualizar os pesos. Auras são guardadas com 2 casas decimais.
//
//   Feed "Em alta":  hot = pontuação_ponderada / (horas_de_idade + 2)^1,6
//     pontuação_ponderada = Σ (value × weight) dos votos da postagem
//     gravidade 1,6; tempo em horas; deslocamento 2 h (estilo Hacker News).
//   Feed "Melhores": pontuação_ponderada (desempate: nº de comentários, data),
//     com recorte opcional de período (7d | 30d | tudo; padrão 30d).
//   Feed "Novos": created_at descendente.
//   Nas b/, postagens fixadas continuam no topo.

import { anonItemWhere } from "./anonimo.js";

export const AURA_WEIGHT_K = 2;
export const AURA_WEIGHT_CAP = 3;
export const STAR_NEUTRAL = 2;
export const STAR_STEP = 0.5;
export const DENUNCIA_PENALTY = 3;
export const HOT_GRAVITY = 1.6;
export const HOT_OFFSET_HOURS = 2;
export const MELHORES_DEFAULT_PERIODO = "30d";
export const PERIODOS = { "7d": 7, "30d": 30, tudo: null };

export function voteWeight(aura) {
  const a = Math.max(0, Number(aura) || 0);
  const w = 1 + Math.log10(1 + a) / AURA_WEIGHT_K;
  if (!Number.isFinite(w) || w < 1) return 1;
  return Math.min(AURA_WEIGHT_CAP, Math.round(w * 10000) / 10000);
}

export function starContribution(stars, weight = 1) {
  const s = Number(stars);
  if (!Number.isInteger(s) || s < 1 || s > 5) return 0;
  const base = Math.max(0, (s - STAR_NEUTRAL) * STAR_STEP);
  const w = Math.max(0, Number(weight) || 0);
  return Math.round(base * w * 10000) / 10000;
}

export function voteContribution(value, weight = 1) {
  const v = Number(value);
  if (v !== 1 && v !== -1) return 0;
  const w = Math.max(0, Number(weight) || 0);
  return v * w;
}

export function hotScore(weightedScore, createdAt, now = Date.now()) {
  const t = Date.parse(createdAt);
  const hours = Number.isFinite(t) ? Math.max(0, (now - t) / 3600000) : 0;
  const den = Math.pow(hours + HOT_OFFSET_HOURS, HOT_GRAVITY);
  return den > 0 ? Number(weightedScore || 0) / den : 0;
}

export function roundAura(n) {
  const x = Number(n);
  if (!Number.isFinite(x)) return 0;
  return Math.round(x * 100) / 100;
}

export function displayAura(n) {
  const x = Math.round(Number(n) || 0);
  return Number.isFinite(x) ? x : 0;
}

export function normalizePeriodo(raw, sort) {
  if (sort && sort !== "melhores") return null;
  const s = String(raw || "").trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(PERIODOS, s)) return s;
  return MELHORES_DEFAULT_PERIODO;
}

export function periodoSinceIso(periodo, now = new Date()) {
  const days = PERIODOS[periodo];
  if (days == null) return null;
  return new Date(now.getTime() - days * 86400000).toISOString();
}

export async function voterWeight(db, userId) {
  if (!db || !userId) return 1;
  try {
    const r = await db.prepare("SELECT aura FROM users WHERE id = ?").bind(userId).first();
    return voteWeight(r && r.aura);
  } catch {
    return 1;
  }
}

export async function itemAuthorId(db, tipo, id) {
  if (!db || !id) return null;
  if (tipo === "post") {
    const r = await db.prepare("SELECT user_id, anon_by FROM posts WHERE id = ?").bind(id).first();
    return (r && (r.user_id || r.anon_by)) || null;
  }
  if (tipo === "comment") {
    const r = await db.prepare("SELECT user_id, anon_by FROM comments WHERE id = ?").bind(id).first();
    return (r && (r.user_id || r.anon_by)) || null;
  }
  return null;
}

async function adjustAura(db, userId, delta) {
  if (!db || !userId) return;
  const d = roundAura(delta);
  if (!d) return;
  await db.prepare("UPDATE users SET aura = ROUND(aura + ?, 2) WHERE id = ?").bind(d, userId).run();
}


export const AURA_MULT_MIN = 0;
export const AURA_MULT_MAX = 5;
export const AURA_BONUS_MIN = -25;
export const AURA_BONUS_MAX = 25;
export const AURA_MULT_COMBINED_CAP = 5;

export function combineFlairFactors(rows) {
  if (!rows || !rows.length) return { mult: 1, bonus: 0, anula: false };
  let mult = 1;
  let bonus = 0;
  let anula = false;
  for (const r of rows) {
    const rawM = Number(r.aura_mult);
    const mm = Number.isFinite(rawM) ? Math.min(AURA_MULT_MAX, Math.max(AURA_MULT_MIN, rawM)) : 1;
    if (r.anula || mm === 0) anula = true;
    mult *= mm;
    bonus += Number(r.bonus != null ? r.bonus : r.aura_bonus_snap != null ? r.aura_bonus_snap : r.aura_bonus) || 0;
  }
  if (anula) return { mult: 0, bonus: 0, anula: true };
  const capped = Math.min(AURA_MULT_COMBINED_CAP, Math.max(AURA_MULT_MIN, Math.round(mult * 10000) / 10000));
  return { mult: capped, bonus: roundAura(bonus), anula: false };
}

export async function itemAuraFactor(db, tipo, id) {
  if (!db || !tipo || !id) return { mult: 1, bonus: 0, anula: false };
  try {
    const { results } = await db.prepare(
      `SELECT t.aura_mult, t.anula, COALESCE(it.aura_bonus_snap, t.aura_bonus, 0) AS bonus
         FROM item_tags it JOIN tags t ON t.id = it.tag_id
        WHERE it.item_type = ? AND it.item_id = ?`
    ).bind(tipo, id).all();
    return combineFlairFactors(results || []);
  } catch {
    return { mult: 1, bonus: 0, anula: false };
  }
}

export async function factorsForItems(db, pairs) {
  const out = new Map();
  const list = (pairs || []).filter((x) => x && x.tipo && x.id);
  for (const p of list) out.set(p.tipo + ":" + p.id, { mult: 1, bonus: 0, anula: false });
  if (!db || !list.length) return out;
  const types = {};
  for (const p of list) {
    if (!types[p.tipo]) types[p.tipo] = [];
    types[p.tipo].push(p.id);
  }
  try {
    for (const [tipo, ids] of Object.entries(types)) {
      const { results } = await db.prepare(
        `SELECT it.item_id, t.aura_mult, t.anula, COALESCE(it.aura_bonus_snap, t.aura_bonus, 0) AS bonus
           FROM item_tags it JOIN tags t ON t.id = it.tag_id
          WHERE it.item_type = ?1 AND it.item_id IN (SELECT value FROM json_each(?2))`
      ).bind(tipo, JSON.stringify([...new Set(ids)])).all();
      const byItem = {};
      for (const r of results || []) {
        if (!byItem[r.item_id]) byItem[r.item_id] = [];
        byItem[r.item_id].push(r);
      }
      for (const id of new Set(ids)) out.set(tipo + ":" + id, combineFlairFactors(byItem[id] || []));
    }
  } catch { /* colunas ainda não existem */ }
  return out;
}

export async function applyVoteChange(db, { voterId, authorId, oldValue, oldWeight, newValue, newWeight, tipo, id }) {
  if (!authorId || authorId === voterId) return;
  const fac = (tipo && id) ? await itemAuraFactor(db, tipo, id) : { mult: 1 };
  const before = oldValue ? voteContribution(oldValue, oldWeight) * fac.mult : 0;
  const after = newValue ? voteContribution(newValue, newWeight) * fac.mult : 0;
  await adjustAura(db, authorId, after - before);
}

export async function applyRatingChange(db, { voterId, authorId, oldStars, oldWeight, newStars, newWeight, tipo, id }) {
  if (!authorId || authorId === voterId) return;
  const fac = (tipo && id) ? await itemAuraFactor(db, tipo, id) : { mult: 1 };
  const before = oldStars ? starContribution(oldStars, oldWeight) * fac.mult : 0;
  const after = newStars ? starContribution(newStars, newWeight) * fac.mult : 0;
  await adjustAura(db, authorId, after - before);
}

const AUTHOR_SQL = "COALESCE(p.user_id, p.anon_by, c.user_id, c.anon_by)";


// Aura visível no perfil coletivo >>anônimo. Não grava em users e não altera
// a aura das contas reais (ver comentário no topo deste arquivo).
export async function computeAnonAura(db) {
  if (!db) return 0;
  const postW = anonItemWhere("p");
  const commW = anonItemWhere("c");
  try {
    const [v, r, d, items] = await db.batch([
      db.prepare(
        `SELECT v.item_type, v.item_id, v.value, COALESCE(v.weight, 1) AS weight
           FROM votes v
           LEFT JOIN posts p ON v.item_type = 'post' AND p.id = v.item_id
           LEFT JOIN comments c ON v.item_type = 'comment' AND c.id = v.item_id
          WHERE (
            (v.item_type = 'post' AND ${postW})
            OR (v.item_type = 'comment' AND ${commW})
          )
          AND (COALESCE(p.anon_by, c.anon_by) IS NULL OR v.user_id != COALESCE(p.anon_by, c.anon_by))`
      ),
      db.prepare(
        `SELECT r.item_type, r.item_id, r.stars, COALESCE(r.weight, 1) AS weight
           FROM ratings r
           LEFT JOIN posts p ON r.item_type = 'post' AND p.id = r.item_id
           LEFT JOIN comments c ON r.item_type = 'comment' AND c.id = r.item_id
          WHERE (
            (r.item_type = 'post' AND ${postW})
            OR (r.item_type = 'comment' AND ${commW})
          )
          AND (COALESCE(p.anon_by, c.anon_by) IS NULL OR r.user_id != COALESCE(p.anon_by, c.anon_by))`
      ),
      db.prepare(
        `SELECT COUNT(*) AS n FROM (
           SELECT d.target_type, d.target_id FROM denuncias d
            WHERE d.status = 'resolvida' AND (
              (d.target_type = 'post' AND d.target_id IN (SELECT id FROM posts p WHERE ${postW}))
              OR (d.target_type = 'comment' AND d.target_id IN (SELECT id FROM comments c WHERE ${commW}))
            )
            GROUP BY d.target_type, d.target_id
         )`
      ),
      db.prepare(
        `SELECT 'post' AS item_type, id FROM posts p WHERE ${postW}
         UNION ALL
         SELECT 'comment', id FROM comments c WHERE ${commW}`
      ),
    ]);
    const voteRows = (v && v.results) || [];
    const rateRows = (r && r.results) || [];
    const itemRows = (items && items.results) || [];
    const pairs = [];
    const seen = new Set();
    for (const row of [...voteRows, ...rateRows, ...itemRows]) {
      const tipo = row.item_type, id = row.item_id || row.id;
      if (!tipo || !id) continue;
      const k = tipo + ":" + id;
      if (seen.has(k)) continue;
      seen.add(k);
      pairs.push({ tipo, id });
    }
    const fac = await factorsForItems(db, pairs);
    let votes = 0;
    for (const row of voteRows) {
      const f = fac.get(row.item_type + ":" + row.item_id) || { mult: 1 };
      votes += voteContribution(row.value, row.weight) * f.mult;
    }
    let stars = 0;
    for (const row of rateRows) {
      const f = fac.get(row.item_type + ":" + row.item_id) || { mult: 1 };
      stars += starContribution(row.stars, row.weight) * f.mult;
    }
    let bonus = 0;
    for (const p of pairs) {
      const f = fac.get(p.tipo + ":" + p.id) || { bonus: 0 };
      bonus += Number(f.bonus) || 0;
    }
    const n = Number((d.results && d.results[0] && d.results[0].n) || (d && d.n) || 0);
    return roundAura(votes + stars + bonus - DENUNCIA_PENALTY * n);
  } catch {
    return 0;
  }
}

export async function recomputeUserAura(db, userId) {
  if (!db || !userId) return 0;
  const [v, r, d, items] = await db.batch([
    db.prepare(
      `SELECT v.item_type, v.item_id, v.value, COALESCE(v.weight, 1) AS weight
         FROM votes v
         LEFT JOIN posts p ON v.item_type = 'post' AND p.id = v.item_id
         LEFT JOIN comments c ON v.item_type = 'comment' AND c.id = v.item_id
        WHERE v.user_id != ?1 AND ${AUTHOR_SQL} = ?1`
    ).bind(userId),
    db.prepare(
      `SELECT r.item_type, r.item_id, r.stars, COALESCE(r.weight, 1) AS weight
         FROM ratings r
         LEFT JOIN posts p ON r.item_type = 'post' AND p.id = r.item_id
         LEFT JOIN comments c ON r.item_type = 'comment' AND c.id = r.item_id
        WHERE r.user_id != ?1 AND ${AUTHOR_SQL} = ?1`
    ).bind(userId),
    db.prepare(
      `SELECT COUNT(*) AS n FROM (
         SELECT d.target_type, d.target_id FROM denuncias d
          WHERE d.status = 'resolvida' AND (
            (d.target_type = 'post' AND d.target_id IN (SELECT id FROM posts WHERE user_id = ?1 OR anon_by = ?1))
            OR (d.target_type = 'comment' AND d.target_id IN (SELECT id FROM comments WHERE user_id = ?1 OR anon_by = ?1))
            OR (d.target_type = 'profile_post' AND d.target_id IN (SELECT id FROM profile_posts WHERE user_id = ?1))
            OR (d.target_type IN ('profile', 'profile_arte', 'profile_avatar')
                AND lower(d.target_id) IN (SELECT username_lc FROM users WHERE id = ?1))
          )
          GROUP BY d.target_type, d.target_id
       )`
    ).bind(userId),
    db.prepare(
      `SELECT 'post' AS item_type, id FROM posts WHERE user_id = ?1 OR anon_by = ?1
       UNION ALL
       SELECT 'comment', id FROM comments WHERE user_id = ?1 OR anon_by = ?1`
    ).bind(userId),
  ]);
  const voteRows = (v && v.results) || [];
  const rateRows = (r && r.results) || [];
  const itemRows = (items && items.results) || [];
  const pairs = [];
  const seen = new Set();
  for (const row of [...voteRows, ...rateRows, ...itemRows]) {
    const tipo = row.item_type, id = row.item_id || row.id;
    if (!tipo || !id) continue;
    const k = tipo + ":" + id;
    if (seen.has(k)) continue;
    seen.add(k);
    pairs.push({ tipo, id });
  }
  const fac = await factorsForItems(db, pairs);
  let votes = 0;
  for (const row of voteRows) {
    const f = fac.get(row.item_type + ":" + row.item_id) || { mult: 1 };
    votes += voteContribution(row.value, row.weight) * f.mult;
  }
  let stars = 0;
  for (const row of rateRows) {
    const f = fac.get(row.item_type + ":" + row.item_id) || { mult: 1 };
    stars += starContribution(row.stars, row.weight) * f.mult;
  }
  let bonus = 0;
  for (const p of pairs) {
    const f = fac.get(p.tipo + ":" + p.id) || { bonus: 0 };
    bonus += Number(f.bonus) || 0;
  }
  const n = Number((d.results && d.results[0] && d.results[0].n) || (d && d.n) || 0);
  const aura = roundAura(votes + stars + bonus - DENUNCIA_PENALTY * n);
  await db.prepare("UPDATE users SET aura = ? WHERE id = ?").bind(aura, userId).run();
  return aura;
}

// Recalcula a aura de todos a partir dos pesos já gravados (não atualiza pesos).
export async function recomputeUsersAura(db, ids) {
  const list = [...new Set((ids || []).filter(Boolean))];
  let n = 0;
  for (const id of list) {
    await recomputeUserAura(db, id);
    n += 1;
  }
  return n;
}

export async function recomputeAllAuras(db) {
  if (!db) return 0;
  const { results } = await db.prepare("SELECT id FROM users").all();
  let n = 0;
  for (const u of results || []) {
    await recomputeUserAura(db, u.id);
    n += 1;
  }
  return n;
}

export async function syncAuraForTargetAuthor(db, tipo, id) {
  const authorId = await denunciaAuthorId(db, tipo, id);
  if (authorId) await recomputeUserAura(db, authorId);
}

async function denunciaAuthorId(db, tipo, id) {
  if (!db || !tipo || !id) return null;
  if (tipo === "post" || tipo === "comment") return itemAuthorId(db, tipo, id);
  if (tipo === "profile_post") {
    const r = await db.prepare("SELECT user_id FROM profile_posts WHERE id = ?").bind(id).first();
    return (r && r.user_id) || null;
  }
  if (tipo === "profile" || tipo === "profile_arte" || tipo === "profile_avatar") {
    const key = String(id).replace(/^(>>|@)/, "").toLowerCase();
    const r = await db.prepare("SELECT id FROM users WHERE username_lc = ?").bind(key).first();
    return (r && r.id) || null;
  }
  return null;
}

export const WEIGHTED_SCORE_SQL =
  `(SELECT COALESCE(SUM(v.value * COALESCE(v.weight, 1)), 0) FROM votes v WHERE v.item_type = 'post' AND v.item_id = p.id)`;

export function sortByHot(rows, { pin = false, limit, now = Date.now() } = {}) {
  const list = Array.isArray(rows) ? rows.slice() : [];
  const pinned = pin ? list.filter((r) => r.pinned_at) : [];
  const rest = pin ? list.filter((r) => !r.pinned_at) : list;
  rest.sort((a, b) => {
    const hb = hotScore(b.weighted_score, b.created_at, now);
    const ha = hotScore(a.weighted_score, a.created_at, now);
    if (hb !== ha) return hb - ha;
    return Date.parse(b.created_at || 0) - Date.parse(a.created_at || 0);
  });
  const out = pin ? pinned.concat(rest) : rest;
  const cap = Number(limit);
  return Number.isFinite(cap) && cap > 0 ? out.slice(0, cap) : out;
}
