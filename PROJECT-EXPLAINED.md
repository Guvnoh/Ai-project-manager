
1. Which stack would you recommend, frontend and backend, and why?

My starting point is to keep things simple: one programming language across the project, one trusted database, and as few separate pieces to run as possible for a first version.

The frontend: Next.js with TypeScript and Tailwind CSS. Next.js is a modern website framework that loads fast and lets pages update without a full refresh. TypeScript helps us catch mistakes before they reach users. Tailwind is a styling tool that keeps the look consistent across every screen.

The backend: NestJS. It handles logins, files, projects, and AI calls. It uses the same language as the frontend, so one team can work on both, and it keeps the code split into clear, separate sections.

The database: PostgreSQL, with an add-on that lets us search text by meaning rather than just exact words. Using one database for both normal records and this kind of search means fewer systems to manage.


Database tool: Prisma, Keeps the database structure in step with the code and makes changes easy to review.
| File storage | Secure cloud storage, like Amazon S3 or Cloudflare R2 | Files live in storage built for files, not on the application servers. |
| Slow background work | A job queue, such as Redis with BullMQ | Reading and indexing large documents takes time, so it runs in the background instead of making the page wait. |
| AI | Any major provider, such as OpenAI, Microsoft's Azure OpenAI, or Anthropic | We can switch providers without rewriting the product. |
| Login | Safe session cookies and scrambled passwords | Users stay logged in securely, and passwords are never stored in plain text. |
| Hosting | Standard cloud setup built from scripts | The environment can be rebuilt the same way every time. |
| Monitoring | Logs, error reports, and alerts | Problems show up early instead of being discovered by users. |

One question worth answering directly: should this be split into many small services from day one? No. That adds cost and complexity before there's any benefit. One well-organised application, with clear internal walls, gives us the same room to grow. If a heavy piece such as document processing ever needs to run on its own, we can lift it out later.

---

2. How do you keep the architecture scalable as modules and users grow?

Several things work together.

Each part of the system has one job: logins, companies, projects, documents, document reading, AI, and generated outputs. Each part talks to the others through clear boundaries which makes it safe to change one area without breaking another.

The API is the product's front door. Every feature is reached through one documented set of rules, so the website, a future mobile app, or a client's own system can all use the same door (API). That's already how the demo is built.

The application keeps no memory of its own between requests. Logins are carried in secure tokens, files sit in cloud storage, slow work goes to a queue, and the database is separate. That means we can run as many copies of the application as needed behind a standard traffic distributor.

Anything slow is handed off. When someone uploads a document, the reading and indexing happens in the background while the screen shows progress.

Every AI and document search is limited to one project, so one very large customer can't slow down another.

Finally, the storage, AI, and background-work pieces all sit behind simple interfaces. Changing a storage provider or an AI provider becomes a settings change, not a rewrite. And because document processing is already separate from the main request flow, it's the easiest part to move out first if it ever becomes busy.


3. Multi-company platform: how do you guarantee complete isolation?

Isolation is enforced in several layers, because any single layer can fail.

First, every record belongs to a company and a project. There is no accidental "see everything" query. The demo does this for projects, documents, document text, conversations, generated outputs, and team memberships.

Second, access is checked from the top down. A request for a project first confirms that the person belongs to the company that owns it. A request from another company comes back as "not found." That check is already in place.

Third, the database itself gets a guardrail in production. The application connects with a restricted account, and the database enforces which company's rows it may touch. Even a bug in the application then can't reach another company's data. The template for this is in the demo; switching it on with the restricted account is part of the final hardening.

Fourth, files are kept in separate folders by company, project, and document. Downloads use temporary links that expire, and there is no public folder to stumble onto.

Fifth, the AI sees only one project at a time. Its search is filtered to the current project before any results come back.

And it is tested. Access tests between companies are part of the test suite, and no new feature ships without passing them. The checks in the application, the guardrails in the database, the separated files, and the limited AI search together ensure no data mix ups.


4. How do you structure the database so it expands without redesign?

The database is built from records that point at each other: companies own projects, projects own documents, documents own the pieces of text we search. Users, conversations, messages, and AI outputs all fit into the same structure.

Each record uses a permanent unique ID. That means renaming something or moving it never breaks the links between records.

Every record that belongs to a company or project carries that company or project on it, even when it could be found by following links. That keeps filtering and the database guardrails simple, and it makes future splitting easier.

For fixed choices, such as roles, document status, or output type, we use a short approved list. Adding a new option is a small, safe change. For content whose shape changes often, such as AI-generated outputs, we store it in a flexible format so it can evolve without altering the database.

Changes to the structure are versioned and reviewed, so every environment stays in step.

