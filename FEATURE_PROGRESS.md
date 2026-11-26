# Feature Progress Tracker

A history of every feature: what was built in each development round and what was improved later.

## How this file works
- Each **feature** has its own section.
- Each round of work on a feature is a numbered **phase** for that feature: the first build is Phase 1, the next change or improvement is Phase 2, and so on. Phases are never edited after they are done; new work always adds a new phase.
- Note: these per-feature phases are different from the **build phases** (1–4) in [CLAUDE.md](CLAUDE.md), which describe the overall project roadmap. Each feature below records which build phase it belongs to.
- Status values: `Not started`, `In progress`, `Done`.

### Rules for whoever updates this file (developer or agent)
1. Update this file in the same commit as the code change.
2. Add a new phase with: date (YYYY-MM-DD), status, what was done or improved, why (if not obvious), and the commit hash(es).
3. Update the feature's row in the Summary table.
4. A new feature gets a new section, added in the order it is started.

---

## Summary

| # | Feature | Build phase | Latest phase | Status | Last updated |
|---|---------|-------------|--------------|--------|--------------|
| 1 | Project setup | Setup | Phase 1 | Done | before 2026-11-26 |
| 2 | Supabase client & environments | Setup | Phase 2 | Done | 2026-11-26 |
| 3 | Version control (git) | Setup | Phase 1 | Done | 2026-11-26 |
| 4 | Project documentation | Setup | Phase 3 | Done | 2026-11-26 |
| 5 | Auth, login & roles (owner / staff) | 1 | — | Not started | — |
| 6 | Raw materials | 1 | — | Not started | — |
| 7 | Stock in | 1 | — | Not started | — |
| 8 | Waste log | 1 | — | Not started | — |
| 9 | Stock count | 1 | — | Not started | — |
| 10 | Menu & recipes | 2 | — | Not started | — |
| 11 | Petpooja sales upload | 2 | — | Not started | — |
| 12 | Automatic consumption | 2 | — | Not started | — |
| 13 | Dashboard | 3 | — | Not started | — |
| 14 | Reports | 3 | — | Not started | — |
| 15 | Low-stock alerts | 3 | — | Not started | — |

---

## 1. Project setup

### Phase 1 — before 2026-11-26 — Done
- Created Supabase project `melt-inventory` (ap-south-1 Mumbai) with the Data API on, tables exposed automatically, and RLS on by default.
- Created the Angular 19 project `melt` (standalone components, SCSS, no SSR).
- Installed `@supabase/supabase-js`.
- Commit: `608cbc1` (included in the initial commit).

## 2. Supabase client & environments

### Phase 1 — before 2026-11-26 — Done
- Created `src/app/services/supabase.service.ts`: one shared Supabase client for the whole app (`providedIn: 'root'`).
- Added `supabaseUrl` and the publishable key to `environment.development.ts`.
- Commit: `608cbc1`.

### Phase 2 — 2026-11-26 — Done
- Fixed `environment.ts` (the production file), which was empty and broke `ng build`. It now has `production: true`, the URL and the publishable key.
- Made `client` `readonly` so no code can replace the shared client.
- Added comments explaining the singleton and which keys are safe in the front end.
- Verified: `ng build` (production) succeeds.
- Commit: `37f97f8`.

## 3. Version control (git)

### Phase 1 — 2026-11-26 — Done
- Initialised the git repository on branch `main`. Git identity: surendranath / buvaneshsurendranath@gmail.com.
- Checked that `.gitignore` excludes `node_modules`, `dist` and the Angular cache, and that no secrets are committed.
- No remote (e.g. GitHub) yet.
- Commit: `608cbc1`.

## 4. Project documentation

### Phase 1 — before 2026-11-26 — Done
- Wrote `CLAUDE.md`: project context, tech stack, security rules, tables, upload flow, screens and build phases.

### Phase 2 — 2026-11-26 — Done
- Updated `CLAUDE.md` with current progress, dev environment notes (git PATH) and the proposed Phase 1 decisions that still need confirming.
- Commit: `aaae5fb`.

### Phase 3 — 2026-11-26 — Done
- Added this file (`FEATURE_PROGRESS.md`) to track each feature's phases.
- Linked it from `CLAUDE.md` so future agents keep it updated.

## 5. Auth, login & roles (owner / staff)
_Not started._ Waiting on the proposed decisions in CLAUDE.md (a `profiles` table for roles).

## 6. Raw materials
_Not started._

## 7. Stock in
_Not started._ Open question: is `cost` the total paid or the price per unit?

## 8. Waste log
_Not started._

## 9. Stock count
_Not started._ Proposed: a count resets `current_stock` to the counted amount; add `entered_by`.

## 10. Menu & recipes
_Not started._

## 11. Petpooja sales upload
_Not started._ Needs a sample sales export from the shop owner.

## 12. Automatic consumption
_Not started._

## 13. Dashboard
_Not started._

## 14. Reports
_Not started._

## 15. Low-stock alerts
_Not started._
