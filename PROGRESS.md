# Project Progress — AI Project Operating System (Phase 1 MVP)

**Last updated:** 2026-12-14
**Current milestone:** M8 (Hardening & deliverables) **in progress**

This is the living progress tracker for the build. It is updated every time a milestone is reached.

---

## Status at a glance

| Area | State |
|---|---|
| Backend API (NestJS) | ✅ Running, feature modules M1–M6 |
| Database (Neon Postgres + pgvector) | ✅ Migrated, in sync |
| File storage | ✅ Local driver (S3/R2 driver ready via config) |
| AI ingestion | ✅ Extract → chunk → embed → pgvector (offline provider) |
| AI assistant (RAG) | ✅ Retrieval + citations + conversations (offline extractive mode) |
| AI generated outputs | ✅ Summary, WBS, activity/milestone/risk registers (editable) |
| Frontend (Next.js) | ✅ Dashboard wired: auth, overview, documents, assistant, outputs |
| Live UI verification | ✅ Seeded screenshots + full UI flow, desktop & mobile |
| Automated tests | ✅ 72 passing (59 API + 13 web) |
| Typecheck / lint / build | ✅ API + web ESLint; all typecheck/build pass |
| Security headers / CORS | ✅ Next headers, API Helmet, CORS locked to `WEB_ORIGIN` |
| Rate limiting | ✅ 120 req/min global; auth register/login 10/min |
| CI pipeline | ✅ Configured (GitHub Actions) |
| Docker / WSL | ⛔ Blocked on this machine (not required) |

---

## Environment & infrastructure decisions

- **Runtime:** Node.js 24, npm 11 (npm workspaces monorepo).
- **Database:** Neon (cloud Postgres, pgvector enabled). Chosen because Docker/WSL is broken on this Windows machine (Windows 11 Insider build 26300 is missing the `vmcompute`/`hns` Hyper-V services).
- **Env location:** `apps/api/.env` (backend working dir). Git-ignored.
- **File storage:** `STORAGE_DRIVER=local` (files under `apps/api/.storage/`, signed presigned URLs). Switch to `s3` for MinIO/R2/S3 with no code change.
- **Queue/Redis:** not available yet (Docker blocked); ingestion will use an in-process worker first, Redis later.
- **Deploy target:** TBD (AWS/Azure) — not started.

---

## Milestones

| ID | Milestone | Status | Notes |
|---|---|---|---|
| M1 | Foundations (auth, orgs, roles, tenancy) | ✅ Done | Register/login/refresh/me, orgs, memberships, tenant checks |
| M2 | Projects (CRUD, members, isolation) | ✅ Done | Create/edit/archive/restore, members, role checks, tested |
| M3 | Document management | ✅ Done | Presigned upload/download, categories, status lifecycle |
| M4 | AI ingestion pipeline | ✅ Done | Extract → chunk → embed → pgvector, offline provider |
| M5 | AI assistant (RAG + citations) | ✅ Done | Retrieval, citations, conversations, extractive fallback |
| M6 | AI generated outputs | ✅ Done | Summary, WBS, activity/milestone/risk registers (editable) |
| M7 | Dashboard (real data) | ✅ Done | Next.js app wired end-to-end; live UI E2E passes |
| M8 | Hardening & deliverables | 🟡 In progress | Web lint/tests, security headers, rate limits, and accessibility polish done; review/deploy/docs remain |

---

## Completed — details & verification

### M1 — Foundations ✅
- Monorepo (npm workspaces), CI workflow, `.env` template, optional `docker-compose`.
- Prisma schema: `users`, `organizations`, `memberships`, `projects`, `documents`, `document_chunks`, `conversations`, `messages`, `ai_outputs`.
- Auth: `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me` (bcrypt + JWT access/refresh).
- Organizations: `POST /organizations`, `GET /organizations`, `GET /organizations/:orgId/members` with role checks.
- Prisma service with `withTenant()` RLS helper; `rls.policies.sql` template.
- Health endpoint `GET /health`.
- **Verified:** live smoke test (register → me → create org).

### M2 — Projects ✅
- `ProjectMember` table + relations; RLS policy added.
- Endpoints: create/list/get/update/archive/restore, list/add/remove members.
- Access rules: viewers blocked from writes; archive/member management = admin/owner; cross-org access rejected by resolving project→org→membership.
- Auto-adds creator as project member.
- **Verified:** 9 unit tests incl. cross-org rejection + live smoke (create → list → get → members → archive).

