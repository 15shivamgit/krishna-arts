# Krishna Arts: Project Docs

This folder is the single source of truth for the project. AI tools must read it before writing any code.

- `guides/`  : How to work (workflow, coding rules, prompting tips, definition of done) and hosting (05-oracle-cloud)
- `specs/`   : What to build (requirements, pages, architecture, data model, API, admin, design, roadmap)
- `tasks/`   : Step-by-step build plan, one file per phase (1–11)
- `logo/`    : Logo candidates (final choice is an open question)
- `Krishna Arts - Website Requirements Document.pdf` : the original brief. Where it differs from specs/DECISIONS.md (stack, phases), DECISIONS.md wins.

Reference codebase: Kratavo at `D:\Code\Kratavo`, same stack. See specs/13-kratavo-reuse.md before writing any backend or admin code.

## Reading order for the AI
1. guides/01-ai-workflow.md, 02-coding-standards.md, 04-definition-of-done.md
2. specs/00-overview.md -> 14-performance-and-motion.md
3. specs/DECISIONS.md (newest entries win)
4. specs/OPEN-QUESTIONS.md (do not guess these; use the listed default and say so)
5. The current file in tasks/

## Specs at a glance
| File | Answers |
|---|---|
| 00-overview | Who, why, what is out of scope |
| 01-requirements | Features and business rules |
| 02-architecture | Stack, folders, access control, security, payment safety, env vars |
| 03-data-model | Prisma models and fields |
| 04-roadmap | Phases |
| 05-integrations | Razorpay, Cloudinary, email, PDFs, WhatsApp |
| 06-admin-module | Admin panel: layout, components, every module, acceptance criteria |
| 07-pages | What each public page shows |
| 08-api | Endpoints |
| 09-design | Colours, fonts, layout rules |
| 10-reference-sites | What we took from the owner's reference sites |
| 11-deployment | Hosting and go-live checklist |
| 12-backend-conventions | Route wrappers, error format, validation, pagination, seed |
| 13-kratavo-reuse | Which Kratavo files to copy, adapt or skip |
| 14-performance-and-motion | Speed targets, Cloudinary images, page progress bar, animations |
| DECISIONS / PARKING-LOT / OPEN-QUESTIONS | Choices made / ideas for later / questions for the owners |

Rule: if code and docs disagree, update the docs first, then the code.
