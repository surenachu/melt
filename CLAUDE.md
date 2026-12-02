# Melt KNK Inventory App

## Context
Inventory and sales tracking app for the Melt burger outlet on KNK Road, Chennai (a franchise outlet). The franchise uses Petpooja POS; this app is separate and owned by the franchisee. Petpooja has no public data API for restaurants, so sales data comes from Petpooja's daily item-wise sales report (CSV/Excel), uploaded into this app.

## About the developer
Angular front-end developer, new to backend (some past core PHP/MySQL experience). Explain backend concepts, SQL and security decisions briefly as you go. Prefer simple, readable code.

## Tech stack
- Angular 19 (standalone components), SCSS, no SSR/SSG
- Angular Material + CDK 19.2 (added 2026-11-26 at the developer's request). Material 3 theme in `src/styles.scss` via `mat.theme()` (primary orange palette, tertiary red, Roboto, light + dark via `color-scheme`); `provideAnimationsAsync()` in app.config; Roboto + Material Icons fonts in index.html; `<body class="mat-typography">`. Import only the Material modules a component uses (e.g. `MatButtonModule`) in that component's `imports`. **All forms and buttons use Material** (migrated 2026-11-27 at the developer's request):
  - Fields: `<mat-form-field>` (outline) with `matInput`, `mat-select` or `mat-autocomplete` (for suggestions; never `<datalist>`), with `<mat-error>` / `<mat-hint>`. Prices use `matTextPrefix` ₹ and quantities use a `matTextSuffix` unit.
  - Dates: Material datepicker (`[matDatepicker]`, or `mat-date-range-input` for ranges). Controls hold a `Date`: use `parseLocal(iso)` to load and `toIsoDate(value)` to save (`utils/date.ts`), and `[max]="maxDate"` to block future dates.
  - Every screen with fields has `providers: [MATERIAL_FORM_PROVIDERS]` (`utils/material-forms.ts`: outline appearance, dynamic subscript, native date adapter, en-IN, "27 Nov 2026" format). It is NOT in app.config, so that code stays out of the first download.
  - Buttons: `mat-flat-button` = main action (`--brand` via `mat.button-overrides`: soft peach #f3e1d4 with brown text in light theme, muted terracotta #c9825a with dark text in dark theme; use `--brand-strong` when the brand colour is text or a border, `--on-danger` for text on red), `mat-stroked-button` = secondary, `mat-button` = in table rows; add `class="danger"` for delete. Checkboxes: `mat-checkbox`. Segmented choices: `mat-button-toggle-group`.
  - Inside tables, form fields and buttons are compacted automatically (36px fields, 32px buttons, set on `table` in styles.scss).
  - The old `.btn`, `.field`, `.checkbox`, `.qty-input`, `.card`, `.badge` and `.success` classes are gone.
  - **Everything else is Material too** (2026-11-27, the developer's choice):
    - Panels are `<mat-card appearance="outlined">`. Form cards use `class="form-card"` with `mat-card-header` / `mat-card-title` / `mat-card-subtitle` / `mat-card-content`. Tables sit in `<mat-card class="table-card">` with a `.table-wrap` div.
    - Tables are `<table mat-table [dataSource]>` with `matColumnDef`. The owner-only actions column comes from a `columns` computed signal. Use `class="num"` / `class="center"` on header and cell. Inputs inside rows need `[trackBy]` (see the Pantry count sheet), or the box loses focus while typing.
    - Statuses use `<app-status-chip tone="ok|warn|danger|neutral" icon="…" label="…" />` (`components/status-chip`).
    - Loading uses `<mat-progress-bar class="page-progress">` for a first load, and a bar along the top of the `.table-card` (`[class.page-loading]`) while a page loads.
    - Deletes are confirmed with `ConfirmService.ask({ title, message, confirmLabel: 'Delete', danger: true })`, a Material dialog. Never use `confirm()`.
    - Success messages go through `NotifyService.success(msg)` (snackbar). Errors stay inline in `.alert`.
    - Colours: card, table, dialog and paginator backgrounds are overridden to `var(--surface)` / `var(--border)` in styles.scss, so they match our tokens in both themes. Fields use a 12px radius and cards 16px.
- Supabase (project: melt-inventory, region ap-south-1 Mumbai): Postgres, Auth, Storage, Data API
- @supabase/supabase-js installed
- Backend logic: SQL (tables, functions, triggers, RLS policies); Supabase Edge Functions in TypeScript if needed
- Windows dev machine

## Security rules
- Only the publishable key (sb_publishable_...) goes in Angular environment files.
- NEVER put the secret key (sb_secret_...) or database password in front-end code or commit them.
- RLS is enabled on all new tables by default. Every table needs explicit policies.
- Roles: owner (full access) and staff (can log stock in, waste, stock counts; cannot delete).

## Raw materials (initial)
Chicken (kg), Beef (kg), Buns (pcs), Focaccia (pcs), Cheese (slices), Fries (kg), Oil (L), Sauces (L, each sauce separately).

## Database tables
Phase 1 tables are defined in `supabase/migrations/20261126000001_phase1_inventory.sql`. Each new migration is a new numbered file in that folder; never edit one that has already been run.
- profiles: id (= auth.users.id), full_name, role ('owner' | 'staff', default staff). Auto-created by a trigger on auth.users.
- raw_materials: id, name, unit (kg | pcs | slices | L), current_stock, low_stock_threshold, cost_per_unit, is_active, must_count (added 2026-11-29; shown as "Must count" on the count sheet; set in SQL, seeded true for chicken, beef, buns, cheese)
- menu_items: id, name (must match Petpooja names exactly), category, price
- recipes: id, menu_item_id, raw_material_id, quantity_per_item
- stock_in: id, raw_material_id, quantity, cost (TOTAL paid for the delivery), supplier, date, entered_by
- waste_log: id, raw_material_id, quantity, reason, date, entered_by
- sales_uploads: id, file_name, report_date, uploaded_by, uploaded_at
- sales_lines: id, upload_id, menu_item_id, quantity_sold, revenue, order_type (dine-in, takeaway, Swiggy, Zomato)
- consumption: id, raw_material_id, date, quantity_used (sales_lines x recipes)
- stock_counts: id, raw_material_id, counted_quantity, expected_quantity (set by trigger), difference (generated), date, entered_by
- `latest_stock_counts` view (`20261129000001_pantry_count_merge.sql`): each ingredient's newest count (`distinct on`), `security_invoker = true` so stock_counts RLS applies. Read with `StockCountService.latest()`.
- daily_sales (phase 2, `20261127000001_phase2_daily_sales_food_cost.sql`): id, date (unique), net_sales, bill_count, entered_by. Typed in from Petpooja's Day End Summary ("Net Sales", "Count"). Same RLS as stock_in.
- `public.food_cost_report(p_start, p_end)` (same migration): a SQL function called with `rpc()`; returns per-ingredient opening/bought/closing/used and cost. Returns rows only for the owner.
- menu_items, recipes, sales_uploads, sales_lines, consumption: **parked, not created** (see "Food cost approach").
- Monthly upload (`20261129000002_monthly_upload.sql`, 2026-11-29): `imports` (one row per uploaded file; undo = delete it, rows cascade via `import_id`), `suppliers`, `staff`, `purchase_bills` (unique supplier + bill no., `total_on_bill` as written on paper) + `purchase_lines` (`line_total` generated: qty x rate + GST rounded to paise), `supplier_payments`, `expenses` (`for_month` = month the cost belongs to, separate from `paid_on`), `salary_payments`, `sales_orders` (Petpooja orders; NO customer name/phone/address; `business_date` = trading day, orders before 4 am count for the day before). raw_materials gains `category`, `pack_name`, `pack_size`, `pack_unit`, and units `pack | bottle | box | case`. Functions (owner only, one transaction each): `import_workbook(p_payload)`, `import_orders(p_payload)`, `undo_import(p_import_id)`, `month_report(p_month)` (one JSON object for the Reports screen). All these tables are owner-only; staff can read suppliers. **Imports never change current stock** (decided 2026-11-29).

Stock formula: current = previous + stock_in - consumption - waste. A stock count resets current_stock to the counted amount and stores the difference (counted - expected).

## Database design rules (decided 2026-11-26)
- Roles come from `profiles.role`, read via `private.get_my_role()`. Helper and trigger functions live in the `private` schema (not exposed by the Data API), are `security definer` and use `set search_path = ''`.
- Staff: select + insert only on stock_in, waste_log and stock_counts; select only on raw_materials. Only the owner can update or delete anything. Users cannot change their own role.
- `entered_by` defaults to `auth.uid()`, and insert policies require `entered_by = auth.uid()`.
- `current_stock` is maintained by triggers on stock_in, waste_log and stock_counts. The app must not compute or write it except when the owner sets opening stock.
- `cost_per_unit` is set from the latest delivery (cost / quantity).
- Raw materials are retired with `is_active = false`, not deleted (foreign keys protect history).
- Known limitation: triggers apply entries in the order they are saved, not by their `date`. A back-dated delivery entered after a stock count still adds to the post-count stock.

## Food cost approach (decided with the shop owner, 2026-11-27)
The owner said gram-by-gram recipes don't work for this business: usage goes up and down, and groceries are bought weekly. Food cost is measured **in total, per week or month**:
- used = opening stock + bought − closing stock (per ingredient; includes waste)
- food cost % = cost of what was used ÷ net sales; also food cost per bill
- Stock counts are treated as **end-of-day** (closing time). Opening = latest count before the period; closing = latest count inside it. Deliveries between the two counts are "bought". Value = used qty × average price paid in that window (or the latest cost per unit if nothing was bought).
- An ingredient without both counts falls back to "what was spent on it in the period" and is shown as an estimate (≈).
- Sales come from Petpooja's **Day End Summary** (Net Sales + Count), typed into Daily Sales. No file export is needed. The developer can't export from Petpooja right now.
- Asked of the shop: enter every purchase in Stock In with the total paid; do a weekly Stock Count at closing time (same night each week; at least chicken, beef, buns, cheese, with the meat weighed); enter each day's Net Sales and bill count.
- **Parked** (only if the owner asks later): menu items, recipes, the Petpooja item-wise upload and automatic consumption. Notes for then: Petpooja items have modifiers (variations + add-ons) and combos/boxes, and the menu names are inconsistent ("Coca Cola330ml", "Baick Pepsi 330 Ml"), so names must come from the export, not be typed by hand. Order types in Petpooja are Dine In, Pick Up and Delivery (Zomato, Swiggy, Toing).

## Screens
Built: Login, Ingredients, Pantry (with On hand | Count | History views), Stock In, Waste Log, Daily Sales, Food Cost, Upload and Reports (Overview | Expenses | Orders | Compare | Bills) (the last three owner only). Later: Dashboard, Reports. Parked: Menu & Recipes, Upload Sales.

Naming (decided by the developer, 2026-11-26): in the UI, raw materials are called **Ingredients**. The **Ingredients** tab is the master list and shows ONLY name, unit and status (Active/Inactive), with owner Add/Edit (the developer wants nothing else there). Inactive ingredients keep their history but must be hidden from Pantry and from every entry screen's ingredient dropdown. The **Pantry** tab (merged with Stock Count on 2026-11-29, the developer's choice) has three views picked by a `mat-button-toggle-group` and kept in `?view=` (`/stock-count` redirects to `/pantry?view=count`): **On hand** (`pages/pantry/on-hand`: Expected stock read-only, Last counted + date, Gap = that count's difference, alert level with the owner's inline "Edit alert", cost, status, a "count due" banner), **Count** (`pages/pantry/count-sheet`: a BLIND count, no Expected column while typing so staff don't copy the app's number; must-count ingredients first, confirm if any are left blank; Expected/Counted/Difference shown only after saving) and **History** (`pages/pantry/count-history`: paged, owner Edit/Delete). "Count due" = 7 days after the newest count (`pages/pantry/count-due.ts`). Pantry is meant to become "app's number vs shelf's number" once Petpooja sales are deducted automatically (the developer plans to un-park the upload; said 2026-11-29). New ingredients start at 0 stock (no opening stock field); first stock comes from Stock In or a count. Every entry screen picks from the Ingredients list. In code and the DB the table stays `raw_materials` (`RawMaterialsService`, `RawMaterial`). Don't use "item" or "category" for these.

## Build phases
1. Supabase tables, raw materials, stock in, waste log, stock count (with RLS)
2. Daily sales + Food Cost report (changed 2026-11-27; replaces menu, recipes, Petpooja upload and automatic consumption, which are parked)
3. Dashboard, reports, low-stock alerts
4. Later: demand forecasting, suppliers, Petpooja partner API, and the parked recipe-based items if the owner wants them

## Feature progress tracking
[FEATURE_PROGRESS.md](FEATURE_PROGRESS.md) is a short, readable record for the developer (rewritten on 2026-11-27 at their request; the old version was 400+ lines of per-prompt phases). It has an "At a glance" table, dated **milestones** for major developments only, and a "Features in detail" section describing what each feature does now. Record only major work: a new feature, a big redesign, a plan change, an important decision. Do NOT add entries for small fixes or tweaks (colours, glow, spacing, small bugs). If the result matters, update that feature's description; otherwise git history is enough. Update it in the same commit as the code.

## Progress so far
- Supabase project created (Data API on, auto-expose tables on, RLS on by default)
- Angular 19 project "melt" created with SCSS, no SSR
- supabase-js installed
- Environments: `environment.ts` (production, used by `ng build`) and `environment.development.ts` (used by `ng serve`) both hold supabaseUrl + publishable key. Production build verified passing.
- `src/app/services/supabase.service.ts`: single shared client (`providedIn: 'root'`, `readonly client`). Inject this service everywhere; never call createClient elsewhere.
- Git repo initialised on `main` (identity: surendranath / buvaneshsurendranath@gmail.com). Commits: initial setup; env + service fix. No remote yet.
- Phase 1 SQL (`supabase/migrations/20261126000001_phase1_inventory.sql`) has RUN successfully in Supabase. 7 raw materials seeded (sauces not yet). The developer's account is the owner. The developer runs migrations by hand in the SQL Editor; there is no Supabase CLI link.
- Email auto-confirm is OFF in this project, so new users can't log in ("Email not confirmed") until they are confirmed. Create users with Add user > Create new user and tick "Auto Confirm User", or run `update auth.users set email_confirmed_at = now() where email = '...';`. This caused the first login failure on 2026-11-26. Two owner accounts exist: buvaneshsurendranath@gmail.com and melt@gmail.com.
- Keep public sign-ups OFF in Supabase Auth: every new user becomes staff automatically. Add staff via Authentication > Users > Add user / Invite. Promote someone to owner with `update public.profiles set role = 'owner' where id = (select id from auth.users where email = '...');`.
- Angular side (2026-11-26): Login screen, auth guards, header with profile menu, Pantry (read-only stock, landing page), Ingredients (master list; owner can add and edit), Stock In. Production build and unit tests pass. Not yet tested by hand against the live project.
- Stock In, Waste Log and Stock Count screens done (2026-11-26). **Build phase 1 is complete.** Tabs: Ingredients, Pantry, Stock In, Waste Log, Stock Count.
- Consumption plan: there is NO manual "stock out" screen. Usage comes from Stock Counts (opening + bought − closing); see "Food cost approach". The earlier plan (sales × recipes) was dropped on 2026-11-27 after talking to the owner.
- Build phase 2 code done (2026-11-27): Daily Sales tab (`/daily-sales`, everyone) and Food Cost tab (`/food-cost`, owner only: `ownerGuard` + `ownerOnly` in the tabs array). Migration `20261127000001_phase2_daily_sales_food_cost.sql` must be run in the SQL Editor before pushing, or the live site's new tabs will fail.
- All forms and buttons migrated to Angular Material (2026-11-27). The developer chose outline fields, the Material datepicker, compact fields inside tables, and Material buttons.
- Monthly upload + Reports (2026-11-29, branch `monthly-upload`): each month the owner uploads TWO files on the Upload tab: the monthly workbook (template `samples/Melt KNK - Monthly Template.xlsx`; October filled from the shop's documents in `samples/Melt KNK - October 2026 (filled).xlsx`) and Petpooja's order list (Reports > Order Report, Excel, unchanged). Preview + checks first, then one-transaction import, undo per upload. Reports tab = `month_report()`. The 29 Nov migrations (…01 Pantry, …02 monthly upload, …03 report: days without orders) must be run in order before merging/pushing. `month_report()` returns `days_without_orders` (days with Daily Sales but no orders, left out of net sales/profit) so Reports can warn. `src/app/asset/` (shop documents: bills, salaries, bank details) and `samples/` are git-ignored and private: never commit or publish them.
- Pantry and Stock Count merged into one Pantry tab (2026-11-29): tabs are now Ingredients, Pantry, Stock In, Waste Log, Daily Sales, Food Cost. Migration `20261129000001_pantry_count_merge.sql` (must_count + latest_stock_counts view) must be run in the SQL Editor before pushing. Without it Pantry still loads, but Last counted / Gap / Must count stay empty.

## Angular app structure
- `src/app/models/`: TypeScript interfaces that mirror the DB tables.
- `src/app/services/`: `SupabaseService` (the single client), `AuthService` (session, profile and `isOwner` signals; `ready` promise; redirects to /login on SIGNED_OUT), one data service per table (e.g. `RawMaterialsService`). Data services throw readable `Error`s; components try/catch.
- Quantities in table cells: always `<app-qty [value]="..." [unit]="..." />` (keeps right-aligned numbers lined up). For a number input inside a table cell, use `<span class="qty-field"><mat-form-field><input matInput type="number" …/></mat-form-field><span class="qty-unit">{{ unit | unitLabel }}</span></span>`: the unit goes AFTER the box, never inside it (the developer rejected units inside the box). A column made of input boxes is centred (`th.center` / `td.center`), like the count sheet's Counted column.
- Monthly upload code: `src/app/import/` holds pure functions (no Angular): `excel-cells.ts` (cell helpers: Excel date serials, `For Month` text, numbers with ₹), `workbook-parser.ts` and `orders-parser.ts` (find columns by header text, skip empty/EXAMPLE rows, recompute amounts from Qty x Rate, return payload + issues; errors block the import, warnings don't). `ImportService` reads the file with SheetJS, which is installed from `https://cdn.sheetjs.com/xlsx-0.20.3/...` (NOT the npm 0.18.5 copy, which has known vulnerabilities) and loaded with dynamic `import('xlsx')` so it stays out of the first download. `ReportService.month()` calls `month_report`.
- Reports (phase 1, 2026-12-02, from the owner's "MELT Portal Enhancement Requirements" document): `pages/reports/` is a shell with a `mat-button-toggle-group` of views kept in the address (`?view=overview|expenses|orders|compare|bills&month=YYYY-MM&head=…&a=…&b=…`). Overview (cards, warnings, channels, top headings, bill checks, prices), Expenses (headings → click → the entries behind the total, which must add up), Orders (channels with a Total row + each day split by channel), Compare (Month A vs B: summary, headings sortable by spend/increase/decrease, orders and sales per channel, purchase spend per order; click a heading → its entries in both months; read-only), Bills (all entries, search + filters). Shared: `transactions-table`, `report-utils.ts`. **Report headings**: `raw_materials.report_head` (Chicken, Beef, Buns, Groceries, Packaging…; owner edits it in the Ingredients form; empty = its category); expenses use their category, salaries their team. Data comes from `month_report()` (`heads`, `channel_days`, `coverage`) and `month_transactions(p_month)` (migration `20261202000001_reports_phase1.sql`). A month without a kind of data shows "Not imported"/"Data not imported", never ₹0 (`hasSpend` / `hasOrders` use `coverage`). Demo September/November files (made-up, marked DEMO, order nos. 800M/900M, bill nos. `DEMO-…`) are in `samples/input upload/DEMO - not real/`; remove them with Undo before real data for those months is uploaded.
- `.stats` / `.stat` (headline number tiles) and `.note` (explanation box, `.warn`) are shared in styles.scss (Food Cost, Reports).
- Units: the DB stores short codes (`kg | pcs | slices | L | pack | bottle | box | case`). Never show the code directly; use the `unitLabel` pipe (`{{ unit | unitLabel: qty }}`, or `: 'one'` for "per …"), or `unitLabel()` in TypeScript. `pcs` is shown as "pieces"/"piece".
- `src/app/services/supabase-errors.ts`: shared `toError()` for readable messages. `src/app/utils/date.ts`: `todayLocal()`; never use `toISOString()` for dates.
- Every table has a `mat-paginator class="floating-paginator"` (sizes from `PAGE_SIZE_OPTIONS`, default 10, first/last buttons) placed AFTER the `.table-card`, not inside it. Exceptions: report tables (Food Cost) and the Pantry count sheet aren't paginated. It floats as a right-aligned capsule below the table (the developer doesn't want it attached to the table footer). Small reference lists (Ingredients, Pantry): `clientPager(signal)` from `utils/pagination.ts`. Growing history tables (Stock In, Waste Log, count History, sales): page in the DB with `.range()` + `count: 'exact'`, like `StockInService.listPage()`.
- Routes are lazy-loaded with `loadComponent` in `app.routes.ts`; add new screens the same way.
- Entry screens (Stock In pattern): form card at the top, recent-entries table below, owner-only Edit/Delete per row; delete services check the deleted row count.
- `src/app/guards/auth.guards.ts`: `authGuard` (needs session + profile) and `guestGuard` (login page). Guards only control what is shown; RLS is the real security.
- `src/app/pages/<screen>/`: one standalone component per screen. Use signals for state, reactive forms, and the `@if`/`@for` control flow.
- Profile menu contents live in `components/profile-menu/` and are loaded with `@defer` when the menu first opens, which keeps Material button code out of the first download. Keep the first download under the 750 kB budget: don't import Material form, datepicker or button modules into `app.component` or `app.config`.
- App shell (`app.component`): a header on every page, styled after the Melt logo ("MELT" wide and heavy, tagline "BELLY MELTS YOUR MIND" underneath, centred; profile icon menu with name, role and Sign out on the right when logged in). Below the header is `.tab-bar` holding an icon tray (a rounded tray). Inactive tabs show only an outlined icon (tooltip with the name). The active tab shows icon + name inside a glowing capsule outline (only the outline glows; no underline or bottom light, which the developer rejected), not a solid fill (the developer doesn't want orange for the active tab). **Per theme (decided 2026-11-27):** the light theme is subtle and calm: a white header with charcoal text and a thin border, a white tray with grey icons, a soft charcoal capsule outline, and soft-peach main buttons with brown text (picked from a preview of 6 options; the developer rejected black bars, orange-red, near-black and warm-grey buttons in light). The dark theme has a black header, a dark tray, a neon white capsule and muted-terracotta buttons (picked from a dark preview of 6 options). All of it is `--header-*`, `--tray-*` and `--brand` tokens with `light-dark()` values. Page content goes below it. The header and the `.tab-bar` are both `position: sticky` (header at top 0, tab bar at `--header-height`), so they stay fixed and only the page content scrolls; the window still does the scrolling (keeps Material overlays and mobile browser behaviour simple; don't switch to an inner scroll container). `html` has `scroll-padding-top` so focused fields aren't hidden under them. Tab tooltips are desktop-only: `[matTooltipDisabled]="!hasMouse"` (`hasMouse` = `matchMedia('(hover: hover) and (pointer: fine)')`, checked once). Don't add `title` attributes or tooltips to nav items that show on phones. On phones the tray scrolls sideways: hidden scrollbar, snap, CSS-only edge glows as scroll hints, and the active tab is centred after each navigation (`revealActiveTab()`). To add a screen, add `{ path, label, icon }` to the `allTabs` array in `app.component.ts`, using a Material Icons Outlined name. Header height is `--header-height` in styles.scss.
- Numbers and money use the Indian format app-wide (`LOCALE_ID` 'en-IN' + `DEFAULT_CURRENCY_CODE` 'INR' in app.config, decided 2026-11-29): ₹30,42,237, not ₹3,042,237. Use the currency/number pipes, or `toLocaleString('en-IN')` in TypeScript; never hard-code 'en-US'.
- Theming: light and dark. Never hard-code colours. Use the tokens in `styles.scss` (`--text`, `--surface`, `--brand`, `--on-brand`, `--shadow`, ...), each defined with `light-dark(light, dark)`. Add a dark value for any new token. `ThemeService` (Light/Dark only, no System option; first visit starts with the device setting; in the profile menu) sets `html.theme-light` or `html.theme-dark` and updates `<meta name="color-scheme">` (index.html also has `theme-color` #000 for the phone browser bar). Material panels and pop-ups (card, table, dialog, paginator, select panel, autocomplete, datepicker) are overridden to `var(--surface)` in styles.scss; when you use a new Material component with its own background, add its override too. Autofill is restyled in styles.scss. `theme.service.spec.ts` checks every themed colour switches; add new tokens to its list.
- `src/styles.scss`: shared design (CSS variables, Material overrides, `.form-grid`, `.form-actions`, `.form-card`, `.table-card`, mat-table styles, `.alert`, `.qty-*`, `.section-title`). Component SCSS holds only screen-specific styles (budget 4 kB).
- Owner-only UI is hidden with `isOwner()`, but the database must also enforce every rule.
- Bundle budget raised to 750 kB warning / 1.5 MB error because supabase-js is large.

## Deployment
- GitHub: https://github.com/surenachu/melt (private), remote `origin`, branch `main`. First push 2026-11-26. Push from this sandbox needs `$env:GIT_TERMINAL_PROMPT='1'; $env:GCM_INTERACTIVE='always'` so Git Credential Manager can use the saved login.
- **Live site: https://melt-self.vercel.app** (Vercel production domain, Hobby plan, project "melt"). First deployed 2026-11-26.
- Supabase Auth URL Configuration: Site URL = https://melt-self.vercel.app; Redirect URLs = https://melt-self.vercel.app/** and http://localhost:4200/** (needed for invite and password-reset email links).
- Hosting: Vercel, connected to the GitHub repo (Angular is detected automatically; build `ng build`, output `dist/melt/browser`). Each push to `main` redeploys.
- `vercel.json` rewrites every path to `/index.html` so refreshing or opening deep links (/pantry, /stock-in…) works. Real files (JS, CSS, icons) are still served directly.
- Supabase > Authentication > URL Configuration must list the live Vercel address (Site URL + Redirect URLs), or login on the live site fails.
- Only the publishable key is in the repo. Checked before the first push (2026-11-26): no secret key, service-role key, DB password or .env in the code or history.

## Dev environment notes
- Git is at `C:\Program Files\Git\cmd`. If `git` is not recognised in a shell, prepend it: `$env:Path = "C:\Program Files\Git\cmd;" + $env:Path` (restarting VS Code also fixes it).
- LF→CRLF warnings on commit are harmless.


## Still needed from the shop
Start the routine: every purchase in Stock In, a weekly closing-time Stock Count, and daily Net Sales + bill count. The first full week of counts gives the first exact food cost %.