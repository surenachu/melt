import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { authGuard, guestGuard, ownerGuard } from './guards/auth.guards';

// Every screen is lazy-loaded (loadComponent): its code is downloaded only
// when the user first opens it, which keeps the app's first load small.
export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/login/login.component').then(m => m.LoginComponent)
  },
  {
    path: 'ingredients',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/ingredients/ingredients.component').then(m => m.IngredientsComponent)
  },
  {
    path: 'pantry',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/pantry/pantry.component').then(m => m.PantryComponent)
  },
  {
    path: 'stock-in',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/stock-in/stock-in.component').then(m => m.StockInComponent)
  },
  {
    path: 'waste-log',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/waste-log/waste-log.component').then(m => m.WasteLogComponent)
  },
  {
    path: 'daily-sales',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/daily-sales/daily-sales.component').then(m => m.DailySalesComponent)
  },
  {
    path: 'food-cost',
    canActivate: [authGuard, ownerGuard],
    loadComponent: () => import('./pages/food-cost/food-cost.component').then(m => m.FoodCostComponent)
  },
  {
    path: 'upload',
    canActivate: [authGuard, ownerGuard],
    loadComponent: () => import('./pages/upload/upload.component').then(m => m.UploadComponent)
  },
  {
    path: 'reports',
    canActivate: [authGuard, ownerGuard],
    loadComponent: () => import('./pages/reports/reports.component').then(m => m.ReportsComponent)
  },
  // Old address, kept so saved links/bookmarks still work.
  { path: 'raw-materials', redirectTo: 'pantry' },
  // Stock Count is now the Count view inside Pantry (merged 2026-11-29).
  {
    path: 'stock-count',
    redirectTo: () => inject(Router).createUrlTree(['/pantry'], { queryParams: { view: 'count' } })
  },
  // Pantry is the landing page until the Dashboard (build phase 3) exists.
  { path: '', redirectTo: 'pantry', pathMatch: 'full' },
  { path: '**', redirectTo: 'pantry' }
];
