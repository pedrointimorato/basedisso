-- Edições publicadas do Intêmore.
-- Aplicar uma vez no D1 basedisso-comments. Pode rodar de novo sem duplicar.

CREATE TABLE IF NOT EXISTS intemore_edicoes (
  numero INTEGER PRIMARY KEY,
  titulo TEXT NOT NULL,
  data_edicao TEXT NOT NULL,
  html TEXT NOT NULL,
  json TEXT NOT NULL,
  publicado_em TEXT NOT NULL,
  atualizado_em TEXT NOT NULL
);
