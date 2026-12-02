<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Modules\BidarSales\Services\ImportRowValidator;
use PHPUnit\Framework\TestCase;

final class ImportRowValidatorTest extends TestCase
{
    public function testRejectsUnsupportedEntitiesAndMassAssignmentFields(): void
    {
        $validator = new ImportRowValidator();
        $this->expectException(\DomainException::class);
        $validator->validate('User', [['name' => 'admin']]);
    }

    public function testRejectsFieldsOutsideTheEntityAllowlist(): void
    {
        $this->expectException(\DomainException::class);
        (new ImportRowValidator())->validate('Contact', [['lastName' => 'رضایی', 'isAdmin' => true]]);
    }

    public function testValidatesRequiredNamesAndScientificNotationPhones(): void
    {
        $validator = new ImportRowValidator();
        try {
            $validator->validate('Contact', [['lastName' => '', 'phoneNumber' => '9E+09']]);
            self::fail('Missing required contact name must be rejected.');
        } catch (\DomainException $exception) {
            self::assertStringContainsString('lastName', $exception->getMessage());
        }

        $this->expectException(\DomainException::class);
        $validator->validate('Contact', [['lastName' => 'رضایی', 'phoneNumber' => '9E+09']]);
    }

    public function testNormalizesOnlyAllowedFieldsAndPreservesPersianDigits(): void
    {
        $rows = (new ImportRowValidator())->validate('Contact', [[
            'firstName' => 'سارا', 'lastName' => 'رضایی', 'phoneNumber' => '۰۹۱۲۳۴۵۶۷۸۹',
        ]]);
        self::assertSame([['firstName' => 'سارا', 'lastName' => 'رضایی', 'phoneNumber' => '09123456789']], $rows);
    }

    public function testImportHistoryMetadataHasRetentionCompatibleResultFields(): void
    {
        $metadata = json_decode((string) file_get_contents(dirname(__DIR__, 2) . '/Resources/metadata/entityDefs/BidarImportLog.json'), true);
        self::assertIsArray($metadata);
        foreach (['entityType', 'duplicateStrategy', 'status', 'totalRows', 'createdCount', 'mergedCount'] as $field) {
            self::assertArrayHasKey($field, $metadata['fields']);
        }
    }
}
