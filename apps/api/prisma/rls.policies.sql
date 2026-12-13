-- ===========================================================================
-- Row-Level Security policies for tenant-scoped tables.
--
-- This file is a TEMPLATE and is NOT applied automatically by Prisma migrate.
-- Apply it once your application connects as a dedicated, non-owner DB role
-- (table owners bypass RLS unless FORCE is set).
--
-- Usage (replace the role name):
--   psql "$DATABASE_URL" -f prisma/rls.policies.sql
--
-- The application must set the tenant per request, e.g. inside a transaction:
--   SELECT set_config('app.current_tenant', '<orgId>', true);
-- which is what PrismaService.withTenant() does.
-- ===========================================================================

-- Enable pgvector (needed for the document_chunks.embedding column).
CREATE EXTENSION IF NOT EXISTS vector;

-- Example dedicated application role (create outside migrations):
--   CREATE ROLE aipm_app LOGIN PASSWORD '...' NOINHERIT;
--   GRANT USAGE ON SCHEMA public TO aipm_app;
--   GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO aipm_app;

ALTER TABLE "projects"         ENABLE ROW LEVEL SECURITY;
ALTER TABLE "project_members"  ENABLE ROW LEVEL SECURITY;
ALTER TABLE "documents"        ENABLE ROW LEVEL SECURITY;
ALTER TABLE "document_chunks"  ENABLE ROW LEVEL SECURITY;
ALTER TABLE "conversations"    ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ai_outputs"       ENABLE ROW LEVEL SECURITY;

ALTER TABLE "projects"         FORCE ROW LEVEL SECURITY;
ALTER TABLE "project_members"  FORCE ROW LEVEL SECURITY;
ALTER TABLE "documents"        FORCE ROW LEVEL SECURITY;
ALTER TABLE "document_chunks"  FORCE ROW LEVEL SECURITY;
ALTER TABLE "conversations"    FORCE ROW LEVEL SECURITY;
ALTER TABLE "ai_outputs"       FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON "projects"
  USING ("orgId" = current_setting('app.current_tenant', true)::uuid)
  WITH CHECK ("orgId" = current_setting('app.current_tenant', true)::uuid);

CREATE POLICY tenant_isolation ON "project_members"
  USING ("orgId" = current_setting('app.current_tenant', true)::uuid)
  WITH CHECK ("orgId" = current_setting('app.current_tenant', true)::uuid);

CREATE POLICY tenant_isolation ON "documents"
  USING ("orgId" = current_setting('app.current_tenant', true)::uuid)
  WITH CHECK ("orgId" = current_setting('app.current_tenant', true)::uuid);

CREATE POLICY tenant_isolation ON "document_chunks"
  USING ("orgId" = current_setting('app.current_tenant', true)::uuid)
  WITH CHECK ("orgId" = current_setting('app.current_tenant', true)::uuid);

CREATE POLICY tenant_isolation ON "conversations"
  USING ("orgId" = current_setting('app.current_tenant', true)::uuid)
  WITH CHECK ("orgId" = current_setting('app.current_tenant', true)::uuid);

CREATE POLICY tenant_isolation ON "ai_outputs"
  USING ("orgId" = current_setting('app.current_tenant', true)::uuid)
  WITH CHECK ("orgId" = current_setting('app.current_tenant', true)::uuid);
