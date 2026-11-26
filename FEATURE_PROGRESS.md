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
| 4 | Project documentation | Setup | Phase 4 | Done | 2026-11-26 |
| 16 | Angular Material (UI library) | Setup | Phase 4 | Done | 2026-11-27 |
| 17 | Dark theme | Setup | Phase 1 | Done | 2026-11-26 |
| 18 | Table pagination | Setup | Phase 3 | Done | 2026-11-26 |
| 19 | Quantity column alignment | Setup | Phase 4 | Done | 2026-11-27 |
| 20 | Deployment (GitHub + Vercel) | Setup | Phase 1 | Done | 2026-11-26 |
| 5 | Auth, login & roles (owner / staff) | 1 | Phase 19 | Done | 2026-11-27 |
| 6 | Raw materials (Ingredients + Pantry tabs) | 1 | Phase 6 | Done | 2026-11-26 |
| 7 | Stock in | 1 | Phase 2 | Done | 2026-11-26 |
| 8 | Waste log | 1 | Phase 2 | Done | 2026-11-26 |
| 9 | Stock count | 1 | Phase 2 | Done | 2026-11-26 |
| 10 | Menu & recipes | Parked | — | Parked | 2026-11-27 |
| 11 | Petpooja sales upload | Parked | — | Parked | 2026-11-27 |
| 12 | Automatic consumption | Parked | — | Parked | 2026-11-27 |
| 21 | Daily sales | 2 | Phase 1 | Done (migration to run) | 2026-11-27 |
| 22 | Food cost report | 2 | Phase 2 | Done (migration to run) | 2026-11-27 |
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
- Commit: `8711949`.

### Phase 4 — 2026-11-26 — Done
- Moved the confirmed Phase 1 decisions into `CLAUDE.md` (new "Database design rules" section) and updated the table list.

> Features 5–9 below share one SQL file for their Phase 1:
> `supabase/migrations/20261126000001_phase1_inventory.sql`.
> It was **run successfully** in Supabase on 2026-11-26. Each feature stays In progress until its screen is built.

## 16. Angular Material (UI library)

### Phase 1 — 2026-11-26 — Done (setup only)
- Installed `@angular/material` and `@angular/cdk` 19.2.19, matching Angular 19.2. Configured by hand instead of `ng add`, so every change is visible.
- `src/styles.scss`: Material 3 theme with `mat.theme()`: orange primary (brand), red tertiary, Roboto, default density, light colour scheme. The body font changed to Roboto.
- `app.config.ts`: `provideAnimationsAsync()`.
- `index.html`: Roboto and Material Icons fonts from Google Fonts; `mat-typography` class on body.
- Verified: production build and unit tests pass.
- Not done yet: existing screens (Login, Pantry, Ingredients, Stock In, app shell) still use our own CSS; they need migrating to Material components.

### Phase 2 — 2026-11-27 — Done
- At the developer's request ("use Material fields throughout"), every form and button now uses Material. Choices made by the developer: **outline** fields, the **Material datepicker**, **compact Material fields inside tables**, and **Material buttons**.
- Fields: `mat-form-field` + `matInput` / `mat-select`, with `mat-error` and `mat-hint` replacing the old error and hint text. Supplier (Stock In) and Reason (Waste Log) suggestions use `mat-autocomplete`, filtered as you type, instead of `<datalist>`. Ingredient's Active flag is a `mat-checkbox`. ₹ prefix and unit suffix sit inside the fields.
- Dates: all date fields use the datepicker ("27 Nov 2026", no future dates). Food Cost's custom period uses a date-range picker, and its presets are a `mat-button-toggle-group`. Date controls hold `Date` objects, converted with the new `toIsoDate()` and `parseLocal()`.
- Buttons: flat (main, brand orange), stroked (secondary), text (in tables), and `.danger` red for Delete. The profile menu's theme switch is a button-toggle group, and Sign out has an icon.
- Shared setup `utils/material-forms.ts` (`MATERIAL_FORM_PROVIDERS`), provided by each screen.
- Bundle: putting these defaults in app.config and Material buttons in the header pushed the first download to 872 kB, over the 750 kB budget. They now live on the lazy screens, and the profile menu became `components/profile-menu`, loaded with `@defer` on first open. The first download is now 696 kB.
- Removed from styles.scss: `.btn*`, `.field`, `.field-error`, `.checkbox` and `.qty-input`. `.form-grid`, `.form-actions` and `.row-actions` are now shared there instead of copied into each screen.

