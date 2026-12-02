<?php
declare(strict_types=1);
namespace Espo\Modules\BidarSales\Tests\Unit;
use PHPUnit\Framework\TestCase;
final class OfflineLeadSyncMetadataTest extends TestCase
{
 public function testLeadSyncIdentifierIsBoundedAndUniqueAcrossRetryRequests():void{$path=dirname(__DIR__,2).'/Resources/metadata/entityDefs/Lead.json';$metadata=json_decode((string)file_get_contents($path),true,flags:JSON_THROW_ON_ERROR);self::assertSame(80,$metadata['fields']['expoSyncId']['maxLength']);self::assertTrue($metadata['indexes']['expoSyncId']['unique']);self::assertSame(['expoSyncId','deleted'],$metadata['indexes']['expoSyncId']['columns']);}
}
