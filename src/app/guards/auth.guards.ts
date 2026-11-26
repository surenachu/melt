import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

// Guards only control which screens are shown. The real protection is
// RLS in the database: even if someone bypassed a guard, Supabase would
// return no data to a logged-out user.

/** Pages that need a logged-in user. */
export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.ready;
  return auth.session() && auth.profile() ? true : router.createUrlTree(['/login']);
};

/** Owner-only pages (use after authGuard). Staff are sent to the Pantry. */
export const ownerGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.ready;
  return auth.isOwner() ? true : router.createUrlTree(['/pantry']);
};

/** The login page: logged-in users are sent into the app instead. */
export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.ready;
  return auth.session() && auth.profile() ? router.createUrlTree(['/pantry']) : true;
};
