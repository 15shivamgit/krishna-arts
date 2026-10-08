# Krishna Arts: Project Docs

This folder is the single source of truth for the project. AI tools must read it before writing any code.

- `guides/`  : How to work (coding rules, workflow, prompting tips)
- `specs/`   : What to build (requirements, architecture, data model, roadmap)
- `tasks/`   : Step-by-step build plan, one file per phase

## Reading order for the AI
1. guides/01-ai-workflow.md
2. specs/00-overview.md -> 06-admin-module.md
3. specs/DECISIONS.md
4. The current file in tasks/ (start with phase-1.md)

Rule: if code and docs disagree, update the docs first, then the code.
