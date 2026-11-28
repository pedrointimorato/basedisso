-- MOR-47: ADMs podem trancar páginas da wiki para que editores autorizados não as editem.
-- Aplicar uma vez no D1 basedisso-comments. Sem IF NOT EXISTS de coluna: conferir PRAGMA table_info antes.
ALTER TABLE wiki_paginas ADD COLUMN trancada INTEGER NOT NULL DEFAULT 0;
ALTER TABLE wiki_paginas ADD COLUMN trancada_por TEXT;
ALTER TABLE wiki_paginas ADD COLUMN trancada_por_nome TEXT;
ALTER TABLE wiki_paginas ADD COLUMN trancada_em TEXT;