Growth mostly means adding new tables, not rebuilding existing ones. Future areas such as cost, resources, claims, or earned value can all point at the same company and project records without touching what's already there. If a table grows very large, it can be split by company or by date. Enterprise customers who require it can be moved to their own database with the same records. I'd also add audit and usage records early, because adding them later is far more expensive than planning for them now. And I'd store each company's language preference from day one, so adding other languages later is a small change rather than a large one.


5. How do you handle storage for projects with thousands of files, drawings, photos, videos, and reports?

Files go into cloud storage built for files. The database holds only the details: name, type, size, category, location, version, status, and who uploaded it.

Uploads go straight from the user's browser to storage using a temporary permission link. Large files never pass through the application itself, so upload capacity grows with storage rather than with the number of servers.

Files are kept in ordered folders by company, project, document, and version. That makes exporting or deleting one company's files straightforward.

When an upload finishes, the system reads the document in the background: it pulls out the text, reads scanned pages where needed, splits the text into searchable pieces, and indexes them. The screen shows the status as it moves from waiting, to uploaded, to processing, to ready, or to failed.

For very large files, the upload is split into parts. Drawings and photos can get smaller preview images. Videos are streamed through temporary links rather than through the application, and transcripts can feed the same reading process once that module is added.

Day-to-day order comes from categories, per-project libraries, search, and filters. Document versioning and tagging are planned additions. Folders and collections can be added later without changing how files are stored.

Cost stays predictable through retention rules, cheaper storage for old drawings, and usage limits per company.

One honest limit today: the demo accepts PDF, Word (.docx), Excel (.xlsx), text, and images. Older `.doc` and `.xls` files, and scanned pages that need text recognition, are rejected with a clear message for now. Those are the next formats to add.


6. How would you integrate AI, which models would you recommend, and how do you keep data secure?

The product never talks to an AI provider directly. It talks to a small internal layer that can point at whichever provider we choose. The demo already uses OpenAI when a key is configured, and falls back to a simple offline mode so the system and its tests still run without one.

For the main AI model, I'd recommend a current GPT-4.1 or GPT-4o class model through Microsoft's Azure OpenAI when privacy and regional hosting matter. Anthropic's Claude is a strong alternative for long documents. For the "search by meaning" step, OpenAI's small embedding model is the cost-effective default, with the larger version when quality matters more. Which model runs is a setting, not a code change.

The AI doesn't learn from your documents. Instead, when someone asks a question, the system finds the most relevant passages in that project's documents and gives them to the model with one instruction: answer only from these passages, cite them, and say "not found in the documents" if the answer isn't there. That's exactly what the demo does, with numbered citations pointing back to the source.

On privacy, I'd agree in writing that client data is never used to train models, and use providers that offer no-retention options. Data is hosted in the client's region, traffic stays on private connections, and everything is encrypted in transit and at rest. Each search is limited to one company. Sensitive details can be hidden before anything reaches the model, access follows a person's role, and questions and answers are logged for review.

Cost and quality need active management. That means usage limits per company, cached answers where sensible, cheaper models for routine work, and a fixed set of test questions to check quality before and after any change. That test set is how we know a change actually helped.


7. How does AI keep project context and conversations without mixing organizations?

This is already answered in no.3

There is no shared memory that spans projects. Each answer is assembled fresh from one project's documents, and the search is filtered to that project before anything is returned. Because a project belongs to exactly one company, the material the AI sees can only come from that company.

Every indexed piece of text carries its company, project, and source document. Re-reading or deleting a document only affects that one project.

Conversations are saved with the company, project, and user they belong to. Before a follow-up question is added, the system checks that the person owns the conversation and still belongs to the project. In the demo, conversations are private to each user. Shared team threads would be a natural later addition, using the same rules.

Generated outputs belong to a project, not to the system as a whole, and each one keeps a record of the sources it came from. Nothing is learned across projects.

If we later add company-wide memory, for example shared terms, templates, or standards, it would be a separately stored and separately controlled area tied to that company. It would never be pulled from another customer's information.


8. How would you handle logins, permissions, audit logs, backups, and the rest of security?

Logins: People sign in with email and a password, and passwords are stored scrambled, never as readable text. Email verification and password reset use secure links that expire. A person's session is carried in a protected cookie that website scripts cannot read, and sessions are renewed in the background. Two-factor login and single sign-on can be added for larger clients without changing how the product works.

Permissions: Access follows a role e.g owner, admin, member, or viewer. The rule is deny by default. Every action checks who is asking and whether they belong to the company and project. Viewers can read but not change anything. Managing a project, archiving it, or changing its team requires an admin or owner. The demo already enforces these rules. Project membership is narrower than company membership, which is what gives each project its own private workspace.

