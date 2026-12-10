# docs

| File | What it is | Source |
|---|---|---|
| `EXPLORE_RESULT.md` | API contract: endpoints, shapes, states, errors, sample data (section 12) | Copy of `backend/docs/EXPLORE_RESULT.md` at backend commit `b21b7cd` (the file was uncommitted in the backend at copy time) |
| `CLAUDE_DESIGN_PROMPT.md` | Design brief: screens, status system, patterns, scope | Final version from the Claude Design bundle (`uploads/CLAUDE_DESIGN_PROMPT (1).md`) |
| `DESIGN_HANDOFF.md` | Tokens, status map, component inventory, design vs API mismatches, open decisions | Written from the Claude Design prototype |
| `design/` | Claude Design handoff bundle: `project/Webhook Observatory.dc.html` is the prototype (`support.js` is only its runtime) | Exported from Claude Design, unmodified |
| `ROADMAP.md` | Phased plan (P0–P11), one OpenSpec change per phase | — |

When the backend contract changes, re-copy `EXPLORE_RESULT.md`, run `npm run gen:api`, and update the commit above.
