-- MOR-49: o criador da enquete decide se quem não tem conta também vota.
-- Default 0 = só com conta (comportamento de sempre). Enquetes já existentes ficam iguais.
ALTER TABLE polls ADD COLUMN permite_anon INTEGER NOT NULL DEFAULT 0;
ALTER TABLE poll_votes ADD COLUMN cookie_id TEXT;
ALTER TABLE poll_votes ADD COLUMN ip_hash TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_poll_votes_cookie ON poll_votes(post_id, cookie_id) WHERE cookie_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_poll_votes_anon_ip ON poll_votes(post_id, ip_hash) WHERE ip_hash IS NOT NULL;
