export type CsvPreview = {
  headers: string[];
  rows: string[][];
  valuesByColumn: string[][];
};

/** Parse comma separated text using RFC 4180 quoting, including escaped quotes and CRLF. */
export function parseCsv(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = '';
  let quoted = false;

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index]!;
    if (quoted) {
      if (char === '"' && input[index + 1] === '"') {
        value += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        value += char;
      }
      continue;
    }
    if (char === '"' && value === '') quoted = true;
    else if (char === ',') {
      row.push(value.trim());
      value = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[index + 1] === '\n') index += 1;
      row.push(value.trim());
      value = '';
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
    } else value += char;
  }

  if (quoted) throw new Error('فایل CSV دارای کوتیشن بسته‌نشده است.');
  row.push(value.trim());
  if (row.some((cell) => cell !== '')) rows.push(row);
  return rows;
}

export function previewCsv(input: string, hasHeaderRow: boolean): CsvPreview {
  const parsed = parseCsv(input);
  if (parsed.length === 0) return { headers: [], rows: [], valuesByColumn: [] };
  const width = Math.max(...parsed.map((row) => row.length));
  const headers = hasHeaderRow
    ? Array.from({ length: width }, (_, index) => parsed[0]?.[index] || `ستون ${index + 1}`)
    : Array.from({ length: width }, (_, index) => `ستون ${(index + 1).toString().replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]!)}`);
  const rows = parsed.slice(hasHeaderRow ? 1 : 0).map((row) =>
    Array.from({ length: width }, (_, index) => row[index] || '')
  );
  const valuesByColumn = headers.map((_, column) => [...new Set(rows.map((row) => row[column]!).filter(Boolean))]);
  return { headers, rows, valuesByColumn };
}

export function applyValueMap(value: string, mapping: Record<string, string> = {}): string {
  return Object.prototype.hasOwnProperty.call(mapping, value) ? mapping[value]! : value;
}

const toAsciiDigits = (value: string) => value.replace(/[۰-۹٠-٩]/g, (digit) =>
  String('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩'.indexOf(digit) % 10)
);

export function validateImportRow(row: { name?: string; phoneNumber?: string }): string | null {
  if (!row.name?.trim()) return 'نام الزامی است.';
  const rawPhone = toAsciiDigits(row.phoneNumber || '').trim();
  if (!rawPhone) return null;
  if (/[eE][+-]?\d/.test(rawPhone)) return 'شماره تلفن با قالب علمی معتبر نیست.';
  const normalized = rawPhone.replace(/[\s()-]/g, '');
  if (!/^(?:09\d{9}|\+?989\d{9})$/.test(normalized)) return 'شماره تلفن معتبر نیست.';
  return null;
}