### M3 — Document management ✅
- Storage abstraction (`StorageService`) with **local** and **S3** drivers; signed expiring presigned URLs (HMAC).
- `Document` schema additions: `DocumentCategory` enum, `PENDING` status, `category`, `version`, `uploadedById`.
- Endpoints: presign upload, complete, list (+ category filter), get, download-url, update (rename/categorize), delete.
- MIME allow-list + 50 MB size limit; storage keys namespaced by `org/project`.
- Migrations split to satisfy Postgres enum rule (new value must commit before use).
- **Verified:** 20/20 tests total; live E2E: `PENDING → PUT → UPLOADED → list=1 → filter=1 → download byte-exact → re-categorize → delete → 0`.

### M4 — AI ingestion pipeline ✅
- **Provider abstraction** (`EmbeddingService`): `OpenAIEmbeddingProvider` (1536-d) and a key-free `LocalEmbeddingProvider` (deterministic hashed vectors). Factory auto-selects OpenAI when `AI_PROVIDER=openai` **and** `OPENAI_API_KEY` is set, otherwise falls back to local — so the pipeline works with no key.
- **Text extraction** (`TextExtractorService`): PDF (`pdf-parse`), DOCX (`mammoth`), XLSX (`exceljs`), plain text. Legacy `.doc`/`.xls` and image OCR are rejected with a clear error for now.
- **Chunking** (`chunkText`): paragraph-aware, ~800 chars with 100-char overlap.
- **In-process worker** (`IngestionService`): auto-triggered on document `complete`; `UPLOADED → PROCESSING → INDEXED / FAILED`. Replaces prior chunks on reprocess.
- **Storage in pgvector:** chunks inserted via parameterized raw SQL (`$1::vector`) into `document_chunks.embedding` `vector(1536)`.
- Endpoints: `GET /documents/:documentId/chunks` (auth), `POST /documents/:documentId/reprocess` (member+).
- **Verified:** 28/28 tests; live E2E: upload `.txt` → auto `INDEXED` → 3 chunks stored → reprocess → 3 chunks → delete. `typecheck`/`lint`/`build` pass.

### M5 — AI assistant (RAG) ✅
- **Retrieval** (`RetrievalService`): embeds the question, then pgvector cosine search (`<=>`) over the project's chunks joined with documents; returns chunk + filename + similarity.
- **Chat abstraction** (`ChatService`): `OpenAIChatProvider` (chat completions) and `DisabledChatProvider`; auto-selected by the same `AI_PROVIDER`/`OPENAI_API_KEY` rule.
- **Grounded answers** (`AssistantService`): strict system prompt ("answer only from context", cite `[n]`, exact not-found sentence). With no key, produces a deterministic **extractive** answer from the top 3 chunks.
- **Offline quality fix:** local embeddings drop stopwords so unrelated questions score 0 → true "not found" instead of false excerpts.
- **Conversations:** `conversations` + `messages` persisted (role, content, citations JSON); private per user; follow-ups reuse a conversation.
- Endpoints: `POST /projects/:projectId/assistant/query`, `GET /projects/:projectId/conversations`, `GET|DELETE /conversations/:conversationId`.
- **Verified:** 44/44 tests; live E2E: index doc → ask grounded Q (sim 0.68, 3 citations) → 2 messages → follow-up (4) → list → unrelated Q returns not-found with 0 citations → delete conversation. `typecheck`/`lint`/`build` pass.

### M6 — AI generated outputs ✅
- **Grounded generation:** reuses `RetrievalService` with per-type queries to pull relevant chunks, then either calls the chat model or builds a deterministic scaffold.
- **Chat path:** strict "JSON only" prompt with a per-type schema hint; malformed/missing JSON falls back to the scaffold. Attaches retrieved `sources` (filename + snippet + similarity) to every output.
- **Offline path (no key):** structured editable drafts — Summary (text + key points), WBS (6-phase outline), Activity/Milestone/Risk registers (template rows with owners/dates/status fields).
- **Persistence:** `ai_outputs` rows (`type`, JSON `content`, `createdById`); new row per generation.
- **Endpoints:** `POST /projects/:projectId/outputs`, `GET /projects/:projectId/outputs?type=`, `GET|PATCH|DELETE /outputs/:outputId`. Writes require member+; viewers are read-only.
- **Verified:** 59/59 tests; live E2E: index doc → generate all 5 output types (scaffolds with 3 sources) → list (5) → type filter → edit persists → get → delete. `typecheck`/`lint`/`build` pass.

