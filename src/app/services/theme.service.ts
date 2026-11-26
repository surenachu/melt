import { DOCUMENT } from '@angular/common';
import { Injectable, effect, inject, signal } from '@angular/core';

export type ThemeMode = 'system' | 'light' | 'dark';

// Must match the inline script in index.html.
const STORAGE_KEY = 'melt-theme';
// Header background per theme (--header-bg in styles.scss), used for the
// phone browser bar colour.
const HEADER_LIGHT = '#ffffff';
const HEADER_DARK = '#000000';

// Light / dark theme. 'system' follows the device setting.
// The choice is saved in this browser only (localStorage): it's a
// personal display preference, not shop data, so it doesn't go to Supabase.
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly html = this.document.documentElement;

  readonly mode = signal<ThemeMode>(readSaved());

  constructor() {
    // Runs now and again whenever mode changes.
    effect(() => {
      const mode = this.mode();
      this.html.classList.toggle('theme-light', mode === 'light');
      this.html.classList.toggle('theme-dark', mode === 'dark');
      // Tell the browser too, so its own parts (scrollbars, autofill, native
      // controls) use the chosen theme.
      this.document
        .querySelector('meta[name="color-scheme"]')
        ?.setAttribute('content', mode === 'system' ? 'light dark' : mode);
      // Phone browser bar = header colour. In System mode each meta keeps
      // its own colour (it has a prefers-color-scheme media query).
      this.document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach(meta => {
        const forDark = mode === 'dark' || (mode === 'system' && meta.media.includes('dark'));
        meta.content = forDark ? HEADER_DARK : HEADER_LIGHT;
      });
      save(mode);
    });
  }

  set(mode: ThemeMode): void {
    this.mode.set(mode);
  }
}

// localStorage can be blocked (private mode, strict settings), so every
// access is wrapped in try/catch and falls back to 'system'.
function readSaved(): ThemeMode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'light' || saved === 'dark' ? saved : 'system';
  } catch {
    return 'system';
  }
}

function save(mode: ThemeMode): void {
  try {
    if (mode === 'system') localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Not saved; the theme still applies for this visit.
  }
}
