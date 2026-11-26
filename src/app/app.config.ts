import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { MAT_ICON_DEFAULT_OPTIONS } from '@angular/material/icon';

import { routes } from './app.routes';

// Material form defaults (outline fields, datepicker) are NOT set here:
// see utils/material-forms.ts, which each screen provides, so that code
// loads with the screens instead of with the app.
export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    // Angular Material components (dialogs, menus, tooltips, ripples…) need
    // animations. "Async" loads the animation code lazily, so the first page
    // loads faster.
    provideAnimationsAsync(),
    // <mat-icon> uses the outlined icon style everywhere (font loaded in index.html).
    { provide: MAT_ICON_DEFAULT_OPTIONS, useValue: { fontSet: 'material-icons-outlined' } }
  ]
};