### M7 — Dashboard / frontend ✅
- **Stack:** Next.js 15 App Router + React 19 + Tailwind, CSS-variable design tokens, Inter + Space Grotesk via `next/font`, no component library.
- **Design sources:** `apps/web/PRODUCT.md` (product truth) and `apps/web/DESIGN.md` (visual spec/tokens/composition rules).
- **Shell:** authentication gate, sign-in/register, onboarding to create the first organization, organization/project switchers, responsive sidebar → mobile drawer, project creation, empty states.
- **Overview:** project hero, document/indexed/output/thread metrics, recent uploads, indexing status, generated outputs and recent conversations.
- **Documents:** presigned direct upload (drag/drop + file picker) with per-file progress, category tags, status polling (2.5s while processing), search/status/category filters, download, reprocess, delete.
- **Assistant:** per-user conversation list, thread creation/selection/deletion, grounded answers with expandable citations, extractive/local labeling, source counts, suggested questions.
- **Outputs:** generator tiles for all five types, draft library, type-specific editors (summary, WBS, activity/milestone/risk registers), save/regenerate/delete, unsaved-edit discard confirmation, disabled refresh while dirty.
- **Robustness:** toast system, token refresh on 401, session bootstrap, error states, write actions hidden/disabled by role, favicon.
- **Design polish:** title-led headers (no kickers above headings), hairline-separated rows, dot status indicators, no nested panels/colored left borders, contrast-corrected muted/teal/amber tokens, 40px mobile touch targets, reduced-motion support.
- **Verified:** `npm run typecheck` and `npm run build` clean (`/` 22.6 kB, 125 kB first load); design detector returns `[]`; live seeded screenshots at 1440px and 390px across login, overview, documents, assistant, outputs, toast and discard dialog; **full UI-only E2E passed** (fresh account → organization → project → upload → `INDEXED` → grounded answer with sources → generate summary → edit/save → overview) with **zero console errors**. API suite still 59/59.
- **Live-verification fixes:** Tailwind content now scans `lib/` (toast classes were missing), `Panel` uses `min-w-0` (390px overflow eliminated), moved document refresh into the register header, removed orphaned overview refresh, output subtitles use relative timestamps, mobile source badge hidden, hover-only thread delete fixed, dirty-output discard flow added, favicon added.

### M8 — Hardening & deliverables 🟡
- **Web tooling:** ESLint 9 flat config (`next/core-web-vitals` + `next/typescript`) now runs via `npm run lint`; fixed unused imports/destructures and a PostCSS config warning.
- **Web tests:** added Vitest; 13 tests cover byte/date/relative-time formatting, initials, slugs, and row IDs. Total suite is now 72 (59 API + 13 web).
- **HTTP hardening:** Next sends `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and COOP headers and hides `X-Powered-By`; API uses Helmet (CSP off for JSON, CORP cross-origin for signed downloads) and CORS now defaults to `http://localhost:3000` instead of reflecting any origin.
- **Rate limiting:** global throttler at 120 requests/minute per IP, with stricter limits on `auth/register` and `auth/login` (10/min) and `auth/refresh` (30/min); responses expose `X-RateLimit-*` headers.
- **Audit snapshot:** 34 advisories (27 moderate, 7 high, 0 critical). High items are tooling/build-time except `exceljs → unzipper`; details and deferred-major-upgrade rationale are in Known issues.
- **Accessibility polish:** axe-core (WCAG 2 A/AA) now reports zero violations on overview/outputs at desktop and mobile. Added `--signal-strong` so primary buttons and avatars meet 4.5:1, removed double-dimmed inactive nav, associated every `Field` label with its control, named icon-only Upload/Ask actions, and added a 44px toast dismiss. Dialogs and the mobile drawer now trap focus, focus the first control, lock background scroll, restore focus, and close on Escape; redundant modal/empty-state eyebrows removed.
- **Interaction polish:** drafts rail is sticky on desktop, hover styling is gated behind `hoverOnlyWhenSupported`, and the evidence pass confirms no horizontal overflow at 1440/1024/768/390.
- **Database resilience:** Prisma now warms the Neon connection at boot (5 attempts with backoff) and retries transient connection errors (P1001/P1002/P1017/P2024) up to twice at query level; P1017 retries reads only to avoid duplicate writes. This fixes the intermittent P1001 login failure after Neon idles.
- **Cookie auth:** access/refresh JWTs now live in `HttpOnly` cookies (access path `/api`, refresh path `/api/auth`, `Secure` in production). `COOKIE_SAME_SITE` defaults to `lax`; set it to `none` when the web app and API are on different sites (e.g. Netlify → Render default domains), which also forces `Secure`. Added `/auth/session`, cookie-based refresh/logout, removed web `localStorage` token storage and `Authorization` headers, and enforce the CORS allowlist on unsafe method origins. Web now restores a session by refreshing an expired access cookie.
- **Re-verified:** full UI-only E2E passes with headers + restricted CORS (upload, ingest, assistant, outputs); cookie auth verified in Edge (login → reload → access-cookie removal/refresh → logout) with zero console errors; 72 tests, lint/typecheck/build clean.

