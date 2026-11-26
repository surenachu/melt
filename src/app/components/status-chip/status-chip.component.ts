import { Component, input } from '@angular/core';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';

export type StatusTone = 'ok' | 'warn' | 'danger' | 'neutral';

// A small, non-clickable Material chip for statuses in tables:
//   <app-status-chip tone="warn" icon="priority_high" label="Low" />
@Component({
  selector: 'app-status-chip',
  imports: [MatChipsModule, MatIconModule],
  template: `
    <mat-chip-set>
      <mat-chip [class]="'tone-' + tone()" [disableRipple]="true">
        @if (icon()) {
          <mat-icon matChipAvatar>{{ icon() }}</mat-icon>
        }
        {{ label() }}
      </mat-chip>
    </mat-chip-set>
  `,
  styleUrl: './status-chip.component.scss'
})
export class StatusChipComponent {
  readonly label = input.required<string>();
  readonly tone = input<StatusTone>('neutral');
  readonly icon = input<string>();
}
