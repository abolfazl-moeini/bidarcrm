<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Services;

use InvalidArgumentException;

/** Uses integer currency units throughout to keep invoices deterministic. */
final class InvoiceCalculator
{
    /**
     * @return array{subtotal:int, customerDiscount:int, globalDiscount:int, taxableAmount:int, taxAmount:int, total:int}
     */
    public function calculate(
        int $subtotal,
        int $globalDiscount,
        int $customerDiscountPercent,
        int $taxPercent
    ): array {
        if ($subtotal < 0 || $subtotal > intdiv(PHP_INT_MAX, 200)) {
            throw new InvalidArgumentException('Subtotal is out of range.');
        }
        if ($globalDiscount < 0 || $globalDiscount > $subtotal) {
            throw new InvalidArgumentException('Global discount must be between zero and the subtotal.');
        }
        if ($customerDiscountPercent < 0 || $customerDiscountPercent > 100) {
            throw new InvalidArgumentException('Customer discount percent must be between zero and 100.');
        }
        if ($taxPercent < 0 || $taxPercent > 100) {
            throw new InvalidArgumentException('Tax percent must be between zero and 100.');
        }

        $customerDiscount = intdiv(($subtotal * $customerDiscountPercent) + 50, 100);
        $taxableAmount = max(0, $subtotal - $customerDiscount - $globalDiscount);
        $taxAmount = intdiv(($taxableAmount * $taxPercent) + 50, 100);

        return [
            'subtotal' => $subtotal,
            'customerDiscount' => $customerDiscount,
            'globalDiscount' => $globalDiscount,
            'taxableAmount' => $taxableAmount,
            'taxAmount' => $taxAmount,
            'total' => $taxableAmount + $taxAmount,
        ];
    }
}