---

## What remains

### M8 — Hardening & deliverables (in progress)
- ✅ Add web lint + unit tests (done: ESLint 9, 13 Vitest tests).
- ✅ Add security headers and lock down CORS (done: Next headers + Helmet).
- ✅ Add baseline rate limiting (done: global + stricter auth limits).
- Move browser tokens out of `localStorage` (httpOnly cookies or equivalent) and add CSP/nonce support.
- Add API integration tests for auth/tenancy failure paths and a repeatable browser E2E suite.
- Enforce RLS with a dedicated DB role; document key rotation and backup/restore.
- Address or formally accept audit highs (Next 16/PostCSS, Prisma 7, exceljs/unzipper); add dependency review cadence.
- Deployment (IaC, CI/CD), monitoring/backups, and all deliverable docs (API, deployment, admin, user guides).
- Confirm ownership/IP clauses before handover.
- Optional product follow-ups: organization invite endpoint + member management UI, durable ingestion queue (Redis), shared team conversations.

---

## Current API surface

**Auth:** `POST /auth/register|login|refresh|logout`, `GET /auth/me`
**Organizations:** `POST /organizations`, `GET /organizations`, `GET /organizations/:orgId/members`
**Projects:** `POST /organizations/:orgId/projects`, `GET /organizations/:orgId/projects`, `GET|PATCH /projects/:projectId`, `POST /projects/:projectId/archive|restore`, `GET|POST /projects/:projectId/members`, `DELETE /projects/:projectId/members/:userId`
**Documents:** `POST /projects/:projectId/documents/presign`, `POST /projects/:projectId/documents/:documentId/complete`, `GET /projects/:projectId/documents`, `GET|PATCH|DELETE /documents/:documentId`, `GET /documents/:documentId/download-url`, `GET /documents/:documentId/chunks`, `POST /documents/:documentId/reprocess`
**Assistant:** `POST /projects/:projectId/assistant/query`, `GET /projects/:projectId/conversations`, `GET|DELETE /conversations/:conversationId`
**Outputs:** `POST /projects/:projectId/outputs`, `GET /projects/:projectId/outputs` (+`?type=`), `GET|PATCH|DELETE /outputs/:outputId`
**Storage (signed):** `PUT /storage/upload`, `GET /storage/download`
**Health:** `GET /health`

---

## Test & verification commands

```bash
npm run typecheck     # all workspaces
npm run lint          # API + web ESLint (shared no-op)
npm run test          # 72 tests (59 API + 13 web)
npm run build         # api + web
```

---

## Decisions log

- **NestJS + TypeScript** backend (one language, DI, modular) — chosen over FastAPI.
- **Next.js** frontend.
- **Postgres + pgvector** for relational + vector in one DB.
- **Neon cloud DB** instead of local Docker (WSL broken on this machine).
- **Storage driver abstraction** (local now, S3 later) — avoids Docker/MinIO dependency.
- **Embedding provider abstraction** with a key-free deterministic fallback so ingestion/tests run offline; swap to OpenAI via env only.
- **Chat provider abstraction** with a deterministic extractive fallback (no key needed) and OpenAI generation when configured.
- **Generated outputs fallback:** per-type JSON schema prompts with automatic scaffold fallback; every output stores grounded `sources` and a `generatedBy` flag.
- **In-process ingestion worker** now; move to a durable queue (Redis) when available.
- **Migrations split** for enum value ordering (Postgres constraint).
- **Next.js App Router + Tailwind with CSS-variable tokens** for a dense, consistent ops UI; `PRODUCT.md`/`DESIGN.md` are the product/visual source of truth.
- **Bearer tokens in browser storage + refresh-on-401** for the MVP; revisit httpOnly cookies and CSP during hardening.
- **Polling (2.5s while processing)** for document status instead of SSE/websockets; simple and reliable for MVP volumes.
- **Unsaved-edit protection** via confirm dialogs before regenerating outputs or switching drafts.

