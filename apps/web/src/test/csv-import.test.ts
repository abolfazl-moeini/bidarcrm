import { describe, expect, it } from 'vitest';
import { applyValueMap, parseCsv, previewCsv, validateImportRow } from '../features/import/csv-import';

describe('CSV import planning', () => {
  it('parses quoted delimiters, escaped quotes, and CRLF rows', () => {
    expect(parseCsv('نام,شرح\r\nسارا,"گفت \""سلام\"""\r\n')).toEqual([
      ['نام', 'شرح'], ['سارا', 'گفت "سلام"'],
    ]);
  });

  it('builds column options and unique values with and without a header row', () => {
    expect(previewCsv('نام,وضعیت\nسارا,جدید\nعلی,جدید', true)).toEqual({
      headers: ['نام', 'وضعیت'], rows: [['سارا', 'جدید'], ['علی', 'جدید']],
      valuesByColumn: [['سارا', 'علی'], ['جدید']],
    });
    expect(previewCsv('سارا,جدید\nعلی,جدید', false).headers).toEqual(['ستون ۱', 'ستون ۲']);
  });

  it('applies explicit value conversions and rejects scientific-notation phone numbers', () => {
    expect(applyValueMap('جدید', { جدید: 'Qualification' })).toBe('Qualification');
    expect(validateImportRow({ name: 'سارا رضایی', phoneNumber: '9E+09' })).toContain('شماره تلفن');
    expect(validateImportRow({ name: '', phoneNumber: '09123456789' })).toContain('نام');
    expect(validateImportRow({ name: 'سارا رضایی', phoneNumber: '۰۹۱۲۳۴۵۶۷۸۹' })).toBeNull();
  });
});
