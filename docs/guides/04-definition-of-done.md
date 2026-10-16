# Definition of Done (every phase)

## Code
- [ ] Everything in the phase file and the specs it references; nothing from PARKING-LOT.md
- [ ] `npm run typecheck`, `lint`, `build`, `test` pass
- [ ] Tests written for new rules and services
- [ ] No TODO stubs, dead code or stray console logs; no secrets; `.env.example` updated

## Behaviour
- [ ] Inputs validated with Zod; errors in the standard format
- [ ] Authorization checked on the server (admin routes covered by the admin-endpoints test)
- [ ] Works at 360px and desktop; loading, empty and error states exist
- [ ] Storefront works in English and Hindi

## Handoff
- [ ] Task boxes ticked; DECISIONS.md / PARKING-LOT.md / OPEN-QUESTIONS.md updated
- [ ] Specs changed if reality changed
- [ ] Owner gets simple "how to test" steps (what to click, what to expect)
- [ ] Commit made; stop and wait for the owner's approval before the next phase