---

## Known issues / notes

- ⛔ **Docker/WSL unusable** on this Windows build (missing `vmcompute`/`hns`). Not blocking: DB is cloud, storage is local.
- 🟡 **RLS not enforced yet** — services check membership; the DB-level RLS policies need a dedicated non-owner DB role (defense-in-depth, planned in M8).
- 🟡 **No Redis/queue yet** — ingestion runs in-process (fire-and-forget). A crash mid-ingest leaves a doc in `PROCESSING`; use `POST /documents/:id/reprocess`. Durable queue planned.
- 🟡 **Offline embeddings are lexical, not semantic** — set `OPENAI_API_KEY` (and keep `AI_PROVIDER=openai`) then reprocess docs for real quality. Changing the local embedding algorithm also requires reprocessing.
- 🟡 **Offline answers are extractive** — without a chat key the assistant returns verbatim top excerpts (with citations), not generated prose. Set a key for conversational answers; if the chat call fails it falls back to extractive.
- 🟡 **Offline outputs are scaffolds** — registers/WBS use sensible templates plus grounded sources; set a chat key for document-specific structured content (`generatedBy` flips to `openai`).
- 🟡 **Conversations are private per user** — other project members cannot see them (revisit for team-shared history).
- ⚠️ **Neon cold starts:** append `&connect_timeout=30&pool_timeout=45` to `DATABASE_URL`; do **not** use `channel_binding=require` (causes Prisma `P1001`). The API warms the connection at boot and retries transient errors, so the first request after idle may pause briefly but should not 500.
- 🟡 **Legacy formats & OCR not supported yet** — `.doc`/`.xls` and images fail ingestion with a clear error.
- 🟡 **Auth cookies are `HttpOnly`** with refresh-on-401 and a session bootstrap; `COOKIE_SAME_SITE` defaults to `lax` and must be `none` for cross-site Netlify/Render default domains (`Secure` is then forced). Browsers that block third-party cookies require custom subdomains. No CSP/nonce yet, and RLS still needs a dedicated non-owner DB role.
- 🟡 **Document status is polled every 2.5s** while anything is pending; no realtime push.
- 🟡 **No organization invite endpoint**, so member-management UI is omitted; project member APIs exist for existing org users.
- 🟡 **Long assistant questions/titles truncate** in the conversation list and mobile selector; full text appears in the thread.
- ⚠️ **Audit: 34 advisories (7 high, 0 critical).** High items: Prisma 6.19 `@prisma/config` (deepmerge-ts/effect; dev/build-time, fix needs Prisma 7 major), Next 15's bundled PostCSS 8.4.31 (build-time, fix needs Next 16 major), and `exceljs → unzipper` (runtime parser is in-memory and uploads require auth + 50 MB cap, but upgrade/replace when fixed). Remaining moderates are mainly dev tooling (Jest/glob/minimatch) and uuid via exceljs. Re-audit before deploy.
- 🟡 **Browser E2E is not yet in CI** — the Playwright flow is run locally against Neon + local servers; add a seeded, repeatable suite in M8.
- ℹ️ Local files live in `apps/api/.storage/` (git-ignored).

---

## How to run

```bash
npm install
npm run prisma:migrate      # from apps/api (or root script)
npm run dev:api             # http://localhost:4000/api/health
npm run dev:web             # http://localhost:3000
```

---

## Update convention

When a milestone completes, update this file:
1. Bump **Last updated** and **Current milestone**.
2. Flip the milestone's status in the table.
3. Add/expand its **Completed — details & verification** section.
4. Remove it from **What remains**.
5. Append an entry to the **Changelog** below.

---

## Changelog

