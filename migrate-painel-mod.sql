-- Painel de moderação por b/: rótulos (etiquetas) com multiplicador/bônus/anula/somente-mods,
-- lista de palavras proibidas, chaves de ativação e registro simples de ações.
-- Aplicar uma vez no D1 basedisso-comments. Se uma coluna já existir, pule esse ALTER.
-- Etiquetas e item_tags existentes continuam válidos: multiplicador 1, bônus 0, não anula, não é só de mods.

ALTER TABLE communities ADD COLUMN flairs_posts INTEGER NOT NULL DEFAULT 1;
ALTER TABLE communities ADD COLUMN flairs_comments INTEGER NOT NULL DEFAULT 1;

ALTER TABLE tags ADD COLUMN aura_mult REAL NOT NULL DEFAULT 1;
ALTER TABLE tags ADD COLUMN aura_bonus REAL NOT NULL DEFAULT 0;
ALTER TABLE tags ADD COLUMN anula INTEGER NOT NULL DEFAULT 0;
ALTER TABLE tags ADD COLUMN mod_only INTEGER NOT NULL DEFAULT 0;

ALTER TABLE item_tags ADD COLUMN aura_bonus_snap REAL NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS community_blacklist (
  id TEXT PRIMARY KEY,
  community_slug TEXT NOT NULL,
  phrase TEXT NOT NULL,
  created_by TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cbl_slug ON community_blacklist (community_slug, created_at);

CREATE TABLE IF NOT EXISTS community_mod_log (
  id TEXT PRIMARY KEY,
  community_slug TEXT NOT NULL,
  actor_id TEXT,
  actor_name TEXT,
  action TEXT NOT NULL,
  detail TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cmodlog_slug ON community_mod_log (community_slug, created_at);
