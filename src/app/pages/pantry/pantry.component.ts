import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { RawMaterialsService } from '../../services/raw-materials.service';
import { RawMaterial } from '../../models/raw-material';

type StockStatus = 'negative' | 'low' | 'ok';

// Pantry = what is on hand right now. Read-only: stock changes only
// through Stock In, Waste Log and Stock Count. Ingredients are defined on
// the Ingredients tab.
@Component({
  selector: 'app-pantry',
  imports: [DecimalPipe, CurrencyPipe],
  templateUrl: './pantry.component.html',
  styleUrl: './pantry.component.scss'
})
export class PantryComponent implements OnInit {
  private readonly service = inject(RawMaterialsService);

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  private readonly ingredients = signal<RawMaterial[]>([]);

  // Active ingredients only, each with its stock status worked out once
  // here (not in the template).
  readonly rows = computed(() =>
    this.ingredients()
      .filter(m => m.is_active)
      .map(m => ({ ...m, status: statusOf(m) }))
  );

  readonly lowCount = computed(() => this.rows().filter(r => r.status !== 'ok').length);

  ngOnInit(): void {
    this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.ingredients.set(await this.service.list());
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.loading.set(false);
    }
  }
}

function statusOf(m: RawMaterial): StockStatus {
  if (m.current_stock < 0) return 'negative';
  if (m.low_stock_threshold > 0 && m.current_stock <= m.low_stock_threshold) return 'low';
  return 'ok';
}
