import { DOCUMENT } from '@angular/common';
import { Injectable, effect, inject, signal } from '@angular/core';

// Only two choices (the developer removed "System" on 2026-11-27).
export type ThemeMode = 'light' | 'dark';

// Must match the inline script in index.html.
const STORAGE_KEY = 'melt-theme';
// Header background per theme (--header-bg in styles.scss), used for the
// phone browser bar colour.
const HEADER_LIGHT = '#ffffff';
const HEADER_DARK = '#000000';

// Light / dark theme. The choice is saved in this browser only
// (localStorage): it's a personal display preference, not shop data, so it
// doesn't go to Supabase. On a first visit (nothing saved) it starts with
// the device's current setting, then stays on what the user picks.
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
      // controls) and the phone browser bar match.
      this.document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', mode);
      this.document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach(meta => {
        meta.content = mode === 'dark' ? HEADER_DARK : HEADER_LIGHT;
      });
      save(mode);
    });
  }

  set(mode: ThemeMode): void {
    this.mode.set(mode);
  }
}

// localStorage can be blocked (private mode, strict settings), so every
// access is wrapped in try/catch.
function readSaved(): ThemeMode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // fall through to the device setting
  }
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function save(mode: ThemeMode): void {
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Not saved; the theme still applies for this visit.
  }
}
