# Feature Progress

What the Melt KNK Inventory app can do, how it got there, and what's next.

**How to keep this file:** record **major** developments only: a new feature, a big redesign, a change of plan, or an important decision. Small fixes and tweaks (colours, spacing, a glow, a bug) don't get their own entry; update the feature's description if the result matters, otherwise leave it to the git history. Update this file in the same commit as the work.

---

## At a glance

| Area | Status | What it does |
|------|--------|--------------|
| Setup & hosting | ✅ Done | Angular 19 + Supabase, live on Vercel, auto-deploys on push |
| Login & roles | ✅ Done | Email login; owner can do everything, staff can add entries only |
| App look & navigation | ✅ Done | Melt-branded header, icon tab tray, light/dark theme, full Material design |
| Ingredients & Pantry | ✅ Done | Master list of ingredients; Pantry shows expected stock, last count and gap, plus the weekly count |
| Stock In | ✅ Done | Record deliveries and what was paid |
| Waste Log | ✅ Done | Record wasted stock with a reason |
| Stock count (in Pantry) | ✅ Built (migration to run) | Blind weekly count inside Pantry; stock resets to the count and differences are recorded |
| Daily Sales | ✅ Built (migration to run) | Type in each day's Net Sales and bill count from Petpooja |
| Food Cost | ✅ Built (migration to run) | Food cost % per week or month, per ingredient, with a 6-week trend |
| Monthly upload (workbook + Petpooja orders) | ✅ Built (migration to run) | Upload two Excel files a month; preview, checks, one-step import, undo |
| Reports | ✅ Phase 1 built (migration to run) | Overview, Expenses (click a heading → its bills), Orders by channel and day, Compare any two months, Bills register |
| Menu, recipes, automatic consumption | ⏸ Parked | Dropped after talking to the owner (see the 27 Nov milestone) |
| Dashboard, Reports, Low-stock alerts | ⏳ Next | Build phase 3 |

---

## Milestones

### 26 Nov 2026: Foundation and build phase 1
- **Project set up**: Angular 19 (standalone, signals, SCSS) and Supabase project `melt-inventory` (Mumbai). One shared Supabase client; only the publishable key is in the code.
- **Database (phase 1 migration)**: `profiles` (roles), `raw_materials`, `stock_in`, `waste_log`, `stock_counts`. Every table has row-level security. Triggers keep `current_stock` correct, so the app never calculates stock itself.
- **Login and roles**: login screen, route guards, owner / staff roles. Public sign-ups are off, and new users are added in Supabase.
- **Ingredients and Pantry**: split into two tabs. Ingredients is the master list; Pantry shows live stock.
- **Stock In, Waste Log and Stock Count** screens built. **Build phase 1 complete.**
- **App look**: black Melt header (logo style), a dark icon tray for tabs, light and dark themes, floating paginators, aligned quantity columns.
- **Deployed**: private GitHub repo plus Vercel at https://melt-self.vercel.app.

### 27 Nov 2026: Change of plan → Daily Sales and Food Cost
- The shop owner said gram-by-gram recipes don't work here: usage varies day to day and groceries are bought weekly. They measure food cost **in total, per week or month**.
- So recipes, the Petpooja upload and automatic consumption were **parked**. Instead:
  - **Daily Sales**: Net Sales and bill count, typed in from Petpooja's Day End Summary (no file export needed).
  - **Food Cost report**: used = opening count + bought − closing count, then food cost % = cost of what was used ÷ net sales.
- Phase 2 migration: `daily_sales` table and the `food_cost_report()` database function.

### 27 Nov 2026: Full Material design
- Every screen now uses Angular Material: outline fields (12px rounded), datepickers, Material buttons, cards, tables, status chips, a confirm dialog for deletes, snackbar messages and progress bars.
- Mobile polish: the tab tray scrolls properly on phones and the Food Cost period picker wraps cleanly.
- The first download stays under the 750 kB budget: form, dialog and table code loads with each screen, and the profile menu loads when first opened.
- **Light theme made subtle**: the black header and tray became white, and the orange-red buttons became soft peach with brown text (the developer picked it from a preview of six colour options). The dark theme is unchanged.

### 29 Nov 2026: Pantry and Stock Count merged
- The two tabs looked the same, so they became one **Pantry** tab with three views: **On hand | Count | History**. The Stock Count tab is gone; old links open the Count view.
- **On hand** now shows Expected stock next to the **last count** (and its date) and the **gap** that count found, plus a "weekly count due" banner.
- **Count** is a **blind count**: the expected number is hidden while counting, so staff type what they really see. Chicken, beef, buns and cheese are marked **Must count**. The result (expected vs counted) is shown after saving.
- Why: once the Petpooja sales upload deducts stock automatically, Pantry becomes "the app's number vs the shelf's number", and the gap shows real losses.
- Migration `20261129000001_pantry_count_merge.sql`: `must_count` on ingredients and the `latest_stock_counts` view.

