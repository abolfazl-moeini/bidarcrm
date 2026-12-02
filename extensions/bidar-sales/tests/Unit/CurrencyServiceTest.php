<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Tests\Unit;

use Espo\Modules\BidarSales\Services\CurrencyService;
use PHPUnit\Framework\TestCase;

final class CurrencyServiceTest extends TestCase
{
    public function testConvertsCurrenciesThroughBaseRateAtConfiguredPrecision(): void
    {
        $service = new CurrencyService();

        $this->assertSame(3.0, $service->convert(10, ['code' => 'USD', 'exchangeRate' => 3.25, 'precision' => 2], ['code' => 'EUR', 'exchangeRate' => 10.833333, 'precision' => 2]));
    }

    public function testRejectsInvalidIsoCodesRatesAndPrecision(): void
    {
        $service = new CurrencyService();

        foreach ([['code' => 'US', 'exchangeRate' => 1, 'precision' => 2], ['code' => 'USD', 'exchangeRate' => 0, 'precision' => 2], ['code' => 'USD', 'exchangeRate' => 1, 'precision' => 8]] as $currency) {
            try {
                $service->validate($currency);
                $this->fail('Invalid currency definitions must be rejected.');
            } catch (\DomainException) {
                $this->addToAssertionCount(1);
            }
        }
    }
}
