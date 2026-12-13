# PRODUCT — AI Project OS (Web)

## What this is
Phase 1 MVP of an AI-powered **Project Operating System**: a secure, multi-tenant web app where project professionals upload project documents, the system indexes them, and AI produces grounded answers and editable project deliverables.

This is not a scheduling tool. It is a document-understanding layer that sits above project management.

## Who it serves
- Project managers, engineers, quantity surveyors, contract administrators.
- Teams working inside an organization with multiple isolated projects.
- Roles: OWNER, ADMIN, MEMBER (can write), VIEWER (read-only).

## Jobs to be done
1. Sign in and land in the right workspace (organization → project).
2. Upload documents (PDF, Word, Excel, images) and watch them process.
3. Ask questions and get answers grounded in that project's documents, with citations.
4. Generate editable drafts: Project Summary, WBS, Activity Register, Milestone Register, Risk Register.
5. See a dashboard of recent uploads, processing state, outputs, and conversations.

## Product truth
- Answers must come only from project documents; when nothing is relevant the assistant says it cannot find the answer.
- Generated outputs are **drafts**: editable, not authoritative.
- Every project is an isolated workspace; tenant boundaries are enforced server-side.
- The AI can run in a key-free "local" mode for evaluation; output quality improves when an API key is configured.
- Documents can fail ingestion (e.g. legacy formats, images without OCR). The UI must show status honestly and offer reprocess.

## Surfaces (this milestone)
- Auth (login / register)
- Workspace bootstrap (create first organization and project)
- Dashboard overview
- Documents (upload, status, reprocess, download, delete)
- Assistant (conversations + grounded chat)
- Outputs (generate, edit, delete)

## Constraints
- Next.js 15 App Router, React 19, Tailwind, TypeScript strict.
- Talks to the NestJS API at `NEXT_PUBLIC_API_URL` (default `http://localhost:4000/api`), bearer auth with refresh.
- Responsive from 360px to wide desktop.
- No fabricated data: empty and error states are first-class.

## Non-goals (Phase 1)
- Gantt/scheduling, cost, procurement, BIM, P6/MS Project.
- Real-time collaboration, email invites (not yet exposed by the API).
- Billing, admin console, mobile native.
