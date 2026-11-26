import { signal } from '@angular/core';
import { clientPager } from './pagination';

describe('clientPager', () => {
  const numbers = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

  it('shows the first page by default', () => {
    const pager = clientPager(signal(numbers(25)), 10);
    expect(pager.page()).toEqual(numbers(10));
    expect(pager.length()).toBe(25);
  });

  it('moves to another page and page size', () => {
    const pager = clientPager(signal(numbers(25)), 10);
    pager.onPage({ pageIndex: 2, pageSize: 10, length: 25 });
    expect(pager.page()).toEqual([21, 22, 23, 24, 25]);

    pager.onPage({ pageIndex: 0, pageSize: 25, length: 25 });
    expect(pager.page().length).toBe(25);
  });

  it('falls back to the last page when rows shrink', () => {
    const rows = signal(numbers(25));
    const pager = clientPager(rows, 10);
    pager.onPage({ pageIndex: 2, pageSize: 10, length: 25 });

    rows.set(numbers(15)); // page 3 no longer exists
    expect(pager.pageIndex()).toBe(1);
    expect(pager.page()).toEqual([11, 12, 13, 14, 15]);
  });

  it('handles an empty list', () => {
    const pager = clientPager(signal<number[]>([]), 10);
    expect(pager.page()).toEqual([]);
    expect(pager.pageIndex()).toBe(0);
  });
});
