// One row of public.imports: an uploaded file and what it added.
export interface ImportRecord {
  id: number;
  kind: 'workbook' | 'orders';
  file_name: string;
  period: string; // 'YYYY-MM-01'
  counts: Record<string, number>;
  uploaded_at: string;
}
