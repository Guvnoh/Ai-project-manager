# Cost Rundown & Timeline — AI Project Operating System

**Prepared:** 2026-12-14
**Currency:** Nigerian Naira (₦)
**Scope:** Phase 1 MVP + full platform (all future modules)
**Team model:** **Two-person senior team** (a founder/lead-engineer model)

> Figures are planning estimates for a two-person Nigerian-based team, priced to market in 2026. They are ranges, not quotes. Final pricing depends on confirmed scope, team location, and AI/hosting model.

---

## 0. Basis of estimate

| Input | Assumption used |
|---|---|
| Exchange rate | **₦1,600 = $1 USD** (planning rate; ±10% swings the totals) |
| Working month | 4.33 weeks |
| Team | **2 senior engineers** (1 Tech Lead / Full-Stack, 1 AI / Full-Stack) |
| Design & QA | Absorbed by the two engineers + occasional freelance help |
| Delivery model | Fixed-price per milestone (rates include overhead + margin) |
| Team location | Nigeria (Lagos/Abuja blended rates) |
| AI provider | OpenAI / Azure OpenAI (usage billed separately, pass-through) |

### Two-person rate card (loaded, ₦/month)

| Role | Allocation | Low | High |
|---|---|---|---|
| Senior Full-Stack Engineer / Tech Lead | Full-time | 1,600,000 | 2,400,000 |
| AI / Full-Stack Engineer | Full-time | 1,400,000 | 2,200,000 |
| Occasional contract design/QA help | As needed | 300,000 | 700,000 |
| **Effective monthly burn** | | **3,300,000** | **5,300,000** |

> With only two people, the pair must cover architecture, frontend, backend, AI, design, QA, and delivery. This is workable for the MVP because it is a focused, well-bounded build — but it stretches the schedule versus a 4–6 person team.

---

## 1. MVP (Phase 1) — what it is

Auth, organizations/roles, project workspaces, document management, AI ingestion (extract → chunk → embed → pgvector), grounded RAG assistant with citations, editable AI outputs (Summary, WBS, Activity/Milestone/Risk registers), and a dashboard.

**Note on current status:** Milestones M1–M7 are already built and verified (see `PROGRESS.md`); M8 (hardening, deployment, docs) is in progress. So there are two relevant numbers — the full build cost and what's left to spend.

### 1a. MVP — full build from scratch (two-person team)

| Item | Estimate |
|---|---|
| Timeline | **20–28 weeks** (~5–7 months) |
| Direct labour (2 people) | ₦20M – ₦32M |
| AI usage + cloud during build | ₦1.5M – ₦3M |
| Design/QA freelance support | ₦1M – ₦3M |
| Hardening, security review, docs, handover | included |
| **Total MVP build (fixed-price range)** | **₦23M – ₦38M** |

### 1b. MVP — remaining work only (current repo state)

Given M1–M7 done, remaining scope is M8 hardening + deployment:

| Remaining work | Estimate |
|---|---|
| Finish hardening (RLS role, CSP, E2E-in-CI, audit fixes) | ₦3M – ₦6M |
| Deployment (IaC, CI/CD, monitoring, backups) | ₦2M – ₦4M |
| Deliverable docs (API, deploy, admin, user guides) + handover | ₦1.5M – ₦3M |
| **Total to finish MVP** | **₦6.5M – ₦13M** |
| **Remaining timeline** | **4–6 weeks** |

### 1c. MVP running cost (monthly, post-launch)

Running cost does not depend on team size — it is infrastructure and AI usage.

| Item | Low | High |
|---|---|---|
| Cloud hosting (API + web + object storage) | ₦120,000 | ₦400,000 |
| Neon / managed Postgres | ₦80,000 | ₦250,000 |
| LLM tokens + embeddings (pilot volume) | ₦150,000 | ₦700,000 |
| Error tracking / observability | ₦30,000 | ₦90,000 |
| **Monthly running total** | **₦380,000** | **₦1,440,000** |

Optional post-launch support & enhancement retainer (two-person): **₦1.2M – ₦2.5M / month**.

---

## 2. Full project — all future modules

