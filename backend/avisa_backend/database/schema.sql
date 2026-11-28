CREATE TABLE IF NOT EXISTS usuario (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    nome        TEXT NOT NULL,
    email       TEXT NOT NULL UNIQUE,
    senha_hash  TEXT,                -- NULL em conta criada pelo Google
    cpf_hmac    TEXT UNIQUE,         -- nunca o CPF em texto
    google_sub  TEXT UNIQUE,
    papel       TEXT NOT NULL DEFAULT 'cidadao' CHECK (papel IN ('cidadao', 'secretaria'))
);

CREATE TABLE IF NOT EXISTS sessao (
    token_hash  TEXT PRIMARY KEY,
    usuario_id  INTEGER NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
    expira_em   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS bairro (
    nome  TEXT PRIMARY KEY,
    lat   REAL NOT NULL,
    lon   REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS chuva_mensal (
    mes       TEXT PRIMARY KEY,      -- AAAA-MM
    chuva_mm  INTEGER NOT NULL,
    dias      INTEGER NOT NULL,
    prevista  INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS relato (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id    INTEGER REFERENCES usuario(id),   -- NULL na base simulada
    protocolo     TEXT UNIQUE,
    categoria     TEXT NOT NULL CHECK (categoria IN ('buraco', 'descarte_irregular', 'esgoto', 'desmatamento')),
    nivel         INTEGER CHECK (nivel BETWEEN 1 AND 3),
    confianca     REAL,
    status        TEXT NOT NULL CHECK (status IN ('aguardando', 'confirmado', 'em_atendimento', 'resolvido', 'rejeitado')),
    validado_por  TEXT CHECK (validado_por IN ('ia', 'vizinhos')),
    confirmacoes  INTEGER NOT NULL DEFAULT 0,
    bairro        TEXT REFERENCES bairro(nome),
    lat           REAL,
    lon           REAL,
    motivo        TEXT,
    foto          TEXT,                             -- caminho local do arquivo
    data          TEXT NOT NULL,                    -- AAAA-MM-DD
    chuva_mm_7d   INTEGER,
    resolvido_em  TEXT
);

CREATE INDEX IF NOT EXISTS ix_relato_status ON relato(status);
CREATE INDEX IF NOT EXISTS ix_relato_usuario ON relato(usuario_id);

CREATE TABLE IF NOT EXISTS confirmacao (
    relato_id   INTEGER NOT NULL REFERENCES relato(id) ON DELETE CASCADE,
    usuario_id  INTEGER NOT NULL REFERENCES usuario(id),
    foto        TEXT,
    data        TEXT NOT NULL,
    PRIMARY KEY (relato_id, usuario_id)             -- ninguém confirma duas vezes
);
