<?php
declare(strict_types=1);
namespace Espo\Modules\BidarSales\Tests\Unit;
use Espo\Modules\BidarSales\Services\ExportIdSelection;
use PHPUnit\Framework\TestCase;
final class ExportIdSelectionTest extends TestCase
{
 public function testParsesUniqueSafeIdsAndAllowsNoSelectionFilter():void{$selection=new ExportIdSelection();self::assertNull($selection->parse(null));self::assertSame(['deal-1','deal_2'], $selection->parse('deal-1,deal_2'));}
 public function testRejectsMalformedDuplicateOrOversizedIdLists():void{$selection=new ExportIdSelection();foreach(['','bad/id','deal-1,deal-1',implode(',',array_fill(0,501,'deal-1'))] as $ids){try{$selection->parse($ids);self::fail('Invalid ID list was accepted.');}catch(\DomainException $exception){self::assertNotSame('', $exception->getMessage());}}}
}
