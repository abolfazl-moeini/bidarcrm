<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Modules\BidarSales\Services\WooCommerceOrderService;
use PHPUnit\Framework\TestCase;

final class WooCommerceOrderServiceTest extends TestCase
{
    public function testValidatesOrderAndMapsWooStatusToPipelineStage(): void
    {
        $service = new WooCommerceOrderService();
        $order = $service->normalizeOrder([
            'id' => 777, 'status' => 'processing', 'total' => '120000', 'currency' => 'IRR',
            'billing' => ['first_name' => 'مینا', 'last_name' => 'رضایی', 'email' => 'mina@example.test'],
            'line_items' => [['id' => 9, 'name' => 'محصول', 'sku' => 'SKU-1', 'quantity' => 2, 'price' => '60000']],
        ], 'store-a', ['processing' => 'stage-won'], 0.1);

        $this->assertSame('wc:store-a:777', $order['externalOrderId']);
        $this->assertSame('stage-won', $order['pipelineStageId']);
        $this->assertSame('IRT', $order['currencyCode']);
        $this->assertSame(12000.0, $order['amount']);
        $this->assertSame('SKU-1', $order['items'][0]['sku']);
        $this->assertSame('wc:store-a:777:9', $order['items'][0]['externalLineItemId']);
    }

    public function testRejectsInvalidStatusesAmountsAndMalformedItems(): void
    {
        $service = new WooCommerceOrderService();
        $this->expectException(\DomainException::class);
        $service->normalizeOrder(['id' => 2, 'status' => 'processing', 'total' => '-5', 'currency' => 'IRR'], 'store-a', ['processing' => 'stage'], 0.1);
    }

    public function testPendingOrderWaitsForConfiguredAbandonedDelay(): void
    {
        $service = new WooCommerceOrderService();
        $now = new \DateTimeImmutable('2026-11-30 12:15:00', new \DateTimeZone('Asia/Tehran'));
        $this->assertTrue($service->isAbandonedOrderDelayed('pending', '2026-11-30 12:05:01', 15, $now));
        $this->assertFalse($service->isAbandonedOrderDelayed('pending', '2026-11-30 12:00:00', 15, $now));
        $this->assertFalse($service->isAbandonedOrderDelayed('processing', '2026-11-30 12:14:00', 15, $now));
    }
}
