export type CsvCell = string | number | null;

function escapeCell(value: CsvCell): string {
  if (value === null) {
    return '';
  }
  const textValue = String(value);
  const guarded =
    /^[=+\-@\t\r]/u.test(textValue) && typeof value === 'string' ? `'${textValue}` : textValue;
  if (/[",\n\r]/u.test(guarded)) {
    return `"${guarded.replaceAll('"', '""')}"`;
  }
  return guarded;
}

export function toCsv(rows: readonly (readonly CsvCell[])[]): string {
  return `${rows.map((row) => row.map(escapeCell).join(',')).join('\r\n')}\r\n`;
}