### 29 Nov 2026: Shop documents → monthly upload and Reports
- The owner shared October's documents (supplier bills, the expense sheet, salaries, GST challan) plus Petpooja's Day End summary and order list. Every line of the owner's October expense sheet was checked against its bills, which found billing errors and purchases far above what sales explain (figures stay in the private, git-ignored analysis file).
- Plan changed: each month the owner uploads **two files**: the **monthly workbook** (one Excel file, one tab per kind of record: Purchases, Bill Totals, Supplier Payments, Expenses, Salaries, Daily Sales + master lists) and **Petpooja's order list**. Bills come on paper from 14+ suppliers, so they are typed into the workbook, not imported from Petpooja.
- Built: the **Upload** tab (preview with checks, then one-step import, undo per upload) and the **Reports** tab. Migration `20261129000002_monthly_upload.sql` adds the tables and functions.
- Decisions: uploads never change Pantry stock; ingredient category and buying pack live in the Ingredients form only; oil tins are 1 L for now (to confirm).

### 2 Dec 2026: Reports phase 1 (owner's requirements document)
- The owner asked for two jobs: **view one month's records** and **compare two months**. Reports became one tab with five views: Overview, Expenses, Orders, Compare, Bills.
- New **report headings** for purchases (Chicken, Beef, Buns, Groceries, Packaging…), set per ingredient and editable by the owner, so totals match how the owner reads the books. Every heading can be opened to show the exact entries behind it.
- Missing data shows as "Not imported", never as ₹0.
- Demo September and November files (made-up, marked DEMO) were made for testing Compare; remove them with Undo before real data for those months.
- Migration `20261202000001_reports_phase1.sql`. Phase 2 (supplier comparison, exports, more filters) and phase 3 (bill attachments, change history, month closing) are next.

---

## Features in detail

### Login & roles
- Roles live in `profiles` (`owner` | `staff`, default staff), created automatically when a user is added in Supabase Auth. The owner can promote someone with SQL (see CLAUDE.md).
- Staff can view and add Stock In, Waste, Stock Counts and Daily Sales. Only the owner can edit, delete, manage ingredients or see Food Cost.
- Guards only decide what's shown; the database (RLS) enforces every rule.
- Known gap: staff see "—" under "Entered by" for other people's entries (they can only read their own profile).

