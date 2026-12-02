<?php
declare(strict_types=1);
namespace Espo\Modules\BidarSales\Tests\Unit;
use Espo\Modules\BidarSales\Services\SepidarStockClient;
use PHPUnit\Framework\TestCase;
final class SepidarStockClientTest extends TestCase {
 public function testOnlyAllowsPrivateIpv4AndSafeSkuEndpointTemplate(): void { $client=new SepidarStockClient(); $client->validate('192.168.1.20',8080,'api/stock/{sku}'); $this->expectException(\DomainException::class); $client->validate('8.8.8.8',8080,'api/stock/{sku}'); }
 public function testRejectsTraversalAndMissingSkuPlaceholder(): void { $client=new SepidarStockClient(); foreach (['../{sku}','stock'] as $path) { try { $client->validate('10.0.0.3',8080,$path); self::fail('Unsafe path accepted.'); } catch (\DomainException $exception) { self::assertNotSame('', $exception->getMessage()); } } }
}
