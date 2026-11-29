-- Aceite dos Termos de Uso: data e versão (2.0). Colunas aditivas; contas antigas ficam nulas.
ALTER TABLE users ADD COLUMN terms_accepted_at TEXT;
ALTER TABLE users ADD COLUMN terms_version TEXT;
