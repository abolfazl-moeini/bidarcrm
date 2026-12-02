<?php
declare(strict_types=1);
namespace Espo\Modules\BidarSales\Tests\Unit;
use Espo\Modules\BidarSales\Services\XlsxWorkbookWriter;
use PHPUnit\Framework\TestCase;
final class XlsxWorkbookWriterTest extends TestCase
{
    public function testWritesValidWorkbookWithMultiplePersianSheetsAndCellData(): void
    {
        $path = tempnam(sys_get_temp_dir(), 'bidar-xlsx-');
        self::assertIsString($path);
        try {
            (new XlsxWorkbookWriter())->write($path, [
                'اشخاص' => [['نام', 'شماره'], ['سارا', '09120000000']],
                'معاملات' => [['عنوان', 'مبلغ'], ['تمدید', 2500]],
            ]);
            $zip = new \ZipArchive();
            self::assertTrue($zip->open($path));
            self::assertStringContainsString('اشخاص', (string) $zip->getFromName('xl/workbook.xml'));
            self::assertStringContainsString('سارا', (string) $zip->getFromName('xl/worksheets/sheet1.xml'));
            self::assertStringContainsString('09120000000', (string) $zip->getFromName('xl/worksheets/sheet1.xml'));
            self::assertStringContainsString('2500', (string) $zip->getFromName('xl/worksheets/sheet2.xml'));
            $zip->close();
        } finally { @unlink($path); }
    }

    public function testRejectsEmptyWorkbookOrUnsafeSheetNames(): void
    {
        $writer = new XlsxWorkbookWriter();
        $path = tempnam(sys_get_temp_dir(), 'bidar-xlsx-');
        try {
            $this->expectException(\InvalidArgumentException::class);
            $writer->write($path, ['../evil' => [['data']]]);
        } finally { @unlink($path); }
    }
}
