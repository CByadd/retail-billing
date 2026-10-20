-- Images live in the database so they survive hosts without a persistent disk (e.g. Render free tier).
CREATE TABLE images (
    name         VARCHAR(64) PRIMARY KEY,
    content_type VARCHAR(50) NOT NULL,
    data         BYTEA NOT NULL,
    created_at   TIMESTAMP WITH TIME ZONE NOT NULL
);
