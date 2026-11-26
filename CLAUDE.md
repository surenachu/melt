# Melt KNK Inventory App

## Context
Inventory and sales tracking app for the Melt burger outlet on KNK Road, Chennai (a franchise outlet). The franchise uses Petpooja POS; this app is separate and owned by the franchisee. Petpooja has no public data API for restaurants, so sales data comes from Petpooja's daily item-wise sales report (CSV/Excel), uploaded into this app.

## About the developer
Angular front-end developer, new to backend (some past core PHP/MySQL experience). Explain backend concepts, SQL and security decisions briefly as you go. Prefer simple, readable code.

## Tech stack
- Angular (standalone components), SCSS, no SSR/SSG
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
- raw_materials: id, name, unit, current_stock, low_stock_threshold, cost_per_unit
- menu_items: id, name (must match Petpooja names exactly), category, price
- recipes: id, menu_item_id, raw_material_id, quantity_per_item
- stock_in: id, raw_material_id, quantity, cost, supplier, date, entered_by
- waste_log: id, raw_material_id, quantity, reason, date, entered_by
- sales_uploads: id, file_name, report_date, uploaded_by, uploaded_at
- sales_lines: id, upload_id, menu_item_id, quantity_sold, revenue, order_type (dine-in, takeaway, Swiggy, Zomato)
- consumption: id, raw_material_id, date, quantity_used (sales_lines x recipes)
- stock_counts: id, raw_material_id, counted_quantity, date

Stock formula: current = previous + stock_in - consumption - waste. Stock counts show the difference between expected and actual stock.

## Petpooja upload flow
1. Export the day's item-wise sales report from Petpooja.
2. Upload it in the app; parse it with SheetJS or PapaParse.
3. Save rows to sales_lines; flag item names that don't match so they can be mapped once.
4. Calculate consumption from recipes and update stock.

## Screens
Login, Dashboard, Raw Materials, Menu & Recipes, Stock In, Waste Log, Upload Sales, Stock Count, Reports.

## Build phases
1. Supabase tables, raw materials, stock in, waste log, stock count (with RLS)
2. Menu, recipes, Petpooja upload, automatic consumption
3. Dashboard, reports, low-stock alerts
4. Later: demand forecasting, suppliers, Petpooja partner API

## Feature progress tracking
[FEATURE_PROGRESS.md](FEATURE_PROGRESS.md) records every feature's history as numbered per-feature phases (Phase 1, Phase 2, ...). Whenever you build or change a feature, add a new phase there and update its Summary row, in the same commit as the code. Never rewrite past phases.

## Progress so far
- Supabase project created (Data API on, auto-expose tables on, RLS on by default)
- Angular 19 project "melt" created with SCSS, no SSR
- supabase-js installed
- Environments: `environment.ts` (production, used by `ng build`) and `environment.development.ts` (used by `ng serve`) both hold supabaseUrl + publishable key. Production build verified passing.
- `src/app/services/supabase.service.ts`: single shared client (`providedIn: 'root'`, `readonly client`). Inject this service everywhere; never call createClient elsewhere.
- Git repo initialised on `main` (identity: surendranath / buvaneshsurendranath@gmail.com). Commits: initial setup; env + service fix. No remote yet.
- Next: Phase 1 SQL script (run by the developer in the Supabase SQL Editor), after the open decisions below are settled.

## Dev environment notes
- Git is at `C:\Program Files\Git\cmd`. If `git` is not recognised in a shell, prepend it: `$env:Path = "C:\Program Files\Git\cmd;" + $env:Path` (restarting VS Code also fixes it).
- LF→CRLF warnings on commit are harmless.

## Phase 1 decisions (proposed, awaiting developer confirmation)
Proposed by the assistant on 2026-11-26; the developer has not confirmed yet. Confirm before writing the SQL, then move confirmed items into the main sections.
1. Roles storage: add a `profiles` table (id = auth.users.id, full_name, role 'owner' | 'staff'). RLS policies check the role from it.
2. Staff cannot edit (update) entries either, only insert and read; the owner corrects mistakes. Keeps an audit trail.
3. A stock count resets `current_stock` to the counted quantity and records the difference (expected vs counted).
4. OPEN QUESTION: is `stock_in.cost` the total paid for the delivery or the price per unit? Needs the developer's answer.
5. Add `entered_by` to `stock_counts`, matching the other entry tables.

## Still needed from the shop owner
Exact Petpooja menu names, recipe quantities, a sample sales export, and opening stock levels.