### Phase 3 — 2026-11-27 — Done
- Rounder fields (developer's request): every outline field's corner radius went from Material's 4px to **12px**, set once in styles.scss (`mat.form-field-overrides((outlined-container-shape: 12px))`). This covers form fields, table fields and the date-range field.

### Phase 4 — 2026-11-27 — Done
- "Make everything Material" (developer's request). The developer chose a Material dialog for confirms, a snackbar for success messages, chips for statuses and a progress bar for loading.
- **Cards**: every panel is `mat-card` (outlined). Form cards have a card header, title and subtitle. While an old entry is being edited, the form card gets an amber edge. Food Cost's headline numbers are cards, with Food cost % highlighted in brand orange. Login is a card with email and lock icons in the fields.
- **Tables**: every table is now `mat-table`, inside a `.table-card`. The owner-only actions column comes from a `columns` computed signal. Food Cost's total is a `mat-footer-row`. The count sheet uses `trackBy`, so the box being typed in keeps focus.
- **Status chips**: new `components/status-chip` (`<app-status-chip tone icon label>`). It replaces `.badge`: Pantry OK / Low / Negative (with check / ! / ✕ icons), Ingredients Active / Inactive, Food Cost "Not counted" and the "≈ estimate" week. 3 tests.
- **Confirm dialog**: new `components/confirm-dialog` + `ConfirmService.ask()`. Every delete (Stock In, Waste Log, Stock Count, Daily Sales) uses it, with a red Delete button and Cancel focused first.
- **Snackbar**: new `NotifyService.success()` replaces the green success boxes. Adds, edits, deletes, saved counts and the Pantry alert level all show a toast. Errors stay inline in `.alert`.
- **Loading**: `mat-progress-bar` replaces "Loading…". It runs full width on a first load, and along the top edge of the table card when changing pages.
- **Typography**: page titles use the Material headline-small style and section titles use title-medium.
- **Theme matching**: `mat.card-overrides`, `table-overrides` and `dialog-overrides` in styles.scss use our `--surface` / `--border` / `--muted` tokens, so Material panels match the rest of the app in light and dark. `--radius` is now 12px.
- Removed from styles.scss: `.card`, `.success`, `.badge*`, and the plain-table rules (now mat-table rules).
- Bundle: the first download is 709 kB (under 750 kB). The dialog, snackbar, table and chips code loads with the screens.

## 20. Deployment (GitHub + Vercel)

### Phase 1 — 2026-11-26 — Done
- Secret check before the first push: the only key in the repo is the Supabase **publishable** key (safe in the browser; RLS protects data). There's no `sb_secret_`, service-role key, DB password or `.env` in the code or its history.
- Pushed to a **private** GitHub repo: https://github.com/surenachu/melt (`origin/main`).
- Deployed on **Vercel** (Hobby): **https://melt-self.vercel.app**. Angular preset, `ng build`, output `dist/melt/browser`. Every push to `main` redeploys automatically.
- Added `vercel.json`, which rewrites all paths to `/index.html` so refreshing or opening a deep link works. Verified live: `/`, `/pantry`, `/stock-count` and an unknown path all return 200 with the app.
- Supabase Auth URL Configuration set to the live address (Site URL + Redirect URLs, plus localhost:4200 for development).

## 19. Quantity column alignment

### Phase 1 — 2026-11-26 — Done
- Problem (reported by the developer): in right-aligned quantity columns, units of different lengths (kg / L / pieces / slices) pushed the numbers to different positions.
- New shared `<app-qty [value] [unit]>` component (`components/qty/`). It renders the number and the unit as separate parts; the unit sits in a fixed-width (3.6em), left-aligned, muted slot (`.qty-unit` in styles.scss), so every number ends at the same place. Digits use `tabular-nums` (also on all `.num` cells), so decimals line up.
- Used in Pantry (on hand, alert at), Stock In and Waste Log (quantity), and Stock Count (sheet's expected; history's expected and counted). Inline inputs (Pantry alert edit, count sheet, count correction) put their unit in the same `.qty-unit` slot. 3 tests.

### Phase 2 — 2026-11-26 — Done
- Problem (developer's screenshot of Stock Count): in the Counted column the input box with a loose unit label after it didn't line up with the right-aligned "COUNTED" header, and looked messy.
- New shared `.unit-input` style (styles.scss): the unit sits **inside** the input box as a suffix (`[   9.5  kg ]`), so it's one bordered box of fixed width whose right edge lines up with the header. It has a focus ring on the whole box and a red border when invalid (`:has()`).
- Used for the Stock Count sheet, Stock Count history correction and the Pantry alert-level edit. The old per-screen `.count-input` / `.alert-edit` styles were removed.

### Phase 3 — 2026-11-26 — Done
- The developer didn't like the unit inside the box. They chose (from mockups) a **centred column**: the Stock Count sheet's "Counted" header and cells are centred (`th.center` / `td.center`), with the box followed by its unit.
- `.unit-input` was replaced by the shared `.qty-input` (a bordered input followed by the fixed-width `.qty-unit` slot, so the boxes line up down the column). It's used for the count sheet, the count correction and the Pantry alert edit.

### Phase 4 — 2026-11-27 — Done
- Part of the Material migration (feature 16, Phase 2): table inputs are now compact Material outline fields (36px high, 110px wide), with the unit still AFTER the box in the `.qty-unit` slot. The wrapper class is `.qty-field` (replaces `.qty-input`). The Counted column is still centred.

## 18. Table pagination

### Phase 1 — 2026-11-26 — Done
- Every table now has Angular Material's paginator (`MatPaginatorModule`): 10 rows per page by default, with 25 or 50 as options, plus first / previous / next / last buttons.
  - **Ingredients, Pantry**: paging happens in the browser with the shared `clientPager()` helper (`utils/pagination.ts`, 4 tests). If rows shrink, it falls back to the last page that still exists.
  - **Stock In**: paging happens in the database. `StockInService.listPage(pageIndex, pageSize)` uses `.range()` plus `count: 'exact'`, so only one page is downloaded. This also removes the old 50-delivery limit: all history can be browsed. Supplier suggestions now come from a separate `suppliers()` query (previously taken from the loaded rows). After adding, it jumps to page 1; after deleting the last row on a page, it steps back a page; while a page loads, the rows fade.
- The paginator has a transparent background (`mat.paginator-overrides`) and a divider line, so it sits inside the table card in both themes.
- The bundle went over the 750 kB budget, so **all routes are now lazy-loaded** (`loadComponent`). The first download is about 676 kB; each screen is a separate 1–4 kB chunk.

### Phase 2 — 2026-11-26 — Done
- The paginator is no longer attached to the table's bottom edge (developer's request). It now **floats below the table** as a separate centred capsule (`.floating-paginator` in styles.scss): fit-content width, fully rounded ends, its own surface background, a border and a shadow, with a 16px gap above. It scrolls sideways on very narrow phones.
- Then moved from centred to **right-aligned** (lines up with the table's right edge), at the developer's request.
- (See Phase 3 for the phone layout.)
- In all three templates, `<mat-paginator class="floating-paginator">` now comes after the `.table-wrap` card instead of inside it. The Material paginator background override is now `var(--surface)` (it was transparent).

### Phase 3 — 2026-11-26 — Done
- Found by testing the live site on a phone: the floating paginator wrapped onto two lines and was cut off on the right, and the tables were much wider than the screen.
- Phones (under 600px), in styles.scss: the paginator hides the "Items per page" picker so the range and arrows fit on one line inside the capsule (its sideways scroll was removed). Tables get tighter cell padding (8px 10px) and slightly smaller text, so more columns fit before sideways scrolling. Computers are unchanged.

## 17. Dark theme

### Phase 1 — 2026-11-26 — Done
- Whole-app light and dark themes. The default is **System**, which follows the device setting. A **Theme** switch (System / Light / Dark) is in the profile menu, saved per browser in localStorage (key `melt-theme`).
- How it works: every design token in `styles.scss` uses `light-dark(light, dark)`, and the Material theme uses `theme-type: color-scheme`. `html` has `color-scheme: light dark`; the classes `theme-light` and `theme-dark` force one theme. `ThemeService` toggles the class; an inline script in `index.html` applies the saved choice before Angular starts, so the page doesn't flash the wrong theme.
- New tokens: `--on-brand` (text on orange fills; dark text in dark mode, because the dark-mode orange is lighter) and `--shadow`. All hard-coded colours (`#fff`, `rgb(...)`) were replaced with tokens. Inputs now set `color: var(--text)`, and checkboxes use `accent-color`.
- Tests: `theme.service.spec.ts` (4 tests). Verified that the built CSS keeps `light-dark()`.
- Browser support: `light-dark()` needs Chrome/Edge 123+, Firefox 120+ or Safari 17.5+ (2024 or later).

## 5. Auth, login & roles (owner / staff)

### Phase 1 — 2026-11-26 — In progress (database only)
- Decided: roles live in a `profiles` table (`owner` | `staff`, default `staff`), created automatically by a trigger when a user is added in Supabase Auth.
- `private.get_my_role()` helper, used by every RLS policy. Helpers live in a `private` schema that the Data API does not expose.
- Users can see their own profile and the owner sees all of them. Only the owner can change roles, so staff cannot promote themselves.
- Setup still to do in the dashboard: turn off public sign-ups and promote the owner's account (steps in CLAUDE.md).
- Not built yet: login screen, auth guard.

### Phase 2 — 2026-11-26 — Done
- Migration run in Supabase. The developer's account was promoted to owner and public sign-ups were turned off.
- `AuthService`: `session`, `profile` and `isOwner` signals; a `ready` promise so guards wait for the saved session after a refresh; redirects to /login on sign out or session expiry.
- Login screen (email + password, friendly errors). A user with no profile is signed out with a message.
- `authGuard` / `guestGuard`; routes `/login` and `/raw-materials` (the landing page until the Dashboard exists).
- Top bar with nav, user name and role, and Sign out.
- Verified: production build and unit tests pass. Not yet tested by hand against the live project.

### Phase 3 — 2026-11-26 — Done
- Navigation moved from a top bar to a vertical sidebar on the left (brand at the top, tabs, then user name, role and Sign out at the bottom). The sidebar stays in place while the page scrolls.
- Under 768px wide, the sidebar becomes a bar across the top with tabs you can scroll sideways.

### Phase 4 — 2026-11-26 — Done
- A header across the whole app (login page included) with "Melt" centred. "KNK" was removed from the brand.
- The sidebar holds only the tabs and sits below the header.
- A person-shaped profile icon in the header's right corner opens a menu with name, role and Sign out. Clicking outside or pressing Esc closes it.
- The login card heading is now "Sign in" (the brand is in the header).
- On phones, the tabs become a scrollable row under the header.

### Phase 5 — 2026-11-26 — Done
- The sidebar is now a floating card (rounded corners, shadow, no full-height background or border), vertically centred on the left and staying in place while the page scrolls. The tabs inside look the same.
- On phones it's a floating card holding the row of tabs, under the header.

### Phase 6 — 2026-11-26 — Done
- The sidebar card is now aligned to the top: its top edge lines up with the page title. Both use the shared `--page-top-gap` variable (24px) in styles.scss.

### Phase 7 — 2026-11-26 — Done
- Replaced the left sidebar with a horizontal tab bar: a floating card centred below the header with the tabs in a row, and the page content below it. Same layout on every screen size; on phones the tabs scroll sideways.
- Class renamed from `.sidebar` to `.tab-bar`, and the app shell switched from a two-column grid to a single column.

### Phase 19 — 2026-11-27 — Done
- The neon glow is brighter, at the developer's request, while staying tight. The edge is now pure white (`--tray-glow-edge` 1), core 0.75 and soft 0.35. An extra 2px edge shadow was added, and the outer fade stops at 8px.

### Phase 18 — 2026-11-27 — Done
- At the developer's request, the active tab's capsule is now a **neon outline**: a crisp, bright 1px tube (`--tray-glow-edge` 0.9) with a tight glow that fades within about 6px on both sides of the edge. It's built from layered small shadows (1px, 3px, 6px outside; 2px, 4px inside) instead of one wide blur, so the glow doesn't spread. There's a new token `--tray-glow-core` (0.45), and `--tray-glow-soft` is now 0.15. The icon and name stay soft grey (Phase 17).

### Phase 17 — 2026-11-27 — Done
- Phase 16 misread the feedback. The developer meant the active tab's **icon and name** were too bright, not the capsule. Fix:
  - The capsule glow is back to the Phase 15 strength (`--tray-glow-edge` 0.7, `--tray-glow-soft` 0.22).
  - The active icon and name are now a soft light grey (`--tray-active` `#c8cbd0`, was pure white `#ffffff`).

### Phase 16 — 2026-11-27 — Done
- The active tab's glowing outline was too bright (developer's feedback), so it's dimmer now: `--tray-glow-edge` went from 0.7 to 0.4 and `--tray-glow-soft` from 0.22 to 0.12. Same shape, outline only.

### Phase 15 — 2026-11-27 — Done
- The active tab's glow is now on the **capsule outline only**, at the developer's request. The radial light rising from the bottom (`a::before`), which looked like a glowing underline, was removed. The outline is slightly brighter (`--tray-glow-edge` 0.7) with an even 6px glow hugging both sides of the edge (`--tray-glow-soft` 0.22). It still has no fill.

### Phase 14 — 2026-11-27 — Done
- Bug (found by the developer on a phone): the tray only scrolled when the swipe started in the thin strip below the icons, not on the icons.
- Cause: `matTooltip` on each tab. On touch devices it sets an inline `touch-action: none` on its element (for long-press tooltips), which blocks native scrolling from that element.
- Fix: `matTooltipTouchGestures="off"` on the tabs (desktop hover tooltips unchanged; `aria-label` still names each tab), plus `touch-action: manipulation` on the tabs so swipes can pan both ways.
- Rule for later: any element with `matTooltip` inside a scrolling area needs `matTooltipTouchGestures="off"`.

### Phase 13 — 2026-11-27 — Done
- Proper sideways scrolling for the tab tray on phones (developer's request; 7 tabs no longer fit):
  - The scrollbar is hidden. Tabs snap into place (`scroll-snap`), never squash (`flex-shrink: 0`), and swiping the tray doesn't swipe the page (`overscroll-behavior-x: contain`).
  - **Edge hints**: a soft white glow at the left or right edge when more tabs are that way, and it disappears at each end. This is pure CSS ("scroll shadows" with `background-attachment: local`), with no scroll listeners. New token `--tray-scroll-hint`.
  - **Active tab scrolled into view**: after every navigation (`NavigationEnd` + `afterNextRender`), the active tab is centred in the tray. Only the tray scrolls, never the page. It does nothing when all the tabs fit (computers) and respects reduced motion.

### Phase 12 — 2026-11-26 — Done
- The glow under the active tab was replaced by a **glowing capsule around the whole active tab**: a thin bright white edge (`--tray-glow-edge`), a soft halo outside, and a faint light inside that is brightest at the bottom (`--tray-glow-soft`). It isn't a solid fill. When a tab becomes active, the capsule fades in and grows slightly.
- Tray padding went to 8px 10px so the halo isn't cut off (a scrolling container clips anything that spills over its edges).

### Phase 11 — 2026-11-26 — Done
- Tabs replaced by an **icon tray**, based on a reference image from the developer (its idea, not its colours). It's a dark rounded tray (dark in both themes) centred below the header.
  - Inactive tabs show only an outlined icon, with a Material tooltip giving the name.
  - The active tab shows icon + name (the name slides open), with no filled background. Instead a white glowing line sits under it, with a soft radial light rising from it.
- Icons: Pantry `kitchen`, Ingredients `egg`, Stock In `local_shipping` (checked against the official Material Icons Outlined list). Tabs are defined in the `tabs` array in `app.component.ts`.
- First use of Angular Material: `MatIconModule` and `MatTooltipModule`. The default icon font is now Material Icons **Outlined** (`MAT_ICON_DEFAULT_OPTIONS` in app.config, with the font link in index.html).
- Accessibility: `aria-label` on each tab, `aria-current="page"` on the active one, a keyboard focus ring, and animations turned off for users who ask for reduced motion.
- New tokens `--tray-*` replace `--tab-active-*`.

### Phase 10 — 2026-11-26 — Done
- The active tab is no longer orange (the developer didn't like it). It's now monochrome to match the logo: a black pill with white text in light mode, a white pill with black text in dark mode. Hovering outlines a tab in the text colour. New tokens: `--tab-active-bg` and `--tab-active-text`.

### Phase 9 — 2026-11-26 — Done
- The header was restyled to match the Melt logo the developer supplied: a black bar in both themes, "MELT" in heavy white capitals (Roboto 900, wide letter spacing) with "BELLY MELTS YOUR MIND" underneath, centred.
- The profile button is a dark round button with a light outline icon, like the buttons on the brand's logo page.
- Header height went from 56px to 64px. New tokens: `--header-bg`, `--header-text`, `--header-muted`, `--header-border`, `--header-button`, `--header-button-hover`. Roboto 900 was added to the font link.

### Phase 8 — 2026-11-26 — Done
- Removed the shared card behind the tabs. Each tab is now its own capsule (fully rounded ends, thin border, white, light shadow) with a 10px gap between tabs. The active tab is filled brand orange with white text; hovering outlines a tab in orange.

## 6. Raw materials

### Phase 1 — 2026-11-26 — In progress (database only)
- `raw_materials` table with units `kg | pcs | slices | L`, `is_active` for retiring materials, and exact decimal quantities.
- Owner: full access. Staff: view only.
- `current_stock` is kept up to date by triggers, and `cost_per_unit` comes from the latest delivery.
- Seeded 7 materials (Chicken, Beef, Buns, Focaccia, Cheese, Fries, Oil) with zero stock. Sauces will be added once their names are known.
- Not built yet: Raw Materials screen; opening stock from the shop owner.

### Phase 2 — 2026-11-26 — Done
- Raw Materials screen: table of name, current stock, alert level, cost per unit and status (OK / Low / Negative / Inactive). A "Show inactive" toggle reveals retired materials.
- Owner only: add a material (with opening stock) and edit name, unit, alert level and active flag. Stock and cost per unit can't be edited here; triggers keep them up to date.
- `RawMaterialsService` turns database errors into readable messages (duplicate name, no permission).
- Still needed: real opening stock values and sauce names from the shop owner.

### Phase 3 — 2026-11-26 — Done
- Split the Raw Materials screen into two tabs (developer chose the names):
  - **Ingredients** (`/ingredients`): the master list. The owner adds ingredients (name, unit, alert level, opening stock) and edits them (name, unit, alert level, active). Staff can view only. Every other screen picks ingredients from this list.
  - **Pantry** (`/pantry`, the new landing page): read-only current stock with OK / Low / Negative badges, a count of low items, and a Refresh button. Active ingredients only.
- `/raw-materials` redirects to `/pantry`. Tab order: Pantry, Ingredients, Stock In (later changed to Ingredients, Pantry, Stock In at the developer's request; Pantry stays the landing page).
- Stock In wording changed from "raw material" to "ingredient".
- No database change: the `raw_materials` table, `RawMaterialsService` and `RawMaterial` model keep their names. The UI word is "Ingredient".

### Phase 4 — 2026-11-26 — Done
- **Ingredients** cut down to what the developer asked for: the table shows only Name, Unit and Edit (owner). The add/edit form has only Name and Unit. Removed: alert level, opening stock, the active/retire checkbox and the "Show inactive" toggle.
- Decided by the developer:
  - **Alert level moved to Pantry.** The owner gets "Edit alert" on each Pantry row, which edits the "Alert at" cell in place (Enter saves, Esc cancels).
  - **No opening stock on add.** New ingredients start at 0; the first stock is entered through Stock In, or through Stock Count once it's built (a count sets stock to what's on the shelf).
- `RawMaterialUpdate` is now a partial of name, unit and `low_stock_threshold`. `NewRawMaterial` is name and unit only.
- Retiring an ingredient (`is_active`) has no UI for now. The column still exists, and Pantry and Stock In still hide inactive ingredients.

### Phase 5 — 2026-11-26 — Done
- Ingredient **status** added back, at the developer's request ("useful in later implementations"). The Ingredients table now shows Name, Unit, Status (Active / Inactive badge; inactive rows greyed out) and Edit.
- The Edit form has an "Active" checkbox and a note explaining what inactive means. Add doesn't show it: new ingredients are Active (database default).
- Inactive ingredients keep their history but are hidden from Pantry and from the Stock In dropdown. Waste Log and Stock Count must do the same.
- `RawMaterialUpdate` now includes `is_active`.

### Phase 6 — 2026-11-26 — Done
- The unit `pcs` is now shown as **pieces** everywhere (developer's request). It's a display change only: the database still stores `pcs`.
- New `unitLabel()` in `models/raw-material.ts` and a `unitLabel` pipe (`pipes/unit-label.pipe.ts`). They use the singular for 1 and in "per …" text ("1 piece", "₹12 per piece", "3 pieces"; "slice"/"slices" likewise; kg and L unchanged).
- Used on Ingredients (unit dropdown + table), Pantry (on hand, alert at) and Stock In (dropdown, quantity label, per-unit hint, table, success and delete messages). 5 pipe tests.

## 7. Stock in

### Phase 1 — 2026-11-26 — In progress (database only)
- Decided: `cost` = the **total paid** for the delivery.
- `stock_in` table. A trigger adds the quantity to stock and sets `cost_per_unit = cost / quantity`. Owner edits or deletes are reversed correctly.
- Owner and staff can add and view entries. Only the owner can edit or delete them. `entered_by` is filled in automatically and can't be faked.
- Not built yet: Stock In screen.

### Phase 2 — 2026-11-26 — Done
- Stock In screen (`/stock-in`, in the top nav). The entry form sits at the top: material (active only), quantity (shows the unit), total paid (shows the price per unit as you type), supplier (suggests previous suppliers) and date (defaults to today, can't be in the future).
- After saving, the form clears but keeps the date, so several deliveries can be entered quickly.
- Recent deliveries table (latest 50): date, material, quantity, total, per unit, supplier and who entered it.
- Owner only: Edit (loads the entry into the form) and Delete (asks for confirmation). Stock is adjusted by the existing triggers.
- `StockInService` joins material and profile names in one request. `remove()` checks the deleted row count, because an RLS-blocked delete removes nothing without raising an error.
- Moved the error-message helper to `services/supabase-errors.ts` (shared). Added `utils/date.ts` → `todayLocal()`, because `toISOString()` gives the UTC date, which is still the previous day in India until 5:30 am.
- Known gaps: (1) staff see "—" under "Entered by" for other people's entries, because RLS only lets staff read their own profile; (2) editing an old delivery's cost doesn't update `raw_materials.cost_per_unit` (the trigger sets it on insert only).

## 8. Waste log

### Phase 1 — 2026-11-26 — In progress (database only)
- `waste_log` table (reason required). A trigger subtracts the quantity from stock, and owner edits or deletes are reversed correctly.
- Same permissions as Stock in.
- Not built yet: Waste Log screen.

### Phase 2 — 2026-11-26 — Done
- Waste Log screen (`/waste-log`, a `delete_sweep` icon in the tray), following the Stock In pattern.
  - Form: ingredient (active only), quantity (with its unit), **reason** (required; suggests common reasons such as Expired, Spoiled, Burnt / overcooked, Dropped / spilled, Wrong order, Customer return and Quality issue, but any text is allowed) and date (today by default, not in the future).
  - As you type, it shows an estimate of the value being thrown away: quantity × the ingredient's current cost per unit.
- History table, paged in the database (`WasteLogService.listPage`): date, ingredient, quantity, reason (wraps), estimated value, entered by. Owner-only Edit / Delete; delete asks for confirmation and adds the amount back to stock (trigger).
- Est. value uses the latest cost per unit, not the cost on the day (noted under the table).

## 9. Stock count

### Phase 1 — 2026-11-26 — In progress (database only)
- Decided: a count **resets** `current_stock` to the counted amount. `entered_by` was added.
- A trigger records `expected_quantity` (the stock just before the count), and `difference` is calculated automatically (counted − expected). Owner corrections and deletes adjust stock correctly.
- Same permissions as Stock in.
- Known limitation: entries apply in the order they are saved, not by their date.
- Not built yet: Stock Count screen.

### Phase 2 — 2026-11-26 — Done
- Stock Count screen (`/stock-count`, a `fact_check` icon in the tray).
- **Count sheet**: every active ingredient with its expected stock (current stock when the page loaded) and a counted input. The difference shows live (red = missing, green = extra), counted rows are highlighted, and a counter reads "N of M counted". Blank rows are skipped. One **Save counts** sends all counted rows in a single insert, so they're saved all together or not at all. The count date defaults to today. After saving, the sheet reloads with the new stock and a summary says how many counts had a difference.
- The trigger stores the exact expected value at save time, so the saved difference may differ slightly from the live preview if stock changed in between.
- **Count history**, paged in the database (`StockCountService.listPage`): date, ingredient, expected, counted, difference, counted by. Owner only: inline **Edit** of the counted amount (stock shifts by the correction) and **Delete** (undoes the reset, with confirmation). Both refresh the sheet.
- The count sheet is intentionally **not paginated**: it's a form for counting every ingredient in one go, and splitting it across pages risks missed items. The history table is paginated.
- Stock Count is also how opening stock is entered for new ingredients.
- **Build phase 1 is complete.**

## 10. Menu & recipes
_Parked on 2026-11-27._ The shop owner said gram-by-gram recipes don't work for this business (usage varies; groceries are bought weekly). Replaced by features 21 and 22. Notes for later are in CLAUDE.md under "Food cost approach".

## 11. Petpooja sales upload
_Parked on 2026-11-27._ Exports aren't available right now; daily totals are typed in from the Day End Summary instead (feature 21).

## 12. Automatic consumption
_Parked on 2026-11-27._ Usage is now measured from stock counts: opening + bought − closing (feature 22).

## 21. Daily sales

### Phase 1 — 2026-11-27 — Done (migration still to run)
- New table `daily_sales` (date unique, net_sales, bill_count, entered_by) in `20261127000001_phase2_daily_sales_food_cost.sql`. RLS: owner and staff view and add; only the owner edits or deletes.
- Daily Sales screen (`/daily-sales`, `point_of_sale` icon): a form for date, Net sales (₹) and Bills (Count), copied from Petpooja's Day End Summary, with an average per bill shown as you type. History table paged in the database, with owner Edit / Delete. A second entry for the same date gets a readable "already entered" message.

## 22. Food cost report

### Phase 1 — 2026-11-27 — Done (migration still to run)
- Database function `public.food_cost_report(p_start, p_end)` (same migration). Per ingredient: opening count (latest before the period), deliveries, closing count (latest inside the period), used = opening + bought − closing, and its cost (used × average price paid in the window). Ingredients without both counts fall back to "amount spent" and are flagged as estimates. Counts are treated as end-of-day. It's `security invoker`, so RLS applies, and it returns rows only for the owner. Execute is revoked from `anon`.
- Food Cost screen (`/food-cost`, `pie_chart` icon), **owner only** (new `ownerGuard`; tabs can be marked `ownerOnly`). It has:
  - Period presets (Last week, This week, Last month, This month, Custom).
  - Headline cards: food cost %, food cost, net sales, and food cost per bill.
  - Warnings for missing sales days, uncounted ingredients and negative usage.
  - A per-ingredient table with share of the total and a total row.
  - A 6-week trend table.
  - Report tables are not paginated on purpose (they're reports with totals).
- New date helpers in `utils/date.ts` (`addDays`, `startOfWeek` (Monday), `startOfMonth`, `endOfMonth`, `daysInclusive`, `parseLocal`, `formatLocal`), with 4 tests.

### Phase 2 — 2026-11-27 — Done
- Phone layout fix (developer's screenshot): the period picker was a button-toggle group, a single connected bar. On a phone it wrapped onto two uneven lines with broken segment borders.
- It's now **Material filter chips** (`mat-chip-listbox` + `mat-chip-option`): five separate pills that wrap cleanly. The selected one is filled brand orange with a ✓. It can't be clicked off (`[selectable]="false"` while selected), so a period is always chosen.

## 13. Dashboard
_Not started._

## 14. Reports
_Not started._

## 15. Low-stock alerts
_Not started._
