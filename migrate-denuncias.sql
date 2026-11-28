-- MOR-50: denúncias. Quem denuncia (com ou sem conta) aponta um item e um motivo; só ADMs veem.
-- target_type: post | comment | profile_post | profile | profile_arte | profile_avatar | wiki
-- target_id: id (uuid) do item; nome de usuário minúsculo (profile*); slug (wiki).
-- community: slug da b/ do item (NULL = fora de /b/: só ADMs do site).
-- reporter_user_id / ip_hash / cookie_hash: nunca saem do servidor para o denunciado (nem para ADMs de b/).
CREATE TABLE IF NOT EXISTS denuncias (
  id TEXT PRIMARY KEY,
  target_type TEXT NOT NULL CHECK (target_type IN ('post','comment','profile_post','profile','profile_arte','profile_avatar','wiki')),
  target_id TEXT NOT NULL,
  community TEXT,
  reason TEXT NOT NULL CHECK (reason IN ('ilegal_menores','ameaca_assedio','discriminacao','dados_pessoais','nudez','spam_golpe','direitos_autorais','identidade','outro')),
  text TEXT,
  preview TEXT,
  reporter_user_id TEXT,
  ip_hash TEXT NOT NULL,
  cookie_hash TEXT,
  status TEXT NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta','resolvida','descartada')),
  resolution_note TEXT,
  action TEXT,
  resolved_by_id TEXT,
  resolved_by_name TEXT,
  resolved_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_denuncias_status ON denuncias (status, community, created_at);
CREATE INDEX IF NOT EXISTS idx_denuncias_target ON denuncias (target_type, target_id, status);
CREATE INDEX IF NOT EXISTS idx_denuncias_reporter ON denuncias (reporter_user_id);
-- Uma denúncia aberta por denunciante por item (conta; cookie; conexão só para quem não tem conta).
CREATE UNIQUE INDEX IF NOT EXISTS idx_denuncias_um_user ON denuncias (target_type, target_id, reporter_user_id) WHERE status = 'aberta' AND reporter_user_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_denuncias_um_cookie ON denuncias (target_type, target_id, cookie_hash) WHERE status = 'aberta' AND cookie_hash IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_denuncias_um_ip ON denuncias (target_type, target_id, ip_hash) WHERE status = 'aberta' AND reporter_user_id IS NULL;
