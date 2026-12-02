<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use InvalidArgumentException;
use PHPUnit\Framework\TestCase;
use Espo\Modules\BidarSales\Services\InvoiceCalculator;

final class InvoiceCalculatorTest extends TestCase
{
    public function testCalculatesGlobalDiscountAndTaxUsingIntegerCurrencyUnits(): void
    {
        $result = (new InvoiceCalculator())->calculate(20_000_000, 2_000_000, 0, 10);
        $this->assertSame(18_000_000, $result['taxableAmount']);
        $this->assertSame(1_800_000, $result['taxAmount']);
        $this->assertSame(19_800_000, $result['total']);
    }

    public function testAppliesCustomerDiscountBeforeTaxAndRoundsHalfUp(): void
    {
        $result = (new InvoiceCalculator())->calculate(1_000_005, 0, 10, 0);
        $this->assertSame(900_004, $result['taxableAmount']);
        $this->assertSame(100_001, $result['customerDiscount']);
    }

    public function testRejectsInvalidDiscountsAndTaxRates(): void
    {
        $this->expectException(InvalidArgumentException::class);
        (new InvoiceCalculator())->calculate(100, 101, 0, 0);
    }
}
