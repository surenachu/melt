import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { ConfirmData, ConfirmDialogComponent } from '../components/confirm-dialog/confirm-dialog.component';

// Replaces the browser's confirm(): `if (!(await confirm.ask({...}))) return;`
// Only the lazy-loaded screens use it, so the dialog code isn't in the first download.
@Injectable({ providedIn: 'root' })
export class ConfirmService {
  private readonly dialog = inject(MatDialog);

  async ask(data: ConfirmData): Promise<boolean> {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      data,
      width: '420px',
      maxWidth: 'calc(100vw - 32px)'
    });
    return (await firstValueFrom(ref.afterClosed())) === true;
  }
}
