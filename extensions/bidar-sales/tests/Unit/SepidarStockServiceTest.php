<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Modules\BidarSales\Services\SepidarStockService;
use PHPUnit\Framework\TestCase;

final class SepidarStockServiceTest extends TestCase
{
    public function testClassifiesAvailableLowAndUnmatchedSkuInventory(): void
    {
        $service = new SepidarStockService();
        $mapping = ['skuField' => 'ItemCode', 'quantityField' => 'OnHand', 'minimumField' => 'ReorderPoint'];
        $this->assertSame('available', $service->classify('SKU-1', ['ItemCode' => 'SKU-1', 'OnHand' => 8, 'ReorderPoint' => 2], $mapping)['status']);
        $this->assertSame('low', $service->classify('SKU-1', ['ItemCode' => 'SKU-1', 'OnHand' => 1, 'ReorderPoint' => 2], $mapping)['status']);
        $this->assertSame('mismatch', $service->classify('SKU-1', ['ItemCode' => 'OTHER', 'OnHand' => 8], $mapping)['status']);
    }

    public function testRejectsMissingSkuOrInvalidStockAmounts(): void
    {
        $this->expectException(\DomainException::class);
        (new SepidarStockService())->classify('SKU-1', ['ItemCode' => 'SKU-1', 'OnHand' => 'unknown'], ['skuField' => 'ItemCode', 'quantityField' => 'OnHand', 'minimumField' => 'ReorderPoint']);
    }
}
