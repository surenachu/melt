import { TestBed } from '@angular/core/testing';
import { QtyComponent } from './qty.component';

describe('QtyComponent', () => {
  function render(value: number | null, unit: 'kg' | 'pcs' | 'slices' | 'L' | null) {
    const fixture = TestBed.createComponent(QtyComponent);
    fixture.componentRef.setInput('value', value);
    fixture.componentRef.setInput('unit', unit);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return {
      num: el.querySelector('.qty-num')?.textContent?.trim(),
      unit: el.querySelector('.qty-unit')?.textContent?.trim()
    };
  }

  it('shows the number and unit in separate parts', () => {
    expect(render(12.5, 'kg')).toEqual({ num: '12.5', unit: 'kg' });
  });

  it('uses the display name and singular/plural for units', () => {
    expect(render(3, 'pcs').unit).toBe('pieces');
    expect(render(1, 'pcs').unit).toBe('piece');
  });

  it('formats up to 3 decimals', () => {
    expect(render(2.75, 'kg').num).toBe('2.75');
    expect(render(1.23456, 'L').num).toBe('1.235');
  });
});
