-- MOR-58: wiki própria de cada b/. Aditivo; não altera a wiki do site nem dados existentes.
CREATE TABLE IF NOT EXISTS community_wikis (
  community_slug TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  created_by TEXT,
  created_by_nome TEXT
);
CREATE TABLE IF NOT EXISTS community_wiki_paginas (
  community_slug TEXT NOT NULL,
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
  PRIMARY KEY (community_slug, slug)
);
CREATE INDEX IF NOT EXISTS idx_bwiki_paginas_comm ON community_wiki_paginas(community_slug, ordem, slug);
CREATE TABLE IF NOT EXISTS community_wiki_revisoes (
  id TEXT PRIMARY KEY,
  community_slug TEXT NOT NULL,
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
CREATE INDEX IF NOT EXISTS idx_bwiki_rev_comm ON community_wiki_revisoes(community_slug, slug, criado_em);
