import { indiaDate } from './dates';

function csvCell(value) {
  let text = String(value ?? '');
  // Stop spreadsheets running a typed-in value as a formula. Numbers and plain
  // phone numbers are safe as they are.
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text) && !/^\+[\d ]+$/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
}

/** Download rows as a CSV file. The leading BOM makes Excel read it as UTF-8. */
export function downloadCsv(name, headers, rows) {
  const csv = [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `tinitraker_${name}_${indiaDate()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
