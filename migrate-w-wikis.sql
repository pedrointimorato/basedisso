-- Wikis avulsas em /w/<slug>, criadas na página /w por ADMs do site.
-- Aditivo; não altera a wiki do site nem as wikis das b/.
CREATE TABLE IF NOT EXISTS w_wikis (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  created_by TEXT,
  created_by_nome TEXT
);
CREATE TABLE IF NOT EXISTS w_wiki_paginas (
  wiki_slug TEXT NOT NULL,
  slug TEXT NOT NULL,
  titulo TEXT NOT NULL,
  nav TEXT NOT NULL,
  grupo TEXT NOT NULL,
  resumo TEXT NOT NULL DEFAULT '',
  ordem INTEGER NOT NULL DEFAULT 0,
  corpo TEXT NOT NULL,
  oculta INTEGER NOT NULL DEFAULT 0,
  trancada INTEGER NOT NULL DEFAULT 0,
  trancada_por TEXT,
  trancada_por_nome TEXT,
  trancada_em TEXT,
  rev_id TEXT NOT NULL,
  criado_em TEXT NOT NULL,
  atualizado_em TEXT NOT NULL,
  PRIMARY KEY (wiki_slug, slug)
);
CREATE INDEX IF NOT EXISTS idx_wwiki_paginas_wiki ON w_wiki_paginas(wiki_slug, ordem, slug);
CREATE TABLE IF NOT EXISTS w_wiki_revisoes (
  id TEXT PRIMARY KEY,
  wiki_slug TEXT NOT NULL,
  slug TEXT NOT NULL,
  tipo TEXT NOT NULL,
  titulo TEXT NOT NULL,
  nav TEXT NOT NULL,
  grupo TEXT NOT NULL,
  resumo TEXT NOT NULL DEFAULT '',
  ordem INTEGER NOT NULL DEFAULT 0,
  corpo TEXT NOT NULL,
  autor_id TEXT,
  autor_nome TEXT NOT NULL,
  resumo_edicao TEXT NOT NULL DEFAULT '',
  criado_em TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_wwiki_rev_wiki ON w_wiki_revisoes(wiki_slug, slug, criado_em);
