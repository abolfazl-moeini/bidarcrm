<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Modules\BidarSales\Services\InvoiceNumberAllocator;
use PHPUnit\Framework\TestCase;

final class InvoiceNumberAllocatorTest extends TestCase
{
    public function testUsesNextNumberAndPrefixAndReturnsIncrementedCounter(): void
    {
        self::assertSame(['number' => 42, 'numberLabel' => 'INV-0042', 'nextNumber' => 43, 'releasedNumbers' => []], (new InvoiceNumberAllocator())->allocate(42, 'INV-', 4));
    }

    public function testRejectsInvalidNumberOrPrecision(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        (new InvoiceNumberAllocator())->allocate(0, '', 0);
    }

    public function testReusesReleasedNumbersWithoutDuplicatingTheReleaseQueue(): void
    {
        $allocator = new InvoiceNumberAllocator();
        self::assertSame(['number' => 7, 'numberLabel' => 'Q-007', 'nextNumber' => 12, 'releasedNumbers' => [9]], $allocator->allocate(12, 'Q-', 3, [7, 9]));
        self::assertSame(['nextNumber' => 12, 'releasedNumbers' => [7, 9]], $allocator->release(7, 12, [9]));
        self::assertSame(['nextNumber' => 12, 'releasedNumbers' => [7, 9]], $allocator->release(7, 12, [7, 9]));
    }
}
