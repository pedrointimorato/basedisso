-- Registros de acesso (IP + data/hora) com retenção de 6 meses (Marco Civil, art. 15).
-- Aplicar uma vez no D1 basedisso-comments.
-- A exclusão das linhas com mais de 180 dias é oportunista, no máximo uma vez por hora,
-- nas próprias escritas (via waitUntil). Não há Worker cron à parte.

CREATE TABLE IF NOT EXISTS access_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  ip TEXT NOT NULL,
  action TEXT NOT NULL,
  item_type TEXT,
  item_id TEXT,
  user_agent TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_access_logs_created ON access_logs (created_at);
CREATE INDEX IF NOT EXISTS idx_access_logs_user ON access_logs (user_id, created_at);
INSERT OR IGNORE INTO counters (name, value) VALUES ('access_log_purged', 0);