The full vision adds: Primavera P6 & MS Project integration, BIM, cost management, procurement, resource management, progress tracking, EVM, quality, safety, change management, claims management, mobile apps, API integrations, enterprise reporting, and multi-language. This is an enterprise platform, not a single release.

### Reality check for a two-person team

Two people **can** deliver the MVP, but the full platform spans specialised domains (BIM, mobile, enterprise reporting) that a pair cannot cover alone at a reasonable pace. Two honest paths:

- **Path A — Stay two people:** feasible, but the full build stretches to **4–6 years** and quality on later phases suffers. Not recommended past Phase 3.
- **Path B — Small scale-up (recommended):** keep the two founders as core, add 2–4 specialists per phase (scheduling, cost/EVM, BIM, mobile). This brings the full platform to **~30–42 months**.

### Phased roadmap (two-person core + targeted specialists)

| Phase | Scope | Timeline | Cost (₦) |
|---|---|---|---|
| **Phase 1 — MVP** | As above | 20–28 weeks | 23M – 38M |
| **Phase 2 — Scheduling & Integrations** | P6 / MS Project import & sync, progress tracking, activity/dependency model | 5–8 months | 45M – 80M |
| **Phase 3 — Cost, EVM & Procurement** | Cost management, earned value, procurement, change & claims | 6–9 months | 55M – 100M |
| **Phase 4 — Resources & Quality/Safety** | Resource management, quality management, safety management | 5–7 months | 40M – 75M |
| **Phase 5 — BIM & Advanced** | BIM integration, enterprise reporting, API platform | 6–10 months | 60M – 115M |
| **Phase 6 — Mobile & i18n** | Native/cross-platform mobile apps, multi-language | 5–8 months | 45M – 85M |
| **Programme management & overhead** | Architecture, security, DevOps, PM across all phases | ~15% of build | 40M – 75M |

### Full project totals (two-person core + specialists)

| Metric | Estimate |
|---|---|
| Timeline | **30–42 months** (staged releases) |
| Team size | 2 core + 2–4 specialists per phase |
| Build cost (phases 1–6) | **₦268M – ₦493M** |
| + programme overhead (~15%) | ₦40M – ₦75M |
| **Subtotal** | **₦308M – ₦568M** |
| Contingency (15–20%) | ₦46M – ₦114M |
| **All-in range** | **₦350M – ₦680M** |

> If you **refuse to scale** and keep the full platform to exactly two people, plan for **₦320M – ₦550M** over **48–72 months (4–6 years)** — slower, riskier, and not advisable beyond Phase 3.

Running costs at full scale (multi-tenant, enterprise): **₦2M – ₦6M / month** depending on tenant count and AI usage.

---

## 3. Summary at a glance

| Delivery | Timeline | Cost (₦) |
|---|---|---|
| **MVP — from scratch (2 people)** | 20–28 weeks | **23M – 38M** |
| **MVP — remaining work (current repo)** | 4–6 weeks | **6.5M – 13M** |
| MVP running cost | monthly | 0.38M – 1.44M |
| MVP support retainer | monthly | 1.2M – 2.5M |
| **Full project (2 core + specialists)** | 30–42 months | **350M – 680M** |
| Full project (strictly 2 people) | 48–72 months | 320M – 550M |
| Full project running cost | monthly | 2M – 6M |

---

## 4. Key cost drivers & risks

- **Two-person bandwidth** is the biggest constraint — everything (design, QA, PM, DevOps) is shouldered by the pair. Free up time by contracting design/QA help and keeping scope tight.
- **AI token spend** scales with document volume and query traffic — enforce per-org usage limits, caching, and model tiering; report monthly.
- **Integrations (P6/MS Project/BIM)** are the biggest unknown — file-format and vendor-API variability can swing estimates ±40%.
- **Scope creep** — lock requirements at each milestone gate; changes via formal change request.
- **Bus factor / continuity** — with two people, illness or churn halts delivery. Document as you go and consider a third hand before Phase 3.
- **Naira/USD exposure** — LLM and cloud are USD-billed; a 10% FX move shifts infra costs ~10%.
- **Timeline risk** — the two-person plan already assumes focused, full-time effort; add buffer for the unknown (document formats, AI quality tuning).

---

*Estimates only. Convert at your agreed rate; confirm scope in discovery before contracting.*
