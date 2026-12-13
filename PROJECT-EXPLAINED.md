# The Project, Explained Simply

*A plain-language guide for someone coming from Android and web development.*

---

## 1. The one-sentence version

We are building a website where a project team can **upload their project documents** (PDFs, Word files, spreadsheets, images), and an **AI reads them** so it can **answer questions using only those documents** and **generate drafts** like project summaries, work breakdown structures (WBS), risk registers, and so on.

Think of it as **"ChatGPT, but locked inside a company's project folder, and it shows its sources."**

---

## 2. The big picture (and why it's called an "Operating System")

A normal project management app (Asana, MS Project) stores **structured data**: tasks, dates, dependencies — you type it in by hand.

This product starts from the opposite end: project knowledge already lives inside **documents** (contracts, reports, schedules, drawings, emails exported to PDF). The platform's job is to **read those documents, understand them, and turn them into structured, useful project intelligence**.

```
 Documents  ──►  AI reads & understands  ──►  Answers + generated registers
 (messy)          (extract, index)             (clean, editable)
```

The "Operating System" phrasing just means: **it's a base platform** that later gets more modules bolted on (cost, procurement, BIM, Primavera integration, mobile apps…). Phase 1 only builds the **foundation (MVP)**.

---

## 3. Coming from Android: how the pieces map to what you know

If you've built an Android app, you probably had:

- An **app UI** (Activities/Compose screens)
- A **backend/API** (Retrofit calls to a server)
- A **database** (Room / SQLite)
- **Auth** (Firebase Auth or tokens)
- **File uploads** (to some cloud storage)

This project is exactly that shape, but the "app" is a **web app** and the "backend" is bigger because the AI work lives there.

| Concept you know (Android) | In this project |
|---|---|
| Jetpack Compose / XML screens | **Next.js (React)** web frontend |
| Retrofit + REST API | A **REST API** built with **NestJS** |
| Room (SQLite ORM) | **Prisma ORM** over **PostgreSQL** |
| Hilt / Dagger (dependency injection) | **NestJS Dependency Injection** (built in) |
| Firebase Auth token | **JWT** access + refresh tokens |
| Internal storage / cloud bucket | **S3-compatible object storage** (MinIO locally) |
| WorkManager (background jobs) | **Redis + a job queue** (for slow document processing) |
| Room migrations | **Prisma migrations** |

**Key idea:** the frontend (Next.js) and the backend (NestJS) are **two separate programs** that talk over HTTP/JSON — just like your Android app talking to its API. The frontend never touches the database directly.

---

## 4. The tech stack, and *why* each part exists

You don't need to memorize this, but here's what each tool does in plain terms.

### Frontend — Next.js + React + Tailwind
- **Next.js** is a framework around **React** (a UI library). If you know web dev, this is familiar territory. It gives us routing, server-side rendering (fast first load), and a good developer experience.
- **Tailwind** is a styling system where you write utility classes (`p-4`, `text-sm`) instead of separate CSS files. Fast to build consistent UIs.
- It's **responsive**, so it works on phones too — no separate Android app needed for the MVP.

