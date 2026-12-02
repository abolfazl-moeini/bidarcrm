<?php

declare(strict_types=1);

namespace Espo\Modules\BidarSales\Services;

final class InstallmentSummaryService
{
    /** @param list<array{amount:mixed,status:mixed}> $installments
     *  @return array{total:int,paid:int,remaining:int}
     */
    public function summarize(array $installments): array
    {
        $total = 0;
        $paid = 0;
        foreach ($installments as $installment) {
            $amount = max(0, (int) round((float) ($installment['amount'] ?? 0)));
            if (($installment['status'] ?? '') === 'Cancelled') continue;
            $total += $amount;
            if (($installment['status'] ?? '') === 'Paid') $paid += $amount;
        }
        return ['total' => $total, 'paid' => $paid, 'remaining' => max(0, $total - $paid)];
    }
}
