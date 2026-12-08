-- b/rf: postagens novas do r/reclamacoesfuteis entram como postagens normais da b/rf,
-- enviadas pelo app Devvit "subdados" (gatilhos PostSubmit / PostDelete / ModAction) para /api/reddit/rf-webhook.
-- Só ACRESCENTA uma tabela nova. Não apaga nem altera nada que já existe.

-- Uma linha por postagem do Reddit importada. reddit_id (ex.: "t3_1abc2de") é único: cada postagem entra uma vez só,
-- mesmo que o Reddit entregue o mesmo gatilho mais de uma vez.
CREATE TABLE IF NOT EXISTS reddit_imports (
  reddit_id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL UNIQUE,
  subreddit TEXT NOT NULL,
  reddit_author TEXT,
  permalink TEXT NOT NULL,
  image_url TEXT,
  reddit_created_at TEXT,
  imported_at TEXT NOT NULL,
  -- 'ativo' | 'removido' (removida/apagada no Reddit: a postagem daqui fica oculta)
  status TEXT NOT NULL DEFAULT 'ativo',
  status_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_reddit_imports_sub ON reddit_imports (subreddit, imported_at);
