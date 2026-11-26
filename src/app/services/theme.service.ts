import { DOCUMENT } from '@angular/common';
import { Injectable, effect, inject, signal } from '@angular/core';

export type ThemeMode = 'system' | 'light' | 'dark';

// Must match the inline script in index.html.
const STORAGE_KEY = 'melt-theme';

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
