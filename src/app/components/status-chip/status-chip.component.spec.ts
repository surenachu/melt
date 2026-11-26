import { TestBed } from '@angular/core/testing';
import { StatusChipComponent } from './status-chip.component';

describe('StatusChipComponent', () => {
  function render(inputs: { label: string; tone?: string; icon?: string }) {
    const fixture = TestBed.createComponent(StatusChipComponent);
    for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows the label with the tone class', () => {
    const el = render({ label: 'Low', tone: 'warn' });
    const chip = el.querySelector('mat-chip')!;
    expect(chip.textContent).toContain('Low');
    expect(chip.classList).toContain('tone-warn');
  });

  it('is neutral with no icon by default', () => {
    const el = render({ label: 'Inactive' });
    expect(el.querySelector('mat-chip')!.classList).toContain('tone-neutral');
    expect(el.querySelector('mat-icon')).toBeNull();
  });

  it('shows the icon when given', () => {
    const el = render({ label: 'OK', tone: 'ok', icon: 'check' });
    expect(el.querySelector('mat-icon')!.textContent).toContain('check');
  });
});
