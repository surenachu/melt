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

## Progress so far
- Supabase project created (Data API on, auto-expose tables on, RLS on by default)
- Angular project "melt" created with SCSS, no SSR
- supabase-js installed; environments generated (add supabaseUrl and supabaseKey)
- Next: SupabaseService (single shared client), then create Phase 1 tables in Supabase via SQL with RLS policies

## Still needed from the shop owner
Exact Petpooja menu names, recipe quantities, a sample sales export, and opening stock levels.