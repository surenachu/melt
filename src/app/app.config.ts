import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';

import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    // Angular Material components (dialogs, menus, ripples…) need animations.
    // "Async" loads the animation code lazily, so the first page loads faster.
    provideAnimationsAsync()
  ]
};
