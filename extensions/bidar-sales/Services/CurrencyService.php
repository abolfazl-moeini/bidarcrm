<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Services;

/** Validates configured ISO currencies and converts amounts through the base currency. */
final class CurrencyService
{
    /** @param array<string, mixed> $currency @return array{code: string, exchangeRate: float, precision: int} */
    public function validate(array $currency): array
    {
        $code = strtoupper(trim((string) ($currency['code'] ?? '')));
        $rate = $currency['exchangeRate'] ?? null;
        $precision = $currency['precision'] ?? null;
        if (!preg_match('/^[A-Z]{3}$/', $code)) throw new \DomainException('Currency code must be a 3-letter ISO code.');
        if (!is_numeric($rate) || !is_finite((float) $rate) || (float) $rate <= 0) throw new \DomainException('Currency exchange rate must be a finite number greater than zero.');
        if (filter_var($precision, FILTER_VALIDATE_INT) === false || (int) $precision < 0 || (int) $precision > 7) throw new \DomainException('Currency precision must be an integer from 0 to 7.');
        return ['code' => $code, 'exchangeRate' => (float) $rate, 'precision' => (int) $precision];
    }

    /** Rates express the base-currency value of one unit of the configured currency. @param array<string, mixed> $from @param array<string, mixed> $to */
    public function convert(float $amount, array $from, array $to): float
    {
        $from = $this->validate($from);
        $to = $this->validate($to);
        if (!is_finite($amount)) throw new \DomainException('Currency amount must be finite.');
        return round($amount * $from['exchangeRate'] / $to['exchangeRate'], $to['precision']);
    }
}