### Backend — NestJS (TypeScript)
- A **backend framework** for Node.js. If Android made you think in layers (UI → ViewModel → Repository → DataSource), NestJS pushes a similar clean structure: **modules → controllers → services → data access**.
- It has **dependency injection** built in (like Hilt/Dagger). Instead of `new SomeService()`, you declare dependencies and the framework wires them.
- Why TypeScript? So the **frontend and backend share one language**, and the backend has strong types (like Kotlin's type safety).

### Database — PostgreSQL + pgvector
- **PostgreSQL** ("Postgres") is a serious relational database — the server equivalent of Room/SQLite, but built for many users, backups, security, and scale.
- **pgvector** is a Postgres extension that lets us store **vectors** (lists of numbers) and search them by **similarity**. This is how the AI finds the most relevant document chunks. (More on this in Section 6.)

### ORM — Prisma
- **Prisma** is the "Room of the backend." You define your tables in a schema file, and Prisma generates type-safe code to read/write them.
- Instead of hand-writing SQL, you write `prisma.user.findUnique(...)` and get compile-time checking — much like Room's `@Query` DAOs but even more type-safe.

### Storage — S3 / MinIO
- Uploaded files (PDFs, images, etc.) are **not** stored in the database. They go into **object storage** (like a cloud bucket).
- **MinIO** is a local, self-hosted bucket that behaves like **AWS S3**. Same code works locally and in the cloud.

### Cache & queue — Redis
- **Redis** is a super-fast in-memory store. We use it for **background job queues**.
- Why? Reading and indexing a 200-page PDF can take 30+ seconds. You don't make the user wait on an HTTP request for that. Instead: the upload returns immediately, a **worker** processes the file in the background, and the UI shows "Processing…" then "Done." (Same mental model as WorkManager jobs.)

### AI — provider-agnostic LLM + embeddings
- The "AI" is a **Large Language Model (LLM)** like OpenAI's models.
- We hide the provider behind our own layer, so we can **swap vendors** (OpenAI, Azure OpenAI, Anthropic) without rewriting features. No lock-in.

### Auth — JWT
- **JWT (JSON Web Token)** is a signed token the client holds after login. It's the same idea as a Firebase ID token: send it in the `Authorization` header, the server verifies it and knows who you are.
- We issue a short-lived **access token** and a longer-lived **refresh token**.

---

## 5. How a single request flows (follow the pizza order)

This mirrors an Android app calling its API.

```
[Next.js browser]
   │  1. POST /api/auth/login  { email, password }
   ▼
[NestJS API]
   │  2. AuthService checks password (bcrypt hash compare)
   │  3. Signs a JWT, returns { accessToken, refreshToken }
   ▼
[Browser stores token]
   │  4. Later: GET /api/organizations  (Authorization: Bearer <token>)
   ▼
[NestJS API]
   │  5. JwtStrategy verifies token → loads the user
   │  6. Controller → Service → Prisma → PostgreSQL
   ▼
[Response JSON] → [UI renders]
```

**The guard** (like an Android interceptor) checks the token on protected routes before your controller code runs.

---

## 6. The AI part, explained without hype

This is the heart of the product. Here's the plain-English version.

### Step 1 — Extraction
When a document is uploaded, we pull the **text** out of it:
- PDF → text (and **OCR** if it's a scanned image)
- Word → text
- Excel → rows/values
- Images → OCR text

### Step 2 — Chunking
A whole document is too big for an LLM to look at each time. So we **cut it into small pieces** ("chunks"), like paragraphs or sections.

### Step 3 — Embeddings
Each chunk is turned into a **vector** — a long list of numbers that captures its *meaning*. Think of it as **GPS coordinates for meaning**: similar text lands close together.

> Android analogy: it's like a feature vector from an ML model. You don't read the numbers; you just use distance to find "similar" things.

### Step 4 — Store in pgvector
The vectors are stored in Postgres (via pgvector) alongside the chunk text, with metadata like **which project** and **which document** they came from.

### Step 5 — Retrieval (the "R" in RAG)
When a user asks *"What risks are identified?"*:
1. Convert the question into a vector too.
2. Ask pgvector: **"Give me the chunks whose vectors are closest to this question's vector, but only from THIS project."**
3. Take the top few matching chunks.

### Step 6 — Generation (the "G" in RAG)
Send the LLM a prompt roughly like:

> *"Here are excerpts from the project's documents: [chunks]. Using ONLY these, answer the question. Cite the source document. If the answer isn't here, say so."*

This pattern is called **RAG (Retrieval-Augmented Generation)**.

```
Question ─► embed ─► search project's chunks ─► top matches ─► LLM (with sources) ─► answer + citations
```

**Why this matters:** It's how we make the AI answer from **the client's own documents only**, instead of making things up from general internet knowledge. And every answer can point back to the exact document — building trust.

### Step 7 — Generated outputs
For things like a **Project Summary**, **WBS**, or **Risk Register**, we run a similar retrieve-then-generate prompt asking the LLM to produce a structured draft. Crucially, these are **editable drafts**, saved in the database — the human is always in control.

---

## 7. Multi-tenancy: many companies, one app

The platform is **multi-tenant**: many organizations use the same running system, and **they must never see each other's data**.

Two layers of protection:

1. **Membership checks in code** — every time you touch a project, the service verifies your user is a member of that organization with the right role (`OWNER`, `ADMIN`, `MEMBER`, `VIEWER`).
2. **Row-Level Security (RLS) in Postgres** — a database-level rule that says, essentially, *"rows tagged with organization X are only visible when the current request is acting for organization X."* Even if a bug let a query slip through, the database refuses to return other tenants' rows.

> Android analogy: it's like **Firebase security rules**, but enforced *inside the database itself*, on every row.

The app sets the current tenant at the start of each request/transaction (that's what `PrismaService.withTenant()` does), and RLS filters everything automatically.

---

## 8. The data model (the tables)

Here's the relational shape (Prisma models → Postgres tables):

```
User ─────< Membership >───── Organization
                                  │
                                  └──< Project ──┬──< Document ──< DocumentChunk (embedding)
                                                 ├──< Conversation ──< Message
                                                 └──< AiOutput
```

| Table | What it holds |
|---|---|
| **users** | Account: email, hashed password, name, verified flag |
| **organizations** | A company/team (tenant) |
| **memberships** | Join table: which user belongs to which org, with a **role** |
| **projects** | A workspace belonging to an org (active/archived) |
| **documents** | Uploaded files: filename, type, size, storage key, processing status |
| **document_chunks** | Pieces of extracted text + their **vector embedding** |
| **conversations / messages** | Chat threads and each Q&A turn (with citations) |
| **ai_outputs** | Saved generated drafts (summary, WBS, registers) |

Relations use `onDelete: Cascade` — delete an organization and its projects/documents go with it (like Room's foreign-key cascade).

---

## 9. The code layout (where things live)

```
/
├── package.json            # root: npm workspaces + shared scripts
├── docker-compose.yml      # runs Postgres+pgvector, Redis, MinIO locally
├── .env.example            # copy to .env; secrets & config live here
├── .github/workflows/ci.yml# runs typecheck/lint/test/build on every PR
│
├── apps/
│   ├── api/                # THE BACKEND (NestJS)
│   │   ├── prisma/
│   │   │   ├── schema.prisma      # all tables defined here
│   │   │   └── rls.policies.sql   # tenant isolation rules
│   │   └── src/
│   │       ├── main.ts            # app bootstrap (CORS, validation, port)
│   │       ├── app.module.ts      # wires all modules together
│   │       ├── prisma/            # database client + withTenant() helper
│   │       ├── auth/              # register/login/refresh/me, JWT, guards
│   │       ├── users/             # user lookups + creation
│   │       └── organizations/     # orgs, members, roles, tenancy checks
│   │
│   └── web/                # THE FRONTEND (Next.js)
│       ├── app/
│       │   ├── layout.tsx         # root HTML shell
│       │   ├── page.tsx           # dashboard placeholder
│       │   └── globals.css        # Tailwind entry
│       └── lib/api.ts             # helper to call the backend
│
└── packages/
    └── shared/             # TS types shared between web and api
```

**A module in NestJS** (e.g. `auth/`) typically has:
- `*.module.ts` — declares what the module provides
- `*.controller.ts` — handles HTTP routes (like a Retrofit service definition, but server-side)
- `*.service.ts` — the actual logic (like your Repository/UseCase)
- `dto/` — Data Transfer Objects: classes describing valid request bodies (validation like Android form validation)

---

## 10. What's built so far vs. what's next

**Already scaffolded and passing build/tests:**
- Monorepo, CI, docker-compose, env template
- Database schema (all the tables above)
- Auth: register, login, refresh, `me` (bcrypt + JWT)
- Organizations: create, list, list members, role-checked tenancy
- **Projects: create/edit/archive/restore, project members, workspace isolation (tested)**
- **Documents: presigned upload/download, categories, status lifecycle, delete (local storage driver; S3 driver via config)**
- Prisma service with the `withTenant()` RLS helper
- Next.js dashboard shell + API helper
- Health endpoint for smoke-testing

**Next milestones (the actual features):**
1. **Ingestion pipeline** — background worker: extract → chunk → embed → store
2. **AI Assistant** — RAG Q&A with citations
3. **AI Outputs** — editable generated registers
4. **Dashboard** — real data, not placeholders
5. **Hardening** — tests, security review, docs, deploy

---

## 11. How to run it locally

The database is a **free cloud Postgres (Neon)** with pgvector, so you do **not** need Docker for it. The backend reads its env from **`apps/api/.env`** (that's the backend's working directory).

```bash
# 1. Install dependencies (from repo root)
npm install

# 2. Environment (already created for this project)
#    apps/api/.env holds DATABASE_URL (Neon), JWT secrets, etc.
#    On a fresh machine: copy .env.example -> apps/api/.env and fill it in.

# 3. Enable pgvector + create the tables (one-time)
#    (run from apps/api)
npm run prisma:migrate

# 4. Start the backend  → http://localhost:4000/api/health
npm run dev:api

# 5. Start the frontend → http://localhost:3000   (in another terminal)
npm run dev:web
```

**Try the API quickly:**
```bash
curl -X POST http://localhost:4000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"me@example.com","password":"password123","fullName":"Me"}'
```
You'll get back `{ accessToken, refreshToken }`. Use the token as `Authorization: Bearer <accessToken>` on protected routes like `GET /api/organizations`.

> Note: Postgres is cloud-hosted (Neon), so Docker is not required for the database. Docker/WSL is only relevant if you later want Redis and MinIO locally — and it's currently blocked on this machine by a broken Hyper-V component on the Windows Insider build. Redis isn't needed yet; file storage for Stage 3 will use a free S3-compatible host (e.g. Cloudflare R2).

---

## 12. Gotchas worth knowing early

- **Never commit `.env`** — it holds secrets. Only `.env.example` is committed.
- **Tenant isolation is a security requirement, not a nice-to-have.** Every new feature that reads/writes data must respect `orgId`.
- **RLS needs a dedicated DB role.** Table owners bypass RLS by default; this is a "defense in depth" layer to wire up properly (see `rls.policies.sql`).
- **AI is fallible.** The design principle is *"answer only from documents, always cite, say 'not found' when unsure."* Treat all AI output as **editable drafts**.
- **Slow work goes to the queue.** Never block an HTTP request on OCR/embedding; it belongs in a background worker.
- **Costs scale with usage.** LLM calls and embedding cost money — expect usage limits and monitoring.

---

## 13. Mini glossary

| Term | Plain meaning |
|---|---|
| **MVP** | Minimum Viable Product — the smallest useful version |
| **Tenant** | One customer organization sharing the platform |
| **RAG** | Retrieval-Augmented Generation — give the LLM the relevant document excerpts before it answers |
| **Embedding / vector** | Numbers representing meaning; used to find similar text |
| **Chunk** | A small slice of a document used for search |
| **LLM** | Large Language Model (the "AI") |
| **ORM** | Object-Relational Mapper — type-safe database access (Prisma ≈ Room) |
| **JWT** | Signed token proving who you are |
| **RLS** | Row-Level Security — database rules that hide other tenants' rows |
| **Presigned URL** | A temporary, signed upload/download link for object storage |
| **Monorepo** | One repository holding multiple apps/packages |
| **Modular monolith** | One deployable backend organized into clean modules (not microservices yet) |
| **DTO** | Data Transfer Object — the validated shape of a request body |

---

*If you remember only one thing: **the frontend talks to the backend over HTTP; the backend stores structured data in Postgres and files in object storage; and the AI answers questions by first finding the relevant chunks of the project's own documents, then answering with citations.***
