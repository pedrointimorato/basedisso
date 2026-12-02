-- MOR-38 extensão: mídia nas wikis (vários arquivos por página).
-- item_type passa a aceitar 'wiki'. item_id da mídia wiki é o próprio id do arquivo
-- (a restrição UNIQUE (item_type, item_id) continua válida com um arquivo por id).
-- scope guarda a página: wiki:<slug> | bwiki:<comunidade>:<slug> | wwiki:<wiki>:<slug>.
-- Aplicar uma vez em bancos que já têm a tabela media (schema.sql novo já inclui 'wiki').

CREATE TABLE IF NOT EXISTS media__wiki_mig (
  id TEXT PRIMARY KEY,
  item_type TEXT CHECK (item_type IS NULL OR item_type IN ('post', 'comment', 'perfil', 'wiki')),
  item_id TEXT,
  scope TEXT,
  r2_key TEXT NOT NULL UNIQUE,
  thumb_key TEXT NOT NULL UNIQUE,
  mime TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  thumb_bytes INTEGER NOT NULL DEFAULT 0,
  width INTEGER,
  height INTEGER,
  duration REAL,
  original_name TEXT NOT NULL,
  uploader_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  attached_at TEXT,
  UNIQUE (item_type, item_id)
);

INSERT INTO media__wiki_mig (
  id, item_type, item_id, scope, r2_key, thumb_key, mime, size_bytes, thumb_bytes,
  width, height, duration, original_name, uploader_id, created_at, attached_at
)
SELECT
  id, item_type, item_id, scope, r2_key, thumb_key, mime, size_bytes, thumb_bytes,
  width, height, duration, original_name, uploader_id, created_at, attached_at
FROM media;

DROP TABLE media;
ALTER TABLE media__wiki_mig RENAME TO media;
CREATE INDEX IF NOT EXISTS idx_media_uploader ON media (uploader_id, created_at);
CREATE INDEX IF NOT EXISTS idx_media_item ON media (item_type, item_id);
CREATE INDEX IF NOT EXISTS idx_media_scope ON media (scope);