### App look & navigation
- **Header**: "MELT" with "BELLY MELTS YOUR MIND", and a profile menu (name, role, theme switch, sign out).
- **Light vs dark look**: the light theme is calm and subtle: a white header and tray, grey icons, a soft charcoal outline on the active tab, and soft-peach main buttons with brown text. The dark theme keeps the logo look: black header, dark tray, neon white capsule and muted-terracotta buttons (toned down from the bright orange).
- **Tab tray**: dark rounded tray of outlined icons. The active tab shows its name inside a **neon glowing capsule outline**; the icon and name are soft grey. Inactive tabs show their name in a tooltip on desktop only (devices with a mouse). On phones the tray scrolls sideways, shows edge glows when there are more tabs, and centres the active tab.
- **Pinned top**: the header and the tab tray stay fixed at the top; only the page content scrolls underneath them.
- **Theme**: Light or Dark (no "System" option, at the developer's request), saved per browser. A first visit starts with the device's setting. All colours are tokens in `styles.scss` with light and dark values. Everything follows it: our panels, all Material components and pop-ups (dropdowns, suggestions, calendar, dialog), browser autofill, scrollbars and the first paint. Tests check that every themed colour switches.
- **Material**: cards, outline fields, datepickers ("27 Nov 2026"), tables, status chips (OK / Low / Negative…), a Delete confirm dialog, snackbars for success, progress bars for loading. Errors stay inline.
- **Tables**: floating, right-aligned paginator (10 / 25 / 50 rows); quantities line up with the unit after the number; inputs in tables have the unit after the box.

### Ingredients & Pantry
- **Ingredients**: name, unit (kg, pieces, slices, L) and Active / Inactive. Only the owner adds or edits. Inactive ingredients keep their history but disappear from Pantry and every dropdown.
- **Pantry** (landing page), **On hand** view: expected stock, last counted amount and date, the gap that count found, alert level, latest cost per unit and status (OK / Low / Negative). The owner sets each alert level right in the table. A banner shows when the weekly count is due, with a "Count now" button.
- New ingredients start at 0. First stock comes from Stock In or a Stock Count.

### Stock In
- Ingredient, quantity, **total paid** (shows the price per unit), supplier (suggests previous ones) and date (not in the future).
- Adds to stock and sets the ingredient's cost per unit from this delivery. History is paged from the database; the owner can edit or delete, and stock is adjusted automatically.
- Known gap: editing an old delivery's cost doesn't update the ingredient's cost per unit.

### Waste Log
- Ingredient, quantity, reason (common reasons suggested, any text allowed) and date. Shows an estimated value.
- Subtracts from stock. The owner can edit or delete.

### Stock count (Pantry › Count and History)
- A **blind** count sheet of every active ingredient: type what's on the shelf (blank = skip). The expected stock isn't shown while counting. Must-count ingredients come first, and saving without them asks for confirmation. All counts save together, then the result shows expected, counted and difference.
- A banner says when the last count was and when the next is due (every 7 days).
- A count **resets** stock to the counted amount and records expected vs counted. The owner can correct or delete a count.
- Count at **closing time**: Food Cost treats counts as end-of-day.
- Known limitation: entries apply in the order they're saved, not by their date.

### Upload (owner only)
- Two cards: **Monthly workbook** and **Petpooja order list**. Picking a file reads it in the browser and shows what was found (month, bills, purchases, expenses, salaries; or orders, cancelled, sales by channel) and any problems. Errors (missing data, unknown category) must be fixed in the file; warnings (a paper bill that doesn't match its items, a list that stops before month-end) are shown but don't block.
- Import saves the whole file in one step. A workbook can be imported once per month (undo it to replace it); orders already saved are skipped, so a longer re-download only adds new orders.
- Customer names, phones and addresses in Petpooja's file are never saved.
- Uploads history with **Undo** (removes everything that upload added; ingredients, suppliers and staff are kept) and a link to that month's report.

### Reports (owner only)
- One tab, five views; the month (or months) and view stay in the address.
- **Overview**: headline numbers (net sales before/incl. GST, total spend, profit before Swiggy/Zomato commission, food purchases ÷ net sales, orders and average bill), warnings (no orders for some days, profit before commission), sales by channel, the six biggest spend headings, bill checks and price changes.
- **Expenses**: every heading with amount, share, number of bills/entries, suppliers and bill status (all recorded / without bill / needs review). Click a heading for its entries: date, supplier, bill no., item, quantity, amount, payment, bill status, notes and source file, with a check that they add up to the heading total. Also suppliers (billed vs payments recorded) and the top 15 things bought.
- **Orders**: Dine In, Swiggy, Zomato and Pick Up with orders, sales, share, average bill and discounts, plus a Total row; then each day split by channel, with sales and purchases. Days without an order list say "Data not imported".
- **Compare**: pick Month A and Month B (swap button). Summary (net sales, spend, profit, orders, average bill), spend by heading (sort by biggest spend, increase or decrease; "New in …" when a heading wasn't there before), orders and sales per channel with totals, and purchase spend per order (an indicator, not food cost). Click a heading to see its entries in both months. Nothing is saved.
- **Bills**: every purchase line, expense and salary of the month, with search, heading, type and bill-status filters and the total of what's shown.

### Daily Sales
- One entry per day: Net Sales (₹) and bill count from Petpooja's Day End Summary, with the average per bill shown.
- Staff and owner can add; the owner can edit or delete.

### Food Cost (owner only)
- Pick Last / This week, Last / This month, or a custom range.
- Headline numbers: **food cost %**, food cost, net sales, food cost per bill.
- Per ingredient: opening + bought − closing = used, and its cost (used × average price paid). Ingredients without both counts fall back to "what was spent" and are marked ≈.
- Warnings for missing sales days, uncounted ingredients and negative usage (usually a missing delivery).
- 6-week trend table.
- For exact numbers, the shop needs a closing-time Stock Count once a week, every purchase in Stock In, and daily sales entered.

---

## Parked
- **Menu & recipes, Petpooja upload, automatic consumption**: not wanted for now (owner prefers total food cost). Notes for later (modifiers, combos, inconsistent Petpooja names, order types) are in CLAUDE.md under "Food cost approach".

## Next
- **Run the two 29 Nov migrations, in order**: `20261129000001_pantry_count_merge.sql`, then `20261129000002_monthly_upload.sql`, then `20261129000003_report_days_without_orders.sql`. Then upload October's workbook and order list as the first real test.
- Get from the shop: the order list re-downloaded up to 1 Nov, Petpooja's item-wise report, Swiggy/Zomato payout statements, the oil tin size, and the kitchen's real portion weights.
- **Run the phase 2 migration** in Supabase (`20261127000001_phase2_daily_sales_food_cost.sql`) if it hasn't been run. Daily Sales and Food Cost need it.
- Build phase 3: Dashboard, Reports, low-stock alerts.
