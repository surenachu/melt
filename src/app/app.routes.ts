import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './guards/auth.guards';
import { LoginComponent } from './pages/login/login.component';
import { RawMaterialsComponent } from './pages/raw-materials/raw-materials.component';
import { StockInComponent } from './pages/stock-in/stock-in.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent, canActivate: [guestGuard] },
  { path: 'raw-materials', component: RawMaterialsComponent, canActivate: [authGuard] },
  { path: 'stock-in', component: StockInComponent, canActivate: [authGuard] },
  // Raw Materials is the landing page until the Dashboard (build phase 3) exists.
  { path: '', redirectTo: 'raw-materials', pathMatch: 'full' },
  { path: '**', redirectTo: 'raw-materials' }
];
