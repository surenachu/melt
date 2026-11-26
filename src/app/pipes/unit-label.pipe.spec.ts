import { UnitLabelPipe } from './unit-label.pipe';

describe('UnitLabelPipe', () => {
  const pipe = new UnitLabelPipe();

  it('shows pcs as pieces', () => {
    expect(pipe.transform('pcs')).toBe('pieces');
  });

  it('uses the singular for one', () => {
    expect(pipe.transform('pcs', 1)).toBe('piece');
    expect(pipe.transform('pcs', 'one')).toBe('piece');
    expect(pipe.transform('slices', 1)).toBe('slice');
  });

  it('uses the plural for other quantities', () => {
    expect(pipe.transform('pcs', 3)).toBe('pieces');
    expect(pipe.transform('pcs', 0.5)).toBe('pieces');
  });

  it('leaves kg and L unchanged', () => {
    expect(pipe.transform('kg', 1)).toBe('kg');
    expect(pipe.transform('L')).toBe('L');
  });

  it('returns empty text for a missing unit', () => {
    expect(pipe.transform(null)).toBe('');
  });
});
