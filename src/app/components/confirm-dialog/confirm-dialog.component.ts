import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';

export interface ConfirmData {
  title: string;
  message: string;
  confirmLabel?: string; // default "OK"
  danger?: boolean; // red confirm button (deletes)
}

// Material confirm dialog. Open it through ConfirmService.ask(), not directly.
// Cancel has the initial focus, so pressing Enter by accident doesn't delete.
@Component({
  selector: 'app-confirm-dialog',
  imports: [MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <mat-dialog-content>{{ data.message }}</mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" [mat-dialog-close]="false">Cancel</button>
      <button mat-flat-button type="button" [class.danger-fill]="data.danger" [mat-dialog-close]="true">
        {{ data.confirmLabel ?? 'OK' }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    @use '@angular/material' as mat;
    .danger-fill {
      @include mat.button-overrides((
        filled-container-color: var(--danger),
        filled-label-text-color: var(--on-danger)
      ));
    }
  `
})
export class ConfirmDialogComponent {
  readonly data = inject<ConfirmData>(MAT_DIALOG_DATA);
}
