import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './guards/auth.guards';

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
    path: 'stock-count',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/stock-count/stock-count.component').then(m => m.StockCountComponent)
  },
  // Old address, kept so saved links/bookmarks still work.
  { path: 'raw-materials', redirectTo: 'pantry' },
  // Pantry is the landing page until the Dashboard (build phase 3) exists.
  { path: '', redirectTo: 'pantry', pathMatch: 'full' },
  { path: '**', redirectTo: 'pantry' }
];
