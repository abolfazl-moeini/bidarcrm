import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const iranDir = join(process.cwd(), '..', '..', 'extensions', 'bidar-iran', 'Resources');

function loadJson(relative: string): any {
  return JSON.parse(readFileSync(join(iranDir, relative), 'utf8'));
}

describe('Contact identity fields (§26)', () => {
  it('declares marital status and education in Contact metadata with Persian labels', () => {
    const entityDefs = loadJson('metadata/entityDefs/Contact.json');
    expect(entityDefs.fields.maritalStatus.type).toBe('enum');
    expect(entityDefs.fields.maritalStatus.options).toEqual(
      expect.arrayContaining(['Single', 'Married']),
    );
    expect(entityDefs.fields.education.type).toBe('enum');
    const i18n = loadJson('i18n/fa_IR/Contact.json');
    expect(i18n.fields.maritalStatus).toBe('وضعیت تاهل');
    expect(i18n.fields.education).toBe('تحصیلات');
    expect(i18n.options?.maritalStatus?.Married).toBe('متاهل');
  });
});
