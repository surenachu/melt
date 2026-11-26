import { Component, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Unit } from '../../models/raw-material';
import { UnitLabelPipe } from '../../pipes/unit-label.pipe';

// A quantity with its unit, for table cells: <app-qty [value]="12.5" unit="kg" />
//
// The unit goes in a fixed-width slot (.qty-unit in styles.scss), so in a
// right-aligned column every number ends at the same place, whether the
// unit after it is "kg", "L" or "pieces".
@Component({
  selector: 'app-qty',
  imports: [DecimalPipe, UnitLabelPipe],
  template: `<span class="qty-num">{{ value() | number: digits() }}</span><span class="qty-unit">{{
      unit() | unitLabel: value()
    }}</span>`,
  host: { class: 'qty' }
})
export class QtyComponent {
  readonly value = input<number | null | undefined>(null);
  readonly unit = input<Unit | null | undefined>(null);
  /** DecimalPipe format; default shows up to 3 decimals (e.g. 2.75 kg). */
  readonly digits = input('1.0-3');
}
