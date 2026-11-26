import { Provider } from '@angular/core';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS, MatFormFieldDefaultOptions } from '@angular/material/form-field';
import { MAT_DATE_LOCALE, MatDateFormats, provideNativeDateAdapter } from '@angular/material/core';

// Shared Material form setup. Add `providers: [MATERIAL_FORM_PROVIDERS]` to
// every screen with form fields. It lives on the (lazy-loaded) screens,
// not in app.config, so the form-field and datepicker code stays out of
// the app's first download.

// How the datepicker shows dates: "27 Nov 2026".
const DATE_FORMATS: MatDateFormats = {
  parse: { dateInput: null },
  display: {
    dateInput: { day: 'numeric', month: 'short', year: 'numeric' },
    monthYearLabel: { month: 'short', year: 'numeric' },
    dateA11yLabel: { day: 'numeric', month: 'long', year: 'numeric' },
    monthYearA11yLabel: { month: 'long', year: 'numeric' }
  }
};

export const MATERIAL_FORM_PROVIDERS: Provider[] = [
  // Every <mat-form-field> is the outline style. "dynamic" = the space for
  // hints/errors under a field only appears when there is one.
  {
    provide: MAT_FORM_FIELD_DEFAULT_OPTIONS,
    useValue: { appearance: 'outline', subscriptSizing: 'dynamic' } satisfies MatFormFieldDefaultOptions
  },
  // Datepicker works with plain JS Date objects; convert to 'YYYY-MM-DD'
  // with toIsoDate() (utils/date.ts) before saving.
  provideNativeDateAdapter(DATE_FORMATS),
  { provide: MAT_DATE_LOCALE, useValue: 'en-IN' }
];
