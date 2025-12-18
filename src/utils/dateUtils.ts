export function formatDateToYYYYMMDD(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalDate(dateString: string): Date {
  const date = new Date(dateString + 'T00:00:00');
  return date;
}

export function formatLocalDate(dateString: string, locale: string = 'en-GB'): string {
  return parseLocalDate(dateString).toLocaleDateString(locale);
}
