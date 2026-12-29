-- Mural de matérias e vídeos da capa do Intêmore.
-- Aplicar uma vez no D1 basedisso-comments. Pode rodar de novo sem duplicar.

CREATE TABLE IF NOT EXISTS intemore_links (
  id TEXT PRIMARY KEY,
  url TEXT NOT NULL,
  titulo TEXT NOT NULL,
  fonte TEXT NOT NULL DEFAULT '',
  tipo TEXT NOT NULL DEFAULT 'materia',
  miniatura TEXT NOT NULL DEFAULT '',
  ordem INTEGER NOT NULL DEFAULT 0,
  criado_em TEXT NOT NULL
);
