import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { OnHandComponent } from './on-hand/on-hand.component';
import { CountSheetComponent } from './count-sheet/count-sheet.component';
import { CountHistoryComponent } from './count-history/count-history.component';

export type PantryView = 'on-hand' | 'count' | 'history';
const VIEWS: PantryView[] = ['on-hand', 'count', 'history'];

// Pantry: the app's number vs the shelf's number, in one tab.
//   On hand  what the app expects (deliveries − waste since the last count),
//            with the last count and the gap it found
//   Count    the blind weekly count of the shelf
//   History  every saved count (owner can correct or delete)
// The view is kept in the address (?view=count) so it survives a refresh
// and old /stock-count links can open it.
@Component({
  selector: 'app-pantry',
  imports: [MatButtonToggleModule, MatIconModule, OnHandComponent, CountSheetComponent, CountHistoryComponent],
  templateUrl: './pantry.component.html',
  styleUrl: './pantry.component.scss'
})
export class PantryComponent {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly views = [
    { value: 'on-hand', label: 'On hand', icon: 'inventory_2' },
    { value: 'count', label: 'Count', icon: 'fact_check' },
    { value: 'history', label: 'History', icon: 'history' }
  ] as const;

  private readonly viewParam = toSignal(this.route.queryParamMap.pipe(map(p => p.get('view'))));
  readonly view = computed<PantryView>(() => {
    const v = this.viewParam() as PantryView;
    return VIEWS.includes(v) ? v : 'on-hand';
  });

  show(view: PantryView): void {
    // replaceUrl: switching views doesn't fill the browser's Back history.
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { view: view === 'on-hand' ? null : view },
      replaceUrl: true
    });
  }
}