- **2026-12-14 - Cross-site cookie option.** Added `COOKIE_SAME_SITE` (default `lax`, `none` forces `Secure`) so deployments on separate sites such as `*.netlify.app` → `*.onrender.com` can send auth cookies. Verified CORS/login against the deployed API; custom subdomains remain the stricter option because some browsers block third-party cookies.
- **2026-12-14 - HttpOnly cookie auth.** Moved browser sessions out of `localStorage`: login/register/refresh now set `HttpOnly`, `SameSite=Lax` access and refresh cookies (`Secure` in production), `/auth/session` bootstraps without a 401 for logged-out visitors, and logout clears both cookies. Added an origin allowlist check for unsafe methods and a web refresh flow for an expired access cookie. Verified login → reload → refresh → logout in Edge with no auth keys in storage and zero console errors; 72 tests, lint/typecheck/build clean.
- **2026-12-14 - Neon connection resilience.** Added a startup database warm-up with backoff and query-level retries for transient Prisma connection errors (P1001/P1002/P1017/P2024), fixing intermittent P1001 failures on the first login after Neon idles. Retried writes only for connection-refused/timeout codes; P1017 retries reads only. API build/lint/59 tests pass; demo login verified end-to-end.
- **2026-12-14 - Accessibility & interaction polish.** Ran an evidence pass (axe-core at 1440/390, focus traces, overflow checks) and fixed the observed issues: added --signal-strong for AA-contrast primary actions, removed double-dimmed inactive nav, associated all field labels, named icon-only actions, and added a focus-trapped/scroll-locked dialog and drawer with Escape and focus restore. Removed fluff eyebrows, made the drafts rail sticky, gated hover styles, and enlarged the toast dismiss target. Zero axe violations, no overflow at 1440/1024/768/390, full UI E2E re-passed with zero console errors; lint/typecheck/72 tests/build clean.
- **2026-12-13 — M8 hardening started.** Web now has ESLint 9 (flat config) and Vitest (13 tests, 72 total); added Next.js security headers, Helmet on the API, restricted CORS to `WEB_ORIGIN` (default localhost), and IP rate limiting (global + stricter auth routes). Reviewed `npm audit` (34 advisories, 7 high; tooling/build-time except exceljs/unzipper) and documented mitigations/deferred major upgrades. Full UI E2E re-passed with headers, CORS, and throttling in place.
- **2026-12-13 — M7 Dashboard complete.** Next.js 15 app wired end-to-end: auth + onboarding, organization/project workspace, overview metrics, document upload/status/filters/actions, grounded assistant with citations and conversations, and five editable output types. Added `PRODUCT.md`/`DESIGN.md`, responsive 1440/390 layouts, toast system, dirty-output discard guard, and favicon. Live verification caught and fixed missing Tailwind `lib/` scan (invisible toast), mobile overflow, low-contrast tokens, and small touch targets. Full UI-only E2E passed (register → org → project → upload → index → ask → generate → edit/save) with zero console errors; build clean at 125 kB first load; 59 API tests still pass.
- **2026-12-13 — M6 AI outputs complete.** Grounded generation for Summary, WBS, Activity/Milestone/Risk registers; JSON-schema chat prompts with automatic scaffold fallback; editable JSON content persisted in `ai_outputs`; generate/list/filter/get/patch/delete endpoints with member+ write access. 59 tests; live E2E generated all five types, filtered, edited, and deleted.
- **2026-12-13 — M5 RAG assistant complete.** pgvector cosine retrieval, chat provider abstraction with extractive offline fallback, grounded answers with `[n]` citations and strict not-found behavior, per-user conversations/messages persisted, list/get/delete endpoints. Stopword-aware local embeddings fix false positives. 44 tests; live E2E verified grounded Q&A, follow-up, listing, not-found, and delete.
- **2026-12-13 — M4 Ingestion complete.** Provider abstraction (OpenAI + key-free local fallback), PDF/DOCX/XLSX/text extraction, paragraph-aware chunking, in-process worker on document complete (`PROCESSING → INDEXED/FAILED`), pgvector inserts, chunks/reprocess endpoints. 28 tests; live E2E indexed a `.txt` into 3 chunks and reprocessed. Fixed Neon connectivity (`channel_binding` + cold-start timeouts).
- **2026-12-13 — M3 Documents complete.** Added storage abstraction (local + S3), document upload/download via presigned URLs, categories, status lifecycle, delete; split migrations for enum ordering. 20 tests passing; live E2E verified.
- **Earlier — M2 Projects complete.** Project CRUD, archive/restore, members, role checks, workspace isolation; 9 tests.
- **Earlier — M1 Foundations complete.** Monorepo, CI, auth (JWT + bcrypt), organizations, roles, tenancy; health endpoint; Neon DB connected and migrated.
