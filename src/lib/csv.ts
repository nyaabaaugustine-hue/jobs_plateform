/** Shared CSV export helper used by dashboard tables and lists. */
export type CsvValue = string | number | boolean | null | undefined;

const escapeCsvValue = (value: CsvValue): string => {
  if (value === null || value === undefined) return '';
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/**
 * Downloads the supplied rows as a UTF-8 CSV file. The BOM keeps accents and
 * other non-ASCII characters readable when the file is opened in Excel.
 */
export function exportToCsv(filename: string, rows: Record<string, CsvValue>[]): void {
  if (rows.length === 0) return;

  const headers = Array.from(
    rows.reduce((keys, row) => {
      Object.keys(row).forEach((key) => keys.add(key));
      return keys;
    }, new Set<string>()),
  );

  const lines = [
    headers.map(escapeCsvValue),
    ...rows.map((row) => headers.map((header) => escapeCsvValue(row[header]))),
  ].map((cells) => cells.join(','));

  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** Converts a value into a short, human-readable string for CSV output. */
export const csvText = (value: CsvValue): string => {
  if (value === null || value === undefined || value === '') return '';
  return String(value);
};
