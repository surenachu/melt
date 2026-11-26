import { Pipe, PipeTransform } from '@angular/core';
import { Unit, unitLabel } from '../models/raw-material';

// Shows a unit's display name: {{ 'pcs' | unitLabel }} -> "pieces".
// Singular: {{ unit | unitLabel: 1 }} or {{ unit | unitLabel: 'one' }} -> "piece".
// Pass the quantity to get "1 piece" vs "3 pieces" right:
//   {{ qty }} {{ unit | unitLabel: qty }}
@Pipe({ name: 'unitLabel' })
export class UnitLabelPipe implements PipeTransform {
  transform(unit: Unit | null | undefined, count?: number | 'one' | null): string {
    return unitLabel(unit, count ?? undefined);
  }
}
