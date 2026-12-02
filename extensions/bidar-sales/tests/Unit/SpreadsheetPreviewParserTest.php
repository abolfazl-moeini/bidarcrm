<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Modules\BidarSales\Services\SpreadsheetPreviewParser;
use PHPUnit\Framework\TestCase;

final class SpreadsheetPreviewParserTest extends TestCase
{
    public function testListsSheetsAndReadsSharedAndInlineCellValues(): void
    {
        if (!class_exists(\ZipArchive::class)) self::markTestSkipped('ZipArchive is required.');
        $path = tempnam(sys_get_temp_dir(), 'bidar-xlsx-');
        $zip = new \ZipArchive();
        self::assertSame(true, $zip->open($path, \ZipArchive::OVERWRITE));
        $zip->addFromString('xl/workbook.xml', '<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="مخاطبان" sheetId="1" r:id="rId1"/><sheet name="شرکت‌ها" sheetId="2" r:id="rId2"/></sheets></workbook>');
        $zip->addFromString('xl/_rels/workbook.xml.rels', '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/></Relationships>');
        $zip->addFromString('xl/sharedStrings.xml', '<?xml version="1.0"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><si><t>نام خانوادگی</t></si><si><t>تلفن</t></si><si><t>رضایی</t></si></sst>');
        $zip->addFromString('xl/worksheets/sheet1.xml', '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row><row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2" t="inlineStr"><is><t>09123456789</t></is></c></row></sheetData></worksheet>');
        $zip->addFromString('xl/worksheets/sheet2.xml', '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>شرکت نمونه</t></is></c></row></sheetData></worksheet>');
        $zip->close();

        try {
            $parser = new SpreadsheetPreviewParser();
            self::assertSame(['مخاطبان', 'شرکت‌ها'], array_column($parser->listSheets($path), 'name'));
            self::assertSame([['نام خانوادگی', 'تلفن'], ['رضایی', '09123456789']], $parser->readSheet($path, 0));
            self::assertSame([['شرکت نمونه']], $parser->readSheet($path, 1));
        } finally {
            @unlink($path);
        }
    }
}
