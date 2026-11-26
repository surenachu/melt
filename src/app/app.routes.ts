import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './guards/auth.guards';
import { LoginComponent } from './pages/login/login.component';
import { PantryComponent } from './pages/pantry/pantry.component';
import { IngredientsComponent } from './pages/ingredients/ingredients.component';
import { StockInComponent } from './pages/stock-in/stock-in.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent, canActivate: [guestGuard] },
  { path: 'pantry', component: PantryComponent, canActivate: [authGuard] },
  { path: 'ingredients', component: IngredientsComponent, canActivate: [authGuard] },
  { path: 'stock-in', component: StockInComponent, canActivate: [authGuard] },
  // Old address, kept so saved links/bookmarks still work.
  { path: 'raw-materials', redirectTo: 'pantry' },
  // Pantry is the landing page until the Dashboard (build phase 3) exists.
  { path: '', redirectTo: 'pantry', pathMatch: 'full' },
  { path: '**', redirectTo: 'pantry' }
];
