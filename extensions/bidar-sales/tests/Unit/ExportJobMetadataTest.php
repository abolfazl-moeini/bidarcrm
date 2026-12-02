<?php
declare(strict_types=1);
namespace Espo\Modules\BidarSales\Tests\Unit;
use PHPUnit\Framework\TestCase;
final class ExportJobMetadataTest extends TestCase
{
    public function testExportJobsHaveRecordAclAndThirtyDayHistoryFields(): void
    {
        $root = dirname(__DIR__, 2) . '/Resources/metadata';
        $scope = json_decode((string) file_get_contents($root . '/scopes/BidarExportJob.json'), true, flags: JSON_THROW_ON_ERROR);
        $entity = json_decode((string) file_get_contents($root . '/entityDefs/BidarExportJob.json'), true, flags: JSON_THROW_ON_ERROR);
        self::assertTrue($scope['entity']);
        self::assertTrue($scope['acl']);
        self::assertContains('exportedAt', array_keys($entity['fields']));
        self::assertContains('expiresAt', array_keys($entity['fields']));
        self::assertTrue(class_exists(\Espo\Modules\BidarSales\Controllers\BidarExportJob::class));
    }
}
