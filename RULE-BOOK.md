# Rule Book

This project follows the central **Manav Design Rule Book**.

**Repository:** https://github.com/Manav9495/MP-Design-Rull-Book
**Copyright:** © 2026 Manav Tyagi · https://manavportfolio.in · contact@manavportfolio.in
**Maintained by:** ManavPortfolio.in

## What the Rule Book provides

- Central design standards, reusable skills and workflows.
- The canonical skill registry consumed by this project (`skills/`).
- The licensing and intellectual-property rules that apply to imported or reused materials.

## Licensing rules

- Imported skills keep their original licenses and attribution.
- Third-party resources keep their original licensing conditions.
- Original and third-party materials are documented separately in this project
  (`LICENSE`, `NOTICE.md`, `THIRD-PARTY-NOTICES.md`, `THIRD-PARTY-LICENSES.md` where present).
- Never assume publicly accessible content is free to reuse. The mandatory rule
  MDB-IP-001 is defined in the book's `AGENTS.md`.

## Syncing skills

The book is the source of truth. Skills are synced with the book's script:

```bash
# from the MP-Design-Rull-Book folder
node scripts/sync-skills.mjs            # check every project (read-only)
node scripts/sync-skills.mjs --apply <ProjectName>
```

Do not hand-edit managed copies under `skills/`, `.agents/skills/` or
`.opencode/skills/`. The whole book is not duplicated in this project.

Copyright © 2026 Manav Tyagi · https://manavportfolio.in · contact@manavportfolio.in
