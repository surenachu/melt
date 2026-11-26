// Today's date as 'YYYY-MM-DD' in the browser's local time zone (IST).
// Don't use new Date().toISOString() for this: it gives the UTC date,
// which is still "yesterday" between midnight and 5:30 am in India.
export function todayLocal(): string {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}
