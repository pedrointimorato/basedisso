-- Aura (reputação) e peso fotografado dos votos e das notas.
-- Aplicar uma vez no D1 basedisso-comments. Se uma coluna já existir, pule esse ALTER.
-- Depois rode recomputeAllAuras (functions/_lib/aura.js) para preencher users.aura
-- a partir dos votos, notas e denúncias resolvidas já existentes.
-- Pesos históricos ficam em 1 (conta nova): não há retroação do peso atual
-- sobre votos antigos. Postagens e comentários em si não são alterados.

ALTER TABLE users ADD COLUMN aura REAL NOT NULL DEFAULT 0;
ALTER TABLE votes ADD COLUMN weight REAL NOT NULL DEFAULT 1;
ALTER TABLE ratings ADD COLUMN weight REAL NOT NULL DEFAULT 1;