Audit logs: A permanent, unchangeable record of anything sensitive: sign-ins, invitations, role changes, uploads, downloads, deletions, AI questions, and edits to generated outputs. Each entry records who did it, for which company, on what, and when. This is planned for the final phase, and the data model is built to support it from the start.

Backups: The database gets automatic daily backups and the ability to restore to a specific moment, with occasional practice restores to prove it works. File storage keeps versions and follows retention rules, and download links stay short-lived. Passwords for system access are rotated on a documented schedule.

Platform protection: The demo already includes standard browser protections, a strict list of allowed websites, input checking, and limits on how often someone can try to sign in. Before launch we'd add encrypted connections everywhere, encrypted storage, the smallest possible cloud permissions, and a secure place for secrets. We'd also review dependencies regularly, run a security review, and schedule independent penetration testing.


9. What development phases would you recommend, and what goes in the first version?

The first phase is roughly twelve to sixteen weeks, with a checkpoint at the end of each stage.

1. Discovery and design. Agree on requirements, system design, the data model, screen direction, and the main security concerns.
2. Foundations. Sign-up and login, email verification and reset, companies, roles, and separation between companies.
3. Projects. Create, edit, archive, manage members, and keep each project's workspace separate.
4. Documents. Upload, storage, categories, and a clear status for each file.
5. Document reading. Pull out text, read scanned pages where needed, split it up, and build a searchable knowledge base for each project.
6. AI assistant. Answer questions using only that project's documents, with citations and saved conversations.
7. AI outputs. Editable drafts of a project summary, a task breakdown, and activity, milestone, and risk registers.
8. Dashboard and polish. An overview, recent uploads, processing status, generated outputs, and recent conversations.
9. Hardening and delivery. Security review, test suite, automatic deployment, documentation, and handover.

The first version includes all of the above, in English, at an agreed pilot size, with those five output types.

Everything else is planned for but not built yet: Primavera P6 and Microsoft Project, BIM, cost, procurement, resources, progress, earned value, quality, safety, change, claims, mobile apps, enterprise reporting, and other languages. Later phases add those as new sections against the same foundations, starting with whatever clients ask for first, usually P6 or Microsoft Project import, then cost or earned value.


## 10. What technical risks do you see, and how would you handle them?

AI gives a wrong or made-up answer: Answer only from project documents, always cite the source, say "not found" when the answer isn't there, and test against a fixed set of known questions before every change.

Messy scanned documents: Add text recognition for scans, show when a document was hard to read, and prioritize the file types real pilot projects use. 

AI costs run higher than expected: Set usage limits per company, cache repeated answers, use cheaper models for simple work, and show cost in a dashboard.

Large documents feel slow: Do the heavy reading in the background, show progress, and use a proper job queue instead of doing it during the request.

Storage grows faster than planned: Use cloud storage with fast delivery, split large uploads, create previews, apply retention rules, and keep only details in the database.

Privacy or data-location concerns: Host in the client's region, agree that data is never used for training, hide sensitive fields, encrypt everything, and give people only the access they need.

Dependence on one AI or storage provider: Keep both behind a simple switch so they can be replaced through settings.

The project grows beyond the agreed scope: Agree written acceptance criteria for each stage and handle changes through a formal request process.

The database becomes hard to change: Version every change, store company and project on each record, use flexible storage for AI output, and add new areas as separate tables.

Problems go unnoticed in production: Use logs, error reports, alerts, audit trails, and regular backup-and-restore practice from day one.


## 11. What should we decide now to avoid expensive changes later?

1. Agree on how companies are separated now. One shared database, with every record tagged by company and project plus database guardrails, is right for the first version. It leaves room for larger clients to have their own database later without changing the design.
2. Treat the API as the product's front door: this ensures the mobile app or the client's own system never needs a second backend.
3. Keep the AI provider behind a switch: The demo already does this. It stops a choice of AI vendor from becoming a permanent design decision.
4. Keep document reading separate from the main request. Slow work belongs in the background, even while it runs inside the same application today.
5. Use cloud file storage from the start. Files should never pass through the application itself. Letting users upload directly keeps cost and growth manageable at thousands of files.
6. Build audit logs, usage tracking, and cost reporting early. They are security and business necessities and would be painful to add later.
7. Choose a few outputs and make them excellent. A summary, a risk register, and milestones deliver the most value. Citations and editability matter more than adding more output types.
8. Keep the interface in English for now, but store language settings from day one. That makes other languages a small addition later rather than a large one.
9. Keep the same visual system and building blocks. A consistent design saves a costly screen-by-screen rebuild as new areas are added.
10. Build the quality test set before using AI at scale.** It is the only reliable way to know whether a change made answers better or worse.
11. Don't split into many small services too early. Move document reading or AI out first, and only add additional services when traffic or team size actually calls for it.
