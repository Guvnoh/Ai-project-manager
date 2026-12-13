-- Run this once on a fresh database BEFORE the first Prisma migration.
-- Neon supports pgvector; this enables it for the document_chunks.embedding column.
-- Applied via: npx prisma db execute --file prisma/extension.sql --schema prisma/schema.prisma
CREATE EXTENSION IF NOT EXISTS vector;
