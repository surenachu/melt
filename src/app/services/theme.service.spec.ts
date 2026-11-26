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

  it('defaults to system (no theme class)', () => {
    const service = TestBed.inject(ThemeService);
    TestBed.flushEffects();
    expect(service.mode()).toBe('system');
    expect(html.classList.contains('theme-dark')).toBeFalse();
    expect(html.classList.contains('theme-light')).toBeFalse();
  });

  it('applies and saves dark mode', () => {
    const service = TestBed.inject(ThemeService);
    service.set('dark');
    TestBed.flushEffects();
    expect(html.classList.contains('theme-dark')).toBeTrue();
    expect(localStorage.getItem('melt-theme')).toBe('dark');
  });

  it('switching back to system clears the class and the saved choice', () => {
    const service = TestBed.inject(ThemeService);
    service.set('light');
    TestBed.flushEffects();
    service.set('system');
    TestBed.flushEffects();
    expect(html.classList.contains('theme-light')).toBeFalse();
    expect(localStorage.getItem('melt-theme')).toBeNull();
  });

  it('restores a saved choice', () => {
    localStorage.setItem('melt-theme', 'dark');
    const service = TestBed.inject(ThemeService);
    expect(service.mode()).toBe('dark');
  });
});
