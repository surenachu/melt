import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  const html = document.documentElement;

  beforeEach(() => {
    localStorage.removeItem('melt-theme');
    html.classList.remove('theme-light', 'theme-dark');
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    localStorage.removeItem('melt-theme');
    html.classList.remove('theme-light', 'theme-dark');
  });

  it('first visit starts with the device setting, as light or dark', () => {
    const service = TestBed.inject(ThemeService);
    TestBed.flushEffects();
    const deviceDark = matchMedia('(prefers-color-scheme: dark)').matches;
    expect(service.mode()).toBe(deviceDark ? 'dark' : 'light');
    expect(html.classList.contains(deviceDark ? 'theme-dark' : 'theme-light')).toBeTrue();
  });

  it('applies and saves dark mode', () => {
    const service = TestBed.inject(ThemeService);
    service.set('dark');
    TestBed.flushEffects();
    expect(html.classList.contains('theme-dark')).toBeTrue();
    expect(localStorage.getItem('melt-theme')).toBe('dark');
  });

  it('switching from dark to light swaps the class and saves it', () => {
    const service = TestBed.inject(ThemeService);
    service.set('dark');
    TestBed.flushEffects();
    service.set('light');
    TestBed.flushEffects();
    expect(html.classList.contains('theme-dark')).toBeFalse();
    expect(html.classList.contains('theme-light')).toBeTrue();
    expect(localStorage.getItem('melt-theme')).toBe('light');
  });

  it('restores a saved choice', () => {
    localStorage.setItem('melt-theme', 'dark');
    const service = TestBed.inject(ThemeService);
    expect(service.mode()).toBe('dark');
  });

  it('tells the browser which theme is in use (meta color-scheme)', () => {
    const meta = document.createElement('meta');
    meta.name = 'color-scheme';
    meta.content = 'light dark';
    document.head.appendChild(meta);
    try {
      const service = TestBed.inject(ThemeService);
      service.set('dark');
      TestBed.flushEffects();
      expect(meta.content).toBe('dark');
      service.set('light');
      TestBed.flushEffects();
      expect(meta.content).toBe('light');
    } finally {
      meta.remove();
    }
  });
});

// Uses the real global stylesheet (loaded by the test runner): every themed
// colour must actually change between the forced Light and Dark themes.
describe('Theme colours', () => {
  const html = document.documentElement;

  afterEach(() => html.classList.remove('theme-light', 'theme-dark'));

  function colours(theme: 'light' | 'dark'): Record<string, string> {
    html.classList.remove('theme-light', 'theme-dark');
    html.classList.add('theme-' + theme);
    const probe = document.createElement('div');
    document.body.appendChild(probe);
    const read = (cssVar: string) => {
      probe.style.color = `var(${cssVar})`;
      return getComputedStyle(probe).color; // resolved rgb(), so light-dark() is evaluated
    };
    const result: Record<string, string> = {
      body: getComputedStyle(document.body).backgroundColor,
      ...Object.fromEntries(
        [
          '--bg',
          '--surface',
          '--text',
          '--muted',
          '--border',
          '--brand',
          '--on-brand',
          '--brand-strong',
          '--on-danger',
          '--danger',
          '--warn',
          '--ok',
          '--header-bg',
          '--header-text',
          '--tray-bg',
          '--tray-icon',
          '--tray-active',
          '--tray-glow-edge',
          '--mat-sys-surface', // Material's own colours follow too
          '--mat-sys-on-surface',
          '--mat-sys-primary'
        ].map(v => [v, read(v)])
      )
    };
    probe.remove();
    return result;
  }

  it('switches every themed colour between light and dark', () => {
    const light = colours('light');
    const dark = colours('dark');
    for (const key of Object.keys(light)) {
      expect(dark[key]).withContext(key).not.toBe(light[key]);
    }
  });

  it('uses a light page in Light and a dark page in Dark', () => {
    expect(colours('light')['body']).toBe('rgb(245, 245, 244)');
    expect(colours('dark')['body']).toBe('rgb(20, 18, 16)');
  });
});
