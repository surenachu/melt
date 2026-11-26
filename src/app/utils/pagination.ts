import { Signal, computed, signal } from '@angular/core';
import { PageEvent } from '@angular/material/paginator';

// Page sizes offered by every table's paginator.
export const PAGE_SIZE_OPTIONS = [10, 25, 50];
export const DEFAULT_PAGE_SIZE = 10;

/**
 * Pagination for a list that is already fully loaded in the browser
 * (small tables such as Ingredients and Pantry).
 *
 * Usage:
 *   readonly pager = clientPager(this.rows);
 *   template: @for (r of pager.page(); ...)
 *             <mat-paginator [length]="pager.length()" [pageIndex]="pager.pageIndex()"
 *                            [pageSize]="pager.pageSize()" (page)="pager.onPage($event)" />
 */
export function clientPager<T>(rows: Signal<T[]>, initialPageSize = DEFAULT_PAGE_SIZE) {
  const requestedIndex = signal(0);
  const pageSize = signal(initialPageSize);

  const length = computed(() => rows().length);

  // If rows are removed or filtered and the current page no longer exists,
  // fall back to the last page that does.
  const pageIndex = computed(() => {
    const lastPage = Math.max(0, Math.ceil(length() / pageSize()) - 1);
    return Math.min(requestedIndex(), lastPage);
  });

  const page = computed(() => {
    const start = pageIndex() * pageSize();
    return rows().slice(start, start + pageSize());
  });

  return {
    page,
    length,
    pageIndex,
    pageSize,
    onPage(event: PageEvent): void {
      requestedIndex.set(event.pageIndex);
      pageSize.set(event.pageSize);
    },
    firstPage(): void {
      requestedIndex.set(0);
    }
  };
}
